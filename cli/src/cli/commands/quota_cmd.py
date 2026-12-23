"""Weekly AI quota commands (CHT-2371)."""
import math
import sys

import click

from chaotic_mcp_tools.quota import ASK_CLI, quota_line

from .shared import console
from ..markup import esc


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def print_quota_line(client, project_id=None):
    """The pace asked for and the week's quota in one line, after `issue ready` and `issue start`
    (stderr under --json). Silent when nothing is known or it cannot
    be had: it must not fail the command it follows."""
    try:
        line = quota_line(client.get_quota(project_id), ASK_CLI)
    except Exception:  # noqa: BLE001 - the command's own work is done
        return
    if line:
        console.print(f"[dim]{esc(line)}[/dim]")


def register(cli):
    """Register quota commands on the CLI group."""

    @cli.group("quota", invoke_without_command=True)
    @_main().json_option
    @click.pass_context
    @_main().require_auth
    @_main().handle_error
    def quota(ctx):
        """How your weekly AI usage limit stands, from readings you or
        your agents report. An agent sees its owner's.

        'issue ready' and 'issue start' show the same line once there is
        a reading. It never blocks anything.
        """
        if ctx.invoked_subcommand is None:
            _show(_main().client.get_quota())

    @quota.command("report")
    @click.argument("used_percent", type=click.FloatRange(0))
    @click.option("--resets", "resets_at", default=None, metavar="WHEN",
                  help="When the week resets: ISO 8601 (UTC if it names no zone) or Unix seconds. "
                       "Needed for the first reading of a week.")
    @click.option("--free-reset", "free_reset_until", default=None, metavar="UNTIL",
                  help="You have a free reset to use, until this time (a bare date: its first moment, UTC). "
                       "Remembered until it is used or expires; a time already past takes it back.")
    @_main().json_option
    @_main().require_auth
    @_main().handle_error
    def quota_report(used_percent, resets_at, free_reset_until):
        """Report how much of the week is used now, as a percentage.

        \b
        Examples: chaotic quota report 36 --resets 2027-03-14T23:00
                  chaotic quota report 41 --free-reset 2027-03-12
        """
        if not math.isfinite(used_percent):
            raise click.BadParameter("must be a number", param_hint="USED_PERCENT")
        _show(_main().client.report_quota(used_percent, resets_at, free_reset_until))

    def _show(status):
        m = _main()
        if m.is_json_output():
            m.output_json(status)
            return
        console.print(esc(quota_line(status, ASK_CLI) or (
            "No reading in the last two weeks. Report one with: "
            "chaotic quota report <percent used> --resets <when>"
        )))
