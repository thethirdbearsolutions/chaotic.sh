"""Finding a ticket by what you remember of it (CHT-2566).

First the tickets that hold the query as it was typed, newest change first.
Then those that share enough of its words, best first: endings don't count
("paying" finds "pay"), whichever shares more of them comes first, and among
those that share as many, rare words and words in the title count for more. The words are in
`issue_search`, which triggers keep in step (migration 0081).
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

from oxyde import execute_raw

from app.enums import IssueStatus
from app.oxyde_models.issue import OxydeIssue

PHRASE, WORDS = "phrase", "words"

#: How many tickets that only share some words an answer may have, in all its pages.
MOST_LOOSE = 20
_MOST_WORDS = 12
_TITLE_WEIGHT = 3.0
_EXCERPT_WORDS = 24
_EXCERPT_CHARS = 160

# "ENG-12", "ENG-", "#12": whoever asks for a number wants that ticket or nothing.
_IDENTIFIER = re.compile(r"\s*#?([A-Za-z0-9]{2,10}-\d*|\d+)\s*")
_WORD = re.compile(r"[^\W_]+")
_COMMON = frozenset(
    "a an and are as at be been being but by can did do does for from had has have he her his i if in into is it its "
    "me my not of on or our she so some that the their them then there these they this those to too us was we were "
    "what when where which while who whoever will with would you your".split()
)
# "Signed out" and "logged out" are the same event. Only with "in" or "out"
# beside it: a log is also a file, and a sign is also a sign.
_ACCOUNT = re.compile(r"\b(?:sign|signed|signing|signs|log|logged|logging|logs)[\s-]+(in|on|out|off)\b|\b(?:sign|log)(in|out)s?\b")
_COMING = '("log" OR "sign") AND ("in" OR "on") OR "login" OR "signin"'
_GOING = '("log" OR "sign") AND ("out" OR "off") OR "logout" OR "signout"'


@dataclass(frozen=True)
class Found:
    issue: OxydeIssue
    match: str
    excerpt: str | None


def terms(query: str) -> list[str]:
    """One full-text expression for each word that counts, or none when only
    the query as typed will do. Every word is quoted, so nothing in it is
    FTS5's own syntax."""
    if _IDENTIFIER.fullmatch(query):
        return []
    text = unicodedata.normalize("NFC", query).lower()
    out: list[str] = []
    ways = ["".join(found) for found in _ACCOUNT.findall(text)]
    if ways:
        out = [_COMING if way in ("in", "on") else _GOING for way in dict.fromkeys(ways)]
        out = list(dict.fromkeys(out))
        text = _ACCOUNT.sub(" ", text)
    words = _WORD.findall(text)
    counting = [w for w in words if w not in _COMMON] or ([] if out else words)
    unfinished = words[-1] if words and re.search(r"[^\W_]$", text) else None
    for word in dict.fromkeys(counting):
        # The last one may still be being typed.
        out.append(f'"{word}"' + ("*" if word == unfinished and len(word) > 2 else ""))
    return out[:_MOST_WORDS]


def _phrase_excerpt(description: str | None, query: str) -> str | None:
    found = re.search(re.escape(query), description or "", re.I)
    if not found:
        return None
    start = description.rfind("\n", 0, found.start()) + 1
    end = description.find("\n", found.end())
    end = len(description) if end < 0 else end
    spare = max(0, _EXCERPT_CHARS - (found.end() - found.start())) // 2
    left, right = max(start, found.start() - spare), min(end, found.end() + spare)
    if left > start:  # not in the middle of a word
        space = description.find(" ", left, found.start())
        left = space + 1 if space >= 0 else left
    if right < end:
        space = description.rfind(" ", found.end(), right)
        right = space if space >= 0 else right
    return ("…" if left > start else "") + " ".join(description[left:right].split()) + ("…" if right < end else "")


async def search(
    team_id: str,
    query: str,
    skip: int = 0,
    limit: int = 50,
    project_id: str | None = None,
    statuses: list[IssueStatus] | None = None,
    loose: bool = False,
) -> list[Found]:
    """The tickets `query` finds in the team, or in one project of it; with
    `loose`, those that only share some of its words as well. `skip` and
    `limit` count through one list, the loose ones last."""
    scope, scope_params = ["p.team_id = ?"], [team_id]
    if project_id:
        scope.append("i.project_id = ?")
        scope_params.append(project_id)
    if statuses:
        scope.append(f"i.status IN ({', '.join('?' * len(statuses))})")
        scope_params.extend(s.name for s in statuses)
    where = " AND ".join(scope)
    phrase = "(i.title LIKE ? OR i.description LIKE ? OR i.identifier LIKE ?)"
    phrase_params = [f"%{query}%"] * 3

    # raw: a join along a plain id column, which the ORM knows no relation for
    rows = await execute_raw(
        f"SELECT i.id FROM issues i JOIN projects p ON i.project_id = p.id "
        f"WHERE {where} AND {phrase} ORDER BY i.updated_at DESC, i.id LIMIT ? OFFSET ?",
        [*scope_params, *phrase_params, limit, skip],
    )
    order = [r["id"] for r in rows]
    exact = set(order)

    excerpts: dict[str, str | None] = {}
    words = terms(query) if loose and len(order) < limit else []
    if words:
        before = 0  # how many of the loose ones earlier pages had
        if not order and skip:
            # raw: the same join along a plain id column
            counted = await execute_raw(
                f"SELECT COUNT(*) AS n FROM issues i JOIN projects p ON i.project_id = p.id WHERE {where} AND {phrase}",
                [*scope_params, *phrase_params],
            )
            before = max(0, skip - counted[0]["n"])
        room = min(limit - len(order), MOST_LOOSE - before)
        if room > 0:
            one = (f"SELECT rowid AS row, -bm25(issue_search, {_TITLE_WEIGHT}, 1.0) AS score "
                   "FROM issue_search WHERE issue_search MATCH ?")
            hits = " UNION ALL ".join([one] * len(words))
            # Half its words at least. What the caller may see is settled
            # here, before anything is counted or cut off.
            # raw: a full-text table, which the ORM can't query
            sharing = await execute_raw(
                f"WITH hits AS MATERIALIZED ({hits}) "
                f"SELECT i.id, r.id AS row FROM hits JOIN issue_search_rows r ON r.id = hits.row "
                f"JOIN issues i ON i.id = r.issue_id JOIN projects p ON i.project_id = p.id "
                f"WHERE {where} AND {phrase} IS NOT TRUE "
                f"GROUP BY i.id HAVING COUNT(*) * 2 >= ? "
                f"ORDER BY COUNT(*) DESC, SUM(hits.score) DESC, i.updated_at DESC, i.id LIMIT ? OFFSET ?",
                [*words, *scope_params, *phrase_params, len(words), room, before],
            )
            order += [r["id"] for r in sharing]
            excerpts = await _loose_excerpts({r["row"]: r["id"] for r in sharing}, words)
    if not order:
        return []

    issues = await OxydeIssue.objects.filter(id__in=order).join("creator").prefetch("labels").all()
    by_id = {i.id: i for i in issues}
    return [
        Found(by_id[i], PHRASE, _phrase_excerpt(by_id[i].description, query)) if i in exact
        else Found(by_id[i], WORDS, excerpts.get(i))
        for i in order if i in by_id
    ]


async def _loose_excerpts(ids: dict[int, str], words: list[str]) -> dict[str, str | None]:
    """The part of each description with the most of `words`; none where
    only the title has them."""
    if not ids:
        return {}
    # raw: a full-text table, which the ORM can't query
    rows = await execute_raw(
        f"SELECT rowid AS row, snippet(issue_search, 1, char(2), char(3), '…', {_EXCERPT_WORDS}) AS text "
        f"FROM issue_search WHERE issue_search MATCH ? AND rowid IN ({', '.join('?' * len(ids))})",
        [" OR ".join(f"({w})" for w in words), *ids],
    )
    # The marks say whether the description has any of them, and are not shown.
    return {
        ids[r["row"]]: " ".join(r["text"].replace("\x02", "").replace("\x03", "").split())
        for r in rows if r["text"] and "\x02" in r["text"]
    }
