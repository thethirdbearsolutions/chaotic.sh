"""Client.update_issue(attest=...): one request on a server that takes it,
the old sequence on one that does not (CHT-1472)."""
from unittest.mock import MagicMock

import pytest

from cli.client import APIError, Client

PENDING = {
    "pending_rituals": [
        {"id": "r-1", "name": "close-gate", "approval_mode": "auto"},
        {"id": "r-2", "name": "sign-off", "approval_mode": "gate"},
        {"id": "r-3", "name": "waiting", "approval_mode": "review", "attestation": {"id": "a"}},
    ],
    "completed_rituals": [{"id": "r-4", "name": "finished"}],
}


def refusal(**detail):
    detail = {"error_code": "ticket_rituals_pending", "message": "pending", **detail}
    return APIError("pending", status_code=409, detail=detail, error_code=detail["error_code"])


@pytest.fixture
def client():
    c = Client.__new__(Client)
    c._request = MagicMock()
    c.get_pending_issue_rituals = MagicMock(return_value=PENDING)
    c.attest_ritual_for_issue = MagicMock()
    c.complete_gate_ritual_for_issue = MagicMock()
    return c


def bodies(client):
    return [call.args[2] for call in client._request.call_args_list]


def test_no_attest_sends_no_field(client):
    client.update_issue("i1", title="x")
    assert bodies(client) == [{"title": "x"}]


def test_a_server_that_takes_it_gets_one_request(client):
    client._request.return_value = {"id": "i1", "attested": ["close-gate"]}
    client.update_issue("i1", status="done", attest={"close-gate": "n"})
    assert bodies(client) == [{"status": "done", "attest": {"close-gate": "n"}}]
    client.get_pending_issue_rituals.assert_not_called()


@pytest.mark.parametrize("error", [
    refusal(attested=[]),  # a new server: nothing was recorded
    refusal(attested=["close-gate"]),  # recorded; a person is left to act
    APIError("arrears", status_code=409, error_code="sprint_in_arrears"),
    APIError("network"),
])
def test_other_refusals_are_not_retried(client, error):
    client._request.side_effect = error
    with pytest.raises(APIError) as caught:
        client.update_issue("i1", status="done", attest={"close-gate": "n"})
    assert caught.value is error
    assert len(bodies(client)) == 1
    client.attest_ritual_for_issue.assert_not_called()


def test_an_older_server_that_refuses_gets_the_old_sequence(client):
    client._request.side_effect = [refusal(), {"id": "i1", "status": "done"}]
    notes = {"close-gate": "a", "sign-off": "b", "waiting": "c", "finished": "d"}
    result = client.update_issue("i1", status="done", attest=notes)
    client.attest_ritual_for_issue.assert_called_once_with("r-1", "i1", "a")
    client.complete_gate_ritual_for_issue.assert_called_once_with("r-2", "i1", "b")
    assert bodies(client)[-1] == {"status": "done"}
    assert result["status"] == "done"
    assert result["awaiting_approval"] == ["waiting"]


def test_an_older_server_that_accepts_is_not_updated_twice(client):
    client._request.return_value = {"id": "i1", "title": "x"}
    client.update_issue("i1", title="x", attest={"close-gate": "a"})
    assert len(bodies(client)) == 1
    client.attest_ritual_for_issue.assert_called_once()


def test_attest_alone_on_an_older_server_answers_with_the_ticket_after(client):
    client._request.side_effect = [{"id": "i1", "status": "todo"}, {"id": "i1", "status": "done"}]
    assert client.update_issue("i1", attest={"close-gate": "a"})["status"] == "done"


def test_an_unknown_name_on_an_older_server_names_the_pending_ones(client):
    client._request.side_effect = refusal()
    with pytest.raises(APIError, match="nope.*close-gate"):
        client.update_issue("i1", status="done", attest={"nope": "a"})
    client.attest_ritual_for_issue.assert_not_called()


def test_an_unknown_name_after_an_applied_update_says_so(client):
    client._request.return_value = {"id": "i1", "title": "x"}
    with pytest.raises(APIError, match="nope.*The other changes were saved"):
        client.update_issue("i1", title="x", attest={"nope": "a"})
