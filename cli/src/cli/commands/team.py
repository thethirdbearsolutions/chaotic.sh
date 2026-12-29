"""Team management commands."""
import re
import sys
import unicodedata
from datetime import datetime, timezone
from urllib.parse import urlsplit

import click
from chaotic_mcp_tools import names

from ..aliases import UseAliasGroup
from ..output import Fail, yes_option
from .. import config as cfg
from ..local_host import is_local_host
from ..web_links import reachable_link
from ..markup import Table, esc
from rich.panel import Panel

from .shared import _client, console, page_hint, resolve_content_value

# What a team can hide from its web app; the server keeps the same list
# (backend app.schemas.team.HIDEABLE_FIELDS, CHT-2789).
HIDEABLE_FIELDS = ("due_date", "estimate", "issue_type", "labels", "templates")


def _not_applied(team: dict, hide, show) -> bool:
    """Whether the team as saved lacks a field it was asked to hide, or
    still has one it was asked to show."""
    hidden = set(team.get("hidden_fields") or ())
    return bool(set(hide) - hidden or set(show) & hidden)


# The server's TeamActivityAction values (backend app/enums.py), listed
# here so --help shows them and a typo is refused before any request. The
# CLI cannot import the backend; e2e's test_teams.py checks the two lists
# are equal, so a new action fails there until it is added here.
TEAM_ACTIVITY_ACTIONS = [
    "member_added", "member_removed", "role_changed", "invitation_created",
    "invitation_cancelled", "invitation_accepted", "verification_code_issued",
    "ownership_transferred", "invitation_invalidated",
]


def _project_in_team(project_id: str, team_id: str) -> bool | None:
    """Whether the project is one of the team's (CHT-2184): True, False
    (another team's, or not found: a project you cannot see answers like a
    missing one), or None when it could not be told (network, 5xx, 401),
    which keeps the project rather than dropping it on a transient error."""
    try:
        return _client().get_project(project_id).get("team_id") == team_id
    except Exception as e:
        if getattr(e, "status_code", None) == 404:
            return False
        return None


def _who(name, user_id) -> str:
    """A user as the activity log shows them: name, else id (a user since
    deleted keeps only the id), else nobody."""
    return name or user_id or ""


def _avatar_name(entry) -> str:
    """The name, after the avatar when the avatar is an emoji (an image
    URL cannot show in a terminal)."""
    # Control characters never reach the terminal, whatever was stored
    # before the server cleaned avatars (PR #516 review).
    avatar = "".join(c for c in entry.get("avatar_url") or "" if unicodedata.category(c) != "Cc").strip()
    if avatar and len(avatar) <= 8 and "/" not in avatar:
        return f"{avatar} {entry['name']}"
    return entry["name"]


def roster_role(entry) -> str:
    """A person's role; an agent's kind, and whether it is idle or asleep."""
    if not entry.get("is_agent"):
        return entry.get("role") or ""
    role = f"agent ({entry.get('kind') or 'assistant'})"
    return f"{role}, idle" if entry.get("idle") else f"{role}, asleep" if entry.get("asleep") else role


def profile_markup(entry) -> str:
    """A teammate's self-written identity (CHT-1979) as Rich markup for a
    panel. Every value is the member's own text, so all of it is escaped."""
    title_markup = esc(_avatar_name(entry))
    if entry.get("pronouns"):
        title_markup += f" [dim]({esc(entry['pronouns'])})[/dim]"
    lines_markup = [f"[bold]{title_markup}[/bold]"]
    if entry.get("tagline"):
        lines_markup.append(f"[italic]{esc(entry['tagline'])}[/italic]")
    facts_markup = []
    if entry.get("mention_handle"):
        facts_markup.append(f"@{esc(entry['mention_handle'])}")
    role = roster_role(entry)
    if role:
        facts_markup.append(esc(role))
    if entry.get("owner_name"):
        facts_markup.append(f"owned by {esc(entry['owner_name'])}")
    if facts_markup:
        lines_markup.append("[dim]" + " · ".join(facts_markup) + "[/dim]")
    lines_markup.append("")
    lines_markup.append(esc(entry["bio"]) if entry.get("bio") else "[dim]No bio yet.[/dim]")
    return "\n".join(lines_markup)


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _pending_invitation(error):
    """For the 409 refusing an address that already has a pending
    invitation (CHT-1824): (invitation_id or None, hint). None for any
    other error. A server older than CHT-1824 sends a plain string with
    no id."""
    if getattr(error, "status_code", None) != 409:
        return None
    detail = getattr(error, "detail", None)
    if isinstance(detail, dict):
        if detail.get("error_code") != "invitation_pending":
            return None
        inv_id = detail.get("invitation_id")
        inv_id = inv_id if isinstance(inv_id, str) and inv_id else None
    elif isinstance(detail, str) and "pending invitation" in detail:
        inv_id = None
    else:
        return None
    target = inv_id or "<id from `chaotic team invitations`>"
    return inv_id, f"To send a new link: `chaotic team cancel-invite {target}`, then invite again."


def invite_link_for_display(accept_url: str, web_url: str | None) -> str:
    """The accept link to print (CHT-1822).

    The server builds the link from APP_BASE_URL, whose default is
    http://localhost:24267. A server that never set it hands out a link
    no remote invitee can open. When the link names a local-only host
    (is_local_host: loopback or 0.0.0.0/::) and the server this profile
    talks to is not on one, rebuild the link on that server's URL. Only
    the path (/invite/<token>) is kept from the server's link. Anything
    else is printed as the server sent it."""
    return reachable_link(accept_url, web_url)


# The server's tokens are secrets.token_urlsafe(32): 43 characters of
# this alphabet. Same rule as inviteToken in frontend/src/invite.js.
INVITE_TOKEN_RE = re.compile(r"[A-Za-z0-9_-]{16,128}")


def invite_token_from_arg(value: str) -> tuple[str, str | None]:
    """The token in ``chaotic team accept-invite``'s argument (CHT-1823),
    and the host of the link it came from (None when there is none).

    The argument is the bare token or the link an admin hands out,
    ``https://host/invite/<token>``; the token is the link's last path
    segment, and the segment before it must be ``invite``. A link
    without a scheme (``host/invite/<token>``) is read as a path, so it
    has no host. Either way the token must match INVITE_TOKEN_RE, so
    nothing else (``..``, a trailing ``.`` or ``>`` from a paste, ``#``,
    ``?``, control or zero-width characters) reaches the request path.
    Raises click.UsageError otherwise; the message never repeats the
    argument, because it is a credential."""
    bad = click.UsageError(
        "That is not an invitation link or token. Pass the whole link "
        "(https://<host>/invite/<token>) or just the token."
    )
    text = value.strip()
    host = None
    if "/" in text:
        try:
            parts = urlsplit(text)
            host = parts.hostname if parts.scheme else None
        except ValueError:
            raise bad from None
        segments = [s for s in parts.path.split("/") if s]
        if len(segments) < 2 or segments[-2] != "invite":
            raise bad
        text = segments[-1]
    if not INVITE_TOKEN_RE.fullmatch(text):
        raise bad
    return text, host


# An argument that is not a known option, not an option's value, matches
# INVITE_TOKEN_RE and is not option-shaped (lowercase letters, digits and
# dashes, like every option name) is a token, even when it starts with
# "-" (CHT-2173). A random 43-character token is option-shaped about once
# in ten billion; such a token still works after `--`.
_OPTION_SHAPED_RE = re.compile(r"-[-a-z0-9]*")
_TOKEN_SHOWN = "<token>"


_TOKEN_RUN_RE = re.compile(r"[A-Za-z0-9_-]{16,}")


def _hide_tokens(message: str) -> str:
    """`message` with every run of 16 or more token characters shown as
    <token>, wherever it sits (a pasted link, a trailing "." from a
    paste), except an option-shaped run such as a mistyped option name,
    which the user needs to see (CHT-2173, PR #707 review)."""
    return _TOKEN_RUN_RE.sub(
        lambda m: m.group(0) if _OPTION_SHAPED_RE.fullmatch("-" + m.group(0).lstrip("-")) else _TOKEN_SHOWN,
        message,
    )


class _AcceptInviteCommand(click.Command):
    """accept-invite's command (CHT-2173). Invitation tokens are URL-safe
    base64, so some start with "-", and Click would read one as an
    unknown option and refuse it. Before Click parses, each token-shaped
    argument is swapped in place for a placeholder (so the order of the
    arguments, and every Click error about them, stays as typed) and put
    back as LINK_OR_TOKEN afterwards. A typo such as ``--jsn`` is
    option-shaped, so it still gets Click's "No such option".

    The token is a credential, so no usage error repeats it: every run
    of token characters in a Click error message that is not
    option-shaped is shown as <token> (an extra argument, a token or
    link pasted twice, a token with a trailing "." from a paste)."""

    def parse_args(self, ctx, args):
        takes_value = set()
        known = set(ctx.help_option_names)
        for param in self.params:
            if isinstance(param, click.Option):
                known.update(param.opts)
                known.update(param.secondary_opts)
                if not param.is_flag and not param.count:
                    takes_value.update(param.opts)
        swapped, tokens, i = [], [], 0
        while i < len(args):
            arg = args[i]
            if arg == "--":
                swapped.extend(args[i:])
                break
            if arg in takes_value and i + 1 < len(args):
                swapped.extend(args[i:i + 2])
                i += 2
                continue
            if (arg.startswith("-") and arg not in known and arg.split("=", 1)[0] not in known
                    and INVITE_TOKEN_RE.fullmatch(arg) and not _OPTION_SHAPED_RE.fullmatch(arg)):
                tokens.append(arg)
                swapped.append(_TOKEN_SHOWN)
            else:
                swapped.append(arg)
            i += 1
        try:
            rest = super().parse_args(ctx, swapped)
        except click.UsageError as e:
            e.message = _hide_tokens(e.message)
            raise
        if tokens and ctx.params.get("invitation") == _TOKEN_SHOWN:
            ctx.params["invitation"] = tokens[0]
        return rest


def _host_key(host: str) -> str:
    """A hostname in the form foreign_invite_host compares: without case or
    a trailing dot, and with each punycode (``xn--``) label decoded, so an
    IDN host and its ASCII form compare equal (CHT-1826).

    Decoding rather than encoding: Python's ``idna`` codec is IDNA 2003,
    whose nameprep maps ``ß`` to ``ss``, so encoding would call
    ``faß.de`` and ``fass.de`` the same host and hide a real mismatch.
    An ``xn--`` label is decoded only when the result is non-ASCII, already
    NFC and lowercase, and re-encodes to the same label: two ACE labels are
    different DNS names, so one that would only match another host after
    normalising (U+212A KELVIN SIGN + "anban" vs ``kanban``, a decomposed
    or uppercase ``ü``) must not compare equal to it. Any other ``xn--``
    label, and one longer than DNS's 63 octets (punycode decoding is
    quadratic), stays as written: still compared, never fatal.
    """
    labels = []
    for label in host.rstrip(".").split("."):
        label = label.lower()
        if label.startswith("xn--") and len(label) <= 63:
            try:
                decoded = label[4:].encode("ascii").decode("punycode")
            except (UnicodeError, ValueError):
                decoded = None
            if decoded and not decoded.isascii() \
                    and unicodedata.normalize("NFC", decoded).lower() == decoded \
                    and decoded.encode("punycode").decode("ascii") == label[4:]:
                label = decoded
        labels.append(unicodedata.normalize("NFC", label).lower())
    return ".".join(labels)


def foreign_invite_host(link_host: str | None, web_url: str | None) -> str | None:
    """The configured server's host when an invitation link names another
    host, else None (CHT-1823).

    Hostnames are compared without case or a trailing dot, with punycode
    labels decoded (_host_key: an IDN matches its xn-- form), and ports are
    ignored (a server behind a proxy is reached on another port than its
    own). A link on a local-only host (is_local_host) is not foreign when
    the configured server is local-only too: both are this machine."""
    if not link_host:
        return None
    try:
        here = urlsplit(web_url or "").hostname
    except ValueError:
        here = None
    if not here:
        return None
    if _host_key(link_host) == _host_key(here):
        return None
    if is_local_host(link_host) and is_local_host(here):
        return None
    return here


def _parse_time(value):
    if not isinstance(value, str):
        return None
    try:
        moment = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return moment if moment.tzinfo else moment.replace(tzinfo=timezone.utc)


def _span(seconds: float) -> str:
    seconds = abs(seconds)
    if seconds < 3600:
        return f"{max(1, round(seconds / 60))} min"
    if seconds < 2 * 86400:
        return f"{round(seconds / 3600)} h"
    return f"{round(seconds / 86400)} days"


def signed_up_relative(signed_up, invited) -> str:
    """The account's signup time against the invitation's creation
    (CHT-1828): an account made before the invitation went out was not
    made for it."""
    a, b = _parse_time(signed_up), _parse_time(invited)
    if a is None or b is None:
        return "invitation time unknown"
    delta = (a - b).total_seconds()
    if delta >= 0:
        return f"{_span(delta)} after the invitation was created"
    return f"{_span(delta)} before the invitation was created"


def register(cli):
    """Register team commands on the CLI group."""

    @cli.group(cls=UseAliasGroup)
    def team():
        """Team management commands."""
        pass

    @team.command("list")
    @_main().require_auth
    @_main().handle_error
    def team_list():
        """List all your teams."""
        m = _main()
        teams = _client().get_teams()
        if m.is_json_output():
            m.output_json(teams)
            return
        if not teams:
            console.print("[yellow]No teams found. Create one with 'chaotic team create'[/yellow]")
            return

        current = m.get_current_team()
        table = Table(title="Teams")
        table.add_column("ID", style="dim")
        table.add_column("Key")
        table.add_column("Name")
        table.add_column("Current")

        for t in teams:
            is_current = "\u2713" if t["id"] == current else ""
            table.add_row(t["id"], t["key"], t["name"], is_current)

        console.print(table)

    @team.command("create")
    @click.argument("name")
    @click.argument("key")
    @click.option("--description", default="", callback=resolve_content_value)
    @_main().require_auth
    @_main().handle_error
    def team_create(name, key, description):
        """Create a new team."""
        m = _main()
        result = _client().create_team(name, key.upper(), description or None)
        m.set_current_team(result["id"])
        if m.is_json_output():
            m.output_json(result)
            return
        console.print(f"[green]Team created: {esc(result['name'])} ({esc(result['key'])})[/green]")
        console.print(f"[dim]Set as current team[/dim]")
        m.warn_env_override("team")

    @team.command("use")
    @click.argument("team_id")
    @_main().require_auth
    @_main().handle_error
    def team_use(team_id):
        """Set current team.

        TEAM_ID can be a full ID, name, key, or a prefix. The team is saved
        where the current one is set: a local .chaotic if it holds one, else
        the global config if it does, else a new local .chaotic. The current
        project is kept when it is in the new team, and cleared otherwise.
        """
        m = _main()
        team_id = m.resolve_team_id(team_id)

        t = _client().get_team(team_id)
        # Write the file the current team came from (CHT-2184): a team set
        # only in the global config is replaced there, so a stale one is
        # fixed in every directory, not shadowed by a new local .chaotic.
        local_conf = cfg.load_local_config()
        global_conf = cfg.load_global_config()
        use_global = "current_team" not in local_conf and "current_team" in global_conf
        project_id = cfg.load_config().get("current_project")

        # A project of another team is cleared where it would be used with
        # the new team: in the file the team is saved in, and in the other
        # file only when that file holds no team of its own (a global file
        # that keeps its own team and project is another directory's
        # default and stays as it is; PR #716 review 1). A lookup that
        # fails for any reason but "not found" keeps the project and says
        # so (review 2).
        cache: dict = {}

        def in_team(pid):
            if pid not in cache:
                cache[pid] = _project_in_team(pid, team_id)
            return cache[pid]

        to_clear = []
        for local, conf in ((True, local_conf), (False, global_conf)):
            held = conf.get("current_project")
            writes_here = local != use_global
            if not held or not (writes_here or "current_team" not in conf):
                continue
            if in_team(held) is False:
                to_clear.append(local)
        # Project first, then the team: a failed write never leaves the new
        # team paired with the old team's project (review 8).
        for local in to_clear:
            m.set_current_project(None, local=local)
        m.set_current_team(team_id, local=not use_global)

        new_project = cfg.load_config().get("current_project")
        written = cfg.get_global_config_file() if use_global else cfg.get_local_config_path()
        if written.is_dir():
            # The home directory: save_local_config wrote the global file.
            written = cfg.get_global_config_file()
        console.print(f"[green]Switched to team: {esc(t['name'])}[/green]")
        console.print(f"[dim]Saved in {esc(str(written))}[/dim]", soft_wrap=True)
        if project_id and not new_project:
            console.print("[dim]Current project cleared: it is in another team. "
                          "Choose one with 'chaotic project use KEY'.[/dim]")
        elif new_project:
            verdict = in_team(new_project)
            if verdict is True:
                console.print("[dim]Kept the current project: it is in this team.[/dim]")
            elif verdict is False:
                # Left alone because the file it is in keeps its own team.
                # Where it is set now, after the writes (PR #716 re-review N1).
                source = (cfg.get_local_config_path() if "current_project" in cfg.load_local_config()
                          else cfg.get_global_config_file())
                console.print(f"[yellow]The current project, set in {esc(str(source))}, is in another team. "
                              "Choose one for this team with 'chaotic project use KEY'.[/yellow]", soft_wrap=True)
            else:
                console.print("[yellow]Could not check whether the current project is in this team; "
                              "kept it. Run 'chaotic status' to see it, or 'chaotic project use KEY'.[/yellow]")
        m.warn_env_override("team")

    @team.command("show")
    @_main().require_team
    @_main().handle_error
    def team_show():
        """Show current team details."""
        m = _main()
        t = _client().get_team(m.get_current_team())
        if m.is_json_output():
            m.output_json(t)
            return
        hidden = t.get("hidden_fields")
        console.print(Panel(
            f"[bold]{esc(t['name'])}[/bold]\n"
            f"Key: {esc(t['key'])}\n"
            f"Description: {esc(t.get('description') or 'None')}"
            # A server older than the setting sends no list: say nothing then.
            + (f"\nHidden in the web app: {esc(', '.join(hidden)) if hidden else 'nothing'}"
               if hidden is not None else ""),
            title="Current Team"
        ))

    @team.command("update")
    @click.option("--name", help="New team name")
    @click.option("--description", help="New description ('' clears it)", callback=resolve_content_value)
    @click.option("--hide", "hide", multiple=True, type=click.Choice(HIDEABLE_FIELDS),
                  help="Leave this field out of the team's web app (repeatable)")
    @click.option("--show", "show", multiple=True, type=click.Choice(HIDEABLE_FIELDS),
                  help="Show this field in the team's web app again (repeatable)")
    @_main().require_team
    @_main().handle_error
    def team_update(name, description, hide, show):
        """Change the current team's name, description, or the fields its
        web app hides (admins only).

        Hiding is display only: the API, CLI and MCP keep every field, and
        the web app still shows a value a ticket already has. For example:

        \b
            chaotic team update --hide due_date --hide estimate
        """
        m = _main()
        if name is None and description is None and not hide and not show:
            raise click.UsageError("Nothing to change: give --name, --description, --hide or --show.")
        both = sorted(set(hide) & set(show))
        if both:
            raise click.UsageError(f"Cannot both hide and show {', '.join(both)}.")
        team_id = m.get_current_team()
        changes = {}
        if name is not None:
            changes["name"] = name
        if description is not None:
            changes["description"] = description or None
        if hide or show:
            # Only to find a server too old to hide fields at all; the change
            # itself is made on the server (CHT-2800).
            team_now = _client().get_team(team_id)
            if "hidden_fields" not in team_now:
                # An older server would ignore the field: refuse before changing anything.
                raise click.ClickException(
                    "This server is too old to hide fields; nothing was changed. Upgrade it first.")
            # The server changes the list as it stands when it saves, so an
            # admin changing it at the same time keeps theirs (CHT-2800).
            if hide:
                changes["hide_fields"] = sorted(set(hide))
            if show:
                changes["show_fields"] = sorted(set(show))
        t = _client().update_team(team_id, **changes)
        if (hide or show) and "hidden_fields" in t and _not_applied(t, hide, show):
            # A server from before CHT-2800 knows the list but not a change
            # to it, and ignores one: write the whole list, as it did then.
            current = t.get("hidden_fields") or []
            try:
                t = _client().update_team(team_id, hidden_fields=sorted((set(current) | set(hide)) - set(show)))
            except Exception as e:
                changed = " and ".join(w for w, v in (("name", name), ("description", description)) if v is not None)
                if not changed:
                    raise
                # The first write went in: say so, not only what failed (PR #979 review).
                raise click.ClickException(
                    f"The {changed} {'were' if ' and ' in changed else 'was'} changed, but the fields were not "
                    f"hidden or shown: {e}") from e
        if (hide or show) and "hidden_fields" not in t:
            # An older server ignores a field it doesn't know (CHT-2789).
            changed = " and ".join(w for w, v in (("name", name), ("description", description)) if v is not None)
            raise click.ClickException(
                "This server is too old to hide fields; nothing was hidden or shown. Upgrade it first."
                + (f" The {changed} {'were' if ' and ' in changed else 'was'} changed." if changed else "")
            )
        if m.is_json_output():
            m.output_json(t)
            return
        console.print(f"[green]Team {esc(t['name'])} updated.[/green]")
        if hide or show:
            hidden = t.get("hidden_fields") or []
            console.print(f"Hidden in the web app: {esc(', '.join(hidden)) if hidden else 'nothing'}")

    @team.command("members")
    @_main().require_team
    @_main().handle_error
    def team_members():
        """List team members."""
        m = _main()
        members = _client().get_team_members(m.get_current_team())
        if m.is_json_output():
            m.output_json(members)
            return
        table = Table(title="Team Members")
        table.add_column("Name")
        # The @handle that reaches exactly this member (CHT-1731).
        table.add_column("Handle")
        table.add_column("Email")
        table.add_column("Role")

        for member in members:
            handle = f"@{member['mention_handle']}" if member.get("mention_handle") else ""
            table.add_row(member.get("user_name", "Unknown"), handle, member.get("user_email", ""), member["role"])

        console.print(table)

    @team.command("roster")
    @click.option("--all", "show_all", is_flag=True, help="Also list idle session identities.")
    @_main().require_team
    @_main().handle_error
    def team_roster(show_all):
        """Show everyone on the team, people and agents, with their identities.

        Each teammate writes their own: `chaotic auth profile`. See one in
        full with `chaotic team whois <name>`. Idle session identities (keys
        unused for 7 days) are left out unless --all.
        """
        m = _main()
        roster = _client().get_team_roster(m.get_current_team(), include_idle=show_all)
        if m.is_json_output():
            m.output_json(roster)
            return
        table = Table(title="Team Roster")
        table.add_column("Name")
        table.add_column("Handle")
        table.add_column("Pronouns")
        table.add_column("Role")
        table.add_column("Tagline")
        for entry in roster:
            handle = f"@{entry['mention_handle']}" if entry.get("mention_handle") else ""
            table.add_row(
                _avatar_name(entry), handle, entry.get("pronouns") or "",
                roster_role(entry), entry.get("tagline") or "",
            )
        console.print(table)

    @team.command("whois")
    @click.argument("who")
    @_main().require_team
    @_main().handle_error
    def team_whois(who):
        """Show a teammate's profile: name, pronouns, tagline, bio.

        WHO is a name, @handle, email, user ID (or prefix), or `me`.
        """
        m = _main()
        roster = _client().get_team_roster(m.get_current_team(), include_idle=True)
        from chaotic_mcp_tools.tools.team import ambiguous_message, roster_lookup

        # `me` is always the caller, even beside a teammate named "Me".
        hits = [] if who.strip().casefold() == "me" else roster_lookup(roster, who)
        if len(hits) > 1:
            raise click.ClickException(ambiguous_message(who, hits, roster))
        entry = hits[0] if hits else None
        if entry is None and not who.strip().startswith("@"):
            # An email or `me`: the resolver knows those.
            try:
                user_id = m.resolve_assignee_id(who)
            except click.ClickException as e:
                # Not found is answered below, as a teammate, not an
                # assignee; anything else (an ambiguous id prefix) stands.
                if "not found" not in e.message:
                    raise
                user_id = None
            entry = next((e for e in roster if e["user_id"] == user_id), None)
        if entry is None:
            raise click.ClickException(f"{who!r} is not on this team's roster.")
        if m.is_json_output():
            m.output_json(entry)
            return
        console.print(Panel(profile_markup(entry), title="Profile", expand=False))

    @team.command("invite")
    @click.argument("email")
    @click.option("--role", default="member", type=click.Choice(["member", "admin"]))
    @_main().require_team
    @_main().handle_error
    def team_invite(email, role):
        """Invite a member to the team.

        Prints the invitation link, once, for you to send them yourself
        (CHT-1794). When the server emails it too, the email is only
        queued: if it does not arrive, send them the link (CHT-1824)."""
        m = _main()
        try:
            invitation = _client().invite_member(m.get_current_team(), email, role)
        except m.APIError as e:
            pending = _pending_invitation(e)
            if pending is None:
                raise
            inv_id, hint = pending
            raise Fail(str(e), "invitation_pending", hint=hint, invitation_id=inv_id) from e
        invitation = invitation if isinstance(invitation, dict) else {}
        accept_url = invitation.get("accept_url")
        link = invite_link_for_display(accept_url, m.get_web_url()) if accept_url else None
        if m.is_json_output():
            m.output_json({**invitation, "accept_url": link} if link else invitation)
            return
        console.print(f"[green]Invitation created for {esc(email)}[/green]")
        if not link:
            # A server older than CHT-1824 sends no link when it has SMTP
            # (and one older than CHT-1794 never does): say nothing about
            # whether an email went out.
            console.print(
                "[yellow]If this server sends email, the link went to them by email; "
                "delivery isn't confirmed. If it does not arrive, cancel this invitation "
                "and invite again.[/yellow]"
            )
            return
        if invitation.get("email_queued") is True:
            console.print(
                f"[yellow]An email was queued to {esc(email)}; delivery isn't confirmed, "
                "so you can also pass on this link. It is shown only now.[/yellow]"
            )
        else:
            console.print(
                "[yellow]This server does not send email: send this link to them yourself. "
                "It is shown only now.[/yellow]"
            )
        # Unwrapped and unstyled, so it copies as one line.
        console.print(esc(link), soft_wrap=True, highlight=False)

    @team.command("accept-invite", cls=_AcceptInviteCommand)
    @click.argument("invitation", metavar="LINK_OR_TOKEN")
    @click.option("--code", default=None,
                  help="A code a team admin gave you for this invitation, or one emailed to you "
                       "(when the server needs a verified address).")
    @_main().require_auth
    @_main().handle_error
    def team_accept_invite(invitation, code):
        """Accept a team invitation.

        LINK_OR_TOKEN is the invitation link you were sent
        (https://<host>/invite/<token>) or just its token, even one that
        starts with "-". The invitation is accepted on the server this
        CLI is configured for; if the link names another host, a warning
        says so.

        When the server needs a verified address and the verification
        email never arrives, a team admin can give you a code for this
        invitation (CHT-1828): pass it with --code. It lets you accept
        this invitation only; it does not verify your address.
        """
        m = _main()
        token, link_host = invite_token_from_arg(invitation)
        here = foreign_invite_host(link_host, m.get_web_url())
        if here:
            # Hosts come from a pasted link: drop control characters so
            # they cannot drive the terminal.
            shown_link, shown_here = (
                "".join(c for c in h if c.isprintable()) for h in (link_host, here)
            )
            if is_local_host(link_host):
                # CHT-1822: a server with APP_BASE_URL unset hands out
                # localhost links; the token is most likely for this server.
                advice = ("The link names a local-only host, so it probably came from "
                          "this server with APP_BASE_URL unset.")
            else:
                advice = ("If that fails, rerun with --profile set to a profile for "
                          "the link's server.")
            click.echo(click.style(
                f"Warning: this invitation link is for {shown_link}, but the CLI is "
                f"configured for {shown_here}. Accepting it on {shown_here}. {advice}",
                fg="yellow"), err=True)
        try:
            member = (
                _client().accept_invitation(token, code) if code else _client().accept_invitation(token)
            )
        except m.APIError as e:
            # CHT-1790: with SMTP configured the server requires a verified
            # address; say how to get one instead of the bare refusal.
            detail = getattr(e, "detail", None)
            if not (isinstance(detail, dict) and detail.get("error_code") == "email_unverified"):
                raise
            hint = ("Verify your email address first: run `chaotic auth verify-email`, then accept again. "
                    "If the email never arrives, ask the team's admin for a code and pass it with --code.")
            raise Fail(str(e), "email_unverified", hint=hint) from e
        if m.is_json_output():
            m.output_json(member)
            return
        console.print(f"[green]Joined team successfully![/green]")

    @team.command("remove-member")
    @click.argument("user")
    @yes_option
    @_main().require_team
    @_main().handle_error
    def team_remove_member(user):
        """Remove a member from the team.

        USER can be a user ID, name, email or @handle.
        """
        m = _main()
        team_id = m.get_current_team()
        who = m.resolve_teammate(user)
        user_id = who.id
        if not m.confirm_action(f"Remove {names.describe(who, [who])} from the team?"):
            raise SystemExit(0)
        _client().remove_member(team_id, user_id)
        console.print(f"[green]Member removed from team.[/green]")
        return {"removed": True, "user_id": user_id}

    @team.command("leave")
    @yes_option
    @_main().require_team
    @_main().handle_error
    def team_leave():
        """Leave the current team.

        An owner can leave only while the team has another owner; hand it
        on first with `chaotic team transfer-ownership USER` (CHT-1848).
        """
        m = _main()
        team_id = m.get_current_team()
        me = _client().get_me()
        if not m.confirm_action("Leave this team?"):
            raise SystemExit(0)
        _client().remove_member(team_id, me["id"])
        console.print("[green]You left the team.[/green] Pick another with `chaotic team use`.")
        return {"left": True, "team_id": team_id}

    @team.command("transfer-ownership")
    @click.argument("user")
    @yes_option
    @_main().require_team
    @_main().handle_error
    def team_transfer_ownership(user):
        """Hand the current team on to another member (owners only).

        USER (a user ID, name, email or @handle) becomes an owner and you become
        an admin, in one step, so the team always has an owner. USER must
        be a person who is a member of the team, not an agent. To add an
        owner without stepping down: `chaotic team role USER owner`.
        Afterwards you can step down further (`chaotic team role me
        member`) or leave (`chaotic team leave`) (CHT-1848).
        """
        m = _main()
        team_id = m.get_current_team()
        who = m.resolve_teammate(user)
        user_id = who.id
        if not m.confirm_action(f"Make {names.describe(who, [who])} an owner and step down to admin?"):
            raise SystemExit(0)
        member = _client().transfer_ownership(team_id, user_id)
        if m.is_json_output():
            m.output_json(member)
            return
        who = member.get("user_name") or member.get("user_email") or user_id
        console.print(f"[green]{esc(who)} now owns the team; you are an admin.[/green]")

    @team.command("role")
    @click.argument("user")
    @click.argument("role", type=click.Choice(["member", "admin", "owner"], case_sensitive=False))
    @_main().require_team
    @_main().handle_error
    def team_role(user, role):
        """Change a team member's role.

        USER can be a user ID, name, email, @handle or "me". Only an owner can
        make a member an owner or change an owner's role, and a team
        always keeps an owner: an owner steps down (`chaotic team role me
        admin`) only while another owner remains (CHT-1848).
        """
        m = _main()
        team_id = m.get_current_team()
        who = m.resolve_teammate(user)
        member = _client().update_member_role(team_id, who.id, role)
        console.print(f"[green]{esc(who.name or who.email or who.id)}: member role updated to {esc(role)}.[/green]")
        return member

    @team.command("invitations")
    @_main().require_team
    @_main().handle_error
    def team_invitations():
        """List pending team invitations."""
        m = _main()
        invitations = _client().get_invitations(m.get_current_team())
        if m.is_json_output():
            m.output_json(invitations)
            return
        if not invitations:
            console.print("[yellow]No pending invitations.[/yellow]")
            return
        table = Table(title="Pending Invitations")
        table.add_column("ID", style="dim")
        table.add_column("Email")
        table.add_column("Role")
        table.add_column("Created")
        for inv in invitations:
            table.add_row(
                inv["id"],
                inv.get("email", ""),
                inv.get("role", "member"),
                inv.get("created_at", ""),
            )
        console.print(table)

    @team.command("activity")
    @click.option("--action", "action", default=None, type=click.Choice(TEAM_ACTIVITY_ACTIONS),
                  help="Show only this kind of entry.")
    @click.option("--limit", default=50, show_default=True, type=click.IntRange(1, 500),
                  help="How many entries to show.")
    @click.option("--skip", default=0, show_default=True, type=click.IntRange(min=0),
                  help="Skip this many of the newest entries first.")
    @click.option("--before", default=None, metavar="ID",
                  help="Only entries older than this one: pass the last entry's id to see the next page.")
    @_main().require_team
    @_main().handle_error
    def team_activity(action, limit, skip, before):
        """Show the team's administrative log, newest first (admins only).

        Members added, removed (or leaving) and given another role,
        ownership transferred, invitations created, cancelled, accepted
        and voided (an owner invitation refused because its sender is no
        longer an owner), and invitation verification codes issued: who
        did it, to whom, and when (CHT-1843). Recorded since the server version that added it;
        `chaotic system audit removed-members` reads it too."""
        m = _main()
        rows = _client().get_team_activity(
            m.get_current_team(), skip=skip, limit=limit, action=action, before=before,
        )
        flags = (["--action", action] if action else []) + (["--limit", str(limit)] if limit != 50 else [])
        hint = page_hint("chaotic team activity", flags, rows, limit, before)
        if m.is_json_output():
            m.output_json(rows)
            return
        if not rows:
            console.print("[yellow]No team activity recorded.[/yellow]")
            return
        table = Table(title="Team Activity")
        table.add_column("When")
        table.add_column("Action")
        table.add_column("By")
        table.add_column("Whom")
        table.add_column("Details")
        for row in rows:
            details = []
            if row.get("old_role"):
                details.append(f"{row['old_role']} -> {row.get('role')}")
            elif row.get("role"):
                details.append(f"role {row['role']}")
            if row.get("invitation_id"):
                details.append(f"invitation {row['invitation_id']}")
            table.add_row(
                row.get("created_at") or "",
                (row.get("action") or "").replace("_", " "),
                _who(row.get("actor_name"), row.get("actor_id")),
                _who(row.get("target_user_name"), row.get("target_user_id")) or (row.get("email") or ""),
                ", ".join(details),
            )
        console.print(table)
        if hint:
            # A cursor, not --skip: it repeats no entry logged meanwhile (CHT-1861).
            console.print(f"[dim]There may be older entries: {esc(hint)}[/dim]")

    @team.command("cancel-invite")
    @click.argument("invitation_id")
    @_main().require_team
    @_main().handle_error
    def team_cancel_invite(invitation_id):
        """Cancel a pending team invitation."""
        m = _main()
        _client().delete_invitation(m.get_current_team(), invitation_id)
        console.print(f"[green]Invitation cancelled.[/green]")

    @team.command("invitation-code")
    @click.argument("invitation_id")
    @_main().require_team
    @_main().handle_error
    def team_invitation_code(invitation_id):
        """Get a code for an invitee whose verification email never arrives.

        With SMTP configured, accepting an invitation needs a verified
        address, and when the server's mail is failing the verification
        email fails too (CHT-1828). This gives you, a team admin, a code
        that lets the account signed up with the invited address accept
        this invitation (and nothing else). INVITATION_ID is from
        `chaotic team invitations`.

        Send it only through a channel you already trust for the
        invitee, never to whoever asked for it: anyone who saw the link
        can sign up with that address and ask. They pass it with
        `chaotic team accept-invite <link> --code <code>`, or on the
        invitation page. Shown only now; it expires in 15 minutes, and a
        new one replaces it (three a day per team and address).
        """
        m = _main()
        issued = _client().issue_invitation_verification_code(m.get_current_team(), invitation_id)
        if m.is_json_output():
            m.output_json(issued)
            return
        account = issued.get("account") or {}
        console.print(
            "[yellow]Send this code only through a channel you already trust for the invitee, "
            "never to whoever asked you for it. Anyone who saw the link can sign up with their "
            "address and ask, and chooses the name shown below.[/yellow]"
        )
        console.print("[bold]The account it is for:[/bold]")
        console.print(f"  Name:      {esc(str(account.get('name', '')))}")
        console.print(f"  Email:     {esc(str(account.get('email', '')))}")
        console.print(
            f"  Signed up: {esc(str(account.get('created_at', '')))} "
            f"({esc(signed_up_relative(account.get('created_at'), issued.get('invitation_created_at')))})"
        )
        if account.get("member_of_any_team"):
            console.print("  Already in a team: yes")
        else:
            console.print("  Already in a team: no")
        console.print(
            "[yellow]A signup shortly after you sent the link fits both the invitee and someone "
            "who saw the link: confirm with the invitee directly. One that predates the invitation "
            "was not made from the link, but check that the invitee recognises it. If they don't, "
            "don't give out the code: cancel the invitation.[/yellow]"
        )
        console.print(
            f"Code (expires {esc(str(issued.get('expires_at', '')))}): "
            f"[bold]{esc(str(issued.get('code', '')))}[/bold]",
            highlight=False,
        )
        console.print(
            "[dim]It lets that account accept this invitation only. They pass it with: "
            "chaotic team accept-invite <link> --code <code>, or on the invitation page.[/dim]"
        )

    return team
