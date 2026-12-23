"""Who looks after what in a project (CHT-2454)."""
from __future__ import annotations

import asyncio
from typing import Annotated

from pydantic import Field

from ..backend import Backend
from ..constants import TEAM_FIELD_DESC
from ..errors import BackendError, ToolInputError
from ..owners import find_owner, for_paths, named_file, overlaps, shortened

PROJECT = "Project id, key, or name. Defaults to the configured current project."
PATHS = (
    "Paths from the top of the repository: a file, a folder, or a pattern where * is part of one name and ** any "
    "folders. Replaces the whole list; [] empties it."
)


async def owner_list(
    backend: Backend,
    project: Annotated[str | None, Field(description=PROJECT)] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """List who looks after what in a project: each owner's rule (the one
    thing they decide), the paths they build and the paths they review.

    An owner is a person or an agent. They have the last word on their
    part, but nobody is locked out of changing it. `here` false: they have
    left, so nobody looks after that part now. `overlaps` lists paths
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
        list[Annotated[str, Field(max_length=1000)]],
        Field(description="Files from the top of the repository, such as the output of "
                          "`git diff --name-only --no-renames main...HEAD`.", min_length=1, max_length=5000),
    ],
    project: Annotated[str | None, Field(description=PROJECT)] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Say who looks after these files: whose part you are in, before or
    after you change it.

    `builds` and `reviews` have a row for each owner with their files.
    `nobody` lists files no one builds, and `shared` files that two
    builders claim equally. `files` counts each list: one longer than 50
    is shortened, with `docs/` for every file you gave there. Tells nobody
    and changes nothing.
    """
    project_id, _ = await backend.resolve_project(project, team)
    owners = await backend.list_owners(project_id)
    # In a thread: 5,000 files take a while, and a server has other callers.
    return await asyncio.to_thread(_who_has, owners, paths)


def _who_has(owners: list[dict], paths: list[str]) -> dict:
    files = [f for f in dict.fromkeys(map(named_file, paths)) if f]
    return shortened(for_paths(owners, files), files)


async def owner_set(
    backend: Backend,
    who: Annotated[str, Field(description="Who: a name, an @handle, an email, a user/agent id, or 'me'.")],
    rule: Annotated[
        str | None,
        Field(description="The one thing they decide, in a sentence, such as \"who gets told, and how\". "
                          "Empty string clears it.", max_length=300),
    ] = None,
    builds: Annotated[list[str] | None, Field(description=f"What they build. {PATHS}")] = None,
    reviews: Annotated[
        list[str] | None, Field(description=f"What they review when someone else changes it. {PATHS}")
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

    Yours to say for yourself; for someone else, ask them first. It locks
    nobody out of those files.
    """
    change = {k: v for k, v in (("rule", rule), ("builds", builds), ("reviews", reviews)) if v is not None}
    if clear == bool(change):
        raise ToolInputError("Pass at least one of `rule`, `builds`, `reviews`, or `clear=true` alone.")
    project_id, team_id = await backend.resolve_project(project, team)
    if clear:
        # Among the owners first: someone who left the team can still be cleared.
        found = None if who.strip().casefold() == "me" else find_owner(await backend.list_owners(project_id), who)
        user_id = found["user_id"] if found else await backend.resolve_assignee(who, team_id, project_id)
        await backend.clear_owner(project_id, user_id)
        return {"cleared": user_id}
    try:
        user_id = await backend.resolve_assignee(who, team_id, project_id)
    except (ToolInputError, BackendError):
        # Nobody here has that name; someone who left may still have a part.
        found = find_owner(await backend.list_owners(project_id), who)
        if found is None:
            raise
        user_id = found["user_id"]
    row = await backend.set_owner(project_id, user_id, **change)
    if builds:
        met = await asyncio.to_thread(overlaps, await backend.list_owners(project_id))
        if mine := [o for o in met if user_id in (o["user_id"], o["inside_user_id"])]:
            return {**row, "overlaps": mine}
    return row
