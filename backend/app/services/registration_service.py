"""Agent self-registration (CHT-1498, thin slice S2 of CHT-1428).

A *registrar* is an agent with ``can_register`` (kind service), made once
by a human for a harness or a machine, or a human calling for themself.
It gets or creates the *session identity* it knows by ``external_ref``
(``claude-code:session:<id>``) and mints that identity a fresh,
expiring key. A session identity is an ordinary agent, so scope checks,
gates, leases, the inbox and deactivation all apply to it unchanged.

Who answers for what (ADR-0008): the new key's holder is the holder of
the key the registrar called with (for a human, the human). That human
also becomes the identity's owner (``parent_user_id``). So a session
identity dies with its human exactly as any agent key does (CHT-1508,
CHT-1510): leaving the team revokes the keys they hold and sign-in
refuses an agent key whose holder is no longer a member.

The rules, each enforced here and tested in tests/test_agent_register.py:

1. Caller: a human team member, or an active registrar whose key's
   holder is an active member of its team. A registered identity can
   never register (one level).
2. Scope: at most the registrar's. ``project_id`` may narrow a
   team-scoped registrar; a ``team_id`` wider than it is a 403 naming
   the limit. A ``project_id`` the caller cannot see is the missing
   project's 404, whoever calls (CHT-1785, CHT-1819): a project
   elsewhere used to answer 403 naming its team, an existence oracle.
3. Idempotent on (team, external_ref): the same registrar gets the same
   identity back (renamed if asked); another registrar, or an agent not
   registered by this caller, gets 409; a deactivated identity gets 409.
4. Every call mints a new key named ``session <ref>`` expiring after
   ``agent_session_key_ttl_seconds`` and revokes the identity's others.
5. Caps (429): active identities per registrar, registrations per
   rolling hour per registrar (rotations count).
6. One session at a time for a lasting owner (CHT-2358): see
   ``_check_awake``.
7. With ``if_similar: refuse``, a ref that is likely a slip for one of the
   caller's lasting owners makes nobody (CHT-2765): see ``likely_meant``.
8. A name equal to a human team member's name, or to one of their
   @handles (CHT-1731), is refused.

That registrars are register-only is a request-path check in
``app.api.deps`` and the MCP backend; that deactivating a registrar
retires its identities is in ``AgentService.deactivate``.
"""
from __future__ import annotations

import logging
import re
import secrets
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone

import unicodedata

from oxyde import IntegrityError, execute_raw
from oxyde.db.transaction import get_active_transaction

from app.config import get_settings
from app.db.write_queue import is_busy
from app.enums import AgentKind
from app.oxyde_models.api_key import OxydeAPIKey
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.team import OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.schemas.agent import AgentRegister
from app.schemas.api_key import APIKeyCreate
from app.services.api_key_service import APIKeyService
from app.services.credential_events import revoking
from app.services.mention_handles import SESSION_NAME_SEP, stamp_first_word_change
from app.services.revocation_service import RevocationService
from app.utils.datetimes import ensure_utc

logger = logging.getLogger(__name__)


class RegistrationRefused(Exception):
    """A registration the rules refuse. Carries the HTTP status, a stable
    `error_code` and a sentence; the route turns it into the structured
    detail every governance refusal uses (ADR-0006)."""

    def __init__(self, status_code: int, error_code: str, message: str, **extra):
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code
        self.message = message
        self.extra = extra
        self.headers: dict[str, str] | None = None

    def detail(self) -> dict:
        return {"error_code": self.error_code, "message": self.message, **self.extra}


@dataclass
class Registration:
    agent: OxydeUser
    created: bool
    full_key: str
    api_key: OxydeAPIKey
    revoked_keys: int = 0
    asleep_since: datetime | None = None
    extra: dict = field(default_factory=dict)


# Default_Ignorable_Code_Point (Unicode DerivedCoreProperties), which
# `unicodedata` does not expose: code points that render as nothing.
_DEFAULT_IGNORABLE = (
    (0x00AD, 0x00AD), (0x034F, 0x034F), (0x061C, 0x061C), (0x115F, 0x1160), (0x17B4, 0x17B5),
    (0x180B, 0x180F), (0x200B, 0x200F), (0x202A, 0x202E), (0x2060, 0x206F), (0x3164, 0x3164),
    (0xFE00, 0xFE0F), (0xFEFF, 0xFEFF), (0xFFA0, 0xFFA0), (0xFFF0, 0xFFF8), (0x1BCA0, 0x1BCA3),
    (0x1D173, 0x1D17A), (0xE0000, 0xE0FFF),
)
# Blank-looking characters that are not whitespace and not ignorable:
# the Braille blank, and the Hangul fillers again (in case NFKC is
# skipped by a caller) (CHT-1989 review).
_BLANK_LOOKING = frozenset("\u2800\u3164\uffa0\u115f\u1160")


def _is_ignorable(c: str) -> bool:
    cp = ord(c)
    return any(lo <= cp <= hi for lo, hi in _DEFAULT_IGNORABLE)


def normalize_name(name: str) -> str:
    """The form two names are compared in (rule 8): NFKC (so full-width
    and compatibility letters fold to plain ones), every format character
    (Unicode category Cf: zero-width spaces and joiners, bidi marks) and
    every other default-ignorable code point (variation selectors, Hangul
    fillers) dropped, blank-looking characters such as the Braille blank
    taken as spaces, all whitespace dropped (so "TestUser", "Test User"
    and "Test\u2800User", which look alike, compare equal), case folded
    (CHT-1989 review). Homoglyphs across scripts are out of scope
    (CHT-2286)."""
    folded = unicodedata.normalize("NFKC", name)
    folded = "".join(
        " " if c in _BLANK_LOOKING else c
        for c in folded
        if c in _BLANK_LOOKING or not (unicodedata.category(c) == "Cf" or _is_ignorable(c))
    )
    return "".join(folded.split()).casefold()


async def member_named(team_id: str, name: str) -> bool:
    """Is `name` a human member's name in `team_id`: equal when normalized,
    or does an @handle an agent of that name would claim equal one of
    theirs (CHT-1731), e.g. "Ethan" or "Ethan · smith" beside a person
    "Ethan Smith"? That includes a session's tail handle: "Ethan Bot ·
    smith" would claim ``ethan-smith`` (CHT-1741). An agent may take
    none of them."""
    from app.services.mention_handles import agent_name_handles, handle_words

    member_ids = [m.user_id for m in await OxydeTeamMember.objects.filter(team_id=team_id).all()]
    if not member_ids:  # pragma: no cover - an agent's team always has its creator or an admin
        return False
    people = await OxydeUser.objects.filter(id__in=member_ids, is_agent=False).all()
    wanted = normalize_name(name)
    claims = agent_name_handles(name)
    return any(
        normalize_name(p.name) == wanted or not claims.isdisjoint(handle_words(p))
        for p in people
    )


def name_matches_member_detail(name: str) -> dict:
    return {
        "error_code": "name_matches_member",
        "message": (
            f"{name!r} is the name or @handle of a person in this team; an agent may not share it."
        ),
    }


def name_matches_agent_detail(message: str) -> dict:
    """The 409 body for a name that is an active agent's name or @handle
    (an agent's own rename, CHT-1918; a person's, CHT-1989)."""
    return {"error_code": "name_matches_agent", "message": message}


class RegistrationService:
    async def register(
        self, caller: OxydeUser, calling_key: OxydeAPIKey | None, req: AgentRegister,
    ) -> Registration:
        """Get or create the identity, mint its key. Raises
        RegistrationRefused for anything the rules refuse.

        Opens its own transaction, which has the database to itself
        (app.db.write_queue), so concurrent registrations (a session's
        CLI, its stdio MCP server and its subagents all register the same
        ref at start) follow one another, and each sees the previous
        one's commit: the second finds the identity and takes the get
        path, and the caps count what was just committed."""
        if get_active_transaction() is not None:
            # The retry below needs a transaction of its own.
            raise RuntimeError("RegistrationService.register must open its own transaction")
        try:
            return await self._register(caller, calling_key, req)
        except RegistrationRefused:
            raise
        except IntegrityError:
            # Backstop for a writer that bypassed the lock: the row exists
            # now, so the second attempt takes the get path.
            return await self._register(caller, calling_key, req)
        except Exception as exc:
            if not is_busy(exc):
                raise
            refused = RegistrationRefused(
                503, "registration_busy", "The server is busy with other writes; retry shortly.",
                retry_after_seconds=1,
            )
            refused.headers = {"Retry-After": "1"}
            raise refused from exc

    async def _register(
        self, caller: OxydeUser, calling_key: OxydeAPIKey | None, req: AgentRegister,
    ) -> Registration:
        settings = get_settings()
        async with revoking():
            team_id, project_id, holder_id = await self._authorize(caller, calling_key, req)

            existing = await self._find(team_id, req.external_ref)
            asleep_since = None
            if existing is not None:
                self._check_adoptable(existing, caller, req, project_id)
                asleep_since = await self._check_awake(existing, req)
            elif req.wake == "renew":
                # Nobody is awake as it, so there is nothing to renew.
                raise RegistrationRefused(
                    409, "identity_not_awake",
                    f"Nothing here is registered as {req.external_ref!r}, so its key cannot be renewed. Wake as it first.",
                )
            else:
                if req.if_similar == "refuse":
                    await self._check_similar(team_id, caller, req)
                await self._check_identity_cap(caller, settings.registrar_max_active_identities)
            await self._check_rate(caller, settings.registrar_max_registrations_per_hour)

            if req.name:
                name, random_tail = req.name, False
            elif existing:
                # A default name names a new identity only, so the random
                # tail is drawn once and a re-registration keeps it.
                name, random_tail = existing.name, False
            else:
                name, random_tail = self._new_name(caller, req)
            if existing is None or (req.name and req.name != existing.name):
                for _ in range(_NAME_DRAWS - 1):
                    # A random tail can, very rarely, make a handle a
                    # person has (rule 8): draw again instead of refusing.
                    if not random_tail or not await member_named(team_id, name):
                        break
                    name, _ = self._new_name(caller, req)
                await self._check_name(team_id, name)

            if existing is None:
                agent = await OxydeUser.objects.create(
                    # Nothing of the ref in the address (CHT-1864): an
                    # address is shown to readers the ref is hidden from.
                    # The ref is looked up by external_ref, never by this.
                    email=session_email(),
                    hashed_password="",
                    name=name,
                    is_agent=True,
                    kind=AgentKind.SESSION,
                    parent_user_id=holder_id,
                    agent_team_id=team_id,
                    agent_project_id=project_id,
                    external_ref=req.external_ref,
                    registered_by_id=caller.id,
                    can_register=False,
                )
                created, revoked = True, 0
            else:
                agent = existing
                if name != agent.name:
                    fields = {"name", "updated_at"}
                    # When @handles a first word gives come from (CHT-1740).
                    if stamp_first_word_change(agent, name):
                        fields.add("first_word_changed_at")
                    agent.name = name
                    agent.updated_at = datetime.now(timezone.utc)
                    await agent.save(update_fields=fields)
                old_keys = await OxydeAPIKey.objects.filter(
                    principal_user_id=agent.id, is_active=True,
                ).all()
                revoked = await OxydeAPIKey.objects.filter(
                    id__in=[key.id for key in old_keys], is_active=True,
                ).update(is_active=False) if old_keys else 0
                # What the rotated-out keys opened or minted ends with them
                # (CHT-1523).
                await RevocationService().revoke_for_keys([key.id for key in old_keys], actor_id=caller.id)
                created = False

            expires_at = datetime.now(timezone.utc) + timedelta(seconds=settings.agent_session_key_ttl_seconds)
            api_key, full_key = await APIKeyService().create(
                agent.id,
                APIKeyCreate(name=f"session {req.external_ref}", expires_at=expires_at),
                holder_user_id=holder_id,
                session=req.session,
                session_label=req.session_label if req.session else None,
            )

        agent = await OxydeUser.objects.join("parent_user").filter(id=agent.id).first()
        # No activity table covers agents (CHT-1509); this line and
        # registered_by_id are the audit trail for the slice.
        logger.info(
            "identity %s (%s, ref %s) %s by %s (%s); key %s held by %s, %d prior key(s) revoked",
            agent.id, agent.name, req.external_ref, "registered" if created else "re-registered",
            caller.id, caller.name, api_key.key_prefix, holder_id, revoked,
        )
        return Registration(agent=agent, created=created, full_key=full_key, api_key=api_key, revoked_keys=revoked,
                            asleep_since=asleep_since)

    async def _find(self, team_id: str, external_ref: str) -> OxydeUser | None:
        return await OxydeUser.objects.filter(agent_team_id=team_id, external_ref=external_ref).first()

    # -- rule 1 and 2: who may register, and into what scope -----------------

    async def _authorize(
        self, caller: OxydeUser, calling_key: OxydeAPIKey | None, req: AgentRegister,
    ) -> tuple[str, str | None, str]:
        """(team_id, project_id, holder_id) for the new identity's scope
        and key, or RegistrationRefused."""
        if caller.registered_by_id is not None or caller.kind == AgentKind.SESSION:
            raise RegistrationRefused(
                403, "registered_identity_cannot_register",
                "A registered identity cannot register identities: registration is one level deep.",
            )

        project = None
        if req.project_id is not None:
            # A project the caller cannot see answers like a missing one,
            # before any other check can tell the two apart. For an agent
            # registrar that also confines it: a project-scoped one sees
            # only its project, a team-scoped one only its team's.
            from app.auth.reach import check_user_project_access

            project = await OxydeProject.objects.get_or_none(id=req.project_id)
            if project is None or not await check_user_project_access(caller, project):
                raise RegistrationRefused(404, "project_not_found", "Project not found.")

        if caller.is_agent:
            if not caller.can_register:
                raise RegistrationRefused(
                    403, "not_a_registrar",
                    "This agent cannot register identities. Its creator or a team admin can make it a "
                    "registrar (PATCH /api/agents/{id} with can_register=true).",
                )
            if calling_key is None or not calling_key.holder_user_id:
                raise RegistrationRefused(
                    403, "registrar_key_required", "A registrar registers with one of its own API keys.",
                )
            if not await APIKeyService().is_live(calling_key.id):
                # Revoked since sign-in checked it, by a demotion that
                # swept what its holder has (CHT-2352).
                raise RegistrationRefused(
                    403, "registrar_key_required", "The key this registrar called with has been revoked.",
                )
            holder_id = calling_key.holder_user_id
            team_id = caller.agent_team_id
            if req.team_id is not None and req.team_id != team_id:
                raise RegistrationRefused(
                    403, "scope_exceeds_registrar",
                    f"This registrar is limited to team {team_id}; it cannot register into team {req.team_id}.",
                )
            # A project it can see is its own (project-scoped) or in its
            # team (team-scoped): checked above.
            if caller.agent_project_id:
                project_id = caller.agent_project_id
            else:
                project_id = project.id if project is not None else None
        else:
            holder_id = caller.id
            if project is not None:
                if req.team_id is not None and req.team_id != project.team_id:
                    raise RegistrationRefused(
                        422, "tool_input", f"Project {project.id} is not in team {req.team_id}.",
                    )
                team_id = project.team_id
            elif req.team_id is not None:
                team_id = req.team_id
            else:
                raise RegistrationRefused(
                    422, "tool_input", "A person registering an identity must name a team_id or a project_id.",
                )
            project_id = project.id if project is not None else None

        # The human who will answer for the identity's key must be an
        # active member of its team now, in this transaction: for an
        # agent registrar sign-in already checked, but a removal can
        # commit in between (CHT-1508), and a person must belong to the
        # team they register into.
        holder = await OxydeUser.objects.get_or_none(id=holder_id)
        member = await OxydeTeamMember.objects.filter(team_id=team_id, user_id=holder_id).first()
        if holder is None or not holder.is_active or holder.is_agent or member is None:
            if caller.is_agent:
                raise RegistrationRefused(
                    403, "registrar_holder_not_member",
                    "The person who holds this registrar's key is no longer an active member of its team.",
                )
            raise RegistrationRefused(403, "not_a_member", f"Not a member of team {team_id}.")
        return team_id, project_id, holder_id

    # -- rule 3: idempotency --------------------------------------------------

    def _check_adoptable(self, existing: OxydeUser, caller: OxydeUser, req: AgentRegister, project_id) -> None:
        if not existing.is_agent or existing.registered_by_id != caller.id:
            # Another registrar's identity, or an agent made by hand: never
            # re-adopted, whatever the caller can otherwise do.
            raise RegistrationRefused(
                409, "external_ref_taken",
                f"external_ref {req.external_ref!r} already names an identity this caller did not register.",
            )
        if not existing.is_active:
            raise RegistrationRefused(
                409, "identity_deactivated",
                f"The identity registered as {req.external_ref!r} is deactivated. Its creator or a team admin "
                f"can reactivate it (POST /api/agents/{existing.id}/reactivate); registration will not.",
                agent_id=existing.id,
            )
        if req.project_id is not None and project_id != existing.agent_project_id:
            raise RegistrationRefused(
                409, "identity_scope_mismatch",
                f"The identity registered as {req.external_ref!r} is scoped to "
                f"{'project ' + existing.agent_project_id if existing.agent_project_id else 'the whole team'}; "
                "an identity's scope does not change on re-registration.",
                agent_id=existing.id,
            )

    # -- rule 6: one session at a time ----------------------------------------

    async def _check_awake(self, existing: OxydeUser, req: AgentRegister) -> datetime | None:
        """Refuse a registration that would take a lasting owner from the
        session that is awake as it (CHT-2358). Returns when it was last
        heard from, the asking session left out while it is itself awake.

        An owner is *awake* while a live key of it, whoever holds it, has
        been heard from within the default claim lease (``is_asleep`` is
        the same rule): after that long in silence its default claims
        lapse too. Runs under the writer lock, so of two sessions waking
        together one is refused.

        A `renew` is what a session's client sends by itself, on a 401 or
        an expired key. It is refused as soon as anyone else has woken
        since, awake or not, so two sessions never swap back and forth.

        Identities no session has woken as, registered with no `session`,
        behave as they always did: the newest registration wins."""
        keys = await OxydeAPIKey.objects.filter(
            principal_user_id=existing.id,
        ).order_by("-created_at").all()
        now = datetime.now(timezone.utc)
        awake_after = now - timedelta(minutes=get_settings().default_lease_minutes)

        def heard(key: OxydeAPIKey) -> datetime:
            return ensure_utc(key.last_used_at or key.created_at)

        live = [k for k in keys if k.is_active and (k.expires_at is None or ensure_utc(k.expires_at) > now)]
        mine = [k for k in live if req.session and k.session == req.session]
        asleep_since = None
        if req.session:
            still_up = any(heard(k) > awake_after for k in mine)
            asleep_since = max(
                (heard(k) for k in keys if not (still_up and k.session == req.session)), default=None)
        if req.wake == "take_over" or mine:
            return asleep_since

        if req.wake == "renew" and any(k.session for k in keys) and keys[0].session != req.session:
            raise self._held(existing, "identity_replaced", keys[0], keys, heard)
        holder = max((k for k in live if k.session != req.session), key=heard, default=None)
        if holder is not None and heard(holder) > awake_after:
            raise self._held(existing, "identity_awake", holder, keys, heard)
        return asleep_since

    @staticmethod
    def _held(existing, code, key: OxydeAPIKey, keys, heard) -> RegistrationRefused:
        """The 409 naming the session that has `existing`, since when (its
        first key of this waking: renewals mint more), and when it was
        last heard from."""
        since = key.created_at
        for k in keys[keys.index(key):]:
            if k.session != key.session:
                break
            since = k.created_at
        since, last = ensure_utc(since), heard(key)
        who = (
            f"another session ({key.session_label})" if key.session_label
            else "another session" if key.session
            else "a key that names no session (registered by hand, or before this server was upgraded)"
        )
        now = datetime.now(timezone.utc)
        stamp = "%Y-%m-%d %H:%M UTC"
        what = "is already awake" if code == "identity_awake" else "has been woken by someone else"
        return RegistrationRefused(
            409, code,
            f"{existing.name} {what}: {who}, since {since.strftime(stamp)}, last heard from "
            f"{int((now - last).total_seconds() // 60)} min ago.",
            agent_id=existing.id, held_by=key.session_label,
            awake_since=since.isoformat(), last_heard_at=last.isoformat(),
        )

    # -- rule 7: a slip makes nobody -------------------------------------------

    async def _check_similar(self, team_id: str, caller: OxydeUser, req: AgentRegister) -> None:
        """Refuse to make `ref` when a lasting owner is likely meant
        (CHT-2765), naming it. Only one the caller could wake: its own, in
        this scope. A ref is not shown to everyone (``sees_external_ref``),
        and one session's own, which holds its id, is never named."""
        from app.services.agent_service import AgentService, is_asleep

        agents = await OxydeUser.objects.filter(
            agent_team_id=team_id, registered_by_id=caller.id, is_active=True,
        ).order_by("created_at").all()
        ref = req.external_ref
        alike = [
            a for a in agents
            if a.external_ref and not a.external_ref.startswith(CLI_REF_PREFIX)
            and req.project_id in (None, a.agent_project_id) and likely_meant(ref, a.external_ref, a.name)
        ]
        # First what differs only in case and separators, then by age.
        alike.sort(key=lambda a: _plain(ref) != _plain(a.external_ref))
        uses = await AgentService.session_use(alike)
        owners = [
            {"external_ref": a.external_ref, "name": a.name, "asleep": is_asleep(uses.get(a.id))}
            for a in alike if (use := uses.get(a.id)) and use.owner
        ]
        if owners:
            listed = ", ".join(
                f"{o['external_ref']} ({o['name']}, {'asleep' if o['asleep'] else 'awake'})" for o in owners[:5])
            if len(owners) > 5:
                listed += f", and {len(owners) - 5} more"
            raise RegistrationRefused(
                409, "similar_owner", f"There is no owner {ref} yet, but there is {listed}.", similar=owners[:5])

    # -- rule 5: caps ---------------------------------------------------------

    async def _check_identity_cap(self, caller: OxydeUser, limit: int) -> None:
        active = await OxydeUser.objects.filter(registered_by_id=caller.id, is_active=True).count()
        if active >= limit:
            raise RegistrationRefused(
                429, "registrar_identity_cap",
                f"This registrar already has {active} active identities (limit {limit}). Deactivate idle ones "
                "or raise REGISTRAR_MAX_ACTIVE_IDENTITIES.",
                limit=limit,
            )

    async def _check_rate(self, caller: OxydeUser, limit: int) -> None:
        """Registrations (keys named "session <ref>", which only this
        service mints) for the registrar's identities in the last rolling
        hour. One indexed join, bounded by `limit`: the row it reads is
        the limit-th newest registration, present only when the window is
        full, and the window frees a slot when that one ages out."""
        now = datetime.now(timezone.utc)
        window = now - timedelta(hours=1)
        # raw: a join along a plain id column, which the ORM knows no relation for
        rows = await execute_raw(
            "SELECT k.created_at AS created_at FROM api_keys AS k "
            "JOIN users AS u ON u.id = k.principal_user_id "
            "WHERE u.registered_by_id = ? AND k.name LIKE 'session %' AND k.created_at >= ? "
            "ORDER BY k.created_at DESC LIMIT 1 OFFSET ?",
            # Stored datetimes are naive UTC text, "YYYY-MM-DD HH:MM:SS.ffffff"
            # (0006), so a bytewise comparison orders them.
            [caller.id, window.strftime("%Y-%m-%d %H:%M:%S.%f"), limit - 1],
        )
        if rows:
            oldest_at = ensure_utc(rows[0]["created_at"])
            retry_after = max(1, int((oldest_at + timedelta(hours=1) - now).total_seconds()) + 1)
            refused = RegistrationRefused(
                429, "registrar_rate_limited",
                f"This registrar made {limit} registrations in the last hour (the limit). "
                f"Retry in {retry_after} seconds, or raise REGISTRAR_MAX_REGISTRATIONS_PER_HOUR.",
                limit=limit, retry_after_seconds=retry_after,
            )
            refused.headers = {"Retry-After": str(retry_after)}
            raise refused

    # -- rule 8: names --------------------------------------------------------

    async def _check_name(self, team_id: str, name: str) -> None:
        if await member_named(team_id, name):
            detail = name_matches_member_detail(name)
            raise RegistrationRefused(422, detail["error_code"], detail["message"])

    @staticmethod
    def _new_name(caller: OxydeUser, req: AgentRegister) -> tuple[str, bool]:
        """A new identity's name when no `name` is given, and whether it
        ends in a random tail. The registrar's `default_name` as sent,
        except that an older CLI's tail cut from the ref is replaced
        (``without_ref_tail``); otherwise ``<registrar> · <8 random hex>``.
        Until CHT-1869 that tail was the ref's last 8 characters, and the
        name and its ``<first word>-<tail>`` handle are shown to every
        teammate, while the ref is shown only to a few."""
        if req.default_name:
            name = without_ref_tail(req.default_name, req.external_ref)
            return name, name != req.default_name
        return f"{caller.name}{SESSION_NAME_SEP}{secrets.token_hex(4)}"[:255], True


# How often a new identity's random name tail is drawn before a clash
# with a person's handle is refused (rule 8).
_NAME_DRAWS = 3

# A Claude Code session's ref, as the CLI forms it
# (cli/src/cli/session_identity.py REF_PREFIX).
CLI_REF_PREFIX = "claude-code:session:"
# CLIs before CHT-1869 ended their default name with this many leading
# characters of the session id.
CLI_REF_TAIL_LEN = 6


def likely_meant(ref: str, other_ref: str, other_name: str | None) -> bool:
    """Is `ref`, which names nobody, probably a slip for `other_ref`: the
    same but for its case, its hyphens, underscores and colons or a missing
    or extra prefix, or that owner's name? Two different prefixes
    (`web:search`, `app:search`) are two owners on purpose, and so are two
    numbers (`w:1-11`, `w:11-1`)."""
    parts, other = ([p for p in map(_plain, r.split(":")) if p] for r in (ref, other_ref))
    if not parts or not other:
        return False
    # `app-search` for `app:search`; but `a:b-c` and `a-b:c` are two.
    if 1 in (len(parts), len(other)) and _plain(ref) == _plain(other_ref):
        return True
    (*prefix, last), (*other_prefix, other_last) = parts, other
    short, long = sorted((prefix, other_prefix), key=len)
    # A prefix agrees with none at all, or when it is the end of the other.
    return long[len(long) - len(short):] == short and last in (other_last, _plain(other_name or ""))


def _plain(text: str) -> str:
    """Without case or separators, but for one that keeps two numbers apart."""
    return re.sub(r"(?<!\d)-|-(?!\d)", "", normalize_name(re.sub(r"[-_:\s]+", "-", text)))


def without_ref_tail(name: str, external_ref: str) -> str:
    """`name`, or, when it is an older CLI's default name, the same with
    its last ``" · "`` part, the session id's first 6 characters, replaced
    by 6 random hex (CHT-1869). Only that exact tail is replaced, and only
    for a ``claude-code:session:`` ref; any other name is returned as is."""
    if not external_ref.startswith(CLI_REF_PREFIX):
        return name
    ref_tail = external_ref[len(CLI_REF_PREFIX):][:CLI_REF_TAIL_LEN]
    head, sep, tail = name.rpartition(SESSION_NAME_SEP)
    if not sep or not ref_tail or tail != ref_tail:
        return name
    return f"{head}{sep}{secrets.token_hex(CLI_REF_TAIL_LEN // 2)}"


def session_email() -> str:
    """A new session identity's address: 128 random bits, and nothing
    else. Until CHT-1864 it carried the last 24 characters of the
    external_ref, which leaked the ref to readers ``sees_external_ref``
    hides it from; migration 0039 rewrote those addresses to this form,
    from as many random bits."""
    return f"session-{secrets.token_hex(16)}@agent.local"
