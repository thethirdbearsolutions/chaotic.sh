"""``authorize()``: a credential's policy, asked at a write (CHT-2461)."""
import json
from datetime import datetime, timedelta, timezone

import pytest

from app.api import deps
from app.auth.actor import get_current_actor, set_actor
from app.auth.authorize import NoActorContext, PolicyDenied, authorize
from app.auth.credentials import CredentialKind, Principal
from app.auth.field_actions import Need
from app.enums import IssueStatus
from app.mcp_server import tools
from app.oxyde_models.access_policy import OxydeAccessPolicy
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.label import OxydeLabel
from app.oxyde_models.team import OxydeTeam
from app.services.oauth_consent_service import AVAILABLE_POLICIES

from .mcp_principal import acting_as


def _principal(user, policy="write", team_id=None):
    return Principal(user=user, holder_user_id=user.id, kind=CredentialKind.OAUTH_ACCESS,
                     scopes=frozenset({"chaotic:write"}), policy_name=policy, policy_team_id=team_id)


def under(user, policy="write", team_id=None):
    """Act as ``user`` under a policy, for the rest of the test (each test
    runs in a context of its own)."""
    set_actor(_principal(user, policy, team_id))


@pytest.fixture
def make_policy(db, test_team):
    async def make(name, rules):
        await OxydeAccessPolicy.objects.create(
            team_id=test_team.id, name=name, rules=rules if isinstance(rules, str) else json.dumps(rules))
        return name, test_team.id
    return make


async def _refusal(*args, **kwargs):
    with pytest.raises(PolicyDenied) as e:
        await authorize(*args, **kwargs)
    assert e.value.status_code == 403 and e.value.detail["error_code"] == "policy_denied"
    return e.value.detail


class TestTheCheck:
    async def test_write_allows_everything_and_the_ledger_says_so(self, test_user, test_issue):
        under(test_user)
        await authorize("issue.relate", test_issue)
        await authorize([Need("issue.close", status=IssueStatus.DONE), Need("issue.lease")], test_issue)
        assert get_current_actor().ledger.actions == {"issue.relate", "issue.close", "issue.lease"}

    async def test_a_refusal_names_the_policy_and_the_action(self, test_user, test_issue):
        under(test_user, "triage")
        detail = await _refusal(Need("issue.close", status=IssueStatus.DONE), test_issue)
        assert (detail["policy"], detail["policy_version"], detail["action"], detail["constraint"]) == (
            "triage", 1, "issue.close", None)
        assert detail["message"] == "This credential's policy, 'triage', does not allow issue.close."
        assert not get_current_actor().ledger.asked

    async def test_nobody_acting_is_an_error_not_a_yes(self, db):
        with pytest.raises(NoActorContext):
            await authorize("issue.relate")
        with pytest.raises(NoActorContext):
            await authorize("session.end")

    async def test_anyone_may_end_their_session(self, test_user):
        under(test_user, "read")
        await authorize("session.end")

    async def test_a_row_it_was_never_taught_is_an_error(self, test_user, test_team):
        under(test_user)
        with pytest.raises(TypeError):
            await authorize("team.configure", test_team)


class TestOwn:
    CLOSE = Need("issue.close", status=IssueStatus.DONE)

    async def test_the_author_and_whoever_holds_the_claim(self, test_user, test_user2, test_issue):
        under(test_user, "worker")
        await authorize(self.CLOSE, test_issue)  # its author
        under(test_user2, "worker")
        detail = await _refusal(self.CLOSE, test_issue)
        assert detail["constraint"] == "own_only"
        assert "neither authored the subject nor holds its lease" in detail["message"]
        now = datetime.now(timezone.utc)
        await OxydeIssue.objects.filter(id=test_issue.id).update(
            assignee_id=test_user2.id, lease_expires_at=now + timedelta(hours=1))
        await authorize(self.CLOSE, await OxydeIssue.objects.get(id=test_issue.id))
        await OxydeIssue.objects.filter(id=test_issue.id).update(lease_expires_at=now - timedelta(hours=1))
        await _refusal(self.CLOSE, await OxydeIssue.objects.get(id=test_issue.id))

    async def test_assigned_without_a_claim_is_not_own(self, test_user2, test_issue):
        under(test_user2, "worker")
        await OxydeIssue.objects.filter(id=test_issue.id).update(assignee_id=test_user2.id)
        await _refusal(self.CLOSE, await OxydeIssue.objects.get(id=test_issue.id))


class TestProjects:
    async def test_the_rows_own_project(self, test_user, test_issue, make_policy):
        under(test_user, *await make_policy("here", {"allow": {"issue.relate": {"projects_in": [test_issue.project_id]}}}))
        await authorize("issue.relate", test_issue)
        under(test_user, *await make_policy("there", {"allow": {"issue.relate": {"projects_in": ["elsewhere"]}}}))
        assert (await _refusal("issue.relate", test_issue))["constraint"] == "projects_in"

    async def test_a_move_is_judged_on_where_the_row_goes(self, test_user, test_document, make_policy):
        """Never on where it is, or a policy confined to one project could
        move a document out of it."""
        test_document.project_id = "home"
        under(test_user, *await make_policy("home", {"allow": {"doc.update": {"projects_in": ["home"]}}}))
        await authorize("doc.update", test_document)
        for target in ("away", None):
            move = Need("doc.update", moves_to_project=True, project_id=target)
            assert (await _refusal([Need("doc.update"), move], test_document))["constraint"] == "projects_in"

    async def test_the_caller_cannot_talk_over_the_row(self, test_user, test_issue, make_policy):
        under(test_user, *await make_policy("there", {"allow": {"issue.relate": {"projects_in": ["elsewhere"]}}}))
        await _refusal("issue.relate", test_issue, project_id="elsewhere")


async def test_labels_are_judged_by_name(test_user, test_team, test_label, test_issue, make_policy):
    other = await OxydeLabel.objects.create(team_id=test_team.id, name="other", color="#000000")
    under(test_user, *await make_policy("one-label", {"allow": {"label.apply": {"labels_in": [test_label.name]}}}))
    await authorize(Need("label.apply", label_ids=frozenset({test_label.id})), test_issue)
    for ids in ({test_label.id, other.id}, {"no-such-label"}):
        await _refusal(Need("label.apply", label_ids=frozenset(ids)), test_issue)


async def test_another_teams_label_is_refused_like_a_missing_one(test_user, test_label, test_issue, make_policy):
    theirs = await OxydeLabel.objects.create(
        team_id=(await OxydeTeam.objects.create(name="Other", key="OTH")).id, name="hidden", color="#000000")
    under(test_user, *await make_policy("one-label", {"allow": {"label.apply": {"labels_in": [test_label.name]}}}))
    said = [(await _refusal(Need("label.apply", label_ids=frozenset({i})), test_issue))["message"].replace(i, "ID")
            for i in (theirs.id, "no-such-label")]
    assert said[0] == said[1] and "hidden" not in said[0]


async def test_a_team_document_has_no_project_whatever_the_caller_says(test_user, test_document, make_policy):
    test_document.project_id = None
    under(test_user, *await make_policy("home", {"allow": {"doc.update": {"projects_in": ["home"]}}}))
    await _refusal("doc.update", test_document, project_id="home")


def test_a_granted_token_must_name_its_policy(test_user):
    with pytest.raises(ValueError, match="must name the policy"):
        Principal(user=test_user, holder_user_id=test_user.id, kind=CredentialKind.OAUTH_ACCESS, scopes=frozenset())


def test_nothing_narrower_can_be_granted_yet():
    """Every write asks now, and a request that did not can't write
    (CHT-2467). Before another policy is offered, a ticket's update must
    judge what it changes in the transaction that saves it (CHT-2572), and
    `triage` and `worker` need rules somebody can work under (CHT-2586)."""
    assert AVAILABLE_POLICIES == {"write"}


class TestAPolicyThatCannotBeRead:
    """A 403 that names it, never a 500 and never a yes."""

    @pytest.mark.parametrize("rules", [{"allow": {"issue.no_longer": {}}}, "not json"])
    async def test_stale_or_broken_rules(self, test_user, test_issue, make_policy, rules):
        under(test_user, *await make_policy("old", rules))
        detail = await _refusal("issue.relate", test_issue)
        assert detail["policy"] == "old" and "can't be read" in detail["message"]

    async def test_a_policy_that_is_gone_or_another_teams(self, test_user, make_policy):
        name, _ = await make_policy("mine", {"allow": {"*": {}}})
        under(test_user, name, "another-team")
        assert (await _refusal("issue.relate"))["policy"] == "mine"


class TestTheEdges:
    """A credential whose policy allows nothing a route does is refused
    before the route runs, the same over REST and MCP."""

    async def test_rest_and_mcp_say_the_same(self, client, auth_headers, test_user, test_project, monkeypatch):
        async def resolve(token):
            return _principal(test_user, "read")
        monkeypatch.setattr(deps.rest_resolver, "resolve", resolve)
        refused = await client.post(
            f"/api/projects/{test_project.id}/issues", json={"title": "t"}, headers=auth_headers)
        assert refused.status_code == 403, refused.text
        assert (await client.get(f"/api/projects/{test_project.id}", headers=auth_headers)).status_code == 200

        with acting_as(_principal(test_user, "read")):
            over_mcp = (await tools.issue_create(title="t", project=test_project.id))["error"]
            assert "error" not in await tools.issue_list(project=test_project.id)
        assert over_mcp.pop("http_status") == 403
        assert over_mcp == refused.json()["detail"]
        assert over_mcp["policy"] == "read" and over_mcp["action"] == "issue.create"
        assert await OxydeIssue.objects.filter(project_id=test_project.id).count() == 0
