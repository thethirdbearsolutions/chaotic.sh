"""`chaotic pace`: how fast you want work to go, in your own words (CHT-2372)."""
import sys
from datetime import datetime

import click

from .shared import console, resolve_said_value
from ..markup import esc


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _local(iso: str) -> str:
    at = datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone()
    return f"{at:%a} {at.day} {at:%b %H:%M %Z}"


def register(cli):
    """Register the pace command on the CLI group."""

    @cli.command("pace")
    @click.argument("words", required=False, callback=resolve_said_value)
    @click.option("--project", "project", metavar="KEY", help="The project it is for (ID, key, or name).")
    @click.option("--all-projects", is_flag=True, help="It is for everything you have work in.")
    @click.option("--until", default=None, metavar="WHEN",
                  help="When it ends: 30m, 8h, 3d, 1w, or ISO 8601 (UTC if it names no zone; a bare date: its first "
                       "moment). Default: when the week's quota resets, if a reading has said when.")
    @click.option("--clear", is_flag=True, help="Take back the one for --project, or for everything.")
    @_main().require_auth
    @_main().handle_error
    def pace(words, project, all_projects, until, clear):
        """Say how fast you want work to go, in your own words. Without
        WORDS, show what you have said.

        You and your agents read it at the end of 'issue ready' and
        'issue start', beside the week's quota, until it ends. Nobody else
        does. It blocks nothing, and nothing measures whether it is kept.
        The last one said counts: one for everything covers a project's
        earlier one while it lasts. WORDS may be @FILE, or - for stdin.

        \b
        Examples: chaotic pace "30% of my usage per day" --project ENG
                  chaotic pace "full steam ahead" --all-projects --until 8h
                  chaotic pace --clear --project ENG
        """
        m = _main()
        if words is None and not clear:
            if project or all_projects or until:
                raise click.UsageError("Say the pace in WORDS, or pass --clear to take one back.")
            _show(m.client.get_pace())
            return
        if words is not None and clear:
            raise click.UsageError("Pass either WORDS or --clear, not both.")
        if clear and until:
            raise click.UsageError("--until goes with WORDS, not with --clear.")
        if bool(project) == all_projects:
            raise click.UsageError("Say what it is for: --project KEY or --all-projects.")
        project_id = m.require_team(m.resolve_project_id)(project) if project else None
        _show(m.client.clear_pace(project_id) if clear else m.client.set_pace(words, project_id, until))

    def _show(said):
        m = _main()
        if m.is_json_output():
            m.output_json(said)
            return
        if not said["paces"]:
            console.print('No pace is set. Say one with: chaotic pace "30% of my usage per day" --project ENG')
        for pace in said["paces"]:
            by = f", passed on by {pace['passed_on_by_name'] or 'an agent'}" if pace["passed_on"] else ""
            waits = "; the pace for everything was said later and counts until it ends" if pace["covered"] else ""
            console.print(esc(
                f'{pace["project_key"] or "Everything"}: "{pace["words"]}" until {_local(pace["until"])}{by}{waits}'
            ))
        if said.get("note"):
            console.print(esc(said["note"]))
