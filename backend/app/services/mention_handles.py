"""@mention handles (CHT-1731).

Who can be @mentioned in a team: its human members (``team_members``)
and its active agents (``users.agent_team_id``), session identities
included. Agents have no ``team_members`` row, so before this nothing but
humans could ever be mentioned.

Each principal has candidate handles, most readable first. Some are
*weak*: a first word, which others may well share.

- a person: the first word of their name (what ``@ethan`` has always
  meant; weak), then their whole name (``@ethan-smith``). A one-word
  name is only a first word, so a person named "Claude" claims
  ``claude`` weakly, like Claude Shannon does (CHT-1744);
- a session identity whose name has the default ``<registrar> · … ·
  <tail>`` shape: ``<first word>-<tail>``, e.g. ``claude-3f9a1c``;
- every agent: its whole name, e.g. ``claude-mcp``, then its first word
  (weak). Until CHT-1731 the autocomplete offered every "Claude …" as
  ``@claude``, so that word stays claimed by all of them;
- last, the **id handle** ``<first word>.<first 8 hex of the id>`` (all
  32 if 8 are shared). A token of that shape (``word.<8 or 32 hex>``)
  is looked up by its hex alone, so it always reaches the principal with
  that id, survives renames, and no name can claim it: a candidate of
  that shape (a person's first word "claude.28b1c019") is dropped.

Who a token names:

- an id handle: the principal whose id it carries;
- otherwise every principal that has it as a candidate, except that when
  all of those claims are weak and a person is among them, only the
  people count. So ``@ethan`` stays Ethan's when an agent is called
  "Ethan Bot", and ``@claude`` still reaches a person named Claude when
  only "Claude …" agents share the word. Any other overlap between a
  person and an agent (a person renamed "claude-mcp", an agent named
  "Ethan") names both, so neither takes the other's handle.
- People come first only with a claim older than every agent's
  (CHT-1740). A person's first word counts from their last rename that
  changed it (``users.first_word_changed_at``; never renamed, or renamed
  before that column existed: from the start). The agents' claim counts
  from the earliest by any agent of the team, deactivated ones included
  (``team_agents_ever``), each dated by its own last rename into the
  word or its creation, so recreating or reconnecting an agent does not
  hand the word over. A person who renames themselves "Claude Evil"
  beside an agent "Claude MCP" does not count for ``@claude``, which
  stays the agent's (or stays ambiguous among the agents); they are
  reached as ``@claude-evil``. Such a late person does not count beside
  an earlier one either: when "Claude Shannon" and a renamed "Claude
  Evil" share ``claude`` with an agent, ``@claude`` reaches Shannon
  alone. Agents and sessions a person owns or registered never take
  that person's word. A rename is silent and needs no one's say, so it
  may not take a short handle people already type for an agent; joining
  a team takes an invitation.

A token reaches a principal only when it names exactly one. An ambiguous
token (``@claude`` in a team of Claude sessions) reaches nobody; it never
picks one and never fans out to all of them. A principal's handle is its
first candidate that names only it, so the handle the web autocomplete,
``agent list`` and ``team members`` show always reaches exactly them.

A token means whoever is here now (CHT-2408, the rule for every name:
``chaotic_mcp_tools.names``). An idle session identity (CHT-1501) claims
no weak word, so a pile of old sessions does not make ``@claude``
ambiguous, and it keeps a handle of its own only while nobody here claims
the same one: a new session named "Search" takes ``@search`` over from
last week's. A person renamed into the word does not (the date rule
above), so then ``@search`` reaches neither. A deactivated person keeps theirs on the same terms. A
lasting owner is never idle, only asleep.

Handles are derived from names and ids; all that is stored is when a
first word last changed. A rename changes the handle, as a person's has
always changed with their name (the id handle aside).
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

from app.enums import AgentKind

# The characters a mention can carry (frontend/src/mention-autocomplete.js
# and inbox_service._MENTION_RE).
HANDLE_RE = re.compile(r"[a-zA-Z0-9._-]+")
_NOT_SLUG = re.compile(r"[^a-z0-9]+")
# How a default session identity name is built: the registrar's name,
# then " · "-separated parts ending with a random tail, which until
# CHT-1869 was a piece of the session id (cli/src/cli/session_identity.py,
# RegistrationService._new_name).
SESSION_NAME_SEP = " · "
ID_PREFIX_LEN = 8


def slugify(text: str | None) -> str:
    """Lowercase ASCII words joined by '-': "Claude Code (Ethan's Mac)"
    becomes "claude-code-ethan-s-mac". Never contains '.' or '_'."""
    folded = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode()
    return _NOT_SLUG.sub("-", folded.lower()).strip("-")


def legacy_first_word_handle(name: str | None, email: str | None) -> str:
    """A person's handle before CHT-1731, kept so ``@ethan`` still works:
    the first word of the name lowercased, or the email local part, or
    'user'. Mirrors getMemberHandle() in mention-autocomplete.js."""
    if name:
        return name.split(" ")[0].lower()
    if email:
        return email.split("@")[0].lower()
    return "user"


ID_HANDLE_RE = re.compile(r"[a-z0-9-]+\.([0-9a-f]{32}|[0-9a-f]{8})")


def _strip_trailing(token: str) -> str:
    """A token without the trailing '.', '-' or '_' that sentence
    punctuation leaves after a handle. No handle ends in one."""
    return token.rstrip("._-")


def normalize_token(token: str) -> str:
    """A typed token the way it is looked up: lowercased, without
    trailing sentence punctuation."""
    return _strip_trailing(token.lower())


def _hex(user_id: str) -> str:
    return user_id.replace("-", "").lower()


def _first_word(user) -> tuple[str, str, str]:
    """(name, full slug, first-word slug) of a principal; a nameless
    person goes by the email local part."""
    is_agent = bool(user.is_agent)
    name = (user.name or "").strip()
    if not name and not is_agent:
        name = (user.email or "").split("@")[0]
    full = slugify(name)
    word = (slugify(name.split()[0]) if name else "") or full.split("-")[0]
    return name, full, word


def handle_words(user) -> frozenset[str]:
    """The name-derived handles of a principal (not its id handle): what
    an agent's whole name may not equal (registration rule 8, by handle)."""
    return frozenset(h for h, _ in named_candidates(user))


def agent_name_handles(name: str) -> frozenset[str]:
    """The strong handles an agent called `name` would claim, whatever
    its kind: its whole name and, for a ``<registrar> · … · <tail>`` name,
    the session tail handle ``<first word>-<tail>``. An agent may not
    take one that is a person's (registration rule 8, by handle). Its
    first word is weak, so it may share a person's: ``@ethan`` stays
    Ethan's beside an agent "Ethan Bot" (CHT-1741)."""
    from types import SimpleNamespace

    stub = SimpleNamespace(is_agent=True, kind=AgentKind.SESSION, name=name, email=None)
    return frozenset(h for h, weak in named_candidates(stub) if not weak)


def strong_handles(user) -> frozenset[str]:
    """The strong handles `user` itself claims, by its real kind: an
    agent's whole name and, only for a session identity, its tail handle
    (CHT-1989 review; ``agent_name_handles`` assumes the worst kind, for
    a name not yet given to anyone)."""
    return frozenset(h for h, weak in named_candidates(user) if not weak)


def named_candidates(user) -> tuple[tuple[str, bool], ...]:
    """A principal's name-derived candidates as (handle, weak), most
    preferred first. The id handle is not among them (see id_handle)."""
    is_agent = bool(user.is_agent)
    name, full, word = _first_word(user)
    first = word or ("agent" if is_agent else "user")
    out: list[tuple[str, bool]] = []
    if not is_agent:
        legacy = legacy_first_word_handle(user.name, user.email)
        if HANDLE_RE.fullmatch(legacy):
            out.append((legacy, True))
        # A whole name that is its first word ("Claude") is a first-word
        # claim, or it would make a word "Claude …" agents share
        # ambiguous instead of the person's (CHT-1744). An agent's whole
        # name stays strong, so it still names both.
        out += [(word, True), (full, full == word)]
    else:
        if user.kind == AgentKind.SESSION and SESSION_NAME_SEP in name:
            tail = slugify(name.rsplit(SESSION_NAME_SEP, 1)[1])
            if tail:
                out.append((f"{first}-{tail}", False))
        out += [(full, False), (word, True)]
    strongest: dict[str, bool] = {}
    for handle, weak in out:
        # A typed token loses trailing punctuation (``@claude-mcp.`` ends
        # a sentence), so a candidate does too, or a person named
        # "claude-mcp. X" would own the token "claude-mcp." (CHT-1731
        # re-review). Then: an id handle can only be an id's.
        handle = _strip_trailing(handle)
        if not handle or ID_HANDLE_RE.fullmatch(handle):
            continue
        strongest[handle] = strongest.get(handle, True) and weak
    return tuple(strongest.items())


def first_word_handles(user) -> frozenset[str]:
    """The handles the first word of a principal's name gives it, weak or
    strong: the first-word slug and, for a person, the pre-CHT-1731
    handle. An agent named just "Claude" holds ``claude`` strongly and
    "Claude MCP" weakly; both are a claim on the word (CHT-1740)."""
    _, _, word = _first_word(user)
    words = {word}
    if not user.is_agent:
        words.add(legacy_first_word_handle(user.name, user.email))
    words = {_strip_trailing(w) for w in words}
    return frozenset(h for h, _ in named_candidates(user) if h in words)


def stamp_first_word_change(user, new_name: str | None) -> bool:
    """Before `user` is renamed to `new_name`: set
    ``user.first_word_changed_at`` to now when the rename changes the
    first word it claims (first_word_handles, CHT-1740), and say whether
    it did. "Claude" to "Claude MCP" keeps the word, so it does not. The
    caller saves the field with the name."""
    from datetime import datetime, timezone
    from types import SimpleNamespace

    if new_name is None or new_name == user.name:
        return False
    renamed = SimpleNamespace(
        is_agent=user.is_agent, kind=user.kind, name=new_name, email=user.email,
    )
    if first_word_handles(renamed) == first_word_handles(user):
        return False
    user.first_word_changed_at = datetime.now(timezone.utc)
    return True


def first_word_since(user):
    """Since when `user` has claimed its first word (CHT-1740): its last
    rename that changed it, else, for an agent, its creation. None for a
    person with no such rename: they count as having held their first
    word before any agent."""
    changed = getattr(user, "first_word_changed_at", None)
    if changed is not None or not user.is_agent:
        return changed
    return getattr(user, "created_at", None)


def id_handle(user, *, long: bool = False) -> str:
    """``<first word>.<8 hex of the id>`` (all 32 with `long`)."""
    word = _first_word(user)[2] or ("agent" if user.is_agent else "user")
    h = _hex(user.id)
    return f"{word}.{h if long else h[:ID_PREFIX_LEN]}"


def candidates(user) -> tuple[str, ...]:
    """Every candidate handle of a principal, most preferred first, the
    (short) id handle last."""
    return tuple(h for h, _ in named_candidates(user)) + (id_handle(user),)


@dataclass(frozen=True)
class Mentionable:
    user_id: str
    is_agent: bool
    # Set for a project-scoped agent: it is mentioned only from that project.
    agent_project_id: str | None


class MentionDirectory:
    """The mentionable principals of one team and their handles.

    `idle_ids`: idle session identities, which claim no weak word, and
    nothing someone here claims.
    `past_agents`: every agent the team has had, deactivated ones
    included (``team_agents_ever``). They are not mentionable, but they
    date the team's agents' claim on a first word (CHT-1740)."""

    def __init__(self, users, idle_ids=frozenset(), past_agents=()) -> None:
        self._people: dict[str, Mentionable] = {}
        self._named: dict[str, tuple[str, ...]] = {}
        self._claims: dict[str, dict[str, bool]] = {}  # handle -> {user id: weak}
        self._since: dict[str, object] = {}  # user id -> first_word_since
        # first-word handle -> [(since, owner ids)] of every agent, past
        # or present, that claims it (CHT-1740).
        self._agent_words: dict[str, list[tuple[object, frozenset[str]]]] = {}
        self._owners: dict[str, frozenset[str]] = {}  # agent id -> owner ids
        users = list(users)
        self._away = frozenset(idle_ids) | {u.id for u in users if u is not None and not u.is_active}
        by_hex8: dict[str, list] = {}
        for user in users:
            if user is None or user.id in self._people:
                continue
            if user.is_agent and not user.is_active:
                continue
            self._people[user.id] = Mentionable(
                user_id=user.id, is_agent=bool(user.is_agent),
                agent_project_id=user.agent_project_id if user.is_agent else None,
            )
            self._since[user.id] = first_word_since(user)
            idle = user.id in idle_ids
            named = [(h, weak) for h, weak in named_candidates(user) if not (idle and weak)]
            self._named[user.id] = tuple(h for h, _ in named)
            for handle, weak in named:
                self._claims.setdefault(handle, {})[user.id] = weak
            by_hex8.setdefault(_hex(user.id)[:ID_PREFIX_LEN], []).append(user)
        self._date_agent_words(users, past_agents)
        # The id handle, and the hex it is looked up by: 8 hex digits,
        # or all 32 for principals whose first 8 are shared.
        self._id_handle: dict[str, str] = {}
        self._by_hex: dict[str, str] = {}
        for group in by_hex8.values():
            long = len(group) > 1
            for user in group:
                self._id_handle[user.id] = id_handle(user, long=long)
                self._by_hex[_hex(user.id)] = user.id
                if not long:
                    self._by_hex[_hex(user.id)[:ID_PREFIX_LEN]] = user.id

    @classmethod
    async def for_team(cls, team_id: str, *, members=None) -> "MentionDirectory":
        """Every member of the team, then its active agents (the ones
        scoped to one of its projects included). `members`: the team's
        ``TeamService.get_members`` rows, when the caller already has them."""
        users, idle = await team_principals(team_id, members=members)
        return cls(users, idle, await team_agents_ever(team_id))

    def _date_agent_words(self, users, past_agents) -> None:
        """Fill ``_agent_words`` and ``_owners`` from every agent among
        `users` and `past_agents`. An agent's owners are the person it
        belongs to, whoever registered it and, for a registrar agent,
        that registrar's owner too (CHT-1740)."""
        agents: dict[str, object] = {}
        for user in list(users) + list(past_agents):
            if user is not None and user.is_agent and user.id not in agents:
                agents[user.id] = user
        for agent in agents.values():
            owners = {getattr(agent, "parent_user_id", None), getattr(agent, "registered_by_id", None)}
            registrar = agents.get(getattr(agent, "registered_by_id", None) or "")
            if registrar is not None:
                owners.add(getattr(registrar, "parent_user_id", None))
            self._owners[agent.id] = frozenset(o for o in owners if o)
            since = first_word_since(agent)
            for handle in first_word_handles(agent):
                self._agent_words.setdefault(handle, []).append((since, self._owners[agent.id]))

    def _claimants(self, handle: str) -> set[str]:
        """Who a token names (see the module docstring)."""
        m = ID_HANDLE_RE.fullmatch(handle)
        if m:
            user_id = self._by_hex.get(m.group(1))
            return {user_id} if user_id else set()
        claims = self._claims.get(handle, {})
        here = {i: weak for i, weak in claims.items() if i not in self._away}
        away_agents = {i for i in claims if i in self._away and self._people[i].is_agent}
        if away_agents and all(here.values()):
            # A rename takes no handle from an agent, not even one that is
            # away (CHT-1740): a person renamed into the word is not here
            # for it.
            here = {
                i: weak for i, weak in here.items()
                if self._people[i].is_agent or self._predates_agents(i, handle, away_agents)
            }
        claims = here or claims
        if all(claims.values()):
            people = {i for i in claims if not self._people[i].is_agent}
            if people:
                agents = set(claims) - people
                earlier = {i for i in people if self._predates_agents(i, handle, agents)}
                return earlier or agents
        return set(claims)

    def _predates_agents(self, person_id: str, handle: str, agent_ids: set[str]) -> bool:
        """Whether a person keeps a first word `handle` beside the agents
        `agent_ids` that share it now (CHT-1740): when none of those is
        someone else's (a person never loses their word to an agent or
        session they own or registered), when the person was never
        renamed out of it, or when their claim is older than the
        earliest claim on it by any agent of the team they do not own,
        deactivated ones included, so recreating or reconnecting an agent
        does not hand the word over. A tie goes to the agents, and an
        agent with no known date counts as the oldest."""
        if all(person_id in self._owners.get(i, ()) for i in agent_ids):
            return True
        since = self._since[person_id]
        if since is None:
            return True
        dates = [d for d, owners in self._agent_words.get(handle, ()) if person_id not in owners]
        dates += [self._since[i] for i in agent_ids if person_id not in self._owners.get(i, ())]
        if any(d is None for d in dates):
            return False
        return since < min(dates)

    def _token_claimants(self, token: str) -> set[str]:
        """`_claimants` of a typed token, lowercased and without trailing
        '.', '-' or '_' (no candidate keeps one, see named_candidates)."""
        return self._claimants(normalize_token(token))

    def claimants(self, token: str) -> frozenset[str]:
        """Every principal `token` names: one when it resolves, several
        when it is ambiguous, none when it is unknown."""
        return frozenset(self._token_claimants(token))

    def handle_for(self, user_id: str) -> str | None:
        """The handle to show for `user_id`: its first candidate that names
        only it, else its id handle. None if the user is not mentionable
        in this team."""
        if user_id not in self._people:
            return None
        for handle in self._named[user_id]:
            if self._claimants(handle) == {user_id}:
                return handle
        return self._id_handle[user_id]

    def named_handles(self, user_id: str) -> tuple[str, ...]:
        """The name-derived candidates of `user_id`, most preferred first
        (empty when the user is not mentionable in this team)."""
        return self._named.get(user_id, ())

    def resolve(self, token: str) -> str | None:
        """The one principal `token` names, or None when it names nobody
        or more than one."""
        ids = self._token_claimants(token)
        return next(iter(ids)) if len(ids) == 1 else None

    def ambiguous(self, token: str) -> bool:
        """Whether `token` names more than one principal."""
        return len(self._token_claimants(token)) > 1

    def can_reach(self, user_id: str, project_id: str | None) -> bool:
        """A project-scoped agent is reached only from its own project
        (a team-level document has no project, so it reaches none)."""
        person = self._people.get(user_id)
        if person is None:
            return False
        return person.agent_project_id is None or person.agent_project_id == project_id


async def team_users(team_id: str, *, members=None) -> list:
    """The users a team's ``MentionDirectory`` is built from: every member
    (deactivated people included; the directory keeps them), then the
    team's active agents at either scope, oldest first."""
    from app.oxyde_models.user import OxydeUser
    from app.services.team_service import TeamService

    if members is None:
        members = await TeamService().get_members(team_id)
    agents = await OxydeUser.objects.filter(
        is_agent=True, agent_team_id=team_id, is_active=True,
    ).order_by("created_at").all()
    return [m.user for m in members if m.user] + list(agents)


async def team_principals(team_id: str, *, members=None) -> tuple[list, frozenset[str]]:
    """``team_users``, and the ids of the idle session identities among them."""
    users = await team_users(team_id, members=members)
    return users, await idle_session_ids(users)


async def team_agents_ever(team_id: str) -> list:
    """Every agent of the team, deactivated ones included: what a
    ``MentionDirectory`` dates the agents' claims on a first word by
    (``past_agents``, CHT-1740). Deleted agents are gone and do not count."""
    from app.oxyde_models.user import OxydeUser

    return await OxydeUser.objects.filter(is_agent=True, agent_team_id=team_id).all()


async def idle_session_ids(users) -> frozenset[str]:
    """The ids of the idle session identities among ``users`` (CHT-1501),
    whose claims a ``MentionDirectory`` counts last."""
    from app.services.agent_service import AgentService, is_idle

    agents = [u for u in users if u.is_agent]
    uses = await AgentService.session_use(agents)
    return frozenset(i for i, use in uses.items() if is_idle(use))
