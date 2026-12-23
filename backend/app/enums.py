"""Pure enum definitions shared across the codebase.

These are str/Enum subclasses with NO framework dependencies.
Extracted from app/models/*.py to decouple from SQLAlchemy model files.
"""
from enum import Enum


# --- Issue enums ---

class IssueStatus(str, Enum):
    """Issue status."""
    BACKLOG = "backlog"
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    IN_REVIEW = "in_review"
    DONE = "done"
    CANCELED = "canceled"


# Statuses after which a ticket is closed (done or abandoned).
CLOSED_STATUSES = frozenset({IssueStatus.DONE, IssueStatus.CANCELED})


class IssuePriority(str, Enum):
    """Issue priority."""
    NO_PRIORITY = "no_priority"
    URGENT = "urgent"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class IssueType(str, Enum):
    """Issue type."""
    TASK = "task"
    BUG = "bug"
    FEATURE = "feature"
    CHORE = "chore"
    DOCS = "docs"
    TECH_DEBT = "tech_debt"
    REFACTOR = "refactor"
    EPIC = "epic"


class IssueRelationType(str, Enum):
    """Type of relationship between issues."""
    BLOCKS = "blocks"
    RELATES_TO = "relates_to"
    DUPLICATES = "duplicates"


class ActivityType(str, Enum):
    """Type of activity."""
    CREATED = "created"
    UPDATED = "updated"
    STATUS_CHANGED = "status_changed"
    PRIORITY_CHANGED = "priority_changed"
    ASSIGNED = "assigned"
    UNASSIGNED = "unassigned"
    COMMENTED = "commented"
    LABELED = "labeled"
    UNLABELED = "unlabeled"
    MOVED_TO_SPRINT = "moved_to_sprint"
    REMOVED_FROM_SPRINT = "removed_from_sprint"
    RITUAL_ATTESTED = "ritual_attested"
    RITUAL_APPROVED = "ritual_approved"
    RITUAL_REJECTED = "ritual_rejected"  # CHT-1606: a human sent a gate/review back; field_name=ritual, new_value=reason
    INTENT_OPENED = "intent_opened"
    INTENT_CLEARED = "intent_cleared"
    INTENT_CANCELED = "intent_canceled"
    LEASE_EXPIRED = "lease_expired"  # CHT-1246: lazy auto-release of a stale claim
    EMAIL_DELIVERY_FAILED = "email_delivery_failed"  # CHT-1251: loud note when a configured SMTP send fails
    MOVED = "moved"  # CHT-2106: moved to another project; old_value/new_value = old/new identifier


# --- Sprint enums ---

class SprintStatus(str, Enum):
    """Sprint status."""
    PLANNED = "planned"
    ACTIVE = "active"
    COMPLETED = "completed"


# --- Ritual enums ---

class RitualTrigger(str, Enum):
    """When a ritual is required."""
    EVERY_SPRINT = "every_sprint"  # Required every sprint close
    TICKET_CLOSE = "ticket_close"  # Required when closing a ticket
    TICKET_CLAIM = "ticket_claim"  # Required when claiming a ticket (→ in_progress)


class ApprovalMode(str, Enum):
    """How ritual attestation is approved."""
    AUTO = "auto"        # Agent attestation clears immediately
    REVIEW = "review"    # Human must approve attestation
    GATE = "gate"        # Human must perform (agent cannot attest)


class RitualArtifact(str, Enum):
    """What an attestation must point at to count (CHT-1359). None means
    the note alone is the evidence."""
    DOCUMENT = "document"  # a Chaotic document the attester wrote for this ritual
    URL = "url"            # a link (a PR review comment, a report) outside Chaotic


class OwnerReview(str, Enum):
    """What a REVIEW ritual does when the owner of the ticket's part may
    answer it and nobody can (CHT-2456). None on the ritual: only a team
    admin answers."""
    WAIT = "wait"  # for a team admin, as every review does
    PASS = "pass"  # let it through, saying so; any ticket without an owner too


class SelectionMode(str, Enum):
    """How rituals in a group are selected."""
    RANDOM_ONE = "random_one"      # Pick one ritual randomly (weighted)
    ROUND_ROBIN = "round_robin"    # Rotate through rituals per sprint
    PERCENTAGE = "percentage"      # Each ritual has independent X% chance


# --- Document enums ---

class DocumentActivityType(str, Enum):
    """Type of document activity."""
    CREATED = "doc_created"
    UPDATED = "doc_updated"
    DELETED = "doc_deleted"
    COMMENTED = "doc_commented"


# --- Team enums ---

class TeamRole(str, Enum):
    """Team member roles."""
    OWNER = "owner"
    ADMIN = "admin"
    MEMBER = "member"


class InvitationStatus(str, Enum):
    """Invitation status."""
    PENDING = "pending"
    ACCEPTED = "accepted"
    DECLINED = "declined"
    EXPIRED = "expired"


class TeamActivityAction(str, Enum):
    """What a team_activities row records (CHT-1843, CHT-1845).

    Who did it is ``actor_id``; whom it concerns, ``target_user_id``. A
    member leaving on their own is MEMBER_REMOVED with actor and target
    the same user. OWNERSHIP_TRANSFERRED (CHT-1848) is the transfer as a
    whole, actor the owner who handed it on, target the new owner; the
    two role changes it makes are logged as ROLE_CHANGED rows beside it,
    so that ``action=role_changed`` lists every change of role.
    INVITATION_INVALIDATED (CHT-1868) is an admin or owner invitation
    voided because its sender may no longer send it: when they are
    removed or given a lower role (CHT-2374, actor whoever did it), when
    their account is deleted (actor that account), or when its accept was
    refused for that reason (actor and target the account that tried to
    accept it). It stays in
    the table with status EXPIRED. An invitation expiring with
    time is not logged.
    """
    MEMBER_ADDED = "member_added"
    MEMBER_REMOVED = "member_removed"
    ROLE_CHANGED = "role_changed"
    INVITATION_CREATED = "invitation_created"
    INVITATION_CANCELLED = "invitation_cancelled"
    INVITATION_ACCEPTED = "invitation_accepted"
    VERIFICATION_CODE_ISSUED = "verification_code_issued"
    OWNERSHIP_TRANSFERRED = "ownership_transferred"
    INVITATION_INVALIDATED = "invitation_invalidated"


# --- Project enums ---

class EstimateScale(str, Enum):
    """Available estimation scales for projects."""
    FIBONACCI = "fibonacci"           # 1, 2, 3, 5, 8, 13, 21
    LINEAR = "linear"                 # 1, 2, 3, 4, 5, 6, 7, 8, 9, 10
    POWERS_OF_2 = "powers_of_2"       # 1, 2, 4, 8, 16, 32, 64
    TSHIRT = "tshirt"                 # XS, S, M, L, XL (stored as 1, 2, 3, 5, 8)


class UnestimatedHandling(str, Enum):
    """How to handle unestimated issues for sprint budget."""
    DEFAULT_ONE_POINT = "default_one_point"      # Count as 1 point
    BLOCK_UNTIL_ESTIMATED = "block_until_estimated"  # Block completion


class ReadyStatuses(str, Enum):
    """Which not-started statuses `issue ready` lists (CHT-2357)."""
    BACKLOG_AND_TODO = "backlog_and_todo"  # Everything filed and not started
    TODO = "todo"  # Only what someone moved to todo


# --- Ticket limbo enums ---

class LimboType(str, Enum):
    """Type of limbo - what action was blocked."""
    CLAIM = "claim"  # User tried to move ticket to in_progress
    CLOSE = "close"  # User tried to move ticket to done/cancelled


# --- Inbox enums (CHT-1250) ---

class InboxEntryKind(str, Enum):
    """What kind of 'awaiting you' item an inbox entry represents."""
    GATE_PENDING = "gate_pending"          # A GATE ritual is blocking a ticket; any team admin can complete it
    MENTION = "mention"                    # Someone @mentioned this user in a comment
    ASSIGNMENT = "assignment"               # An issue was assigned to this user
    REVIEW_REQUESTED = "review_requested"  # A REVIEW ritual was attested; an admin must approve it
    AGENT_STATUS = "agent_status"          # Someone else deactivated/reactivated an agent this user created, or a departing member's agent keys were revoked (admins), or someone's rename or team join moved the agent's @handle (CHT-1778)
    GATE_REJECTED = "gate_rejected"        # A human rejected this user's (or their agent's) gate request or review attestation (CHT-1606)
    REVIEW_APPROVED = "review_approved"    # A human approved this user's (or their agent's) review attestation and left a note (CHT-2359)
    PUSH_DEVICE_ADDED = "push_device_added"  # A device was registered for this user's push notifications, or its endpoint changed (CHT-1604)
    SPRINT_RITUAL = "sprint_ritual"        # A sprint in limbo waits on an admin: a GATE sprint ritual to sign off, or a REVIEW sprint ritual attested and awaiting approval (CHT-2032)
    PART_CHANGED = "part_changed"          # Someone changed files this user looks after (CHT-2455); quiet, so not pushed unless they turn it on
    PART_REVIEW = "part_review"            # The same, and it needs their review, quiet too: asked for, or one of their always_review paths (CHT-2455)
    CHILDREN_CLOSED = "children_closed"    # An open issue this user owns was left with no open sub-issues by a path nobody was asked on: a cleared intent's auto-close, or a delete (CHT-1909)


class InboxEntryState(str, Enum):
    """Where an inbox entry stands, for a syncing client (CHT-1607).
    Derived from the entry's timestamps, never stored. A RESOLVED or
    ARCHIVED entry is a tombstone: the device drops it."""
    OPEN = "open"            # Still in the inbox (read or not)
    RESOLVED = "resolved"    # What it asked for was settled elsewhere: the gate completed, the review decided, the rejection answered
    ARCHIVED = "archived"    # The recipient archived it


class InboxActionKind(str, Enum):
    """A one-call action an inbox entry offers its recipient (CHT-1607)."""
    APPROVE = "approve"      # Complete a GATE, or approve a REVIEW attestation
    REJECT = "reject"        # Send a GATE request or REVIEW attestation back, with a note (CHT-1606)
    MARK_READ = "mark_read"
    ARCHIVE = "archive"
    REPLY = "reply"          # Answer a mention with a comment where it was made, and archive it (CHT-2393)


class InboxActionNote(str, Enum):
    """Whether an inbox action takes a `note` in its JSON body."""
    NONE = "none"            # Send no body
    OPTIONAL = "optional"    # Send {} or {"note": "..."}
    REQUIRED = "required"    # Send {"note": "..."}; an empty note is refused


# --- Agent identity enums (CHT-1497) ---

class AgentKind(str, Enum):
    """What kind of agent a users row is. NULL for a human.

    ASSISTANT is every hand-made agent (0023 backfills it). SERVICE is a
    registrar: a harness agent with `can_register`, which mints session
    identities and does nothing else (CHT-1498). SESSION is an identity a
    registrar registered for one harness session, keyed by
    `external_ref`."""
    ASSISTANT = "assistant"
    SERVICE = "service"
    SESSION = "session"


# --- Token store enums (CHT-1515) ---

class HolderVia(str, Enum):
    """How a holder session came to hold its principal (design doc
    "MCP OAuth and token service" §4.1). OAUTH: a human consented to an
    OAuth client acting as the principal. CLAIM_TICKET: a single-use
    claim ticket was redeemed. GRANTEE_CREDENTIAL: a grantee's `ck_` key
    claimed the identity directly. APP: a human signed in to a built-in
    first-party app (``app.oauth.builtin``, CHT-1602); the session acts
    as that human, for the whole server, never at /mcp. WEB_LOGIN joins
    with CHT-1524."""
    OAUTH = "oauth"
    CLAIM_TICKET = "claim_ticket"
    GRANTEE_CREDENTIAL = "grantee_credential"
    APP = "app"


class TokenKind(str, Enum):
    """What an `auth_tokens` row is. Each kind has its own prefix on the
    wire (TokenService): `cac_`, `cat_`, `crt_`, `cct_`."""
    AUTH_CODE = "auth_code"
    ACCESS = "access"
    REFRESH = "refresh"
    CLAIM_TICKET = "claim_ticket"


class OAuthClientRegistration(str, Enum):
    """How an OAuth client is known (CHT-1518): a Client ID Metadata
    Document fetched from its URL-shaped client_id, RFC 7591 dynamic
    registration, or a client built into this server."""
    CIMD = "cimd"
    DCR = "dcr"
    BUILTIN = "builtin"


class RevocationTarget(str, Enum):
    """What a `revocation_events` row revoked (CHT-1515; RevocationService,
    CHT-1449)."""
    HOLDER_SESSION = "holder_session"
    API_KEY = "api_key"
    OAUTH_CLIENT = "oauth_client"
    IDENTITY = "identity"
    GRANT = "grant"
    MEMBER = "member"
    BULK = "bulk"


# --- Push notification enums (CHT-1604) ---

class PushTransport(str, Enum):
    """How the server delivers to a `push_devices` row (CHT-1604).

    WEB_PUSH: standard Web Push (RFC 8030) with VAPID (RFC 8292) and an
    aes128gcm payload encrypted to the device's keys (RFC 8291), POSTed
    to the device's endpoint URL. UnifiedPush distributors such as ntfy
    accept it. The only transport today.

    A later transport (an FCM relay, CHT-1608) is a new member here and
    nothing else: the column stores the member's name as text, so adding
    one needs no migration, and `p256dh`/`auth` are nullable in the table
    for a transport that has no per-device keys."""
    WEB_PUSH = "web_push"
