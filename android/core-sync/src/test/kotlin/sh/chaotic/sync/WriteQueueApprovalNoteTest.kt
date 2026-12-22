package sh.chaotic.sync

import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull

/** An approval that says something (CHT-2359). */
class WriteQueueApprovalNoteTest {
    private val remote = FakeRemote()
    private val store = InMemoryCacheStore()
    private val queue = WriteQueue(remote, CacheSession(store) { OWNER }, nowMillis = { 1_000_000L })

    private val gate = entry("g1", kind = "gate_pending").copy(
        issueId = "i1",
        issueIdentifier = "CHT-1",
        actions = listOf(InboxAction(InboxAction.APPROVE, "/api/rituals/r1/complete-issue/i1", "optional")),
    )

    init {
        runBlocking {
            store.claim(OWNER)
            store.applyInbox(InboxChange(false, listOf(gate), emptySet(), setOf(TEAM_A), "c"))
        }
    }

    /** Trimmed, and a blank one is a plain approval. */
    @Test
    fun anApprovalsNoteGoesWithIt() = runTest {
        assertNotNull(queue.approve(gate, note = " Option B\n", undoMillis = 0))
        assertEquals(FlushOutcome.Done(null), queue.flush())
        store.applyInbox(InboxChange(false, listOf(gate), emptySet(), setOf(TEAM_A), "c2"))
        assertNotNull(queue.approve(gate, note = "  ", undoMillis = 0))
        assertEquals(FlushOutcome.Done(null), queue.flush())

        assertEquals(
            listOf(buildJsonObject { put("note", "Option B") }, JsonObject(emptyMap())),
            remote.writesSent.map { it.body },
        )
    }

    @Test
    fun aRefusedApprovalKeepsItsNote() = runTest {
        remote.answerWrite = {
            Remote.HttpError(409, "ritual_already_resolved", message = "Already approved by Grace.")
        }
        assertNotNull(queue.approve(gate, note = "Option B", undoMillis = 0))
        queue.flush()

        assertEquals("Option B", store.refusals().single().value)
    }
}
