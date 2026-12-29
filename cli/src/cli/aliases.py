"""Other names a command group answers to (CHT-483).

`chaotic team switch` and `chaotic team select` are what people reach for
when they mean `chaotic team use`; the same goes for `project`. An alias
runs the command it names and stays out of `--help`, so the listing shows
each command once.
"""

from types import MappingProxyType

import click


class AliasGroup(click.Group):
    """A click group with hidden alternative names for some of its commands.

    A real command always wins: an alias that is also a command's name
    is refused when the group is used (`check_aliases`).
    """

    aliases = MappingProxyType({})

    def check_aliases(self):
        clash = sorted(set(self.aliases) & set(self.commands))
        if clash:
            raise RuntimeError(f"{self.name}: alias also a command: {', '.join(clash)}")

    def get_command(self, ctx, cmd_name):
        self.check_aliases()
        command = super().get_command(ctx, cmd_name)
        if command is None and cmd_name in self.aliases:
            command = super().get_command(ctx, self.aliases[cmd_name])
        return command

    def resolve_command(self, ctx, args):
        # An alias reports the command's own name, so usage lines and
        # errors say `use`. Every other name is left as it was.
        name, command, rest = super().resolve_command(ctx, args)
        if command is not None and name in self.aliases:
            name = self.aliases[name]
        return name, command, rest


class UseAliasGroup(AliasGroup):
    """`switch` and `select` run `use`."""

    aliases = MappingProxyType({"switch": "use", "select": "use"})


def subcommand(group, word):
    """The command `word` names in `group`, an alias included, or None.
    For readers of the argument list that don't go through click."""
    name = getattr(group, "aliases", {}).get(word, word)
    return group.commands.get(name)
