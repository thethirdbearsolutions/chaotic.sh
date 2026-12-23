"""Which number a ticket gets (`app.services.issue_numbers`). What a create
and a move do with it is in test_issue_move.py and the issue tests."""
import asyncio

import pytest

from app.db.transactions import atomic
from app.oxyde_models.project import OxydeProject
from app.services.issue_numbers import count_up_to, next_free_number, take_number


async def _counter(project) -> int:
    return (await OxydeProject.objects.get(id=project.id)).issue_count


async def test_the_counter_is_raised_and_never_lowered(test_project):
    await count_up_to(test_project.id, 7)
    await count_up_to(test_project.id, 5)
    assert await _counter(test_project) == 7
    assert await next_free_number(test_project.id, test_project.key) == 8


async def test_a_project_is_past_its_own_counter_whatever_key_was_read(test_project):
    """Its key may have changed since the caller read it."""
    await count_up_to(test_project.id, 7)
    assert await next_free_number(test_project.id, "OLD") == 8


async def test_a_number_is_only_taken_in_a_transaction(test_project):
    with pytest.raises(RuntimeError):
        await take_number(test_project.id, test_project.key)
    assert await _counter(test_project) == (test_project.issue_count or 0)


async def test_two_at_once_take_two_numbers(test_project):
    async def take():
        async with atomic():
            return await take_number(test_project.id, test_project.key)

    assert sorted(await asyncio.gather(*(take() for _ in range(5)))) == [1, 2, 3, 4, 5]
