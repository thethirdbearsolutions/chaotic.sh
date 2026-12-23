package sh.chaotic.android.ui.inbox

import androidx.compose.runtime.Composable
import androidx.compose.runtime.MutableState
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import sh.chaotic.sync.InboxEntry
import sh.chaotic.sync.InboxSections

/**
 * The mention being answered and what was typed to each (CHT-2393). Both
 * are kept over a rotation, a visit to the ticket and a stopped process,
 * and a draft over an undo or a refusal as well. The entry itself is
 * looked up in the inbox, so the panel knows when it has gone from there.
 */
class Replying(
    private val openId: MutableState<String?>,
    private val drafts: MutableState<Map<String, String>>,
    private val lastSeen: MutableState<InboxEntry?>,
    private val current: InboxEntry?,
) {
    /** The entry the panel is open for, if it is. */
    val entry: InboxEntry? get() = openId.value?.let { id -> current ?: lastSeen.value?.takeIf { it.id == id } }

    /** False once it is answered or archived, here or elsewhere: a reply could not be sent. */
    val listed: Boolean get() = current != null

    var draft: String
        get() = openId.value?.let { drafts.value[it] }.orEmpty()
        set(text) {
            openId.value?.let { drafts.value = drafts.value + (it to text) }
        }

    fun open(entry: InboxEntry) {
        lastSeen.value = entry
        openId.value = entry.id
    }

    fun close() {
        openId.value = null
    }
}

@Composable
fun rememberReplying(inbox: InboxSections): Replying {
    val openId = rememberSaveable { mutableStateOf<String?>(null) }
    val drafts = rememberSaveable { mutableStateOf(mapOf<String, String>()) }
    val lastSeen = remember { mutableStateOf<InboxEntry?>(null) }
    val current = openId.value?.let { id -> (inbox.forYou + inbox.needsYou).firstOrNull { it.id == id } }
    // Kept on every look, not only when opened: after a rotation nothing else holds the entry once it is gone.
    if (current != null) SideEffect { lastSeen.value = current }
    return Replying(openId, drafts, lastSeen, current)
}
