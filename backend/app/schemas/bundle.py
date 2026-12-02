"""Bundle import schemas (CHT-2114).

The plan a dry run answers and the result of a run. Neither names the
import's own record or marks rows as imported: that bookkeeping is
internal (decision on CHT-2114, pinned by tests/test_bundle_import.py).
"""
from typing import Any

from pydantic import BaseModel


class ImportTeam(BaseModel):
    action: str  # "create" | "existing"
    key: str
    name: str


class ImportPlanResponse(BaseModel):
    """What a run would do, and the ``plan_hash`` that confirms it."""

    team: ImportTeam
    scope: str
    source: dict[str, Any]
    # {source_key, key, name, renamed}
    projects: list[dict[str, Any]]
    # {name, source_email, is_agent, action, active}; action is matched,
    # placeholder (an earlier import's, reused), new_placeholder, agent
    # (an earlier import's, reused) or new_agent.
    people: list[dict[str, Any]]
    labels: list[dict[str, Any]]
    templates: list[dict[str, Any]]
    counts: dict[str, int]
    warnings: list[str]
    notes: list[str]
    # Old identifiers that will not redirect here (their key is not one
    # the import keeps, or they already name something).
    skipped_aliases: list[str]
    # Relations naming an issue outside the bundle: {"linked", "dropped"}.
    relations_by_identifier: dict[str, int]
    plan_hash: str


class ImportResultTeam(BaseModel):
    id: str
    key: str
    name: str
    created: bool


class ImportResultResponse(BaseModel):
    team: ImportResultTeam
    # {source_key, key, id}
    projects: list[dict[str, Any]]
    people: dict[str, int]
    counts: dict[str, int]
    warnings: list[str]
