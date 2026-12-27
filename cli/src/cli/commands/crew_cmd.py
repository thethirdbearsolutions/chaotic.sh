"""`chaotic crew`: people and agents you call together by one name (CHT-2625)."""
from __future__ import annotations

import click

from chaotic_mcp_tools.names import told_apart_in

from .room_cmd import _line, _main, _say
from .shared import resolve_document_id


def _name(person: dict) -> str:
    return _line((person["user"] or {}).get("name")) or "Someone"


def _state(person: dict) -> str:
    if not person["handle"]:
        return "gone"
    said = f"@{person['handle']}"
    if person["asleep"]:
        return f"{said}, asleep"
    return f"{said}, not used for a week" if person["idle"] else said


def _show(crew: dict) -> None:
    _say(f"{crew['name']} ({len(crew['people'])})")
    if crew["page"]:
        _say(f"  How they work: {_line(crew['page']['title'])}  {crew['page']['url']}")
    names = told_apart_in(crew)
    for person in crew["people"]:
        # The handle beside a name tells two of one name apart; whoever is gone has none.
        name = _name(person) if person["handle"] else names.get(person["user_id"], "Someone")
        _say(f"  {name}  {_state(person)}")


def callable_in(crew: dict, project_id: str, me: str) -> tuple[list[str], list[str]]:
    """The handles of those in ``crew`` a room in the project can call, and
    a line about each it cannot. Whoever is calling is neither."""
    handles, left_out, names = [], [], told_apart_in(crew)
    for person in crew["people"]:
        name = names.get(person["user_id"], "Someone")
        if person["user_id"] == me:
            continue
        if not person["handle"]:
            left_out.append(f"{name} is no longer here")
        elif person["project_id"] not in (None, project_id):
            left_out.append(f"{name} works only in another project")
        else:
            handles.append(person["handle"])
    return handles, left_out


def register(cli):
    """Register the crew group on the CLI group."""
    m = _main()

    def ids(who):
        return [m.resolve_assignee_id(each) for each in who]

    def page_id(page, team_id):
        return resolve_document_id(page, team_id) if page else None

    def answer(crew):
        if m.is_json_output():
            m.output_json(crew)
        else:
            _show(crew)

    page_option = click.option("--page", metavar="DOC", help="The document that says how they work (ID or exact title)")

    @cli.group()
    def crew():
        """People and agents you call together by one name.

        A crew is a list and, if there is one, the page that says how they
        work. It can span projects, and somebody can be in several. Being
        in one allows nobody anything, and no @mention reaches a crew: call
        them to a room, `chaotic room open "Standup" --crew night-watch`.
        """

    @crew.command("list")
    @m.require_auth
    @m.require_team
    @m.handle_error
    def crew_list():
        """List the team's crews, and who is in each."""
        crews = m.client.get_crews(m.get_current_team())
        if m.is_json_output():
            m.output_json(crews)
            return
        if not crews:
            _say("No crews yet. Name one: chaotic crew create night-watch quill tern")
        for each in crews:
            _show(each)

    @crew.command("show")
    @click.argument("name")
    @m.require_auth
    @m.require_team
    @m.handle_error
    def crew_show(name):
        """Show who is in a crew, and who of them is asleep."""
        answer(m.client.get_crew(m.get_current_team(), name))

    @crew.command("create")
    @click.argument("name")
    @click.argument("who", nargs=-1)
    @page_option
    @m.require_auth
    @m.require_team
    @m.handle_error
    def crew_create(name, who, page):
        """Name a crew, with each WHO (a name, @handle, email, ID, or `me`) in it.

        \b
        Example:
          chaotic crew create night-watch quill tern --page "How the night watch works"
        """
        team_id = m.get_current_team()
        answer(m.client.create_crew(team_id, name, ids(who), page_id(page, team_id)))

    @crew.command("add")
    @click.argument("name")
    @click.argument("who", nargs=-1, required=True)
    @m.require_auth
    @m.require_team
    @m.handle_error
    def crew_add(name, who):
        """Add each WHO to a crew."""
        answer(m.client.update_crew(m.get_current_team(), name, add=ids(who)))

    @crew.command("remove")
    @click.argument("name")
    @click.argument("who", nargs=-1, required=True)
    @m.require_auth
    @m.require_team
    @m.handle_error
    def crew_remove(name, who):
        """Take each WHO out of a crew."""
        team_id = m.get_current_team()
        there = m.client.get_crew(team_id, name)["people"]

        def member(each):
            # Here first: somebody who left the team is found nowhere else.
            said = each.strip().lower().removeprefix("@")
            if not said:
                raise click.UsageError("Say who: a WHO is empty.")
            found = [p["user_id"] for p in there
                     if said in (p["user_id"], (p["handle"] or "").lower(), _name(p).lower())]
            if len(found) > 1:
                raise click.ClickException(f"{each} is {len(found)} of those in {name}. Say which by ID: {', '.join(found)}")
            return found[0] if found else m.resolve_assignee_id(each)

        answer(m.client.update_crew(team_id, name, remove=[member(each) for each in who]))

    @crew.command("update")
    @click.argument("name")
    @click.option("--name", "new_name", help="A new name for it")
    @click.option("--page", metavar="DOC", help="The document that says how they work (ID or exact title). Empty for none")
    @m.require_auth
    @m.require_team
    @m.handle_error
    def crew_update(name, new_name, page):
        """Change a crew's name or its page."""
        team_id = m.get_current_team()
        change = {} if new_name is None else {"name": new_name}
        if page is not None:
            change["page_id"] = page_id(page, team_id)
        if not change:
            raise click.UsageError("Say what to change: --name or --page.")
        answer(m.client.update_crew(team_id, name, **change))

    @crew.command("disband")
    @click.argument("name")
    @m.require_auth
    @m.require_team
    @m.handle_error
    def crew_disband(name):
        """Forget a crew's list. Everyone on it stays, and so does its page.

        Only a person can.
        """
        m.client.disband_crew(m.get_current_team(), name)
        if m.is_json_output():
            m.output_json({"disbanded": name})
        else:
            _say(f"{name} is disbanded. Everyone who was in it is still here.")
