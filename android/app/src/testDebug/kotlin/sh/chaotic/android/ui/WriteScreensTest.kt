package sh.chaotic.android.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.StateRestorationTester
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeLeft
import androidx.compose.ui.test.swipeRight
import org.junit.Rule
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import sh.chaotic.android.ui.home.HomeContent
import sh.chaotic.android.ui.home.HomeState
import sh.chaotic.android.ui.home.HomeWrites
import sh.chaotic.android.ui.home.UndoOffer
import sh.chaotic.android.ui.inbox.RejectPanel
import sh.chaotic.android.ui.issue.Fetch
import sh.chaotic.android.ui.issue.IssueContent
import sh.chaotic.android.ui.issue.IssueState
import sh.chaotic.android.ui.issue.IssueWrites
import sh.chaotic.android.ui.issue.Members
import sh.chaotic.android.ui.theme.ChaoticTheme
import sh.chaotic.sync.Activity
import sh.chaotic.sync.Comment
import sh.chaotic.sync.InboxAction
import sh.chaotic.sync.InboxEntry
import sh.chaotic.sync.InboxSections
import sh.chaotic.sync.Issue
import sh.chaotic.sync.IssueDetail
import sh.chaotic.sync.PendingWrite
import sh.chaotic.sync.Principal
import sh.chaotic.sync.WriteKind
import sh.chaotic.sync.WriteQueue
import sh.chaotic.sync.WriteRefusal
import kotlin.test.Test
import kotlin.test.assertEquals

/** Compose UI tests of the write actions (CHT-1613), on Robolectric like [ScreensTest]. */
@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "w411dp-h1200dp")
class WriteScreensTest {
    @get:Rule
    val compose = createComposeRule()

    private val now = 1_800_000_000_000L

    private val gate = InboxEntry(
        id = "g1", teamId = "t1", kind = "gate_pending", title = "Gate: human review", issueId = "i1",
        issueIdentifier = "CHT-1611", source = Principal("a", "Claude", isAgent = true, ownerName = "ethan"),
        createdAtMillis = now - 60_000, updatedAtMicros = 1,
        actions = listOf(
            InboxAction(InboxAction.APPROVE, "/api/rituals/r1/complete-issue/i1", "optional"),
            InboxAction(InboxAction.REJECT, "/api/rituals/r1/reject-issue/i1", "required"),
            InboxAction(InboxAction.ARCHIVE, "/api/inbox/g1/archive"),
        ),
    )
    private val mention = InboxEntry(
        id = "m1", teamId = "t1", kind = "mention", title = "Mentioned you", issueId = "i2",
        issueIdentifier = "CHT-1600", source = Principal("u", "Ada"),
        createdAtMillis = now - 120_000, updatedAtMicros = 2,
        actions = listOf(
            InboxAction(InboxAction.MARK_READ, "/api/inbox/m1/read"),
            InboxAction(InboxAction.ARCHIVE, "/api/inbox/m1/archive"),
        ),
    )

    /** Every call the screen made, as "what:argument". */
    private val calls = mutableListOf<String>()

    private val homeWrites = HomeWrites(
        onApprove = { entry, note -> calls += listOfNotNull("approve", entry.id, note).joinToString(":") },
        onReject = { entry, note -> calls += "reject:${entry.id}:$note" },
        onReply = { entry, text -> calls += "reply:${entry.id}:$text" },
        onMarkRead = { calls += "read:${it.id}" },
        onArchive = { calls += "archive:${it.id}" },
        onUndo = { calls += "undo:$it" },
        onUndoGone = { calls += "gone:$it" },
        onDismissRefusal = { calls += "dismiss:$it" },
        onRetry = { calls += "retry:$it" },
        onDiscard = { calls += "discard:$it" },
    )

    private fun home(state: HomeState) = compose.setContent {
        ChaoticTheme {
            HomeContent(
                state = state,
                nowMillis = now,
                onRefresh = {},
                onSelectTab = {},
                onSelectTeam = {},
                onOpen = { calls += "open:${it.id}" },
                onSignOut = {},
                writes = homeWrites,
            )
        }
    }

    @Test
    fun swipingAGateRightApprovesIt() {
        home(HomeState(inbox = InboxSections.of(listOf(gate))))

        compose.onNodeWithText("CHT-1611  Gate: human review").performTouchInput { swipeRight() }
        compose.waitForIdle()

        assertEquals(listOf("approve:g1"), calls)
    }

    @Test
    fun swipingAGateLeftAsksForAReasonBeforeRejecting() {
        home(HomeState(inbox = InboxSections.of(listOf(gate))))

        compose.onNodeWithText("CHT-1611  Gate: human review").performTouchInput { swipeLeft() }
        compose.onNodeWithText("Reject CHT-1611?").assertIsDisplayed()
        assertEquals(emptyList(), calls)
        compose.onNodeWithText("Why (required: the requester reads this)").performTextInput("Needs tests")
        compose.onNodeWithText("Reject").performClick()

        assertEquals(listOf("reject:g1:Needs tests"), calls)
        compose.onNodeWithText("Reject CHT-1611?").assertDoesNotExist()
    }

    /** CHT-2359. */
    @Test
    fun aReviewCanBeApprovedWithANote() {
        home(HomeState(inbox = InboxSections.of(listOf(gate.copy(kind = "review_requested")))))

        compose.onNodeWithText("Approve with a note…").performClick()
        compose.onNodeWithText("Approve CHT-1611?").assertIsDisplayed()
        assertEquals(emptyList(), calls)
        compose.onNodeWithText("Note (optional: the requester gets it)").performTextInput("Option B")
        compose.onNodeWithText("Approve").performClick()

        assertEquals(listOf("approve:g1:Option B"), calls)
        compose.onNodeWithText("Approve CHT-1611?").assertDoesNotExist()
    }

    /** Nobody is sent a gate's note, so the field does not say so. */
    @Test
    fun aGatesNoteIsNotSaidToReachTheRequester() {
        home(HomeState(inbox = InboxSections.of(listOf(gate))))

        compose.onNodeWithText("Approve with a note…").performClick()
        compose.onNodeWithText("Note (kept on the ticket)").assertIsDisplayed()
        compose.onNodeWithText("Note (optional: the requester gets it)").assertDoesNotExist()
    }

    @Test
    fun swipingToApproveClosesItsNotePanel() {
        home(HomeState(inbox = InboxSections.of(listOf(gate))))

        compose.onNodeWithText("Approve with a note…").performClick()
        compose.onNodeWithText("CHT-1611  Gate: human review").performTouchInput { swipeRight() }
        compose.waitForIdle()

        assertEquals(listOf("approve:g1"), calls)
        compose.onNodeWithText("Approve CHT-1611?").assertDoesNotExist()
    }

    /** An older server's review takes no note, so none is asked for. */
    @Test
    fun noNoteIsOfferedWhereTheApprovalTakesNone() {
        val approve = InboxAction(InboxAction.APPROVE, "/api/rituals/r1/approve-issue/i1", "none")
        home(HomeState(inbox = InboxSections.of(listOf(gate.copy(actions = listOf(approve))))))

        compose.onNodeWithText("Approve with a note…").assertDoesNotExist()
    }

    @Test
    fun anAnswerShowsWhatWasSaid() {
        val answer = gate.copy(kind = "review_approved", title = "Ada approved your review", body = "Option B")
        val notice = mention.copy(kind = "agent_status", body = "hm")
        home(HomeState(inbox = InboxSections.of(listOf(answer.copy(actions = emptyList()), notice))))

        compose.onNodeWithText("Option B").assertIsDisplayed()
        compose.onNodeWithText("hm").assertDoesNotExist()
    }

    /** CHT-2394. */
    @Test
    fun aRowNamesItsIssueAndSaysWhatWasAsked() {
        val review = gate.copy(
            kind = "review_requested",
            issueTitle = "Dark mode",
            ritualName = "design-review",
            body = "Two options",
        )
        home(HomeState(inbox = InboxSections.of(listOf(review))))

        compose.onNodeWithText("CHT-1611  Dark mode").assertIsDisplayed()
        compose.onNodeWithText("Two options").assertIsDisplayed()
        compose.onNodeWithText("design-review", substring = true).assertIsDisplayed()
    }

    /** CHT-2393. */
    @Test
    fun aMentionIsAnsweredFromItsRow() {
        val asked = mention.copy(
            body = "@grace which timezone?",
            actions = mention.actions + InboxAction(InboxAction.REPLY, "/api/inbox/m1/reply", "required"),
        )
        home(HomeState(inbox = InboxSections.of(listOf(asked))))

        compose.onNodeWithText("Reply…").performClick()
        compose.onNodeWithText("Reply on CHT-1600").assertIsDisplayed()
        compose.onNodeWithText("Send").assertIsNotEnabled()
        compose.onNodeWithText("Your reply").performTextInput("Eastern")
        // Closed by mistake: what was typed is still there.
        compose.onNodeWithText("Cancel").performClick()
        compose.onNodeWithText("Reply…").performClick()
        compose.onNodeWithText("Eastern").assertIsDisplayed()
        compose.onNodeWithText("Send").performClick()

        assertEquals(listOf("reply:m1:Eastern"), calls)
        compose.onNodeWithText("Reply on CHT-1600").assertDoesNotExist()
    }

    /** Archived while the answer was being written, here or on the web: it is kept, and cannot be sent into nothing. */
    @Test
    fun aReplyWhoseMentionIsGoneIsKeptAndSaysSo() {
        val asked = mention.copy(
            actions = mention.actions + InboxAction(InboxAction.REPLY, "/api/inbox/m1/reply", "required"),
        )
        var state by mutableStateOf(HomeState(inbox = InboxSections.of(listOf(asked))))
        val restoration = StateRestorationTester(compose)
        restoration.setContent {
            ChaoticTheme {
                HomeContent(
                    state = state,
                    nowMillis = now,
                    onRefresh = {},
                    onSelectTab = {},
                    onSelectTeam = {},
                    onOpen = {},
                    onSignOut = {},
                    writes = homeWrites,
                )
            }
        }
        compose.onNodeWithText("Reply…").performClick()
        compose.onNodeWithText("Your reply").performTextInput("Eastern")
        // A rotation, or a visit to the ticket.
        restoration.emulateSavedInstanceStateRestore()
        compose.onNodeWithText("Eastern").assertIsDisplayed()

        state = HomeState(inbox = InboxSections.of(emptyList()))
        compose.waitForIdle()

        compose.onNodeWithText("Eastern").assertIsDisplayed()
        compose.onNodeWithText("no longer in your inbox", substring = true).assertIsDisplayed()
        compose.onNodeWithText("Send").assertIsNotEnabled()
    }

    /** The server refuses such an approval without a note, so the swipe asks for one. */
    @Test
    fun swipingToApproveWhatNeedsANoteAsksForIt() {
        val approve = InboxAction(InboxAction.APPROVE, "/api/rituals/r1/complete-issue/i1", InboxAction.NOTE_REQUIRED)
        home(HomeState(inbox = InboxSections.of(listOf(gate.copy(actions = listOf(approve))))))

        compose.onNodeWithText("CHT-1611  Gate: human review").performTouchInput { swipeRight() }
        compose.onNodeWithText("Note (required)").assertIsDisplayed()

        assertEquals(emptyList(), calls)
    }

    @Test
    fun aRejectionNeedsAReason() {
        compose.setContent {
            ChaoticTheme {
                RejectPanel(gate, onReject = { calls += "reject:${gate.id}:$it" }, onCancel = {})
            }
        }

        // No reason, no reject.
        compose.onNodeWithText("Reject").assertIsNotEnabled()
        compose.onNodeWithText("Why (required: the requester reads this)").performTextInput("Needs tests")
        compose.onNodeWithText("Reject").performClick()

        assertEquals(listOf("reject:g1:Needs tests"), calls)
    }

    @Test
    fun otherRowsSwipeToMarkReadAndArchive() {
        home(HomeState(inbox = InboxSections.of(listOf(mention))))

        compose.onNodeWithText("CHT-1600  Mentioned you").performTouchInput { swipeRight() }
        compose.waitForIdle()
        compose.onNodeWithText("CHT-1600  Mentioned you").performTouchInput { swipeLeft() }
        compose.waitForIdle()

        assertEquals(listOf("read:m1", "archive:m1"), calls)
    }

    @Test
    fun aRowWithoutActionsDoesNotSwipe() {
        home(HomeState(inbox = InboxSections.of(listOf(gate.copy(actions = emptyList())))))

        compose.onNodeWithText("CHT-1611  Gate: human review").performTouchInput { swipeRight() }
        compose.waitForIdle()

        assertEquals(emptyList(), calls)
    }

    @Test
    fun swipesAreAlsoAccessibilityActions() {
        home(HomeState(inbox = InboxSections.of(listOf(gate))))

        val node = compose.onNode(SemanticsMatcher.keyIsDefined(SemanticsActions.CustomActions)).fetchSemanticsNode()
        val actions = node.config.getOrNull(SemanticsActions.CustomActions).orEmpty()
        assertEquals(listOf("Approve", "Reject"), actions.map { it.label })
        compose.runOnIdle { actions.first().action() }

        assertEquals(listOf("approve:g1"), calls)
    }

    @Test
    fun aSwipeCanBeUndoneFromTheSnackbar() {
        home(HomeState(undo = UndoOffer("k1", WriteKind.APPROVE, "CHT-1611")))

        compose.onNodeWithText("Approving CHT-1611").assertIsDisplayed()
        compose.onNodeWithText("Undo").performClick()
        compose.waitForIdle()

        assertEquals(listOf("undo:k1"), calls)
    }

    @Test
    fun theUndoSnackbarLeavesWhenTheWindowCloses() {
        home(HomeState(undo = UndoOffer("k1", WriteKind.APPROVE, "CHT-1611")))
        compose.onNodeWithText("Approving CHT-1611").assertIsDisplayed()

        compose.mainClock.advanceTimeBy(WriteQueue.UNDO_MILLIS + 1_000)
        compose.waitForIdle()

        compose.onNodeWithText("Undo").assertDoesNotExist()
        assertEquals(listOf("gone:k1"), calls)
    }

    @Test
    fun aRefusalShowsTheServersReasonUntilDismissed() {
        val refusal = WriteRefusal(
            key = "k1",
            kind = WriteKind.UPDATE_ISSUE,
            label = "CHT-7",
            status = 409,
            errorCode = "sprint_in_arrears",
            message = "Sprint is in arrears in project CHT.",
            atMillis = now,
        )
        home(HomeState(refusals = listOf(refusal)))

        compose.onNodeWithText("Could not change CHT-7").assertIsDisplayed()
        compose.onNodeWithText("Sprint is in arrears in project CHT.").assertIsDisplayed()
        compose.onNodeWithText("Dismiss").performClick()

        assertEquals(listOf("dismiss:k1"), calls)
    }

    @Test
    fun aRefusedCommentShowsWhatWasWritten() {
        val refusal = WriteRefusal(
            key = "k1",
            kind = WriteKind.COMMENT,
            label = "CHT-7",
            status = 403,
            atMillis = now,
            value = "A long thought worth keeping",
        )
        home(HomeState(refusals = listOf(refusal)))

        compose.onNodeWithText("Could not comment on CHT-7").assertIsDisplayed()
        compose.onNodeWithText("A long thought worth keeping").assertIsDisplayed()
    }

    @Test
    fun aStalledWriteCanBeRetriedOrDiscarded() {
        val stalled = PendingWrite(
            key = "k1",
            kind = WriteKind.COMMENT,
            issueId = "i1",
            value = "Stuck words",
            label = "CHT-1611",
            createdAtMillis = now,
            notBeforeMillis = now,
            attempts = WriteQueue.MAX_ATTEMPTS,
        )
        home(HomeState(stalled = listOf(stalled)))

        compose.onNodeWithText("Could not comment on CHT-1611").assertIsDisplayed()
        compose.onNodeWithText("Stuck words").assertIsDisplayed()
        compose.onNodeWithText("Retry").performClick()
        compose.onNodeWithText("Discard").performClick()

        assertEquals(listOf("retry:k1", "discard:k1"), calls)
    }

    /** Its note is there to copy before it is discarded (CHT-2359). */
    @Test
    fun aStalledApprovalShowsItsNote() {
        val stalled = PendingWrite(
            key = "k1",
            kind = WriteKind.APPROVE,
            issueId = "i1",
            value = "Option B",
            label = "CHT-1611",
            createdAtMillis = now,
            notBeforeMillis = now,
            attempts = WriteQueue.MAX_ATTEMPTS,
        )
        home(HomeState(stalled = listOf(stalled)))

        compose.onNodeWithText("Option B").assertIsDisplayed()
    }

    @Test
    fun anUndoThatCameTooLateIsSaid() {
        home(HomeState(tooLate = "CHT-1611"))

        compose.onNodeWithText("Too late to undo: CHT-1611 was already sent.").assertIsDisplayed()
    }

    private val issue = Issue(
        id = "i1", teamId = "t1", projectId = "p1", identifier = "CHT-1611", title = "Write actions",
        status = "in_progress", priority = "high", updatedAtMillis = now, openedAtMillis = now,
    )

    private val issueWrites = IssueWrites(
        onComment = { calls += "comment:$it" },
        onStatus = { calls += "status:$it" },
        onPriority = { calls += "priority:$it" },
        onAssign = { calls += "assign:${it?.id}" },
        onPickAssignee = { calls += "members" },
        onDismissRefusal = { calls += "dismiss:$it" },
    )

    private fun issue(state: IssueState) = compose.setContent {
        ChaoticTheme {
            IssueContent(state = state, nowMillis = now, onBack = {}, onRefresh = {}, writes = issueWrites)
        }
    }

    /** What the approver said is in the activity's field column (CHT-2359). */
    @Test
    fun anApprovalOnTheIssueShowsItsNote() {
        val approved = Activity(
            id = "a1",
            issueId = "i1",
            type = "ritual_approved",
            field = "Option B",
            newValue = "design-review",
            actor = Principal("ada", "Ada"),
            createdAtMillis = now,
        )
        issue(IssueState(IssueDetail(issue, emptyList(), listOf(approved)), Fetch.DONE))

        compose.onNodeWithText("Option B").assertExists()
    }

    @Test
    fun aCommentIsSentAndAWaitingOneSaysSo() {
        val waiting = Comment("pending:k", "i1", Principal("ada", "Ada"), "On its way", now, pending = true)
        issue(IssueState(IssueDetail(issue, listOf(waiting), emptyList()), Fetch.DONE))

        compose.onNodeWithText("Waiting to send").assertIsDisplayed()
        compose.onNodeWithText("Add a comment").performTextInput("Looks good")
        compose.onNodeWithText("Send").performClick()

        assertEquals(listOf("comment:Looks good"), calls)
    }

    @Test
    fun statusAndPriorityArePickedFromTheirFields() {
        issue(IssueState(IssueDetail(issue, emptyList(), emptyList()), Fetch.DONE))

        compose.onNodeWithText("In progress").performClick()
        compose.onNodeWithText("Done").performClick()
        compose.onNodeWithText("High").performClick()
        compose.onNodeWithText("Urgent").performClick()

        assertEquals(listOf("status:done", "priority:urgent"), calls)
    }

    @Test
    fun theAssigneePickerOffersMeUnassignedAndTheTeam() {
        val state = IssueState(
            IssueDetail(issue, emptyList(), emptyList()),
            Fetch.DONE,
            members = Members.Loaded(listOf(Principal("ada", "Ada"), Principal("grace", "Grace"))),
            me = Principal("ada", "Ada"),
        )
        issue(state)

        compose.onNodeWithText("Unassigned").performClick()
        compose.onNodeWithText("Me").assertIsDisplayed()
        compose.onNodeWithText("Grace").performClick()

        assertEquals(listOf("members", "assign:grace"), calls)
    }

    /** CHT-2379. */
    @Test
    fun anAgentAsleepCanBeAssignedAndIsSaidToBeAsleep() {
        val wren = Principal("wren", "Wren", isAgent = true, ownerName = "Ada", asleep = true)
        issue(
            IssueState(
                IssueDetail(issue, emptyList(), emptyList()),
                Fetch.DONE,
                members = Members.Loaded(listOf(wren)),
            ),
        )

        compose.onNodeWithText("Unassigned").performClick()
        compose.onNodeWithText("Wren (agent of Ada) · asleep").performClick()

        assertEquals(listOf("members", "assign:wren"), calls)
    }
}
