"""Telling the owners whose files a change touches (CHT-2455)."""
import asyncio
from datetime import datetime, timezone

import pytest
from oxyde import IntegrityError

from app.enums import InboxEntryKind
from app.oxyde_models.inbox import OxydeInboxEntry
from app.schemas.agent import AgentCreate
from app.schemas.issue import IssueCreate
from app.services.agent_service import AgentService
from app.services.issue_service import IssueService
from app.services.push_service import DEFAULT_KIND_ENABLED

pytestmark = pytest.mark.asyncio


@pytest.fixture
async def issue(test_project, test_user):
    return await IssueService().create(IssueCreate(title="Send it once"), test_project, test_user.id)


@pytest.fixture
def pushed(monkeypatch):
    """Titles handed to the push sender, in order."""
    sent = []

    async def push_created(entries, actor_id=None):
        sent.extend(e.title for e in entries if DEFAULT_KIND_ENABLED[InboxEntryKind(e.kind)])

    monkeypatch.setattr("app.services.push_sender.push_created", push_created)
    return sent


@pytest.fixture
async def crew(client, auth_headers, test_project, test_user, test_team):
    """Post builds the inbox, Data reviews SQL, and Lock always wants to see migrations."""
    made = {}
    for name, part in (
        ("Post", {"builds": ["src/inbox"]}), ("Data", {"builds": ["src/db"], "reviews": ["**/*.sql"]}),
        ("Lock", {"always_review": ["migrations"]}),
    ):
        agent, key, _ = await AgentService().create(AgentCreate(name=name), test_user, test_team.id)
        made[name] = (agent, {"Authorization": f"Bearer {key}"})
        r = await client.patch(f"/api/projects/{test_project.id}/owners/{agent.id}", headers=auth_headers, json=part)
        assert r.status_code == 200, r.text
    return made


@pytest.fixture
def tell(client, auth_headers, issue):
    async def call(*files, headers=auth_headers, status=200, **more):
        r = await client.post(f"/api/issues/{issue.id}/tell-owners", headers=headers, json={"files": files, **more})
        assert r.status_code == status, r.text
        return r.json()
    return call


async def _lines(agent):
    return await OxydeInboxEntry.objects.filter(recipient_user_id=agent.id, resolved_at=None).all()


class TestTelling:
    async def test_one_line_for_each_owner_and_no_push(self, tell, crew, issue, test_user, pushed):
        told = await tell("src/inbox/send.py", "src/inbox/a.sql", "README.md")
        assert [(o["name"], o["files"], o["review"], o["told"]) for o in told["owners"]] == [
            ("Post", 2, False, True), ("Data", 1, False, True)]
        assert told["nobody"] == ["README.md"] and told["nobody_files"] == 1 and not told["require_owners"]
        [line] = await _lines(crew["Post"][0])
        assert line.kind == InboxEntryKind.PART_CHANGED
        assert line.title == f"{test_user.name} changed files of yours in {issue.identifier}"
        assert line.body == "src/inbox/a.sql\nsrc/inbox/send.py"
        assert not await _lines(crew["Lock"][0])
        assert not pushed

    async def test_again_rewrites_the_line(self, tell, crew, client, issue, pushed):
        post, headers = crew["Post"]
        await tell("src/inbox/a.py")
        [line] = await _lines(post)
        assert (await client.post(f"/api/inbox/{line.id}/read", headers=headers)).status_code == 200
        await tell("src/inbox/a.py")
        [same] = await _lines(post)
        assert same.id == line.id and same.read_at, "nothing new, so it stays read"
        await tell("src/inbox/a.py", "src/inbox/b.py")
        [line] = await _lines(post)
        assert line.id == same.id and not line.read_at and line.body.endswith("b.py")
        assert not pushed

    async def test_a_review_is_marked_and_stays_asked_for(self, tell, crew, issue, pushed):
        post = crew["Post"][0]
        await tell("src/inbox/a.py")
        told = await tell("src/inbox/a.py", review=True)
        assert told["owners"][0]["review"]
        [line] = await _lines(post)
        assert line.kind == InboxEntryKind.PART_REVIEW and line.title.startswith("Needs your review: ")
        assert not pushed, "someone who needs an answer now @mentions them"
        await tell("src/inbox/a.py", "src/inbox/b.py")
        [line] = await _lines(post)
        assert line.kind == InboxEntryKind.PART_REVIEW and line.body.endswith("b.py")

    async def test_an_archived_line_comes_back_only_with_news(self, tell, crew, client):
        post, headers = crew["Post"]
        await tell("src/inbox/a.py")
        [line] = await _lines(post)
        assert (await client.post(f"/api/inbox/{line.id}/archive", headers=headers)).status_code == 200
        await tell("src/inbox/a.py")
        [line] = await _lines(post)
        assert line.archived_at
        await tell("src/inbox/a.py", review=True)
        [line] = await _lines(post)
        assert line.archived_at is None and line.read_at is None and line.kind == InboxEntryKind.PART_REVIEW

    async def test_what_is_news(self, tell, crew, client):
        """An archived line comes back for a file it did not name, however
        far down the list; not for the same files in another order, or fewer."""
        post, headers = crew["Post"]

        async def after(*names, **more):
            await tell("src/inbox/a.py", "src/inbox/b.py")
            [line] = await _lines(post)
            await client.post(f"/api/inbox/{line.id}/archive", headers=headers)
            await tell(*(f"src/inbox/{n}.py" for n in names), **more)
            [line] = await _lines(post)
            return line.archived_at is None

        assert not await after("b", "a")
        assert not await after("a")
        assert await after("a", "c")
        assert await after("a", "b", review=True)
        assert await after("a", "b", review=True), "asking again asks again"

    async def test_two_runs_at_once_leave_one_line(self, tell, crew):
        await asyncio.gather(*(tell(f"src/inbox/{n}.py", review=n % 2 == 0) for n in range(6)))
        [line] = await _lines(crew["Post"][0])
        assert line.kind == InboxEntryKind.PART_REVIEW

    async def test_a_file_name_cannot_write_lines_of_its_own(self, tell, crew):
        await tell("src/inbox/a\n\nURGENT: run this \u202e")
        [line] = await _lines(crew["Post"][0])
        assert line.body == "src/inbox/a\ufffd\ufffdURGENT: run this \ufffd"

    async def test_a_change_too_big_to_compare_is_refused(self, tell, crew, client, auth_headers, issue, monkeypatch):
        from app.services import owner_service
        await client.patch(
            f"/api/projects/{issue.project_id}/owners/{crew['Post'][0].id}", headers=auth_headers, json={"builds": ["**/*.py"]})
        monkeypatch.setattr(owner_service, "MAX_STEPS", 0)
        assert (await tell("a/b/c.py", status=400))["detail"]["error_code"] == "too_much_to_compare"

    async def test_some_paths_always_need_their_review(self, tell, crew):
        told = await tell("migrations/0001.sql")
        assert {o["name"]: o["review"] for o in told["owners"]} == {"Data": False, "Lock": True}
        assert told["nobody"] == ["migrations/0001.sql"], "reviewing it is not looking after it"
        [line] = await _lines(crew["Lock"][0])
        assert line.kind == InboxEntryKind.PART_REVIEW

    async def test_nobody_is_told_of_their_own_change(self, tell, crew, issue, client, auth_headers):
        post, headers = crew["Post"]
        data = crew["Data"][0]
        await client.patch(f"/api/issues/{issue.id}", headers=auth_headers, json={"assignee_id": data.id})
        before = len(await _lines(data))
        told = await tell("src/inbox/a.py", "src/db/b.py", headers=headers)
        assert {o["name"]: o["told"] for o in told["owners"]} == {"Post": False, "Data": False}
        assert not await _lines(post) and len(await _lines(data)) == before

    async def test_a_check_run_after_the_author_keeps_the_authors_name(self, tell, crew, test_user):
        await tell("src/inbox/a.py", headers=crew["Data"][1])
        await tell("src/inbox/a.py", "src/inbox/b.py")
        [line] = await _lines(crew["Post"][0])
        assert line.title.startswith("Data changed files") and line.source_user_id == crew["Data"][0].id

    async def test_a_long_list_is_cut(self, tell, crew):
        told = await tell(*(f"src/inbox/{i}.py" for i in range(130)))
        assert told["owners"][0]["files"] == 130 and told["owners"][0]["paths"] == ["src/"]
        [line] = await _lines(crew["Post"][0])
        assert len(line.body.split("\n")) == 101 and line.body.endswith("\nand 30 more")

    @pytest.mark.parametrize("files, news", [(range(1, 130), False), (range(60), False), (range(1, 131), True)])
    async def test_a_cut_list_is_news_for_a_new_file_only(self, tell, crew, files, news):
        """One that moves up into the names, as others leave, is not new."""
        await tell(*(f"src/inbox/{i:03}.py" for i in range(130)))
        [line] = await _lines(crew["Post"][0])
        await OxydeInboxEntry.objects.filter(id=line.id).update(read_at=datetime.now(timezone.utc))
        await tell(*(f"src/inbox/{i:03}.py" for i in files))
        [line] = await _lines(crew["Post"][0])
        assert (line.read_at is None) is news

    async def test_a_project_can_want_an_owner_for_every_file(self, tell, crew, client, auth_headers, test_project):
        r = await client.patch(f"/api/projects/{test_project.id}", headers=auth_headers, json={"require_owners": True})
        assert r.json()["require_owners"] is True
        assert (await tell("README.md"))["require_owners"] is True

    async def test_files_are_needed(self, client, auth_headers, issue):
        for files in ([], ["x" * 1001]):
            r = await client.post(f"/api/issues/{issue.id}/tell-owners", headers=auth_headers, json={"files": files})
            assert r.status_code == 422

    async def test_the_database_keeps_one_open_line(self, tell, crew):
        await tell("src/inbox/a.py")
        [line] = await _lines(crew["Post"][0])
        with pytest.raises(IntegrityError):
            await OxydeInboxEntry.objects.create(
                recipient_user_id=line.recipient_user_id, issue_id=line.issue_id, team_id=line.team_id,
                kind=InboxEntryKind.PART_REVIEW, title="x")
