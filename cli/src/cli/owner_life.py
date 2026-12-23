"""What a lasting owner reads on waking (CHT-2358): who it is and what
happened while it slept. It is the same owner after a night's sleep, not
someone taking over, so this is its own life read back to it.

Only reads. A part an older server cannot answer is named in
`unread_parts`; the rest is still read.
"""
from __future__ import annotations

import unicodedata

import httpx

from .blockers import Blockers, name_blockers
from .client import APIError
from .session_identity import _parse_time

CLOSED = "done,canceled"
#: Not its own tickets again: those are listed as such.
QUEUE = "owner=me assignee!=me status!=done,canceled"
#: More than this of anything is counted, not listed.
SHOWN = 20
#: Tickets whose blockers are read, one request each.
BLOCKERS_READ = 50
FILED_UNDER_AT_MOST = 100


def read(client, asleep_since: str | None, name: str | None = None) -> dict:
    """The owner's life, as `client` (already awake as it) sees it:

    - `me`: its name, tagline and bio;
    - `inbox`: its unread entries, what needs its review first, then newest first;
    - `epics` and `tickets`: what it has open, assigned to it;
    - `queue`: open tickets in its part of the project that somebody else, or
      nobody, has (CHT-2457);
    - `filed`: tickets filed under those epics since `asleep_since`,
      by anyone else (empty when that is not known);
    - `blockers`: its open tickets that something blocks or blocked, as
      `await issue ID --until-unblocked` answers (CHT-1249), so a wait
      that the owner slept through is answered here. `one_project_only`
      is true when its key cannot see a blocker in another project;
    - `documents`: what it wrote, last changed first;
    - `unread_parts`: what could not be read, and why. It is awake either
      way, so a failed read never undoes that.
    """
    try:
        me = client.get_me()
    except APIError as exc:
        nothing = {part: [] for part in ("inbox", "epics", "tickets", "queue", "filed", "blockers", "documents")}
        return {"me": {"name": name}, "asleep_since": asleep_since, **nothing, "unread_parts": {"profile": str(exc)}}
    scope = (
        {"project_id": me["agent_project_id"]} if me.get("agent_project_id") else {"team_id": me.get("agent_team_id")}
    )
    team_id, failed = me.get("agent_team_id"), {}

    def part(name, load):
        try:
            return load()
        except (APIError, httpx.HTTPError) as exc:
            failed[name] = str(exc) or type(exc).__name__
            return []

    mine = part("tickets", lambda: client.get_issues(
        **scope, assignee_id=me["id"], exclude_status=CLOSED, sort_by="updated", order="desc", limit=200))
    epics = [i for i in mine if i.get("issue_type") == "epic"]

    def filed():
        found, since = [], _parse_time(asleep_since)
        for epic in epics if since else ():
            children = client.get_issues(
                **scope, parent_id=epic["id"], sort_by="created", order="desc", limit=FILED_UNDER_AT_MOST)
            found += [
                {**c, "parent_identifier": epic["identifier"]} for c in children
                if _parse_time(c["created_at"]) > since and c.get("creator_id") != me["id"]
            ]
        return found

    def blockers():
        where = "assignee=me blocked_by!= status!=done,canceled type!=epic"
        found = client.query_issues(**scope, where=where, limit=BLOCKERS_READ)
        answers, why = [], None
        for issue in found["issues"]:
            state = Blockers(issue)
            try:
                state.look(issue, client.get_relations(issue["id"]))
            except (APIError, httpx.HTTPError) as exc:
                if getattr(exc, "status_code", None) == 404:
                    continue  # deleted since the query
                # Keep what was read; a server that fails is not asked 50 times.
                why = f"stopped at {issue['identifier']}: {exc or type(exc).__name__}"
                break
            answer = state.answer()
            for blocker in (*answer["done"], *answer["canceled"]):
                del blocker["while_waiting"]  # there was no wait
            answers.append({**answer, "one_project_only": bool(me.get("agent_project_id"))})
        total = found.get("total") or 0
        if why is None and total > len(found["issues"]):
            why = f"read {len(found['issues'])} of {total} tickets"
        if why:
            failed["blockers"] = f"{why}. The whole list: `chaotic issue list --where '{where}'`"
        return answers

    def queue():
        try:
            return client.query_issues(**scope, where=QUEUE, order="-priority", limit=200)["issues"]
        except APIError as exc:
            if exc.status_code == 400:  # An older server does not know the field, and has no queue.
                return []
            raise

    # Asked for apart, so that a long inbox cannot hide one. An older
    # server does not know the kind, and has none.
    try:
        reviews = client.get_inbox(team_id, unread=True, kind=["part_review"])
    except (APIError, httpx.HTTPError) as exc:
        reviews = []
        if getattr(exc, "status_code", None) != 422:
            failed["reviews"] = str(exc)
    asked = {e["id"] for e in reviews}

    documents = part("documents", lambda: client.get_documents(
        team_id, project_id=me.get("agent_project_id"), limit=200))
    return {
        "me": {k: me.get(k) for k in ("id", "name", "pronouns", "tagline", "bio", "agent_team_id")},
        "asleep_since": asleep_since,
        # What needs their review comes first (CHT-2455); the rest stay newest first.
        "inbox": reviews + sorted(
            (e for e in part("inbox", lambda: client.get_inbox(team_id, unread=True)) if e["id"] not in asked),
            key=lambda e: e.get("kind") != "part_review"),
        "epics": epics,
        "tickets": [i for i in mine if i.get("issue_type") != "epic"],
        "queue": part("queue", queue),
        "filed": part("filed", filed),
        "blockers": part("blockers", blockers),
        "documents": sorted(
            (d for d in documents if d.get("author_id") == me["id"]), key=lambda d: d["updated_at"], reverse=True),
        "unread_parts": failed,
    }


def _alike(name: str) -> str:
    """How the server compares names, near enough: spaces, invisible
    characters, width and case do not count."""
    folded = unicodedata.normalize("NFKC", name)
    return "".join("".join(c for c in folded if unicodedata.category(c) != "Cf").split()).casefold()


def same_name(client, me: dict) -> list[dict]:
    """The other agents on the team who are here (active, not idle) with
    this owner's name, as {id, handle}, for a new owner to be told of:
    none of them can then be named by the plain name (CHT-2408). Best effort: [] when it cannot be read."""
    if not me.get("name") or not me.get("agent_team_id"):
        return []
    try:
        agents = client.get_team_agents(me["agent_team_id"])
    except (APIError, httpx.HTTPError):
        return []
    return [
        {"id": a["id"], "handle": a.get("mention_handle")} for a in agents
        if a["id"] != me.get("id") and a.get("is_active", True) and not a.get("idle") and _alike(a["name"]) == _alike(me["name"])
    ]


def summary(life: dict) -> dict:
    """`life` for --json: the fields worth reading, not whole rows."""
    def ticket(i):
        return {k: i.get(k) for k in ("identifier", "title", "status", "priority", "parent_identifier") if i.get(k)}

    return {
        **life,
        "inbox": [
            {k: e.get(k) for k in ("id", "kind", "title", "body", "issue_identifier", "source_user_name", "created_at")}
            for e in life["inbox"]
        ],
        **{part: [ticket(i) for i in life[part]] for part in ("epics", "tickets", "queue", "filed")},
        "documents": [{k: d.get(k) for k in ("id", "title", "updated_at")} for d in life["documents"]],
    }


def lines(life: dict) -> list[str]:
    """`life` as plain text, sections with nothing in them left out."""
    me, out = life["me"], []
    if me.get("tagline"):
        out.append(me["tagline"])
    if me.get("bio"):
        out += ["", me["bio"].strip()]
    elif not me.get("tagline") and "profile" not in life["unread_parts"]:
        out.append("You have not written a bio yet: `chaotic auth profile --bio ...` tells the next waking who you are.")

    def section(title, rows, line, more):
        if rows:
            out.extend(["", f"{title} ({len(rows)}):", *(f"  {line(r)}" for r in rows[:SHOWN])])
            if len(rows) > SHOWN:
                out.append(f"  and {len(rows) - SHOWN} more: `{more}`")

    def ticket(i):
        return f"{i['identifier']}  {i['title']}  [{i['status']}]"

    section("Unread in your inbox", life["inbox"], lambda e: e["title"], "chaotic inbox --unread")
    section("Your epics", life["epics"], ticket, "chaotic issue mine")
    section(
        "Filed under them while you slept", life["filed"],
        lambda i: f"{i['identifier']}  {i['title']}  (under {i['parent_identifier']})", "chaotic issue list --parent <epic>",
    )
    section("Your open tickets", life["tickets"], ticket, "chaotic issue mine")
    section(
        "In your part of the project, not assigned to you", life["queue"],
        lambda i: ticket(i) + (f"  {i['assignee_name']} has it" if i.get("assignee_name") else ""),
        f"chaotic issue list --all-projects --where '{QUEUE}'",
    )
    section(
        "Nothing is in the way of these any more", [b for b in life["blockers"] if b["unblocked"]],
        lambda b: f"{b['issue_identifier']}  " + "; ".join(
            f"{said}: {name_blockers(b[status])}"
            for status, said in (("done", "done"), ("canceled", "canceled, not done")) if b[status]
        ), "chaotic issue mine",
    )
    section(
        "Waiting on other tickets", [b for b in life["blockers"] if not b["unblocked"]],
        lambda b: f"{b['issue_identifier']}  waits on {name_blockers(b['still_open'], status=True)}", "chaotic issue mine",
    )
    if any(b["one_project_only"] for b in life["blockers"]):
        out += ["", "Your key sees one project only: a blocker in another project does not show above."]
    section("Documents you wrote", life["documents"], lambda d: f"{d['title']}  {d['id']}", "chaotic doc list")
    for part, why in life["unread_parts"].items():
        out += ["", f"Could not read all of your {part}: {why}" if life.get(part) else f"Could not read your {part}: {why}"]
    # Titles and bios are other people's text: no control characters reach
    # the terminal.
    return ["".join(c for c in line if c == "\n" or unicodedata.category(c) != "Cc") for line in out]
