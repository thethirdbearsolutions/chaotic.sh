"""Client.update_issue(attest=...): one request on a server that takes it,
the old sequence on one that does not (CHT-1472)."""
import json
from unittest.mock import MagicMock

import httpx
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
    """The error `Client._request` raises: the code is in the detail only."""
    detail = {"error_code": "ticket_rituals_pending", "message": "pending", **detail}
    return APIError("pending", status_code=409, detail=detail)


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


# What a server from before CHT-1472 answered (0.1.3, and the commit just
# before the change): it knows no `attest`, so it neither records it nor
# says `attested`.
RITUAL = {
    "id": "r-1", "name": "run-tests", "prompt": "Run them", "trigger": "ticket_close", "approval_mode": "auto",
    "note_required": True, "artifact": None, "conditions": None, "attestation": None, "last_rejection": None,
}


def old_refusal(code, message, pending):
    return {"detail": {
        "error_code": code, "message": message, "issue_id": "APP-1", "pending_rituals": pending,
        "unattested": [r["name"] for r in pending], "awaiting_approval": [], "gate": [], "rejections": [],
    }}


class OlderServer:
    """Answers over HTTP, so the error is the one the client really makes.
    As those servers did, it finishes a refused close or claim once the
    last ritual in its way is attested."""

    def __init__(self, code, rituals):
        self.code, self.rituals = code, rituals
        self.seen, self.notes, self.status, self.wanted = [], {}, "backlog", None

    def _pending(self):
        return [r for r in self.rituals if r["name"] not in self.notes]

    def __call__(self, request):
        path = request.url.path.removeprefix("/api")
        body = json.loads(request.content) if request.content else None
        self.seen.append((request.method, path, body))
        if request.method == "PATCH":
            if "status" in body and self._pending():
                self.wanted = body["status"]
                return httpx.Response(409, json=old_refusal(self.code, "Ticket has pending rituals", self._pending()))
            self.status = body.get("status", self.status)
            return httpx.Response(200, json={"id": "i1", "identifier": "APP-1", "status": self.status})
        for ritual in self.rituals:
            if path == f"/rituals/{ritual['id']}/attest-issue/i1":
                self.notes[ritual["name"]] = body["note"]
                if self.wanted and not self._pending():
                    self.status = self.wanted
                return httpx.Response(200, json={"id": "a-1", "ritual_id": ritual["id"], "note": body["note"]})
        return httpx.Response(200, json={
            "issue_id": "i1", "pending_rituals": self._pending(), "completed_rituals": [],
        })


@pytest.fixture
def older_server(monkeypatch):
    def start(code="ticket_rituals_pending", rituals=(RITUAL,)):
        server = OlderServer(code, rituals)
        real = httpx.Client
        monkeypatch.setattr("cli.client.httpx.Client", lambda *a, **kw: real(transport=httpx.MockTransport(server)))
        monkeypatch.setattr("cli.client.get_api_url", lambda: "http://test/api")
        monkeypatch.setattr("cli.client.get_api_key", lambda: "test-key")
        return server
    return start


@pytest.mark.parametrize("code, status", [
    ("ticket_rituals_pending", "done"), ("claim_rituals_pending", "in_progress"),
])
def test_an_older_server_records_the_note_and_the_gated_status(older_server, code, status):
    server = older_server(code)
    result = Client().update_issue("i1", status=status, attest={"run-tests": "all green"})
    assert server.notes == {"run-tests": "all green"}
    assert result["status"] == status
    assert result["attested"] == ["run-tests"]
    assert [body for method, _, body in server.seen if method == "PATCH"] == [
        {"status": status, "attest": {"run-tests": "all green"}}, {"status": status},
    ]


@pytest.mark.parametrize("fields", [{"title": "New"}, {}])
def test_an_older_server_records_the_note_without_a_gated_status(older_server, fields):
    server = older_server()
    result = Client().update_issue("i1", attest={"run-tests": "all green"}, **fields)
    assert server.notes == {"run-tests": "all green"}
    assert result["attested"] == ["run-tests"]


def test_a_wrong_name_after_a_right_one_changes_nothing_on_an_older_server(older_server):
    server = older_server()
    with pytest.raises(APIError, match="ritual: typo. Pending: run-tests") as caught:
        Client().update_issue("i1", status="done", attest={"run-tests": "n", "typo": "n"})
    assert (server.notes, server.status) == ({}, "backlog")
    assert "Recorded" not in str(caught.value)


def test_a_refusal_after_a_note_was_kept_says_which(older_server):
    server = older_server(rituals=[RITUAL, {**RITUAL, "id": "r-2", "name": "docs"}])
    with pytest.raises(APIError, match="Pending ritual: docs(.|\n)*Recorded: run-tests") as caught:
        Client().update_issue("i1", status="done", attest={"run-tests": "n"})
    assert (server.notes, server.status) == ({"run-tests": "n"}, "backlog")
    assert "other changes" not in str(caught.value)
    assert caught.value.detail["attested"] == ["run-tests"]
    assert caught.value.error_code == "ticket_rituals_pending"


def test_the_servers_code_is_the_errors_code():
    assert APIError("m", detail={"error_code": "server_said"}, error_code="cli_said").error_code == "server_said"
    assert APIError("m", detail="plain", error_code="cli_said").error_code == "cli_said"
    assert APIError("m", detail={"message": "no code"}).error_code is None
