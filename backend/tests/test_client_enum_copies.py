"""The clients' own lists of the server's values are whole (CHT-2485).

The command line, the MCP tools and the web app each write out statuses,
priorities, types and the like. A list missing one hides it from people
or refuses it, and nothing else fails. The phone app's are generated.
"""
import ast
import re
from collections import Counter
from enum import Enum
from pathlib import Path

from app import enums

REPO = Path(__file__).resolve().parents[2]
# Not the enums of two: two words match by chance.
ENUMS = {
    frozenset(member.value for member in enum): name
    for name, enum in vars(enums).items()
    if isinstance(enum, type) and issubclass(enum, Enum) and len(enum) > 2
}
# Each client file, and how many times it writes out all of an enum.
WHOLE = {
    "cli/src/chaotic_mcp_tools/constants.py": {
        "IssuePriority": 1, "IssueRelationType": 1, "IssueStatus": 1, "IssueType": 1, "SprintStatus": 1,
    },
    "cli/src/cli/commands/epic.py": {"IssuePriority": 1, "IssueStatus": 1},
    "cli/src/cli/commands/issue_cmd.py": {"IssuePriority": 4, "IssueRelationType": 1, "IssueStatus": 5},
    "cli/src/cli/commands/project.py": {"EstimateScale": 2},
    "cli/src/cli/commands/ritual_cmd.py": {"ApprovalMode": 2, "RitualTrigger": 1, "SelectionMode": 2},
    "cli/src/cli/commands/sprint_cmd.py": {"SprintStatus": 1},
    "cli/src/cli/commands/team.py": {"TeamActivityAction": 1, "TeamRole": 1},
    "frontend/src/constants.js": {"IssuePriority": 2, "IssueStatus": 1, "IssueType": 1},
    "frontend/src/inline-dropdown.js": {"IssueType": 1},
    "frontend/src/issue-creation.js": {"IssueType": 1},
    "frontend/src/issue-list.js": {"IssueType": 1},
}


def _python_lists(path: Path):
    """Each list, tuple, set or Literal[...] of plain strings."""
    for node in ast.walk(ast.parse(path.read_text())):
        items = getattr(node, "elts", None)
        if items and all(isinstance(i, ast.Constant) and isinstance(i.value, str) for i in items):
            yield frozenset(i.value for i in items)


def _js_lists(path: Path):
    for match in re.finditer(r"\[\s*((?:'[^'\n]*'\s*,\s*)+(?:'[^'\n]*')?)\s*\]", path.read_text()):
        yield frozenset(re.findall(r"'([^']*)'", match[1]))


def _whole_copies(file: str) -> Counter:
    path = REPO / file
    lists = _python_lists if path.suffix == ".py" else _js_lists
    return Counter(ENUMS[values] for values in lists(path) if values in ENUMS)


def test_the_whole_copies_are_still_whole():
    """After adding a value to an enum, add it in each file named here.
    A copy taken out on purpose comes off the list above."""
    short = {file: dict(gone) for file, copies in WHOLE.items() if (gone := Counter(copies) - _whole_copies(file))}
    assert short == {}
