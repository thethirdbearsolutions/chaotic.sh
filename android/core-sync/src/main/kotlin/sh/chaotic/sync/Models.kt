package sh.chaotic.sync

// What the app caches, in its own shape rather than the generated API
// models: only the fields the screens draw, with timestamps already parsed.
// Enum-like fields (`kind`, `status`, `priority`, `type`) are kept as the
// server's wire value. One a newer server adds cannot be: the generated
// client decodes it to a placeholder, which is stored as [UNKNOWN_VALUE]
// and shown with a neutral label.

/** An enum value this app's client does not know (a newer server's). */
const val UNKNOWN_VALUE = "unknown"

/** A person, or an agent with the person who owns it (the server's PrincipalSummary). */
data class Principal(
    val id: String,
    val name: String,
    val isAgent: Boolean = false,
    val ownerName: String? = null,
    /** An agent no session is awake as (CHT-2379). Known only for those the assignee picker offers. */
    val asleep: Boolean = false,
)

data class Team(val id: String, val name: String, val key: String)

/**
 * One call the server says the recipient can make on an inbox entry
 * (CHT-1607), so the app never builds these paths itself. [kind] and
 * [note] are the server's wire values (`approve`, `reject`, `reply`,
 * `mark_read`, `archive`; `none`, `optional`, `required`).
 */
data class InboxAction(val kind: String, val path: String, val note: String = NOTE_NONE) {
    companion object {
        const val APPROVE = "approve"
        const val REJECT = "reject"
        const val REPLY = "reply"
        const val MARK_READ = "mark_read"
        const val ARCHIVE = "archive"
        const val NOTE_NONE = "none"
        const val NOTE_REQUIRED = "required"
    }
}

/** One open inbox entry. Resolved and archived ones are never stored: they are tombstones. */
data class InboxEntry(
    val id: String,
    val teamId: String,
    val kind: String,
    val title: String,
    val body: String? = null,
    val projectId: String? = null,
    val issueId: String? = null,
    val issueIdentifier: String? = null,
    /** What its issue is called; null for none, and from a server older than CHT-2394. */
    val issueTitle: String? = null,
    /** The ritual a decision is about (CHT-2394). */
    val ritualName: String? = null,
    val documentId: String? = null,
    val documentTitle: String? = null,
    val source: Principal? = null,
    val createdAtMillis: Long,
    /** Microseconds, the server's own precision, so two changes in one millisecond still order. */
    val updatedAtMicros: Long,
    val read: Boolean = false,
    /** What the person may do with it, as of the last sync (CHT-1613). */
    val actions: List<InboxAction> = emptyList(),
) {
    /** The action of [kind] the server offered, if it did. */
    fun action(kind: String): InboxAction? = actions.firstOrNull { it.kind == kind }
}

data class Issue(
    val id: String,
    val teamId: String,
    val projectId: String,
    val identifier: String,
    val title: String,
    val description: String? = null,
    val status: String,
    val priority: String,
    val estimate: Int? = null,
    val assignee: Principal? = null,
    val updatedAtMillis: Long,
    /** When the person last opened it on this device; the cache keeps what was opened in the last week. */
    val openedAtMillis: Long,
)

data class Comment(
    val id: String,
    val issueId: String,
    val author: Principal? = null,
    val content: String,
    val createdAtMillis: Long,
    /** Written on this device and not yet taken by the server (CHT-1613). Never stored: the write queue holds it. */
    val pending: Boolean = false,
)

data class Activity(
    val id: String,
    val issueId: String,
    val type: String,
    val field: String? = null,
    val oldValue: String? = null,
    val newValue: String? = null,
    val actor: Principal? = null,
    val createdAtMillis: Long,
)

data class IssueDetail(val issue: Issue, val comments: List<Comment>, val activity: List<Activity>)

data class Project(val id: String, val teamId: String, val name: String, val key: String)

/** One project's current sprint, as its card draws it. */
data class SprintCard(
    val projectId: String,
    val teamId: String,
    val projectName: String,
    val projectKey: String,
    val sprintId: String,
    val sprintName: String,
    /** Null for an unlimited sprint. */
    val budget: Int?,
    val pointsSpent: Int,
    val limbo: Boolean,
    /** What a sprint in limbo is waiting on: each ritual, and who may answer it. Empty unless [limbo]. */
    val pendingRituals: List<String> = emptyList(),
)
