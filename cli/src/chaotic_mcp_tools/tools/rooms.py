"""One tool for rooms: the conversations a crew settles things in (CHT-2655).

Opening and ending a room stay on the command line.
"""
from __future__ import annotations

import contextlib
from datetime import datetime
from typing import Annotated

from pydantic import Field

from ..backend import Backend
from ..constants import TEAM_FIELD_DESC
from ..errors import BackendError, ToolInputError, TransportError, backend_error_payload
from ..names import told_apart_in
from ..shapes import as_time, listing

# The most comments one answer holds.
MOST = 50
_PAGE = 100


async def room(
    backend: Backend,
    room: Annotated[str | None, Field(description="Room id. Omit to list the open rooms.")] = None,
    say: Annotated[str | None, Field(description="Markdown to post; brings you in.")] = None,
    after: Annotated[str | None, Field(description="`after` from your last answer: only what was said since.")] = None,
    leave: Annotated[bool, Field(description="Leave, after any `say`. Sessions on one connector leave together.")] = False,
    project: Annotated[str | None, Field(description="Whose rooms to list. Default: the current project.")] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Read, or talk in, a room where a crew settles something, like a limbo.

    Reading doesn't bring you in: `you_are_in` says if you are. Nothing
    tells you of new comments, so look again with `after`. `earlier`: older
    comments not shown (all of them: `opened_at` as `after`); `more`: newer
    ones, call again. Anyone not in the room hears only an @mention.
    """
    if room is None:
        if say is not None or after is not None or leave:
            raise ToolInputError("Pass `room` too: which room? Without arguments this lists the open ones.")
        project_id, _ = await backend.resolve_project(project, team)
        me = await backend.me_id()
        rooms = await backend.list_rooms(project_id, limit=MOST + 1)
        return listing("rooms", [_shown(r, me, told_apart_in(r)) for r in rooms], MOST, (), True)
    room = room.strip()
    if not room:
        raise ToolInputError("`room` is blank. Omit it to list the open rooms.")
    if say is not None and not say.strip():
        raise ToolInputError("`say` is blank.")
    since = _time(after) if after is not None else None

    me = await backend.me_id()
    found = await backend.get_room(room)
    # Read before anything is written, so a failed read has said nothing.
    read, seen = ({}, []) if leave and say is None and since is None else await _read(backend, found, since)
    said = {}
    if say is not None:
        was_in = _is_in(found, me)
        found = await backend.join_room(room)
        try:
            comment = await backend.create_document_comment(room, say)
        except BackendError:
            if not was_in:  # refused, so nothing is to have changed
                with contextlib.suppress(BackendError, TransportError):  # the refusal is what to tell
                    await backend.leave_room(room)
            raise
        said = {"said_id": comment["id"], "warnings": list(comment.get("warnings") or [])}
        found = {**found, "said": found["said"] + 1, "last_said_at": comment["created_at"]}
    if leave:
        try:
            left = await backend.leave_room(room)
        except (BackendError, TransportError) as e:
            if not said:
                raise
            why = backend_error_payload(e)["message"] if isinstance(e, BackendError) else str(e)
            said["warnings"].append(
                f"Your comment is posted, but you may still be in the room. To leave, call with `leave` alone. Why it failed: {why}")
        else:
            found = left
    if said and not said["warnings"]:
        del said["warnings"]
    # One set of names for the whole answer, so it says one thing of each.
    names = told_apart_in(found, seen)
    if read:
        read["comments"] = [_said(c, names) for c in read["comments"]]
    return {**_shown(found, me, names, about=after is None and say is None and not leave), "opened_at": found["opened_at"], **said, **read}


def _is_in(found: dict, me: str) -> bool:
    return any(p["here"] and p["user_id"] == me for p in found["people"])


def _shown(found: dict, me: str, names: dict[str, str], about: bool = False) -> dict:
    people = found["people"]
    out = {
        "id": found["id"], "reason": found["reason"], "you_are_in": _is_in(found, me),
        "here": [names.get(p["user_id"], "Deleted user") for p in people if p["here"]],
        "called": [names.get(p["user_id"], "Deleted user") for p in people if p["wanted"] and not p.get("joined_at")],
        "comment_count": found["said"], "last_said_at": found.get("last_said_at"),
    }
    if about:
        out |= {"about": found.get("about"), "url": found.get("url")}
    if found.get("ended_at"):
        out |= {"ended_at": found["ended_at"], "outcome": found.get("outcome")}
    return out


def _time(value: str) -> datetime:
    try:
        return as_time(value)
    except ValueError:
        raise ToolInputError(
            f"`after` is a time, as an earlier answer gave it, not '{value}'. Omit it for the latest comments."
        ) from None


async def _read(backend: Backend, found: dict, since: datetime | None) -> tuple[dict, list[dict]]:
    """The room's latest comments, or the first ones since a time; and
    every one that was fetched, for whose names it may show.

    By time, not by how many were read: a comment deleted since would move
    a count. The server stamps each while it holds the writer's lock, so
    none turns up later with an earlier time.

    The caller's own are among them: every session on one connector has the
    same account, so "not mine" would hide them from each other.
    """
    if since is None:
        skip = max(0, found["said"] - MOST)
        rows = (await backend.list_document_comments(found["id"], skip=skip, limit=_PAGE))[:MOST]
        return {
            "comments": rows, **({"earlier": skip} if skip else {}),
            "after": rows[-1]["created_at"] if rows else found["opened_at"],
        }, rows
    new, seen, end = {}, [], found["said"]
    while end > 0:
        start = max(0, end - _PAGE)
        page = await backend.list_document_comments(found["id"], skip=start, limit=_PAGE)
        seen += page
        new.update((c["id"], c) for c in page if _time(c["created_at"]) > since)
        if any(_time(c["created_at"]) <= since for c in page):
            break
        end = start
    rows = sorted(new.values(), key=lambda c: _time(c["created_at"]))
    shown = rows[:MOST]
    more = len(rows) - len(shown)
    return {
        "comments": shown, **({"more": more} if more else {}),
        # Not `after` again: a mistyped one, far ahead, would hide all that comes.
        "after": shown[-1]["created_at"] if shown else found.get("last_said_at") or found["opened_at"],
    }, seen


def _said(c: dict, names: dict[str, str]) -> dict:
    return {
        "id": c.get("id"), "author_name": names.get(c.get("author_id")) or c.get("author_name"),
        "content": c.get("content"), "created_at": c.get("created_at"),
    }
