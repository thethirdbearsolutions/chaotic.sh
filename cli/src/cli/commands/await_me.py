"""`chaotic await me`: one wait for everything that is yours (CHT-2634).

The other waits watch one ticket, one document or a whole project's feed,
so a session parked on its own ticket never hears a mention elsewhere, or
that its project went into limbo. This one watches the caller's inbox, the
state of a project's sprint, and the rooms the caller is in (CHT-2628).

It says each thing once per session. What this session has been told is
kept beside its keys (`sessions_dir`), so what happens between two waits
is reported by the next one, and running it again never repeats an old
answer. It is marked as told only after it has been printed.
"""
from __future__ import annotations

import hashlib
import json
import os
import random
import sys
from datetime import timedelta

import click
import httpx

from . import await_cmd as a, await_events as events, await_poll as waiting
from chaotic_mcp_tools.limbo import ONE_ANSWER, one_line as _plain, who_may_answer
from chaotic_mcp_tools.names import told_apart_in

from .. import session_identity
from ..client import APIError

INTERVAL = 10.0
"""Seconds between looks. Each is three small requests or so, and a whole
crew waits at once, so slower than the 5 s of the one-ticket wait."""

#: Notices that wait quietly until someone looks (the server's
#: `services/notices.py`). A kind this CLI does not know wakes.
QUIET = frozenset({"part_changed", "part_review", "agent_status", "push_device_added"})

_LIMIT = 200
_SAID = 2000
"""Characters shown of what somebody said in a room; --json has it all."""
_OVERLAP = timedelta(seconds=60)
"""Entries this much older than the newest one told are compared by id, not
by time: two written together can arrive out of order."""


# -- what this session has been told ----------------------------------------

def _told_path(me_id: str, api_url: str, team_id: str | None):
    slot = "\n".join((session_identity.session_tag(), api_url, me_id, team_id or ""))
    return session_identity.sessions_dir() / f"{hashlib.sha256(slot.encode()).hexdigest()[:16]}.told.json"


def _load(path) -> dict:
    told = session_identity.read_cache(path) or {}
    return {
        "inbox": told["inbox"] if isinstance(told.get("inbox"), dict) else None,
        "sprints": told["sprints"] if isinstance(told.get("sprints"), dict) else {},
        "rooms": told["rooms"] if isinstance(told.get("rooms"), dict) else {},
    }


def _joined(file: dict, told: dict, projects) -> dict:
    """`told` added to what the file says. Only `projects`, the ones this
    wait watches, have their sprint changed."""
    return {
        "inbox": _merged(file["inbox"], told["inbox"]),
        "sprints": {**file["sprints"], **{p: told["sprints"][p] for p in projects if p in told["sprints"]}},
        "rooms": {**file["rooms"], **{
            r: {**now, "mark": _merged((file["rooms"].get(r) or {}).get("mark"), now["mark"])}
            for r, now in told.get("rooms", {}).items()
        }},
    }


def _save(path, told: dict, projects: list[str] = (), warn: bool = True) -> bool:
    """Add what was just told to what the file says now: another wait of
    this session may have written since it was read. False when it could
    not be written."""
    try:
        session_identity._ensure_dir()
        with session_identity._locked(path):
            session_identity.write_cache(path, _joined(_load(path), told, projects))
    except (OSError, session_identity.SessionIdentityError) as exc:
        if warn:
            waiting._stderr(
                f"await: could not remember what you were told ({exc}), so the next wait may repeat it, "
                "or miss what comes in between"
            )
        return False
    return True


def _entry_key(entry: dict) -> str:
    # With its time, so that old ones can be forgotten.
    return f"{entry['id']} {entry['created_at']}"


def _merged(one: dict | None, other: dict | None) -> dict | None:
    """Everything either mark says was told."""
    if not one or not other:
        return one or other
    until = max((m["until"] for m in (one, other) if m.get("until")), key=events._parse_event_dt, default=None)
    if until is None:
        return {"until": None, "seen": []}
    floor = events._parse_event_dt(until) - _OVERLAP
    return {"until": until, "seen": sorted(
        k for k in {*one.get("seen", ()), *other.get("seen", ())}
        if (at := events._parse_event_dt(k.rpartition(" ")[2])) and at >= floor
    )}


def _inbox_mark(entries: list[dict], before: dict | None = None) -> dict:
    """How far the inbox has been told once its unread `entries` are."""
    until = max((e["created_at"] for e in entries), key=events._parse_event_dt, default=None)
    here = {"until": until, "seen": [_entry_key(e) for e in entries]}
    return _merged(here, before or {"until": None, "seen": []})


def _new_entries(entries: list[dict], mark: dict) -> list[dict]:
    """Oldest first. With no `until`, nothing was unread then, so all of it is new."""
    until = events._parse_event_dt(mark["until"]) if mark.get("until") else None
    seen = set(mark.get("seen", ()))
    new = [
        e for e in entries
        if e.get("kind") not in QUIET and _entry_key(e) not in seen
        and (until is None or events._parse_event_dt(e["created_at"]) >= until - _OVERLAP)
    ]
    return sorted(new, key=lambda e: events._parse_event_dt(e["created_at"]))


def remember_waking(me_id: str, api_url: str, team_id: str | None, inbox: list[dict]) -> None:
    """`chaotic wake` just showed `inbox` (every unread entry), so the first
    wait starts after it, and misses nothing that came in between."""
    _save(_told_path(me_id, api_url, team_id), {"inbox": _inbox_mark(inbox), "sprints": {}, "rooms": {}})


def remember_room(me_id: str, api_url: str, room: dict, comments: list[dict] | None) -> None:
    """This session came into `room` and was shown `comments`, so a wait
    goes on from there. None: it was shown nothing, only came in."""
    path, now = _told_path(me_id, api_url, room["team_id"]), _room_mark(room, comments or [])
    if comments is None:
        if (_load(path)["rooms"].get(room["id"]) or {}).get("in"):
            return
        if room["said"]:
            now.update(said=None, last=None)  # so the next wait looks
    _save(path, {"inbox": None, "sprints": {}, "rooms": {room["id"]: now}})


# -- looking ----------------------------------------------------------------

def _sprint_news(project_id: str, told: dict) -> tuple[dict | None, dict]:
    """What to say about a project's sprint, and what will have been told.
    `told` is empty the first time, when only a limbo is news."""
    sprint = a._client().get_current_sprint(project_id)
    now = {"sprint": sprint["id"], "limbo": bool(sprint.get("limbo"))}
    news = {"project_id": project_id, "sprint_id": sprint["id"], "sprint_name": sprint.get("name")}
    if now["limbo"]:
        if told == now:
            return None, now
        pending = a._client().get_limbo_status(project_id)
        if not pending.get("in_limbo"):
            # It ended between the two requests: the next look says what opened.
            return None, told
        rituals = pending.get("pending_rituals") or []
        return {
            **news, "event": "limbo",
            "to_attest": [r["name"] for r in rituals if not r.get("attestation")],
            "who_may_answer": {r["name"]: who_may_answer(r.get("approval_mode")) for r in rituals if not r.get("attestation")},
            "claimed": {r["name"]: (r["claim"].get("user") or {}).get("name") for r in rituals if r.get("claim")},
            "awaiting_approval": [r["name"] for r in rituals if r.get("attestation")],
            "room_id": pending.get("room_id"),
        }, now
    if told and told.get("sprint") != sprint["id"]:
        return {**news, "event": "sprint_opened"}, now
    return None, now


def _room_mark(room: dict, comments: list[dict], before: dict | None = None) -> dict:
    return {
        "in": room["ended_at"] is None, "said": room["said"], "last": room["last_said_at"],
        "mark": _inbox_mark(comments, before),
    }


def _comments_since(room: dict, mark: dict, whole: bool) -> tuple[list[dict], int]:
    """The room's comments back to where `mark` stops, and how many older
    ones were left out: with nothing told yet, one page is enough, unless
    they want the `whole` of it."""
    floor = events._parse_event_dt(mark["until"]) - _OVERLAP if mark.get("until") else None
    found, end = {}, room["said"]
    while end > 0:
        start = max(0, end - _LIMIT)
        # The newest page asks for a full one: more may have been said by now.
        page = a._client().get_document_comments(room["id"], skip=start, limit=_LIMIT if end == room["said"] else end - start)
        found.update((c["id"], c) for c in page)
        end = start
        if any(events._parse_event_dt(c["created_at"]) < floor for c in page) if floor else not whole:
            break
    return list(found.values()), end if floor is None else 0


def _said_in_rooms(entry: dict, rooms: list[dict], told: dict) -> bool:
    """Whether an inbox entry is the @mention in a comment that this answer,
    or one before it, tells as said in a room. A server that does not say
    which comment has it told twice: better than not at all."""
    comment_id = entry.get("comment_id")
    if entry.get("kind") != "mention" or not comment_id:
        return False
    said = {c["id"] for r in rooms for c in r["comments"]}
    seen = ((told.get(entry.get("document_id")) or {}).get("mark") or {}).get("seen", ())
    return comment_id in said or comment_id in {k.partition(" ")[0] for k in seen}


def _room_news(me_id: str, team_id: str, told: dict) -> tuple[list[dict], dict]:
    """What others said in the rooms the caller is in, and in those that
    ended since the last look; and what will have been told."""
    try:
        # Another team's are for the wait on that team, which keeps its own file.
        rooms = [r for r in a._client().get_my_rooms() if r["team_id"] == team_id]
    except APIError as exc:
        # A server from before there were rooms, or a key that may not ask.
        if exc.status_code in (403, 404):
            return [], {}
        raise
    listed = {r["id"] for r in rooms}
    after, news = {}, []
    for room_id, was in told.items():
        if was.get("in") and room_id not in listed:
            try:
                room = a._client().get_room(room_id)
            except APIError as exc:
                if exc.status_code != 404:
                    raise
                room = None
            if room and room["ended_at"]:
                rooms.append(room)
            else:  # they left, or it is gone
                after[room_id] = {**was, "in": False}
    for room in rooms:
        was = told.get(room["id"]) or {}
        if was.get("in") and (was.get("said"), was.get("last")) == (room["said"], room["last_said_at"]):
            if room["ended_at"] is None:
                continue
        mark = was.get("mark") or {"until": None, "seen": []}
        try:
            # They were in it while it was empty: all of it is new to them.
            whole = bool(was.get("in")) and was.get("said") == 0
            comments, earlier = _comments_since(room, mark, whole)
        except APIError as exc:
            if exc.status_code != 404:
                raise
            continue  # it went since it was listed: the next look finds it gone
        new = [c for c in _new_entries(comments, mark) if c.get("author_id") != me_id]
        after[room["id"]] = _room_mark(room, comments, mark)
        if new:
            names = told_apart_in(room, comments)
            news.append({
                "room_id": room["id"], "reason": room["reason"], "ended": room["ended_at"] is not None, "earlier": earlier,
                "comments": [
                    {"id": c["id"], "author_name": names.get(c.get("author_id")) or c.get("author_name"),
                     "content": c.get("content"), "created_at": c["created_at"]} for c in new
                ],
            })
    return news, after


def _unread(team_id: str) -> list[dict]:
    return a._client().get_inbox(team_id, unread=True, limit=_LIMIT)


def _look(
    entries: list[dict], me_id: str, team_id: str, projects: list[str], listening_on: str | None, told: dict,
) -> tuple[dict, dict]:
    """The news, given the unread `entries`, and what will have been told
    once it is said."""
    new, mark = _new_entries(entries, told["inbox"]), _inbox_mark(entries, told["inbox"])
    sprints, after, rooms, rooms_after = [], dict(told["sprints"]), [], {}
    try:
        for project_id in projects:
            news, now = _sprint_news(project_id, after.get(project_id) or {})
            after[project_id] = now
            if news:
                sprints.append(news)
        # Last: a room is no reason to miss a limbo.
        rooms, rooms_after = _room_news(me_id, team_id, told["rooms"])
        new = [e for e in new if not _said_in_rooms(e, rooms, {**told["rooms"], **rooms_after})]
    except (APIError, httpx.HTTPError):
        # What is already known is said first; the next wait fails on this.
        if not new and not sprints and not rooms:
            raise
    # A poll of the feed is how the server knows who is listening
    # (CHT-2252). News doesn't wait on that, nor does a wait end because the
    # server was busy; but a refusal does end it: the inbox of a team that
    # is not the caller's is just empty, and this is what says so.
    try:
        a._client().get_team_activities(
            team_id=team_id, skip=0, limit=1, project_id=listening_on, since=events._now_utc().isoformat(), for_me=True)
    except (APIError, httpx.HTTPError) as exc:
        if not (new or sprints or rooms or waiting._is_transient(exc)):
            raise
    return (
        {"inbox": new, "sprints": sprints, "rooms": rooms},
        {"inbox": mark, "sprints": after, "rooms": {**told["rooms"], **rooms_after}},
    )


# -- saying -----------------------------------------------------------------

def _lines(news: dict) -> list[str]:
    out = []
    for e in news["inbox"]:
        out.append(_plain(e.get("title")))
        if e.get("body"):
            body = _plain(e["body"])
            out.append(f"  {body[:300]}{'…' if len(body) > 300 else ''}")
    if news["inbox"]:
        out.append("Your inbox: `chaotic inbox --unread`.")
    for s in news["sprints"]:
        name = _plain(s["sprint_name"]) or "The sprint"
        if s["event"] == "sprint_opened":
            out.append(f"{name} is open: tickets can be started and closed again.")
            continue
        out.append(f"{name} is in limbo: nothing can be started or closed until its rituals are done.")
        if s["to_attest"]:
            held = s.get("claimed") or {}
            who = s.get("who_may_answer") or {}
            for n in s["to_attest"]:
                has = f"; {_plain(held[n]) or 'someone'} has it" if n in held else ""
                out.append(f"  {_plain(n)}: {who.get(n, 'not answered yet')}{has}.")
            out.append(
                f"  {ONE_ANSWER} "
                "`chaotic ritual pending` has what they ask; `chaotic ritual claim NAME` says you are answering one."
            )
        if s["awaiting_approval"]:
            out.append(f"  Attested, waiting for approval: {', '.join(map(_plain, s['awaiting_approval']))}.")
        if s.get("room_id"):
            out.append(f"  The crew is settling it in a room: `chaotic room join {s['room_id']}`.")
    for room in news["rooms"]:
        out.append(f"In the room \"{_plain(room['reason'])}\" ({room['room_id']}):")
        if room["earlier"]:
            out.append(f"  ({room['earlier']} earlier comments are on its page.)")
        for c in room["comments"]:
            said = _plain(c["content"])
            out.append(f"  {_plain(c['author_name']) or 'Chaotic'}: {said[:_SAID]}{'…' if len(said) > _SAID else ''}")
        if not room["ended"]:
            out.append(f"  Answer with `chaotic room say {room['room_id']} \"...\"`.")
    return out


# -- waiting ----------------------------------------------------------------

def _still(owner: str | None) -> None:
    """Stop if this session became someone else, rather than go on
    listening under another name."""
    now = session_identity.current_owner()
    if now != owner:
        waiting._stderr(
            f"await: this session is now {now or 'nobody in particular'}, not "
            f"{owner or 'who it was'}. Run `chaotic await me` again to listen as who you are now."
        )
        raise SystemExit(1)


def _wait(me_id, team_id, projects, listening_on, path, owner) -> tuple[dict, dict] | None:
    """The news and what it makes told, or None at the deadline. Looks at
    least once."""
    deadline, backoff_idx = waiting._deadline(), 0
    unsaved = None  # what the file should say, while it cannot be written

    def remember(told):
        nonlocal unsaved
        unsaved = None if _save(path, told, projects, warn=unsaved is None) else told

    while True:
        _still(owner)
        told = _load(path)  # each time: another wait of this session may have said something
        if unsaved:
            told = _joined(told, unsaved, projects)
        try:
            entries = _unread(team_id)
            if told["inbox"] is None:
                # This session's first wait: from now on. Kept before the
                # rest is asked, which can fail while a mention arrives.
                told["inbox"] = _inbox_mark(entries)
                _still(owner)
                remember(told)
            news, after = _look(entries, me_id, team_id, projects, listening_on, told)
        except Exception as exc:  # noqa: BLE001 - re-raised unless transient
            if not waiting._is_transient(exc):
                raise
            wait = waiting._backoff_wait(backoff_idx, deadline)
            backoff_idx += 1
            waiting._stderr(f"await: transient error ({type(exc).__name__}); retrying in {wait:.0f}s")
        else:
            _still(owner)  # else this may be another owner's inbox
            backoff_idx = max(0, backoff_idx - 1)
            if any(news.values()):
                return news, after
            if after != told:
                remember(after)
            # Jittered, so a crew parked at once does not look at once.
            wait = INTERVAL * random.uniform(0.75, 1.25)
        if deadline is not None:
            left = deadline - waiting.time.time()
            if left <= 0:
                return None
            wait = min(wait, left)
        waiting.time.sleep(wait)


def _projects(named: tuple[str, ...]) -> list[str]:
    """The projects whose sprint to watch: those named, else the one any
    other command would use, else none."""
    if named:
        return list(dict.fromkeys(a._resolve_project_arg(p) for p in named))
    m = a._main()
    try:
        return [waiting._retrying(lambda: m.need_project("No current project."), "choosing the project")]
    except click.ClickException as exc:
        if getattr(exc, "error_code", None) not in a._NOTHING_CHOSEN:
            raise
        waiting._stderr("await: no current project, so only your inbox is watched. Name one with --project to hear about its sprint.")
        return []


def register(await_):
    @await_.command("me")
    @click.option("--project", "named", multiple=True,
                  help="Project whose sprint to watch (defaults to the current project). Repeat it for several.")
    @a._json_option
    @a._timeout_option
    @a._starts_the_clock
    def await_me(named, json_output, timeout_spec):
        """Wait for anything that is yours, on any ticket.

        Wakes when something reaches your inbox (an @mention, an
        assignment, a review), when the project's sprint goes into limbo,
        and when its next sprint opens. In a room you have joined
        (`chaotic room`), it wakes on whatever the others say. Changes to files you look after
        wait quietly in the inbox.

        Each thing is said once, and what happens between two waits is
        said by the next one: run it again after exit 0 or 124. After
        exit 1, do what the message says first.

        \b
        Example:
          chaotic await me --timeout 25m --json

        A comment that @mentions nobody does not reach your inbox. To hear
        those too on a ticket used as a channel, wait on that ticket with
        `chaotic await issue ID --for-me`.
        """
        with waiting._clean_exits():
            try:
                owner = session_identity.current_owner()
                team_id = a._require_current_team()
                projects = _projects(named)
                if not os.environ.get(session_identity.SESSION_ENV, "").strip():
                    waiting._stderr(
                        f"await: {session_identity.SESSION_ENV} is not set, so every `await me` with this key on this "
                        "machine counts as one session: what one of them is told, the others are not."
                    )
                me = waiting._retrying(lambda: a._client().get_me(), "resolving the current user")
                if (its_team := me.get("agent_team_id")) and its_team != team_id:
                    waiting._stderr(
                        "await: the current team is not the one this key belongs to, so nothing would ever reach you. "
                        "Choose it with `chaotic team use`."
                    )
                    raise SystemExit(1)
                # Only a key confined to a project is refused the team's feed.
                listening_on = me.get("agent_project_id") or (projects[0] if len(projects) == 1 else None)
                path = _told_path(me["id"], a._main().get_api_url(), team_id)
                found = _wait(me["id"], team_id, projects, listening_on, path, owner)
            except (click.ClickException, session_identity.SessionIdentityError) as exc:
                waiting._stderr(f"await: {exc.format_message() if isinstance(exc, click.ClickException) else exc}")
                raise SystemExit(1) from exc
            if found is None:
                waiting._stderr("await: timeout")
                raise SystemExit(124)
            news, told = found
            if json_output:
                sys.stdout.write(json.dumps(news, default=str) + "\n")
            else:
                sys.stdout.write("\n".join(_lines(news)) + "\n")
            sys.stdout.flush()
            _save(path, told, projects)
        raise SystemExit(0)
