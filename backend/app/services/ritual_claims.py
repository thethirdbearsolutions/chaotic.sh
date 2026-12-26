"""Who is answering a sprint ritual (CHT-2631).

A sprint in limbo waits for one answer to each of its rituals, for the
whole team. Whoever takes one on claims it, so that two do not write the
same answer and the rest can see what nobody has. Chaotic never picks who.

* A claim holds for LEASE; claiming again renews it. Nothing runs on a
  clock: a claim past its time is nobody's wherever it is read, and the next
  one replaces it. So is the claim of somebody who can no longer answer:
  they left, or the ritual now takes an admin.
* While it holds, an answer from anyone else is refused, a person's
  included (`answered`, in the transaction that saves the answer).
* A ritual nobody holds can be answered without claiming it.
* Only whoever holds one hands it on, to somebody who could answer it. They
  or a team admin can let it go.

In the limbo's room, if it has one, each change is said by whoever made it,
and so is an answer (CHT-2665). Pages that show the limbo hear of both
(CHT-2668).
"""
import logging
from datetime import datetime, timedelta, timezone

from app.db.transactions import atomic, take_writer_lock
from app.enums import ApprovalMode
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.ritual import OxydeRitual, OxydeRitualClaim
from app.oxyde_models.user import OxydeUser
from app.services import room_service, sprint_rotation
from app.services.mention_handles import MentionDirectory

logger = logging.getLogger(__name__)

# Shorter than a ticket's: the whole project is stopped meanwhile.
LEASE = timedelta(minutes=30)


async def show_open_pages(ritual: OxydeRitual, sprint_id: str, event_type: str, payload: dict) -> None:
    """Tell open pages that a sprint ritual was claimed or answered. After
    the change is saved, and never raises."""
    try:
        from app.websocket import broadcast_attestation_event  # it imports the services

        project = await OxydeProject.objects.get_or_none(id=ritual.project_id)
        if project is not None:
            await broadcast_attestation_event(project.team_id, event_type, payload, project_id=project.id)
    except Exception:
        logger.exception("Failed to broadcast %s for ritual=%s sprint=%s", event_type, ritual.id, sprint_id)


async def say_it_is_answered(ritual: OxydeRitual, sprint_id: str, user_id: str, text: str) -> None:
    """Say so in the limbo's room, so the crew knows which ritual is the
    last. Call it once the sprint has had its chance to move on: the answer
    that ends the limbo ends its room, which says so itself. One that the
    sprint doesn't wait for, as its group drew another, isn't said. Never
    raises: an answer is one with or without it."""
    try:
        if await room_service.of_limbo(sprint_id) and await sprint_rotation.waits_for(ritual, sprint_id):
            await room_service.say_in_limbo(sprint_id, user_id, text)
    except Exception:
        logger.exception("could not say that ritual=%s of sprint=%s was answered", ritual.id, sprint_id)


class CannotClaim(ValueError):
    """This ritual cannot be claimed, or not by them."""


class RitualHeldError(Exception):
    """Somebody else holds the ritual (``claim``), or, when it is None,
    the caller does not hold what they are handing on."""

    def __init__(self, ritual: OxydeRitual, claim: OxydeRitualClaim | None, message: str):
        self.ritual, self.claim = ritual, claim
        super().__init__(message)


async def of_sprint(sprint_id: str) -> dict[str, OxydeRitualClaim]:
    """The claims that hold now, by ritual."""
    held = await OxydeRitualClaim.objects.filter(
        sprint_id=sprint_id, expires_at__gt=datetime.now(timezone.utc),
    ).all()
    return {c.ritual_id: c for c in held if await _can_still_answer(c)}


async def _can_still_answer(held: OxydeRitualClaim) -> bool:
    from app.auth.reach import is_eligible_project_member  # it imports the services

    ritual = await OxydeRitual.objects.get(id=held.ritual_id)
    project = await OxydeProject.objects.get(id=ritual.project_id)
    holder = await OxydeUser.objects.get(id=held.user_id)
    return (
        await is_eligible_project_member(holder, project.team_id, project.id)
        and await _could_answer(ritual, project, holder)
    )


async def _held(ritual: OxydeRitual, sprint_id: str) -> OxydeRitualClaim | None:
    return (await of_sprint(sprint_id)).get(ritual.id)


async def _refuse_unless_free(ritual: OxydeRitual, held: OxydeRitualClaim | None, user_id: str) -> None:
    if held is None or held.user_id == user_id:
        return
    holder = await OxydeUser.objects.get(id=held.user_id)
    raise RitualHeldError(ritual, held, (
        f"{holder.name} is answering '{ritual.name}', until {held.expires_at:%H:%M} UTC unless they renew it. "
        "They can hand it on or let it go, and so can a team admin: `chaotic ritual release`. Or take another."
    ))


async def answered(ritual: OxydeRitual, sprint_id: str, user_id: str) -> None:
    """In the transaction that saves ``user_id``'s answer: refuse it if
    somebody else holds the ritual. Otherwise the claim has done its work."""
    await take_writer_lock()
    await _refuse_unless_free(ritual, await _held(ritual, sprint_id), user_id)
    await OxydeRitualClaim.objects.filter(ritual_id=ritual.id, sprint_id=sprint_id).delete()


async def _waiting_sprint(ritual: OxydeRitual) -> str:
    """The sprint in limbo that waits for an answer to ``ritual``."""
    sprint = await sprint_rotation.limbo_sprint(ritual.project_id)
    if sprint is None:
        raise CannotClaim("No sprint of this project is in limbo, so there is no ritual to claim.")
    if ritual.id not in {r.id for r in await sprint_rotation.pending_rituals(ritual.project_id, sprint.id)}:
        raise CannotClaim(f"{sprint.name} is not waiting for '{ritual.name}'.")
    if await sprint_rotation.get_attestation(ritual.id, sprint.id):
        raise CannotClaim(f"'{ritual.name}' has been answered and waits for approval.")
    return sprint.id


async def _could_answer(ritual: OxydeRitual, project: OxydeProject, user) -> bool:
    from app.auth.reach import is_person_admin  # it imports the services

    return ritual.approval_mode != ApprovalMode.GATE or await is_person_admin(user, project.team_id)


async def _teammate(ritual: OxydeRitual, project: OxydeProject, user_id: str):
    """Whoever is handed the ritual. One answer for everyone who cannot be."""
    from app.auth.reach import is_eligible_project_member  # it imports the services

    user = await OxydeUser.objects.get_or_none(id=user_id)
    if not await is_eligible_project_member(user, project.team_id, project.id):
        raise CannotClaim("Whoever takes it over must be on this project's team.")
    return user


async def claim(
    ritual: OxydeRitual, project: OxydeProject, user, to: str | None = None,
) -> tuple[OxydeRitualClaim, str | None]:
    """``user`` takes the ritual or renews their claim; with ``to``, hands
    it on. Returns the claim, and the limbo's room if it was said there."""
    taker = await _teammate(ritual, project, to) if to else user
    if not await _could_answer(ritual, project, taker):
        raise CannotClaim(f"Only a person who is a team admin can answer '{ritual.name}', so only they can claim it.")
    async with atomic():
        await take_writer_lock()
        sprint_id = await _waiting_sprint(ritual)
        held = await _held(ritual, sprint_id)
        await _refuse_unless_free(ritual, held, user.id)
        if to and held is None:
            raise RitualHeldError(ritual, None, f"You do not hold '{ritual.name}'. Claim it first, then hand it on.")
        await OxydeRitualClaim.objects.filter(ritual_id=ritual.id, sprint_id=sprint_id).delete()
        made = await OxydeRitualClaim.objects.create(
            ritual_id=ritual.id, sprint_id=sprint_id, user_id=taker.id, expires_at=datetime.now(timezone.utc) + LEASE,
        )
        if held is not None and held.user_id == taker.id:
            return made, None  # renewed: nothing changed hands
        said = f"I've got **{ritual.name}**."
        if taker.id != user.id:
            handle = (await MentionDirectory.for_team(project.team_id)).handle_for(taker.id)
            said = f"**{ritual.name}** is yours now, @{handle}."
        room_id = await room_service.say_in_limbo(sprint_id, user.id, said)
    await _show_claim(ritual, sprint_id, "ritual_claimed")
    return made, room_id


async def _show_claim(ritual: OxydeRitual, sprint_id: str, event_type: str) -> None:
    await show_open_pages(
        ritual, sprint_id, event_type, {"ritual_id": ritual.id, "ritual_name": ritual.name, "sprint_id": sprint_id})


async def release(ritual: OxydeRitual, user, holder_id: str | None = None) -> bool:
    """Let go of a claim: ``user``'s own, or ``holder_id``'s, for an admin
    who is not to wait until it runs out. False when they do not hold it."""
    holder_id = holder_id or user.id
    async with atomic():
        await take_writer_lock()
        sprint = await sprint_rotation.limbo_sprint(ritual.project_id)
        held = await _held(ritual, sprint.id) if sprint else None
        if held is None or held.user_id != holder_id:
            return False
        await OxydeRitualClaim.objects.filter(id=held.id).delete()
        whose = "" if holder_id == user.id else f", which {(await OxydeUser.objects.get(id=holder_id)).name} had"
        await room_service.say_in_limbo(
            sprint.id, user.id, f"I've let go of **{ritual.name}**{whose}: anyone can take it.")
    await _show_claim(ritual, sprint.id, "ritual_released")
    return True
