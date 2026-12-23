"""Shared resolvers and utilities for CLI commands.

Contains resolver functions that take all parameters explicitly (no config
lookups), display helpers, and other shared utilities. Decorators and resolvers
that call config functions (get_current_team, get_token, etc.) remain in
cli.main because existing tests patch those via the cli.main namespace.
"""
import re
import sys

import click
from chaotic_mcp_tools.estimates import off_scale_warning
from ..markup import LineConsole, esc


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
    exists to prevent)."""
    parsed = []
    for spec in attest_specs or ():
        name, sep, note = spec.partition(":")
        name, note = name.strip(), note.strip()
        if not sep or not name or not note:
            raise click.UsageError(
                f"Invalid --attest value {spec!r}. "
                "Use --attest 'ritual-name:note text' (the note is required)."
            )
        parsed.append((name, note))
    return parsed


def apply_ritual_attestations(issue, attest_specs):
    """Attest the named pending ticket rituals with per-ritual notes
    before a status-changing update (CHT-1326).

    This is the non-interactive close/claim path: supply every
    note-required ritual up front (``--attest close-gate:"…" --attest
    doc-refresh:"…"``) so the transition never opens a blocked intent
    it cannot attest.

    * AUTO / REVIEW rituals go through the standard attest endpoint.
    * GATE rituals go through the gate-completion endpoint (the server
      enforces that only humans may complete gates).
    * A ritual that is already attested is skipped with a notice.

    Attesting the last pending ritual may fire the one-step intent
    auto-transition server-side, in which case the subsequent status
    update is a no-op — either way the ticket ends up where the caller
    asked.
    """
    parsed = parse_attest_specs(attest_specs)
    if not parsed:
        return
    ritual_status = _client().get_pending_issue_rituals(issue["id"])
    pending = {r["name"]: r for r in ritual_status.get("pending_rituals", [])}
    completed = {r["name"] for r in ritual_status.get("completed_rituals", [])}
    for name, note in parsed:
        rit = pending.get(name)
        if rit is None:
            if name in completed:
                console.print(f"[dim]Ritual '{esc(name)}' already attested; skipping.[/dim]")
                continue
            known = ", ".join(sorted(pending)) or "none"
            raise click.ClickException(
                f"Ritual '{name}' is not a pending ticket ritual for "
                f"{issue.get('identifier', issue['id'])}. Pending: {known}."
            )
        if rit.get("attestation"):
            console.print(f"[dim]Ritual '{esc(name)}' already attested; skipping.[/dim]")
            continue
        if rit.get("approval_mode") == "gate":
            _client().complete_gate_ritual_for_issue(rit["id"], issue["id"], note)
            console.print(f"  [green]✓[/green] {esc(name)} [dim](gate completed)[/dim]")
        else:
            result = _client().attest_ritual_for_issue(rit["id"], issue["id"], note)
            if result and result.get("approved_at"):
                console.print(f"  [green]✓[/green] {esc(name)}")
            else:
                console.print(f"  [yellow]⏳[/yellow] {esc(name)} attested, pending approval")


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
        return sys.stdin.read()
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

    budget_info_markup = ""
    if result.get("budget") is not None:
        remaining = result["budget"] - result["points_spent"]
        status_markup = "[red]IN ARREARS[/red]" if remaining < 0 else f"{esc(remaining)} remaining"
        budget_info_markup = f"\nBudget: {esc(result['points_spent'])}/{esc(result['budget'])} ({status_markup})"
    source = budget_source(result)
    if source:
        budget_info_markup += f"\nBudget source: {esc(source)}"

    limbo_info_markup = "\n[yellow]IN LIMBO - pending rituals[/yellow]" if result.get("limbo") else ""

    console.print(Panel(
        f"[bold]{esc(result['name'])}[/bold]\n"
        f"Status: {esc(result['status'].title())}"
        f"{budget_info_markup}"
        f"{limbo_info_markup}",
        title=esc(title)
    ))


# ── Resolvers (parameter-explicit, no config lookups) ────────────────────────

def resolve_sprint_id(sprint_value: str, project_id: str) -> str:
    """Resolve a sprint value to a sprint ID.

    Resolution order (first match wins):
    1. "current" → active sprint ID
    2. "next" → planned sprint ID
    3. Full UUID → passed through
    4. Sprint number → bare number matches sprint name containing that number
    5. Sprint name → exact match, case-insensitive
    6. Sprint name → substring match, case-insensitive
    7. UUID prefix → matched against project sprints

    Raises ClickException on ambiguity or not found.
    """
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
    sprints = _client().get_sprints(project_id)
    if not sprints:
        raise click.ClickException("No sprints exist for this project. Use 'chaotic sprint current' to create the initial sprint.")

    # Try exact ID match first
    exact = [s for s in sprints if s["id"] == sprint_value]
    if exact:
        return exact[0]["id"]

    # Try sprint number match — bare "44" matches "Sprint 44" etc. (CHT-892)
    if sprint_value.isdigit():
        pattern = r'\b' + re.escape(sprint_value) + r'\b'
        num_matches = [
            s for s in sprints
            if re.search(pattern, s.get("name") or "")
        ]
        if len(num_matches) == 1:
            return num_matches[0]["id"]
        if len(num_matches) > 1:
            names = "\n".join(f"  {s['id']}  ({s['name']})" for s in num_matches)
            raise click.ClickException(f"Ambiguous sprint number '{sprint_value}'. Matches:\n{names}")

    # Try matching by name (case-insensitive, with null-safety)
    # Note: (s.get("name") or "") handles both missing keys AND None values
    name_matches = [s for s in sprints if (s.get("name") or "").lower() == sprint_value.lower()]
    if len(name_matches) == 1:
        return name_matches[0]["id"]
    if len(name_matches) > 1:
        names = "\n".join(f"  {s['id']}  ({s['name']})" for s in name_matches)
        raise click.ClickException(f"Ambiguous sprint name '{sprint_value}'. Matches:\n{names}")

    # Try substring match on name (case-insensitive)
    substr_matches = [s for s in sprints if sprint_value.lower() in (s.get("name") or "").lower()]
    if len(substr_matches) == 1:
        return substr_matches[0]["id"]
    if len(substr_matches) > 1:
        names = "\n".join(f"  {s['id']}  ({s['name']})" for s in substr_matches)
        raise click.ClickException(f"Ambiguous sprint name substring '{sprint_value}'. Matches:\n{names}")

    # Try UUID prefix match
    prefix_matches = [s for s in sprints if s["id"].startswith(sprint_value)]
    if len(prefix_matches) == 1:
        return prefix_matches[0]["id"]
    if len(prefix_matches) > 1:
        names = "\n".join(f"  {s['id']}  ({s['name']})" for s in prefix_matches)
        raise click.ClickException(f"Ambiguous sprint ID prefix '{sprint_value}'. Matches:\n{names}")

    # No match found
    raise click.ClickException(f"Sprint '{sprint_value}' not found. Use 'chaotic sprint list' to see available sprints.")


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

    Resolution order (first match wins), against every document the
    caller can see in the team (``list_documents_or_own_project``; high
    limit to avoid pagination cutoff):
    1. Exact id
    2. Document title → matched case-insensitively
    3. UUID prefix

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

    # Try exact ID match first
    exact = [d for d in documents if d["id"] == doc_value]
    if exact:
        return exact[0]["id"]

    # Try matching by title (case-insensitive, with null-safety)
    title_matches = [d for d in documents if (d.get("title") or "").lower() == doc_value.lower()]
    if len(title_matches) == 1:
        return title_matches[0]["id"]
    if len(title_matches) > 1:
        titles = "\n".join(f"  {d['id']}  ({d['title']})" for d in title_matches)
        raise click.ClickException(f"Ambiguous document title '{doc_value}'. Matches:\n{titles}")

    # Try UUID prefix match
    prefix_matches = [d for d in documents if d["id"].startswith(doc_value)]
    if len(prefix_matches) == 1:
        return prefix_matches[0]["id"]
    if len(prefix_matches) > 1:
        titles = "\n".join(f"  {d['id']}  ({d.get('title', 'Untitled')})" for d in prefix_matches)
        raise click.ClickException(f"Ambiguous document ID prefix '{doc_value}'. Matches:\n{titles}")

    # No match found
    raise click.ClickException(f"Document '{doc_value}' not found. Use 'chaotic doc list' to see available documents.")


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


def resolve_label_id(label_value: str, team_id: str) -> str:
    """Resolve a label value to a label ID.

    Resolution order (first match wins):
    1. Full UUID → passed through
    2. Label name → matched case-insensitively
    3. UUID prefix → matched against team labels

    Raises ClickException on ambiguity or not found.
    """
    # Fetch all labels for resolution: the API default page is 100, and a
    # real label past it would surface as "no label matching 'x'" -- a
    # false negative that reads like user error (CHT-1351, CHT-1711).
    labels = fetch_all_labels(team_id)
    if not labels:
        raise click.ClickException("No labels exist. Create one with 'chaotic label create'.")

    # Try exact ID match first
    exact = [l for l in labels if l["id"] == label_value]
    if exact:
        return exact[0]["id"]

    # Try matching by name (case-insensitive, with null-safety)
    name_matches = [l for l in labels if (l.get("name") or "").lower() == label_value.lower()]
    if len(name_matches) == 1:
        return name_matches[0]["id"]
    if len(name_matches) > 1:
        names = "\n".join(f"  {l['id']}  ({l['name']})" for l in name_matches)
        raise click.ClickException(f"Ambiguous label name '{label_value}'. Matches:\n{names}")

    # Try UUID prefix match
    prefix_matches = [l for l in labels if l["id"].startswith(label_value)]
    if len(prefix_matches) == 1:
        return prefix_matches[0]["id"]
    if len(prefix_matches) > 1:
        names = "\n".join(f"  {l['id']}  ({l.get('name', 'Unnamed')})" for l in prefix_matches)
        raise click.ClickException(f"Ambiguous label ID prefix '{label_value}'. Matches:\n{names}")

    # No match found
    raise click.ClickException(f"Label '{label_value}' not found. Use 'chaotic label list' to see available labels.")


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
        click.echo(click.style(f"Warning: {warning}", fg="yellow"), err=True)


def print_warnings(result) -> None:
    """Print, to stderr so --json stays clean, each of the server's
    ``warnings``: an @handle that reached nobody (CHT-2270), a ticket that
    did not move when its last ritual was answered (CHT-2425)."""
    for warning in (result or {}).get("warnings") or []:
        click.echo(click.style(f"Warning: {warning}", fg="yellow"), err=True)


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
        click.echo(click.style(prompt.get("message", ""), fg="cyan"), err=True)
        click.echo(
            f"  Close it:  chaotic issue close {ident}\n"
            f"  Add more:  chaotic issue create \"...\" --parent {ident}",
            err=True,
        )
    warning = result.get("open_children")
    if warning:
        click.echo(click.style(f"Warning: {warning.get('message', '')}", fg="yellow"), err=True)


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

