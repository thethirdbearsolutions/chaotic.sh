"""`chaotic wake` and `chaotic sleep`: be a lasting owner for a while (CHT-2358)."""
import click

from ..markup import plain
from .. import owner_life, session_identity
from ..client import APIError
from . import await_me


def _main():
    from cli import main
    return main


def _said(action):
    """Run `action`, its refusal reported like the server's own."""
    try:
        return action()
    except session_identity.SessionIdentityError as exc:
        raise APIError(str(exc), status_code=exc.status_code, detail=exc.detail) from exc


def register(cli):
    m = _main()

    @cli.command("wake")
    @click.argument("ref")
    @click.option("--take-over", is_flag=True,
                  help="Wake as it even if another session is awake as it. That session stops.")
    @click.option("--name", help="What to call an owner woken for the first time (from REF by default).")
    @click.option("--new", is_flag=True, help="Make the owner REF even if another's ref or name is much like it.")
    @m.handle_error
    def wake(ref, take_over, name, new):
        """Make this Claude Code session the lasting owner REF, such as app:search.

        From now on its commands and `chaotic mcp` act as that owner: the
        same name, bio, tickets, claims and inbox as last time. The first
        waking creates it, unless REF looks like a slip for an owner you have
        (`search` for app:search): then nothing is made, and you are told
        which. Prints what it needs to know, including what
        happened while it slept. Run `chaotic sleep` when you stop.
        """
        record = _said(lambda: session_identity.wake(ref, take_over=take_over, name=name, new=new))
        life = owner_life.read(m.client, record.get("asleep_since"), record.get("agent_name"))
        namesakes = owner_life.same_name(m.client, life["me"]) if record.get("created") else []
        if not {"profile", "inbox"} & set(life["unread_parts"]):
            await_me.remember_waking(life["me"]["id"], m.get_api_url(), life["me"].get("agent_team_id"), life["inbox"])
        if m.is_json_output():
            m.output_json({
                "external_ref": ref.strip(), "created": record.get("created", False),
                "one_session": record.get("one_session", False),
                "still_awake": record["still_awake"], "same_name": namesakes, **owner_life.summary(life),
            })
            return
        click.echo(f"You are {plain(life['me']['name'] or ref)}.")
        if namesakes:
            handles = ", ".join(f"@{plain(n['handle'])}" for n in namesakes if n["handle"])
            click.echo(
                f"Another agent here has that name too{f' ({handles})' if handles else ''}, so people can't tell you apart. "
                "Rename yourself: `chaotic auth rename <name>`."
            )
        for line in owner_life.lines(life):
            click.echo(line)
        if not record.get("one_session"):
            click.echo("\nThis server is too old to say whether another session is awake as you: check that none is.")
        if record["still_awake"]:
            click.echo(f"\nCould not put {', '.join(record['still_awake'])} to sleep yet: `chaotic sleep` tries again.")
        click.echo(
            "\nTo hear when someone wants you or the sprint turns over, keep "
            "`chaotic await me --timeout 25m` running in the background. "
            "After exit 0 or 124, run it again."
        )
        click.echo("\nRun `chaotic sleep` when you stop, so the next session can wake at once.")

    @cli.command("sleep")
    @m.handle_error
    def sleep():
        """Stop being the owner this session woke as.

        The owner is asleep, not gone: it keeps its tickets, can still be
        mentioned and assigned, and the next session can wake as it.
        """
        ref = _said(session_identity.sleep)
        if m.is_json_output():
            m.output_json({"external_ref": ref, "asleep": ref is not None})
        elif ref is None:
            click.echo("This session has not woken as an owner.")
        else:
            click.echo(f"{ref} is asleep, and this session no longer acts as it.")
