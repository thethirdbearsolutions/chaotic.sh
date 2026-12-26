"""What a person or an agent looks after in a project (CHT-2454, epic
CHT-2453): the rule they decide, the paths they build in and the paths
they review.

An owner has the last word on their part, but nobody is locked out of it:
nothing here refuses a change to a file. Anyone who can work in the
project may say who looks after what, for themselves or for someone else,
as they may assign a ticket, and the row says who last did.

The server has no checkout, so it only keeps the paths, as text. Who looks
after a given file is worked out from file names someone sends or has, by
the one rule in ``chaotic_mcp_tools.owners``.
"""
import asyncio
import json
import logging
from collections.abc import Iterable
from datetime import datetime, timezone

from chaotic_mcp_tools.owners import MAX_STEPS, TooMuch, file_names, for_paths, matches, shortened
from fastapi import HTTPException

from app.db.transactions import atomic, on_commit
from app.enums import ActivityType
from app.oxyde_models.issue import OxydeIssue, OxydeIssueActivity
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.project_owner import OxydeProjectOwner
from app.oxyde_models.team import OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.schemas.owner import ChangedFiles, OwnersTold, ProjectOwnerResponse, ProjectOwnerUpdate
from app.services.agent_service import AgentService, is_asleep, is_idle
from app.services.notices import PartsChanged, TouchedFiles, tell
from app.services.principals import fill_principals
from app.services.ritual_service import RitualService
from app.services.team_service import eligible_on_project_work

logger = logging.getLogger(__name__)


def _reviewed(row) -> set[str]:
    return {*json.loads(row.reviews), *json.loads(row.always_review)} if row else set()


def _built(row) -> set[str]:
    return set(json.loads(row.builds)) if row else set()


def _cut(before: set[str], after: set[str]) -> bool:
    """Whether a path in ``before`` is outside every one in ``after``. A
    ``**`` cut to ``*`` is not seen; it meets the same parts."""
    return any(not any(matches(new, old) for new in after) for old in before)



class OwnerService:

    async def in_project(self, project) -> list[ProjectOwnerResponse]:
        """Everyone with a part of ``project``, by name. Those who can no
        longer work in it, and session identities unused for a week, are
        listed too, with ``here`` false: their part has nobody."""
        return await self._responses([project], await OxydeProjectOwner.objects.filter(project_id=project.id).all())

    async def set(self, actor, project, user_id: str, change: ProjectOwnerUpdate) -> ProjectOwnerResponse:
        """``user_id``: already checked to be someone who may work in the
        project, or to have a part of it."""
        sent = change.model_dump(exclude_unset=True)
        unless_changed, made_from = "if_updated_at" in sent, sent.pop("if_updated_at", None)
        for paths in ("builds", "reviews", "always_review"):
            if paths in sent:
                sent[paths] = json.dumps(sent[paths] or [], ensure_ascii=False)
        admin = await self._is_admin(actor, project)
        async with atomic():
            kept = await self._row(project.id, user_id)
            self._check_may_change(kept, actor, admin)
            if unless_changed and made_from != (kept.updated_at if kept else None):
                raise HTTPException(409, {
                    "error_code": "owner_changed",
                    "message": "What they look after has changed since you read it, so nothing was saved. Read it again first."})
            row = kept or OxydeProjectOwner(project_id=project.id, user_id=user_id)
            reviewed, built = _reviewed(kept), _built(kept)
            for field, value in sent.items():
                setattr(row, field, value)
            if row.rule is None and row.builds == row.reviews == row.always_review == "[]":
                raise HTTPException(422, (
                    "Say what they look after: a rule, a path they build, or a path they review. "
                    "If that is nothing any more, clear them instead."))
            row.set_by_id = actor.id
            # Whoever last said the paths, not the sentence (CHT-2456).
            if sent.keys() & {"builds", "reviews", "always_review"}:
                row.set_by_admin = admin
            row.updated_at = datetime.now(timezone.utc)
            # A new row's id is set already, so save() would UPDATE nothing.
            if kept:
                await row.save(update_fields=[*sent, "set_by_id", "set_by_admin", "updated_at"])
            else:
                await OxydeProjectOwner.objects.create(**row.model_dump(exclude={"project", "user", "set_by"}))
            if _cut(reviewed, _reviewed(row)) or _cut(built, _built(row)):
                await self._a_reviewer_left([project.id])
            if not kept or sent.keys() & {"builds", "reviews", "always_review"}:
                await RitualService.ask_again(project.id)
        return (await self._responses([project], [row]))[0]

    async def clear(self, actor, project, user_id: str) -> bool:
        """Whether they had a part."""
        admin = await self._is_admin(actor, project)
        async with atomic():
            row = await self._row(project.id, user_id)
            self._check_may_change(row, actor, admin)
            if _reviewed(row) or _built(row):
                await self._a_reviewer_left([project.id])
            had = bool(await OxydeProjectOwner.objects.filter(project_id=project.id, user_id=user_id).delete())
            await RitualService.ask_again(project.id)
        return had

    @staticmethod
    async def _a_reviewer_left(project_ids: list[str]) -> None:
        await OxydeProject.objects.filter(id__in=project_ids).update(reviewers_left_at=datetime.now(timezone.utc))

    async def leaving(self, user_ids: list[str]) -> list[str]:
        """These accounts are about to be deleted, which takes their parts
        with them and their name off their tickets. Write down what a
        review needs to know of it (CHT-2659), in that transaction. The
        answer is for ``ask_anew``, once they are gone."""
        rows = await OxydeProjectOwner.objects.filter(user_id__in=user_ids).all()
        if reviewed := list({row.project_id for row in rows if _reviewed(row)}):
            await self._a_reviewer_left(reviewed)
        tickets = await OxydeIssue.objects.filter(owner_id__in=user_ids).values("id", "owner_id").all()
        if tickets:
            await OxydeIssueActivity.objects.bulk_create([
                OxydeIssueActivity(
                    issue_id=t["id"], user_id=None, activity_type=ActivityType.UPDATED,
                    field_name="owner_id", old_value=t["owner_id"])
                for t in tickets
            ], batch_size=500)  # one INSERT has room for 3,640 of them
        return list({row.project_id for row in rows})

    async def ask_anew(self, project_ids: Iterable[str] = (), *, of: Iterable[str] = (), in_team: str | None = None) -> None:
        """Somebody left, or is back: ask who can answer the reviews that
        wait in these projects, and where ``of`` look after something (in
        this team alone, when given). Once
        the change is committed: it stands, whether or not they hear."""
        async def ask():
            try:
                team = {"project__team_id": in_team} if in_team else {}
                rows = await OxydeProjectOwner.objects.filter(user_id__in=list(of), **team).all() if of else []
            except Exception:
                logger.exception("Failed to look up where %s look after something", of)
                rows = []
            for project_id in {*project_ids, *(row.project_id for row in rows)}:
                try:
                    async with atomic():
                        await RitualService.ask_again(project_id)
                except Exception:
                    logger.exception("Failed to ask who answers the reviews in project %s", project_id)
        await on_commit(ask)

    @staticmethod
    async def _is_admin(actor, project) -> bool:
        from app.auth.reach import is_person_admin  # it imports the services

        return await is_person_admin(actor, project.team_id)

    @staticmethod
    def _check_may_change(row, actor, admin: bool) -> None:
        """What a team admin said somebody else looks after decides who
        answers reviews (CHT-2456), so whoever did the work must not be
        able to take it away."""
        if row is not None and row.set_by_admin and not admin and row.user_id != actor.id:
            raise HTTPException(status_code=403, detail=(
                "A team admin set what they look after, so only a team admin or they themselves can change it."))

    async def is_here(self, project, user_id: str) -> bool:
        """Whether they have a part of the project and are here to keep it."""
        row = await self._row(project.id, user_id)
        return row is not None and (await self._responses([project], [row]))[0].here

    async def tell(self, actor, issue, project, change: ChangedFiles) -> OwnersTold:
        """Tell the owners whose files a change touches (CHT-2455): one
        line for each in their inbox, about the ticket it is for.

        Nobody is told of their own change: not ``actor``, nor whoever has
        the ticket, for whom a merge check may be asking."""
        owners = [o.model_dump(mode="json") for o in await self.in_project(project)]
        # In a thread: 5,000 files take a while, and other requests wait.
        try:
            short, touched = await asyncio.to_thread(_touched, owners, change, {actor.id, issue.assignee_id})
        except TooMuch as e:
            # Not "name fewer files": told in parts, an owner keeps only the last.
            raise HTTPException(status_code=400, detail={
                "error_code": "too_much_to_compare",
                "message": f"{e} Give the owners fewer patterns with ** in them.",
            }) from None
        await tell(PartsChanged(issue=issue, team_id=project.team_id, by=actor, asks=change.review, touched=touched))
        return OwnersTold(**short, require_owners=project.require_owners)

    async def has_part(self, project_id: str, user_id: str) -> bool:
        return await self._row(project_id, user_id) is not None

    @staticmethod
    async def _row(project_id: str, user_id: str) -> OxydeProjectOwner | None:
        return await OxydeProjectOwner.objects.filter(project_id=project_id, user_id=user_id).first()

    async def of(self, user_id: str, viewer) -> list[ProjectOwnerResponse]:
        """What one person or agent looks after, in every project
        ``viewer`` can see, by project key."""
        from app.auth.reach import accessible_project_ids

        rows = await OxydeProjectOwner.objects.filter(user_id=user_id).all()
        allowed = await accessible_project_ids(viewer, [row.project_id for row in rows])
        projects = await OxydeProject.objects.filter(id__in=list(allowed)).all() if allowed else []
        found = await self._responses(projects, [row for row in rows if row.project_id in allowed])
        return sorted(found, key=lambda o: o.project_key)

    @staticmethod
    async def _responses(projects, rows) -> list[ProjectOwnerResponse]:
        """``projects``: those the rows are in."""
        by_id, ids = {p.id: p for p in projects}, list({row.user_id for row in rows})
        if not ids:
            return []
        users = {u.id: u for u in await OxydeUser.objects.filter(id__in=ids).all()}
        teams = list({p.team_id for p in projects})
        members = {
            (m.team_id, m.user_id)
            for m in await OxydeTeamMember.objects.filter(team_id__in=teams, user_id__in=ids).all()
        }
        uses = await AgentService.session_use([u for u in users.values() if u.is_agent])
        found = []
        for row in rows:
            project = by_id[row.project_id]
            found.append(ProjectOwnerResponse(
                project_id=project.id, project_key=project.key,
                user_id=row.user_id, rule=row.rule, builds=json.loads(row.builds), reviews=json.loads(row.reviews),
                always_review=json.loads(row.always_review),
                here=eligible_on_project_work(
                    users.get(row.user_id), project.team_id, project.id,
                    is_member=(project.team_id, row.user_id) in members) and not is_idle(uses.get(row.user_id)),
                asleep=is_asleep(uses.get(row.user_id)),
                set_by_id=row.set_by_id, set_by_admin=row.set_by_admin, updated_at=row.updated_at,
            ))
        await fill_principals(found)
        return sorted(found, key=lambda o: ((o.user.name if o.user else "").casefold(), o.user_id))


def _touched(owners: list[dict], change: ChangedFiles, own: set) -> tuple[dict, list[TouchedFiles]]:
    """The answer to ``tell``, and what to tell whom. ``own``: whose change it is."""
    files = file_names(change.files)
    found = for_paths(owners, files, MAX_STEPS)
    rows: dict[str, dict] = {}
    for kind in ("builds", "reviews", "always_review"):
        for row in found[kind]:
            mine = rows.setdefault(row["user_id"], {
                **row, "paths": {}, "review": change.review, "told": row["user_id"] not in own})
            mine["paths"].update(dict.fromkeys(row["paths"]))
            mine["review"] = mine["review"] or kind == "always_review"
    for row in rows.values():
        row["paths"] = sorted(row["paths"])
    in_order = sorted(rows.values(), key=lambda r: (-len(r["paths"]), r["name"]))
    return shortened({**found, "owners": in_order}, files), [
        TouchedFiles(owner_id=r["user_id"], files=r["paths"], review=r["review"]) for r in in_order if r["told"]
    ]
