"""The request's actor (CHT-1432): one ActorContext in a ContextVar, set
by the REST dependency and the /mcp auth wrapper, read by the code below
them, and reported by GET /auth/me."""
import pytest
from fastapi import APIRouter

from app.api.deps import CurrentUser
from app.auth.access import reads
from app.auth.actor import (
    ActorContext,
    current_actor,
    get_current_actor,
    interactive_header,
    is_human_request,
)
from app.auth.credentials import CredentialKind, Principal
from app.schemas.api_key import APIKeyCreate
from app.services.api_key_service import APIKeyService

pytestmark = pytest.mark.asyncio

seen: list = []
probe = APIRouter()


@probe.get("/__actor_probe")
@reads
async def _actor_probe(current_user: CurrentUser) -> dict:
    seen.append(get_current_actor())
    return {}


@pytest.fixture
def probe_route():
    """A route that records the actor it ran under."""
    from app.main import app

    seen.clear()
    # Ahead of the SPA's catch-all route.
    app.router.routes[0:0] = probe.routes
    try:
        yield seen
    finally:
        app.router.routes[:] = [r for r in app.router.routes if getattr(r, "path", None) != "/__actor_probe"]


def _principal(user, kind=CredentialKind.SESSION_JWT, **kw):
    return Principal(user=user, holder_user_id=user.id, kind=kind, **kw)


class TestActorContext:
    async def test_a_person_at_an_interactive_client_is_a_human_request(self, test_user):
        actor = ActorContext(principal=_principal(test_user), interactive=True)
        assert actor.effective is test_user and actor.is_human_request
        assert not ActorContext(principal=_principal(test_user)).is_human_request

    async def test_an_agent_is_never_a_human_request(self, agent_user):
        actor = ActorContext(principal=_principal(agent_user), interactive=True)
        assert actor.is_agent and not actor.is_human_request

    async def test_fields_of_later_phases_default_to_none(self, test_user):
        actor = ActorContext(principal=_principal(test_user))
        assert actor.grantee is None and actor.policy == "write" and actor.request_context is None
        assert actor.credential_id is None and actor.holder_session_id is None
        assert actor.via is CredentialKind.SESSION_JWT

    async def test_a_project_scoped_agent_is_confined_to_its_project(self, agent_user, test_project):
        agent_user.agent_project_id = test_project.id
        assert ActorContext(principal=_principal(agent_user)).scope_project_ids == (test_project.id,)

    async def test_a_person_is_not_confined(self, test_user):
        assert ActorContext(principal=_principal(test_user)).scope_project_ids is None

    async def test_outside_a_request_there_is_no_actor(self):
        assert get_current_actor() is None and is_human_request() is False

    @pytest.mark.parametrize("value,expected", [("1", True), ("0", False), ("true", False), (None, False)])
    async def test_only_1_means_interactive(self, value, expected):
        assert interactive_header(value) is expected


class TestRestSetsTheActor:
    async def test_login_with_the_interactive_header(self, client, interactive_headers, test_user, probe_route):
        assert (await client.get("/__actor_probe", headers=interactive_headers)).status_code == 200
        (actor,) = probe_route
        assert actor.effective.id == test_user.id and actor.via is CredentialKind.SESSION_JWT
        assert actor.interactive and actor.is_human_request

    async def test_without_the_header_a_person_is_not_a_human_request(self, client, auth_headers, probe_route):
        await client.get("/__actor_probe", headers=auth_headers)
        assert not probe_route[0].is_human_request

    async def test_an_api_key_is_named(self, client, test_user, probe_route):
        key, full = await APIKeyService().create(test_user.id, APIKeyCreate(name="laptop"))
        await client.get("/__actor_probe", headers={"Authorization": f"Bearer {full}"})
        assert probe_route[0].via is CredentialKind.API_KEY and probe_route[0].credential_id == key.id

    async def test_the_actor_ends_with_the_request(self, client, auth_headers):
        await client.get("/api/auth/me", headers=auth_headers)
        assert current_actor.get() is None


class TestMcpSetsTheActor:
    async def test_mcp_is_never_interactive(self, test_user):
        from app.mcp_server import auth as mcp_auth

        key, full = await APIKeyService().create(test_user.id, APIKeyCreate(name="mcp"))
        recorded = []

        async def inner(scope, receive, send):
            recorded.append(get_current_actor())

        async def receive():
            return {"type": "http.request", "body": b"", "more_body": False}

        scope = {
            "type": "http", "method": "POST", "path": "/mcp",
            "headers": [(b"authorization", f"Bearer {full}".encode()), (b"x-chaotic-interactive", b"1")],
        }
        await mcp_auth.BearerHeaderAuth(inner)(scope, receive, None)
        (actor,) = recorded
        assert actor.effective.id == test_user.id and actor.credential_id == key.id
        assert not actor.interactive and not actor.is_human_request
        assert get_current_actor() is None


class TestMeNamesTheCredential:
    async def test_login(self, client, auth_headers):
        body = (await client.get("/api/auth/me", headers=auth_headers)).json()
        assert body["credential"] == {"kind": "session_jwt", "id": None, "name": None}

    async def test_api_key(self, client, test_user):
        key, full = await APIKeyService().create(test_user.id, APIKeyCreate(name="ci runner"))
        body = (await client.get("/api/auth/me", headers={"Authorization": f"Bearer {full}"})).json()
        assert body["credential"] == {"kind": "api_key", "id": key.id, "name": "ci runner"}

    async def test_in_process_without_a_request(self, test_user):
        from app.api.auth import get_me

        assert (await get_me(test_user)).credential is None


class TestMcpStaysGatedEndToEnd:
    """PR #619 review: through the real /mcp mount, the MCP library's task
    group and InProcessBackend, a person's key sending the interactive
    header is still gated like an agent (CHT-1302)."""

    @pytest.fixture(autouse=True)
    async def _fresh_mcp(self):
        """Mount /mcp as test_mcp_endpoint does, then put the middleware
        stack back as it was: a remount re-adds its middleware outermost,
        which tests that run later in the same worker check
        (test_forwarded_proxy)."""
        from app.main import app

        from .test_mcp_endpoint import _remount_mcp

        saved = list(app.user_middleware)
        await _remount_mcp()
        try:
            yield
        finally:
            app.user_middleware = saved
            app.middleware_stack = None

    async def test_a_person_with_the_header_cannot_close_past_a_ritual_over_mcp(
        self, client, test_user, test_issue, auto_close_ritual,
    ):
        import json

        from .test_mcp_endpoint import _MCP_HEADERS, _tool_call

        _key, full = await APIKeyService().create(test_user.id, APIKeyCreate(name="mcp"))
        headers = {**_MCP_HEADERS, "Authorization": f"Bearer {full}", "X-Chaotic-Interactive": "1"}
        resp = await _tool_call(client, headers, "issue_update", {"identifier": test_issue.identifier, "status": "done"})
        assert resp.status_code == 200, resp.text
        payload = json.loads(resp.json()["result"]["content"][0]["text"])
        assert payload["error"]["error_code"] == "ticket_rituals_pending", payload

        # The same person and header over REST is exempt, as before.
        rest = await client.patch(
            f"/api/issues/{test_issue.id}", json={"status": "done"},
            headers={"Authorization": f"Bearer {full}", "X-Chaotic-Interactive": "1"},
        )
        assert rest.status_code == 200, rest.text


class TestOAuthCredentialKinds:
    """A built-in app's sign-in and an OAuth connection read differently
    (PR #619 review, finding 6)."""

    @pytest.mark.parametrize("via,kind", [("APP", "app_session"), ("OAUTH", "oauth_access")])
    async def test_summary_kind(self, test_user, via, kind):
        from app.api.auth import _credential_summary
        from app.auth.actor import set_actor
        from app.enums import HolderVia

        holder_via = HolderVia[via]
        principal = Principal(
            user=test_user, holder_user_id=test_user.id, kind=CredentialKind.OAUTH_ACCESS, policy_name="write",
            scopes=frozenset({"chaotic:write"}), holder_session_id="hs-1", holder_via=holder_via,
        )
        token = set_actor(principal)
        try:
            summary = await _credential_summary()
        finally:
            current_actor.reset(token)
        assert summary.kind == kind and summary.id == "hs-1" and summary.name is None
