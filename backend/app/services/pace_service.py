"""How fast a person wants work to go, in their own words (CHT-2372,
epic CHT-2361).

"30% of my usage per day" for one project, or "full steam ahead" for
everything, each until a time after which it is gone. Whoever picks up a
ticket reads it in front of the quota line (app.services.quota_service).
It is a wish: the quota is only known for the whole account, so nothing
can say whether a project keeps to it, and no text here may sound as if
something did. It refuses nothing.

* Whose: a person's own. They say it, or one of their agents passes it
  on, and only they and their agents read it, as with quota readings: it
  is about their account, and a teammate's sessions spend another one.
  Any of the agents may pass one on for everything, one confined to a
  project included, as it may report the quota: the person can tell
  whichever session they are talking to. The line says that an agent
  passed it on, but not which, since the reader may not see that agent.
* Which counts: the last one said. One for everything covers what was
  said earlier about a project, which counts again if it outlasts it; one
  for a project said later is an exception. So a session reads one.
"""
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException

from app.db.transactions import atomic
from app.oxyde_models.pace import OxydePace
from app.schemas.pace import PaceList, PaceResponse, PaceSet
from app.services.quota_service import QuotaService, format_when, owner_id
from app.services.user_service import UserService

AT_MOST = timedelta(days=31)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def mark_covered(paces: list[PaceResponse]) -> list[PaceResponse]:
    """The one for everything first, then by project, each marked when
    the one for everything was said later."""
    general = next((p for p in paces if p.project_id is None), None)
    for pace in paces:
        pace.covered = general is not None and pace.project_id is not None and general.said_at >= pace.said_at
    return sorted(paces, key=lambda p: (p.project_id is not None, p.project_key or ""))


def lines(paces: list[PaceResponse], whose: str) -> list[str]:
    """What a session reads for the paces that count, so none of these
    projects goes by the one for everything."""
    exceptions = ", ".join(p.project_key for p in paces if p.project_key)
    everything = f"everything except {exceptions}" if exceptions else "everything"
    return [
        f"{whose}'s wish for {pace.project_key or everything}, until {format_when(pace.until)} "
        f"({'passed on by an agent; ' if pace.passed_on else ''}a wish, not measured): "
        f'"{pace.words}".'
        for pace in paces
    ]


class PaceService:

    async def current(self, user, now: datetime | None = None) -> list[PaceResponse]:
        """The paces ``user`` may read that have not ended. An agent gets
        its owner's, for the projects it can see itself."""
        from app.auth.reach import check_user_project_access
        from app.services.project_service import ProjectService

        now = now or _utcnow()
        found = []
        for row in await OxydePace.objects.filter(user_id=owner_id(user), until__gt=now).all():
            project = await ProjectService().get_by_id(row.project_id) if row.project_id else None
            if row.project_id and (project is None or not await check_user_project_access(user, project)):
                continue
            agent = None
            if row.passed_on_by_id and user.id in (row.user_id, row.passed_on_by_id):
                agent = await UserService().get_by_id(row.passed_on_by_id)
            found.append(PaceResponse(
                project_id=row.project_id, project_key=project.key if project else None,
                words=row.words, until=row.until, said_at=row.said_at,
                passed_on=row.passed_on, passed_on_by_name=agent.name if agent else None,
            ))
        return mark_covered(found)

    async def set(self, user, pace: PaceSet, project, now: datetime | None = None) -> PaceList:
        """``project``: the row for ``pace.project_id``, already checked
        to be visible to ``user``; None for everything."""
        from app.auth.reach import confined_project_id

        now = now or _utcnow()
        until = pace.until or await QuotaService().next_reset(user, now)
        if until is None:
            raise HTTPException(
                422, "Say when it ends (until), such as 8h, 3d or a date: no reset of the week's quota is known."
            )
        if until <= now:
            raise HTTPException(422, f"That end has already passed: {format_when(until)}.")
        if until > now + AT_MOST:
            raise HTTPException(422, "That is more than 31 days ahead. Give it a nearer end; you can say it again then.")
        project_id = project.id if project else None
        async with atomic():
            await self._forget(user, project_id, now)
            await OxydePace.objects.create(
                user_id=owner_id(user), project_id=project_id, words=pace.words, until=until, said_at=now,
                passed_on=owner_id(user) != user.id,
                passed_on_by_id=user.id if owner_id(user) != user.id else None,
            )
        paces = await self.current(user, now)
        note = _note(paces, project_id)
        if project_id is None and confined_project_id(user):
            # Said whether or not there are any: it may not learn that.
            note = " ".join(filter(None, [
                note, "It also covers any earlier pace for projects this agent cannot see.",
            ]))
        return PaceList(paces=paces, note=note)

    async def clear(self, user, project, now: datetime | None = None) -> PaceList:
        now = now or _utcnow()
        async with atomic():
            await self._forget(user, project.id if project else None, now)
        return PaceList(paces=await self.current(user, now))

    @staticmethod
    async def _forget(user, project_id: str | None, now: datetime) -> None:
        """Delete the pace for this project (or for everything), and
        whatever has ended."""
        rows = await OxydePace.objects.filter(user_id=owner_id(user)).all()
        gone = [row.id for row in rows if row.project_id == project_id or row.until <= now]
        if gone:
            await OxydePace.objects.filter(id__in=gone).delete()


def _note(paces: list[PaceResponse], project_id: str | None) -> str | None:
    """What the one just set does to the others, so that a person who
    meant something else can say so."""
    if project_id is not None:
        general = next((p for p in paces if p.project_id is None), None)
        mine = next((p for p in paces if p.project_id == project_id), None)
        if general is None or mine is None:
            return None
        return f'{mine.project_key} goes by this instead of "{general.words}".'
    covered = [p for p in paces if p.covered]
    if not covered:
        return None
    names = ", ".join(f'{p.project_key} ("{p.words}")' for p in covered)
    return (
        f"This also counts for {names} while it lasts. To keep a project as an exception, say its pace again now."
    )
