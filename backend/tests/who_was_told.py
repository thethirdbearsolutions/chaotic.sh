"""Who is waited on, and who was told, agree (CHT-2706).

``waits.py`` says who is waited on with the same events that ask them, so
this finds a change that forgot to ask, or to stop asking. A fault in the
rule itself (who the admins are, who may answer, which ritual a group draws)
is on both sides and doesn't show: that takes a test of its own."""
from collections import Counter

from app.enums import InboxEntryKind
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.user import OxydeUser
from app.services import waits

ASKING = (InboxEntryKind.GATE_PENDING, InboxEntryKind.REVIEW_REQUESTED, InboxEntryKind.SPRINT_RITUAL)
# What an entry says, and the name of it in what waits.
SAYS = {"title": "title", "body": "body", "source_user_id": "source_id", "team_id": "team_id", "project_id": "project_id"}


async def mismatches() -> list[str]:
    rows = await OxydeInboxEntry.objects.filter(kind__in=list(ASKING), resolved_at=None).order_by("created_at").all()
    keys = [(e.recipient_user_id, e.kind, e.ritual_id, e.issue_id) for e in rows]
    told = dict(zip(keys, rows))
    waited_on = {}
    for project in await OxydeProject.objects.all():
        for wait in await waits.in_project(project):
            for notice in await wait.notices():
                for user_id in notice.to:
                    waited_on[(user_id, notice.kind, notice.ritual_id, notice.issue_id)] = notice
    names = {u.id: u.name for u in await OxydeUser.objects.all()}

    def who(key):
        return names.get(key[0], f"a deleted user ({key[0]})")

    return [
        *(f"{who(k)} was not told: {n.title}" for k, n in waited_on.items() if k not in told),
        *(f"{who(k)} is still asked: {e.title}" for k, e in told.items() if k not in waited_on),
        *(f"{who(k)} is asked {n} times: {told[k].title}" for k, n in Counter(keys).items() if n > 1),
        *(
            f"{who(k)} was told the {field} {getattr(e, field)!r}, now {getattr(n, now)!r}"
            for k, n in waited_on.items() if (e := told.get(k))
            for field, now in SAYS.items() if getattr(e, field) != getattr(n, now)
        ),
    ]
