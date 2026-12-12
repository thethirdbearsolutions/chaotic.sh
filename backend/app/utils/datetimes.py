"""UTC datetime coercion shared by response schemas and ORM models.

Lives in its own module (not app.utils.__init__) so the ORM model layer —
which the oxyde migration CLI imports — doesn't drag in security deps.
"""
from datetime import datetime, timezone
from typing import Annotated

from pydantic import BeforeValidator


def ensure_utc(dt: datetime | None) -> datetime | None:
    """Ensure datetime is timezone-aware (UTC) for proper JSON serialization.

    SQLite stores naive datetimes. When serialized to JSON without timezone info,
    JavaScript interprets them as local time instead of UTC, causing incorrect
    relative time calculations.
    """
    if dt is None:
        return None
    # Handle string datetimes from raw SQL queries
    if isinstance(dt, str):
        dt = datetime.fromisoformat(dt)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


DateTimeUTC = Annotated[datetime, BeforeValidator(ensure_utc)]
"""A datetime type that ensures UTC timezone info is present.

Use this instead of plain ``datetime`` in Pydantic response schemas and in
Oxyde ORM models. Oxyde 0.7 binds datetimes as typed SQL timestamps, so
SQLite round-trips them naive; this validator re-attaches UTC on every
model hydration (reads, create/save RETURNING rows).
"""


def _register_with_oxyde() -> None:
    """Give a nullable ``DateTimeUTC`` column the range lookups (CHT-1782).

    Oxyde 0.7 picks a column's lookups (``__gte``, ``__lt``, ...) by an
    exact ``TYPE_REGISTRY`` lookup of its ``python_type``. For a non-null
    column that is ``datetime``; for ``DateTimeUTC | None`` it unwraps the
    ``Optional`` but keeps the ``Annotated``, finds nothing, and offers
    only exact/in/isnull, so ``due_date__gte=`` raised ``FieldLookupError``.
    Registering the annotated type with ``datetime``'s descriptor fixes the
    category, so ``__gt/__gte/__lt/__lte/__range/__between`` work. The
    date-part lookups (``__year``, ``__month``...) still refuse a nullable
    column: Oxyde's builders for them check ``issubclass(python_type,
    datetime)``, which an ``Annotated`` alias is not. Nothing here uses
    them. Nothing else reads the entry: IR typing unwraps ``Annotated``
    before its own lookup, and values are serialized by their runtime
    type, which is never ``Annotated``. ``DbEnum`` relies on the same
    registry (``app.oxyde_models.enums``).
    """
    from oxyde.core.types import TYPE_REGISTRY

    TYPE_REGISTRY.setdefault(DateTimeUTC, TYPE_REGISTRY[datetime])


_register_with_oxyde()
