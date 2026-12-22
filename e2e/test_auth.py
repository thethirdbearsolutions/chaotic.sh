"""E2E contract tests: Auth endpoints."""
import pytest
from cli.client import APIError


class TestSignup:
    def test_signup_creates_user(self, unauthenticated_client):
        result = unauthenticated_client.signup("New User", "new@example.com", "password123")
        assert "id" in result
        assert result["email"] == "new@example.com"

    def test_signup_duplicate_email(self, unauthenticated_client, test_user):
        with pytest.raises(APIError):
            unauthenticated_client.signup("Dup", "e2e@example.com", "password123")

    def test_a_code_for_a_free_address_is_ignored(self, unauthenticated_client):
        """CHT-1793: the server takes verification_code; a free address
        gets an ordinary, unverified account."""
        result = unauthenticated_client.signup("Ada", "ada@example.com", "password123", "123456")
        assert result["email"] == "ada@example.com"
        assert result["email_verified_at"] is None

    def test_without_smtp_a_code_takes_nothing(self, unauthenticated_client, test_user):
        """CHT-1793: no SMTP, so no mailbox can be proved: the holder stays."""
        with pytest.raises(APIError) as caught:
            unauthenticated_client.signup("Dup", "e2e@example.com", "password123", "123456")
        assert caught.value.status_code == 400
        assert caught.value.detail == "Email already registered"


class TestLogin:
    def test_login_valid_credentials(self, unauthenticated_client, test_user):
        result = unauthenticated_client.login("e2e@example.com", "testpassword123")
        assert "access_token" in result
        assert result["token_type"] == "bearer"

    def test_login_wrong_password(self, unauthenticated_client, test_user):
        with pytest.raises(APIError):
            unauthenticated_client.login("e2e@example.com", "wrongpassword")

    def test_login_nonexistent_user(self, unauthenticated_client):
        with pytest.raises(APIError):
            unauthenticated_client.login("nobody@example.com", "password")

    def test_login_with_an_agents_address_says_agents_use_a_key(self, unauthenticated_client):
        """CHT-2195: the CLI shows why, not "not a valid email address"."""
        with pytest.raises(APIError) as caught:
            unauthenticated_client.login("agent-0b4e7c1a-2f8d-4c55-9b0e-1a2b3c4d5e6f@agent.local", "password")
        assert caught.value.status_code == 401
        assert "Agents never sign in with a password" in str(caught.value)


class TestGetMe:
    def test_get_me_authenticated(self, api_client, test_user):
        result = api_client.get_me()
        assert result["email"] == "e2e@example.com"
        assert result["name"] == "E2E Test User"
        assert "id" in result

    def test_get_me_unauthenticated(self, unauthenticated_client):
        with pytest.raises(APIError):
            unauthenticated_client.get_me()
