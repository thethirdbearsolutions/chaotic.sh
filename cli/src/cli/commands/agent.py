"""Agent management commands."""
import functools
import re
import sys

import click
from rich.markup import escape
from ..markup import Table, esc, markup

from chaotic_mcp_tools import names
from cli import session_identity
from cli.client import APIError

from .shared import _client, console



REGISTRAR_HEADER = "X-Chaotic-Registrar-Key"
_UUID = re.compile(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")



def owner_label(agent: dict) -> str:
    """The Owner cell of `agent list`: the parent's name, marked
    "(inherited)" when the agent passed to them from a member who left;
    they manage it only while a team owner or admin (CHT-2200)."""
    owner = agent.get("parent_user_name") or "Unknown"
    return f"{owner} (inherited)" if agent.get("parent_inherited_at") else owner


def _header_mode() -> bool:
    """Does a proxy supply the registrar key (CHT-1906)? A bad setting
    reads as no here; the request that needs it reports it."""
    try:
        return session_identity.registrar_key_via() == "header"
    except session_identity.SessionIdentityError:
        return False


def _require_auth_or_proxy_registrar(f):
    """`require_auth`, except that header mode needs no credential here:
    the proxy's X-Chaotic-Registrar-Key authenticates the register call,
    inside a Claude Code session or not (a cron job, CI) (CHT-1919)."""
    @functools.wraps(f)
    def wrapper(*args, **kwargs):
        if _header_mode():
            return f(*args, **kwargs)
        return _main().require_auth(f)(*args, **kwargs)
    return wrapper


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _require_ref(ref: str) -> str:
    """Refuse an empty or whitespace-only agent identifier: as an ID
    prefix it would match every agent, so with one agent in the team
    (and --yes) it would act on that agent unasked (CHT-1494)."""
    ref = ref.strip()
    if not ref:
        raise click.ClickException("Agent identifier must not be empty.")
    return ref


def _resolve_agent(agents: list, ref: str, *, prefer=names.is_here) -> dict:
    """The one agent `ref` names: an ID, an ID prefix, a name or an
    @handle, by the rule every surface shares (CHT-2408). `prefer`: who
    counts first; None counts every agent alike, idle ones included, for
    a command that ends the agent."""
    everyone = [_main().agent_teammate(a) for a in agents]
    matches = names.find(everyone, ref, prefer=prefer, min_id_prefix=1)
    if not matches:
        raise click.ClickException(f"Agent '{ref}' not found.")
    if len(matches) > 1:
        # A ClickException, so handle_error answers --json with the JSON
        # error object (CHT-2155).
        raise click.ClickException(names.ambiguous_message(ref, matches, everyone))
    return next(a for a in agents if a["id"] == matches[0].id)


def _grouped_by_registrar(agents: list) -> list[tuple[dict, bool]]:
    """(agent, nested) rows for `agent list`: each agent in the server's
    order, followed by the session identities it registered (nested); a
    session identity whose registrar is not listed stays a top-level row
    in its own place (CHT-1501)."""
    ids = {a["id"] for a in agents}
    children: dict[str, list] = {}
    for a in agents:
        if a.get("registered_by_id") in ids:
            children.setdefault(a["registered_by_id"], []).append(a)
    rows = []
    for a in agents:
        if a.get("registered_by_id") in ids:
            continue
        rows.append((a, False))
        rows.extend((child, True) for child in children.get(a["id"], []))
    return rows


def register(cli):
    """Register agent commands on the CLI group."""

    @cli.group()
    def agent():
        """Agent management commands."""
        pass

    @agent.command("create")
    @click.argument("name")
    @click.option("--project", "-p", is_flag=True, help="Create project-scoped agent (otherwise team-scoped)")
    @click.option(
        "--registrar", is_flag=True,
        help="Make it a registrar: its key may only register session identities and read (see docs/agents.md)",
    )
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def agent_create(name, project, registrar):
        """Create a new agent.

        NAME is the display name for the agent (e.g., 'claude-bot').

        By default, creates a team-scoped agent that can access all projects in the team.
        Use --project to create a project-scoped agent that can only access the current project.

        --registrar makes it a registrar (CHT-1498): a harness's own agent
        that registers one identity per session (`chaotic agent register`,
        or `session_identity: auto`) and cannot write as itself.

        The API key is displayed only once - save it immediately! Under
        --json it is the created agent on stdout, the key in `api_key`.

        \b
        Examples:
            chaotic agent create claude-bot
            chaotic agent create ci-bot --project
            chaotic agent create "Claude Code" --registrar
        """
        m = _main()
        team_id = m.get_current_team()

        if project:
            project_id = m.get_current_project()
            if not project_id:
                raise m.no_project_error("No project selected. Run 'chaotic project use <project_id>' first.")
            result = _client().create_project_agent(project_id, name, can_register=registrar)
            scope_msg = f"project-scoped (project: {project_id[:8]}...)"
        else:
            result = _client().create_team_agent(team_id, name, can_register=registrar)
            scope_msg = "team-scoped"

        if registrar and not result.get("can_register"):
            # A server older than CHT-1498 ignores the field: say so
            # rather than hand out a key that is not a registrar's.
            console.print(
                f"[yellow]Agent '{escape(result['name'])}' was created, but the server did not make it "
                "a registrar (it may predate registrars).[/yellow]"
            )
        if m.is_json_output():
            m.output_json(result)
            return
        kind_msg = ", registrar" if result.get("can_register") else ""
        console.print(f"[green]Agent '{escape(result['name'])}' created ({esc(scope_msg)}{esc(kind_msg)}).[/green]")
        console.print()
        console.print("[bold yellow]API Key (save this - it won't be shown again!):[/bold yellow]")
        console.print(f"[cyan]{esc(result['api_key'])}[/cyan]", soft_wrap=True)
        console.print()
        console.print("To configure the CLI with this agent's key:")
        console.print(f"  chaotic auth set-key {esc(result['api_key'])}", soft_wrap=True)
        if result.get("can_register"):
            console.print("Then give each Claude Code session its own identity with:")
            console.print("  chaotic config set-session-identity auto   [dim](or CHAOTIC_SESSION_IDENTITY=auto)[/dim]")

    @agent.command("update")
    @click.argument("agent_ref", metavar="AGENT")
    @click.option("--name", default=None, help="New display name")
    @click.option(
        "--registrar/--no-registrar", default=None,
        help="Turn the registrar capability on or off (CHT-1498)",
    )
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def agent_update(agent_ref, name, registrar):
        """Rename an agent, or make it a registrar or stop it being one.

        A registrar's key may only register session identities
        (`chaotic agent register`) and read; it cannot write as itself.
        --no-registrar does not retire the identities it registered: they
        keep working until their keys expire, but it can no longer renew them.
        Allowed to the agent's creator (while in its team) and team admins.
        A registered session identity cannot be made a registrar.

        AGENT can be the agent's full ID, an ID prefix, its name or its @handle.

        \b
        Examples:
            chaotic agent update "Claude Code" --registrar
            chaotic agent update claude-bot --name "Claude Bot"
        """
        m = _main()
        agent_ref = _require_ref(agent_ref)
        if name is None and registrar is None:
            raise click.UsageError("Nothing to change: pass --name, --registrar or --no-registrar.")
        agent_obj = _resolve_agent(_client().get_team_agents(m.get_current_team()), agent_ref)
        changes = {}
        if name is not None:
            changes["name"] = name
        if registrar is not None:
            changes["can_register"] = registrar
        result = _client().update_agent(agent_obj["id"], **changes)
        if registrar is not None and bool(result.get("can_register")) != registrar:
            raise click.ClickException(
                "The server did not change the registrar capability (it may predate registrars)."
            )
        if m.is_json_output():
            m.output_json(result)
            return
        state = "a registrar" if result.get("can_register") else "not a registrar"
        console.print(f"[green]Agent '{escape(result['name'])}' updated; it is {esc(state)}.[/green]")
        # A rename that moved an @handle (CHT-1778); also in --json.
        for warning in result.get("warnings") or []:
            console.print(f"[yellow]Warning: {esc(warning)}[/yellow]")

    @agent.command("register")
    @click.option("--ref", "external_ref", required=True,
                  help="The session's address, e.g. claude-code:session:<id>")
    @click.option("--name", default=None, help="Display name (a new identity only; default '<registrar> · <random tail>')")
    @click.option("--project", "project_ref", default=None,
                  help="Narrow the identity to one project of the registrar's team (id or key)")
    @_main().json_option
    @_require_auth_or_proxy_registrar
    @_main().handle_error
    def agent_register(external_ref, name, project_ref):
        """Register a session identity with the configured key as registrar.

        Gets or creates the identity this registrar knows by --ref and
        mints it a fresh key that expires (7 days by default). Calling it
        again for the same ref returns the same identity with a new key and
        revokes its previous one. The configured key must be a registrar's
        (`chaotic agent create --registrar`), or a person's, who registers
        in the current team.

        With `session_identity: auto` the CLI and `chaotic mcp` do this by
        themselves for each Claude Code session; this command is for other
        harnesses and for scripts.

        The key is displayed only once.

        \b
        Example:
            chaotic agent register --ref claude-code:session:abc123 --json
        """
        m = _main()
        kwargs = {"name": name}
        # Behind a proxy that supplies the registrar key (header mode), the
        # register call is authenticated by the proxy's
        # X-Chaotic-Registrar-Key whatever key is configured here: the
        # server prefers it on register (PR #661 review). So the registrar
        # is the proxy's, an agent registrar; there is no /auth/me to ask
        # and no team to send (CHT-1919).
        proxy_registrar = _header_mode()
        if proxy_registrar and project_ref:
            # An id needs no lookup. A key is looked up with a configured
            # API key, or as this session's identity when a team is set.
            if _UUID.fullmatch(project_ref):
                kwargs["project_id"] = project_ref
            elif m.get_api_key() or (m.get_current_team() and session_identity.has_proxied_identity()):
                kwargs["project_id"] = m.resolve_project_id(project_ref)
            else:
                raise click.ClickException(
                    "Behind a proxy that supplies the registrar key, with no API key configured here, "
                    "--project must be the project's id (or, inside a Claude Code session with "
                    "session identity on, set CHAOTIC_TEAM). `chaotic project list --json` run where "
                    "a key is configured shows each project's id."
                )
        # Every request here is the registrar's own, even with
        # session_identity on.
        with session_identity.suspended():
            if project_ref and not proxy_registrar:
                kwargs["project_id"] = m.resolve_project_id(project_ref)
            if not proxy_registrar and not _client().get_me().get("is_agent"):
                # A person registers for themself, in a team they name.
                team_id = m.get_current_team()
                if not team_id and not project_ref:
                    console.print("[red]No team selected.[/red] Run 'chaotic team use <team>' first.")
                    raise SystemExit(1)
                kwargs["team_id"] = team_id
            try:
                # In header mode the proxy's key is the registrar, so no
                # key of ours goes with it (PR #661 re-review N3).
                extra = {"anonymous": True} if proxy_registrar else {}
                result = _client().register_agent(external_ref, **extra, **kwargs)
            except APIError as e:
                if proxy_registrar and e.status_code == 401 and REGISTRAR_HEADER not in str(e):
                    raise click.ClickException(
                        f"{e} Header mode (CHAOTIC_REGISTRAR_KEY_VIA=header) expects a proxy to add "
                        "X-Chaotic-Registrar-Key with an agent registrar's key; none reached the server. "
                        "Against a server with no such proxy, set CHAOTIC_REGISTRAR_KEY_VIA=local and "
                        "configure the registrar's key (`chaotic auth set-key`)."
                    ) from e
                raise
        if m.is_json_output():
            m.output_json(result)
            return
        identity = result["agent"]
        verb = "Registered" if result.get("created") else "Renewed"
        console.print(
            f"[green]{esc(verb)} session identity '{escape(identity['name'])}' ({esc(identity['id'][:8])}).[/green]"
        )
        console.print(f"Key expires: {escape(str(result.get('expires_at') or 'never'))}")
        if identity.get("mention_handle"):
            console.print(f"Mention it as: @{escape(identity['mention_handle'])}")
        console.print()
        console.print("[bold yellow]API Key (save this - it won't be shown again!):[/bold yellow]")
        console.print(f"[cyan]{esc(result['api_key'])}[/cyan]", soft_wrap=True)

    @agent.command("list")
    @click.option("--all", "show_all", is_flag=True,
                  help="Include idle session identities (keys unused for 7 days)")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def agent_list(show_all):
        """List agents in current team.

        Session identities are listed under the registrar that registered
        them, and idle ones (keys unused for 7 days) are left out unless
        --all. They still resolve by id or name everywhere else."""
        m = _main()
        team_id = m.get_current_team()
        agents = _client().get_team_agents(team_id, hide_idle=not show_all)
        if m.is_json_output():
            m.output_json(agents or [])
            return

        if not agents:
            console.print("[yellow]No agents found.[/yellow]")
            console.print("Create one with: chaotic agent create <name>")
            return

        table = Table(title="Agents")
        table.add_column("ID", style="dim")
        table.add_column("Name")
        table.add_column("Scope")
        table.add_column("Kind")
        table.add_column("Owner")
        table.add_column("Created At")

        for a, nested in _grouped_by_registrar(agents):
            agent_id = a["id"][:8] + "..."
            name_markup = escape(a["name"])
            if a.get("can_register"):
                kind = "registrar"
            elif a.get("kind") == "session":
                kind = "session"
            else:
                kind = "agent"
            if a.get("agent_project_id"):
                scope = f"Project: {a['agent_project_id'][:8]}..."
            else:
                scope = "Team-wide"
            if a.get("is_active") is False:
                name_markup = f"{name_markup} [dim](deactivated)[/dim]"
            if a.get("idle"):
                name_markup = f"{name_markup} [dim](idle)[/dim]"
            if a.get("asleep"):
                name_markup = f"{name_markup} [dim](asleep)[/dim]"
            if nested:
                name_markup = f"  └ {name_markup}"
            if a.get("mention_handle"):
                # The @handle that reaches exactly this agent (CHT-1731),
                # under its name: the table has no width for a column.
                handle_markup = f"[dim]@{esc(a['mention_handle'])}[/dim]"
                name_markup = f"{name_markup}\n    {handle_markup}" if nested else f"{name_markup}\n{handle_markup}"
            owner = owner_label(a)
            created_at = a["created_at"][:10]
            table.add_row(agent_id, markup(name_markup), scope, kind, owner, created_at)

        console.print(table)

    @agent.command("delete")
    @click.argument("agent_id")
    @_main().require_team
    @_main().handle_error
    def agent_delete(agent_id):
        """Delete an agent and revoke all its API keys.

        AGENT_ID can be the full agent ID or a prefix (e.g., the first 8 characters).
        """
        m = _main()
        agent_id = _require_ref(agent_id)
        if not m.confirm_action("Are you sure you want to delete this agent? This will revoke all its API keys."):
            raise SystemExit(0)
        # Try to find the agent by prefix if not a full ID
        team_id = m.get_current_team()
        agents = _client().get_team_agents(team_id)

        # Find agent by ID or prefix
        agent_obj = None
        for a in agents:
            if a["id"] == agent_id or a["id"].startswith(agent_id):
                if agent_obj is not None:
                    console.print(f"[red]Ambiguous agent ID prefix '{esc(agent_id)}'. Please be more specific.[/red]")
                    raise SystemExit(1)
                agent_obj = a

        if not agent_obj:
            console.print(f"[red]Agent '{esc(agent_id)}' not found.[/red]")
            raise SystemExit(1)

        _client().delete_agent(agent_obj["id"])
        console.print(f"[green]Agent '{esc(agent_obj['name'])}' deleted.[/green]")

    @agent.command("deactivate")
    @click.argument("agent_ref", metavar="AGENT")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def agent_deactivate(agent_ref):
        """Deactivate an agent: revoke all its API keys and block it from
        signing in, keeping the work it authored attributed to it.

        Use this to retire an agent that `agent delete` refuses to delete
        because it authored work. Allowed to the agent's creator and to
        team admins. Undo with `chaotic agent reactivate` (its old keys
        stay revoked).

        AGENT can be the agent's full ID, an ID prefix, its name or its @handle.

        \b
        Example:
            chaotic agent deactivate claude-bot
        """
        m = _main()
        agent_ref = _require_ref(agent_ref)
        # Its keys cannot be brought back, so a name an idle agent shares is
        # refused rather than taken to mean the one that is here (CHT-2408).
        agent_obj = _resolve_agent(
            _client().get_team_agents(m.get_current_team()), agent_ref, prefer=None,
        )

        if not m.confirm_action(
            f"Deactivate agent '{agent_obj['name']}'? All its API keys will be revoked "
            "permanently; reactivating it later needs a new key."
        ):
            raise SystemExit(0)

        result = _client().deactivate_agent(agent_obj["id"])
        if m.is_json_output():
            m.output_json(result)
            return
        console.print(
            f"[green]Agent '{esc(result['name'])}' deactivated; its API keys are revoked.[/green]"
        )
        console.print("Issues still assigned to it stay assigned; reassign any open ones.")

    @agent.command("reactivate")
    @click.argument("agent_ref", metavar="AGENT")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def agent_reactivate(agent_ref):
        """Reactivate a deactivated agent so it can sign in again.

        Its revoked keys stay revoked: mint a new one with
        `chaotic agent keys create`. Allowed to the agent's creator and to
        team admins.

        AGENT can be the agent's full ID, an ID prefix, its name or its @handle.

        \b
        Example:
            chaotic agent reactivate claude-bot
        """
        m = _main()
        agent_ref = _require_ref(agent_ref)
        # Only a deactivated agent can be meant, if one has the name (CHT-2294).
        agent_obj = _resolve_agent(
            _client().get_team_agents(m.get_current_team()), agent_ref, prefer=lambda a: not a.active,
        )

        result = _client().reactivate_agent(agent_obj["id"])
        if m.is_json_output():
            m.output_json(result)
            return
        console.print(f"[green]Agent '{esc(result['name'])}' reactivated.[/green]")
        console.print(f"Mint it a key with: chaotic agent keys create {esc(result['id'])}")

    @agent.group("keys")
    def agent_keys():
        """Agent API key management commands."""
        pass

    @agent_keys.command("create")
    @click.argument("agent_ref", metavar="AGENT")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def agent_keys_create(agent_ref):
        """Mint a new API key for an existing agent.

        AGENT can be the agent's full ID, an ID prefix (e.g., the first 8
        characters), its name or its @handle.

        The new key is displayed only once - save it immediately! Under
        --json it is the created key object on stdout, secret in `key`.

        \b
        Example:
            chaotic agent keys create claude-bot
        """
        m = _main()
        agent_ref = _require_ref(agent_ref)
        agent_obj = _resolve_agent(_client().get_team_agents(m.get_current_team()), agent_ref)

        result = _client().create_agent_key(agent_obj["id"])
        if m.is_json_output():
            m.output_json(result)
            return

        console.print(f"[green]New API key minted for agent '{esc(agent_obj['name'])}'.[/green]")
        console.print()
        console.print("[bold yellow]API Key (save this - it won't be shown again!):[/bold yellow]")
        console.print(f"[cyan]{esc(result['key'])}[/cyan]", soft_wrap=True)
        console.print()
        console.print("To configure the CLI with this agent's key:")
        console.print(f"  chaotic auth set-key {esc(result['key'])}", soft_wrap=True)

    @agent_keys.command("list")
    @click.argument("agent_ref", metavar="AGENT")
    @_main().json_option
    @_main().require_team
    @_main().handle_error
    def agent_keys_list(agent_ref):
        """List every API key that signs in as an agent, active or revoked,
        with who holds it. A key the agent minted for itself is held by
        whoever holds the key it used; one minted before holders were
        recorded shows "(creator, legacy)".

        Allowed to team admins and to the agent's creator while in the team.

        \b
        Example:
            chaotic agent keys list claude-bot
        """
        m = _main()
        agent_ref = _require_ref(agent_ref)
        agent_obj = _resolve_agent(_client().get_team_agents(m.get_current_team()), agent_ref)
        keys = _client().list_agent_keys(agent_obj["id"])
        if m.is_json_output():
            m.output_json(keys)
            return
        if not keys:
            console.print(f"[yellow]Agent '{esc(agent_obj['name'])}' has no API keys.[/yellow]")
            return

        table = Table(title=f"API keys for {agent_obj['name']}")
        table.add_column("ID", style="dim")
        table.add_column("Name")
        table.add_column("Prefix")
        table.add_column("Held by")
        table.add_column("Created")
        table.add_column("Last Used")
        table.add_column("Active")
        for k in keys:
            holder = "(creator, legacy)" if k.get("legacy_self_minted") else (k.get("owner_name") or k.get("owner_id") or "-")
            table.add_row(
                k["id"][:8] + "...",
                k.get("name") or "Unnamed",
                k.get("key_prefix") or "-",
                holder,
                (k.get("created_at") or "")[:10] or "-",
                (k.get("last_used_at") or "")[:10] or "-",
                "Yes" if k.get("is_active") else "No",
            )
        console.print(table)

    @agent_keys.command("revoke")
    @click.argument("agent_ref", metavar="AGENT")
    @click.argument("key_ref", metavar="KEY")
    @_main().require_team
    @_main().handle_error
    def agent_keys_revoke(agent_ref, key_ref):
        """Revoke one of an agent's API keys, leaving its others working.

        KEY is the key's ID, an ID prefix, or its `ck_...` prefix, as
        `chaotic agent keys list` shows them (a pasted full key works too).
        Only active keys are considered. To revoke all of them and stop the agent, use
        `chaotic agent deactivate`.

        \b
        Example:
            chaotic agent keys revoke claude-bot 1a2b3c4d
            chaotic agent keys revoke claude-bot ck_9f8e7d6c
        """
        m = _main()
        agent_ref = _require_ref(agent_ref)
        key_ref = key_ref.strip()
        if not key_ref:
            raise click.ClickException("Key identifier must not be empty.")
        agent_obj = _resolve_agent(_client().get_team_agents(m.get_current_team()), agent_ref)
        def _matches(k):
            prefix = k.get("key_prefix") or ""
            return (
                k["id"].startswith(key_ref)
                or prefix.startswith(key_ref)
                # A pasted full secret: match it on the prefix it starts with.
                or (len(key_ref) > len(prefix) and prefix and key_ref.startswith(prefix))
            )

        # Already-revoked keys are not candidates: revoking one is a no-op,
        # and it must not make an active key's prefix ambiguous.
        matches = [k for k in _client().list_agent_keys(agent_obj["id"]) if k.get("is_active") and _matches(k)]
        # Never print a pasted secret back to the terminal.
        shown = key_ref if len(key_ref) <= 11 else key_ref[:11] + "..."
        if not matches:
            console.print(f"[red]Agent '{esc(agent_obj['name'])}' has no active key '{esc(shown)}'.[/red]")
            raise SystemExit(1)
        if len(matches) > 1:
            console.print(f"[red]Ambiguous key identifier '{esc(shown)}'. Please be more specific.[/red]")
            raise SystemExit(1)
        key = matches[0]
        if not m.confirm_action(f"Revoke key '{key['name']}' ({key['key_prefix']}) of agent '{agent_obj['name']}'?"):
            raise SystemExit(0)
        _client().revoke_api_key(key["id"])
        console.print(f"[green]Key '{esc(key['name'])}' revoked.[/green]")

    return agent
