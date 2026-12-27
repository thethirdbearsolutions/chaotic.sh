"""Finding a ticket by what you remember of it (CHT-2566).

First the tickets that hold the query as it was typed, newest change first.
Then those that share enough of its words, best first: endings don't count
("paying" finds "pay"), whichever shares more of them comes first, and among
those that share as many, rare words and words in the title count for more. The words are in
`issue_search`, which triggers keep in step (migration 0083).
"""
from __future__ import annotations

import re
import unicodedata
import uuid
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
# "Signed out" and "logged out" are the same event, and so are the two "in"s.
# Only with the "in" or "out" beside it, in the query and in the ticket: a log
# is also a file, and a sign is also a sign. "Log the customer out" is near enough.
_ACCOUNT = re.compile(r"\b(?:sign|signed|signing|signs|log|logged|logging|logs)[\s-]+(in|on|out|off)\b|\b(?:sign|log)(in|out)s?\b")
_COMING = '"log in" OR "sign in" OR "log on" OR "sign on" OR "login" OR "signin"'
_GOING = 'NEAR("log" "out", 2) OR NEAR("sign" "out", 2) OR "log off" OR "sign off" OR "logout" OR "signout"'
# What the full-text table may cut off a word. What's left of "used" would
# begin "user" as well.
_ENDING = re.compile(r"(?:s|e|y|ed|er|al|ic|ing|ion|ive|ful|ment|ness)$")
# Not shown: they'd move the cursor, or turn the text around.
_CONTROL = re.compile("[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]")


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
    seen = set()
    for word in counting:
        # "Lamp" and "lamps" are one word.
        root = re.sub(r"(?:ing|ed|es|s|e)$", "", word) if len(word) > 4 else word
        if root in seen or word in seen:
            continue
        seen |= {root, word}
        # The last one may still be being typed.
        out.append(f'"{word}"' + ("*" if word == unfinished and len(word) > 2 and not _ENDING.search(word) else ""))
    return out[:_MOST_WORDS]


def _cut(text: str, at: int, end: int) -> str:
    """`text` around what's between `at` and `end`, on one line and not in
    the middle of a word where that can be helped."""
    spare = max(0, _EXCERPT_CHARS - (end - at)) // 2
    left, right = max(0, at - spare), min(len(text), end + spare, at + 2 * _EXCERPT_CHARS)
    if left > 0:
        space = text.find(" ", left, at)
        left = space + 1 if space >= 0 else left
    if right < len(text):
        space = text.rfind(" ", end, right)
        right = space if space >= 0 else right
    shown = " ".join(_CONTROL.sub("", text[left:right]).split())
    return ("…" if left > 0 and not shown.startswith("…") else "") + shown + ("…" if right < len(text) and not shown.endswith("…") else "")


def _phrase_excerpt(description: str | None, query: str) -> str | None:
    """The line that has the query as typed."""
    found = re.search(re.escape(query), description or "", re.I)
    if not found:
        return None
    start = description.rfind("\n", 0, found.start()) + 1
    end = description.find("\n", found.end())
    return _cut(description[start:end if end >= 0 else None], found.start() - start, found.end() - start)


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
    phrase = " OR ".join(f"i.{c} LIKE ? ESCAPE '!'" for c in ("title", "description", "identifier"))
    phrase = f"({phrase})"
    # As typed: "100%" isn't "100" and then anything.
    phrase_params = ["%" + re.sub(r"[!%_]", r"!\g<0>", query) + "%"] * 3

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
            # A ticket may have changed between the two queries.
            sharing = [r for r in sharing if r["id"] not in exact]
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
    # Around each word found; never in a description, whatever is in it.
    mark = f"\x02{uuid.uuid4().hex}\x03"
    # raw: a full-text table, which the ORM can't query
    rows = await execute_raw(
        f"SELECT rowid AS row, snippet(issue_search, 1, ?, ?, '…', {_EXCERPT_WORDS}) AS text "
        f"FROM issue_search WHERE issue_search MATCH ? AND rowid IN ({', '.join('?' * len(ids))})",
        [mark, mark, " OR ".join(f"({w})" for w in words), *ids],
    )
    # No mark: the description has none of them.
    return {ids[r["row"]]: _marked(r["text"], mark) for r in rows if r["text"] and mark in r["text"]}


def _marked(text: str, mark: str) -> str:
    """A snippet without its marks. It's so many words long, and a word
    can be a whole pasted file."""
    before, found, *rest = text.split(mark)
    return _cut(before + found + "".join(rest), len(before), len(before) + len(found))
