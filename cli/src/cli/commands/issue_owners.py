"""Whose part of the project a ticket is in, for the issue commands
(CHT-2457)."""
from collections.abc import Callable

import click

from ..markup import esc
from ..output import Fail
from .shared import _client, console


def _owner_id(m, project_id: str, owner: str, team_id: Callable[[], str]) -> str | None:
    """Whom `--owner` names among those who look after part of the project
    (CHT-2457); None for 'nobody'."""
    from chaotic_mcp_tools.owners import means_nobody, owner_named

    if means_nobody(owner):
        return None
    owners, me = _client().get_owners(project_id), _client().get_me()["id"]
    try:
        return owner_named(owners, owner, me)["user_id"]
    except ValueError as e:
        # A handle or an email, which the list of owners does not carry.
        try:
            return owner_named(owners, m.resolve_assignee_id(owner, team_id(), project_id), me)["user_id"]
        except (click.ClickException, m.APIError, ValueError):
            raise Fail(str(e), "owner_not_found") from e


def _warn_lost_owner(iss: dict, owner_id: str | None) -> None:
    """An older server drops the field it does not know, and answers success."""
    if owner_id and "owner_id" not in iss:
        console.print("[yellow]Whose part it is was not kept: this server is too old for --owner.[/yellow]")


def _suggest_owner(project_id: str, iss: dict, *texts: str | None) -> None:
    """Say whose part the paths a new ticket names are in (CHT-2457). The
    ticket is filed already, so nothing here may fail it."""
    from chaotic_mcp_tools.owners import named_in, suggest

    if not named_in("\n".join(t for t in texts if t)):
        return
    try:
        found = suggest(_client().get_owners(project_id), *texts)
    except Exception:
        return
    if not found:
        return
    iss["suggested_owner"] = found
    for row in found["owners"]:
        console.print(f"[dim]{esc(row['name'])} looks after {esc(', '.join(row['paths'][:3]))}"
                      f"{' and more' if len(row['paths']) > 3 else ''}.[/dim]", soft_wrap=True)
    if found["owners"]:
        import shlex
        console.print(f"[dim]  To put it in their queue: chaotic issue update {esc(iss['identifier'])} "
                      f"--owner {esc(shlex.quote(found['owners'][0]['name']))}[/dim]", soft_wrap=True)
    else:
        console.print(f"[dim]Nobody looks after {esc(', '.join(found['nobody'][:3]))}"
                      f"{' and more' if len(found['nobody']) > 3 else ''}.[/dim]", soft_wrap=True)
