/**
 * WebSocket event handlers (CHT-1039)
 *
 * Registers pub/sub handlers for each entity type.
 * Each handler is self-contained and subscribes to specific events.
 */

import { getAssigneeById } from './assignees.js';
import { principalLabel } from './principal.js';
import { upsertIssue, removeIssue } from './issue-store.js';
import { subscribe } from './ws.js';
import { adoptTeam, onHiddenFieldsChanged } from './hidden-fields.js';
import { getIssues, setIssues, getDetailNavContext, setDetailNavContext, getCurrentUser, setCurrentUser, setCurrentTeam, getCurrentView, getCurrentDetailIssue } from './state.js';
import { getMyIssues, setMyIssues, renderMyIssues, loadMyIssues, loadDashboardActivity, loadSprintStatus } from './dashboard.js';
import { renderIssues } from './issue-list.js';
import { loadIssues, redrawIssuesForHiddenFields } from './issues-view.js';
import { loadBoard, scheduleBoardRefresh } from './board.js';
import { loadSprints, viewSprint, getCurrentSprintDetail, clearCachedCurrentSprintIds, refreshOpenLimbo, redrawSprintDetail } from './sprints.js';
import { renderColumnPicker } from './query-view.js';
import { closeHiddenFieldPickers } from './inline-dropdown.js';
import { loadProjects, renderProjects } from './projects.js';
import { loadEpics } from './epics.js';
import { viewIssue, noteSkippedDetailRefresh, refreshNumberNeighbors } from './issue-detail-view.js';
import { openEpicTree, refreshEpic } from './epic-detail-view.js';
import { refreshDocumentsListIfActive, refreshDocumentDetailIfViewing, handleRemoteDocumentDeleted, openDetailDocumentId, noteSprintChanged } from './documents.js';
import { navigateTo } from './router.js';
import { showToast } from './ui.js';
import { forgetCachedIssue } from './issue-tooltip.js';
import { formatPriority, formatIssueType } from './utils.js';
import { api } from './api.js';
import { showAuthScreen } from './auth.js';
import { forgetResults, forgetResultsUnlessOpen } from './last-result.js';
import { loadInbox, refreshInboxUnreadCount, isInboxEventAlreadyApplied, recordInboxEvent, refreshOpenAsk, refreshWorkUnderWay } from './inbox.js';

/**
 * True while the issue detail view has its inline description editor open.
 * Handlers below that would otherwise call viewIssue() to live-refresh the
 * currently-open issue suppress that destructive full re-render while this
 * is true — it would tear down the open editor (textarea, cursor position,
 * Write/Preview state) out from under the user (CHT-1214). Typed text itself
 * stays safe via the CHT-1041 draft-on-input listener.
 *
 * The refresh is deferred, not dropped: each suppressed event is recorded
 * via noteSkippedDetailRefresh() (with the fresh issue payload for
 * issue:updated), so the editor's Cancel resyncs the view from the server
 * and its Save can warn about a remote description change instead of
 * silently overwriting it (PR #209 review finding 3).
 */
function hasOpenDescriptionEditor() {
    return !!document.querySelector('#issue-detail-view .description-inline-editor');
}

function isViewVisible(id) {
    const el = document.getElementById(id);
    return !!el && !el.classList.contains('hidden');
}

/**
 * Id of the issue whose detail view is on screen right now, or null.
 *
 * The handlers below used to gate on getCurrentView() === 'issue-detail',
 * which is never true in production: detail routes (/issue/:id) bypass
 * router.js's navigateTo(), the only setter of currentView, so it keeps
 * naming whichever list the user came from (CHT-1237). That made every
 * remote comment/update/relation/attestation/activity refresh of an open
 * issue dead code -- including comments posted by agents over MCP or the
 * API, which the web UI never re-fetched on its own (CHT-1286). Check what
 * is actually visible instead, the way documents.js's
 * isViewingDocumentDetail() does (CHT-1213). getCurrentDetailIssue() alone
 * is not enough: it is never cleared when the user navigates away.
 */
function openDetailIssueId() {
    if (!isViewVisible('issue-detail-view')) return null;
    return getCurrentDetailIssue()?.id ?? null;
}

function isViewingIssueDetail(issueId) {
    return !!issueId && openDetailIssueId() === issueId;
}

/**
 * Register all WebSocket event handlers.
 * Call this once during app initialization.
 */
export function registerWsHandlers() {
    // Issue events
    subscribe('issue:created', handleIssueCreated);
    subscribe('issue:updated', handleIssueUpdated);
    subscribe('issue:deleted', handleIssueDeleted);

    // Comment events
    subscribe('comment', handleComment);

    // Relation events
    subscribe('relation', handleRelation);

    // Attestation events
    subscribe('attestation', handleAttestation);

    // Activity events
    subscribe('activity', handleActivity);

    // Project events
    subscribe('project', handleProject);

    // The team's settings, such as the fields it hides (CHT-2790).
    subscribe('team:updated', (data) => adoptTeam(data));
    onHiddenFieldsChanged(redrawForHiddenFields);

    // Sprint events
    subscribe('sprint', handleSprint);

    // Document events (CHT-1213) — documents previously broadcast nothing at
    // all on create/update/delete, so the list/detail view went stale until
    // a manual reload.
    subscribe('document', handleDocument);
    // A document linked to or unlinked from an issue (CHT-2187): the
    // issue, epic and document pages that list the links.
    subscribe('document_link', handleDocumentLink);

    // Inbox events (CHT-1250) — new gate/mention/assignment/review entries,
    // and read/read-all from any of this user's other sessions/tabs.
    subscribe('inbox', handleInbox);

    // Reconnect resync (CHT-1225 item 3) — a synthetic event ws.js's onopen
    // dispatches only on a genuine reconnect (never a deliberate team
    // switch; see handleReconnected() below for why).
    subscribe('connection:reconnected', handleReconnected);
    // The server closed the socket because its credential stopped being
    // good (CHT-1603); ws.js does not reconnect after these.
    subscribe('connection:unauthorized', handleSessionEnded);
    subscribe('connection:forbidden', handleLiveFeedForbidden);
    subscribe('connection:superseded', handleSessionSuperseded);
}

/**
 * /ws closed with 4001, but another tab has signed in since this socket
 * opened (storage holds a newer token). Signing out here would clear that
 * newer session, so this tab only stops its live updates (CHT-1603).
 */
function handleSessionSuperseded() {
    showToast('Live updates stopped: you signed in again in another tab. Reload this tab to continue.', 'warning');
}

/**
 * /ws closed with 4001: the login token expired or was refused. Same as a
 * REST 401 at startup (app.js): drop the token and show the sign-in screen.
 */
function handleSessionEnded() {
    api.logout();
    setCurrentUser(null);
    setCurrentTeam(null);
    showAuthScreen();
    showToast('Your session has ended. Please sign in again.', 'warning');
}

/**
 * /ws closed with 4003: signed in, but no longer allowed this team's live
 * feed (removed from the team, or deactivated). REST calls will say why.
 */
function handleLiveFeedForbidden() {
    showToast('Live updates stopped: you no longer have access to this team.', 'error');
}

/**
 * "You" for the signed-in user, else the name the event carries.
 */
function actorName(id, name, principal = null) {
    if (id && id === getCurrentUser()?.id) return 'You';
    // A broadcast may carry only the id and name: the team directory
    // still knows whether it is an agent (CHT-1429).
    return principalLabel(principal || (id ? getAssigneeById(id) : null), { name, fallback: 'Someone' });
}

/**
 * Lines for a live "issue created" toast (CHT-2034): who made it and its
 * title, then its type, priority and assignee. It used to read only
 * "New issue: CHT-N", which said that something happened and nothing else.
 */
export function describeCreatedIssue(data) {
    const who = actorName(data.creator_id, data.creator_name, data.creator);
    const head = data.title
        ? `${who} created ${data.identifier}: ${data.title}`
        : `${who} created ${data.identifier}`;
    const facts = [];
    if (data.issue_type) facts.push(formatIssueType(data.issue_type));
    if (data.priority && data.priority !== 'no_priority') {
        facts.push(`${formatPriority(data.priority)} priority`);
    }
    if (data.estimate != null) facts.push(`${data.estimate} pt${data.estimate === 1 ? '' : 's'}`);
    if (data.assignee_id) {
        facts.push(data.assignee_id === getCurrentUser()?.id
            ? 'assigned to you'
            : `assigned to ${principalLabel(data.assignee, { name: data.assignee_name })}`);
    }
    if (data.parent_identifier) facts.push(`under ${data.parent_identifier}`);
    return facts.length ? [head, facts.join(' · ')] : [head];
}

/** Lines for a live "issue deleted" toast (CHT-2034). */
export function describeDeletedIssue(data, title) {
    const label = title ? `${data.identifier}: ${title}` : data.identifier;
    if (data.deleted_by_id || data.deleted_by_name) {
        const who = actorName(data.deleted_by_id, data.deleted_by_name, data.deleted_by);
        return [`${who} deleted ${label}`];
    }
    return [`Issue ${label} was deleted`];
}

/**
 * Show a live-event toast of one or more lines. With an issue, clicking
 * the message opens it.
 */
function showIssueToast(issue, lines, type) {
    const toast = showToast(lines.join('\n'), type);
    if (!toast) return;
    if (lines.length > 1) toast.classList.add('toast-multiline');
    if (issue?.id) {
        const msg = toast.querySelector('.toast-message');
        if (msg) {
            toast.classList.add('toast-clickable');
            msg.title = `Open ${issue.identifier}`;
            // A keyboard can reach it too (PR #531 review 1).
            msg.setAttribute('role', 'button');
            msg.tabIndex = 0;
            const open = () => {
                // Dismiss through the close button, so the toast does not
                // hang over the issue it just opened.
                toast.querySelector('.toast-close')?.click();
                Promise.resolve(viewIssue(issue.id)).catch(e => console.error('Failed to open issue:', e));
            };
            msg.addEventListener('click', open);
            msg.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    open();
                }
            });
        }
    }
}

function handleIssueCreated(data) {
    // An open issue stepping by number may have a new neighbour (CHT-2206).
    refreshNumberNeighbors(data);
    // A closed view's remembered result is stale now (CHT-1973).
    forgetResultsUnlessOpen(getCurrentView(), 'board', 'sprints', 'epics');
    // Check for duplicates - by real ID OR by optimistic temp ID with matching title
    const currentIssues = getIssues();
    const existingIndex = currentIssues.findIndex(i => i.id === data.id);
    const optimisticIndex = currentIssues.findIndex(i => i._isOptimistic && i.title === data.title);

    if (existingIndex >= 0) {
        // Already have this exact issue, skip
    } else if (optimisticIndex >= 0) {
        // Replace optimistic issue with real one from WebSocket
        const updated = [...currentIssues];
        updated[optimisticIndex] = data;
        setIssues(updated);
        if (getCurrentView() === 'issues') {
            renderIssues();
        }
    } else {
        // New issue from another user/session
        setIssues([data, ...currentIssues]);
        if (getCurrentView() === 'issues') {
            renderIssues();
        }
        showIssueToast(data, describeCreatedIssue(data), 'info');
    }

    // Check myIssues separately (managed by dashboard.js)
    if (data.assignee_id === getCurrentUser()?.id) {
        const myIssuesArr = getMyIssues();
        const myExistingIndex = myIssuesArr.findIndex(i => i.id === data.id);
        const myOptimisticIndex = myIssuesArr.findIndex(i => i._isOptimistic && i.title === data.title);
        if (myExistingIndex === -1 && myOptimisticIndex === -1) {
            setMyIssues([data, ...myIssuesArr]);
            if (getCurrentView() === 'my-issues') {
                renderMyIssues();
            }
        } else if (myOptimisticIndex >= 0) {
            const updatedMyIssues = [...myIssuesArr];
            updatedMyIssues[myOptimisticIndex] = data;
            setMyIssues(updatedMyIssues);
            if (getCurrentView() === 'my-issues') {
                renderMyIssues();
            }
        }
    }

    // CHT-1225 item 5: dashboard activity refetch is deliberately NOT
    // triggered here -- create_issue's broadcast_activity_event fires
    // alongside broadcast_issue_event for the same mutation, and
    // handleActivity() below already refetches on my-issues. Doing it in
    // both handlers double-fetched on every single issue create/update.

    // Re-render board/sprints when issues are created. Board goes through
    // the debounced refresh (CHT-1225 item 1/6): board.js kept its own
    // private issue cache that this used to just re-render without ever
    // updating -- the board looked live but never reflected the new issue.
    if (getCurrentView() === 'board') {
        scheduleBoardRefresh();
    } else if (getCurrentView() === 'sprints') {
        refreshSprintView();
    } else if (getCurrentView() === 'epics') {
        // CHT-1226: a new sub-issue under a visible epic used to leave its
        // progress bar stale until the user navigated away and back.
        loadEpics();
    }

    // Refresh issue detail if a child issue was created
    if (isViewingIssueDetail(data.parent_id)) {
        refreshOpenDetail(data.parent_id);
    }
    refreshOpenEpicFor(data.id, data.parent_id);
}

function handleIssueUpdated(data) {
    // A hover card must not show what it fetched before this (CHT-2191).
    try { forgetCachedIssue(data); } catch (e) { console.error('Hover card refresh failed:', e); }
    // A closed view's remembered result is stale now (CHT-1973).
    forgetResultsUnlessOpen(getCurrentView(), 'board', 'sprints', 'epics');
    // Every cached list holding this issue reads its row from the store
    // (CHT-1894), so one write keeps them all current.
    upsertIssue(data);
    // Update in local arrays
    const currentIssues = getIssues();
    if (currentIssues.some(i => i.id === data.id)) {
        setIssues(currentIssues.map(i => i.id === data.id ? data : i));
    }
    const currentMyIssues = getMyIssues();
    if (currentMyIssues.some(i => i.id === data.id)) {
        setMyIssues(currentMyIssues.map(i => i.id === data.id ? data : i));
    }
    // Keep the issue-detail prev/next context live too — it's a snapshot of
    // whichever list a detail view was opened from, so without this a remote
    // update leaves stale data behind the nav arrows (CHT-1211 review #1).
    const navContext = getDetailNavContext();
    if (navContext.some(i => i.id === data.id)) {
        setDetailNavContext(navContext.map(i => i.id === data.id ? data : i));
    }
    // Re-render based on current view. Dashboard activity refetch
    // deliberately omitted here (CHT-1225 item 5) -- see the comment in
    // handleIssueCreated above; handleActivity() covers it.
    if (getCurrentView() === 'issues') {
        renderIssues();
    } else if (getCurrentView() === 'my-issues') {
        renderMyIssues();
    } else if (getCurrentView() === 'inbox') {
        refreshWorkUnderWay(data.id);
    } else if (getCurrentView() === 'board') {
        scheduleBoardRefresh();
    } else if (getCurrentView() === 'sprints') {
        refreshSprintView();
    } else if (getCurrentView() === 'epics') {
        // CHT-1226: a sub-issue closing/reopening under a visible epic
        // (progress bar is done/total sub-issues) used to go stale.
        loadEpics();
    }
    // Not part of the chain above: with a detail open, getCurrentView()
    // still names the list underneath it (CHT-1237). While the description
    // editor is open, defer instead of re-rendering (which would clobber
    // the edit) and hand over the fresh issue payload so Save can detect a
    // remote description conflict (CHT-1214).
    if (isViewingIssueDetail(data.id)) {
        if (hasOpenDescriptionEditor()) {
            noteSkippedDetailRefresh(data);
        } else {
            refreshOpenDetail(data.id);
        }
    }
    refreshOpenEpicFor(data.id, data.parent_id);
}

function handleIssueDeleted(data) {
    try { forgetCachedIssue(data, { deleted: true }); } catch (e) { console.error('Hover card refresh failed:', e); }
    // An open issue stepping by number may have lost a neighbour (CHT-2206).
    refreshNumberNeighbors(data);
    // A bundle cached from before CHT-2034 can meet a server that sends
    // only id + identifier the other way round too; fall back to the
    // cached row whenever the title is missing.
    const deletedTitle = data.title
        ?? getIssues().find(i => i.id === data.id)?.title
        ?? getMyIssues().find(i => i.id === data.id)?.title;
    // A closed view's remembered result is stale now (CHT-1973).
    forgetResultsUnlessOpen(getCurrentView(), 'board', 'sprints', 'epics');
    removeIssue(data.id);
    // Remove from local arrays
    setIssues(getIssues().filter(i => i.id !== data.id));
    setMyIssues(getMyIssues().filter(i => i.id !== data.id));
    // Drop from the issue-detail prev/next context too, so a deleted sibling
    // isn't reachable via Next/Prev on an open detail view (CHT-1211 review #1)
    const navContext = getDetailNavContext();
    if (navContext.some(i => i.id === data.id)) {
        setDetailNavContext(navContext.filter(i => i.id !== data.id));
    }
    // Re-render. Unlike created/updated, delete_issue's broadcast has no
    // matching 'activity' event (backend/app/api/issues.py), so this is the
    // only trigger for a delete-driven dashboard activity refresh -- not
    // the item 5 double-fetch (that's specifically created/updated).
    if (getCurrentView() === 'issues') {
        renderIssues();
    } else if (getCurrentView() === 'my-issues') {
        renderMyIssues();
        loadDashboardActivity({ showLoading: false });
    } else if (getCurrentView() === 'board') {
        scheduleBoardRefresh();
    } else if (getCurrentView() === 'sprints') {
        refreshSprintView();
    } else if (getCurrentView() === 'epics') {
        // CHT-1226: a sub-issue being deleted under a visible epic used to
        // leave its progress bar stale (denominator never shrank).
        loadEpics();
    }
    // One toast, not two: a warning when it was the issue on screen.
    const wasEpicOpen = openEpicTree()?.epicId === data.id;
    const wasOpen = isViewingIssueDetail(data.id) || wasEpicOpen;
    showIssueToast(null, describeDeletedIssue(data, deletedTitle), wasOpen ? 'warning' : 'info');

    // Navigate away if viewing the deleted issue
    // An open epic page: leave it for Epics if the epic itself went, else
    // redraw it when the issue was in its tree (CHT-1490).
    if (wasEpicOpen) {
        navigateTo('epics');
    } else if (wasOpen) {
        navigateTo('my-issues');
    } else {
        refreshOpenEpicFor(data.id, data.parent_id);
    }
}

// Coalescing for open-detail refreshes (PR #318 review 2). One remote
// comment broadcasts both 'comment' and 'activity', an update both
// 'issue:updated' and 'activity', and a local edit echoes back on top of
// its own viewIssue(); agents post in bursts. Each refresh is 6+2 requests
// and a full re-render, so events for an issue within DETAIL_REFRESH_DELAY_MS
// share one trailing refresh, and at most one runs at a time: an event that
// lands while one is in flight schedules exactly one more after it.
export const DETAIL_REFRESH_DELAY_MS = 250;
// How long to wait before retrying a refresh that a transient UI state (an
// open dropdown/menu/mention list, IME composition) held off.
export const DETAIL_REFRESH_RETRY_MS = 1000;
const detailRefreshes = new Map(); // issueId -> { timer, inFlight, again }

/**
 * Refresh the open detail view for an event on the currently-viewed issue,
 * deferring (not dropping) the refresh while the description editor is open.
 */
function refreshOpenDetail(issueId) {
    if (hasOpenDescriptionEditor()) {
        noteSkippedDetailRefresh();
    } else {
        scheduleDetailRefresh(issueId, DETAIL_REFRESH_DELAY_MS);
    }
}

function scheduleDetailRefresh(issueId, delay) {
    let entry = detailRefreshes.get(issueId);
    if (!entry) {
        entry = { timer: null, inFlight: false, again: false };
        detailRefreshes.set(issueId, entry);
    }
    if (entry.inFlight) {
        entry.again = true;
        return;
    }
    if (entry.timer) return;
    entry.timer = setTimeout(() => runDetailRefresh(issueId), delay);
}

async function runDetailRefresh(issueId) {
    const entry = detailRefreshes.get(issueId);
    if (!entry) return;
    entry.timer = null;
    if (!isViewingIssueDetail(issueId)) {
        detailRefreshes.delete(issueId);
        return;
    }
    entry.inFlight = true;
    let outcome;
    try {
        outcome = await viewIssue(issueId, false, { refresh: true });
    } finally {
        entry.inFlight = false;
    }
    if (detailRefreshes.get(issueId) !== entry) return; // reset meanwhile
    if (entry.again) {
        entry.again = false;
        scheduleDetailRefresh(issueId, DETAIL_REFRESH_DELAY_MS);
    } else if (outcome === 'retry') {
        scheduleDetailRefresh(issueId, DETAIL_REFRESH_RETRY_MS);
    } else {
        detailRefreshes.delete(issueId);
    }
}

/** Test hook: cancel pending detail refreshes (cf. ws.js resetWsState). */
export function resetDetailRefreshes() {
    if (feedRefresh.timer) clearTimeout(feedRefresh.timer);
    Object.assign(feedRefresh, { timer: null, again: false });
    for (const entry of detailRefreshes.values()) {
        if (entry.timer) clearTimeout(entry.timer);
    }
    detailRefreshes.clear();
    if (epicRefresh.timer) clearTimeout(epicRefresh.timer);
    Object.assign(epicRefresh, { epicId: null, timer: null, inFlight: false, again: false });
}

function handleComment(data) {
    if (getCurrentView() === 'my-issues') {
        loadDashboardActivity({ showLoading: false });
    }
    if (isViewingIssueDetail(data.issue_id)) {
        refreshOpenDetail(data.issue_id);
    }
    // Document comments broadcast a `document_id` field (documents.py), but
    // were silently dropped here — this handler only ever checked issue_id
    // (CHT-1213).
    if (data.document_id) {
        refreshDocumentDetailIfViewing(data.document_id);
    }
    refreshOpenEpicFor(data.issue_id);
    if (data.issue_id && getCurrentView() === 'inbox') {
        refreshOpenAsk(data.issue_id);
        refreshWorkUnderWay(data.issue_id);
    }
}

/**
 * Document create/update/delete (CHT-1213) — refresh the documents list if
 * it's the active view, and the open document detail if it's the one that
 * changed. See refreshDocumentDetailIfViewing()'s own comment (documents.js)
 * for why this doesn't reuse the getCurrentView() === '<x>-detail' pattern
 * the issue-detail handlers above use — that check is dead in production.
 *
 * 'deleted' is handled separately: refreshing a just-deleted document would
 * 404 and just show a generic error toast over stale content, so it
 * navigates away instead (mirrors handleIssueDeleted below).
 */
function handleDocument(data, { type } = {}) {
    forgetResultsUnlessOpen(getCurrentView(), 'documents'); // CHT-1973
    refreshDocumentsListIfActive();
    if (type === 'deleted') {
        handleRemoteDocumentDeleted(data.id, data.title);
    } else {
        refreshDocumentDetailIfViewing(data.id);
    }
    if (data.id && openEpicTree()?.documentIds.has(data.id)) scheduleEpicRefresh(openEpicTree().epicId);
}

function handleDocumentLink(data) {
    if (isViewingIssueDetail(data.issue_id)) refreshOpenDetail(data.issue_id);
    refreshOpenEpicFor(data.issue_id);
    refreshDocumentDetailIfViewing(data.document_id);
}

function handleRelation(data) {
    const currentIssueId = openDetailIssueId();
    if (currentIssueId && (data.source_issue_id === currentIssueId || data.target_issue_id === currentIssueId)) {
        refreshOpenDetail(currentIssueId);
    }
    refreshOpenEpicFor(data.source_issue_id, data.target_issue_id);
}

function handleAttestation(data) {
    if (data.sprint_id) {
        refreshOpenLimbo();
        return;
    }
    if (isViewingIssueDetail(data.issue_id)) {
        refreshOpenDetail(data.issue_id);
    }
    refreshOpenEpicFor(data.issue_id);
}

/**
 * Inbox events (CHT-1250). The server sends each one only to its
 * recipient's sockets (CHT-1840); the check below stays as a second guard
 * (a socket signed in as someone else in another tab, an older server).
 */
function handleInbox(data, context) {
    if (data.recipient_user_id !== getCurrentUser()?.id) return;
    // The epic page lists what waits on you in its tree (PR #588 review 8).
    refreshOpenEpicFor(data.issue_id);
    refreshInboxUnreadCount();
    // Confirms our own archive/read, so a fetch that was already in flight
    // cannot bring the entry back (CHT-1514).
    recordInboxEvent(context?.type, data);
    // The server echoes our own mark-read/archive back to us; reloading for
    // that would only redraw what is already on screen. Anything else
    // refreshes in the background, keeping the open row, cursor, focus and
    // scroll (CHT-1320, PR #260 review finding 1).
    if (getCurrentView() === 'inbox' && !isInboxEventAlreadyApplied(context?.type, data)) {
        loadInbox({ background: true });
    }
}

// Many tickets can change at once, when claims run out or an epic moves:
// the first event loads the feed, and those that follow within
// DETAIL_REFRESH_DELAY_MS share one more load (CHT-2607).
const feedRefresh = { timer: null, again: false };

function refreshDashboardFeed() {
    if (getCurrentView() !== 'my-issues') return;
    if (feedRefresh.timer) {
        feedRefresh.again = true;
        return;
    }
    loadDashboardActivity({ showLoading: false });
    feedRefresh.timer = setTimeout(() => {
        const again = feedRefresh.again;
        Object.assign(feedRefresh, { timer: null, again: false });
        if (again) refreshDashboardFeed();
    }, DETAIL_REFRESH_DELAY_MS);
}

function handleActivity(data) {
    refreshDashboardFeed();
    if (isViewingIssueDetail(data.issue_id)) {
        refreshOpenDetail(data.issue_id);
    }
    refreshOpenEpicFor(data.issue_id);
}

// The open epic page (CHT-1490): the epic-wide picture of a tree, so an
// event about the epic, any issue under it at any depth, or a new child
// redraws it. Coalesced like the issue detail: events within
// DETAIL_REFRESH_DELAY_MS share one trailing refresh, one runs at a time,
// and one held off by an open dropdown or a focused field retries.
const epicRefresh = { epicId: null, timer: null, inFlight: false, again: false };

function refreshOpenEpicFor(...issueIds) {
    const tree = openEpicTree();
    if (tree && issueIds.some(id => id && tree.ids.has(id))) {
        scheduleEpicRefresh(tree.epicId);
    }
}

function scheduleEpicRefresh(epicId, delay = DETAIL_REFRESH_DELAY_MS) {
    if (epicRefresh.epicId !== epicId) {
        if (epicRefresh.timer) clearTimeout(epicRefresh.timer);
        Object.assign(epicRefresh, { epicId, timer: null, again: false });
    }
    if (epicRefresh.inFlight) {
        epicRefresh.again = true;
        return;
    }
    if (epicRefresh.timer) return;
    epicRefresh.timer = setTimeout(() => runEpicRefresh(epicId), delay);
}

async function runEpicRefresh(epicId) {
    epicRefresh.timer = null;
    epicRefresh.inFlight = true;
    let outcome;
    try {
        outcome = await refreshEpic(epicId);
    } finally {
        epicRefresh.inFlight = false;
    }
    if (epicRefresh.epicId !== epicId) {
        // Another epic opened while this one refreshed: run its pending
        // refresh now (PR #588 review 1).
        if (epicRefresh.again) {
            epicRefresh.again = false;
            scheduleEpicRefresh(epicRefresh.epicId);
        }
        return;
    }
    if (epicRefresh.again) {
        epicRefresh.again = false;
        scheduleEpicRefresh(epicId);
    } else if (outcome === 'retry') {
        scheduleEpicRefresh(epicId, DETAIL_REFRESH_RETRY_MS);
    }
}

/**
 * Redraw what shows a field a team can hide, after the team's list
 * changed (CHT-2790): the open ticket or epic, and (CHT-2791) the issue
 * list with its filter bar, My Issues, the open sprint and the query
 * page's column picker. Board cards show only values a ticket has, read
 * only, so they do not change. A dialog already open keeps what it was
 * drawn with; the next one follows the new list. A tooltip is drawn on
 * each hover.
 */
export function redrawForHiddenFields() {
    closeHiddenFieldPickers();
    redrawIssuesForHiddenFields();
    if (getCurrentView() === 'my-issues') renderMyIssues();
    redrawSprintDetail();
    if (getCurrentView() === 'query') renderColumnPicker();
    const issueId = openDetailIssueId();
    if (issueId) scheduleDetailRefresh(issueId, 0);
    // Scheduled, so a refresh held back by an open menu is tried again.
    const epicId = openEpicTree()?.epicId;
    if (epicId) scheduleEpicRefresh(epicId, 0);
}

function handleProject(data, { type }) {
    loadProjects().then(() => {
        if (getCurrentView() === 'projects') {
            renderProjects();
        }
    }).catch(e => console.error('Failed to reload projects:', e));
    if (type === 'created') {
        showToast(`New project: ${data.name}`, 'info');
    } else if (type === 'deleted') {
        showToast(`Project ${data.name} deleted`, 'info');
    }
}

/**
 * Refresh sprint detail if viewing one, otherwise refresh the list (CHT-325).
 *
 * Decided by what is on screen, not by getCurrentSprintDetail(): that is
 * never cleared, and viewSprint() hides every other view, so keying on it
 * pulled the user into a stale sprint from the sprints list, or tore down
 * an issue detail opened from a sprint (CHT-1487). Neither visible means
 * another detail is on top of the sprints view; navigating back reloads.
 */
function refreshSprintView() {
    const detail = getCurrentSprintDetail();
    if (detail && isViewVisible('sprint-detail-view')) {
        viewSprint(detail.id, false).catch(e => console.error('Failed to refresh sprint detail:', e));
    } else if (isViewVisible('sprints-view')) {
        loadSprints().catch(e => console.error('Failed to reload sprints:', e));
    }
}

function handleSprint(data, { type } = {}) {
    forgetResultsUnlessOpen(getCurrentView(), 'sprints'); // CHT-1973
    // Another client completing/rotating a sprint changes which sprint is
    // "current" — drop the cached ids unconditionally (cheap, safe on any
    // view) so an Issues view filtering by Current Sprint re-resolves
    // instead of silently querying the now-completed sprint (CHT-1212).
    clearCachedCurrentSprintIds();
    refreshOpenLimbo(); // it may be over, cleared by an admin (CHT-2668)
    // A renamed sprint shows its new name on sprint documents (CHT-2171).
    noteSprintChanged(data);
    if (getCurrentView() === 'sprints') {
        refreshSprintView();
    } else if (getCurrentView() === 'my-issues') {
        loadSprintStatus();
    } else if (getCurrentView() === 'board') {
        // Its sprint picker names the current sprint, and may show it (CHT-467).
        scheduleBoardRefresh();
    }
    // CHT-1225: issue/project lifecycle events show a toast (handleProject
    // above); sprint events showed none at all, even for 'closed' -- a
    // comparably significant lifecycle event other team members would want
    // passive notice of.
    if (type === 'created') {
        showToast(`New sprint: ${data.name}`, 'info');
    } else if (type === 'closed') {
        // Default names already say Sprint (was "Sprint Sprint 2 closed").
        const name = /^sprint\b/i.test(data.name || '') ? data.name : `Sprint ${data.name}`;
        const spent = data.budget != null && data.points_spent != null
            ? ` at ${data.points_spent}/${data.budget} points`
            : '';
        // A close with rituals pending enters limbo; it is not closed yet.
        showToast(data.limbo
            ? `${name} is closing${spent}: rituals pending`
            : `${name} closed${spent}`, 'info');
    }
}

/**
 * Resync on WebSocket reconnect (CHT-1225 item 3). ws.js's onopen only
 * dispatches 'connection:reconnected' when this was a genuine reconnect
 * (wsFailCount was >0 going in) -- a deliberate team switch resets
 * wsFailCount to 0 before the new socket even opens, so this never fires
 * for that case. Any mutation broadcast during the disconnect window was
 * otherwise silently dropped forever; this refetches whichever view is
 * currently open instead of replaying every missed event.
 */
function handleReconnected() {
    const view = getCurrentView();
    // Events missed while disconnected may have changed any view: keep
    // only the open one, which is refetched below (CHT-1973).
    forgetResults();
    // The unread badge is visible from every view, not just 'inbox', so
    // refresh it unconditionally on any reconnect (cheap: one count query).
    refreshInboxUnreadCount();
    refreshOpenLimbo();
    if (view === 'issues') {
        loadIssues().catch(e => console.error('Failed to resync issues:', e));
    } else if (view === 'my-issues') {
        loadMyIssues().catch(e => console.error('Failed to resync my issues:', e));
        loadSprintStatus().catch(e => console.error('Failed to resync sprint status:', e));
        loadDashboardActivity({ showLoading: false });
    } else if (view === 'board') {
        loadBoard();
    } else if (view === 'sprints') {
        refreshSprintView();
    } else if (view === 'epics') {
        loadEpics().catch(e => console.error('Failed to resync epics:', e));
    } else if (view === 'projects') {
        loadProjects().then(() => {
            if (getCurrentView() === 'projects') renderProjects();
        }).catch(e => console.error('Failed to resync projects:', e));
    } else if (view === 'documents') {
        refreshDocumentsListIfActive();
    } else if (view === 'inbox') {
        loadInbox({ background: true });
    }
    // An open issue detail sits on top of whichever list `view` names
    // (CHT-1237), so refresh it as well, not instead.
    const detailIssueId = openDetailIssueId();
    if (detailIssueId) refreshOpenDetail(detailIssueId);
    const epicTree = openEpicTree();
    if (epicTree) scheduleEpicRefresh(epicTree.epicId);
    // An open document too (CHT-1240): a missed edit or comment would
    // otherwise stay unseen until the next one arrives.
    const detailDocumentId = openDetailDocumentId();
    if (detailDocumentId) refreshDocumentDetailIfViewing(detailDocumentId);
}
