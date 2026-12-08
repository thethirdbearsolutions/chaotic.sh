"""Access policies: named RBAC matrices (CHT-1435).

The evaluator and the rules format are in ``app.auth.policy``.
"""
import uuid
from datetime import datetime, timezone

from oxyde import Field, Index, Model

from app.oxyde_models.team import OxydeTeam  # noqa: F401 -- FK resolution
from app.oxyde_models.user import OxydeUser  # noqa: F401 -- FK resolution
from app.utils.datetimes import DateTimeUTC


def _now() -> datetime:
    return datetime.now(timezone.utc)


class OxydeAccessPolicy(Model):
    """One named, versioned policy.

    ``team`` NULL is a built-in (``read``, ``write``, ``triage``,
    ``worker``, seeded by migration 0053 with the fixed ids
    ``builtin-<name>``); otherwise a team admin defined it for that
    team. ``rules`` is JSON in the shape ``app.auth.policy`` documents.
    ``version`` goes up whenever the rules change, so a decision can
    name exactly which rules made it.
    """

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    team: OxydeTeam | None = Field(default=None, db_on_delete="CASCADE")
    name: str = Field()
    version: int = Field(default=1)
    rules: str = Field()
    created_by: OxydeUser | None = Field(default=None, db_on_delete="SET NULL")
    created_at: DateTimeUTC = Field(default_factory=_now)
    updated_at: DateTimeUTC = Field(default_factory=_now)

    class Meta:
        is_table = True
        table_name = "access_policies"
        indexes = [
            # Unique per team. SQLite treats NULLs as distinct, so this does
            # not cover the built-ins; their fixed ids do.
            Index(("team_id", "name"), unique=True, name="uq_access_policies_team_id_name"),
            Index(("created_by_id",), name="ix_access_policies_created_by_id"),
        ]
