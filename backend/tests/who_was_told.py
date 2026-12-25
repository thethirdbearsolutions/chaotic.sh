"""Who is waited on, and who was told, agree (CHT-2706)."""
from app.enums import InboxEntryKind
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.user import OxydeUser
from app.services import waits

ASKING = (InboxEntryKind.GATE_PENDING, InboxEntryKind.REVIEW_REQUESTED, InboxEntryKind.SPRINT_RITUAL)


async def mismatches() -> list[str]:
    open_entries = {
        (e.recipient_user_id, e.kind, e.ritual_id, e.issue_id): e
        for e in await OxydeInboxEntry.objects.filter(kind__in=list(ASKING), resolved_at=None).all()
    }
    waited_on = {}
    for project in await OxydeProject.objects.all():
        for wait in await waits.in_project(project):
            for notice in await wait.notices():
                for user_id in notice.to:
                    waited_on[(user_id, notice.kind, notice.ritual_id, notice.issue_id)] = notice
    names = {u.id: u.name for u in await OxydeUser.objects.all()}

    def who(user_id):
        return names.get(user_id, f"a deleted user ({user_id})")

    return [
        *(f"{who(k[0])} was not told: {n.title}" for k, n in waited_on.items() if k not in open_entries),
        *(f"{who(k[0])} is still asked: {e.title}" for k, e in open_entries.items() if k not in waited_on),
        *(
            f"{who(k[0])} was told {what} {getattr(e, field)!r}, now {getattr(n, field)!r}"
            for k, n in waited_on.items() if (e := open_entries.get(k))
            for field, what in (("title", "in the title"), ("body", "in the body"))
            if getattr(e, field) != getattr(n, field)
        ),
    ]
