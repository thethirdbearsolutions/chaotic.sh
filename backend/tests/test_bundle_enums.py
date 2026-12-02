"""The bundle format's enum value sets match app.enums (CHT-2112).

chaotic_bundle imports nothing from the backend, so it spells each enum
as a Literal. An enum member added here without the bundle knowing would
export records the bundle refuses; this pins the two together.
"""
import typing

import pytest

import chaotic_bundle.schema as bs
from app import enums

PAIRS = [
    (bs.IssueStatus, enums.IssueStatus),
    (bs.IssuePriority, enums.IssuePriority),
    (bs.IssueType, enums.IssueType),
    (bs.IssueRelationType, enums.IssueRelationType),
    (bs.ActivityType, enums.ActivityType),
    (bs.DocumentActivityType, enums.DocumentActivityType),
    (bs.SprintStatus, enums.SprintStatus),
    (bs.EstimateScale, enums.EstimateScale),
    (bs.UnestimatedHandling, enums.UnestimatedHandling),
    (bs.RitualTrigger, enums.RitualTrigger),
    (bs.ApprovalMode, enums.ApprovalMode),
    (bs.RitualArtifact, enums.RitualArtifact),
    (bs.SelectionMode, enums.SelectionMode),
    (bs.TeamRole, enums.TeamRole),
    (bs.AgentKind, enums.AgentKind),
]


@pytest.mark.parametrize("literal,enum", PAIRS, ids=[e.__name__ for _, e in PAIRS])
def test_bundle_enum_matches_backend(literal, enum):
    assert set(typing.get_args(literal)) == {m.value for m in enum}
