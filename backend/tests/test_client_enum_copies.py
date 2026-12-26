"""The clients' own lists of the server's values are whole (CHT-2485).

The command line, the MCP tools and the web app each write out statuses,
priorities, types and the like. A list missing one hides it from people
or refuses it, and nothing else fails. The phone app's are generated.

Two checks. LISTS counts plain lists (``["a", "b"]``), so each copy in a
file is watched. NAMED is looser and covers the other forms (options,
labels, icons, colours): the file names every value somewhere.
"""
import ast
import re
from collections import Counter
from enum import Enum
from pathlib import Path

import pytest

from app import enums

REPO = Path(__file__).resolve().parents[2]
VALUES = {
    name: frozenset(member.value for member in enum)
    for name, enum in vars(enums).items() if isinstance(enum, type) and issubclass(enum, Enum) and len(enum)
}
# Not the enums of two: two words match by chance.
ENUMS = {values: name for name, values in VALUES.items() if len(values) > 2}
# Each client file with plain lists, and how many times it writes out all of an enum.
LISTS = {
    "cli/src/chaotic_mcp_tools/constants.py": {
        "IssuePriority": 1, "IssueRelationType": 1, "IssueStatus": 1, "IssueType": 1, "SprintStatus": 1,
    },
    "cli/src/cli/commands/epic.py": {"IssuePriority": 1, "IssueStatus": 1},
    "cli/src/cli/commands/issue_cmd.py": {"IssuePriority": 2, "IssueRelationType": 1, "IssueStatus": 1},
    "cli/src/cli/commands/issue_lists.py": {"IssuePriority": 1, "IssueStatus": 3},
    "cli/src/cli/commands/issue_moves.py": {"IssuePriority": 1, "IssueStatus": 1},
    "cli/src/cli/commands/project.py": {"EstimateScale": 2},
    "cli/src/cli/commands/ritual_setup.py": {"ApprovalMode": 2, "RitualTrigger": 1, "SelectionMode": 2},
    "cli/src/cli/commands/sprint_cmd.py": {"SprintStatus": 1},
    "cli/src/cli/commands/team.py": {"TeamActivityAction": 1, "TeamRole": 1},
    "frontend/src/constants.js": {"IssuePriority": 2, "IssueStatus": 1, "IssueType": 1},
    "frontend/src/inline-dropdown.js": {"IssueType": 1},
    "frontend/src/issue-creation.js": {"IssueType": 1},
    "frontend/src/issue-list.js": {"IssueType": 1},
}
# Each client file that offers, labels or colours all of an enum.
NAMED = {
    "cli/src/chaotic_mcp_tools/estimates.py": "EstimateScale",
    "cli/src/chaotic_mcp_tools/tools/misc.py": "ReadyStatuses",
    "cli/src/chaotic_mcp_tools/tools/rituals.py": "RitualTrigger ApprovalMode RitualArtifact",
    "cli/src/cli/commands/await_events.py": "ActivityType DocumentActivityType",
    "cli/src/cli/commands/project.py": "EstimateScale UnestimatedHandling ReadyStatuses",
    "cli/src/cli/commands/ritual_cmd.py": "RitualTrigger ApprovalMode",
    "cli/src/cli/commands/ritual_setup.py": "RitualTrigger ApprovalMode RitualArtifact SelectionMode",
    "cli/src/cli/commands/shared.py": "IssueStatus",
    "cli/src/cli/commands/template_cmd.py": "RitualTrigger",
    "frontend/src/app.js": "RitualTrigger",
    "frontend/src/epic-detail-view.js": "IssueStatus",
    "frontend/src/epics.js": "IssueStatus",
    "frontend/src/inbox.js": "InboxEntryKind",
    "frontend/src/issue-detail-view.js": "ActivityType DocumentActivityType",
    "frontend/src/issue-edit.js": "IssueStatus IssuePriority IssueType",
    "frontend/src/issue-list.js": "IssueStatus IssuePriority",
    "frontend/src/issue-tooltip.js": "IssueStatus IssuePriority",
    "frontend/src/issues-render.js": "IssueStatus IssuePriority IssueType",
    "frontend/src/logbook.js": "DocumentActivityType",
    "frontend/src/projects.js": "RitualTrigger ApprovalMode RitualArtifact SelectionMode EstimateScale",
    "frontend/src/sprints.js": "SprintStatus",
    "frontend/src/teams.js": "TeamRole",
    "frontend/src/utils.js": "IssueStatus IssuePriority IssueType",
    "frontend/templates/index.html":
        "IssueStatus IssuePriority IssueType EstimateScale UnestimatedHandling ReadyStatuses",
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


def _lists() -> dict[str, dict[str, int]]:
    sources = [(p, _python_lists) for p in (REPO / "cli" / "src").rglob("*.py")]
    sources += [(p, _js_lists) for p in (REPO / "frontend" / "src").rglob("*.js") if not p.name.endswith(".test.js")]
    found = {
        str(path.relative_to(REPO)): dict(Counter(ENUMS[values] for values in lists(path) if values in ENUMS))
        for path, lists in sources
    }
    return {file: copies for file, copies in found.items() if copies}


def test_the_lists_are_still_whole():
    """After adding a value to an enum, add it in each file that differs.
    A list added or taken out on purpose changes LISTS."""
    assert _lists() == LISTS


@pytest.mark.parametrize("file", NAMED)
def test_the_file_still_names_every_value(file):
    words = {a or b for a, b in re.findall(r"""['"`](\w+)['"`]|(?<![\w.])(\w+)\s*:""", (REPO / file).read_text())}
    missing = {enum: sorted(VALUES[enum] - words) for enum in NAMED[file].split() if VALUES[enum] - words}
    assert missing == {}, f"{file} should offer or label these too"
