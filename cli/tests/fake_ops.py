"""A ServerOps for tests (CHT-1389): the upgrade is handed its
collaborators, so a test hands it these and patches none of them."""
from contextlib import ExitStack
from unittest.mock import MagicMock, NonCallableMock, create_autospec, patch

from click.testing import CliRunner

from cli import server_ops, system, upgrade
from cli.server_ops import ServerOps

_PARTS = {name: part for part, names in (
    ("git", server_ops.GIT), ("service", server_ops.SERVICE), ("db", server_ops.DB), ("probe", server_ops.PROBE),
    ("release", server_ops.RELEASE)) for name in names}


def fake_ops(**collaborators) -> tuple[ServerOps, dict]:
    """The real ServerOps but for `collaborators`: each the keywords of a
    mock to stand in for the one of that name. And those mocks."""
    ops, mocks = ServerOps.real(), {}
    for name, how in collaborators.items():
        plain = name.lstrip("_")
        part = getattr(ops, _PARTS[plain])
        # Called with what the real one does not take, it fails like that one.
        real = getattr(part, plain)
        # One that wraps the real one need not (and on 3.10 it would not call it).
        plainly = "wraps" in how or isinstance(real, NonCallableMock)
        mocks[name] = MagicMock(**how) if plainly else create_autospec(real, **how)
        setattr(part, plain, mocks[name])
    return ops, mocks


def run_upgrade(args, collaborators: dict, input=None):
    """`chaotic system upgrade *args`, and the mocks by name. What is not a
    collaborator of the upgrade but something further down is patched there."""
    ours = {name: how for name, how in collaborators.items() if name.lstrip("_") in _PARTS}
    deeper = {name: how for name, how in collaborators.items() if name not in ours}
    with ExitStack() as stack:
        mocks = {name: stack.enter_context(patch.object(upgrade if hasattr(upgrade, name) else system, name, **how))
                 for name, how in deeper.items()}
        ops, faked = fake_ops(**ours)
        result = CliRunner().invoke(system.system, ["upgrade", *args], input=input, obj={"ops": ops})
    return result, {**mocks, **faked}
