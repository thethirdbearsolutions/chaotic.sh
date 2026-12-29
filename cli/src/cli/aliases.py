"""Other names a command group answers to (CHT-483).

`chaotic team switch` and `chaotic team select` are what people reach for
when they mean `chaotic team use`; the same goes for `project`. An alias
runs the command it names and stays out of `--help`, so the listing shows
each command once.
"""

import click


class AliasGroup(click.Group):
    """A click group with hidden alternative names for some of its commands."""

    aliases: dict[str, str] = {}

    def get_command(self, ctx, cmd_name):
        command = super().get_command(ctx, cmd_name)
        if command is None and cmd_name in self.aliases:
            command = super().get_command(ctx, self.aliases[cmd_name])
        return command

    def resolve_command(self, ctx, args):
        # Report the real name, so usage lines and errors say `use`.
        name, command, rest = super().resolve_command(ctx, args)
        return (command.name if command is not None else name), command, rest


class UseAliasGroup(AliasGroup):
    """`switch` and `select` run `use`."""

    aliases = {"switch": "use", "select": "use"}
