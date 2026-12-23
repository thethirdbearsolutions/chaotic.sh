package sh.chaotic.android.ui.inbox

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.withTimeoutOrNull
import sh.chaotic.android.R
import sh.chaotic.android.ui.home.HomeWrites
import sh.chaotic.android.ui.home.UndoOffer
import sh.chaotic.android.ui.markdown.MarkdownText
import sh.chaotic.sync.InboxAction
import sh.chaotic.sync.InboxEntry
import sh.chaotic.sync.WriteKind
import sh.chaotic.sync.WriteQueue

/**
 * What an inbox row can do (CHT-1613). A row offers a swipe only for what
 * its entry's server-sent actions allow: on a gate or review, right
 * approves and left rejects (asking for a reason); on anything else,
 * right marks it read and left archives it. Where the approval takes a
 * note, the row also has a button for one (CHT-2359), and a mention has
 * one to answer it (CHT-2393).
 */
class InboxRowActions(
    val onApprove: (InboxEntry) -> Unit = {},
    val onApproveWithNote: (InboxEntry) -> Unit = {},
    val onReject: (InboxEntry) -> Unit = {},
    val onReply: (InboxEntry) -> Unit = {},
    val onMarkRead: (InboxEntry) -> Unit = {},
    val onArchive: (InboxEntry) -> Unit = {},
)

/**
 * The undo snackbar for a swipe (CHT-1613). It stays up exactly as long
 * as the write waits to be sent (the queue's undo window), and its Undo
 * takes the write back. Not a Short duration: with a screen reader on,
 * Android stretches that well past the window, and an Undo tapped after
 * the write went would do nothing while looking as if it had worked.
 */
@Composable
fun UndoSnackbar(offer: UndoOffer?, host: SnackbarHostState, writes: HomeWrites) {
    val message = offer?.let { undoMessage(it) }
    val undo = stringResource(R.string.undo)
    LaunchedEffect(offer?.key) {
        if (offer == null || message == null) return@LaunchedEffect
        // Cancelling showSnackbar when the window closes dismisses it.
        val result = withTimeoutOrNull(WriteQueue.UNDO_MILLIS) {
            host.showSnackbar(message, actionLabel = undo, duration = SnackbarDuration.Indefinite)
        }
        if (result == SnackbarResult.ActionPerformed) writes.onUndo(offer.key) else writes.onUndoGone(offer.key)
    }
}

/** Says once that an Undo came too late: the write [label] names had already gone to the server. */
@Composable
fun TooLateSnackbar(label: String?, host: SnackbarHostState, onShown: () -> Unit) {
    val message = label?.let { stringResource(R.string.undo_too_late, it) }
    LaunchedEffect(label) {
        if (message == null) return@LaunchedEffect
        host.showSnackbar(message, duration = SnackbarDuration.Short)
        onShown()
    }
}

@Composable
private fun undoMessage(offer: UndoOffer): String = when (offer.kind) {
    WriteKind.APPROVE -> stringResource(R.string.undo_approved, offer.label)
    WriteKind.REJECT -> stringResource(R.string.undo_rejected, offer.label)
    WriteKind.REPLY -> stringResource(R.string.undo_replied, offer.label)
    WriteKind.MARK_READ -> stringResource(R.string.undo_marked_read, offer.label)
    else -> stringResource(R.string.undo_archived, offer.label)
}

/**
 * The reason a rejection needs: the server requires one, and the attester
 * reads it to know what to fix. Shown in place above the inbox rather than
 * as a dialog: a separate dialog window never lets the Compose tests on
 * Robolectric settle, and the list stays visible for context.
 */
@Composable
fun RejectPanel(entry: InboxEntry, onReject: (String) -> Unit, onCancel: () -> Unit, modifier: Modifier = Modifier) {
    NotePanel(
        entry = entry,
        text = NotePanelText(R.string.reject_title, R.string.reject_reason, R.string.inbox_reject),
        required = true,
        onSubmit = onReject,
        onCancel = onCancel,
        modifier = modifier,
    )
}

/**
 * An approval with something to say (CHT-2359), such as which option it
 * is: whoever asked for a review gets the note. Left empty it is a plain approval,
 * unless the entry's own action says it needs one (some gates do).
 */
@Composable
fun ApprovePanel(entry: InboxEntry, onApprove: (String) -> Unit, onCancel: () -> Unit, modifier: Modifier = Modifier) {
    val required = entry.action(InboxAction.APPROVE)?.note == InboxAction.NOTE_REQUIRED
    // Only a review's note is sent to whoever asked; a gate's stays on the ticket.
    val hint = when {
        required -> R.string.approve_note_required
        entry.kind == REVIEW_REQUESTED -> R.string.approve_note
        else -> R.string.approve_note_kept
    }
    NotePanel(
        entry = entry,
        text = NotePanelText(R.string.approve_title, hint, R.string.inbox_approve),
        required = required,
        onSubmit = onApprove,
        onCancel = onCancel,
        modifier = modifier,
    )
}

/**
 * The answer to a mention (CHT-2393), under what was asked in full: the
 * row shows only its start. [draft] is what was typed here before, so an
 * undone or refused reply is not lost; [onDraft] keeps it.
 */
@Composable
fun ReplyPanel(
    entry: InboxEntry,
    draft: String,
    onDraft: (String) -> Unit,
    onReply: (String) -> Unit,
    onCancel: () -> Unit,
    modifier: Modifier = Modifier,
    listed: Boolean = true,
) {
    val field = remember { FocusRequester() }
    LaunchedEffect(entry.id) { field.requestFocus() }
    PanelCard(
        title = stringResource(R.string.reply_title, entry.issueIdentifier ?: entry.documentTitle ?: entry.title),
        asked = entry.body,
        modifier = modifier,
        buttons = {
            TextButton(onClick = onCancel) { Text(stringResource(R.string.cancel)) }
            TextButton(onClick = { onReply(draft) }, enabled = listed && draft.isNotBlank()) {
                Text(stringResource(R.string.reply_send))
            }
        },
    ) {
        if (!listed) Text(stringResource(R.string.reply_gone), color = MaterialTheme.colorScheme.error)
        OutlinedTextField(
            value = draft,
            onValueChange = onDraft,
            label = { Text(stringResource(R.string.reply_text)) },
            minLines = 2,
            maxLines = REPLY_MAX_LINES,
            modifier = Modifier.fillMaxWidth().focusRequester(field),
        )
    }
}

/**
 * A panel above the inbox: what it is about, what was [asked], and
 * [content]. Where there is little room (the keyboard is up, the phone is
 * on its side) all of that scrolls, and the [buttons] stay in view.
 */
@Composable
private fun PanelCard(
    title: String,
    asked: String?,
    buttons: @Composable RowScope.() -> Unit,
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    Card(modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp).semantics { paneTitle = title }) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Column(
                Modifier.weight(1f, fill = false).verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(title, style = MaterialTheme.typography.titleMedium)
                asked?.takeIf { it.isNotBlank() }?.let { text ->
                    Box(Modifier.heightIn(max = QUESTION_MAX_HEIGHT).verticalScroll(rememberScrollState())) {
                        MarkdownText(text)
                    }
                }
                content()
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End, content = buttons)
        }
    }
}

/** A longer question scrolls, so that the answer stays in view under it. */
private val QUESTION_MAX_HEIGHT = 200.dp
private const val REPLY_MAX_LINES = 6

private const val REVIEW_REQUESTED = "review_requested"
private const val SPRINT_RITUAL = "sprint_ritual"

/** A [NotePanel]'s string resources: its title (given what it is about), the field's label, the button. */
private class NotePanelText(val title: Int, val label: Int, val submit: Int)

@Composable
private fun NotePanel(
    entry: InboxEntry,
    text: NotePanelText,
    required: Boolean,
    onSubmit: (String) -> Unit,
    onCancel: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var note by rememberSaveable(entry.id) { mutableStateOf("") }
    PanelCard(
        title = stringResource(text.title, entry.issueIdentifier ?: entry.title),
        // A sprint ritual has no ticket to open, so what it asks is said here.
        asked = entry.body.takeIf { entry.kind == SPRINT_RITUAL },
        modifier = modifier,
        buttons = {
            TextButton(onClick = onCancel) { Text(stringResource(R.string.cancel)) }
            TextButton(onClick = { onSubmit(note) }, enabled = !required || note.isNotBlank()) {
                Text(stringResource(text.submit))
            }
        },
    ) {
        OutlinedTextField(
            value = note,
            onValueChange = { note = it },
            label = { Text(stringResource(text.label)) },
            minLines = 2,
            modifier = Modifier.fillMaxWidth(),
        )
    }
}
