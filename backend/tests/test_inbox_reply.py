"""Answering a mention from the inbox (CHT-2393), and what a row says it
is about (CHT-2394, CHT-2300)."""
import pytest

from app.enums import ApprovalMode, InboxEntryKind, RitualTrigger, SprintStatus
from app.oxyde_models.document import OxydeDocument
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.issue import OxydeIssueComment
from app.oxyde_models.sprint import OxydeSprint
from app.schemas.ritual import RitualCreate
from app.services.agent_service import AgentService
from app.services.inbox_service import MENTION_BODY_LIMIT
from app.services.ritual_service import RitualService
from app.services.sprint_service import SprintService


@pytest.fixture
async def asker(client, test_team, test_project, auth_headers):
    """An agent of the team, and the headers it asks with."""
    made = await client.post(
        f"/api/teams/{test_team.id}/agents", headers=auth_headers, json={"name": "Wren"},
    )
    assert made.status_code in (200, 201), made.text
    agent = made.json()
    return agent["id"], {"Authorization": f"Bearer {agent['api_key']}"}


async def _ask(client, asker, issue, text, handle):
    resp = await client.post(
        f"/api/issues/{issue.id}/comments", headers=asker[1], json={"content": f"@{handle} {text}"},
    )
    assert resp.status_code == 201, resp.text


async def _handle(client, headers, test_team, user_id):
    members = (await client.get(f"/api/teams/{test_team.id}/members", headers=headers)).json()
    return next(m["mention_handle"] for m in members if m["user_id"] == user_id)


@pytest.fixture
async def question(client, asker, test_issue, test_team, test_user, auth_headers):
    """A mention of test_user by the agent, as GET /inbox lists it."""
    handle = await _handle(client, auth_headers, test_team, test_user.id)
    await _ask(client, asker, test_issue, "which timezone should the report use?", handle)
    [entry] = (await client.get("/api/inbox", params={"kind": "mention"}, headers=auth_headers)).json()
    return entry


def _reply_action(entry):
    return next((a for a in entry["actions"] if a["kind"] == "reply"), None)


async def _comments(issue):
    return [c.content for c in await OxydeIssueComment.objects.filter(issue_id=issue.id).order_by("created_at").all()]


class TestReply:
    async def test_the_offered_action_answers_tells_the_asker_and_clears_the_row(
        self, client, db, question, asker, test_issue, auth_headers,
    ):
        action = _reply_action(question)
        assert action == {
            "kind": "reply", "method": "POST", "path": f"/api/inbox/{question['id']}/reply", "note": "required",
        }
        resp = await client.post(action["path"], json={"note": "  Eastern, please.\n"}, headers=auth_headers)
        assert resp.status_code == 200, resp.text
        body = resp.json()
        assert body["warnings"] == []
        assert body["entry"]["state"] == "archived"
        assert (await _comments(test_issue))[-1] == "@wren Eastern, please."
        assert (await client.get("/api/inbox", headers=auth_headers)).json() == []

        [told] = (await client.get("/api/inbox", headers=asker[1])).json()
        assert told["kind"] == "mention"
        assert told["body"] == "@wren Eastern, please."

    async def test_a_reply_that_already_names_the_asker_is_left_alone(
        self, client, db, question, test_issue, auth_headers,
    ):
        await client.post(
            f"/api/inbox/{question['id']}/reply", json={"note": "Eastern, @Wren."}, headers=auth_headers,
        )
        assert (await _comments(test_issue))[-1] == "Eastern, @Wren."

    @pytest.mark.parametrize("text", ["- Eastern\n- not UTC", "1. Eastern", "> which?\n\nEastern", "```\nTZ=x\n```"])
    async def test_markdown_that_must_start_a_line_still_does(
        self, client, db, question, test_issue, auth_headers, text,
    ):
        await client.post(f"/api/inbox/{question['id']}/reply", json={"note": text}, headers=auth_headers)
        assert (await _comments(test_issue))[-1] == f"@wren\n\n{text}"

    async def test_a_handle_in_code_does_not_count_as_naming_them(
        self, client, db, question, test_issue, auth_headers,
    ):
        await client.post(f"/api/inbox/{question['id']}/reply", json={"note": "run ` @wren `"}, headers=auth_headers)
        assert (await _comments(test_issue))[-1] == "@wren run ` @wren `"

    async def test_an_asker_since_retired_is_not_named(
        self, client, db, question, asker, test_issue, test_user, auth_headers,
    ):
        agents = AgentService()
        await agents.deactivate(await agents.get_by_id(asker[0]), test_user)
        resp = await client.post(f"/api/inbox/{question['id']}/reply", json={"note": "Eastern"}, headers=auth_headers)
        assert resp.status_code == 200, resp.text
        assert (await _comments(test_issue))[-1] == "Eastern"

    async def test_a_document_mention_is_answered_on_the_document(
        self, client, db, asker, test_team, test_project, test_user, auth_headers,
    ):
        document = await OxydeDocument.objects.create(
            team_id=test_team.id, project_id=test_project.id, author_id=test_user.id, title="Plan", content="x",
        )
        handle = await _handle(client, auth_headers, test_team, test_user.id)
        await client.post(
            f"/api/documents/{document.id}/comments", headers=asker[1], json={"content": f"@{handle} ok?"},
        )
        [entry] = (await client.get("/api/inbox", headers=auth_headers)).json()
        resp = await client.post(_reply_action(entry)["path"], json={"note": "Yes"}, headers=auth_headers)
        assert resp.status_code == 200, resp.text
        comments = (await client.get(f"/api/documents/{document.id}/comments", headers=auth_headers)).json()
        assert comments[-1]["content"] == "@wren Yes"

    async def test_a_resend_with_the_same_key_answers_once(
        self, client, db, question, test_issue, auth_headers,
    ):
        headers = {**auth_headers, "Idempotency-Key": "k-1"}
        first = await client.post(f"/api/inbox/{question['id']}/reply", json={"note": "Eastern"}, headers=headers)
        again = await client.post(f"/api/inbox/{question['id']}/reply", json={"note": "Eastern"}, headers=headers)
        assert first.status_code == again.status_code == 200
        assert first.json() == again.json()
        assert len(await _comments(test_issue)) == 2  # the question and one answer

    @pytest.mark.parametrize("note", ["", "  \n"])
    async def test_an_empty_reply_is_refused_and_the_entry_stays(
        self, client, db, question, auth_headers, note,
    ):
        resp = await client.post(f"/api/inbox/{question['id']}/reply", json={"note": note}, headers=auth_headers)
        assert resp.status_code == 422
        assert len((await client.get("/api/inbox", headers=auth_headers)).json()) == 1

    async def test_someone_elses_entry_answers_like_a_missing_one(
        self, client, db, question, asker, test_issue,
    ):
        theirs = await client.post(f"/api/inbox/{question['id']}/reply", json={"note": "x"}, headers=asker[1])
        missing = await client.post("/api/inbox/nope/reply", json={"note": "x"}, headers=asker[1])
        assert theirs.status_code == missing.status_code == 404
        assert theirs.json() == missing.json()
        assert len(await _comments(test_issue)) == 1

    async def test_only_a_mention_offers_or_takes_a_reply(
        self, client, db, test_issue, test_team, test_user, auth_headers,
    ):
        entry = await OxydeInboxEntry.objects.create(
            recipient_user_id=test_user.id, kind=InboxEntryKind.ASSIGNMENT, team_id=test_team.id,
            project_id=test_issue.project_id, issue_id=test_issue.id, title="t",
        )
        [listed] = (await client.get("/api/inbox", headers=auth_headers)).json()
        assert _reply_action(listed) is None
        resp = await client.post(f"/api/inbox/{entry.id}/reply", json={"note": "x"}, headers=auth_headers)
        assert resp.status_code == 400
        assert await _comments(test_issue) == []


class TestWhatARowSays:
    async def test_it_names_the_ticket_as_it_is_called_now(
        self, client, db, question, test_issue, auth_headers,
    ):
        assert question["issue_title"] == test_issue.title
        assert question["ritual_name"] is None
        await client.patch(f"/api/issues/{test_issue.id}", json={"title": "Weekly report"}, headers=auth_headers)
        [entry] = (await client.get("/api/inbox", headers=auth_headers)).json()
        assert entry["issue_title"] == "Weekly report"

    async def test_a_long_question_arrives_whole(
        self, client, db, asker, test_issue, test_team, test_user, auth_headers,
    ):
        handle = await _handle(client, auth_headers, test_team, test_user.id)
        text = "word " * 300 + "Is that all right?"
        await _ask(client, asker, test_issue, text, handle)
        [entry] = (await client.get("/api/inbox", headers=auth_headers)).json()
        assert entry["body"] == f"@{handle} {text}"

    async def test_past_the_limit_it_is_cut_at_a_word_and_says_so(
        self, client, db, asker, test_issue, test_team, test_user, auth_headers,
    ):
        handle = await _handle(client, auth_headers, test_team, test_user.id)
        await _ask(client, asker, test_issue, "words " * MENTION_BODY_LIMIT, handle)
        [entry] = (await client.get("/api/inbox", headers=auth_headers)).json()
        assert entry["body"].endswith(" words…")
        assert len(entry["body"]) <= MENTION_BODY_LIMIT + 1


@pytest.mark.parametrize("mode", [ApprovalMode.REVIEW, ApprovalMode.GATE])
async def test_a_sprint_decision_resent_with_its_key_is_not_refused(
    client, db, test_project, test_user, auth_headers, mode,
):
    """The phone resends a write whose answer was lost (CHT-2364)."""
    sprint = await OxydeSprint.objects.create(
        project_id=test_project.id, name="Sprint 1", status=SprintStatus.ACTIVE,
    )
    ritual = await RitualService().create(RitualCreate(
        name="retro", prompt="p", trigger=RitualTrigger.EVERY_SPRINT, approval_mode=mode,
    ), test_project.id)
    await SprintService().close_sprint(sprint)
    if mode == ApprovalMode.REVIEW:
        await RitualService().attest(ritual, sprint.id, test_user.id, note="n")
    [entry] = (await client.get("/api/inbox", headers=auth_headers)).json()
    assert entry["ritual_name"] == "retro"
    [approve] = [a for a in entry["actions"] if a["kind"] == "approve"]
    assert "?" not in approve["path"]
    headers = {**auth_headers, "Idempotency-Key": "k-2"}
    first = await client.post(approve["path"], json={"note": "ok"}, headers=headers)
    again = await client.post(approve["path"], json={"note": "ok"}, headers=headers)
    assert first.status_code == again.status_code == 200, (first.text, again.text)
    assert first.json() == again.json()
