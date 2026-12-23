"""Oxyde ORM Sprint model."""
import uuid
from datetime import datetime, timezone
from app.utils.datetimes import DateTimeUTC
from oxyde import Model, Field, Index
from app.enums import SprintStatus
from app.oxyde_models.enums import DbEnum


class OxydeSprint(Model):
    """Sprint/cycle model for time-boxed work."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    project_id: str = Field()
    name: str = Field()
    description: str | None = Field(default=None)
    status: DbEnum(SprintStatus) = Field(default=SprintStatus.PLANNED)

    # Outputs, not inputs (CHT-1366): a sprint has no scheduled dates. It is
    # activated when the previous one closes and closed when its budget is
    # spent, and these record when that turned out to happen.
    activated_at: DateTimeUTC | None = Field(default=None)
    closed_at: DateTimeUTC | None = Field(default=None)
    budget: int | None = Field(default=None)
    # True once someone sets this sprint's budget by hand (PATCH budget,
    # CHT-1495). Until then a PLANNED sprint's budget is a copy of the
    # project's default_sprint_budget and follows it: it is re-read when
    # the default changes and again when the sprint activates. An explicit
    # budget is never overwritten. ACTIVE and COMPLETED sprints are never
    # touched either way.
    budget_explicit: bool = Field(default=False)
    points_spent: int = Field(default=0)
    limbo: bool = Field(default=False)
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))

    @property
    def in_arrears(self) -> bool:
        """Over budget: more spent than the budget, and 0 is a budget."""
        return self.budget is not None and self.points_spent > self.budget

    @property
    def arrears_by(self) -> int:
        """Points over budget; 0 when not in arrears."""
        return self.points_spent - self.budget if self.in_arrears else 0

    @property
    def points_remaining(self) -> int | None:
        """Points left, negative in arrears; None if there is no budget."""
        return None if self.budget is None else self.budget - self.points_spent

    class Meta:
        is_table = True
        table_name = "sprints"
        indexes = [
            # Exactly one active sprint per project (CHT-1242): two first
            # calls to SprintService.ensure_sprints_exist racing past its
            # "is there a current sprint?" read would otherwise both
            # create one. The loser's insert fails and it reads the winner's.
            Index(
                ("project_id",),
                name="sprints_one_active_per_project_uq",
                unique=True,
                where="status = 'ACTIVE'",
            ),
        ]
