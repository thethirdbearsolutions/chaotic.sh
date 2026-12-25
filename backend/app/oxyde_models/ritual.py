"""Oxyde ORM Ritual models.

Phase 2 migration from SQLAlchemy.
"""
import uuid
from datetime import datetime, timezone
from app.utils.datetimes import DateTimeUTC
from oxyde import Model, Field, Index
from app.oxyde_models.user import OxydeUser  # noqa: F401 — needed for FK resolution
from app.oxyde_models.issue import OxydeIssue  # noqa: F401 — needed for FK resolution
from app.oxyde_models.sprint import OxydeSprint  # noqa: F401 — needed for FK resolution
from app.enums import RitualTrigger, ApprovalMode, RitualArtifact, OwnerReview, SelectionMode
from app.oxyde_models.enums import DbEnum


class OxydeRitualGroup(Model):
    """Group of rituals with selection logic."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    project_id: str = Field()
    name: str = Field()
    selection_mode: DbEnum(SelectionMode) = Field(default=SelectionMode.RANDOM_ONE)
    last_selected_ritual_id: str | None = Field(default=None)
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))

    @property
    def rituals(self) -> list:
        """Child rituals. Requires manual loading (no reverse FK in Oxyde)."""
        return getattr(self, '_rituals', [])

    @rituals.setter
    def rituals(self, value: list):
        self._rituals = value

    class Meta:
        is_table = True
        table_name = "ritual_groups"


class OxydeRitual(Model):
    """Ritual definition for a project."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    project_id: str = Field()
    name: str = Field()
    prompt: str = Field()
    trigger: DbEnum(RitualTrigger) = Field(default=RitualTrigger.EVERY_SPRINT)
    approval_mode: DbEnum(ApprovalMode) = Field(default=ApprovalMode.AUTO)
    note_required: bool = Field(default=True)
    # The artifact an attestation has to carry, verified at attest time
    # (CHT-1359); None means a note is the whole attestation.
    artifact: DbEnum(RitualArtifact) | None = Field(default=None)
    # A TICKET_CLAIM ritual in REVIEW mode only (CHT-1379): once it is
    # attested the ticket can be claimed, before anyone approves. The
    # claim then waits for the review (app.services.claim_review). Only a
    # person signed in to the web app turns it on.
    claim_before_approval: bool = Field(default=False)
    # A ticket ritual in REVIEW mode only (CHT-2456): whoever looks after
    # the ticket's part may answer it, not only a team admin
    # (app.services.owner_review). Only a person signed in to the web app
    # turns it on.
    owner_review: DbEnum(OwnerReview) | None = Field(default=None)
    conditions: str | None = Field(default=None)
    group: OxydeRitualGroup | None = Field(default=None, db_on_delete="SET NULL")
    weight: float = Field(default=1.0)
    percentage: float | None = Field(default=None)
    created_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_active: bool = Field(default=True)

    @property
    def group_name(self) -> str | None:
        """Get the group name if ritual is in a group. Requires .join('group')."""
        return self.group.name if self.group else None

    class Meta:
        is_table = True
        table_name = "rituals"


class OxydeRitualAttestation(Model):
    """Record of a ritual being attested for a specific sprint or ticket."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    ritual: OxydeRitual | None = Field(default=None, db_on_delete="CASCADE")
    sprint: OxydeSprint | None = Field(default=None, db_on_delete="CASCADE")
    issue: OxydeIssue | None = Field(default=None, db_on_delete="CASCADE")
    attested_by: str | None = Field(default=None)
    attested_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    note: str | None = Field(default=None)
    # The verified artifact: a document id or a URL, per the ritual's
    # `artifact` (CHT-1359).
    artifact_ref: str | None = Field(default=None)
    approved_by: str | None = Field(default=None)
    approved_at: DateTimeUTC | None = Field(default=None)
    # What the approver said when approving a REVIEW attestation, if
    # anything (CHT-2359). `note` is the attester's.
    approval_note: str | None = Field(default=None)
    # When the ticket was claimed on this attestation ahead of its
    # approval (CHT-1379); None for one nobody claimed on.
    claimed_unapproved_at: DateTimeUTC | None = Field(default=None)

    @property
    def attester(self):
        """Attester user, set by service code after manual lookup."""
        return getattr(self, '_attester', None)

    @attester.setter
    def attester(self, value):
        self._attester = value

    @property
    def approver(self):
        """Approver user, set by service code after manual lookup."""
        return getattr(self, '_approver', None)

    @approver.setter
    def approver(self, value):
        self._approver = value

    class Meta:
        is_table = True
        table_name = "ritual_attestations"
        indexes = [
            # One attestation per (ritual, issue) and per (ritual, sprint)
            # (0004, raw SQL); declared so the record keeps them (CHT-1410).
            Index(("ritual_id", "issue_id"), unique=True, name="uq_ritual_attestation_per_issue",
                  where="issue_id IS NOT NULL"),
            Index(("ritual_id", "sprint_id"), unique=True, name="uq_ritual_attestation_per_sprint",
                  where="sprint_id IS NOT NULL"),
            # The claims waiting for review (CHT-1379), few at any time.
            Index(("issue_id",), name="ix_ritual_attestation_claim_waiting",
                  where="claimed_unapproved_at IS NOT NULL AND approved_at IS NULL"),
        ]


class OxydeRitualClaim(Model):
    """Who is answering a sprint ritual (CHT-2631), until ``expires_at``.
    The row goes when the ritual is answered or let go; one past its time
    holds nobody back (app.services.ritual_claims)."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    ritual: OxydeRitual | None = Field(default=None, db_nullable=False, db_on_delete="CASCADE")
    sprint: OxydeSprint | None = Field(default=None, db_nullable=False, db_on_delete="CASCADE")
    user: OxydeUser | None = Field(default=None, db_nullable=False, db_on_delete="CASCADE")
    expires_at: DateTimeUTC = Field()

    class Meta:
        is_table = True
        table_name = "ritual_claims"
        indexes = [
            Index(("ritual_id", "sprint_id"), unique=True, name="ux_ritual_claims_ritual_sprint"),
            Index(("sprint_id",), name="ix_ritual_claims_sprint_id"),
            Index(("user_id",), name="ix_ritual_claims_user_id"),
        ]


class OxydeRitualRejection(Model):
    """A human sent a ticket-level GATE or REVIEW ritual back (CHT-1606).

    Rejecting keeps the gate pending: a REVIEW attestation is deleted, so
    the ritual reads as unattested and the agent attests again; a GATE
    request leaves its limbo blocker open, so the gate stays waiting until
    the requester asks again. This row is the record of what was refused,
    by whom and why, kept after the attestation is gone so the attesting
    agent can read the reason and history keeps it.

    ``attested_by`` is who the rejection is addressed to: the attester of
    a REVIEW attestation, or whoever opened the intent a GATE blocks.
    ``superseded_at`` is set when that person tries again (re-attests, or
    re-requests the gated transition) or a human completes the gate
    anyway, so "an outstanding rejection" is ``superseded_at IS NULL``.
    """

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    ritual: OxydeRitual | None = Field(default=None, db_on_delete="CASCADE")
    issue: OxydeIssue | None = Field(default=None, db_on_delete="CASCADE")
    attested_by: OxydeUser | None = Field(default=None, db_on_delete="SET NULL")
    attested_at: DateTimeUTC | None = Field(default=None)
    attestation_note: str | None = Field(default=None)
    artifact_ref: str | None = Field(default=None)
    rejected_by: OxydeUser | None = Field(default=None, db_on_delete="SET NULL")
    rejected_at: DateTimeUTC = Field(default_factory=lambda: datetime.now(timezone.utc))
    note: str = Field()
    superseded_at: DateTimeUTC | None = Field(default=None)

    @property
    def attester(self):
        """Attester user, set by service code after manual lookup."""
        return getattr(self, '_attester', None)

    @attester.setter
    def attester(self, value):
        self._attester = value

    @property
    def rejecter(self):
        """Rejecting user, set by service code after manual lookup."""
        return getattr(self, '_rejecter', None)

    @rejecter.setter
    def rejecter(self, value):
        self._rejecter = value

    class Meta:
        is_table = True
        table_name = "ritual_rejections"
        indexes = [
            Index(("ritual_id", "issue_id"), name="ritual_rejections_ritual_issue_idx"),
            # At most one unanswered rejection per (ritual, issue): two
            # admins rejecting at once cannot both land; the loser's
            # IntegrityError is the same 409 as a reject after a reject
            # (PR #353 review finding 3). Answered rows stay, one per round.
            Index(("ritual_id", "issue_id"), unique=True, name="uq_ritual_rejection_outstanding",
                  where="superseded_at IS NULL"),
            # authored_counts and the SET NULL on a user delete look these up.
            Index(("attested_by_id",), name="ritual_rejections_attested_by_idx"),
            Index(("rejected_by_id",), name="ritual_rejections_rejected_by_idx"),
        ]
