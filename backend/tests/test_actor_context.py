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
        assert actor.grantee is None and actor.policy is None and actor.request_context is None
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

        scope = {
            "type": "http", "method": "POST", "path": "/mcp",
            "headers": [(b"authorization", f"Bearer {full}".encode()), (b"x-chaotic-interactive", b"1")],
        }
        await mcp_auth.BearerHeaderAuth(inner)(scope, None, None)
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
