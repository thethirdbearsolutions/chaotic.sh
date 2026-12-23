"""Labels: a team's own list of them, and which ones a ticket carries.

A project can name labels that keep a ticket from being started
(``never_ready_labels``, by name), so renaming or deleting one here
changes those projects' settings in the same transaction (CHT-2150).
"""
from __future__ import annotations

from oxyde import IntegrityError

from app.db.transactions import atomic, take_writer_lock
from app.oxyde_models.issue import OxydeIssue, OxydeIssueLabel
from app.oxyde_models.label import OxydeLabel
from app.schemas.issue import LabelCreate, LabelUpdate
from app.services import issue_lookup


# Label operations
async def create_label(label_in: LabelCreate, team_id: str) -> OxydeLabel:
    """Create a label, idempotently on (team_id, name).

    Unlike create_project, this had no duplicate-name check at all
    before -- any client retry after a dropped response created a
    second label with the same name in the same team, silently. A
    DB-level UNIQUE(team_id, name) index (migration 0008) backstops
    it: on IntegrityError, return the existing row instead of a 500,
    mirroring create_relation's fallback.
    """
    try:
        return await OxydeLabel.objects.create(
            team_id=team_id,
            name=label_in.name,
            color=label_in.color,
            description=label_in.description,
        )
    except IntegrityError:
        existing = await OxydeLabel.objects.filter(
            team_id=team_id, name=label_in.name,
        ).first()
        if existing is not None:
            return existing
        raise


async def get_label_by_id(label_id: str) -> OxydeLabel | None:
    """Get label by ID."""
    return await OxydeLabel.objects.get_or_none(id=label_id)


async def update_label(label, label_in: LabelUpdate) -> tuple[OxydeLabel, list]:
    """Update a label. Also returns the projects whose settings named
    it and follow its rename."""
    update_data = label_in.model_dump(exclude_unset=True)
    renamed_in: list = []
    async with atomic():
        # Its name now, not as read before this: another rename may
        # have landed since, and the projects hold that one (CHT-2150).
        await take_writer_lock()
        now = await OxydeLabel.objects.get_or_none(id=label.id)
        old_name = now.name if now else label.name
        for field, value in update_data.items():
            setattr(label, field, value)
        await label.save(update_fields=set(update_data.keys()))
        if label.name != old_name:
            from app.services.project_service import ProjectService
            renamed_in = await ProjectService.rename_never_ready_label(label.team_id, old_name, label.name)
    await label.refresh()
    return label, renamed_in


async def delete_label(label) -> list:
    """Delete a label. Returns the projects whose settings named it."""
    from app.services.project_service import ProjectService

    async with atomic():
        await take_writer_lock()
        now = await OxydeLabel.objects.get_or_none(id=label.id)
        await OxydeIssueLabel.objects.filter(label_id=label.id).delete()
        await label.delete()
        return await ProjectService.rename_never_ready_label(
            label.team_id, now.name if now else label.name, None,
        )


async def list_labels(
    team_id: str, skip: int = 0, limit: int = 100
) -> list[OxydeLabel]:
    """List labels for a team."""
    return await OxydeLabel.objects.filter(
        team_id=team_id,
    ).order_by("name").offset(skip).limit(limit).all()


async def add_label_to_issue(issue, label) -> OxydeIssue:
    """Add a label to an issue without replacing existing labels."""
    existing = await OxydeIssueLabel.objects.filter(
        issue_id=issue.id, label_id=label.id,
    ).first()
    if not existing:
        await OxydeIssueLabel.objects.create(
            issue_id=issue.id, label_id=label.id,
        )
    return await issue_lookup.get_by_id(issue.id)


async def remove_label_from_issue(issue, label) -> OxydeIssue:
    """Remove a label from an issue."""
    await OxydeIssueLabel.objects.filter(
        issue_id=issue.id, label_id=label.id,
    ).delete()
    return await issue_lookup.get_by_id(issue.id)


async def label_ids_by_issue(issue_ids: list[str]) -> dict[str, frozenset[str]]:
    """The ids of the labels on each of these issues."""
    found: dict[str, set[str]] = {i: set() for i in issue_ids}
    for link in await OxydeIssueLabel.objects.filter(issue_id__in=issue_ids).all():
        found[link.issue_id].add(link.label_id)
    return {i: frozenset(labels) for i, labels in found.items()}
