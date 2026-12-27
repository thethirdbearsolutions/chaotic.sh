"""Finding a ticket you half remember: GET /issues/search beyond the exact
phrase, and the full-text table behind it (CHT-2566)."""
import re
import sqlite3
import subprocess
import sys
from contextlib import closing

import pytest
from oxyde import execute_raw

from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.team import OxydeTeam
from app.services import issue_search

from .test_api_key_hash_migration import _ROLLBACK
from .test_parent_user_fk_migration import BACKEND, _migrate

pytestmark = pytest.mark.asyncio


@pytest.fixture
def file(test_user):
    numbers = iter(range(1, 1000))

    async def make(project, title, description=None, **more):
        n = next(numbers)
        return await OxydeIssue.objects.create(
            project_id=project.id, identifier=f"{project.key}-{n}", number=n, title=title, description=description,
            creator_id=test_user.id, **more)
    return make


@pytest.fixture
def find(client, auth_headers, test_team):
    async def ask(q, headers=auth_headers, **params):
        r = await client.get("/api/issues/search", params={"team_id": test_team.id, "q": q, "loose": "true", **params}, headers=headers)
        assert r.status_code == 200, r.text
        return r.json()
    return ask


def titles(found):
    return [f["title"] for f in found]


async def test_a_half_remembered_ticket_is_found_and_says_why(find, file, test_project):
    await file(test_project, "Checkout session expires while the card is being confirmed",
               "Some banks are slow.\n\nIf it takes over a minute we **log the customer out** and they lose the basket.")
    await file(test_project, "Receipt has the wrong date")
    [one] = await find("logged out customers")
    assert one["title"].startswith("Checkout session") and one["match"] == "words"
    assert "**log the customer out** and they lose" in one["excerpt"] and "\x02" not in one["excerpt"]
    assert titles(await find("customer signed out")) == [one["title"]]
    assert titles(await find("expiring sessions")) == [one["title"]]
    assert (await find("expiring sessions"))[0]["excerpt"] is None  # only the title has them


async def test_only_who_asks_gets_loose_ones(find, file, test_project):
    """A client from before them can't tell them apart."""
    await file(test_project, "Red lamp")
    await file(test_project, "Lamps, all of them red")
    assert titles(await find("red lamp", loose="false")) == ["Red lamp"]
    assert await find("lamp red one", loose="false") == [] != await find("lamp red one")


async def test_signing_out_is_logging_out_and_nothing_else(find, file, test_project):
    await file(test_project, "The log file fills the disk")
    await file(test_project, "Sign the contract")
    await file(test_project, "Users are logged out at night")
    await file(test_project, "The log says we are out of paper in the printer")
    await file(test_project, "Logout button is hidden")
    await file(test_project, "Login page is slow")
    assert sorted(titles(await find("sign out"))) == ["Logout button is hidden", "Users are logged out at night"]
    assert titles(await find("signing in")) == ["Login page is slow"]


async def test_the_phrase_comes_first_then_what_shares_most(find, file, test_project):
    await file(test_project, "Invoice export fails for large accounts")
    await file(test_project, "Export the invoice list", "Large accounts wait.")
    await file(test_project, "Large export", "It fails.")
    exact = await file(test_project, "Old", "The large invoice export\nis slow for big shops.")
    await file(test_project, "Export settings")
    found = await find("large invoice export")
    assert found[0]["id"] == exact.id and found[0]["match"] == "phrase"
    assert found[0]["excerpt"] == "The large invoice export"
    assert {f["match"] for f in found[1:]} == {"words"}
    assert set(titles(found[1:3])) == {"Invoice export fails for large accounts", "Export the invoice list"}
    assert titles(found[3:]) == ["Large export"]  # one word in three isn't enough


async def test_more_of_the_words_beat_rarer_ones_and_the_title_beats_the_rest(find, file, test_project):
    for n in range(8):
        await file(test_project, f"Red door handle {n}")
    for n in range(22):
        await file(test_project, f"Nothing much {n}")
    await file(test_project, "Zeppelin red door handle")  # four of the words
    await file(test_project, "Zeppelin quartz red")  # three, and the rarest
    found = titles(await find("zeppelin quartz red doors handles"))
    assert found[:2] == ["Zeppelin red door handle", "Zeppelin quartz red"]
    assert titles(await find("zeppelin quartz red doors handles teapot lids")) == ["Zeppelin red door handle"]
    await file(test_project, "Lids of every teapot", "Seven sizes")
    await file(test_project, "Seven sizes", "Lids of every teapot")
    assert titles(await find("lid teapot")) == ["Lids of every teapot", "Seven sizes"]


async def test_an_identifier_gets_only_what_has_it(find, file, test_project):
    key = test_project.key
    one = await file(test_project, "First")
    await file(test_project, f"About {key.lower()} and 999999")
    assert [f["id"] for f in await find(one.identifier)][0] == one.id
    for q in (f"{key}-999999", f"{key.lower()}-999999", f" {key}-999999 ", "#999999", "ZZ-1"):
        assert [f for f in await find(q) if f["match"] != "phrase"] == [], q
    assert await find(f"{key}-999998") == []


async def test_pages_count_through_one_list(find, file, test_project):
    for n in range(7):
        await file(test_project, f"Blue lamp {n}")
    for n in range(30):
        await file(test_project, f"Lamp, painted blue, {n}")
    whole = await find("blue lamp", limit=100)
    assert [f["match"] for f in whole] == ["phrase"] * 7 + ["words"] * issue_search.MOST_LOOSE
    for size in (1, 3, 5, 7, 10, 27):
        paged = []
        for skip in range(0, len(whole) + size + 1, size):
            paged += await find("blue lamp", skip=skip, limit=size)
        assert [f["id"] for f in paged] == [f["id"] for f in whole], size
    assert len({f["id"] for f in whole}) == len(whole)


async def test_loose_ones_obey_the_filters(find, file, test_project, test_team, test_user):
    from app.enums import IssueStatus
    other = await OxydeProject.objects.create(team_id=test_team.id, name="Other", key="OTH")
    strangers = await OxydeProject.objects.create(
        team_id=(await OxydeTeam.objects.create(name="Elsewhere", key="ELSE")).id, name="Theirs", key="THR")
    await file(test_project, "Printer is jammed", status=IssueStatus.TODO)
    await file(test_project, "Printer jam again", status=IssueStatus.DONE)
    await file(other, "The jammed old printer")
    for n in range(25):  # enough to fill the list, were they counted
        await file(strangers, f"Jammed printer {n}")
    q = "printer jamming"
    assert len(await find(q)) == 3
    assert titles(await find(q, project_id=other.id)) == ["The jammed old printer"]
    assert titles(await find(q, status="todo")) == ["Printer is jammed"]
    assert await find(q, status="canceled") == []


@pytest.mark.parametrize("q", [
    '"', '""', "'", "-", "--", "*", "a*", "(", ")", "( OR", "NOT", "AND OR NOT", "NEAR(a b)", "title:lamp", "lamp^2", "{a b}: c",
    "+", "%", "_", "\\", "^", ";", "\x02", "🙂", "é", "e\u0301", "名前", "the", "the of", "lamp NOT blue", 'say "lamp', "x" * 200, "a b " * 50,
    " ".join(f"word{n}" for n in range(25)),
])
async def test_any_text_is_a_search(find, file, test_project, q):
    await file(test_project, "A blue lamp")
    assert isinstance(await find(q), list)


async def test_the_query_syntax_means_nothing(find, file, test_project):
    await file(test_project, "Blue lamp, not a red one")
    assert titles(await find("lamps NOT blue")) == ["Blue lamp, not a red one"]
    assert titles(await find('"lamps" -blue*')) == ["Blue lamp, not a red one"]


async def test_pages_hold_still_when_all_changed_at_once(find, file, test_project):
    for n in range(12):
        await file(test_project, f"Blue lamp {n}" if n % 2 else f"Lamp, painted blue, {n}")
    await execute_raw("UPDATE issues SET updated_at = '2026-10-01 00:00:00'")
    ids = [f["id"] for f in await find("blue lamp")]
    assert ids == sorted(ids[:6]) + sorted(ids[6:]) and len(set(ids)) == 12
    assert [(await find("blue lamp", skip=n, limit=1))[0]["id"] for n in range(12)] == ids


async def test_accents_do_not_matter(find, file, test_project):
    await file(test_project, "The caf\u00e9 menu")
    await file(test_project, "\u1ed5 bi menu")
    for q in ("cafe menus", "caf\u00e9 menus", "cafe\u0301 menus"):
        assert "The caf\u00e9 menu" == titles(await find(q))[0], q
    assert issue_search.terms("cafe\u0301 menu")[0] == '"caf\u00e9"'
    assert titles(await find("o bi"))[0] == "\u1ed5 bi menu"


async def test_an_excerpt_is_short_and_harmless(find, file, test_project):
    for n, text in enumerate(("lamp" + "-" * 200_000 + "zebra", "zebra lamp " + "x" * 200_000, "\u6a2a" * 200_000 + " zebra")):
        await file(test_project, f"Pasted {n}", text)
    found = await find("crossing zebra")
    assert len(found) == 3
    for f in found:
        assert "zebra" in f["excerpt"] and len(f["excerpt"]) < 400
    await file(test_project, "Window", "\x1b]0;mine\x07 the \x1b[2Jcurtain\u202e rail")
    for q in ("curtain rails", "curtain"):
        [one] = await find(q)
        assert one["excerpt"] == "]0;mine the [2Jcurtain rail"
    await file(test_project, "Purple curtains rod", "nothing \x02 here \x03")
    assert [f["excerpt"] for f in await find("purple rods")] == [None]


async def test_a_ticket_changed_between_the_two_queries_is_there_once(file, test_project, test_team, monkeypatch):
    one = await file(test_project, "Blue lamp")
    real, asked = issue_search.execute_raw, []

    async def between(sql, params=None):
        if "WITH hits" in sql:
            await real("UPDATE issues SET title = 'Lamp that is blue' WHERE id = ?", [one.id])
        asked.append(sql)
        return await real(sql, params)
    monkeypatch.setattr(issue_search, "execute_raw", between)
    found = await issue_search.search(test_team.id, "blue lamp", loose=True)
    assert [f.issue.id for f in found] == [one.id] and len(asked) >= 2


async def test_a_percent_sign_is_a_percent_sign(find, file, test_project):
    await file(test_project, "Stuck at 100% (snake_case!)")
    await file(test_project, "Stuck at 1000 snakes, case closed")
    for q in ("100%", "e_c", "case!", "%"):
        [one] = await find(q, loose=False)
        assert one["title"].startswith("Stuck at 100%"), q
    assert await find("%%%", loose=False) == await find("!%", loose=False) == []


async def test_something_left_in_the_index_never_stops_a_new_ticket(find, file, test_project):
    await file(test_project, "Old lamp")
    await execute_raw("DELETE FROM issue_search_rows")
    await file(test_project, "Red kettle")
    assert titles(await find("kettles red")) == ["Red kettle"]
    assert await find("lamps old") == []


async def test_the_words_searched_for():
    assert issue_search.terms("the log file is full") == ['"log"', '"file"', '"full"*']
    assert issue_search.terms("signed out while paying") == [issue_search._GOING, '"paying"']
    assert issue_search.terms("log-in") == issue_search.terms("signed on") == issue_search.terms("logins") == [issue_search._COMING]
    assert issue_search.terms("lamp lamps zebra quartz") == ['"lamp"', '"zebra"', '"quartz"*']
    assert issue_search.terms("is used")[-1] == '"used"'  # not all that begins with "us"
    assert issue_search.terms("login then logout") == [issue_search._COMING, issue_search._GOING]
    assert issue_search.terms("sign the contract") == ['"sign"', '"contract"*']
    assert issue_search.terms("which of these") == ['"which"', '"of"', '"these"']  # nothing else to go by
    assert issue_search.terms("lamp ") == ['"lamp"']  # a finished word
    assert issue_search.terms("ENG-12") == issue_search.terms("#12") == issue_search.terms("ENG-") == []
    assert len(issue_search.terms(" ".join(f"w{n}" for n in range(60)))) == 12


async def test_the_line_that_has_the_phrase():
    line = issue_search._phrase_excerpt
    assert line("One.\nTwo words here.\nThree.", "WORDS") == "Two words here."
    assert line(None, "x") is None and line("nothing", "x%") is None
    long = line("start " + "filler " * 60 + "needle " + "filler " * 60, "needle")
    assert "needle" in long and long.startswith("…filler") and long.endswith("filler…") and len(long) < 200


async def _in_step():
    tickets = await execute_raw("SELECT id, title, description FROM issues ORDER BY id")
    kept = await execute_raw(
        "SELECT r.issue_id AS id, s.title, s.description FROM issue_search s "
        "JOIN issue_search_rows r ON r.id = s.rowid ORDER BY r.issue_id")
    [rows] = await execute_raw("SELECT (SELECT COUNT(*) FROM issue_search) a, (SELECT COUNT(*) FROM issue_search_rows) b")
    await execute_raw("INSERT INTO issue_search(issue_search) VALUES('integrity-check')")
    return tickets == kept and rows["a"] == rows["b"] == len(tickets)


async def test_the_table_stays_in_step(client, auth_headers, file, test_team, find):
    doomed = await OxydeProject.objects.create(team_id=test_team.id, name="Doomed", key="DOOM")
    kept = await OxydeProject.objects.create(team_id=test_team.id, name="Kept", key="KEPT")
    for n in range(3):
        await file(doomed, f"Going {n}", "soon")
    r = await client.post(f"/api/projects/{kept.id}/issues", json={"title": "A kettle"}, headers=auth_headers)
    made = r.json()
    assert r.status_code == 201 and await _in_step()
    for change in ({"title": "A teapot"}, {"description": "It whistles"}, {"description": None}, {"priority": "high"}):
        assert (await client.patch(f"/api/issues/{made['id']}", json=change, headers=auth_headers)).status_code == 200
        assert await _in_step(), change
    assert await find("kettles") == [] and titles(await find("teapots")) == ["A teapot"]
    # Saving a ticket writes every column; what's unchanged isn't written again.
    await execute_raw("UPDATE issue_search SET title = 'Untouched'")
    await execute_raw("UPDATE issues SET title = title, description = description")
    assert await execute_raw("SELECT DISTINCT title FROM issue_search") == [{"title": "Untouched"}]
    await execute_raw("UPDATE issue_search SET title = (SELECT i.title FROM issues i JOIN issue_search_rows r ON r.issue_id = i.id WHERE r.id = issue_search.rowid)")
    await execute_raw("UPDATE issues SET title = 'Raw' WHERE id = ?", [made["id"]])
    assert await _in_step()
    gone = await file(kept, "Gone")
    assert (await client.delete(f"/api/issues/{gone.id}", headers=auth_headers)).status_code == 204 and await _in_step()
    assert (await client.delete(f"/api/projects/{doomed.id}", headers=auth_headers)).status_code == 204
    assert await _in_step() and len(await execute_raw("SELECT id FROM issues")) == 1


async def test_the_migration_fills_the_table_there_and_back(tmp_path):
    [migration] = (BACKEND / "migrations").glob("*_issue_search.py")
    before = re.search(r'^depends_on = "(.+)"', migration.read_text(), re.M)[1]
    path = str(tmp_path / "db.sqlite")

    def ask(sql):
        with closing(sqlite3.connect(path)) as c:
            return c.execute(sql).fetchall()

    schema = "SELECT type, name, sql FROM sqlite_schema ORDER BY 1, 2"
    text = "SELECT r.issue_id, s.title, s.description FROM issue_search s JOIN issue_search_rows r ON r.id = s.rowid ORDER BY 1"
    _migrate(path, target=before)
    with closing(sqlite3.connect(path)) as c:
        for n, description in (("a", "In the cupboard"), ("b", None)):
            c.execute("INSERT INTO issues (id, project_id, identifier, number, title, description, status, priority, "
                      "issue_type, created_at, updated_at, status_pinned) VALUES (?, 'p', ?, 1, 'Kettle', ?, 'TODO', 'LOW', "
                      "'TASK', '2026-10-01', '2026-10-01', 0)", (n, n, description))
        c.commit()
    without = ask(schema)
    _migrate(path, target=migration.stem)
    assert ask(text) == [("a", "Kettle", "In the cupboard"), ("b", "Kettle", None)]
    with_it = ask(schema)
    back = subprocess.run([sys.executable, "-c", _ROLLBACK, path], cwd=BACKEND, capture_output=True, text=True,
                          timeout=300, stdin=subprocess.DEVNULL)
    assert back.returncode == 0 and migration.stem in back.stdout, back.stderr[-2000:]
    assert ask(schema) == without and len(ask("SELECT 1 FROM issues")) == 2
    _migrate(path, target=migration.stem)
    assert ask(schema) == with_it and len(ask(text)) == 2
