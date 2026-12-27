"""Crews: people and agents you call together by one name (CHT-2625).

A crew is a list and, if they wrote one, the page that says how they work.
It belongs to the team, so it can span projects, and somebody can be in
several. Being in one allows nobody anything. Who leads, what they do and
when they meet is for their page.

No @mention reaches a crew: a comment would then wake everyone in it.
`chaotic room open --crew` calls them to one place instead.
"""
from __future__ import annotations

from app.db.transactions import atomic, take_writer_lock
from app.oxyde_models.crew import OxydeCrew, OxydeCrewMember
from app.oxyde_models.document import OxydeDocument
from app.oxyde_models.user import OxydeUser
from app.schemas.crew import MOST, CrewCreate, CrewMember, CrewPage, CrewResponse, CrewUpdate
from app.services.mention_handles import team_users
from app.services.principals import fill_principals
from app.services.teammates import TeammateLookup


class CrewRefused(ValueError):
    """The change was not made, and why."""


class CrewNameTaken(CrewRefused):
    pass


async def named(team_id: str, name: str) -> OxydeCrew | None:
    return await OxydeCrew.objects.get_or_none(team_id=team_id, name=name.strip().lower())


async def in_team(team_id: str) -> list[OxydeCrew]:
    return await OxydeCrew.objects.filter(team_id=team_id).order_by("name").all()


async def pages(crews: list[OxydeCrew]) -> list[OxydeDocument]:
    """Their documents. Which of them the caller may see is theirs to ask."""
    ids = {c.page_id for c in crews if c.page_id}
    return await OxydeDocument.objects.filter(id__in=list(ids)).all() if ids else []


async def show_all(crews: list[OxydeCrew], seen: list[OxydeDocument]) -> list[CrewResponse]:
    """``crews``, all of one team, with those of their pages in ``seen``."""
    if not crews:
        return []
    rows = await OxydeCrewMember.objects.filter(crew_id__in=[c.id for c in crews]).all()
    here = await team_users(crews[0].team_id)
    mates = {t.id: t for t in (await TeammateLookup.load(here, crews[0].team_id)).everyone if t.active}
    confined = {u.id: u.agent_project_id for u in here}
    page = {d.id: CrewPage(id=d.id, title=d.title) for d in seen}
    people: dict[str, list[CrewMember]] = {}
    for row in rows:
        mate = mates.get(row.user_id)
        people.setdefault(row.crew_id, []).append(CrewMember(
            user_id=row.user_id, handle=mate.handle if mate else None, project_id=confined.get(row.user_id),
            asleep=bool(mate and mate.asleep), idle=bool(mate and mate.idle),
        ))
    await fill_principals([m for members in people.values() for m in members])
    return [
        CrewResponse(
            id=c.id, team_id=c.team_id, name=c.name, page=page.get(c.page_id),
            page_id=c.page_id if c.page_id in page else None,
            people=sorted(people.get(c.id, []), key=lambda m: (m.user.name.lower() if m.user else "", m.user_id)),
        )
        for c in crews
    ]


async def create(team_id: str, crew_in: CrewCreate) -> OxydeCrew:
    async with atomic():
        await take_writer_lock()
        await _check_free(team_id, crew_in.name)
        crew = await OxydeCrew.objects.create(team_id=team_id, name=crew_in.name, page_id=crew_in.page_id)
        await _add(crew, crew_in.people)
    return crew


async def change(crew: OxydeCrew, change_in: CrewUpdate) -> OxydeCrew | None:
    """The crew after the change, or None if it was disbanded meanwhile."""
    fields = change_in.model_dump(include={"name", "page_id"}, exclude_unset=True)
    async with atomic():
        await take_writer_lock()
        crew = await OxydeCrew.objects.get_or_none(id=crew.id)
        if crew is None:
            return None
        if fields.get("name", crew.name) != crew.name:
            await _check_free(crew.team_id, fields["name"])
        if fields:
            await OxydeCrew.objects.filter(id=crew.id).update(**fields)
        if change_in.remove:
            await OxydeCrewMember.objects.filter(crew_id=crew.id, user_id__in=change_in.remove).delete()
        await _add(crew, change_in.add or [])
        return await OxydeCrew.objects.get(id=crew.id)


async def disband(crew: OxydeCrew) -> None:
    """The list goes; everyone who was on it, and their page, stay."""
    await OxydeCrew.objects.filter(id=crew.id).delete()


async def _check_free(team_id: str, name: str) -> None:
    if await named(team_id, name):
        raise CrewNameTaken(f"There is a crew called {name} already.")


async def _add(crew: OxydeCrew, user_ids: list[str]) -> None:
    there = {m.user_id for m in await OxydeCrewMember.objects.filter(crew_id=crew.id).all()}
    new = [i for i in dict.fromkeys(user_ids) if i not in there]
    if not new:
        return
    if len(there) + len(new) > MOST:
        raise CrewRefused(f"A crew is at most {MOST}, as many as one room can call.")
    mates: dict[str, OxydeUser] = {u.id: u for u in await team_users(crew.team_id) if u.is_active}
    if missing := [i for i in new if i not in mates]:
        raise CrewRefused(f"Nobody on this team has the id {missing[0]}.")
    for user_id in new:
        await OxydeCrewMember.objects.create(crew_id=crew.id, user_id=user_id)
