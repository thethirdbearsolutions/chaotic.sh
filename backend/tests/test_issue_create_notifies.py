"""Creating an issue notifies like a later edit would (CHT-2201): its
assignee gets an ASSIGNMENT inbox entry and @mentions in its description
get MENTION entries, on the service, REST and MCP create paths."""
import pytest

from app.enums import InboxEntryKind
from app.mcp_server import context, tools
from app.oxyde_models.inbox import OxydeInboxEntry
from app.schemas.issue import IssueCreate
from app.services.inbox_service import InboxService, _member_handle
from app.services.issue_service import IssueService

from .mcp_principal import api_key_principal
from .test_inbox import _add_distinct_member
from .test_mention_handles import _team_agent


async def _entries(user_id, kind):
    return await OxydeInboxEntry.objects.filter(recipient_user_id=user_id, kind=kind.name).all()


class TestServiceCreate:
    async def test_assignee_gets_assignment_entry(self, db, test_project, test_user, test_user2):
        issue = await IssueService().create(
            IssueCreate(title="For Bob", assignee_id=test_user2.id), test_project, test_user.id,
        )
        entries = await _entries(test_user2.id, InboxEntryKind.ASSIGNMENT)
        assert [e.issue_id for e in entries] == [issue.id]
        assert entries[0].source_user_id == test_user.id

    async def test_self_assigned_create_writes_nothing(self, db, test_project, test_user):
        await IssueService().create(
            IssueCreate(title="Mine", assignee_id=test_user.id), test_project, test_user.id,
        )
        assert await _entries(test_user.id, InboxEntryKind.ASSIGNMENT) == []

    async def test_description_mention_writes_entry(self, db, test_team, test_project, test_user):
        zara = await _add_distinct_member(test_team.id, "Zara")
        issue = await IssueService().create(
            IssueCreate(title="Look", description=f"cc @{_member_handle(zara.name, zara.email)}"),
            test_project, test_user.id,
        )
        entries = await _entries(zara.id, InboxEntryKind.MENTION)
        assert [e.issue_id for e in entries] == [issue.id]

    async def test_self_mention_and_code_span_are_skipped(self, db, test_team, test_project, test_user):
        zara = await _add_distinct_member(test_team.id, "Zara")
        handle = _member_handle(zara.name, zara.email)
        own = _member_handle(test_user.name, test_user.email)
        await IssueService().create(
            IssueCreate(title="Quiet", description=f"@{own} and `@{handle}`"),
            test_project, test_user.id,
        )
        assert await OxydeInboxEntry.objects.filter(kind=InboxEntryKind.MENTION.name).all() == []

    async def test_assignee_mentioned_too_is_told_once(self, db, test_team, test_project, test_user):
        zara = await _add_distinct_member(test_team.id, "Zara")
        await IssueService().create(
            IssueCreate(
                title="Both", assignee_id=zara.id,
                description=f"@{_member_handle(zara.name, zara.email)} please",
            ),
            test_project, test_user.id,
        )
        assert len(await _entries(zara.id, InboxEntryKind.ASSIGNMENT)) == 1
        assert await _entries(zara.id, InboxEntryKind.MENTION) == []

    async def test_a_failing_assignment_leaves_the_mention_and_the_issue(
        self, db, test_team, test_project, test_user, test_user2, monkeypatch,
    ):
        async def boom(*a, **k):
            raise RuntimeError("inbox down")
        monkeypatch.setattr(InboxService, "notify_assignment", boom)
        zara = await _add_distinct_member(test_team.id, "Zara")
        issue = await IssueService().create(
            IssueCreate(title="Still here", assignee_id=test_user2.id,
                        description=f"@{_member_handle(zara.name, zara.email)}"),
            test_project, test_user.id,
        )
        assert (await IssueService().get_by_id(issue.id)).title == "Still here"
        assert len(await _entries(zara.id, InboxEntryKind.MENTION)) == 1

    async def test_a_failing_mention_leaves_the_assignment_and_the_issue(
        self, db, test_team, test_project, test_user, test_user2, monkeypatch,
    ):
        async def boom(*a, **k):
            raise RuntimeError("inbox down")
        monkeypatch.setattr(InboxService, "resolve_mentions", boom)
        issue = await IssueService().create(
            IssueCreate(title="Still here", assignee_id=test_user2.id, description="@zara"),
            test_project, test_user.id,
        )
        assert (await IssueService().get_by_id(issue.id)).title == "Still here"
        assert len(await _entries(test_user2.id, InboxEntryKind.ASSIGNMENT)) == 1

    async def test_an_agent_scoped_to_another_project_is_not_reached(
        self, db, test_team, test_project, test_user,
    ):
        from app.oxyde_models.project import OxydeProject

        other = await OxydeProject.objects.create(team_id=test_team.id, name="Other", key="OTH")
        outsider = await _team_agent(test_team.id, "Scoped Bot", project_id=other.id, parent=test_user)
        insider = await _team_agent(test_team.id, "Local Bot", project_id=test_project.id, parent=test_user)
        await IssueService().create(
            IssueCreate(title="Scoped", description="@scoped-bot and @local-bot"), test_project, test_user.id,
        )
        assert await _entries(outsider.id, InboxEntryKind.MENTION) == []
        assert len(await _entries(insider.id, InboxEntryKind.MENTION)) == 1

    async def test_an_agent_creator_notifies_as_a_person_does(self, db, test_team, test_project, test_user):
        bot = await _team_agent(test_team.id, "Filing Bot", parent=test_user)
        zara = await _add_distinct_member(test_team.id, "Zara")
        issue = await IssueService().create(
            IssueCreate(title="From a bot", assignee_id=zara.id), test_project, bot.id,
        )
        entries = await _entries(zara.id, InboxEntryKind.ASSIGNMENT)
        assert [e.issue_id for e in entries] == [issue.id]
        assert entries[0].source_user_id == bot.id and entries[0].title.startswith("Filing Bot assigned you")


class TestRestCreate:
    async def test_post_with_assignee_and_mention(
        self, client, auth_headers, test_team, test_project,
    ):
        zara = await _add_distinct_member(test_team.id, "Zara")
        bob = await _add_distinct_member(test_team.id, "Bob")
        response = await client.post(
            f"/api/projects/{test_project.id}/issues", headers=auth_headers,
            json={
                "title": "Via REST", "assignee_id": bob.id,
                "description": f"cc @{_member_handle(zara.name, zara.email)}",
            },
        )
        assert response.status_code == 201
        issue_id = response.json()["id"]
        assert [e.issue_id for e in await _entries(bob.id, InboxEntryKind.ASSIGNMENT)] == [issue_id]
        assert [e.issue_id for e in await _entries(zara.id, InboxEntryKind.MENTION)] == [issue_id]


class TestMcpCreate:
    @pytest.fixture(autouse=True)
    def _as(self, test_user):
        token = context.current_mcp_principal.set(api_key_principal(test_user))
        yield
        context.current_mcp_principal.reset(token)

    async def test_issue_create_with_assignee_and_mention(self, test_team, test_project):
        zara = await _add_distinct_member(test_team.id, "Zara")
        bob = await _add_distinct_member(test_team.id, "Bob")
        created = await tools.issue_create(
            title="Via MCP", assignee=bob.email,
            description=f"cc @{_member_handle(zara.name, zara.email)}",
        )
        assert "error" not in created, created
        assert [e.issue_id for e in await _entries(bob.id, InboxEntryKind.ASSIGNMENT)] == [created["id"]]
        assert [e.issue_id for e in await _entries(zara.id, InboxEntryKind.MENTION)] == [created["id"]]
