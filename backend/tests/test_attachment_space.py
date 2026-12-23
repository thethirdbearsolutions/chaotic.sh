"""A project's attachment space (CHT-2409): what takes it, the warning
before it is full, what the refusal says, and clearing old files.

Out-of-scope callers are probed in test_out_of_scope_is_not_found.py.
"""
from datetime import datetime, timedelta, timezone

import pytest
import pytest_asyncio

from app.enums import AgentKind, IssueStatus, TeamRole
from app.oxyde_models.attachment import OxydeAttachment
from app.oxyde_models.document import OxydeDocument, OxydeDocumentComment
from app.oxyde_models.issue import OxydeIssue, OxydeIssueComment
from app.oxyde_models.team import OxydeTeamMember
from app.services.attachment_service import BlobStore, _size
from tests.test_attachments import PNG, _upload, settings_env  # noqa: F401 (a fixture)

pytestmark = pytest.mark.asyncio

NOW = datetime.now(timezone.utc)
LONG_AGO = NOW - timedelta(days=200)
QUARTER = (NOW - timedelta(days=90)).isoformat()


@pytest.fixture
def make_issue(test_project, test_user):
    numbers = iter(range(500, 600))

    async def make(title="Done", status=IssueStatus.DONE, closed=LONG_AGO):
        n = next(numbers)
        issue = await OxydeIssue.objects.create(
            project_id=test_project.id, identifier=f"PROJ-{n}", number=n, title=title, status=status,
            creator_id=test_user.id, completed_at=closed if status == IssueStatus.DONE else None,
        )
        await OxydeIssue.objects.filter(id=issue.id).update(updated_at=closed)
        return issue
    return make


@pytest_asyncio.fixture
async def attach(client, auth_headers):
    async def _attach(issue, data=PNG, filename="shot.png"):
        r = await _upload(client, auth_headers, issue.id, data, filename=filename)
        assert r.status_code == 201, r.text
        return r.json()["id"]
    return _attach


@pytest.fixture
def clear(client, auth_headers, test_project):
    async def _clear(headers=None, before=QUARTER, **body):
        return await client.post(
            f"/api/projects/{test_project.id}/attachments/clear", json={"closed_before": before, **body},
            headers=headers or auth_headers,
        )
    return _clear


async def _left():
    return {a.id for a in await OxydeAttachment.objects.all()}


class TestSizes:
    @pytest.mark.parametrize(("n", "text"), [
        (0, "0 bytes"), (900, "900 bytes"), (1536, "1.5 KiB"), (10 << 20, "10 MiB"), (1 << 30, "1 GiB"),
        ((1 << 30) - 1, "1024 MiB"),
    ])
    async def test_reads_as_a_person_would(self, n, text):
        assert _size(n) == text


class TestList:
    async def test_totals_and_largest_first(self, client, auth_headers, test_project, test_issue, make_issue, attach):
        small = await attach(test_issue, b"abc", "a.txt")
        big = await attach(await make_issue("Old work"), PNG)
        body = (await client.get(f"/api/projects/{test_project.id}/attachments", headers=auth_headers)).json()
        assert body["used_bytes"] == len(PNG) + 3 and body["limit_bytes"] == 1 << 30
        assert (body["count"], body["closed_count"], body["closed_bytes"]) == (2, 1, len(PNG))
        assert body["nearly_full"] is False
        assert [a["id"] for a in body["attachments"]] == [big, small]
        first = body["attachments"][0]
        assert first["issue_title"] == "Old work" and first["issue_status"] == "done" and first["issue_closed"] is True
        assert first["uploader_name"] == "Test User"

    @pytest.mark.parametrize(("query", "names"), [
        ("sort=oldest", ["1.txt", "2.txt", "3.txt"]), ("sort=size&limit=1&skip=1", ["2.txt"]),
        ("closed=true", ["2.txt"]), ("closed=false", ["3.txt", "1.txt"]),
    ])
    async def test_sort_filter_and_page(
        self, client, auth_headers, test_project, test_issue, make_issue, attach, query, names,
    ):
        await attach(test_issue, b"a", "1.txt")
        await attach(await make_issue(), b"aa", "2.txt")
        await attach(test_issue, b"aaa", "3.txt")
        r = await client.get(f"/api/projects/{test_project.id}/attachments?{query}", headers=auth_headers)
        assert [a["filename"] for a in r.json()["attachments"]] == names
        assert r.json()["count"] == 3  # the whole project, whatever the filter

    async def test_an_empty_project(self, client, auth_headers, test_project):
        body = (await client.get(f"/api/projects/{test_project.id}/attachments", headers=auth_headers)).json()
        assert (body["used_bytes"], body["count"], body["attachments"]) == (0, 0, [])


class TestWarning:
    async def test_from_ninety_percent_an_upload_warns(self, client, auth_headers, test_issue, settings_env):  # noqa: F811
        settings_env(CHAOTIC_ATTACHMENT_PROJECT_QUOTA_BYTES=100)
        assert (await _upload(client, auth_headers, test_issue.id, b"a" * 89)).json()["warnings"] == []
        (warning,) = (await _upload(client, auth_headers, test_issue.id, b"b")).json()["warnings"]
        assert "90% full (90 bytes of 100 bytes)" in warning
        assert "CHAOTIC_ATTACHMENT_PROJECT_QUOTA_BYTES" in warning and "chaotic project attachments" in warning

    async def test_the_refusal_says_who_can_help(self, client, auth_headers, test_issue, settings_env):  # noqa: F811
        settings_env(CHAOTIC_ATTACHMENT_PROJECT_QUOTA_BYTES=100)
        await _upload(client, auth_headers, test_issue.id, b"a" * 95)
        detail = (await _upload(client, auth_headers, test_issue.id, b"b" * 6)).json()["detail"]
        assert detail["error_code"] == "attachment_quota_exceeded"
        said = detail["message"]
        assert "95 bytes of 100 bytes used, and this file needs 6 bytes" in said and "not attached" in said
        assert "chaotic system config set CHAOTIC_ATTACHMENT_PROJECT_QUOTA_BYTES 200" in said
        assert "Don't delete other people's files" in said


class TestClear:
    async def test_a_dry_run_is_the_default_and_deletes_nothing(self, clear, make_issue, attach):
        await attach(await make_issue())
        body = (await clear()).json()
        assert body["dry_run"] is True
        assert (body["count"], body["bytes"], body["issue_count"], body["kept_count"]) == (1, len(PNG), 1, 0)
        assert body["used_bytes"] == len(PNG) and len(await _left()) == 1

    async def test_only_files_on_tickets_closed_before_then_go(self, clear, test_issue, make_issue, attach):
        done, canceled = await make_issue(), await make_issue(status=IssueStatus.CANCELED)
        recent = NOW - timedelta(days=3)
        kept = {
            await attach(test_issue), await attach(await make_issue(closed=recent)),
            await attach(await make_issue(status=IssueStatus.CANCELED, closed=recent)),
        }
        await attach(done)
        await attach(done, b"log", "log.txt")
        await attach(canceled)
        body = (await clear(dry_run=False)).json()
        assert (body["dry_run"], body["count"], body["issue_count"]) == (False, 3, 2)
        assert body["used_bytes"] == len(PNG) * 3
        assert await _left() == kept

    async def test_a_reopened_then_canceled_ticket_counts_from_the_cancel(self, clear, make_issue, attach):
        issue = await make_issue(status=IssueStatus.CANCELED, closed=NOW)
        await OxydeIssue.objects.filter(id=issue.id).update(completed_at=LONG_AGO)
        kept = await attach(issue)
        assert (await clear(dry_run=False)).json()["count"] == 0
        assert await _left() == {kept}

    async def test_a_file_something_in_use_links_to_is_kept(
        self, clear, test_team, test_issue, test_user, make_issue, attach,
    ):
        old = await make_issue()
        ids = [await attach(old, f"file {i}".encode(), f"{i}.txt") for i in range(6)]
        links = [f"see [it](/api/attachments/{i}/content)" for i in ids]
        await OxydeIssue.objects.filter(id=test_issue.id).update(description=links[0])
        await OxydeIssueComment.objects.create(issue_id=test_issue.id, author_id=test_user.id, content=links[1])
        doc = await OxydeDocument.objects.create(
            team_id=test_team.id, author_id=test_user.id, title="Notes", content=links[2].upper().replace(
                "/API/ATTACHMENTS/", "/api/attachments/"),
        )
        await OxydeDocumentComment.objects.create(document_id=doc.id, author_id=test_user.id, content=links[3])
        # Its own comment, on the closed ticket, does not hold it.
        await OxydeIssueComment.objects.create(issue_id=old.id, author_id=test_user.id, content=links[4])
        body = (await clear(dry_run=False)).json()
        assert (body["count"], body["kept_count"]) == (2, 4)
        assert await _left() == set(ids[:4])

    async def test_the_stored_bytes_stay_for_the_sweep(self, clear, make_issue, attach):
        await attach(await make_issue())
        await clear(dry_run=False)
        assert [p for p in BlobStore().root.rglob("*") if p.is_file()]

    async def test_a_plain_member_and_an_agent_are_refused(
        self, client, clear, test_team, test_user, test_user2, auth_headers2, agent_headers, agent_user,
        make_issue, attach,
    ):
        await attach(await make_issue())
        await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)
        r = await clear(auth_headers2, dry_run=False)
        assert r.status_code == 403 and "team admin" in r.json()["detail"]
        assert agent_user.kind != AgentKind.SESSION
        r = await clear(agent_headers)
        assert r.status_code == 403 and "not an agent" in r.json()["detail"]
        assert len(await _left()) == 1

    async def test_a_date_is_required(self, client, auth_headers, test_project):
        r = await client.post(f"/api/projects/{test_project.id}/attachments/clear", json={}, headers=auth_headers)
        assert r.status_code == 422
