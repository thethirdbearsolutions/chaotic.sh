"""Budget transaction schemas."""
from typing import ClassVar

from pydantic import BaseModel

from app.schemas.principal import HasPrincipals, PrincipalSummary
from app.schemas.web_link import HasWebLink
from app.utils import DateTimeUTC


class BudgetTransactionResponse(HasPrincipals, HasWebLink, BaseModel):
    """Response schema for budget transactions. ``user`` is whoever closed
    the ticket, as a principal summary (CHT-1429)."""

    principal_fields: ClassVar[dict[str, str]] = {"user": "user_id"}

    # The row outlives its ticket.
    web_link_requires: ClassVar[dict[str, str]] = {"issue_identifier": "issue_id"}

    id: str
    sprint_id: str
    issue_id: str | None
    user_id: str | None
    points: int
    tokens: int | None  # Token cost (if tracked)
    created_at: DateTimeUTC
    # Denormalized fields for historical accuracy
    issue_identifier: str
    issue_title: str
    url: str | None = None  # the ticket's page in the web app (CHT-1871)
    sprint_name: str
    user: PrincipalSummary | None = None

    model_config = {"from_attributes": True}
