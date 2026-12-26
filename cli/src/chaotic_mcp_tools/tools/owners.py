"""Who looks after what in a project (CHT-2454)."""
from __future__ import annotations

import asyncio
from typing import Annotated

from pydantic import Field

from ..backend import Backend
from ..constants import TEAM_FIELD_DESC
from ..errors import BackendError, ToolInputError
from ..names import is_ambiguous
from ..owners import LISTS, MAX_FILES, MAX_STEPS, FileName, TooMuch, dropped, file_names, find_owner, for_paths, overlaps, shortened

PROJECT = "Project id, key, or name. Defaults to the current project."
FILES = "Files from the top of the repository, such as the output of `git diff --name-only --no-renames main...HEAD`."


async def owner_list(
    backend: Backend,
    project: Annotated[str | None, Field(description=PROJECT)] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """List who looks after what in a project: each owner's rule (the one
    thing they decide), the paths they build and the paths they review.

    An owner is a person or an agent. They have the last word on their
    part, but nobody is locked out of changing it. `here` false: they have
    left or gone idle, so nobody looks after that part now. `overlaps` lists paths
    inside another builder's: `name` has it, unless `shared`, when both
    claim it equally and one should let go. Two patterns can also meet in
    a file without being listed; owner_for finds those.
    """
    project_id, _ = await backend.resolve_project(project, team)
    owners = await backend.list_owners(project_id)
    return {"owners": owners, "overlaps": await asyncio.to_thread(overlaps, owners)}


async def owner_for(
    backend: Backend,
    paths: Annotated[
        list[FileName], Field(description=FILES, min_length=1, max_length=MAX_FILES),
    ],
    project: Annotated[str | None, Field(description=PROJECT)] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Say who looks after these files: whose part you are in.

    `builds` and `reviews` have a row for each owner with their files, and
    `always_review` for files whose changes always need that owner's review.
    `nobody` lists files no one builds, and `shared` files that two
    builders claim equally. `files` counts each list: one longer than 50
    is shortened, with `docs/` for every file you gave there. Tells nobody
    and changes nothing: owner_tell does.
    """
    project_id, _ = await backend.resolve_project(project, team)
    owners = await backend.list_owners(project_id)
    # In a thread: 5,000 files take a while, and a server has other callers.
    return await asyncio.to_thread(_who_has, owners, paths)


def _who_has(owners: list[dict], paths: list[str]) -> dict:
    files = file_names(paths)
    try:
        return shortened(for_paths(owners, files, MAX_STEPS), files)
    except TooMuch as e:
        raise ToolInputError(f"{e} Name fewer files at a time.") from None


async def owner_tell(
    backend: Backend,
    identifier: Annotated[str, Field(description="The ticket the change is for, e.g. CHT-123.")],
    paths: Annotated[list[FileName], Field(description=FILES, min_length=1, max_length=MAX_FILES)],
    review: Annotated[bool, Field(description="Ask everyone it tells for a review.")] = False,
) -> dict:
    """Tell the owners whose files your change touches. Each gets one line
    in their inbox about this ticket, which waits for them quietly; telling
    them again rewrites it. Pass every file of the change.

    Set `review` when you need their review: they see it first. `owners`
    says who was told (`told` false: their own change) and whose `review`
    is needed; `nobody` lists files no one looks after, and with
    `require_owners` the project wants an owner for each.
    """
    issue = await backend.get_issue(identifier)
    return await backend.tell_owners(issue["id"], paths, review)


async def owner_set(
    backend: Backend,
    who: Annotated[str, Field(description="Who: a name, an @handle, an email, a user/agent id, or 'me'.")],
    rule: Annotated[
        str | None,
        Field(description="The one thing they decide, in a sentence, such as \"who gets told, and how\". "
                          "Empty string clears it.", max_length=300),
    ] = None,
    builds: Annotated[list[str] | None, Field(description="Paths they build.")] = None,
    reviews: Annotated[
        list[str] | None, Field(description="Paths they review when someone else changes them.")
    ] = None,
    always_review: Annotated[
        list[str] | None, Field(description="Paths whose changes need their review without being asked.")
    ] = None,
    clear: Annotated[bool, Field(description="They look after nothing here any more.")] = False,
    project: Annotated[str | None, Field(description=PROJECT)] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Say what a person or an agent looks after in a project, or change
    it. Only the fields you pass change. Returns the owner, or
    `{"cleared": <user id>}`. `overlaps`, when present, says where the
    `builds` you gave meet another builder's (see owner_list): agree with
    them who has it.

    A path is a file, a folder, or a pattern (`*` part of one name, `**` any
    folders), from the top of the repository. A list you pass replaces the
    whole list; [] empties it. `dropped`, when present, is what that took out.

    Yours to say for yourself; for someone else, ask them first. It locks
    nobody out of those files.
    """
    change = {k: v for k, v in (
        ("rule", rule), ("builds", builds), ("reviews", reviews), ("always_review", always_review)) if v is not None}
    if clear == bool(change):
        raise ToolInputError("Pass at least one of `rule`, `builds`, `reviews`, `always_review`, or `clear=true` alone.")
    project_id, team_id = await backend.resolve_project(project, team)
    if clear:
        # Among the owners first: someone who left the team can still be cleared.
        found = None if who.strip().casefold() == "me" else find_owner(await backend.list_owners(project_id), who)
        user_id = found["user_id"] if found else await backend.resolve_assignee(who, team_id, project_id)
        await backend.clear_owner(project_id, user_id)
        return {"cleared": user_id}
    try:
        user_id = await backend.resolve_assignee(who, team_id, project_id)
    except (ToolInputError, BackendError) as e:
        # Nobody here has that name; someone who left may still have a part.
        if is_ambiguous(e):
            raise
        found = find_owner(await backend.list_owners(project_id), who)
        if found is None:
            raise
        user_id = found["user_id"]
    before = None
    if set(change) & set(LISTS):
        before = next((o for o in await backend.list_owners(project_id) if o["user_id"] == user_id), None)
    row = await backend.set_owner(project_id, user_id, **change)
    if gone := dropped(before, row):
        row = {**row, "dropped": gone}
    if builds:
        met = await asyncio.to_thread(overlaps, await backend.list_owners(project_id))
        if mine := [o for o in met if user_id in (o["user_id"], o["inside_user_id"])]:
            return {**row, "overlaps": mine}
    return row
