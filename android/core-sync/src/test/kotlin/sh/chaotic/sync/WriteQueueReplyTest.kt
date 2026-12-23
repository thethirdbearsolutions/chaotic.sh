package sh.chaotic.sync

import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull

/** Answering a mention from its inbox row (CHT-2393). */
class WriteQueueReplyTest {
    private val remote = FakeRemote()
    private val store = InMemoryCacheStore()
    private val stale = mutableListOf<String>()
    private val queue = WriteQueue(
        remote,
        CacheSession(store) { OWNER },
        nowMillis = { 1_000_000L },
        onIssueStale = { stale += it },
    )

    private val mention = entry("m1", kind = "mention").copy(
        issueId = "i1",
        issueIdentifier = "CHT-1",
        actions = listOf(
            InboxAction(InboxAction.REPLY, "/api/inbox/m1/reply", "required"),
            InboxAction(InboxAction.ARCHIVE, "/api/inbox/m1/archive"),
        ),
    )

    init {
        runBlocking {
            store.claim(OWNER)
            store.applyInbox(InboxChange(false, listOf(mention), emptySet(), setOf(TEAM_A), "c"))
        }
    }

    /** The entry leaves at once, and the issue is fetched again for its new comment. */
    @Test
    fun aReplyGoesAndClearsTheEntry() = runTest {
        assertNotNull(queue.reply(mention, " Eastern\n", undoMillis = 0))
        assertEquals(emptyList(), PendingOverlay.inbox(store.inbox(), store.pendingWrites()))
        assertEquals(FlushOutcome.Done(null), queue.flush())

        val sent = remote.writesSent.single()
        assertEquals("/api/inbox/m1/reply", sent.path)
        assertEquals(buildJsonObject { put("note", "Eastern") }, sent.body)
        assertEquals(emptyList(), store.inbox())
        assertEquals(listOf("i1"), stale)
    }

    @Test
    fun nothingIsQueuedForABlankReplyOrWithoutTheAction() = runTest {
        assertNull(queue.reply(mention, "  "))
        assertNull(queue.reply(mention.copy(actions = emptyList()), "Eastern"))
        assertEquals(emptyList(), store.pendingWrites())
    }

    @Test
    fun aRefusedReplyKeepsItsText() = runTest {
        remote.answerWrite = { Remote.HttpError(403, message = "This key cannot write.") }
        assertNotNull(queue.reply(mention, "Eastern", undoMillis = 0))
        queue.flush()

        assertEquals("Eastern", store.refusals().single().value)
        assertEquals(listOf("m1"), store.inbox().map { it.id })
    }

    /** Answered on the web meanwhile: the row goes, the text is kept, and nothing is posted twice. */
    @Test
    fun aReplyToAnAnsweredMentionSettlesTheEntryAndKeepsItsText() = runTest {
        remote.answerWrite = { Remote.HttpError(409, WriteQueue.ALREADY_ARCHIVED, message = "already answered") }
        assertNotNull(queue.reply(mention, "Eastern", undoMillis = 0))
        queue.flush()

        assertEquals("Eastern", store.refusals().single().value)
        assertEquals(emptyList(), store.inbox())
    }

    /** Archiving the row later must not drop a reply that is stuck: it is the person's own words. */
    @Test
    fun anArchiveDoesNotSupersedeAReply() = runTest {
        remote.answerWrite = { Remote.HttpError(500, message = "down") }
        val key = assertNotNull(queue.reply(mention, "Eastern", undoMillis = 0))
        store.rescheduleWrite(key, WriteQueue.MAX_ATTEMPTS, 0)
        remote.answerWrite = { Remote.Ok(Unit) }
        assertNotNull(queue.archive(mention, undoMillis = 0))
        queue.flush()

        assertEquals(listOf(key), store.pendingWrites().map { it.key })
    }
}
