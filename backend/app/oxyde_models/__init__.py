"""Oxyde ORM models."""
# Importing app.oxyde_db at package load installs the QueryManager.create patch
# that applies Pydantic default_factory values on insert. Without this, every
# model with a defaulted non-PK column (created_at, updated_at, etc.) hits
# NOT NULL violations the moment a service calls `objects.create()`.
from app import oxyde_db as _oxyde_db  # noqa: F401

from app.oxyde_models.user import OxydeUser
from app.oxyde_models.user_avatar import OxydeUserAvatar
from app.oxyde_models.team import OxydeTeam, OxydeTeamActivity, OxydeTeamMember, OxydeTeamInvitation
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.sprint import OxydeSprint
from app.oxyde_models.api_key import OxydeAPIKey
from app.oxyde_models.label import OxydeLabel
from app.oxyde_models.document import (
    OxydeDocument,
    OxydeDocumentComment,
    OxydeDocumentActivity,
    OxydeDocumentIssue,
    OxydeDocumentLabel,
)
from app.oxyde_models.issue import (
    OxydeIssue,
    OxydeIssueComment,
    OxydeIssueActivity,
    OxydeIssueFormerParent,
    OxydeIssueRelation,
    OxydeIssueCommentRecipient,
    OxydeIssueLabel,
    OxydeTicketLimbo,
    OxydeTicketLimboBlocker,
    OxydeBudgetTransaction,
)
from app.oxyde_models.ritual import (
    OxydeRitual,
    OxydeRitualGroup,
    OxydeRitualAttestation,
    OxydeRitualClaim,
    OxydeRitualRejection,
)
from app.oxyde_models.inbox import OxydeInboxEntry
from app.oxyde_models.template import OxydeTemplate
from app.oxyde_models.oauth import (
    OxydeOAuthClient,
    OxydeOAuthAuthorizationRequest,
    OxydeHolderSession,
    OxydeAuthToken,
    OxydeRevocationEvent,
)
from app.oxyde_models.push import OxydePushDevice, OxydePushPreference
from app.oxyde_models.idempotency import OxydeIdempotencyRecord
from app.oxyde_models.email_verification import OxydeEmailVerificationCode
from app.oxyde_models.attachment import OxydeAttachment
from app.oxyde_models.stored_file import OxydeStoredFile
from app.oxyde_models.issue_alias import OxydeIssueAlias
from app.oxyde_models.access_policy import OxydeAccessPolicy
from app.oxyde_models.quota import OxydeQuotaReading
from app.oxyde_models.pace import OxydePace
from app.oxyde_models.project_owner import OxydeProjectOwner
from app.oxyde_models.crew import OxydeCrew, OxydeCrewMember
from app.oxyde_models.room import OxydeRoom, OxydeRoomPerson

__all__ = [
    "OxydeAccessPolicy",
    "OxydeAttachment",
    "OxydeStoredFile",
    "OxydeIssueAlias",
    "OxydeEmailVerificationCode",
    "OxydeIdempotencyRecord",
    "OxydePace",
    "OxydeProjectOwner",
    "OxydeCrew",
    "OxydeCrewMember",
    "OxydeRoom",
    "OxydeRoomPerson",
    "OxydePushDevice",
    "OxydePushPreference",
    "OxydeQuotaReading",
    "OxydeUser",
    "OxydeUserAvatar",
    "OxydeTeam",
    "OxydeTeamMember",
    "OxydeTeamInvitation",
    "OxydeTeamActivity",
    "OxydeProject",
    "OxydeSprint",
    "OxydeAPIKey",
    "OxydeLabel",
    "OxydeDocument",
    "OxydeDocumentComment",
    "OxydeDocumentActivity",
    "OxydeDocumentIssue",
    "OxydeDocumentLabel",
    "OxydeIssue",
    "OxydeIssueComment",
    "OxydeIssueActivity",
    "OxydeIssueFormerParent",
    "OxydeIssueRelation",
    "OxydeIssueCommentRecipient",
    "OxydeIssueLabel",
    "OxydeTicketLimbo",
    "OxydeTicketLimboBlocker",
    "OxydeBudgetTransaction",
    "OxydeRitual",
    "OxydeRitualGroup",
    "OxydeRitualAttestation",
    "OxydeRitualClaim",
    "OxydeRitualRejection",
    "OxydeInboxEntry",
    "OxydeTemplate",
    "OxydeOAuthClient",
    "OxydeOAuthAuthorizationRequest",
    "OxydeHolderSession",
    "OxydeAuthToken",
    "OxydeRevocationEvent",
]
