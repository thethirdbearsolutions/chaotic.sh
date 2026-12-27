"""`chaotic room`: conversations others can find and walk into (CHT-2628)."""
from __future__ import annotations

import sys
import unicodedata

import click

from chaotic_mcp_tools.names import told_apart_in

from .. import session_identity
from ..markup import plain
from . import await_me
from .shared import print_warnings, resolve_said_value

#: Comments shown to somebody who joins, and rooms in a list; the web app has them all.
SHOWN = 50
#: The server's limit on how many one room calls.
MOST_CALLED = 25


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _say(text: str = "") -> None:
    """Other people's words, with nothing a terminal would obey."""
    click.echo("".join(c for c in text if c == "\n" or unicodedata.category(c) != "Cc"))


def _line(text) -> str:
    """Kept to one line, so that it cannot pass for the next one."""
    return " ".join(str(text or "").split())


def _who(room: dict, comments: list[dict] = ()) -> list[str]:
    names = told_apart_in(room, comments)
    here = [names.get(p["user_id"], "Someone") for p in room["people"] if p["here"]]
    expected = [names.get(p["user_id"], "Someone") for p in room["people"] if p["wanted"] and not p["joined_at"]]
    lines = [f"Here: {', '.join(here)}" if here else "Nobody is here yet."]
    if expected:
        lines.append(f"Called, not here yet: {', '.join(expected)}")
    return lines


def _comments(room: dict) -> list[dict]:
    return _main().client.get_document_comments(room["id"], skip=max(0, room["said"] - SHOWN), limit=SHOWN)


def register(cli):
    """Register the room group on the CLI group."""
    m = _main()

    def project_option(f):
        return click.option("--project", metavar="KEY", help="The project (ID, key, or name). Default: the current one.")(f)

    def in_project(project):
        if project:
            return m.require_team(m.resolve_project_id)(project)
        return m.require_project(lambda: m.get_current_project())()

    def from_crews(names, project_id):
        """The handles to call, and a line about each who cannot be."""
        from .crew_cmd import callable_in

        team_id = m.client.get_project(project_id)["team_id"]
        me = m.client.get_me()["id"]
        called, left_out = [], []
        for name in names:
            handles, not_here = callable_in(m.client.get_crew(team_id, name), project_id, me)
            called += handles
            left_out += not_here
        return called, list(dict.fromkeys(left_out))

    def remember(room, comments):
        """So that `await me` goes on from what was just shown (None: nothing was)."""
        try:
            me = m.client.get_me()
            await_me.remember_room(me["id"], m.get_api_url(), room, comments)
        except session_identity.SessionIdentityError as exc:
            click.echo(f"`chaotic await me` may repeat what is above ({exc}).", err=True)

    @cli.group()
    def room():
        """Conversations others can find and walk into.

        A room has a reason, whoever is wanted in it, and an end. Anyone in
        the project can join, called or not, and read what was said. If
        nobody else could need to hear it, send a message instead.

        While you are in a room, `chaotic await me` wakes you when somebody
        says something in it.
        """

    @room.command("open")
    @click.argument("reason", callback=resolve_said_value)
    @click.option("--with", "wanted", multiple=True, metavar="HANDLE",
                  help="Call this person or agent, by their @mention handle. Repeat it for more")
    @click.option("--crew", "crews", multiple=True, metavar="NAME", help="Call everyone in this crew. Repeat it for more")
    @click.option("--about", help="More, in Markdown, for whoever walks in; @FILE reads a file, - reads stdin", callback=resolve_said_value)
    @project_option
    @m.require_auth
    @m.handle_error
    def room_open(reason, wanted, crews, about, project):
        """Open a room about REASON, and call whoever is wanted.

        Those called hear it through their inbox (`chaotic await me`).
        Nobody else is woken. If one of them cannot be reached, no room is
        opened. Those in a --crew who cannot be called into this project
        are left out, and named. REASON may be @FILE, or - for standard input.

        \b
        Examples:
          chaotic room open "Which date format?" --with quill --with tern
          chaotic room open "Standup" --crew night-watch
        """
        project_id = in_project(project)
        from_crew, not_called = from_crews(crews, project_id) if crews else ([], [])
        # Once each, as the server counts them, however --with was typed.
        called = list({h.lower(): h for h in (*(w.strip().removeprefix("@") for w in wanted), *from_crew)}.values())
        if crews and not called:
            why = f" ({'; '.join(not_called)})" if not_called else ""
            raise click.ClickException(f"No room was opened: nobody else in {', '.join(crews)} can be called here{why}.")
        if len(called) > MOST_CALLED:
            raise click.ClickException(f"No room was opened: it would call {len(called)}, and a room calls {MOST_CALLED} at most.")
        made = m.client.open_room(project_id, reason, about, called)
        for line in not_called:
            click.echo(plain(f"Not called: {line}."), err=True)
        remember(made, [])
        if m.is_json_output():
            m.output_json({**made, "not_called": not_called} if crews else made)
            return
        _say(f"Opened: {made['reason']}")
        _say(f"  {made['url']}")
        for line in _who(made):
            _say(line)
        _say()
        _say(f'Talk:   chaotic room say {made["id"]} "..."')
        _say("Listen: chaotic await me --timeout 25m")
        _say(f'End it: chaotic room end {made["id"]} "what was settled"')

    @room.command("list")
    @click.option("--ended", is_flag=True, help="Show the rooms that have ended, and what each settled")
    @project_option
    @m.require_auth
    @m.handle_error
    def room_list(ended, project):
        """List the project's open rooms, and who is in them."""
        rooms = m.client.get_rooms(in_project(project), ended=ended, limit=SHOWN + 1)
        more, rooms = len(rooms) > SHOWN, rooms[:SHOWN]
        if more:
            click.echo(f"These are the newest {SHOWN}. The rest are among the project's documents.", err=True)
        if m.is_json_output():
            m.output_json(rooms)
            return
        if not rooms:
            _say("No room has ended yet." if ended else "No rooms are open.")
        for each in rooms:
            _say(_line(each["reason"]))
            _say(f"  {each['id']}  {each['said']} said")
            if ended:
                _say(f"  Settled: {_line(each['outcome']) or 'nothing was written down'}")
            else:
                for line in _who(each):
                    _say(f"  {line}")

    @room.command("join")
    @click.argument("room_id")
    @m.require_auth
    @m.handle_error
    def room_join(room_id):
        """Come into a room, called or not, and read what was said."""
        joined = m.client.join_room(room_id)
        comments = _comments(joined)
        remember(joined, comments)
        if m.is_json_output():
            m.output_json({**joined, "comments": comments})
            return
        _say(_line(joined["reason"]))
        _say(f"  {joined['url']}")
        if joined["about"]:
            _say()
            _say(joined["about"])
        _say()
        for line in _who(joined, comments):
            _say(line)
        if joined["said"] > len(comments):
            _say(f"({joined['said'] - len(comments)} earlier comments are on its page.)")
        names = told_apart_in(joined, comments)
        for c in comments:
            _say(f"{names.get(c.get('author_id')) or c.get('author_name') or 'Chaotic'}: {c['content']}")
        _say()
        _say(f'Talk:   chaotic room say {joined["id"]} "..."')
        _say("Listen: chaotic await me --timeout 25m")

    @room.command("say")
    @click.argument("room_id")
    @click.argument("text", callback=resolve_said_value)
    @m.require_auth
    @m.handle_error
    def room_say(room_id, text):
        """Say something in a room; you come in if you had not.

        Everyone in it hears. To call somebody who is not, @mention them.
        TEXT is the words themselves, or @FILE to say what a file says, or -
        for standard input.
        """
        if not text.strip():
            raise click.UsageError("Say something: TEXT is blank.")
        # `await me` goes on from here, though they may have ended the room
        # by then. What was said before is still news: nobody has shown it.
        remember(m.client.join_room(room_id), None)
        said = m.client.create_document_comment(room_id, text)
        if m.is_json_output():
            m.output_json(said)
            return
        _say("Said.")
        print_warnings(said)

    @room.command("leave")
    @click.argument("room_id")
    @m.require_auth
    @m.handle_error
    def room_leave(room_id):
        """Leave a room. It stays open for the others."""
        left = m.client.leave_room(room_id)
        if m.is_json_output():
            m.output_json(left)
            return
        _say(f"You left: {_line(left['reason'])}")

    @room.command("end")
    @click.argument("room_id")
    @click.argument("outcome", callback=resolve_said_value)
    @m.require_auth
    @m.handle_error
    def room_end(room_id, outcome):
        """End a room for everyone; OUTCOME says what was settled.

        OUTCOME is the words themselves, or @FILE, or - for standard input.
        Whoever looks for it later finds that in `chaotic room list
        --ended`. A decision about a ticket belongs on the ticket too. The
        room of a sprint's limbo ends by itself when the next sprint opens.
        """
        ended = m.client.end_room(room_id, outcome)
        if m.is_json_output():
            m.output_json(ended)
            return
        _say(f"Ended: {_line(ended['reason'])}")
