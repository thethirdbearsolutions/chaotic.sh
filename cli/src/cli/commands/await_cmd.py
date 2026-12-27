"""`chaotic await` — block until an event matches, then exit.

The agent-harness primitive for "park this process until a human (or
another agent) does something I care about." MVP is polling-based;
the CLI contract is transport-agnostic so a future WebSocket
implementation can swap underneath without changing the user surface.

See `cli/README.md` § Await for the user-facing spec.

Implementation overview
-----------------------

* The command tree mirrors the top-level chaotic groups. Singular
  subcommands (`issue ID`, `doc ID`, `ritual NAME`) target a specific
  entity. Plural subcommands (`issues`, `docs`, `rituals`) take
  collection filters. Scope-only subcommands (`project [ID]`,
  `sprint [ID]`, `team [ID]`) default to the current scope.
* All subcommands resolve their team_id (and optional project_id /
  issue_id / etc. filters) up front, then drop into a shared polling
  loop that calls `chaotic.activities` against the team feed.
* Logical type tokens (`commented`, `attested`, …) map to backend
  ActivityType / DocumentActivityType wire values per
  `TYPE_TOKEN_TO_WIRE` so the CLI contract is stable across backend
  enum renames.
* The watermark is wall-clock at command start; events with
  `created_at` strictly greater than the watermark are candidates.
* `--include-self` is OFF by default — an agent that backgrounds
  `await` and keeps working should not wake itself on its own
  activity.
* `--until CMD` runs CMD via `sh -c` with the candidate event JSON
  on stdin; exit 0 wakes, non-zero keeps polling, 126/127 surface as
  exit 1 (predicate broken).
* Output: a single JSON object (`--json`) or a one-line rendered
  summary on stdout; all other output goes to stderr.

This module deliberately does NOT use the CLI's standard
json_option / require_team / handle_error decorator stack: await's
contract is exit-code-driven (0/1/2/124/130/143) and stderr-only for
chatter, which the shared error handler (rich-rendered, exit 1 for
everything) would flatten. The scope helpers below ask for the
CLI's choice of team and project with await's exit-code semantics.

This file chooses what to watch and has the commands. Which events match
and how one reads is in await_events.py, the waiting in await_poll.py,
and --until-unblocked in await_unblocked.py.
"""
import functools
import sys
import time
from datetime import datetime, timezone

import click
import httpx

from ..client import APIError
from .await_events import (
    _RITUAL_DEFAULT_TYPES, TYPE_TOKEN_TO_WIRE, _emit_event, _now_utc, _resolve_type_filter,
)
from .await_poll import _DEADLINE, _clean_exits, _deadline, _poll, _retrying, _stderr
from .await_unblocked import _await_unblocked
from .shared import _client, parse_duration


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


# ---------------------------------------------------------------------------
# Click command tree
# ---------------------------------------------------------------------------

_TYPE_OPTION_HELP = (
    "Comma-separated activity tokens to wake on. Tokens: "
    + ", ".join(sorted(set(TYPE_TOKEN_TO_WIRE) | {"any"}))
    + ". Default: any."
)


def _starts_the_clock(command):
    """Start the --timeout clock before the subcommand's own lookups
    (_retrying)."""
    @functools.wraps(command)
    def f(*args, **kwargs):
        try:
            secs = parse_duration(kwargs.get("timeout_spec"))
        except click.BadParameter as exc:
            _stderr(f"await: {exc.message}")
            raise SystemExit(2) from exc
        click.get_current_context().meta[_DEADLINE] = (
            time.time() + secs if secs is not None else None
        )
        return command(*args, **kwargs)

    return f


_timeout_option = click.option(
    "--timeout", "timeout_spec", default=None,
    help="Give up after DURATION (30, 30s, 5m, 1h30m). "
         "Exits 124 on expiry: run it again to keep waiting. "
         "Keep it under your harness's limit for background "
         "commands.",
)
_json_option = click.option(
    "--json", "json_output", is_flag=True,
    help="Emit what woke it (with --until-unblocked, the answer) as a single JSON object.",
)


def _common_options(f):
    """Shared flags of every await subcommand that waits on activity."""
    f = _starts_the_clock(f)
    f = click.option(
        "--until", "until_cmd", default=None,
        help="Shell predicate run via `sh -c` with the candidate event "
             "JSON on stdin. Exit 0 wakes; non-zero keeps polling.",
    )(f)
    f = _json_option(f)
    f = _timeout_option(f)
    f = click.option(
        "--include-self", "include_self", is_flag=True,
        help="Wake on activity authored by the current principal. "
             "Default: excluded.",
    )(f)
    f = click.option(
        "-t", "--type", "type_spec", default=None, help=_TYPE_OPTION_HELP,
    )(f)
    return f


def _resolve_principal_id() -> str | None:
    """Look up the current user's id for --include-self filtering. May
    return None when the server responds but doesn't include an id;
    network/auth failures propagate so the caller can fail fast (a
    silent fallback would invert the documented `--include-self`
    default OFF and risk self-triggered wake loops).
    """
    me = _retrying(lambda: _client().get_me(), "resolving the current user")
    return (me or {}).get("id")


def _document_project_id(document_id: str) -> str | None:
    """The project a document belongs to, for scoping `await doc` to the
    project feed (CHT-1780): a project-scoped key may read its project's
    feed but not the team's. None for a team-level document, or when the
    lookup fails (the team feed is asked then, and the server decides)."""
    try:
        doc = _retrying(lambda: _client().get_document(document_id), "looking up the document")
        return (doc or {}).get("project_id")
    except Exception:
        return None


def _key_project_id(team_id: str) -> str | None:
    """The project a project-scoped agent key is confined to, when it is
    in ``team_id``; else None (CHT-1780). `await docs` and `await team`
    watch that project's feed for such a key, since the team feed refuses
    it (CHT-1955). Another team keeps the team feed, so a stale current
    team gets the server's team refusal rather than a confusing "Project
    not found". A failed lookup keeps the team feed too. The lookup is
    cli.main's key_project, asked once per process."""
    try:
        project = _retrying(lambda: _main().key_project(), "resolving the key's project")
    except Exception:
        return None
    if project and project.get("team_id") == team_id:
        return project["id"]
    return None


_NOTHING_CHOSEN = ("no_team", "several_teams", "no_project")


def _chosen(choose, what: str) -> str:
    """The team or project `choose()` gives. Nothing to go by is a usage
    error, exit 2; one that can't be used is exit 1."""
    m = _main()
    if not m.has_credential():
        _stderr(f"await: {m.not_authenticated().format_message()}")
        raise SystemExit(1)
    try:
        return _retrying(choose, what)
    except click.ClickException as exc:
        _stderr(f"await: {exc.format_message()}")
        raise SystemExit(2 if getattr(exc, "error_code", None) in _NOTHING_CHOSEN else 1) from exc
    except (APIError, httpx.HTTPError) as exc:
        _stderr(f"await: {m.error_fields(exc)['error']}")
        raise SystemExit(1) from exc


def _require_current_team() -> str:
    """The team any other command would use."""
    m = _main()
    return _chosen(lambda: m.get_current_team() or m.default_team(), "choosing the team")


def _require_current_project() -> str:
    """The project any other command would use."""
    return _chosen(lambda: _main().need_project(
        "No current project. Run 'chaotic project use <key>' first."), "choosing the project")


def _resolve_project_arg(value: str) -> str:
    """Resolve a project ID/key/name argument to a project ID (CHT-1222).

    `await issues --project`/`await project`'s own help text and README
    document that this accepts a project *key* (e.g. "CHT"), not just a
    raw ID — mirror how every other command resolves keys via
    main.resolve_project_id instead of passing the string straight
    through as a literal project_id.
    """
    m = _main()
    try:
        return _retrying(lambda: m.resolve_project_id(value), "resolving the project")
    except click.ClickException as exc:
        _stderr(f"await: {exc.format_message()}")
        raise SystemExit(1) from exc


def _resolve_team_arg(value: str) -> str:
    """Resolve a team ID/key/name argument to a team ID (CHT-1222)."""
    m = _main()
    try:
        return _retrying(lambda: m.resolve_team_id(value), "resolving the team")
    except click.ClickException as exc:
        _stderr(f"await: {exc.format_message()}")
        raise SystemExit(1) from exc


def _await_event(
    *,
    team_id: str,
    project_id: str | None,
    scope: dict,
    type_spec: str | None,
    include_self: bool,
    timeout_spec: str | None,
    json_output: bool,
    until_cmd: str | None,
) -> None:
    """Common entry: resolve filters, run the poll loop, emit/exit."""
    try:
        type_filter = _resolve_type_filter(type_spec)
        timeout_secs = parse_duration(timeout_spec)
    except click.BadParameter as exc:
        _stderr(f"await: {exc.message}")
        raise SystemExit(2) from exc
    if scope.get("for_me") and type_filter is not None and not type_filter <= {"commented", "doc_commented"}:
        _stderr("await: --for-me waits on comments only; drop --type (or use --type commented)")
        raise SystemExit(2)

    if include_self:
        exclude_user_id = None
    else:
        try:
            exclude_user_id = _resolve_principal_id()
        except Exception as exc:  # noqa: BLE001
            _stderr(
                "await: cannot resolve current user "
                f"({type(exc).__name__}: {exc}). --include-self defaults "
                "OFF; without a principal id the filter would silently "
                "wake on the agent's own activity. Pass --include-self "
                "to opt in, or fix authentication and retry."
            )
            raise SystemExit(1) from exc
        if exclude_user_id is None:
            _stderr(
                "await: current user has no id field in /auth/me. "
                "--include-self defaults OFF but cannot be enforced without "
                "a principal id. Pass --include-self to opt in."
            )
            raise SystemExit(1)
    # Under a subcommand the clock started before its lookups (CHT-1957).
    started_deadline = _deadline()
    if started_deadline is not None:
        timeout_secs = max(0.0, started_deadline - time.time())
    watermark = _now_utc()

    # Let the server narrow the feed to what this wait can wake on: one
    # issue or document, and rows since the poll's floor. A project's
    # whole feed every 5 s per waiter was the load behind CHT-2239.
    # _event_matches_scope still checks every row, so a server that
    # ignores these filters gives the same result (CHT-2244).
    narrow = {k: scope[k] for k in ("issue_id", "document_id", "for_me") if scope.get(k)}

    def fetch_page(skip: int, limit: int, since: datetime | None = None) -> list:
        return _client().get_team_activities(
            team_id=team_id, skip=skip, limit=limit, project_id=project_id,
            since=since.astimezone(timezone.utc).isoformat() if since is not None else None,
            **narrow,
        )
    fetch_page.accepts_since = True

    with _clean_exits():
        event = _poll(
            fetch_page,
            watermark=watermark,
            scope=scope,
            type_filter=type_filter,
            exclude_user_id=exclude_user_id,
            until_cmd=until_cmd,
            timeout_secs=timeout_secs,
        )
        if event is None:
            _stderr("await: timeout")
            raise SystemExit(124)
        _emit_event(event, json_output)
    raise SystemExit(0)


def register(cli):
    """Register `chaotic await` and its subcommands on the CLI group."""

    # `await` is a Python keyword, so the function is named `await_` and
    # registered under the user-facing name via the `name=` kwarg.
    @cli.group(name="await")
    def await_():
        """Block until activity arrives, then exit with the event.

        The agent-harness primitive: park the process here, do other work,
        and resume when something you care about happens. Exits 0 with the
        matching event on stdout; 124 on --timeout; 130 on SIGINT.

        \b
        Everything that is yours, on any ticket, and the sprint's turns:
          await me
        Singular subcommands target one entity:
          await issue ID         await doc ID         await ritual NAME
        Plural subcommands take collection filters:
          await issues           await docs           await rituals
        Scope-only subcommands (await project/sprint/team) default to the
        configured current scope.

        \b
        Examples:
          chaotic await issue CHT-1334 --type commented --timeout 8h
          chaotic await ritual code-review --ticket CHT-1334 --json
          chaotic await issues --type status_changed \\
              --until 'jq -e ".new_value == \\"in_review\\""'

        Run `chaotic await SUBCOMMAND --help` for scope-specific options.
        """

    from . import await_me
    await_me.register(await_)

    @await_.command("issue")
    @click.argument("identifier")
    @click.option("--for-me", "for_me", is_flag=True,
                  help="Wake only on comments addressed to you (an @mention that "
                       "reached you) or to nobody (a broadcast), not on comments "
                       "@mentioning someone else. For a ticket used as a team "
                       "channel: address lanes with @handle.")
    @click.option("--until-unblocked", "until_unblocked", is_flag=True,
                  help="Wait until nothing blocks this ticket, then say what "
                       "closed. Returns at once if nothing does. Looks at the "
                       "blockers themselves, so it also counts ones added, or "
                       "closed, while it was not running.")
    @_common_options
    def await_issue(identifier, for_me, until_unblocked, type_spec, include_self, timeout_spec, json_output, until_cmd):
        """Wait on a specific issue.

        Example: `chaotic await issue CHT-1334`.
        For any issue in a project, use `chaotic await issues` instead.

        \b
        On a ticket the team uses as a channel:
          chaotic await issue CHT-1334 --for-me --json --timeout 1h
        wakes on a comment @mentioning you, or @mentioning nobody. The
        JSON carries the comment (comment_id, new_value); catch up on
        anything else with `chaotic issue comments CHT-1334 --after ID`.

        \b
        When another ticket has to land first:
          chaotic await issue CHT-1334 --until-unblocked --timeout 25m
        exits 0 once every blocker is done, canceled or unlinked, and says
        which was which. On 124 it says what is still in the way: run it
        again to keep waiting.
        """
        if until_unblocked and (for_me or type_spec or until_cmd):
            _stderr("await: --until-unblocked waits on the blockers, not on events; "
                    "drop --type, --until and --for-me")
            raise SystemExit(2)
        # Resolve the issue to confirm access + get its project/team.
        try:
            issue = _retrying(lambda: _client().get_issue_by_identifier(identifier), "looking up the issue")
        except APIError as exc:
            _stderr(f"await: {exc}")
            raise SystemExit(1) from exc
        if until_unblocked:
            _await_unblocked(issue, json_output=json_output)
        team_id = issue.get("team_id") or _require_current_team()
        project_id = issue.get("project_id")
        scope = {"issue_id": issue["id"], **({"for_me": True} if for_me else {})}
        _await_event(
            team_id=team_id, project_id=project_id, scope=scope,
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("issues")
    @click.option("--project", "project_override", default=None,
                  help="Project key to scope to (defaults to current project).")
    @_common_options
    def await_issues(project_override, type_spec, include_self,
                     timeout_spec, json_output, until_cmd):
        """Wait on any issue in the (current or specified) project.

        For a specific issue, use `chaotic await issue ID` instead.
        """
        team_id = _require_current_team()
        project_id = (
            _resolve_project_arg(project_override)
            if project_override else _require_current_project()
        )
        _await_event(
            team_id=team_id, project_id=project_id, scope={},
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("doc")
    @click.argument("document_id")
    @_common_options
    def await_doc(document_id, type_spec, include_self, timeout_spec, json_output, until_cmd):
        """Wait on a specific document.

        For any document in the team, use `chaotic await docs` instead.
        """
        team_id = _require_current_team()
        scope = {"document_id": document_id}
        _await_event(
            team_id=team_id, project_id=_document_project_id(document_id), scope=scope,
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("docs")
    @_common_options
    def await_docs(type_spec, include_self, timeout_spec, json_output, until_cmd):
        """Wait on any document in the current team (for a project-scoped
        agent key, in its project).

        For a specific document, use `chaotic await doc ID` instead.
        """
        team_id = _require_current_team()
        _await_event(
            team_id=team_id, project_id=_key_project_id(team_id), scope={},
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("project")
    @click.argument("project_id", required=False)
    @_common_options
    def await_project(project_id, type_spec, include_self, timeout_spec, json_output, until_cmd):
        """Wait on any activity in a project (defaults to current project)."""
        team_id = _require_current_team()
        project_id = (
            _resolve_project_arg(project_id)
            if project_id else _require_current_project()
        )
        _await_event(
            team_id=team_id, project_id=project_id, scope={},
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("sprint")
    @click.argument("sprint_id", required=False)
    @_common_options
    def await_sprint(sprint_id, type_spec, include_self, timeout_spec, json_output, until_cmd):
        """Wait on activity in the project that hosts a sprint.

        With SPRINT_ID, waits on the named sprint's parent project;
        without, on the current project.

        MVP limitation: sprint-level filtering is not yet wired up.
        This wakes on any activity in the sprint's parent project,
        which is a superset of true sprint activity. Combine with
        `--type moved_to_sprint,removed_from_sprint` or `--until` to
        narrow to sprint-specific signals.
        """
        team_id = _require_current_team()
        if sprint_id:
            # Resolve the sprint so the positional actually means
            # something: its parent project becomes the wait scope.
            try:
                sprint = _retrying(lambda: _client().get_sprint(sprint_id), "looking up the sprint")
            except APIError as exc:
                _stderr(f"await: {exc}")
                raise SystemExit(1) from exc
            project_id = sprint["project_id"]
        else:
            project_id = _require_current_project()
        # The team feed doesn't filter by sprint server-side, and we
        # don't fetch each event's issue to check its sprint_id (heavy
        # + racy). Scope by project for MVP; documented above.
        _await_event(
            team_id=team_id, project_id=project_id, scope={},
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("team")
    @click.argument("team_id_arg", required=False)
    @_common_options
    def await_team(team_id_arg, type_spec, include_self, timeout_spec, json_output, until_cmd):
        """Wait on any activity on a team (defaults to current team).
        A project-scoped key, refused the team's feed, waits on its own
        project's (CHT-1955), as `await docs` does."""
        team_id = (
            _resolve_team_arg(team_id_arg)
            if team_id_arg else _require_current_team()
        )
        _await_event(
            team_id=team_id, project_id=_key_project_id(team_id), scope={},
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("ritual")
    @click.argument("ritual_name")
    @click.option("--ticket", "ticket_identifier", default=None,
                  help="Restrict to attestations/approvals on this ticket.")
    @_common_options
    def await_ritual(ritual_name, ticket_identifier, type_spec, include_self,
                     timeout_spec, json_output, until_cmd):
        """Wait on a specific ritual's next attestation or approval.

        For any ritual in the current project, use `chaotic await rituals`.
        Intents are issue-level, not ritual-level, so `--ticket CHT-123`
        is how you bind the wait to a specific issue's `intent_*`
        lifecycle events.

        \b
        Default --type filter:
          attested,approved,rejected,intent_opened,intent_cleared,intent_canceled
        """
        team_id = _require_current_team()
        project_id = _require_current_project()
        scope: dict = {"ritual_name": ritual_name}
        if ticket_identifier:
            try:
                issue = _retrying(
                    lambda: _client().get_issue_by_identifier(ticket_identifier), "looking up the ticket",
                )
            except APIError as exc:
                _stderr(f"await: {exc}")
                raise SystemExit(1) from exc
            scope["ritual_ticket_id"] = issue["id"]
        # Default type filter for rituals if user didn't specify:
        # attested/approved/intent_* events.
        if type_spec is None:
            type_spec = _RITUAL_DEFAULT_TYPES
        _await_event(
            team_id=team_id, project_id=project_id, scope=scope,
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )

    @await_.command("rituals")
    @_common_options
    def await_rituals(type_spec, include_self, timeout_spec, json_output, until_cmd):
        """Wait on any ritual attestation/approval in the current project.

        For a specific ritual, use `chaotic await ritual NAME` instead.

        \b
        Default --type filter:
          attested,approved,rejected,intent_opened,intent_cleared,intent_canceled
        """
        team_id = _require_current_team()
        project_id = _require_current_project()
        if type_spec is None:
            type_spec = _RITUAL_DEFAULT_TYPES
        _await_event(
            team_id=team_id, project_id=project_id, scope={},
            type_spec=type_spec, include_self=include_self,
            timeout_spec=timeout_spec, json_output=json_output,
            until_cmd=until_cmd,
        )
