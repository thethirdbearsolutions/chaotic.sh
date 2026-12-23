"""CHT-2349: how often a password sign-in may fail."""
import asyncio
from uuid import uuid4

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

from app.config import get_settings
from app.main import app
from app.oxyde_models.user import OxydeUser
from app.services import sign_in_limits
from app.services.user_service import UserService

IP_CAP, ACCOUNT_CAP = 3, 5
WRONG = "not-the-password"


@pytest.fixture(autouse=True)
def caps(monkeypatch):
    monkeypatch.setenv("SIGN_IN_FAILURES_MAX_PER_IP_PER_HOUR", str(IP_CAP))
    monkeypatch.setenv("SIGN_IN_FAILURES_MAX_PER_ACCOUNT_PER_HOUR", str(ACCOUNT_CAP))
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest_asyncio.fixture
async def sign_in(client, test_user):
    """Sign in from a source address: `await sign_in(password, ip)`."""
    async def go(password=WRONG, ip="192.0.2.1", email=test_user.email, browser=None):
        async with AsyncClient(transport=ASGITransport(app=app, client=(ip, 1)), base_url="http://test",
                               cookies=browser) as c:
            return await c.post("/api/auth/login", json={"email": email, "password": password})
    return go


RIGHT = "testpassword123"


async def test_the_right_password_is_the_fixture_s(sign_in):
    assert (await sign_in(RIGHT)).status_code == 200


async def test_one_source_is_refused_past_its_cap_whichever_accounts_it_tries(sign_in):
    for n in range(IP_CAP):
        assert (await sign_in(email=f"someone{n}@example.com")).status_code == 401
    refused = await sign_in(RIGHT)
    assert refused.status_code == 429
    assert refused.json()["detail"]["error_code"] == "sign_in_rate_limited"
    assert 0 < int(refused.headers["Retry-After"]) <= 3600
    assert (await sign_in(RIGHT, ip="192.0.2.2")).status_code == 200


async def test_an_ipv6_source_is_its_64(sign_in):
    for n in range(IP_CAP):
        await sign_in(ip=f"2001:db8:1:2::{n + 1}")
    assert (await sign_in(RIGHT, ip="2001:db8:1:2:ffff::9")).status_code == 429
    assert (await sign_in(RIGHT, ip="2001:db8:1:3::1")).status_code == 200


async def test_one_account_is_refused_past_its_cap_whatever_the_sources(sign_in, test_user):
    for n in range(ACCOUNT_CAP):
        assert (await sign_in(ip=f"198.51.100.{n}")).status_code == 401
    assert (await sign_in(RIGHT, ip="198.51.100.99")).status_code == 429
    assert (await sign_in(RIGHT, ip="198.51.100.99", email=test_user.email.upper())).status_code == 429


async def test_a_missing_account_gets_the_same_answers(sign_in):
    async def answers(email, block):
        found = []
        for n in range(ACCOUNT_CAP + 1):
            r = await sign_in(ip=f"{block}.{n}", email=email)
            found.append((r.status_code, r.json(), sorted(r.headers)))
        return found
    assert await answers("nobody@example.com", "198.51.100") == await answers("test@example.com", "203.0.113")


async def test_a_browser_that_signed_in_is_not_held_up_by_strangers(sign_in):
    browser = (await sign_in(RIGHT)).cookies
    for n in range(ACCOUNT_CAP):
        await sign_in(ip=f"198.51.100.{n}")
    for _ in range(IP_CAP):
        await sign_in(ip="192.0.2.1", email="other@example.com")
    assert (await sign_in(RIGHT)).status_code == 429
    assert (await sign_in(RIGHT, browser=browser)).status_code == 200
    assert (await sign_in(RIGHT, browser=browser, ip="127.0.0.1")).status_code == 200
    # Guesses made with it are held to a cap of its own.
    for _ in range(IP_CAP):
        assert (await sign_in(browser=browser)).status_code == 401
    assert (await sign_in(RIGHT, browser=browser)).status_code == 429


async def test_the_cookie(sign_in, monkeypatch):
    answer = await sign_in(RIGHT)
    said = answer.headers["set-cookie"]
    assert "HttpOnly" in said and "SameSite=strict" in said and "Path=/api/auth/login" in said
    assert "test" not in said  # not whose it is
    assert "set-cookie" not in (await sign_in()).headers
    name, value = next(iter(answer.cookies.items()))
    account = "test@example.com"
    assert await sign_in_limits._device({name: value}, account)
    device, expires, signature = value.split(".")
    other = sign_in_limits._cookie_name("other@example.com")
    for cookies, whose in [
        ({}, account), ({name: "x"}, account), ({name: "a.b.c"}, account), ({name: "é.1.é"}, account),
        ({name: f"{device}.{int(expires) + 1}.{signature}"}, account),
        ({other: value}, "other@example.com"),  # good for its own account only
    ]:
        assert await sign_in_limits._device(cookies, whose) is None
    monkeypatch.setattr(sign_in_limits.time, "time", lambda: int(expires))
    assert await sign_in_limits._device({name: value}, account) is None


async def test_a_cookie_is_void_for_another_password_or_account(sign_in, test_user):
    """Else cookies collected while someone could sign in would each bring
    30 guesses an hour at whoever has the address later."""
    cookies = dict((await sign_in(RIGHT)).cookies)
    row = await OxydeUser.objects.get(id=test_user.id)
    assert await sign_in_limits._device(cookies, row.email)
    await OxydeUser.objects.filter(id=row.id).update(hashed_password="$2b$04$changed")
    assert await sign_in_limits._device(cookies, row.email) is None
    # The same address and password hash, another account.
    await OxydeUser.objects.filter(id=row.id).update(email="moved@example.com", email_folded="moved@example.com")
    await OxydeUser.objects.create(id=str(uuid4()), email=row.email, name="Next", hashed_password=row.hashed_password)
    assert await sign_in_limits._device(cookies, row.email) is None


async def test_changing_the_password_gives_this_browser_a_new_cookie(client, sign_in, test_user, auth_headers):
    changed = await client.post(
        "/api/auth/password", json={"current_password": RIGHT, "new_password": "another-good-one"}, headers=auth_headers)
    assert changed.status_code == 200, changed.text
    assert await sign_in_limits._device(_set(changed), test_user.email)


def _set(answer):
    name, _, value = answer.headers["set-cookie"].split(";")[0].partition("=")
    return {name: value}


async def test_success_is_never_counted(sign_in):
    for _ in range(ACCOUNT_CAP + 1):
        assert (await sign_in(RIGHT)).status_code == 200


async def test_many_at_once_do_not_slip_past(sign_in):
    answers = await asyncio.gather(*(sign_in() for _ in range(IP_CAP * 4)))
    assert sorted(r.status_code for r in answers) == [401] * IP_CAP + [429] * IP_CAP * 3


async def test_a_loopback_source_has_no_cap_of_its_own(sign_in):
    """Every client is 127.0.0.1 behind a proxy that hides them."""
    assert (await sign_in(RIGHT, ip="127.0.0.1")).status_code == 200
    for n in range(IP_CAP + 1):
        assert (await sign_in(ip="127.0.0.1", email=f"someone{n}@example.com")).status_code == 401
    for _ in range(ACCOUNT_CAP):
        assert (await sign_in(ip="127.0.0.1")).status_code == 401
    assert (await sign_in(RIGHT, ip="127.0.0.1")).status_code == 429


async def test_a_sign_in_that_broke_is_not_counted(sign_in, monkeypatch):
    async def broken(self, email, password):
        raise asyncio.CancelledError
    with monkeypatch.context() as m:
        m.setattr(UserService, "authenticate", broken)
        for _ in range(IP_CAP + 1):
            with pytest.raises(asyncio.CancelledError):
                await sign_in()
    assert not sign_in_limits.failures_by_ip.is_full("192.0.2.1", 1)
    assert (await sign_in(RIGHT)).status_code == 200


async def test_the_log_names_no_account(sign_in, caplog, test_user):
    for _ in range(IP_CAP + 1):
        await sign_in()
    said = [r.getMessage() for r in caplog.records if "sign-in refused" in r.getMessage()]
    assert len(said) == 1 and test_user.email not in said[0]
