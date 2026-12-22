"""Tests for authentication endpoints."""
import pytest

from app.services.agent_service import AgentService
from app.schemas.agent import AgentCreate


@pytest.mark.asyncio
async def test_signup_success(client):
    """Test successful user signup."""
    response = await client.post(
        "/api/auth/signup",
        json={
            "name": "New User",
            "email": "newuser@example.com",
            "password": "securepass123",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "newuser@example.com"
    assert data["name"] == "New User"
    assert "id" in data
    assert "hashed_password" not in data


@pytest.mark.asyncio
async def test_signup_duplicate_email(client, test_user):
    """Test signup with existing email."""
    response = await client.post(
        "/api/auth/signup",
        json={
            "name": "Duplicate",
            "email": test_user.email,
            "password": "securepass123",
        },
    )
    assert response.status_code == 400
    assert "already registered" in response.json()["detail"]


@pytest.mark.asyncio
async def test_signup_invalid_password(client):
    """Test signup with short password."""
    response = await client.post(
        "/api/auth/signup",
        json={
            "name": "User",
            "email": "user@example.com",
            "password": "short",
        },
    )
    assert response.status_code == 422


@pytest.mark.asyncio
@pytest.mark.parametrize("password", ["x" * 73, "\u20ac" * 25, "x" * 5000])  # 73 B; 25 chars, 75 B; very long
async def test_signup_refuses_a_password_bcrypt_would_cut(client, password):
    """bcrypt reads only the first 72 bytes of UTF-8, so anything past
    them would be ignored without a word (CHT-2139)."""
    response = await client.post(
        "/api/auth/signup",
        json={"name": "User", "email": "long@example.com", "password": password},
    )
    assert response.status_code == 422
    assert password not in response.text
    # The same words for both, saying what to do (CHT-2139 loop).
    assert response.json()["detail"][0]["msg"].startswith("Password is too long: use at most 72 bytes")
    login = await client.post("/api/auth/login", json={"email": "long@example.com", "password": password})
    assert login.status_code == 401


@pytest.mark.asyncio
async def test_signup_takes_a_password_of_exactly_72_bytes(client):
    password = "\u20ac" * 24  # 72 bytes
    response = await client.post(
        "/api/auth/signup",
        json={"name": "User", "email": "edge@example.com", "password": password},
    )
    assert response.status_code == 201, response.text
    login = await client.post("/api/auth/login", json={"email": "edge@example.com", "password": password})
    assert login.status_code == 200


@pytest.mark.asyncio
async def test_login_success(client, test_user):
    """Test successful login."""
    response = await client.post(
        "/api/auth/login",
        json={
            "email": test_user.email,
            "password": "testpassword123",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_login_wrong_password(client, test_user):
    """Test login with wrong password."""
    response = await client.post(
        "/api/auth/login",
        json={
            "email": test_user.email,
            "password": "wrongpassword",
        },
    )
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_an_agents_address_never_signs_in(client, test_user, test_team):
    """CHT-1535: an agent has no password hash, and bcrypt raises on an
    empty one. The login route never gets that far (an ``agent.local``
    address gets 401 ``agent_uses_api_key``, CHT-2195), so this is
    defence in depth: the service itself refuses an agent before bcrypt."""
    from app.schemas.agent import AgentCreate
    from app.services.agent_service import AgentService
    from app.services.user_service import UserService

    agent, _key, _ = await AgentService().create(AgentCreate(name="Robo"), test_user, test_team.id)
    for password in ("anything", ""):
        response = await client.post("/api/auth/login", json={"email": agent.email, "password": password})
        # Refused on the address's shape before any lookup (CHT-2195).
        assert response.status_code == 401, response.text
        assert response.json()["detail"]["error_code"] == "agent_uses_api_key"
        assert await UserService().authenticate(agent.email, password) is None


def test_verify_password_refuses_an_unusable_hash(caplog):
    import logging

    from app.utils.security import get_password_hash, verify_password

    with caplog.at_level(logging.WARNING, logger="app.utils.security"):
        assert verify_password("x", "") is False
    assert not caplog.records  # an agent's empty hash is expected, not logged
    with caplog.at_level(logging.WARNING, logger="app.utils.security"):
        assert verify_password("x", "damaged") is False
    assert any("not a usable bcrypt hash" in r.getMessage() for r in caplog.records)

    assert verify_password("x", "") is False
    assert verify_password("x", None) is False
    assert verify_password("x", "not-a-bcrypt-hash") is False  # logged as a damaged hash
    assert verify_password("pw", get_password_hash("pw")) is True


@pytest.mark.asyncio
async def test_login_nonexistent_user(client):
    """Test login with nonexistent email."""
    response = await client.post(
        "/api/auth/login",
        json={
            "email": "nonexistent@example.com",
            "password": "password123",
        },
    )
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_get_me_authenticated(client, auth_headers, test_user):
    """Test getting current user info."""
    response = await client.get("/api/auth/me", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == test_user.email
    assert data["name"] == test_user.name


@pytest.mark.asyncio
async def test_get_me_unauthenticated(client):
    """Test getting current user without auth."""
    response = await client.get("/api/auth/me")
    # 401 Unauthorized is correct - no credentials provided
    # (403 Forbidden would mean credentials provided but not allowed)
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_get_me_invalid_token(client):
    """Test getting current user with invalid token."""
    response = await client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer invalid_token"},
    )
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_get_me_human_is_not_agent(client, auth_headers):
    """A regular human user's /auth/me response reports is_agent=False
    and no parent_user_name (CHT-1304)."""
    response = await client.get("/api/auth/me", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["is_agent"] is False
    assert data.get("parent_user_name") is None


@pytest.mark.asyncio
async def test_get_me_agent_reports_is_agent_and_parent_name(db, client, test_user, test_team):
    """An agent's /auth/me response reports is_agent=True and the parent
    human user's name, derived from parent_user_id (CHT-1304)."""
    agent_service = AgentService()
    agent, api_key, _ = await agent_service.create(
        AgentCreate(name="Test Agent"), test_user, test_team.id, project_id=None
    )

    response = await client.get(
        "/api/auth/me", headers={"Authorization": f"Bearer {api_key}"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["is_agent"] is True
    assert data["name"] == agent.name
    assert data["parent_user_name"] == test_user.name


@pytest.mark.asyncio
async def test_get_me_reports_an_agents_scope(db, client, test_user, test_team, test_project, auth_headers):
    """/auth/me says where an agent is scoped (CHT-1690). A project agent
    is issued in its project's team (as create_project_agent does) and
    also names its project, which /teams cannot tell it; the stdio MCP
    server falls back to that project. A human has neither."""
    agent_service = AgentService()
    _, team_key, _ = await agent_service.create(AgentCreate(name="Team Agent"), test_user, test_team.id)
    _, project_key, _ = await agent_service.create(
        AgentCreate(name="Project Agent"), test_user, test_project.team_id, project_id=test_project.id)

    team_me = (await client.get("/api/auth/me", headers={"Authorization": f"Bearer {team_key}"})).json()
    assert (team_me["agent_team_id"], team_me["agent_project_id"]) == (test_team.id, None)
    project_me = (await client.get("/api/auth/me", headers={"Authorization": f"Bearer {project_key}"})).json()
    assert (project_me["agent_team_id"], project_me["agent_project_id"]) == (test_project.team_id, test_project.id)
    human_me = (await client.get("/api/auth/me", headers=auth_headers)).json()
    assert (human_me["agent_team_id"], human_me["agent_project_id"]) == (None, None)


@pytest.mark.asyncio
@pytest.mark.parametrize("address", [
    "agent-0b4e7c1a-2f8d-4c55-9b0e-1a2b3c4d5e6f@agent.local",
    "session-0123456789abcdef0123456789abcdef@agent.local",
    "  AGENT-0B4E7C1A-2F8D-4C55-9B0E-1A2B3C4D5E6F@Agent.Local ",
])
async def test_login_with_an_agents_address_says_agents_use_a_key(client, address):
    """CHT-2195: the email validator called such an address invalid, which
    told a person who copied it from an agent's profile nothing."""
    response = await client.post("/api/auth/login", json={"email": address, "password": "whatever123"})
    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"
    detail = response.json()["detail"]
    assert detail["error_code"] == "agent_uses_api_key"
    assert "Agents never sign in with a password" in detail["message"]
    assert "chaotic auth set-key" in detail["message"]


@pytest.mark.asyncio
async def test_login_with_a_real_agents_address_gets_the_same_answer(client, db, test_team, test_user):
    """Decided on the address alone: a real agent's address answers exactly
    like a made-up one, so the answer says nothing about which exist."""
    agent, _key, _ = await AgentService().create(AgentCreate(name="Helper Bot"), test_user, test_team.id)
    real = await client.post("/api/auth/login", json={"email": agent.email, "password": "whatever123"})
    made_up = await client.post(
        "/api/auth/login", json={"email": "agent-00000000-0000-0000-0000-000000000000@agent.local", "password": "x"},
    )
    assert real.status_code == made_up.status_code == 401
    assert real.json() == made_up.json()


@pytest.mark.asyncio
@pytest.mark.parametrize("address", [
    "not-an-address", "bob@localhost", "bob@agent.local.example@x",
    # In the agents' domain but not a shape the server mints (loop review).
    "bob@agent.local", "@agent.local", "a@b@agent.local", "agent-nope@agent.local",
    "agent-0b4e7c1a-2f8d-4c55-9b0e-1a2b3c4d5e6f@sub.agent.local",
])
async def test_login_still_validates_other_addresses(client, address):
    response = await client.post("/api/auth/login", json={"email": address, "password": "whatever123"})
    assert response.status_code == 422


@pytest.mark.asyncio
@pytest.mark.parametrize("address", [
    # PR #727 review: padding other than plain spaces (M1), and non-ASCII
    # letters that IGNORECASE would fold to `s`/`i` (M2), keep the old 422.
    "agent-0b4e7c1a-2f8d-4c55-9b0e-1a2b3c4d5e6f@agent.local\n",
    "\u00a0agent-0b4e7c1a-2f8d-4c55-9b0e-1a2b3c4d5e6f@agent.local",
    "\x1cagent-0b4e7c1a-2f8d-4c55-9b0e-1a2b3c4d5e6f@agent.local",
    "\u017fession-0123456789abcdef0123456789abcdef@agent.local",
    "sess\u0131on-0123456789abcdef0123456789abcdef@agent.local",
    # Past the length limit the validator answers (re-review, N1).
    " " * 3000 + "agent-0b4e7c1a-2f8d-4c55-9b0e-1a2b3c4d5e6f@agent.local",
])
async def test_only_the_minted_shapes_get_the_agent_answer(client, address):
    response = await client.post("/api/auth/login", json={"email": address, "password": "whatever123"})
    assert response.status_code == 422, response.text


@pytest.mark.asyncio
async def test_a_session_identitys_minted_address_gets_the_agent_answer(client):
    """PR #727 review, M6: an address the registration service actually
    mints, not only a hand-typed one."""
    from app.services.registration_service import session_email

    response = await client.post("/api/auth/login", json={"email": session_email(), "password": "x"})
    assert response.status_code == 401
    assert response.json()["detail"]["error_code"] == "agent_uses_api_key"


@pytest.mark.parametrize("address", [
    "bob@example.com", "Bob@EXAMPLE.com", "  bob@example.com  ", "Bob <bob@example.com>",
    "bøb@exämple.com", "bob@xn--exmple-cua.com", "bob@localhost", "not-an-address", "",
    "bob@agent.local", "x" * 300 + "@example.com",
])
def test_ordinary_addresses_validate_exactly_as_emailstr(address):
    """PR #727 review, M6: UserLogin's address is EmailStr's for anything
    not shaped like an agent's, accepted or refused alike."""
    from pydantic import BaseModel, EmailStr, ValidationError

    from app.schemas.user import UserLogin

    class Old(BaseModel):
        email: EmailStr

    def outcome(model, **kw):
        try:
            return ("ok", model(**kw).email)
        except ValidationError as error:
            return ("error", [e["type"] for e in error.errors()])

    assert outcome(UserLogin, email=address, password="x") == outcome(Old, email=address)


@pytest.mark.asyncio
async def test_login_normalises_an_address_as_before(client, test_user):
    response = await client.post("/api/auth/login", json={"email": "test@EXAMPLE.com", "password": "testpassword123"})
    assert response.status_code == 200
