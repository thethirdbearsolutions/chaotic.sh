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


@pytest.mark.parametrize("write", ["orm", "raw_sql_param"])
@pytest.mark.parametrize("micro", [0, 250000, 123456])
@pytest.mark.asyncio
async def test_bounds_at_the_microsecond_and_with_offsets(db, test_issue, write, micro):
    """Comparison is on the stored text. The ORM writes UTC as
    ``YYYY-MM-DD HH:MM:SS`` plus a fraction trimmed to what the value
    needs: none for a whole second, three digits for an exact
    millisecond, else six. A bound is serialized the same way, and the
    three shapes sort correctly against each other, so a value written by
    the ORM, or bound as a datetime parameter in raw SQL (the lease and
    OAuth paths), compares as an instant. A string written by hand in
    another shape (a ``T``, or a fixed six-digit fraction such as some
    migrations write) can miss a bound equal to it (PR #635 reviews)."""
    from oxyde import execute_raw

    from app.oxyde_models.issue import OxydeIssue

    stored = datetime(2027, 3, 1, 12, 0, 0, micro, tzinfo=timezone.utc)
    if write == "orm":
        test_issue.due_date = stored
        await test_issue.save()
    else:
        await execute_raw("UPDATE issues SET due_date = ? WHERE id = ?", [stored, test_issue.id])

    async def hit(**lookup):
        return [i.id for i in await OxydeIssue.objects.filter(**lookup).all()] == [test_issue.id]

    us = timedelta(microseconds=1)
    assert await hit(due_date__gte=stored)
    assert await hit(due_date__lte=stored)
    assert not await hit(due_date__lt=stored)
    assert not await hit(due_date__gt=stored)
    assert await hit(due_date__gt=stored - us)
    assert not await hit(due_date__gte=stored + us)
    assert await hit(due_date__lt=stored + us)
    assert not await hit(due_date__lte=stored - us)
    # The same instant given with another offset.
    minus5 = timezone(timedelta(hours=-5))
    assert await hit(due_date__gte=stored.astimezone(minus5))
    assert await hit(due_date__lte=stored.astimezone(minus5))
    assert not await hit(due_date__lt=stored.astimezone(minus5))
    assert await hit(due_date__range=(stored - us, stored + us))
