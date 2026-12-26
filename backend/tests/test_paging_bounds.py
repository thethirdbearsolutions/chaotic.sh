"""Bounded offset paging, and cursor paging for the newest-first lists (CHT-1861).

An unbounded ``skip`` or ``limit`` past a 64-bit integer raised
OverflowError when bound into SQL (a 500), and a negative one a
ValueError; every list route now answers 422 for either. And offset
paging over a newest-first list repeats rows when new ones are written
between two page reads: the inbox and the team's log take ``before``
(the last row's id) to page without that.
"""
from datetime import datetime, timedelta, timezone

import pytest

from app.api.paging import MAX_PAGE_NUMBER
from app.enums import InboxEntryKind, TeamActivityAction
from app.main import app
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.team import OxydeTeam, OxydeTeamActivity
from app.services.inbox_service import InboxService
from app.services.team_service import TeamService

HUGE = 10**20
START = datetime(2026, 10, 15, 12, 0, tzinfo=timezone.utc)


def _paging_params():
    """Every (path, name, schema) of a GET route's skip/offset/limit query parameter."""
    for path, ops in app.openapi()["paths"].items():
        op = ops.get("get")
        for param in (op or {}).get("parameters", []):
            name = param["name"]
            if param["in"] == "query" and name.split("_")[-1] in ("skip", "offset", "limit"):
                yield path, name, param["schema"]


def test_every_paging_parameter_is_bounded():
    params = list(_paging_params())
    assert len(params) > 40  # the sweep found the routes
    unbounded = [
        (path, name) for path, name, schema in params
        if not (0 <= schema.get("minimum", -1) and schema.get("maximum", HUGE) <= MAX_PAGE_NUMBER)
    ]
    assert unbounded == []


@pytest.mark.asyncio
class TestOutOfRangeIs422:
    async def _get(self, client, headers, path, **params):
        return await client.get(path, headers=headers, params=params)

    async def test_inbox(self, client, auth_headers):
        for value in (HUGE, MAX_PAGE_NUMBER + 1, -1):
            response = await self._get(client, auth_headers, "/api/inbox", skip=value)
            assert response.status_code == 422, value
        response = await self._get(client, auth_headers, "/api/inbox", skip=MAX_PAGE_NUMBER)
        assert response.status_code == 200 and response.json() == []

    async def test_team_log(self, client, auth_headers, test_team):
        response = await self._get(client, auth_headers, f"/api/teams/{test_team.id}/activity", skip=HUGE)
        assert response.status_code == 422
        assert response.json()["detail"][0]["loc"] == ["query", "skip"]

    async def test_issue_list(self, client, auth_headers, test_project):
        for params in ({"skip": HUGE}, {"limit": HUGE}, {"skip": -1}, {"limit": -1}):
            response = await self._get(client, auth_headers, "/api/issues", project_id=test_project.id, **params)
            assert response.status_code == 422, params

    async def test_routes_that_paged_in_sql(
        self, client, auth_headers, test_team, test_project, test_issue, test_sprint, test_document,
    ):
        for path in (
            f"/api/teams/{test_team.id}/projects",
            f"/api/teams/{test_team.id}/labels",
            f"/api/teams/{test_team.id}/documents",
            f"/api/projects/{test_project.id}/sprints",
            f"/api/sprints/{test_sprint.id}/transactions",
            f"/api/issues/{test_issue.id}/activities",
            f"/api/issues/{test_issue.id}/comments",
            f"/api/issues/{test_issue.id}/sub-issues",
            f"/api/issues/{test_issue.id}/epic-overview",
            f"/api/documents/{test_document.id}/comments",
        ):
            name = "activity_skip" if path.endswith("epic-overview") else "skip"
            response = await self._get(client, auth_headers, path, **{name: HUGE})
            assert response.status_code == 422, path


async def _entry(user_id, team_id, title, at, **fields):
    entry = await OxydeInboxEntry.objects.create(
        recipient_user_id=user_id, kind=InboxEntryKind.MENTION, team_id=team_id, title=title, **fields,
    )
    await OxydeInboxEntry.objects.filter(id=entry.id).update(created_at=at)
    return entry


@pytest.mark.asyncio
class TestInboxCursor:
    async def _titles(self, client, headers, **params):
        response = await client.get("/api/inbox", headers=headers, params=params)
        assert response.status_code == 200, response.text
        return [e["title"] for e in response.json()]

    async def test_before_does_not_repeat_what_arrived_between_pages(
        self, client, auth_headers, test_team, test_user,
    ):
        for n in range(4):
            await _entry(test_user.id, test_team.id, f"e{n}", START + timedelta(minutes=n))
        first = (await client.get("/api/inbox", headers=auth_headers, params={"limit": 2})).json()
        assert [e["title"] for e in first] == ["e3", "e2"]
        await _entry(test_user.id, test_team.id, "new", START + timedelta(hours=1))

        # An offset now repeats e2; the cursor does not.
        assert await self._titles(client, auth_headers, limit=2, skip=2) == ["e2", "e1"]
        assert await self._titles(client, auth_headers, limit=2, before=first[-1]["id"]) == ["e1", "e0"]

    async def test_rows_sharing_an_instant_split_by_id(self, client, auth_headers, test_team, test_user):
        entries = [await _entry(test_user.id, test_team.id, f"e{n}", START) for n in range(5)]
        order = [e.id for e in sorted(entries, key=lambda e: e.id, reverse=True)]
        seen, before = [], None
        while True:
            params = {"limit": 2, **({"before": before} if before else {})}
            page = (await client.get("/api/inbox", headers=auth_headers, params=params)).json()
            if not page:
                break
            seen += [e["id"] for e in page]
            before = page[-1]["id"]
        assert seen == order

    async def test_filters_still_apply(self, client, auth_headers, test_team, test_user):
        await _entry(test_user.id, test_team.id, "old-unread", START)
        await _entry(test_user.id, test_team.id, "old-read", START + timedelta(minutes=1), read_at=START)
        cursor = await _entry(test_user.id, test_team.id, "cursor", START + timedelta(minutes=2), read_at=START)
        # A cursor entry that is itself read still marks the place.
        assert await self._titles(client, auth_headers, unread=True, before=cursor.id) == ["old-unread"]

    @pytest.mark.asks_by_hand("its entries are written by hand")
    async def test_with_include_archived(self, client, auth_headers, test_team, test_user):
        """PR #654 review M3: an archived decision still waiting comes back
        past the cursor; an archived mention does not."""
        at = START + timedelta(minutes=1)
        gate = await _entry(test_user.id, test_team.id, "gate", START, archived_at=at)
        await OxydeInboxEntry.objects.filter(id=gate.id).update(kind=InboxEntryKind.GATE_PENDING)
        await _entry(test_user.id, test_team.id, "archived-mention", START + timedelta(seconds=30), archived_at=at)
        await _entry(test_user.id, test_team.id, "open", START + timedelta(seconds=10))
        cursor = await _entry(test_user.id, test_team.id, "cursor", START + timedelta(minutes=5))
        assert await self._titles(client, auth_headers, include_archived=True, before=cursor.id) == [
            "open", "gate",
        ]
        assert await self._titles(client, auth_headers, before=cursor.id) == ["open"]

    async def test_with_kinds(self, client, auth_headers, test_team, test_user):
        for n, kind in enumerate((InboxEntryKind.MENTION, InboxEntryKind.ASSIGNMENT, InboxEntryKind.MENTION)):
            entry = await _entry(test_user.id, test_team.id, f"{kind.value}-{n}", START + timedelta(minutes=n))
            await OxydeInboxEntry.objects.filter(id=entry.id).update(kind=kind)
        cursor = await _entry(test_user.id, test_team.id, "cursor", START + timedelta(minutes=9))
        assert await self._titles(client, auth_headers, kind="mention", before=cursor.id) == [
            "mention-2", "mention-0",
        ]
        assert await self._titles(
            client, auth_headers, kind=["assignment", "mention"], before=cursor.id, limit=2,
        ) == ["mention-2", "assignment-1"]

    async def test_a_cursor_deleted_after_it_was_loaded_still_marks_the_place(self, test_team, test_user):
        """Review M2: the service binds the loaded row's values, so a row
        gone by then does not end the list early."""
        for n in range(3):
            await _entry(test_user.id, test_team.id, f"e{n}", START + timedelta(minutes=n))
        cursor = await _entry(test_user.id, test_team.id, "cursor", START + timedelta(minutes=1, seconds=30))
        cursor = await OxydeInboxEntry.objects.get(id=cursor.id)  # as the route loads it
        await OxydeInboxEntry.objects.filter(id=cursor.id).delete()
        rows = await InboxService().list_for_user(test_user.id, before=cursor)
        assert [e.title for e in rows] == ["e1", "e0"]

    async def test_someone_elses_or_a_missing_entry_is_404(
        self, client, auth_headers, test_team, test_user, test_user2,
    ):
        theirs = await _entry(test_user2.id, test_team.id, "theirs", START)
        for before in (theirs.id, "no-such-entry"):
            response = await client.get("/api/inbox", headers=auth_headers, params={"before": before})
            assert response.status_code == 404
            assert response.json()["detail"] == "Inbox entry not found"


@pytest.mark.asyncio
class TestTeamLogCursor:
    async def _rows(self, client, team_id, headers, **params):
        response = await client.get(f"/api/teams/{team_id}/activity", headers=headers, params=params)
        assert response.status_code == 200, response.text
        return response.json()

    async def _record(self, team_id, user_id, n, action=TeamActivityAction.INVITATION_CREATED):
        row = await TeamService().record_activity(team_id, action, actor_id=user_id, email=f"u{n}@example.com")
        await OxydeTeamActivity.objects.filter(id=row.id).update(created_at=START + timedelta(minutes=n))
        return row

    async def test_before_does_not_repeat_what_was_written_between_pages(
        self, client, auth_headers, test_team, test_user,
    ):
        for n in range(4):
            await self._record(test_team.id, test_user.id, n)
        first = await self._rows(client, test_team.id, auth_headers, limit=2)
        await self._record(test_team.id, test_user.id, 60)
        second = await self._rows(client, test_team.id, auth_headers, limit=2, before=first[-1]["id"])
        assert [r["email"] for r in first + second] == [f"u{n}@example.com" for n in (3, 2, 1, 0)]

    async def test_with_an_action(self, client, auth_headers, test_team, test_user):
        for n in range(3):
            await self._record(test_team.id, test_user.id, n)
        removal = await self._record(test_team.id, test_user.id, 10, TeamActivityAction.MEMBER_REMOVED)
        rows = await self._rows(
            client, test_team.id, auth_headers, action="invitation_created", before=removal.id,
        )
        assert [r["email"] for r in rows] == ["u2@example.com", "u1@example.com", "u0@example.com"]
        rows = await self._rows(client, test_team.id, auth_headers, action="member_removed", before=removal.id)
        assert rows == []

    async def test_another_teams_or_a_missing_row_is_404(
        self, client, auth_headers, test_team, test_user, test_user2,
    ):
        """A row of a real team the caller cannot see answers exactly like
        a missing one: status, body and headers (CHT-1785)."""
        other = await OxydeTeam.objects.create(name="Other", key="OTH")
        elsewhere = await self._record(other.id, test_user2.id, 0)
        url = f"/api/teams/{test_team.id}/activity"
        hidden = await client.get(url, headers=auth_headers, params={"before": elsewhere.id})
        missing = await client.get(url, headers=auth_headers, params={"before": "no-such-row"})
        assert hidden.status_code == missing.status_code == 404
        assert hidden.json() == missing.json()
        assert hidden.json()["detail"] == "Activity not found"
        assert dict(hidden.headers) == dict(missing.headers)

    async def test_a_cursor_deleted_after_it_was_loaded_still_marks_the_place(self, test_team, test_user):
        rows = [await self._record(test_team.id, test_user.id, n) for n in range(3)]
        cursor = await OxydeTeamActivity.objects.get(id=rows[1].id)  # as the route loads it
        await OxydeTeamActivity.objects.filter(id=cursor.id).delete()
        older = await TeamService().list_activity(test_team.id, before=cursor)
        assert [r.id for r in older] == [rows[0].id]
