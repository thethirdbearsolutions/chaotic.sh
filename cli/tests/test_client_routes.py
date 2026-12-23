"""The client reaches every API route and passes pagination through
(CHT-1383). The route-by-route coverage guard is e2e's
test_client_route_coverage.py, which records what every client method
sends and matches it against the live OpenAPI document; these pin the
exact request each new or widened method sends."""
from unittest.mock import patch

import pytest

from cli.client import Client


@pytest.fixture
def sent():
    with patch.object(Client, "_request", return_value=None) as request:
        yield request


def _call(sent):
    (method, path), kwargs = sent.call_args.args[:2], sent.call_args.kwargs
    body = sent.call_args.args[2] if len(sent.call_args.args) > 2 else kwargs.get("data")
    return method, path, body


class TestWithQuery:
    def test_omits_unset_params_and_keeps_the_bare_path(self):
        assert Client._with_query("/x", skip=None, limit=None) == "/x"
        assert Client._with_query("/x", skip=0, limit=None) == "/x?skip=0"
        assert Client._with_query("/x", project_id="p 1", skip=10, limit=5) == "/x?project_id=p+1&skip=10&limit=5"
        assert Client._with_query("/x", include_inactive=True, mine=False) == "/x?include_inactive=true&mine=false"


class TestPaginationIsSent:
    @pytest.mark.parametrize("method, args, path", [
        ("list_api_keys", (), "/api-keys"),
        ("get_team_members", ("t1",), "/teams/t1/members"),
        ("get_invitations", ("t1",), "/teams/t1/invitations"),
        ("get_team_activity", ("t1",), "/teams/t1/activity"),
        ("get_issue_description_revisions", ("i1",), "/issues/i1/description-revisions"),
        ("get_sub_issues", ("i1",), "/issues/i1/sub-issues"),
        ("get_relations", ("i1",), "/issues/i1/relations"),
        ("get_comments", ("i1",), "/issues/i1/comments"),
        ("get_issue_activities", ("i1",), "/issues/i1/activities"),
        ("get_sprints", ("p1",), "/projects/p1/sprints"),
        ("get_sprint_transactions", ("s1",), "/sprints/s1/transactions"),
        ("get_documents", ("t1",), "/teams/t1/documents"),
        ("get_document_revisions", ("d1",), "/documents/d1/revisions"),
        ("get_document_comments", ("d1",), "/documents/d1/comments"),
        ("get_labels", ("t1",), "/teams/t1/labels"),
        ("get_rituals", ("p1",), "/projects/p1/rituals"),
    ])
    def test_skip_and_limit_are_query_params_only_when_given(self, sent, method, args, path):
        getattr(Client(), method)(*args)
        assert _call(sent)[:2] == ("GET", path)
        getattr(Client(), method)(*args, skip=20, limit=10)
        assert _call(sent)[:2] == ("GET", f"{path}?skip=20&limit=10")

    def test_projects_are_all_asked_for(self, sent):
        """The server would send 100 (CHT-2292)."""
        Client().get_projects("t1")
        assert _call(sent)[:2] == ("GET", "/teams/t1/projects?limit=1000")

    def test_team_activity_sends_its_action_filter(self, sent):
        Client().get_team_activity("t1", skip=5, limit=2, action="member_removed")
        assert _call(sent)[:2] == ("GET", "/teams/t1/activity?skip=5&limit=2&action=member_removed")

    def test_team_activity_sends_its_cursor(self, sent):
        Client().get_team_activity("t1", limit=2, before="a1")  # CHT-1861
        assert _call(sent)[:2] == ("GET", "/teams/t1/activity?limit=2&before=a1")

    def test_one_principals_activity_and_the_teams_presence(self, sent):
        # An agent's logbook (CHT-2252).
        Client().get_team_activities("t1", skip=0, limit=5, user_id="u1")
        assert _call(sent)[:2] == ("GET", "/issues/activities?team_id=t1&skip=0&limit=5&user_id=u1")
        Client().get_team_presence("t1")
        assert _call(sent)[:2] == ("GET", "/teams/t1/presence")

    def test_ritual_groups_keep_project_id_with_pagination(self, sent):
        Client().get_ritual_groups("p1", skip=5, limit=2)
        assert _call(sent)[:2] == ("GET", "/rituals/groups?project_id=p1&skip=5&limit=2")

    def test_search_issues_sends_skip_after_the_filters(self, sent):
        Client().search_issues("t1", "a b", project_id="p1", limit=3, status="todo", skip=6)
        assert _call(sent)[:2] == ("GET", "/issues/search?team_id=t1&q=a%20b&project_id=p1&limit=3&issue_status=todo&skip=6")

    def test_existing_filters_survive_the_rewrite(self, sent):
        Client().get_sprints("p1", status="active")
        assert _call(sent)[:2] == ("GET", "/projects/p1/sprints?sprint_status=active")
        Client().get_rituals("p1", include_inactive=True)
        assert _call(sent)[:2] == ("GET", "/projects/p1/rituals?include_inactive=true")
        Client().get_documents("t1", project_id="p1", search="x y", limit=4)
        assert _call(sent)[:2] == ("GET", "/teams/t1/documents?project_id=p1&search=x+y&limit=4")


class TestNewRoutes:
    def test_each_new_method_sends_the_route(self, sent):
        c = Client()
        c.get_document_labels("d1")
        assert _call(sent)[:2] == ("GET", "/documents/d1/labels")
        c.add_label_to_document("d1", "l1")
        assert _call(sent)[:2] == ("POST", "/documents/d1/labels/l1")
        c.remove_label_from_document("d1", "l1")
        assert _call(sent)[:2] == ("DELETE", "/documents/d1/labels/l1")
        c.archive_inbox_entry("e1")
        assert _call(sent)[:2] == ("POST", "/inbox/e1/archive")
        c.get_label("l1")
        assert _call(sent)[:2] == ("GET", "/labels/l1")
        c.get_pending_gates("p1")
        assert _call(sent)[:2] == ("GET", "/rituals/pending-gates?project_id=p1")
        c.get_user("u1")
        assert _call(sent)[:2] == ("GET", "/users/u1")
        c.update_me(name="N")
        assert _call(sent) == ("PATCH", "/users/me", {"name": "N"})
        c.get_quota()
        assert _call(sent)[:2] == ("GET", "/users/me/quota")
        c.get_quota("p 1")
        assert _call(sent)[:2] == ("GET", "/users/me/quota?project_id=p+1")
        c.get_pace()
        assert _call(sent)[:2] == ("GET", "/users/me/pace")
        c.set_pace("steady")
        assert _call(sent) == ("PUT", "/users/me/pace", {"words": "steady"})
        c.set_pace("steady", "p1", "3d")
        assert _call(sent) == ("PUT", "/users/me/pace", {"words": "steady", "project_id": "p1", "until": "3d"})
        c.clear_pace("p1")
        assert _call(sent)[:2] == ("DELETE", "/users/me/pace?project_id=p1")
        c.clear_pace()
        assert _call(sent)[:2] == ("DELETE", "/users/me/pace")
        c.get_owners("p1")
        assert _call(sent)[:2] == ("GET", "/projects/p1/owners")
        c.set_owner("p1", "u1", builds=["a"])
        assert _call(sent) == ("PATCH", "/projects/p1/owners/u1", {"builds": ["a"]})
        c.clear_owner("p1", "u1")
        assert _call(sent)[:2] == ("DELETE", "/projects/p1/owners/u1")
        c.tell_owners("i1", ["a"], review=True)
        assert _call(sent) == ("POST", "/issues/i1/tell-owners", {"files": ["a"], "review": True})
        c.report_quota(36, 1798412400)
        assert _call(sent) == ("POST", "/users/me/quota", {"used_percent": 36, "resets_at": 1798412400})
        c.report_quota(36, None, "2027-03-12")
        assert _call(sent) == ("POST", "/users/me/quota", {"used_percent": 36, "free_reset_until": "2027-03-12"})
        c.delete_me()
        assert _call(sent)[:2] == ("DELETE", "/users/me")

    def test_batch_update_sends_ids_and_the_safe_fields(self, sent):
        Client().batch_update_issues(["a", "b"], priority="high", add_label_ids=["l1"])
        assert _call(sent) == (
            "POST", "/issues/batch-update", {"issue_ids": ["a", "b"], "priority": "high", "add_label_ids": ["l1"]},
        )


class TestRitualArtifactBodies:
    def test_update_ritual_sends_that_owners_may_not_answer(self, sent):
        """Dropped, the ritual would stay as loose as it was (CHT-2456)."""
        Client().update_ritual("r1", owner_review=None)
        assert _call(sent) == ("PATCH", "/rituals/r1", {"owner_review": None})

    def test_update_ritual_sends_an_explicit_null_artifact(self, sent):
        Client().update_ritual("r1", artifact=None, name=None)
        assert _call(sent) == ("PATCH", "/rituals/r1", {"artifact": None})

    def test_attestation_bodies_carry_the_artifact(self, sent):
        c = Client()
        c.attest_ritual("r1", "p1", "n", document_id="d1")
        assert _call(sent)[2] == {"note": "n", "document_id": "d1"}
        c.complete_gate_ritual_for_issue("r1", "i1", None, url="https://x/y")
        assert _call(sent)[2] == {"url": "https://x/y"}


class TestTeamAgents:
    def test_hide_idle_is_sent_only_for_agent_list(self, sent):
        """Name and id resolution lists every agent; only `agent list`
        asks the server to leave idle session identities out (CHT-1501)."""
        Client().get_team_agents("t1")
        assert _call(sent)[:2] == ("GET", "/teams/t1/agents")
        Client().get_team_agents("t1", hide_idle=True)
        assert _call(sent)[:2] == ("GET", "/teams/t1/agents?hide_idle=true")


class TestEmailVerification:
    """CHT-1790."""

    def test_signup_sends_a_code_only_when_given(self, sent):
        """CHT-1793."""
        Client().signup("Ada", "ada@x.com", "pw")
        assert _call(sent) == ("POST", "/auth/signup", {"name": "Ada", "email": "ada@x.com", "password": "pw"})
        Client().signup("Ada", "ada@x.com", "pw", "123456")
        assert _call(sent)[2]["verification_code"] == "123456"

    def test_request(self, sent):
        Client().request_email_verification()
        assert _call(sent)[:2] == ("POST", "/auth/email-verification")

    def test_confirm(self, sent):
        Client().confirm_email_verification("123456")
        assert _call(sent) == ("POST", "/auth/email-verification/confirm", {"code": "123456"})

    def test_change_email(self, sent):
        """CHT-1827."""
        Client().change_email("new@x.com", "pw")
        assert _call(sent) == ("POST", "/auth/email", {"email": "new@x.com", "password": "pw"})

    def test_change_password(self, sent):
        """CHT-2136."""
        Client().change_password("old", "new-password")
        assert _call(sent) == (
            "POST", "/auth/password", {"current_password": "old", "new_password": "new-password"},
        )


def test_accept_invitation_escapes_the_token(sent):
    """CHT-1823: the token is one path segment, whatever it holds."""
    Client().accept_invitation("../a/b?c#d")
    method, path, _ = _call(sent)
    assert (method, path) == ("POST", "/teams/invitations/..%2Fa%2Fb%3Fc%23d/accept")


def test_issue_invitation_verification_code(sent):
    """CHT-1828: the invitation id is one path segment."""
    Client().issue_invitation_verification_code("team-1", "inv/1")
    method, path, _ = _call(sent)
    assert (method, path) == ("POST", "/teams/team-1/invitations/inv%2F1/verification-code")


def test_accept_invitation_with_a_code(sent):
    """CHT-1828: the code travels in the body."""
    Client().accept_invitation("tok", "123456")
    assert _call(sent) == ("POST", "/teams/invitations/tok/accept", {"code": "123456"})


def test_team_comments_send_project_id_only_when_given(sent):
    """CHT-1952: the project-confined comment feed."""
    Client().get_team_comments("t1", limit=5)
    assert _call(sent)[1] == "/issues/comments?team_id=t1&skip=0&limit=5"
    Client().get_team_comments("t1", limit=5, project_id="p1")
    assert _call(sent)[1] == "/issues/comments?team_id=t1&skip=0&limit=5&project_id=p1"


class TestInboxKindFilter:
    def test_kinds_repeat_the_parameter(self, sent):
        """CHT-2031: GET /inbox takes kind= once per kind."""
        Client().get_inbox("t1", kind=["review_requested", "gate_pending"])
        assert _call(sent)[:2] == (
            "GET", "/inbox?skip=0&limit=50&team_id=t1&kind=review_requested&kind=gate_pending",
        )

    def test_include_archived(self, sent):
        """CHT-2032: archived entries still waiting, on request."""
        Client().get_inbox(None, include_archived=True)
        assert _call(sent)[:2] == ("GET", "/inbox?skip=0&limit=50&include_archived=true")

    def test_before_is_sent(self, sent):
        Client().get_inbox(None, before="e1")  # CHT-1861
        assert _call(sent)[:2] == ("GET", "/inbox?skip=0&limit=50&before=e1")

    def test_no_kind_sends_none(self, sent):
        Client().get_inbox(None, unread=True)
        assert _call(sent)[:2] == ("GET", "/inbox?skip=0&limit=50&unread=true")
