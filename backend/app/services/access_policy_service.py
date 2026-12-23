"""Loading access policies from ``access_policies`` (CHT-1435).

The rules format and the evaluator are in ``app.auth.policy``; this
reads rows and parses them. ``app.auth.authorize`` calls it once per
request that writes.
"""
from app.auth.policy import BUILTIN_POLICIES, Policy
from app.oxyde_models.access_policy import OxydeAccessPolicy


# Migration 0053 seeds each built-in as ``builtin-<name>``.
BUILTIN_ID_PREFIX = "builtin-"


class PolicyNotFound(LookupError):
    """No built-in, and no policy of the team's, has that name or id."""


def _parse(row: OxydeAccessPolicy) -> Policy:
    return Policy.from_rules(row.name, row.rules, version=row.version)


async def get_policy(name: str, team_id: str | None = None) -> Policy:
    """The policy called ``name``: a built-in first, else the team's own.

    Built-ins win so that a team policy can never shadow ``write`` or
    ``read``, which credentials are backfilled with (spec §5.3). One whose
    row is missing (a hand-edited or partly restored database) is the one
    in the code, which the seeded row is a copy of: otherwise nobody could
    write anything, or repair it from the app.
    """
    # By its fixed id, not by name: NULL team ids are distinct to the
    # unique index, so another team-less row could share a built-in's name.
    row = await OxydeAccessPolicy.objects.filter(id=f"{BUILTIN_ID_PREFIX}{name}").first()
    if row is None and name in BUILTIN_POLICIES:
        return BUILTIN_POLICIES[name]
    if row is None and team_id is not None:
        row = await OxydeAccessPolicy.objects.filter(team_id=team_id, name=name).first()
    if row is None:
        raise PolicyNotFound(f"no policy named {name!r}")
    return _parse(row)


async def get_policy_by_id(policy_id: str, team_id: str | None = None) -> Policy:
    """The policy with this id, if it is a built-in or ``team_id``'s own.
    Another team's policy answers exactly like a missing one, so an id
    cannot be used to probe, or attach, a policy across teams."""
    row = await OxydeAccessPolicy.objects.filter(id=policy_id).first()
    if row is None or (row.team_id is not None and row.team_id != team_id):
        raise PolicyNotFound(f"no policy with id {policy_id!r}")
    return _parse(row)
