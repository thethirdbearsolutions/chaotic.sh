"""Shared resolvers and utilities for CLI commands.

Contains resolver functions that take all parameters explicitly (no config
lookups), display helpers, and other shared utilities. Decorators and resolvers
that call config functions (get_current_team, get_token, etc.) remain in
cli.main because existing tests patch those via the cli.main namespace.
"""
import os
import re
import sys

import click
from chaotic_mcp_tools import lookup
from chaotic_mcp_tools.estimates import off_scale_warning
from chaotic_mcp_tools.shapes import with_budget_state
from ..config import require_profile_choice
from ..markup import LineConsole, esc, plain
from ..output import Fail


# ── Duration parsing ─────────────────────────────────────────────────────────
# Shared by `await --timeout` and `issue start/claim --lease` (CHT-1246);
# originated in await_cmd.py as `_parse_duration`, moved here so a second
# duration-taking flag doesn't re-implement it.

_DURATION_RE = re.compile(r"(\d+)([smhd]?)", re.IGNORECASE)
_UNIT_SECONDS = {"": 1, "s": 1, "m": 60, "h": 3600, "d": 86400}


def parse_duration(spec: str | None, flag_name: str = "--timeout") -> float | None:
    """Parse `30`, `30s`, `5m`, `8h`, `1h30m` → seconds. Whitespace is
    ignored, so `1h 30m` works too. Returns None on empty input -- what
    that means is the caller's call (await: wait forever; issue
    start/claim --lease: use the server-configured default). Raises
    BadParameter for malformed input and for a zero duration -- always
    ambiguous (instant expiry either way), so this refuses to guess.
    `flag_name` customizes the error text for the calling command's
    actual flag (`--timeout`, `--lease`, ...).
    """
    if spec is None or not spec.strip():
        return None
    text = re.sub(r"\s+", "", spec.lower())
    total = 0
    pos = 0
    while pos < len(text):
        m = _DURATION_RE.match(text, pos)
        if m is None or m.end() == pos:
            raise click.BadParameter(
                f"Invalid {flag_name} value: {spec!r}. "
                "Use seconds (30), or unit suffixes like 30s/5m/8h/1h30m."
            )
        n, unit = m.group(1), m.group(2)
        total += int(n) * _UNIT_SECONDS[unit]
        pos = m.end()
    if total == 0:
        raise click.BadParameter(
            f"{flag_name} {spec!r} is zero -- that's an instant expiry, "
            f"which is never useful. Omit {flag_name} instead."
        )
    return float(total)


def size_text(n) -> str:
    """A file size as people read one: 245.3 KiB, 10 MiB, 1.5 GiB."""
    if not isinstance(n, int):
        return "?"
    for unit, name in ((1 << 30, "GiB"), (1 << 20, "MiB"), (1 << 10, "KiB")):
        if n >= unit:
            return f"{n / unit:.1f} {name}"
    return f"{n} B"


class _JsonAwareConsole:
    """Proxy that redirects Rich output to stderr while --json mode is
    active (CHT-1222), so no command's status lines/tables/panels can leak
    onto the single-JSON-value stdout contract.

    This is the ONE place that decision is made: individual command call
    sites keep calling plain ``console.print(...)`` and get stdout-purity
    under --json for free, without gating each call behind an
    ``is_json_output()`` check. Structured JSON payloads never go through
    this console — they're written directly via ``cli.main.output_json``
    (a plain ``click.echo`` to stdout) — so this proxy can never suppress
    the actual JSON output, only the human-readable chatter around it.

    Rich's ``Console.print()`` has no per-call ``file=`` override (the
    file is bound at Console construction), so this holds two real
    Console instances — one bound to stdout, one to stderr — and picks
    per call. Only the output methods commands are expected to use are
    exposed (``print``/``log``/``rule``/``print_json``/``status``), each
    routed through the same stream selection. There is deliberately no
    ``__getattr__`` fallback: any other Console method raises
    AttributeError at dev time (fail loud) instead of silently picking
    the wrong stream in production — a future command imitating existing
    chatter with a new Rich method must be added here, where it will get
    the redirection for free.
    """

    def __init__(self):
        # Plain lines print whole, so a command in them copies in one
        # piece; panels, tables and Markdown lay out to the width (CHT-2211).
        self._stdout_console = LineConsole()
        self._stderr_console = LineConsole(stderr=True)

    @property
    def _target(self):
        return self._stderr_console if _is_json_output() else self._stdout_console

    def print(self, *args, **kwargs):
        self._target.print(*args, **kwargs)

    def log(self, *args, **kwargs):
        self._target.log(*args, **kwargs)

    def rule(self, *args, **kwargs):
        self._target.rule(*args, **kwargs)

    def print_json(self, *args, **kwargs):
        # NOTE: this is Rich chatter (pretty-printed, human-facing), not
        # the machine contract — the actual --json payload always goes
        # through cli.main.output_json to stdout.
        self._target.print_json(*args, **kwargs)

    def status(self, *args, **kwargs):
        return self._target.status(*args, **kwargs)


console = _JsonAwareConsole()


def _client():
    """Get the client singleton, resolving through cli.main for test compatibility.

    Tests patch ``cli.main.client``, so we must look it up through that module
    rather than binding it at import time via ``from ..client import client``.
    """
    return sys.modules['cli.main'].client


def _is_json_output() -> bool:
    """Late-bind to cli.main.is_json_output (same rationale as _client())."""
    return sys.modules['cli.main'].is_json_output()


# ── Non-interactive ritual attestation (CHT-1326) ────────────────────────────


def parse_attest_specs(attest_specs):
    """Parse repeated ``--attest`` values of the form
    ``ritual-name:note text`` into (name, note) pairs. Split on the
    FIRST colon so notes may contain colons; both halves must be
    non-empty (attesting without a note is what the note_required gate
    exists to prevent). A note may be @FILE or - (CHT-2728)."""
    parsed = []
    for spec in attest_specs or ():
        name, sep, note = spec.partition(":")
        name, note = name.strip(), note.strip()
        if not sep or not name or not note:
            raise click.UsageError(
                f"Invalid --attest value {spec!r}. "
                "Use --attest 'ritual-name:note text' (the note is required)."
            )
        parsed.append((name, resolve_said_value(None, None, note)))
    return parsed


def attestations(attest_specs):
    """``--attest`` values as the ``attest`` argument of
    ``client.update_issue``, which sends them with the update as one write
    (CHT-1472). A ritual named twice keeps its first note."""
    notes = {}
    for name, note in parse_attest_specs(attest_specs):
        notes.setdefault(name, note)
    return {"attest": notes} if notes else {}


def report_attested(updated):
    """Name the rituals an update recorded, and which wait for a person."""
    updated = updated or {}
    awaiting = updated.get("awaiting_approval") or []
    for name in updated.get("attested") or []:
        if name in awaiting:
            console.print(f"  [yellow]⏳[/yellow] {esc(name)} attested, pending approval")
        else:
            console.print(f"  [green]✓[/green] {esc(name)} attested")


# ── Display helpers ──────────────────────────────────────────────────────────

def ritual_line_markup(r):
    """Format a ritual display line with mode, group, and note info."""
    mode_markup = f"[dim]({esc(r['approval_mode'])})[/dim]"
    # A backslash makes the bracket literal: a bare `[deleted]` is a style
    # tag to Rich, so these labels used to vanish (CHT-1526).
    note_tag_markup = "" if r.get("note_required", True) else " [dim]\\[no note req][/dim]"
    group_tag_markup = ""
    if r.get("group_name"):
        group_tag_markup = f" [dim]\\[group: {esc(r['group_name'])}][/dim]"
    deleted_tag_markup = " [red]\\[deleted][/red]" if not r.get("is_active", True) else ""
    # Which tickets a ticket ritual applies to, at a glance (CHT-2186).
    conditions_markup = ""
    # Only a ticket ritual's conditions mean anything (PR #721 review 3).
    if r.get("conditions") and r.get("trigger") in ("ticket_close", "ticket_claim"):
        conditions_markup = f" [dim]\\[when: {esc(conditions_text(r['conditions']))}][/dim]"
    return (f"  \u2022 {esc(r['name'])} {mode_markup}{note_tag_markup}{group_tag_markup}"
            f"{deleted_tag_markup}{conditions_markup}")


def conditions_text(conditions: dict) -> str:
    """A ritual's conditions as compact JSON, e.g. {"estimate__gte": 3}."""
    import json
    # ASCII only: a control or bidi character in a value is shown as a
    # \u escape, never sent to the terminal (PR #721 review 5).
    return json.dumps(conditions, separators=(", ", ": "))


def print_ritual_prompt(prompt):
    """Print ritual prompt with markdown rendering."""
    from rich.markdown import Markdown
    from rich.padding import Padding
    console.print(Padding(Markdown(prompt), (0, 0, 0, 6)))


# ── Click parameter callbacks ────────────────────────────────────────────────


def _read_stdin() -> str:
    if sys.stdin is None:
        raise click.UsageError("Could not read standard input: it is closed")
    try:
        text = sys.stdin.read()
        # In some locales Python lets bytes that aren't text through, as
        # surrogates that nothing can send.
        text.encode("utf-8")
    except UnicodeError as exc:
        raise click.UsageError(f"Could not read standard input: not valid UTF-8 text ({exc})") from exc
    return text


def resolve_content_value(ctx, param, value):
    """Click callback: resolve a long-text option value via curl-style conventions.

    Resolution rules:
      ``-``           read stdin to EOF
      ``@@<rest>``    literal ``@<rest>`` (escape; only the leading ``@@`` is
                      unescaped, so ``@@@foo`` becomes ``@@foo``)
      ``@<path>``     read text from file at ``<path>``; missing or unreadable
                      file raises ``UsageError``
      anything else   pass through unchanged (including ``None`` and ``""``)

    Stdin is consumed only once per invocation; if multiple options on the same
    command both pass ``-``, the second sees EOF and gets an empty string.
    """
    if value in (None, ""):
        return value
    if value == "-":
        require_profile_choice()  # Not after the text is used up.
        return _read_stdin()
    if value.startswith("@@"):
        return "@" + value[2:]
    if value.startswith("@"):
        path = value[1:]
        try:
            with open(path, encoding="utf-8") as f:
                return f.read()
        except UnicodeDecodeError as exc:
            # e.g. --description @screenshot.png — not OSError (it's a
            # ValueError subclass), and this fires during Click's
            # parameter-callback phase, outside every command decorator's
            # reach; UsageError routes it through the Group-level --json
            # handling (CHT-1222).
            raise click.UsageError(
                f"Could not read content from {path!r}: not valid UTF-8 text ({exc})"
            )
        except OSError as exc:
            raise click.UsageError(
                f"Could not read content from {path!r}: {exc.strerror or exc}"
            )
    return value


# Endings that make `@name.md` a file, there or not. A handle may hold a dot
# too (`@ada.smith`, `@quill.1a2b3c4d`), so not every dot does.
_FILE_ENDINGS = tuple("""
    .md .mdx .markdown .txt .text .rst .adoc .org .log .out .err .json .jsonl .yaml .yml .toml .ini .cfg .csv
    .tsv .xml .html .htm .css .patch .diff .sql .sh .py .js .ts .tsx .jsx .rs .go .java .kt .c .h .cpp .rb
""".split())

# `/`, `./`, `../`, `~/`, or the same on Windows: only a path begins so.
_PATH_START = re.compile(r"(\.{0,2}|~|[A-Za-z]:)[/\\]")


def _names_a_file(path: str) -> bool:
    """Whether `@PATH`, all that somebody said, is a file's name. The file
    need not be there: then it is a slip, to be refused and not sent."""
    if "\n" in path:
        return False
    if _PATH_START.match(path) or path.lower().endswith(_FILE_ENDINGS) and not re.search(r"\s", path):
        return True
    if not re.search(r"[/\\]", path) and not re.search(r"\s", path):
        return False  # A mention.
    # `docs/notes`, `my notes.md`: with a space it is a file only if it is
    # there, for "@quill see src/main.py" is not one.
    return not re.search(r"\s", path) or os.path.isfile(path)


def resolve_said_value(ctx, param, value):
    """Click callback: `resolve_content_value` for words that may well begin
    with an @mention (CHT-2728). The rules are in the README, under
    "Long-text values from a file or stdin".

    What could be either is refused, never guessed: a wrong guess sends a
    file nobody meant to, or a file's name in place of what it says.
    """
    if not value:
        return value
    if value in ("-", "@-"):
        text, source = resolve_content_value(ctx, param, "-"), "standard input"
    elif value.startswith("@@"):
        rest = value[2:]
        # Not a pasted diff's "@@ -1 +1 @@".
        return value[1:] if rest and (not re.search(r"\s", rest) or _names_a_file(rest)) else value
    elif value.startswith("@") and _names_a_file(value[1:]):
        try:
            text, source = resolve_content_value(ctx, param, value), repr(value[1:])
        except click.UsageError as exc:
            raise click.UsageError(f"{exc.format_message()}. Nothing was sent. To send it as it stands, write @{value}")
    else:
        # A handle with a dot in it, and a file called just that.
        if value.startswith("@") and "." in value and not re.search(r"\s", value) and os.path.isfile(value[1:]):
            raise click.UsageError(
                f"{value} may be a mention or the file here. Nothing was sent. "
                f"Write @./{value[1:]} for the file, or @{value} for the text."
            )
        return value
    if not text.strip():
        once = " It can be read only once in a command." if source == "standard input" else ""
        raise click.UsageError(f"Nothing was sent: {source} has no text in it.{once}")
    return text.rstrip("\r\n")


def status_color_markup(status: str) -> str:
    """The Rich style for an issue status: one of a fixed set, never server text."""
    return {
        'done': 'green',
        'in_progress': 'yellow',
        'in_review': 'cyan',
        'canceled': 'red',
        'todo': 'white',
        'backlog': 'dim',
    }.get(status, 'white')


def suggest_key(name: str) -> str:
    """Suggest a team/project key from a name."""
    words = [w for w in name.upper().split() if w]
    if not words:
        return ""
    if len(words) == 1:
        return words[0][:4]
    return "".join(w[0] for w in words[:4])


def budget_source(sprint: dict) -> str | None:
    """Where a planned sprint's budget comes from (CHT-1701).

    "follows project default" until someone sets it by hand, then "set by
    hand". None for an active or completed sprint, whose budget never
    follows the default, and for a server too old to report
    ``budget_explicit``.
    """
    explicit = sprint.get("budget_explicit")
    if str(sprint.get("status", "")).lower() != "planned" or explicit is None:
        return None
    return "set by hand" if explicit else "follows project default"


def print_sprint_panel(result: dict, title: str = "Sprint"):
    """Print a sprint details panel."""
    from rich.panel import Panel

    result = with_budget_state(result)
    budget_info_markup = ""
    if result.get("budget") is not None:
        status_markup = "[red]IN ARREARS[/red]" if result["in_arrears"] else f"{esc(result['points_remaining'])} remaining"
        budget_info_markup = f"\nBudget: {esc(result['points_spent'])}/{esc(result['budget'])} ({status_markup})"
    source = budget_source(result)
    if source:
        budget_info_markup += f"\nBudget source: {esc(source)}"

    limbo_info_markup = "\n[yellow]IN LIMBO - `chaotic ritual pending` says what it waits for, and who may answer[/yellow]" if result.get("limbo") else ""

    console.print(Panel(
        f"[bold]{esc(result['name'])}[/bold]\n"
        f"Status: {esc(result['status'].title())}"
        f"{budget_info_markup}"
        f"{limbo_info_markup}",
        title=esc(title)
    ))


# ── Resolvers (parameter-explicit, no config lookups) ────────────────────────

def _found(find, rows, value):
    """``find(rows, value)``, its refusal as a CLI error."""
    try:
        return find(rows, value)
    except lookup.LookupFailed as e:
        raise click.ClickException(str(e)) from e


def resolve_sprint_id(sprint_value: str, project_id: str) -> str:
    """Resolve a sprint value to a sprint ID.

    Resolution order (first match wins):
    1. "current" → active sprint ID
    2. "next" → planned sprint ID
    3. Whatever ``lookup.find_sprint`` makes of it

    Raises ClickException on ambiguity or not found.
    """
    sprint_value = sprint_value.strip()
    if sprint_value.lower() == "current":
        current = _client().get_current_sprint(project_id)
        return current["id"]

    if sprint_value.lower() == "next":
        sprints = _client().get_sprints(project_id, status="planned")
        if not sprints:
            raise click.ClickException("No planned (next) sprint found. Use 'chaotic sprint list' to see available sprints.")
        # The server lists newest first; "next" is the planned sprint the
        # server activates next, which is the oldest (SprintService.
        # get_next_sprint orders by created_at). PR #391 review L4.
        return min(sprints, key=lambda s: s.get("created_at") or "")["id"]

    # Fetch all sprints for resolution
    sprints = _client().get_sprints(project_id, limit=1000)
    return _found(lookup.find_sprint, sprints, sprint_value)["id"]


def team_wide_or_agent_project(team_id: str, fetch):
    """``fetch(None)``, a read of ``team_id``'s team-wide data; for a
    project-scoped agent of that team, which the server refuses team-wide
    data (CHT-1780), ``fetch(project_id)`` with the one project its key
    can see instead.

    A session identity is usually such an agent, so without this a
    team-wide command failed for it with "Not authorized to access this
    team" where a project-confined form exists (CHT-1947, CHT-1949,
    CHT-1952). The 403 is the cue rather than an ``/auth/me`` call up
    front, so nobody else pays an extra request; ``get_me`` goes out with
    the same credential that was refused. Anyone else, another error, or
    a failed lookup keeps the original error, and so does an agent whose
    project is in another team: the CLI's current team is stale, and the
    refusal says so where its project's feed there would be silently
    empty (PR #498 review I1).
    """
    # The class cli.main's handle_error catches, late-bound like _client():
    # the same class as cli.client's in production, but the unit tests
    # patch cli.client, and only this one is certain to match.
    APIError = sys.modules['cli.main'].APIError

    try:
        return fetch(None)
    except APIError as refused:
        if getattr(refused, "status_code", None) != 403:
            raise
        try:
            me = _client().get_me()
        except APIError:
            raise refused from None
        if not (isinstance(me, dict) and me.get("is_agent") and me.get("agent_team_id") == team_id):
            raise
        project_id = me.get("agent_project_id")
        if not project_id:
            raise
        return fetch(project_id)


def list_documents_or_own_project(team_id: str, **filters) -> list:
    """``get_documents(team_id, **filters)``, except that a project-scoped
    agent refused the team-wide listing gets its own project's documents,
    which are all the documents it can see. Pass no ``project_id``: a
    project filter is never refused for being team-wide."""
    def listing(project_id):
        confined = {"project_id": project_id} if project_id else {}
        return _client().get_documents(team_id, **filters, **confined)

    return team_wide_or_agent_project(team_id, listing)


def resolve_document_id(doc_value: str, team_id: str) -> str:
    """Resolve a document value to a document ID.

    ``lookup.find_document`` says what a value means; the candidates are
    every document the caller can see in the team
    (``list_documents_or_own_project``; high limit to avoid pagination
    cutoff).

    Raises ClickException on ambiguity or not found.
    """
    documents = list_documents_or_own_project(team_id, limit=10000)
    if not documents:
        # Not "no documents exist" for a project-scoped agent: an empty
        # project does not mean the team has none, only none it can see.
        raise click.ClickException(
            f"Document '{doc_value}' not found: no documents are visible in the current team. "
            "Create one with 'chaotic doc create'."
        )

    return _found(lookup.find_document, documents, doc_value)["id"]


# The labels route takes any `limit` (no server cap), so a page shorter
# than this is the last one; a cap below it would cut listings short
# silently (PR #623 review).
LABEL_PAGE_SIZE = 1000


def fetch_all_labels(team_id: str) -> list:
    """Every label of a team, paging past the API's default of 100.

    No endpoint resolves a label by name, so name lookups need the whole
    list: a label beyond the first page would otherwise read as "not
    found" (CHT-1351, CHT-1711). Pages until one comes back short, or
    until a page adds nothing new (a server that ignored ``skip`` would
    otherwise loop forever).
    """
    labels: list = []
    seen: set = set()
    while True:
        kwargs = {"limit": LABEL_PAGE_SIZE}
        if labels:
            kwargs["skip"] = len(labels)
        page = _client().get_labels(team_id, **kwargs) or []
        fresh = [label for label in page if label["id"] not in seen]
        labels.extend(fresh)
        seen.update(label["id"] for label in fresh)
        if len(page) < LABEL_PAGE_SIZE or not fresh:
            return labels


# Big enough that almost every ticket is one request; the loop is the
# safety net for the rest. Matches no server cap: the API has none.
COMMENT_PAGE_SIZE = 1000


def fetch_all_comments(issue_id: str) -> list:
    """Every comment on an issue, oldest first, paging past the API's
    default of 100 (CHT-2064).

    The server orders by ``created_at`` then ``id``, so pages do not
    overlap or skip when timestamps tie.

    `issue show` used to make one request and print what came back: on a
    ticket with more than 100 comments that was the OLDEST 100, with
    nothing saying so, so a reader catching up missed everything recent.
    Pages until one comes back short, or until a page adds nothing new
    (a server that ignored ``skip`` would otherwise loop forever). The
    MCP issue_view pages the same way
    (``chaotic_mcp_tools.tools.issues._all_comments``, CHT-2073); a fix
    to one belongs in both.
    """
    comments: list = []
    seen: set = set()
    while True:
        kwargs = {"limit": COMMENT_PAGE_SIZE}
        if comments:
            kwargs["skip"] = len(comments)
        page = _client().get_comments(issue_id, **kwargs) or []
        fresh = [c for c in page if c.get("id") not in seen]
        comments.extend(fresh)
        seen.update(c.get("id") for c in fresh)
        if len(page) < COMMENT_PAGE_SIZE or not fresh:
            return comments


def resolve_label_ids(names, team_id: str) -> list[str]:
    """The ids of the team's labels that `names` mean, in order: one rule
    with the MCP tools (CHT-2231). Every page is read, or a label past the
    first would be "not found" (CHT-1351, CHT-1711)."""
    labels = fetch_all_labels(team_id)
    if not labels:
        raise click.ClickException("No labels exist. Create one with 'chaotic label create'.")
    try:
        return [_found(lookup.find_label, labels, name)["id"] for name in names]
    except click.ClickException as e:
        if len(labels) <= lookup.MAX_LISTED:
            raise
        raise click.ClickException(f"{e.format_message()} 'chaotic label list' shows them all.") from e


def assignee_on(iss: dict, who: str) -> str:
    """The id of whoever `who` names, to be given `iss`: among those in its
    own team, whichever is current."""
    m = sys.modules['cli.main']
    if who.strip().lower() == "me":
        return m.resolve_assignee_id(who)
    project_id = iss["project_id"]
    return m.resolve_assignee_id(who, _client().get_project(project_id)["team_id"], project_id)


def resolve_label_id(label_value: str, team_id: str) -> str:
    """The id of the one label `label_value` means."""
    return resolve_label_ids([label_value], team_id)[0]


def resolve_team_id(team_value: str) -> str:
    """Resolve a team value to a team ID.

    Resolution order (first match wins):
    1. Full UUID → passed through
    2. Team name → matched case-insensitively
    3. Team key → matched case-insensitively
    4. UUID prefix → matched against all teams

    Raises ClickException on ambiguity or not found.
    """
    # Fetch all teams for resolution
    teams = _client().get_teams()
    if not teams:
        raise click.ClickException("No teams exist. Create one with 'chaotic team create'.")

    # Try exact ID match first
    exact = [t for t in teams if t["id"] == team_value]
    if exact:
        return exact[0]["id"]

    # Try matching by name (case-insensitive, with null-safety)
    name_matches = [t for t in teams if (t.get("name") or "").lower() == team_value.lower()]
    if len(name_matches) == 1:
        return name_matches[0]["id"]
    if len(name_matches) > 1:
        names = "\n".join(f"  {t['id']}  ({t['name']})" for t in name_matches)
        raise click.ClickException(f"Ambiguous team name '{team_value}'. Matches:\n{names}")

    # Try matching by key (case-insensitive, with null-safety)
    key_matches = [t for t in teams if (t.get("key") or "").lower() == team_value.lower()]
    if len(key_matches) == 1:
        return key_matches[0]["id"]
    if len(key_matches) > 1:
        names = "\n".join(f"  {t['id']}  ({t['name']}, key: {t['key']})" for t in key_matches)
        raise click.ClickException(f"Ambiguous team key '{team_value}'. Matches:\n{names}")

    # Try UUID prefix match
    prefix_matches = [t for t in teams if t["id"].startswith(team_value)]
    if len(prefix_matches) == 1:
        return prefix_matches[0]["id"]
    if len(prefix_matches) > 1:
        names = "\n".join(f"  {t['id']}  ({t.get('name', 'Unnamed')})" for t in prefix_matches)
        raise click.ClickException(f"Ambiguous team ID prefix '{team_value}'. Matches:\n{names}")

    # No match found
    raise click.ClickException(f"Team '{team_value}' not found. Use 'chaotic team list' to see available teams.")


def _warn_off_scale_estimate(project_id, estimate):
    """Print (to stderr, so --json stays clean) when an estimate is off the
    project's declared estimate_scale (CHT-1365). Advisory: the write has
    already happened, and a failed lookup must not turn it into an error.
    Shared by `issue create/update` and `epic create` (CHT-1407)."""
    if estimate is None or not project_id:
        return
    try:
        scale = _client().get_project(project_id).get("estimate_scale")
    except Exception:  # noqa: BLE001 -- advisory only
        return
    warning = off_scale_warning(estimate, scale)
    if warning:
        click.echo(click.style(f"Warning: {plain(warning)}", fg="yellow"), err=True)


def print_warnings(result) -> None:
    """Print, to stderr so --json stays clean, each of the server's
    ``warnings``: an @handle that reached nobody (CHT-2270), a ticket that
    did not move when its last ritual was answered (CHT-2425)."""
    for warning in (result or {}).get("warnings") or []:
        click.echo(click.style(f"Warning: {plain(warning)}", fg="yellow"), err=True)


def _report_close_followups(result) -> None:
    """After a status change, say what closing the ticket left open
    (CHT-1901, CHT-1884), to stderr so --json stays clean. The PATCH
    response carries ``parent_prompt`` when this closed the last open
    child of an open parent (epics never close themselves), and
    ``open_children`` when the closed ticket still has open children."""
    if not isinstance(result, dict):
        return
    prompt = result.get("parent_prompt")
    if prompt:
        ident = prompt.get("identifier", "")
        click.echo(click.style(plain(prompt.get("message", "")), fg="cyan"), err=True)
        click.echo(
            f"  Close it:  chaotic issue close {ident}\n"
            f"  Add more:  chaotic issue create \"...\" --parent {ident}",
            err=True,
        )
    warning = result.get("open_children")
    if warning:
        click.echo(click.style(f"Warning: {plain(warning.get('message', ''))}", fg="yellow"), err=True)


def page_hint(command: str, flags: list[str], rows: list, limit: int, before: str | None) -> str | None:
    """The next-page hint for a newest-first list paged by ``--before``
    (CHT-1861): None when the page was short. ``flags`` are the filters
    the user passed, carried forward so the next page is of the same
    list. Raises ClickException when the server ignored ``before``: one
    older than it returns the newest entries again, so the page holds the
    cursor itself, and following the hint would loop; ``--skip`` works
    on every server."""
    if before is not None and any(row.get("id") == before for row in rows):
        raise click.ClickException(
            "This server predates --before: it listed the newest entries again. Page with --skip "
            f"instead, counting the entries already seen: {' '.join([command, *flags, '--skip', str(limit)])}"
        )
    if len(rows) < limit or not rows or not rows[-1].get("id"):
        return None
    return " ".join([command, *flags, "--before", rows[-1]["id"]])


def _named(rows: list, name: str, kind: str = "ritual", see: str | None = None, any_case: bool = False) -> dict:
    """The ritual (or ritual group) called `name`, or the one error for a
    name that isn't there."""
    def same(row_name):
        return row_name == name or (any_case and row_name.lower() == name.lower())

    row = next((r for r in rows if same(r["name"])), None)
    if row is None:
        raise Fail(f"{kind.capitalize()} '{name}' not found.", kind.replace(" ", "_") + "_not_found",
                   hint=f"Run `{see}` to see them." if see else f"Run `chaotic {kind} list` to see available {kind}s.")
    return row
