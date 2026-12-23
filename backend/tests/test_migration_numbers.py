"""Two branches can each add a migration with the same number. The file
names differ, so git merges both without a conflict."""
import re
from pathlib import Path

import pytest

MIGRATIONS = Path(__file__).resolve().parents[1] / "migrations"
# Its depends_on names 0060. It is applied everywhere, so it stays.
SKIPS_ONE = "0062_index_issues_by_project_identifier"


def _wrong(migrations: dict[str, str | None]) -> list[str]:
    """What is wrong with ``migrations``, name to depends_on."""
    names, wrong = sorted(migrations), []
    for before, name in zip([None, *names], names):
        if before and before[:4] == name[:4]:
            wrong.append(f"{before} and {name} share a number: give the later one the next")
        elif migrations[name] != before and name != SKIPS_ONE:
            wrong.append(f"{name} depends on {migrations[name]}, not on {before}")
    return wrong


def test_each_migration_has_its_own_number_and_follows_the_last():
    depends = {}
    for path in MIGRATIONS.glob("[0-9]*.py"):
        found = re.search(r'^depends_on = (?:"(.+)"|None)$', path.read_text(), re.M)
        depends[path.stem] = found and found[1]
    assert depends and _wrong(depends) == []


@pytest.mark.parametrize("migrations, wrong", [
    ({"0001_a": None, "0002_b": "0001_a"}, 0),
    ({"0001_a": None, "0002_b": "0001_a", "0002_c": "0001_a"}, 1),
    ({"0001_a": None, "0002_b": "0001_a", "0003_c": "0001_a"}, 1),
])
def test_what_is_caught(migrations, wrong):
    assert len(_wrong(migrations)) == wrong
