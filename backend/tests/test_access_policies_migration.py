"""Migration 0053 and the policy loader (CHT-1435).

The test database is built by the real migration chain (conftest), so
the built-ins seeded by 0053 are what these tests read.
"""
import importlib.util
import json
import os

import pytest

from app.auth.policy import BUILTIN_RULES, Policy
from app.oxyde_models.access_policy import OxydeAccessPolicy
from app.services.access_policy_service import PolicyNotFound, get_policy, get_policy_by_id

_MIGRATION = os.path.join(os.path.dirname(__file__), os.pardir, "migrations", "0053_access_policies.py")


def _load_migration():
    spec = importlib.util.spec_from_file_location("m0053", _MIGRATION)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_migration_seed_is_the_code_builtins():
    """0053 carries a frozen copy; a change to a built-in needs a new
    migration bumping its version, and this fails until there is one."""
    assert _load_migration().BUILTIN_RULES == BUILTIN_RULES


class _Recorder:
    def __init__(self, mode):
        self._mode = mode
        self.executed = []

    def create_table(self, *args, **kwargs):
        pass

    def drop_table(self, name):
        self.executed.append(f"DROP {name}")

    def execute(self, sql):
        self.executed.append(sql)


def test_seed_is_skipped_in_the_replay():
    module = _load_migration()
    replay = _Recorder("collect")
    module.upgrade(replay)
    assert replay.executed == []
    run = _Recorder("execute")
    module.upgrade(run)
    assert len(run.executed) == 4
    down = _Recorder("execute")
    module.downgrade(down)
    assert down.executed == ["DROP access_policies"]


async def test_builtins_are_seeded(db):
    rows = await OxydeAccessPolicy.objects.filter(team_id=None).all()
    assert {r.name: (r.id, r.version) for r in rows} == {
        name: (f"builtin-{name}", 1) for name in BUILTIN_RULES
    }
    for row in rows:
        assert json.loads(row.rules) == BUILTIN_RULES[row.name]
        assert row.created_by_id is None


async def test_get_policy_reads_a_builtin(db):
    triage = await get_policy("triage")
    assert isinstance(triage, Policy)
    assert triage.allows("comment.create")
    assert not triage.allows("issue.close")
    assert (await get_policy_by_id("builtin-worker")).name == "worker"


async def test_get_policy_reads_a_team_policy_and_builtins_win(db, test_team, test_user):
    await OxydeAccessPolicy.objects.create(
        team_id=test_team.id, name="docs-only", rules=json.dumps({"allow": {"doc.*": {}}}),
        version=2, created_by_id=test_user.id,
    )
    # A team policy reusing a built-in's name is never what `write` means.
    await OxydeAccessPolicy.objects.create(
        team_id=test_team.id, name="write", rules=json.dumps({"allow": {"issue.read": {}}}),
        created_by_id=test_user.id,
    )
    docs = await get_policy("docs-only", team_id=test_team.id)
    assert docs.version == 2
    assert docs.allows("doc.create") and not docs.allows("issue.read")
    write = await get_policy("write", team_id=test_team.id)
    assert write.allows("issue.delete")
    with pytest.raises(PolicyNotFound):
        await get_policy("docs-only")  # not without the team
    with pytest.raises(PolicyNotFound):
        await get_policy_by_id("nope")
    # By id: a built-in or the caller's team's own, never another team's.
    row = await OxydeAccessPolicy.objects.filter(team_id=test_team.id, name="docs-only").first()
    assert (await get_policy_by_id(row.id, team_id=test_team.id)).name == "docs-only"
    for other in (None, "another-team-id"):
        with pytest.raises(PolicyNotFound):
            await get_policy_by_id(row.id, team_id=other)
    assert (await get_policy_by_id("builtin-read", team_id="another-team-id")).name == "read"


async def test_a_second_teamless_row_cannot_shadow_a_builtin(db):
    """NULL team ids are distinct to the unique index; the loader goes by
    the built-in's fixed id, so another team-less `read` is never it."""
    await OxydeAccessPolicy.objects.create(name="read", rules=json.dumps({"allow": {"*": {}}}))
    for _ in range(5):
        assert not (await get_policy("read")).allows("issue.delete")


async def test_a_builtin_whose_row_is_missing_is_the_one_in_the_code(db, test_team):
    await OxydeAccessPolicy.objects.filter(team_id=None).delete()
    await OxydeAccessPolicy.objects.create(team_id=test_team.id, name="read", rules=json.dumps({"allow": {"*": {}}}))
    assert (await get_policy("write")).allows("issue.delete")
    assert not (await get_policy("read", team_id=test_team.id)).allows("issue.delete")
    with pytest.raises(PolicyNotFound):
        await get_policy("nope", team_id=test_team.id)


async def test_team_policy_names_are_unique_per_team(db, test_team, test_user):
    await OxydeAccessPolicy.objects.create(team_id=test_team.id, name="x", rules="{}")
    with pytest.raises(Exception):
        await OxydeAccessPolicy.objects.create(team_id=test_team.id, name="x", rules="{}")


async def test_a_malformed_row_is_refused_on_load(db, test_team):
    await OxydeAccessPolicy.objects.create(team_id=test_team.id, name="broken", rules='{"allow": {"nope": {}}}')
    with pytest.raises(ValueError):
        await get_policy("broken", team_id=test_team.id)
