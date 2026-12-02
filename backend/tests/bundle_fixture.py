"""A team with one of every kind of row a bundle carries (CHT-2113, CHT-2116).

``build_rich_team`` writes it straight through the models, so the shape
is under the test's control: nested epics, relations within and across
projects, an alias left by a move, a sprint in limbo with its ritual
attestations, a rejection, the budget ledger, documents with revisions,
comments, labels and linked issues, a deleted document's feed entry, an
agent and its owner, a former member who only appears as an author, and
an attachment with its file.

Every new entity type added to Chaotic must be added here (CHT-2116):
``test_bundle_roundtrip.py`` fails when a table holds team data the
bundle neither carries nor lists as excluded.
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path

from oxyde import execute_raw

from app.enums import (
    ActivityType,
    EstimateScale,
    RitualArtifact,
    UnestimatedHandling,
    AgentKind,
    ApprovalMode,
    DocumentActivityType,
    IssuePriority,
    IssueRelationType,
    IssueStatus,
    IssueType,
    RitualTrigger,
    SelectionMode,
    SprintStatus,
    TeamRole,
)
from app.services.attachment_service import BlobStore

T0 = datetime(2026, 3, 1, 9, 0, 0, tzinfo=timezone.utc)


def at(minutes: int) -> datetime:
    """Irregular on purpose (seconds and microseconds), so a round trip
    that truncated or rounded a time would show (PR #574 review I3)."""
    return T0 + timedelta(minutes=minutes, seconds=minutes % 59, microseconds=1000 * minutes + 17)


def later(when: datetime) -> datetime:
    """An updated_at that is not its created_at."""
    return when + timedelta(hours=1, seconds=3, microseconds=251)


@dataclass
class RichTeam:
    team_id: str
    project_ids: dict[str, str]  # key -> id
    user_ids: dict[str, str]  # short name -> id
    issue_ids: dict[str, str] = field(default_factory=dict)  # identifier -> id
    blob: bytes = b""


async def build_rich_team(blob_root: Path, *, team_key: str = "ENG") -> RichTeam:
    from app.oxyde_models.attachment import OxydeAttachment
    from app.oxyde_models.document import (
        OxydeDocument,
        OxydeDocumentActivity,
        OxydeDocumentComment,
        OxydeDocumentIssue,
        OxydeDocumentLabel,
        OxydeDocumentRevision,
    )
    from app.oxyde_models.issue import (
        OxydeBudgetTransaction,
        OxydeIssue,
        OxydeIssueActivity,
        OxydeIssueComment,
        OxydeIssueDescriptionRevision,
        OxydeIssueLabel,
        OxydeIssueRelation,
    )
    from app.oxyde_models.issue_alias import OxydeIssueAlias
    from app.oxyde_models.label import OxydeLabel
    from app.oxyde_models.project import OxydeProject
    from app.oxyde_models.ritual import OxydeRitual, OxydeRitualAttestation, OxydeRitualGroup, OxydeRitualRejection
    from app.oxyde_models.sprint import OxydeSprint
    from app.oxyde_models.team import OxydeTeam, OxydeTeamMember
    from app.oxyde_models.template import OxydeTemplate
    from app.oxyde_models.user import OxydeUser

    team = await OxydeTeam.objects.create(name="Engineering", key=team_key, description="Builds things",
                                          logo_url="https://cdn.example/eng.png", created_at=at(0))

    async def user(email, name, **kw):
        return await OxydeUser.objects.create(email=email, name=name, hashed_password="!", created_at=at(0), **kw)

    alice = await user("alice@example.com", "Alice", pronouns="she/her", bio="Lead", tagline="Ships it")
    bob = await user("bob@example.com", "Bob", bio="Builds", pronouns="he/him")
    ada = await user("ada@example.com", "Ada", is_active=False, tagline="Was here")  # a former member: an author only
    stranger = await user("zed@example.com", "Zed")  # another team's; named only by an old activity
    bot = await user("bot-7f3a@agents.example", "Ziggy", is_agent=True, kind=AgentKind.SERVICE,
                     parent_user_id=alice.id, agent_team_id=team.id, tagline="Beep")
    for u, role in ((alice, TeamRole.OWNER), (bob, TeamRole.MEMBER), (bot, TeamRole.MEMBER)):
        await OxydeTeamMember.objects.create(team_id=team.id, user_id=u.id, role=role)

    other_team = await OxydeTeam.objects.create(name="Elsewhere", key=f"X{team_key}")
    await OxydeTeamMember.objects.create(team_id=other_team.id, user_id=stranger.id, role=TeamRole.OWNER)

    app_ = await OxydeProject.objects.create(team_id=team.id, name="App", key="APP", lead_id=alice.id,
                                             description="The app", icon="📱",
                                             human_rituals_required=True, require_epic_on_close=True,
                                             require_estimate_on_claim=True, require_assignee_on_claim=True,
                                             estimate_scale=EstimateScale.TSHIRT,
                                             unestimated_handling=UnestimatedHandling.BLOCK_UNTIL_ESTIMATED,
                                             default_sprint_budget=20, created_at=at(1), updated_at=later(at(1)))
    ops = await OxydeProject.objects.create(team_id=team.id, name="Ops", key="OPS", color="#ff0000",
                                            created_at=at(2))
    # Ziggy works only in APP (a project-scoped agent).
    await execute_raw("UPDATE users SET agent_project_id = ? WHERE id = ?", [app_.id, bot.id])
    rich = RichTeam(team.id, {"APP": app_.id, "OPS": ops.id},
                    {"alice": alice.id, "bob": bob.id, "ada": ada.id, "bot": bot.id, "stranger": stranger.id})

    bug = await OxydeLabel.objects.create(team_id=team.id, name="bug", color="#f85149", description="Broken",
                                          created_at=at(1))
    await OxydeLabel.objects.create(team_id=team.id, name="unused", created_at=at(1))
    await OxydeTemplate.objects.create(team_id=team.id, name="starter", description="Defaults",
                                       body=json.dumps({"version": 1, "sections": {"labels": [{"name": "bug"}]}}),
                                       created_at=at(1), updated_at=later(at(1)))

    s_done = await OxydeSprint.objects.create(project_id=app_.id, name="Sprint 1", status=SprintStatus.COMPLETED,
                                              description="The first", activated_at=at(3), closed_at=at(50),
                                              budget=20, budget_explicit=True, points_spent=5,
                                              created_at=at(3), updated_at=later(at(3)))
    s_limbo = await OxydeSprint.objects.create(project_id=app_.id, name="Sprint 2", status=SprintStatus.ACTIVE,
                                               activated_at=at(50), budget=20, points_spent=3, limbo=True,
                                               created_at=at(4))
    await OxydeSprint.objects.create(project_id=app_.id, name="Sprint 3", created_at=at(5))

    group = await OxydeRitualGroup.objects.create(project_id=app_.id, name="reviews",
                                                  selection_mode=SelectionMode.ROUND_ROBIN, created_at=at(5))
    r_close = await OxydeRitual.objects.create(project_id=app_.id, name="run-tests", prompt="Tests pass?",
                                               trigger=RitualTrigger.TICKET_CLOSE, approval_mode=ApprovalMode.REVIEW,
                                               conditions=json.dumps({"estimate__gte": 2}), group_id=group.id,
                                               created_at=at(5))
    r_sprint = await OxydeRitual.objects.create(project_id=app_.id, name="retro", prompt="Retro done?",
                                                trigger=RitualTrigger.EVERY_SPRINT, artifact=RitualArtifact.URL,
                                                note_required=False, weight=2.5, percentage=40.0,
                                                created_at=at(6), updated_at=later(at(6)))
    await OxydeRitual.objects.create(project_id=app_.id, name="old", prompt="Retired", is_active=False,
                                     created_at=at(6))
    await OxydeRitualGroup.objects.filter(id=group.id).update(last_selected_ritual_id=r_close.id)

    async def issue(project, number, title, **kw):
        key = "APP" if project is app_ else "OPS"
        i = await OxydeIssue.objects.create(project_id=project.id, identifier=f"{key}-{number}", number=number,
                                            title=title, creator_id=kw.pop("creator_id", alice.id),
                                            created_at=at(10 + number), updated_at=later(at(10 + number)), **kw)
        rich.issue_ids[i.identifier] = i.id
        return i

    epic = await issue(app_, 1, "Epic", issue_type=IssueType.EPIC, status=IssueStatus.IN_PROGRESS,
                       status_pinned=True, description="The epic, v2")
    sub_epic = await issue(app_, 2, "Sub-epic", issue_type=IssueType.EPIC, parent_id=epic.id)
    leaf = await issue(app_, 3, "Leaf", parent_id=sub_epic.id, assignee_id=bot.id, estimate=3,
                       status=IssueStatus.DONE, priority=IssuePriority.HIGH, sprint_id=s_done.id,
                       completed_at=at(40), claimed_at=at(20), due_date=at(500), creator_id=ada.id)
    other = await issue(app_, 5, "Gap in numbering", sprint_id=s_limbo.id, assignee_id=bob.id,
                        status=IssueStatus.IN_REVIEW)
    await OxydeProject.objects.filter(id=app_.id).update(issue_count=5, default_epic_id=epic.id)
    ops_issue = await issue(ops, 1, "Ops thing", creator_id=bob.id)
    # OPS-9 moved to APP (it is APP-5 now, aliased below), so OPS counted to 9.
    await OxydeProject.objects.filter(id=ops.id).update(issue_count=9)

    await OxydeIssueLabel.objects.create(issue_id=leaf.id, label_id=bug.id)
    await OxydeIssueAlias.objects.create(issue_id=other.id, identifier="OPS-9", project_id=ops.id, number=9,
                                         created_at=at(30))
    await OxydeIssueRelation.objects.create(issue_id=leaf.id, related_issue_id=other.id,
                                            relation_type=IssueRelationType.BLOCKS, created_at=at(31))
    await OxydeIssueRelation.objects.create(issue_id=other.id, related_issue_id=ops_issue.id,
                                            relation_type=IssueRelationType.RELATES_TO, created_at=at(32))

    await OxydeIssueDescriptionRevision.objects.create(issue_id=epic.id, version=1, description="The epic",
                                                       author_id=alice.id, created_at=at(11))
    await OxydeIssueDescriptionRevision.objects.create(issue_id=epic.id, version=2, description="The epic, v2",
                                                       author_id=bob.id, created_at=at(12))

    comment = await OxydeIssueComment.objects.create(issue_id=leaf.id, author_id=bot.id, content="Done, see file",
                                                     created_at=at(39), updated_at=later(at(39)))
    await OxydeIssueComment.objects.create(issue_id=leaf.id, author_id=ada.id, content="Thanks",
                                           created_at=at(41), updated_at=at(41))
    for n, (atype, fname, old, new, who) in enumerate([
        (ActivityType.CREATED, None, None, None, ada),
        (ActivityType.ASSIGNED, "assignee_id", None, bot.id, alice),
        (ActivityType.MOVED_TO_SPRINT, "sprint_id", None, s_done.id, alice),
        (ActivityType.STATUS_CHANGED, "status", "IN_PROGRESS", "DONE", bot),
        (ActivityType.UPDATED, "parent_id", None, sub_epic.id, alice),
        (ActivityType.ASSIGNED, "assignee_id", stranger.id, bot.id, alice),
        (ActivityType.EMAIL_DELIVERY_FAILED, "email", None, "bob@example.com", None),
        (ActivityType.RITUAL_ATTESTED, "status", None, "A ritual named status", bot),
        (ActivityType.MOVED, "project_id", "OPS-9", "APP-5", alice),
        (ActivityType.INTENT_CANCELED, None, bob.id, "close", alice),
    ]):
        await OxydeIssueActivity.objects.create(issue_id=leaf.id, user_id=who.id if who else None, activity_type=atype,
                                                field_name=fname, old_value=old, new_value=new, created_at=at(20 + n))

    await OxydeRitualAttestation.objects.create(ritual_id=r_close.id, issue_id=leaf.id, attested_by=bot.id,
                                                attested_at=at(38), note="All green", approved_by=alice.id,
                                                approved_at=at(39))
    await OxydeRitualAttestation.objects.create(ritual_id=r_sprint.id, sprint_id=s_limbo.id, attested_by=alice.id,
                                                attested_at=at(60), note="Retro held",
                                                artifact_ref="https://notes.example/retro/2")
    await OxydeRitualRejection.objects.create(ritual_id=r_close.id, issue_id=leaf.id, attested_by_id=bot.id,
                                              attested_at=at(35), attestation_note="Mostly green",
                                              artifact_ref="https://ci.example/run/41",
                                              rejected_by_id=alice.id, rejected_at=at(36), note="Not all",
                                              superseded_at=at(38))
    await OxydeBudgetTransaction.objects.create(sprint_id=s_done.id, issue_id=leaf.id, user_id=bot.id, points=3,
                                                tokens=125000,
                                                issue_identifier="APP-3", issue_title="Leaf", sprint_name="Sprint 1",
                                                created_at=at(40))
    await OxydeBudgetTransaction.objects.create(sprint_id=s_done.id, issue_id=None, user_id=bob.id, points=2,
                                                issue_identifier="APP-4", issue_title="Deleted one",
                                                sprint_name="Sprint 1", created_at=at(41))

    rich.blob = b"\x89PNG\r\n\x1a\n" + b"fixture-image" * 10
    sha = hashlib.sha256(rich.blob).hexdigest()
    path = BlobStore(blob_root).path_for(sha)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(rich.blob)
    await OxydeAttachment.objects.create(issue_id=leaf.id, comment_id=comment.id, uploader_id=bot.id, sha256=sha,
                                         size=len(rich.blob), content_type="image/png", filename="proof.png",
                                         created_at=at(39))

    spec = await OxydeDocument.objects.create(team_id=team.id, author_id=alice.id, project_id=app_.id,
                                              title="Spec v2", content="Body v2", icon="📄",
                                              created_at=at(7), updated_at=at(8))
    await OxydeDocumentRevision.objects.create(document_id=spec.id, version=1, title="Spec", content="Body",
                                               author_id=alice.id, created_at=at(7))
    await OxydeDocumentRevision.objects.create(document_id=spec.id, version=2, title="Spec v2", content="Body v2",
                                               author_id=ada.id, created_at=at(8))
    await OxydeDocumentLabel.objects.create(document_id=spec.id, label_id=bug.id)
    await OxydeDocumentIssue.objects.create(document_id=spec.id, issue_id=epic.id)
    # The leaf's attestation names the spec as its artifact (a document
    # ref, which the import must point at the imported document).
    await execute_raw("UPDATE ritual_attestations SET artifact_ref = ? WHERE issue_id = ?", [spec.id, leaf.id])
    await OxydeDocumentComment.objects.create(document_id=spec.id, author_id=bob.id, content="LGTM",
                                              created_at=at(9), updated_at=at(9))
    notes = await OxydeDocument.objects.create(team_id=team.id, author_id=bob.id, sprint_id=s_limbo.id,
                                               title="Sprint notes", created_at=at(60), updated_at=at(60))
    await OxydeDocument.objects.create(team_id=team.id, author_id=bob.id, title="Team handbook",
                                       content="Be kind", created_at=at(2), updated_at=at(2))
    await OxydeDocumentActivity.objects.create(document_id=spec.id, team_id=team.id, user_id=alice.id,
                                               activity_type=DocumentActivityType.CREATED,
                                               document_title="Spec", created_at=at(7))
    await OxydeDocumentActivity.objects.create(document_id=notes.id, team_id=team.id, user_id=bob.id,
                                               activity_type=DocumentActivityType.CREATED,
                                               document_title="Sprint notes", created_at=at(60))
    await OxydeDocumentActivity.objects.create(document_id=None, team_id=team.id, user_id=bob.id,
                                               activity_type=DocumentActivityType.DELETED,
                                               document_title="Scratch", document_icon="🗑", created_at=at(61))
    # The other team's own rows, which no export of this one may carry.
    elsewhere = await OxydeProject.objects.create(team_id=other_team.id, name="Secret", key="SEC")
    await OxydeIssue.objects.create(project_id=elsewhere.id, identifier="SEC-1", number=1, title="Secret",
                                    creator_id=stranger.id)
    await OxydeLabel.objects.create(team_id=other_team.id, name="secret-label")
    await execute_raw("UPDATE projects SET issue_count = 1 WHERE id = ?", [elsewhere.id])
    return rich
