"""What `error` is on every error under /api (ADR-0010)."""
from pydantic import BaseModel, Field


class ErrorSummary(BaseModel):
    """What every API error says: a sentence, and a name that does not change."""

    message: str = Field(title="Message")
    error_code: str = Field(title="Error Code")
