"""Who looks after what in a project (CHT-2454)."""
from __future__ import annotations

from typing import Annotated

from pydantic import Field

from ..backend import Backend
from ..constants import TEAM_FIELD_DESC
from ..errors import ToolInputError
from ..owners import find_owner, for_paths, overlaps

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
    inside another builder's: the more specific one has the file, unless
    `shared`, when both named the same path and one should let go.
    """
    project_id, _ = await backend.resolve_project(project, team)
    owners = await backend.list_owners(project_id)
    return {"owners": owners, "overlaps": overlaps(owners)}


async def owner_for(
    backend: Backend,
    paths: Annotated[
        list[str],
        Field(description="Files from the top of the repository, such as the output of "
                          "`git diff --name-only main...HEAD`.", min_length=1, max_length=5000),
    ],
    project: Annotated[str | None, Field(description=PROJECT)] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Say who looks after these files: whose part you are in, before or
    after you change it.

    `builds` and `reviews` have a row for each owner with their files.
    `nobody` lists files no one builds, and `shared` files that two
    builders claim equally. Tells nobody and changes nothing.
    """
    project_id, _ = await backend.resolve_project(project, team)
    return for_paths(await backend.list_owners(project_id), [p.strip().removeprefix("./") for p in paths])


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
    `{"cleared": <user id>}`.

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
    return await backend.set_owner(project_id, await backend.resolve_assignee(who, team_id, project_id), **change)
