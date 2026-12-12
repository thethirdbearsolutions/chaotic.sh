"""Every timestamp column takes Oxyde's range lookups, nullable ones too (CHT-1782).

Oxyde 0.7 found no lookup category for ``DateTimeUTC | None`` and offered
only exact/in/isnull, so ``due_date__gte=`` raised ``FieldLookupError``.
``app.utils.datetimes`` registers the annotated type; these tests sweep every
model's datetime columns (registry-derived, so a new model is covered) and
run a real range query on a nullable one.
"""
import typing
from datetime import datetime, timedelta, timezone

import pytest
from oxyde.models.lookups import _lookup_category
from oxyde.models.registry import registered_tables

import app.oxyde_models  # noqa: F401 -- registers every model


def _datetime_columns():
    found = []
    for cls in registered_tables().values():
        for fname, meta in cls._db_meta.field_metadata.items():
            pt = meta.python_type
            base = typing.get_args(pt)[0] if hasattr(pt, "__metadata__") else pt
            if base is datetime:
                found.append((cls.__name__, fname, meta))
    return found


COLUMNS = _datetime_columns()


def test_the_sweep_finds_the_nullable_columns():
    names = {(m, f) for m, f, _ in COLUMNS}
    assert {("OxydeIssue", "due_date"), ("OxydeIssue", "lease_expires_at"), ("OxydeIssue", "completed_at")} <= names


@pytest.mark.parametrize("model,field,meta", COLUMNS, ids=[f"{m}.{f}" for m, f, _ in COLUMNS])
def test_every_datetime_column_is_in_the_datetime_category(model, field, meta):
    assert _lookup_category(meta) == "datetime"


@pytest.mark.asyncio
async def test_range_lookups_on_a_nullable_timestamp(db, test_issue):
    from app.oxyde_models.issue import OxydeIssue

    when = datetime(2027, 3, 1, 12, tzinfo=timezone.utc)
    test_issue.due_date = when
    await test_issue.save()

    async def ids(**lookup):
        return [i.id for i in await OxydeIssue.objects.filter(**lookup).all()]

    assert await ids(due_date__gte=when) == [test_issue.id]
    assert await ids(due_date__lte=when) == [test_issue.id]
    assert await ids(due_date__lt=when) == []
    assert await ids(due_date__gt=when - timedelta(seconds=1)) == [test_issue.id]
    assert await ids(due_date__gt=when) == []
