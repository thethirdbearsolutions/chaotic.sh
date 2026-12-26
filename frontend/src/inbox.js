/**
 * Inbox module (CHT-1250)
 *
 * Unified 'awaiting you' surface: gate-pending rituals, review requests,
 * assignments, and @mentions. Modeled on gate-approvals.js's list-view
 * conventions (skeleton, renderEmptyState, request-id guard) and on
 * documents.js/issue-list.js's deep-link actions.
 */
import { principalInitial, principalLabel } from './principal.js';
import { followLatest } from './latest-load.js';
import { api } from './api.js';
import {
    showApiError, isModalOpen, showModal, closeModal, showMentionWarnings, showToast,
} from './ui.js';
import { escapeHtml, escapeAttr } from './utils.js';
import { renderEmptyState, EMPTY_ICONS } from './empty-states.js';
import { registerActions } from './event-delegation.js';
import {
    getCurrentTeam, getInboxEntries, setInboxEntries,
    getInboxUnreadCount, setInboxUnreadCount,
    setSelectedInboxIndex, getCurrentProject, getCurrentView,
    getCurrentUser, getCurrentDetailIssue, setCurrentDetailIssue,
} from './state.js';
import { getProjects } from './projects.js';
import { viewIssue } from './issue-detail-view.js';
import { updateDetailViewField } from './inline-dropdown.js';
import { clearComposer, setComposer } from './rich-composer.js';
import { viewDocument } from './documents.js';
import { formatRelativeTime, renderMarkdown } from './gate-approvals.js';
import { renderArtifact, renderAttestation, earlierRejection, isAwaitingApproval, isOpenGate } from './ticket-gate.js';
import { renderApprovalActions } from './components/approval-actions.js';
import { showApproveWithNoteModal, showRejectTicketRitualModal, showCompleteTicketRitualModal, completeGateRitual, warnIfStillInLimbo } from './rituals-view.js';
import { loadLimboStatus } from './sprints.js';
import { stripMarkdown } from './plain-text.js';
import { getCommentDraft, setCommentDraft } from './storage.js';
import { uuid4 } from './attachments.js';
import { canBeAssignedNow } from './assignees.js';
import { renderCommentContent } from './rich-text.js';
import { openReassignBackDialog, commentAndReassign, findAsk, stillWaitingOnMe, wasEdited, forgetPostedComment, resetReassignBack } from './reassign-back.js';

const KIND_LABELS = {
    gate_pending: 'Gate pending',
    mention: 'Mention',
    assignment: 'Assignment',
    review_requested: 'Review requested',
    agent_status: 'Agent',
    gate_rejected: 'Rejected',
    review_approved: 'Approved',
    push_device_added: 'New device',
    children_closed: 'Nothing left open',
    part_changed: 'Your part',
    part_review: 'Needs your review',
    sprint_ritual: 'Sprint',
};


// A newer loadInbox() supersedes an older one still in flight (the same
// doctrine as teams.js's loaders).
let loadInboxRequestId = 0;
let showUnreadOnly = false;
// The single currently-expanded entry id (Gmail-style one-open-at-a-time,
// CHT-1320). null = all collapsed. Expanding a second row collapses the first.
let expandedEntryId = null;
// An intentional load (view entry, filter toggle, retry) still waiting for its
// fetch. A background refresh that supersedes it inherits it, so the user's
// load still resets the view and moves focus (CHT-1320).
let pendingLoadIntent = null;
// Entries whose "Reassign back" PATCH is in flight: a second press is ignored
// rather than sending a second PATCH (and a second notification).
const reassignInFlight = new Set();

// The kinds an entry waits on a human decision for (CHT-2031): its row
// loads the ritual's live state when opened and can be decided in place.
const DECISION_KINDS = new Set(['review_requested', 'gate_pending', 'sprint_ritual']);

// The Inbox's type filter (CHT-2031): which kinds each choice asks the
// server for. `all` sends no kind.
export const INBOX_KIND_FILTERS = {
    all: null,
    approvals: ['review_requested', 'gate_pending', 'sprint_ritual'],
    mentions: ['mention'],
    assigned: ['assignment'],
};
let kindFilter = 'all';

// entry id -> { state: 'loading' | 'ready' | 'error', ritual, decided }:
// the ritual's live state, fetched when a decision row is first opened.
// `ritual` is the pending ritual the entry is about (null once nothing is
// waiting on it any more), `decided` the completed one if it was decided.
const decisionDetails = new Map();
// Assignment entry id -> the comment that came with it, or null, and
// whether the last lookup failed (CHT-2398).
const asks = new Map();
// Assignment entry id -> its newest lookup; an older one's answer is dropped.
const askLookups = new Map();
// Entries whose approve / sign-off is in flight: a second press is ignored.
const decisionInFlight = new Set();
// Entries whose "What X asks" disclosure is open, so a re-render keeps it.
const asksOpen = new Set();

// Entries whose reply is being sent (CHT-2393): a second press is ignored.
const replyInFlight = new Set();
// entry id -> { text, key }: the Idempotency-Key a reply was last sent with,
// so pressing Reply again after a lost answer cannot post it twice.
const replyKeys = new Map();
// The entry last opened, whose row Back returns to (CHT-2209).
let openedEntryId = null;
let openedEntryIndex = 0;
// A background refresh asked for while the reader was typing a reply: it
// runs once they leave the box, so no redraw closes a phone's keyboard.
let refreshHeldByReply = false;

// What this client has done locally that a fetch may not show yet (CHT-1514).
// A fetch that was already in flight when the user archived or read an entry
// returns the server's state from before that, and the server's echo of the
// action is skipped as already applied, so nothing would correct it. These
// overlays are laid over every fetch result until a fetch that started after
// the server confirmed the action (by answering the request or by sending its
// event) comes back: that fetch, and every later one, is taken as the
// server's answer.
//
// id -> request id of the last load started before the server confirmed the
// action, or null while unconfirmed. A load whose request id is greater
// started after confirmation.
const archivedLocally = new Map();
// id -> { readAt, confirmedAfter } (confirmedAfter as above)
const readLocally = new Map();
// Entries a `resolved` event said were settled elsewhere (CHT-1942). GET
// /inbox no longer lists a settled entry (CHT-2031), so a fetch that
// started before the event is the only one that can bring it back. An
// entry never comes unsettled, so these are kept until the next reset.
const resolvedLocally = new Set();

/**
 * Whether what this entry asked for was settled elsewhere (CHT-1942): the
 * gate was signed off, the review decided or sent back, the ritual or the
 * ticket deleted. A settled entry offers nothing but archive (and Open,
 * while its ticket or document is known to exist).
 */
export function isInboxEntrySettled(entry) {
    return entry?.state === 'resolved' || !!entry?.resolved_at || resolvedLocally.has(entry?.id);
}

// entry id -> 'checking' | 'exists' | 'gone': whether a settled entry's
// ticket or document is still there (CHT-1942). The server does not say
// why it settled an entry, so the row asks: a 404 from the ticket (its
// ritual status, for a decision row) or the document means deleted. A
// settled row offers Open only once its referent is known to exist.
const referentState = new Map();

/** 'ticket' or 'document' when a settled entry's referent answered 404, else null. */
function deletedReferent(entry) {
    if (referentState.get(entry.id) !== 'gone') return null;
    return entry.issue_id ? 'ticket' : 'document';
}

function noteReferent(entryId, error) {
    referentState.set(entryId, error?.status === 404 ? 'gone' : 'exists');
}

/**
 * Ask whether a settled non-decision entry's ticket or document still
 * exists, once, then redraw its row (CHT-1942). Any answer but a 404
 * counts as there: Open then shows whatever went wrong itself.
 */
async function checkReferent(entry) {
    if (referentState.has(entry.id) || (!entry.issue_id && !entry.document_id)) return;
    referentState.set(entry.id, 'checking');
    try {
        if (entry.issue_id) await api.getIssue(entry.issue_id);
        else await api.getDocument(entry.document_id);
        noteReferent(entry.id, null);
    } catch (e) {
        noteReferent(entry.id, e);
    }
    rerenderInboxRows([entry.id]);
}

// The Inbox dialog open on an entry (Reassign back, Comment, Send back, a
// sign-off): { entryId, el }, el being the dialog's content when opened,
// so a later dialog in the same modal is not mistaken for it (CHT-1942).
let inboxDialog = null;

function trackDialog(entryId) {
    inboxDialog = { entryId, el: document.getElementById('modal-content')?.firstElementChild || null };
}

function dialogOpenFor(entryId) {
    return !!inboxDialog && inboxDialog.entryId === entryId && !!inboxDialog.el && isModalOpen()
        && document.getElementById('modal-content')?.firstElementChild === inboxDialog.el;
}

/** The dialog's own request is running: its submit button is disabled while it does. */
function dialogBusyFor(entryId) {
    return dialogOpenFor(entryId) && !!inboxDialog.el.querySelector('button[type="submit"]:disabled');
}

/**
 * The reader's own action on this entry is in flight (CHT-1942): a
 * decision, a reassign, or a dialog's submit. Deciding settles the entry,
 * and its `resolved` event can beat the HTTP answer; the action's own
 * result finishes the row then, not the event.
 */
function ownActionInFlight(entryId) {
    return decisionInFlight.has(entryId) || reassignInFlight.has(entryId)
        || replyInFlight.has(entryId) || dialogBusyFor(entryId);
}
// Ids a `resolved` event named while the reader's own action on them was
// in flight: settled once that action is over, if the row is still there.
const settleAfterOwnAction = new Set();
// A `resolved` event named fewer ids than it settled (the server caps the
// list): the open row may be one of the unnamed (CHT-1942).
let resolvedTruncated = false;

/**
 * The entry as settled, the way the server answers for one: state
 * `resolved`, and of its actions archive only (CHT-1942).
 */
function settleEntry(entry) {
    if (entry.state === 'resolved' && entry.resolved_at) return entry;
    return {
        ...entry,
        state: 'resolved',
        resolved_at: entry.resolved_at || new Date().toISOString(),
        read_at: entry.read_at || entry.resolved_at || new Date().toISOString(),
        actions: (entry.actions || []).filter(a => a.kind === 'archive'),
    };
}

function confirmArchived(entryId) {
    if (archivedLocally.get(entryId) === null) archivedLocally.set(entryId, loadInboxRequestId);
}

function confirmRead(entryId) {
    const read = readLocally.get(entryId);
    if (read && read.confirmedAfter === null) read.confirmedAfter = loadInboxRequestId;
}

/** Forget every local overlay (test isolation; module state outlives a test). */
// Where the Inbox's rows are drawn (CHT-2097). The Inbox view's list,
// or another page that shows a few of them with the same row: the epic
// page's "Needs you". One at a time, since only one view shows.
const INBOX_SURFACE = 'inbox-list';
let surface = { id: INBOX_SURFACE };

/**
 * Draw `entries` as Inbox rows in `containerId`, decided, commented on
 * and expanded exactly as in the Inbox (CHT-2097).
 * @param {string} containerId
 * @param {Array} entries - inbox entries, as api.getInbox returns them
 * @param {Object} [options]
 * @param {string} [options.empty] - HTML shown once every row is gone
 * @param {Function} [options.reload] - refetches after a live update
 */
export function mountInboxSurface(containerId, entries, { empty = '', reload = null } = {}) {
    surface = { id: containerId, empty, reload };
    expandedEntryId = null;
    setInboxEntries(overlayLocalState(entries || []));
    renderInbox();
}

export function resetInboxLocalState() {
    archivedLocally.clear();
    readLocally.clear();
    decisionDetails.clear();
    asks.clear();
    askLookups.clear();
    clearTimeout(askTimer);
    decisionInFlight.clear();
    asksOpen.clear();
    replyInFlight.clear();
    replyKeys.clear();
    refreshHeldByReply = false;
    openedEntryId = null;
    resolvedLocally.clear();
    referentState.clear();
    settleAfterOwnAction.clear();
    resolvedTruncated = false;
    inboxDialog = null;
    kindFilter = 'all';
    resetReassignBack();
    surface = { id: INBOX_SURFACE };
}

/**
 * Lay local archives and reads over a fetch result (CHT-1514). With the
 * unread-only filter on, an entry read here is dropped too (the server
 * would not have returned it), unless it is the one open row.
 */
function overlayLocalState(entries) {
    return entries
        .filter(e => !archivedLocally.has(e.id))
        // Settled since this fetch started (CHT-1942): gone, like the
        // server now answers, unless it is the open row.
        .filter(e => !resolvedLocally.has(e.id) || e.id === expandedEntryId)
        .map(e => (resolvedLocally.has(e.id) ? settleEntry(e) : e))
        .map(e => {
            const read = readLocally.get(e.id);
            return (read && !e.read_at) ? { ...e, read_at: read.readAt } : e;
        })
        .filter(e => !(showUnreadOnly && readLocally.has(e.id) && e.id !== expandedEntryId));
}

/**
 * Forget overlays the fetch with this request id already reflects: it
 * started after the server confirmed them.
 */
function pruneLocalState(requestId) {
    for (const [id, confirmedAfter] of archivedLocally) {
        if (confirmedAfter !== null && requestId > confirmedAfter) archivedLocally.delete(id);
    }
    for (const [id, read] of readLocally) {
        if (read.confirmedAfter !== null && requestId > read.confirmedAfter) readLocally.delete(id);
    }
}

/**
 * Record what a websocket inbox event tells us the server has done (call it
 * for every inbox event addressed to this user, before deciding whether to
 * reload). An `archived` event confirms our own archive, and for an entry
 * archived in another tab it keeps the entry hidden even where the list
 * would otherwise hold on to it (the open row under the unread-only
 * filter). A `read` event confirms our own read (CHT-1514).
 */
export function recordInboxEvent(type, data) {
    if (type === 'resolved' && Array.isArray(data?.ids)) {
        recordResolved(data.ids, data.count);
        return;
    }
    if (!data?.id) return;
    if (type === 'archived') {
        if (!archivedLocally.has(data.id)) archivedLocally.set(data.id, null);
        confirmArchived(data.id);
        noteArchivedElsewhere(data.id);
    } else if (type === 'read') {
        confirmRead(data.id);
    }
}

/**
 * A `resolved` event (CHT-1927) names entries settled elsewhere. Redraw
 * any of them on screen as settled at once (CHT-1942), so an open panel
 * stops offering Reassign back or a decision before the refetch lands.
 * An entry the reader is acting on right now is left to that action.
 * `count` above the ids named means the server capped the list.
 */
function recordResolved(ids, count) {
    const named = ids.filter(id => typeof id === 'string');
    if (typeof count === 'number' && count > named.length) resolvedTruncated = true;
    const now = [];
    for (const id of named) {
        if (ownActionInFlight(id)) settleAfterOwnAction.add(id);
        else now.push(id);
    }
    applyResolved(now);
    flushSettledAfterOwnActions();
}

/** Settle these ids here: the rows, the open panel and any dialog on them. */
function applyResolved(ids, { quiet = false } = {}) {
    const settled = new Set(ids);
    if (!settled.size) return;
    for (const id of settled) resolvedLocally.add(id);
    if (!quiet) closeMootDialog(settled);
    const entries = getInboxEntries();
    if (!entries.some(e => settled.has(e.id))) return;
    const next = entries.map(e => (settled.has(e.id) ? settleEntry(e) : e));
    setInboxEntries(next);
    // Its ritual context stays on screen, read-only; the open row asks
    // the ticket who decided, or whether it is still there (CHT-1942).
    rerenderInboxRows([...settled]);
    const open = next.find(e => e.id === expandedEntryId && settled.has(e.id));
    if (open) loadDecisionDetails(open, { settledRefresh: true });
}

/**
 * Settle what a `resolved` event named during the reader's own action,
 * once that action is over. Quietly: the action already said how it went.
 */
function flushSettledAfterOwnActions() {
    const done = [...settleAfterOwnAction].filter(id => !ownActionInFlight(id));
    for (const id of done) settleAfterOwnAction.delete(id);
    applyResolved(done, { quiet: true });
}

/**
 * An Inbox dialog open on an entry that just settled has nothing left to
 * do (CHT-1942): close it and say why. Only one actually on screen, and
 * not while its own request runs (that is the reader's own action). An
 * approval note already typed stays on screen to copy (CHT-2359).
 */
function closeMootDialog(settled) {
    if (!inboxDialog || !settled.has(inboxDialog.entryId)) return;
    const { entryId } = inboxDialog;
    if (!dialogOpenFor(entryId) || dialogBusyFor(entryId)) return;
    inboxDialog = null;
    if (document.getElementById('approve-ritual-note')?.value.trim()) {
        document.querySelector('#approve-ritual-form button[type="submit"]')?.remove();
        showToast('That was resolved in the meantime, so your note was not sent. It is still here to copy.', 'warning');
        return;
    }
    closeModal();
    showToast('That was resolved in the meantime. Nothing is waiting on you there.', 'warning');
}

/**
 * Refresh the sidebar unread-count badge. Safe to call from any view.
 */
export async function refreshInboxUnreadCount() {
    const team = getCurrentTeam();
    if (!team) return;
    try {
        const result = await api.getInboxUnreadCount(team.id);
        setInboxUnreadCount(result.unread_count || 0);
    } catch (e) {
        console.error('Failed to refresh inbox unread count:', e);
    }
    renderInboxBadge();
}

/**
 * Paint the sidebar badge from current state (no fetch).
 */
export function renderInboxBadge() {
    const badge = document.getElementById('inbox-unread-badge');
    if (!badge) return;
    const count = getInboxUnreadCount();
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.classList.toggle('hidden', count === 0);
    const headerCount = document.getElementById('inbox-header-count');
    // Team-wide, so only shown on the unfiltered view (PR #532 review).
    if (headerCount) headerCount.textContent = count > 0 && kindFilter === 'all' ? `${count} unread` : '';
}

/**
 * Load and render the inbox list view.
 *
 * An intentional load (the default: view entry, team switch, unread-filter
 * toggle, retry) shows the skeleton and starts collapsed. A `background`
 * refresh (websocket event, reconnect) swaps the data in under the reader
 * instead: no skeleton, and the expanded row, selection, focus and scroll
 * all survive it (CHT-1320; PR #260 review finding 1). A failed background
 * refresh leaves the current list on screen.
 */
async function loadInboxOnce({ focusFirst = false, background = false, returning = false } = {}) {
    const team = getCurrentTeam();
    if (!team) return;

    // Another page shows Inbox rows (CHT-2097): a refresh there is its
    // own, and only the Inbox view's load takes the rows back.
    if (surface.id !== INBOX_SURFACE) {
        const el = document.getElementById(surface.id);
        if (el && !el.closest('.view.hidden') && getCurrentView() !== 'inbox') {
            if (background) surface.reload?.();
            return;
        }
        // That page is gone from view: the Inbox's rows are its own again.
        surface = { id: INBOX_SURFACE };
    }

    const container = document.getElementById('inbox-list');
    if (!container) return;

    if (background && isTypingReply()) {
        refreshHeldByReply = true;
        refreshInboxUnreadCount();
        return;
    }
    refreshHeldByReply = false;

    const requestId = ++loadInboxRequestId;

    if (!background) {
        pendingLoadIntent = {
            focusFirst: focusFirst || !!pendingLoadIntent?.focusFirst,
            returning, // the newest navigation's: a filter picked since is no return
        };
        // A fresh load starts collapsed -- otherwise a stale expandedEntryId
        // could re-expand a matching row with no user action (PR #260 review).
        expandedEntryId = null;
        renderInboxSkeleton(container);
    }

    try {
        const fetched = await api.getInbox(team.id, {
            unread: showUnreadOnly, kinds: INBOX_KIND_FILTERS[kindFilter], limit: 100,
            // Under Approvals, a decision archived before it was made is
            // still listed: nothing pending is unreachable (CHT-2032).
            includeArchived: kindFilter === 'approvals',
        });
        if (requestId !== loadInboxRequestId) return; // a newer loadInbox() has since started
        // What was archived when this fetch started, before pruning: an open
        // row archived elsewhere must not be held on to (see
        // applyBackgroundRefresh). Then drop what this fetch already
        // reflects, and lay the rest over it.
        const archivedIds = new Set(archivedLocally.keys());
        pruneLocalState(requestId);
        const entries = orderForFilter(overlayLocalState(fetched || []));

        const intent = pendingLoadIntent;
        pendingLoadIntent = null;
        if (!intent) {
            applyBackgroundRefresh(entries, archivedIds);
        } else {
            setInboxEntries(entries);
            renderInbox();
            // CHT-1250 UX: keyboard nav "didn't kick in right away" because
            // opening the inbox from the sidebar left focus on the nav link,
            // and the list handler yields while a .sidebar-nav link is
            // focused. Move focus into the list and pre-select the first row
            // so j/k/Enter work on the very first keypress -- Gmail-style.
            //
            // ONLY on an intentional view-entry (focusFirst), and never while
            // a modal is open: stealing focus onto a background row there
            // would hijack the user's keystrokes (PR #252 review finding 1).
            if (intent.focusFirst && !isModalOpen()) {
                // Back: the row the reader opened, if it is still listed (CHT-2209).
                // Else what took its place: opening it marked it read, so
                // under Unread it is gone.
                const listed = intent.returning ? entries.findIndex(e => e.id === openedEntryId) : 0;
                const at = listed >= 0 ? listed : Math.min(openedEntryIndex, entries.length - 1);
                if (at > 0) selectInboxRow(at);
                else focusFirstInboxRow();
            }
        }
    } catch (e) {
        if (requestId !== loadInboxRequestId) return;
        if (!pendingLoadIntent) {
            // Background refresh: keep what's on screen; the next event or
            // reconnect tries again.
            console.error('Failed to refresh inbox:', e);
        } else {
            pendingLoadIntent = null;
            container.innerHTML = renderEmptyState({
                icon: EMPTY_ICONS.inbox,
                heading: 'Failed to load inbox',
                description: 'Check your connection and try again',
                cta: { label: 'Retry', action: 'retry-load-inbox' },
                variant: 'error',
            });
            showApiError('load inbox', e);
        }
    }

    refreshInboxUnreadCount();
}

function renderInboxSkeleton(container) {
    container.innerHTML = Array(3).fill(0).map(() => `
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge" style="width: 100px"></div>
                </div>
            </div>
        </div>
    `).join('');
}

function inboxRowById(entryId) {
    if (!entryId) return null;
    return [...document.querySelectorAll(`#${surface.id} .inbox-row`)]
        .find(r => r.dataset.entryId === entryId) || null;
}

function rowToggle(rowEl) {
    return rowEl?.querySelector('.inbox-row-toggle') || rowEl || null;
}

/**
 * Where focus is inside the list, by entry id and control, so it can be put
 * back on the equivalent element after the rows are rebuilt.
 */
function describeListFocus() {
    const active = document.activeElement;
    const row = active?.closest?.(`#${surface.id} .inbox-row`);
    if (!row) return null;
    return {
        entryId: row.dataset.entryId,
        inPanel: !!active.closest('.inbox-row-expanded-panel'),
        action: active.dataset?.action || null,
        reply: active.classList.contains('inbox-reply-text')
            ? [active.selectionStart, active.selectionEnd] : null,
        ask: active.classList.contains('inbox-ask'),
    };
}

function restoreListFocus(saved, fallbackRow) {
    if (!saved) return;
    const row = inboxRowById(saved.entryId);
    let target = null;
    if (row && saved.action) {
        target = [...row.querySelectorAll(`[data-action="${saved.action}"]`)]
            .find(el => !!el.closest('.inbox-row-expanded-panel') === saved.inPanel) || null;
    }
    if (saved.reply) target = row?.querySelector('.inbox-reply-text') || null;
    if (saved.ask) target = row?.querySelector('.inbox-ask') || null;
    if (!target) target = rowToggle(row || fallbackRow);
    else if (saved.reply) target.setSelectionRange(...saved.reply);
    target?.focus({ preventScroll: true });
}

/**
 * Swap freshly fetched entries in under the reader (ws event / reconnect):
 * keep the expanded row, the selection (by entry id, not index), focus and
 * scroll. The expanded entry stays even if it no longer matches the
 * unread-only filter (expanding marked it read), until the user moves on.
 */
function applyBackgroundRefresh(fresh, archivedIds) {
    const container = document.getElementById(surface.id);
    if (!container) return;
    const old = getInboxEntries();
    const rows = [...container.querySelectorAll('.inbox-row')];
    const selectedRow = container.querySelector('.inbox-row.keyboard-selected');
    const selectedId = selectedRow?.dataset.entryId || null;
    const selectedPos = selectedRow ? rows.indexOf(selectedRow) : -1;
    const focus = describeListFocus();
    const scrollY = window.scrollY;
    const scrollTop = container.scrollTop;
    const askTop = container.querySelector('.inbox-ask')?.scrollTop;
    const askOf = expandedEntryId;

    let next = fresh;
    let refreshKept = null;
    if (expandedEntryId && !fresh.some(e => e.id === expandedEntryId)) {
        let kept = old.find(e => e.id === expandedEntryId);
        // Kept when it merely stopped matching the filter, or was settled
        // elsewhere while open: it stays under the reader, settled, until
        // they move on (CHT-1942). While the reader's own action on it
        // runs, it stays as it is; that action finishes it. Past the
        // server's cap on a `resolved` event's ids, a row the refetch
        // dropped with no filter to explain it was settled too. One
        // archived here or in another tab really is gone (CHT-1514).
        const busy = kept && ownActionInFlight(kept.id);
        if (kept && !busy && resolvedTruncated && !showUnreadOnly && !archivedIds.has(kept.id)) {
            resolvedLocally.add(kept.id);
        }
        const settled = kept && !busy && isInboxEntrySettled(kept);
        if (kept && (showUnreadOnly || settled || busy) && !archivedIds.has(expandedEntryId)) {
            if (settled) kept = settleEntry(kept);
            next = [...fresh];
            // By time, not by its old position: newer entries may have
            // arrived, and the day groups need the list in order (CHT-1962).
            // Decisions with work under way stay above it all (CHT-1379).
            const at = next.findIndex(e => (!!e.claimed_work === !!kept.claimed_work
                ? e.created_at < kept.created_at : !e.claimed_work));
            next.splice(at === -1 ? next.length : at, 0, kept);
            // By time can land it above the pinned sprint rows (PR #549 review).
            next = orderForFilter(next);
            // It may also have left because it was decided elsewhere:
            // ask the ritual, so the panel stops offering the decision.
            if (DECISION_KINDS.has(kept.kind) && !settled && !busy) refreshKept = kept;
        } else {
            expandedEntryId = null; // archived elsewhere: it really is gone
        }
    }

    resolvedTruncated = false;
    setInboxEntries(next);
    renderInbox();
    refreshOpenAsk();
    if (refreshKept) loadDecisionDetails(refreshKept);
    else if (next.some(e => e.id === expandedEntryId && isInboxEntrySettled(e))) {
        loadDecisionDetails(next.find(e => e.id === expandedEntryId));
    }

    let selectedIdx = -1;
    if (selectedId) {
        selectedIdx = next.findIndex(e => e.id === selectedId);
        // Its entry left the list: stay at the same position.
        if (selectedIdx === -1 && next.length) selectedIdx = Math.min(selectedPos, next.length - 1);
    }
    if (selectedIdx >= 0) selectInboxRow(selectedIdx, { focus: false });
    else setSelectedInboxIndex(-1);

    const fallback = selectedIdx >= 0 ? container.querySelectorAll('.inbox-row')[selectedIdx] : null;
    restoreListFocus(focus, fallback);
    if (askTop && askOf === expandedEntryId) scrollAskTo(container, askTop);
    if (container.scrollTop !== scrollTop) container.scrollTop = scrollTop;
    if (window.scrollY !== scrollY) window.scrollTo(0, scrollY);
}

/**
 * True when a websocket inbox event only reports what this client already
 * shows, so a reload would change nothing: chiefly the server echoing our
 * own mark-read (it broadcasts to every connection, the sender included)
 * and our own archive (PR #260 review finding 1).
 */
export function isInboxEventAlreadyApplied(type, data) {
    if (!data?.id) return false;
    const entry = getInboxEntries().find(e => e.id === data.id);
    if (type === 'read') return !entry || !!entry.read_at;
    if (type === 'archived') return !entry;
    return false;
}

/** Keep the reader's place in a long question when its row is redrawn. */
function scrollAskTo(el, top) {
    const box = el.querySelector('.inbox-ask');
    if (box) box.scrollTop = top;
}

/**
 * Re-render just these rows in place (CHT-1320). Rebuilding the whole list
 * destroyed the focused element on every expand/collapse; swapping single
 * rows keeps the rest untouched, keeps the keyboard cursor, and puts focus
 * back on the equivalent control when the old row held it. Focus that was
 * in a collapsing panel lands on the row's toggle.
 */
function rerenderInboxRows(ids) {
    const entries = getInboxEntries();
    for (const id of new Set(ids)) {
        const oldRow = inboxRowById(id);
        const entry = entries.find(e => e.id === id);
        if (!oldRow || !entry) continue;
        const focus = oldRow.contains(document.activeElement) ? describeListFocus() : null;
        const tpl = document.createElement('template');
        tpl.innerHTML = renderInboxRow(entry).trim();
        const newRow = tpl.content.firstElementChild;
        if (oldRow.classList.contains('keyboard-selected')) newRow.classList.add('keyboard-selected');
        const askTop = oldRow.querySelector('.inbox-ask')?.scrollTop;
        oldRow.replaceWith(newRow);
        if (askTop) scrollAskTo(newRow, askTop);
        restoreListFocus(focus, newRow);
    }
}

/**
 * Move focus into the inbox list and select its first row, so keyboard
 * navigation engages immediately (the list handler disengages while a
 * sidebar nav link holds focus). No-op when the list is empty.
 */
export function selectInboxRow(index, { focus = true } = {}) {
    const rows = document.querySelectorAll(`#${surface.id} .inbox-row`);
    rows.forEach(r => r.classList.remove('keyboard-selected'));
    if (rows.length === 0) {
        setSelectedInboxIndex(-1);
        return;
    }
    const clamped = Math.max(0, Math.min(index, rows.length - 1));
    rows[clamped].classList.add('keyboard-selected');
    setSelectedInboxIndex(clamped);
    // focus() (not just the class) is what actually pulls focus off the
    // sidebar link so the list keydown handler stops yielding to it. Skipped
    // on a collapse-then-move (j/k), where focusing the row we're leaving
    // would strand a native focus ring one row behind the highlight while the
    // subsequent move only shifts the class (PR #260 review).
    if (focus) rowToggle(rows[clamped]).focus({ preventScroll: true });
}

export function focusFirstInboxRow() {
    selectInboxRow(0);
}

/**
 * Archive (clear) an entry from the inbox without navigating away: mark it
 * read, drop it from the working list, and advance the cursor to the item
 * that slid into its place -- Gmail's `e`. Optimistic; the server mark-read
 * is fired after the UI updates.
 *
 * With `onServer`, the server has archived it already, as answering a
 * mention does (CHT-2393): only the row goes.
 */
export async function archiveInboxEntry(entryId, { onServer = false } = {}) {
    const entries = getInboxEntries();
    const idx = entries.findIndex(e => e.id === entryId);
    if (idx === -1) return;
    const entry = entries[idx];
    const wasUnread = !entry.read_at;
    // Already archived (listed under Approvals while it waits, CHT-2032):
    // it leaves once decided, with nothing to archive on the server.
    const alreadyArchived = !!entry.archived_at;

    if (expandedEntryId === entryId) expandedEntryId = null; // it's leaving the list
    forgetPostedComment(entry.issue_id, entry.source_user_id); // review finding 5
    decisionDetails.delete(entryId); // PR #532 review
    asks.delete(entryId);
    askLookups.delete(entryId);
    asksOpen.delete(entryId);
    archivedLocally.set(entryId, null); // until the server confirms (CHT-1514)
    setInboxEntries(entries.filter(e => e.id !== entryId));
    if (wasUnread) setInboxUnreadCount(Math.max(0, getInboxUnreadCount() - 1));
    renderInbox();
    renderInboxBadge();
    // idx now points at the next entry (clamped when last). Behind an open
    // modal the row is selected but not focused (CHT-2029 review finding 1).
    selectInboxRow(idx, { focus: !isModalOpen() });
    if (onServer) confirmArchived(entryId);
    if (alreadyArchived || onServer) return;

    // CHT-1316: a real archive that persists (drops out of the list + count
    // server-side), instead of the phase-1 mark-read hack that a refetch
    // would un-hide.
    try {
        await api.archiveInbox(entryId);
        confirmArchived(entryId);
        setReplyDraft(entryId, null); // it never comes back to be answered
    } catch (e) {
        // Not archived after all: let the next fetch show it again.
        archivedLocally.delete(entryId);
        console.error('Failed to archive inbox entry:', e);
    }
}

/**
 * Toggle the inline expansion of an entry (CHT-1320). Expanding reveals the
 * triggering content + an action bar without navigating away; only one row is
 * open at a time. Expanding also marks the entry read (you've now seen it).
 */
export function toggleInboxEntryExpand(entryId) {
    const entries = getInboxEntries();
    const idx = entries.findIndex(e => e.id === entryId);
    if (idx === -1) return;
    const previous = expandedEntryId;
    expandedEntryId = (previous === entryId) ? null : entryId;
    // Mark read optimistically BEFORE the re-render (PR #260 review): setting
    // read_at in state up front means the re-render simply omits the dot.
    if (expandedEntryId === entryId) {
        markEntryReadOptimistic(entryId);
        loadDecisionDetails(entries[idx]);
        loadAsk(entries[idx]);
    }
    // Only the rows that changed are rebuilt (PR #260 review findings 3, 9).
    rerenderInboxRows([previous, entryId]);
    selectInboxRow(idx); // the cursor follows the row the user just toggled
    if (expandedEntryId === entryId) {
        // Expanding the last visible row would otherwise open its panel
        // below the fold with no sign anything happened (finding 8).
        inboxRowById(entryId)?.scrollIntoView?.({ block: 'nearest' });
    }
}

/**
 * Optimistically mark an entry read: update local state + the badge now, fire
 * the server mark-read after (CHT-1320). If the server refuses, put the entry
 * back to unread, re-sync the badge from the server and say so (PR #260
 * review finding 5).
 */
function markEntryReadOptimistic(entryId) {
    const entries = getInboxEntries();
    const entry = entries.find(e => e.id === entryId);
    if (!entry || entry.read_at) return;
    const stamp = new Date().toISOString();
    entry.read_at = stamp;
    readLocally.set(entryId, { readAt: stamp, confirmedAfter: null }); // CHT-1514
    setInboxEntries([...entries]);
    setInboxUnreadCount(Math.max(0, getInboxUnreadCount() - 1));
    renderInboxBadge();
    api.markInboxRead(entryId).then(() => confirmRead(entryId), e => {
        if (readLocally.get(entryId)?.readAt === stamp) readLocally.delete(entryId);
        const current = getInboxEntries().find(x => x.id === entryId);
        if (current && current.read_at === stamp) {
            current.read_at = null;
            setInboxEntries([...getInboxEntries()]);
            rerenderInboxRows([entryId]);
        }
        refreshInboxUnreadCount();
        showApiError('mark inbox entry read', e);
    });
}

/**
 * The row's Mark read action (CHT-1962). Under the Unread filter the row
 * leaves the list now, as archive does, rather than vanishing under the
 * reader at the next background refresh.
 */
export function markInboxEntryRead(entryId) {
    const entries = getInboxEntries();
    const idx = entries.findIndex(e => e.id === entryId);
    if (idx === -1) return;
    markEntryReadOptimistic(entryId);
    if (showUnreadOnly) {
        if (expandedEntryId === entryId) expandedEntryId = null;
        setInboxEntries(getInboxEntries().filter(e => e.id !== entryId));
        renderInbox();
        selectInboxRow(idx);
    } else {
        rerenderInboxRows([entryId]);
        // Its button is gone; keep focus on the row rather than <body>.
        if (!document.activeElement || document.activeElement === document.body) {
            const row = inboxRowById(entryId);
            row?.querySelector('.inbox-row-toggle')?.focus({ preventScroll: true });
        }
    }
}

/**
 * Collapse any expanded row (j/k cursor moves and Escape use this). Returns
 * true if something was actually collapsed, so callers can decide whether a
 * key press was "consumed" by the collapse. Focus that was inside the row
 * (e.g. on an action-bar button) moves to the row's toggle instead of being
 * dropped to <body> (PR #260 review finding 3).
 */
export function collapseInboxExpand() {
    if (expandedEntryId === null) return false;
    const id = expandedEntryId;
    expandedEntryId = null;
    rerenderInboxRows([id]);
    return true;
}

function setReassignBusy(entryId, busy) {
    document.querySelectorAll(`#${surface.id} [data-action="reassign-inbox-entry"]`).forEach(btn => {
        if (btn.dataset.entryId !== entryId) return;
        // aria-disabled (not disabled) so a focused button keeps focus.
        if (busy) {
            btn.setAttribute('aria-disabled', 'true');
            btn.setAttribute('aria-busy', 'true');
        } else {
            btn.removeAttribute('aria-disabled');
            btn.removeAttribute('aria-busy');
        }
    });
}

/**
 * Open the "Reassign back" dialog (CHT-2029). Handing a ticket back with no
 * word about why leaves the person who gets it guessing, so the dialog asks
 * for a comment, posts it on the ticket, and only then reassigns. The
 * comment is required: the reassign button stays inert until there is one.
 */
export function openReassignInboxDialog(entryId) {
    if (reassignInFlight.has(entryId)) return;
    const entry = getInboxEntries().find(e => e.id === entryId);
    if (!entry || !entry.issue_id || !entry.source_user_id || isInboxEntrySettled(entry)) return;
    const back = entry.source_user_name || 'sender';
    const ref = entry.issue_identifier || 'this ticket';
    let gone = false;
    openReassignBackDialog({
        issueId: entry.issue_id, userId: entry.source_user_id, since: entry.created_at, ref, back,
        question: asks.get(entryId)?.ask ? inboxRowById(entryId)?.querySelector('.inbox-ask .markdown-body') : null,
        stillThere: () => {
            if (getInboxEntries().some(x => x.id === entryId)) return true;
            // Archived elsewhere or dropped by a refresh (review finding 4).
            showToast(`That inbox item is gone, so ${ref} was not reassigned.`, 'warning');
            return false;
        },
        submit: comment => reassignInboxEntry(entryId, comment, { onGone: () => { gone = true; } }),
        done: (ours) => {
            // Its trigger button left with the archived row: focus the
            // row that took its place.
            if (ours && (!document.activeElement || document.activeElement === document.body)) {
                const row = document.querySelector(`#${surface.id} .inbox-row.keyboard-selected`);
                row?.querySelector('.inbox-row-toggle')?.focus({ preventScroll: true });
            }
        },
        // Settled while it was open: nothing to retry (CHT-1942).
        moot: () => gone || isInboxEntrySettled(getInboxEntries().find(e => e.id === entryId) || entry),
        settled: () => {
            if (gone) loadAsk(entry);
            flushSettledAfterOwnActions();
        },
    });
    trackDialog(entryId);
}

/**
 * Post `comment` on the entry's source issue, reassign the issue back to
 * whoever triggered the entry (the assigner), then archive the entry
 * (CHT-1320, CHT-2029). Only offered for entries that carry both a source
 * user and an issue, and only with a non-empty comment.
 *
 * The comment goes first, so the ticket never changes hands without its
 * reason. The PATCH goes next and the entry is archived only once it
 * succeeds. If the PATCH fails, a retry with the same comment does not post
 * it again. A second press while a request is in flight is ignored (PR #260
 * review finding 6). Resolves true once the issue is reassigned.
 */
export async function reassignInboxEntry(entryId, comment, { onGone } = {}) {
    if (reassignInFlight.has(entryId)) return false;
    const entry = getInboxEntries().find(e => e.id === entryId);
    if (!entry || !entry.issue_id || !entry.source_user_id) return false;
    // Settled while the dialog was open (the ticket deleted, say): nothing to
    // hand back any more (CHT-1942).
    if (isInboxEntrySettled(entry)) {
        showToast('This was resolved in the meantime. Nothing is waiting on you here.', 'error');
        return false;
    }
    const text = typeof comment === 'string' ? comment.trim() : '';
    if (!text) return false;
    const back = entry.source_user_name || 'sender';
    const ref = entry.issue_identifier || 'issue';
    let kept = true;
    reassignInFlight.add(entryId);
    setReassignBusy(entryId, true);
    // Reassign before archive (PR #260 review): archive PERSISTS
    // server-side (CHT-1316), so archiving first would orphan the entry if
    // the reassign failed. On failure the entry stays, to be retried.
    const ok = await commentAndReassign({
        issueId: entry.issue_id, ref, userId: entry.source_user_id, back, text, since: entry.created_at,
        check: async (posted) => {
            const go = await stillWaitingOnMe(
                { issueId: entry.issue_id, ref, userId: entry.source_user_id, me: getCurrentUser()?.id },
                posted, () => { kept = addToCommentDraft(entry.issue_id, text); return whereItIs(kept); },
            );
            if (!go) {
                if (kept) onGone?.();
                return false;
            }
            // Otherwise the comment is posted, and only then refused.
            if (go === true && !await canBeAssignedNow(entry.source_user_id)) {
                showToast(`${back} is no longer on the team, so nothing was ${posted ? 'reassigned' : 'sent'}. Open ${ref} to assign someone else.`, 'warning');
                return false;
            }
            return go;
        },
    });
    reassignInFlight.delete(entryId);
    if (!ok) {
        setReassignBusy(entryId, false);
        flushSettledAfterOwnActions();
        return false;
    }
    archiveInboxEntry(entryId);
    return true;
}

/**
 * "Reassign back to ___" on the issue page (CHT-2145): the Inbox's dialog
 * and request, then the inbox entries saying this ticket was assigned to
 * you are archived, as reassigning from the Inbox does.
 * @param {{issueId: string, ref: string, userId: string, back: string, since: string|undefined}} target
 */
export function openReassignIssueDialog({ issueId, ref, userId, back, since }) {
    if (!issueId || !userId) return;
    // You may have moved on to another ticket by the time an answer comes.
    const onScreen = () => getCurrentDetailIssue()?.id === issueId;
    // A comment begun in the page's box is usually the answer: carry it over.
    const draft = getCommentDraft(issueId) || '';
    let gone = false;
    let kept = true;
    let updated = null;
    openReassignBackDialog({
        issueId, userId, since, ref, back, draft,
        question: document.querySelector('#issue-detail-view .ticket-ask:not(.hidden) .ticket-gate-note'),
        submit: async (text) => {
            updated = await commentAndReassign({
                issueId, ref, userId, back, text, since,
                // It can change hands while you write.
                check: async (posted) => {
                    const go = await stillWaitingOnMe(
                        { issueId, ref, userId, me: getCurrentUser()?.id }, posted, () => {
                            // It grew from the box's text: in its place, then.
                            kept = addToCommentDraft(issueId, text, draft);
                            if (kept && onScreen()) setComposer('new-comment', getCommentDraft(issueId));
                            return whereItIs(kept);
                        },
                    );
                    gone = !go;
                    return go;
                },
                // The draft is on the ticket now: left in the box, it would
                // be posted twice.
                onPosted: () => {
                    if (!draft || getCommentDraft(issueId) !== draft) return;
                    setCommentDraft(issueId, null);
                    if (onScreen()) clearComposer('new-comment');
                },
            });
            if (!updated) return false;
            showToast(`${ref} is back with ${back}`, 'success');
            archiveAssignments(issueId);
            return true;
        },
        moot: () => gone && kept,
        settled: async () => {
            if (!(updated || (gone && kept)) || !onScreen()) return;
            if (updated) {
                // Now, not only by the refresh: that waits while something
                // on the page is open.
                const shown = { ...getCurrentDetailIssue(), assignee_id: userId };
                setCurrentDetailIssue(shown);
                updateDetailViewField('assignee_id', shown);
            }
            await viewIssue(issueId, false, { refresh: true });
            if (onScreen() && !isModalOpen() && (!document.activeElement || document.activeElement === document.body)) {
                document.getElementById('issue-state-assignee')?.focus({ preventScroll: true });
            }
        },
    });
}

/** Archive the entries that say this ticket was assigned to you. */
async function archiveAssignments(issueId) {
    const team = getCurrentTeam();
    if (!team) return;
    try {
        const entries = await api.getInbox(team.id, { kinds: ['assignment'], limit: 200 });
        await Promise.all(entries.filter(e => e.issue_id === issueId && !e.archived_at).map(async (e) => {
            archivedLocally.set(e.id, null);
            try {
                await api.archiveInbox(e.id);
                confirmArchived(e.id);
            } catch (err) {
                archivedLocally.delete(e.id);
                throw err;
            }
        }));
    } catch (e) {
        // The ticket is reassigned; a leftover entry can be archived by hand.
        console.error('Failed to archive the assignment in the inbox:', e);
    }
    refreshInboxUnreadCount();
}

/**
 * Toggle the unread-only filter and reload.
 */
export function toggleInboxUnreadFilter() {
    setInboxUnreadFilter(!showUnreadOnly);
}

/**
 * Show all entries or only unread ones (CHT-1962: an All / Unread
 * segmented control). Choosing the current filter again does nothing.
 */
export function setInboxUnreadFilter(unreadOnly) {
    if (unreadOnly === showUnreadOnly) return;
    showUnreadOnly = unreadOnly;
    document.querySelectorAll('[data-action="set-inbox-filter"]').forEach(btn => {
        const on = (btn.dataset.filter === 'unread') === showUnreadOnly;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    loadInbox({ focusFirst: true });
}

/**
 * Show only one type of entry (CHT-2031): approvals, mentions or
 * assignments, or everything. Choosing the current one again does nothing.
 */
export function setInboxKindFilter(kind) {
    if (!(kind in INBOX_KIND_FILTERS) || kind === kindFilter) return;
    kindFilter = kind;
    syncKindControls();
    loadInbox({ focusFirst: true });
}

/**
 * Take the type filter from the address's ?kind= (CHT-2032): /approvals
 * redirects to /inbox?kind=approvals. Call before the view's load.
 */
export function applyInboxKindFromUrl() {
    const kind = new URLSearchParams(window.location.search).get('kind');
    if (!kind || !(kind in INBOX_KIND_FILTERS) || kind === kindFilter) return;
    kindFilter = kind;
    syncKindControls();
}

/** The filter's buttons, Mark all read and the count, for kindFilter. */
function syncKindControls() {
    // Mark all read marks every kind, so it is offered only on the
    // unfiltered view: under Mentions it would clear unseen approvals.
    document.querySelectorAll('[data-action="mark-all-inbox-read"]').forEach(btn => {
        btn.disabled = kindFilter !== 'all';
        btn.title = kindFilter === 'all' ? '' : 'Only on Everything: it marks every kind read';
    });
    renderInboxBadge();
    document.querySelectorAll('[data-action="set-inbox-kind"]').forEach(btn => {
        const on = btn.dataset.kind === kindFilter;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
}

/**
 * Fetch the live state of the ritual a decision entry is about (CHT-2031):
 * the entry's own body is a snapshot from when it was written, and the
 * attestation, its artifact, and whether anyone has decided it since all
 * live on the ritual. Once per entry until it is decided from here; a
 * failed load can be retried from the row.
 */
async function loadDecisionDetails(entry, { force = false, settledRefresh = false } = {}) {
    if (!entry) return;
    if (isInboxEntrySettled(entry)) {
        if (isDecisionEntry(entry)) await loadSettledDetails(entry, settledRefresh);
        else await checkReferent(entry);
        return;
    }
    if (!isDecisionEntry(entry)) return;
    // Every open refetches: someone else may have decided or sent it back
    // since (PR #532 review). A ready copy stays on screen meanwhile.
    const known = decisionDetails.get(entry.id);
    const token = {};
    decisionDetails.set(entry.id, known?.state === 'ready' && !force
        ? { ...known, token }
        : { state: 'loading', token });
    if (force) rerenderInboxRows([entry.id]);
    let next;
    try {
        if (entry.kind === 'sprint_ritual') {
            // A sprint ritual lives on the project's limbo (CHT-2032).
            const limbo = await api.getLimboStatus(entry.project_id);
            const ritual = limbo?.in_limbo
                ? (limbo.pending_rituals || []).find(r => r.id === entry.ritual_id) || null
                : null;
            next = { state: 'ready', ritual, decided: null, sprintClosed: !limbo?.in_limbo };
        } else {
            const status = await api.getTicketRitualsStatus(entry.issue_id);
            const ritual = (status?.pending_rituals || []).find(r => r.id === entry.ritual_id) || null;
            const decided = ritual ? null
                : (status?.completed_rituals || []).find(r => r.id === entry.ritual_id) || null;
            next = { state: 'ready', ritual, decided };
        }
    } catch (e) {
        console.error('Failed to load ritual for inbox entry:', e);
        // Keep a ready copy over an error; the next open tries again.
        next = known?.state === 'ready' && !force ? known : { state: 'error' };
    }
    if (decisionDetails.get(entry.id)?.token !== token) return; // superseded or decided
    decisionDetails.set(entry.id, next);
    redrawGrownRow(entry.id);
}

/**
 * Redraw a row whose panel grows now: one that was in view keeps its
 * buttons in view (CHT-1759). One the reader has scrolled past is left
 * where it is.
 */
function redrawGrownRow(entryId) {
    const follow = expandedEntryId === entryId && isWhollyInView(inboxRowById(entryId));
    rerenderInboxRows([entryId]);
    if (follow) inboxRowById(entryId)?.scrollIntoView?.({ block: 'nearest' });
}

/** Whether the entry says that someone else gave the reader a ticket they can hand back. */
const canHandBack = (entry) => entry.kind === 'assignment' && !!entry.source_user_id && !!entry.issue_id
    && !isInboxEntrySettled(entry);

// An entry is written with the assignment it tells of; the clock is read twice.
const SAME_ASSIGNMENT_MS = 60 * 1000;

/**
 * The question that came with an assignment (CHT-2398), by the ticket
 * page's rule. Every open looks again, and so does a refresh or a new
 * comment while it is open: it may have been answered or edited since, or
 * asked just after the assignment. What was shown stays meanwhile, and if
 * it cannot be loaded.
 */
async function loadAsk(entry) {
    if (!canHandBack(entry)) return;
    const token = {};
    askLookups.set(entry.id, token);
    const shown = asks.get(entry.id) || { ask: null, failed: false };
    let next;
    try {
        const found = await findAsk(entry.issue_id, getCurrentUser()?.id);
        // Given to the reader again since, by them or someone else: that
        // assignment has its own entry.
        const its = found?.giver.id === entry.source_user_id
            && Math.abs(Date.parse(found.at) - Date.parse(entry.created_at)) < SAME_ASSIGNMENT_MS;
        next = { ask: its ? found.ask : null, failed: false };
    } catch (e) {
        console.error('Failed to load the question for inbox entry:', e);
        next = { ask: shown.ask, failed: true };
    }
    if (askLookups.get(entry.id) !== token) return; // looked again, or left the list
    asks.set(entry.id, next);
    const same = next.failed === shown.failed && next.ask?.id === shown.ask?.id && next.ask?.content === shown.ask?.content;
    if (!same) redrawGrownRow(entry.id);
}

// Agents post in bursts: one lookup for all of them.
const ASK_REFRESH_MS = 300;
let askTimer = null;

/** Look again, shortly, for the question of the open row, if it is about this issue (any, when not given). */
export function refreshOpenAsk(issueId) {
    const open = () => expandedEntryId && getInboxEntries().find(e => e.id === expandedEntryId);
    const entry = open();
    if (!entry || (issueId && entry.issue_id !== issueId)) return;
    clearTimeout(askTimer);
    askTimer = setTimeout(() => { if (open()?.id === entry.id) loadAsk(open()); }, ASK_REFRESH_MS);
}

// A reload is the whole list, so at most one in this long.
const WORK_REFRESH_MS = 2000;
let workTimer = null;

/**
 * Something happened on this ticket: if a decision about it is listed,
 * look again, shortly, at how far the work has got (CHT-2429). Nothing
 * in the inbox itself changed, so no inbox event says so. A wait already
 * running is left to end, or steady comments would put it off for good.
 * Behind an open ticket nothing is loaded: coming back loads the list.
 */
export function refreshWorkUnderWay(issueId) {
    if (workTimer || !issueId || !getInboxEntries().some(e => e.issue_id === issueId
        && DECISION_KINDS.has(e.kind) && !isInboxEntrySettled(e))) return;
    workTimer = setTimeout(() => {
        workTimer = null;
        const onScreen = !document.getElementById('inbox-view')?.classList.contains('hidden');
        if (getCurrentView() === 'inbox' && onScreen) loadInbox({ background: true });
    }, WORK_REFRESH_MS);
}

/** True when no part of [row] is above or below the window. */
function isWhollyInView(row) {
    if (!row) return false;
    const { top, bottom } = row.getBoundingClientRect();
    return top >= 0 && bottom <= window.innerHeight + 1;
}

/**
 * A settled ticket decision (CHT-1942): ask the ticket once who decided,
 * keeping what the row already showed (`prior`) on screen meanwhile and
 * if the ticket cannot say (deleted, say). A sprint ritual's limbo says
 * nothing about who decided, so it is not asked.
 */
async function loadSettledDetails(entry, refresh) {
    if (entry.kind === 'sprint_ritual' || !entry.issue_id) return;
    const known = decisionDetails.get(entry.id);
    if (known?.settled && !refresh) return;
    const prior = known?.ritual || known?.prior || null;
    const token = {};
    decisionDetails.set(entry.id, { state: 'ready', ritual: null, decided: known?.decided || null, prior, settled: true, token });
    let next;
    try {
        const status = await api.getTicketRitualsStatus(entry.issue_id);
        const ritual = (status?.pending_rituals || []).find(r => r.id === entry.ritual_id) || null;
        const decided = (status?.completed_rituals || []).find(r => r.id === entry.ritual_id) || null;
        next = { state: 'ready', ritual, decided, prior, settled: true };
        noteReferent(entry.id, null);
    } catch (e) {
        // A 404 is the ticket deleted; anything else leaves what was shown.
        next = { state: 'ready', ritual: null, decided: known?.decided || null, prior, settled: true };
        noteReferent(entry.id, e);
    }
    if (decisionDetails.get(entry.id)?.token !== token) return;
    decisionDetails.set(entry.id, next);
    rerenderInboxRows([entry.id]);
}

/**
 * Under Approvals, the sprint rituals come first (CHT-2032): they hold the
 * whole project, and the Sprint close section sits above the day groups.
 * The list itself is reordered, not just its rendering, so a row's index
 * is still its entry's index for keyboard navigation.
 */
function orderForFilter(entries) {
    if (kindFilter !== 'approvals') return entries;
    const sprint = entries.filter(e => e.kind === 'sprint_ritual');
    if (!sprint.length) return entries;
    return [...sprint, ...entries.filter(e => e.kind !== 'sprint_ritual')];
}

/** The limbo banner follows a sprint decision made from the Inbox. */
function refreshLimboAfterSprintDecision(projectId) {
    return projectId && getCurrentProject() === projectId ? loadLimboStatus() : null;
}

/** A row that waits on a decision and can load the ritual it is about. */
function isDecisionEntry(entry) {
    if (!DECISION_KINDS.has(entry.kind) || !entry.ritual_id) return false;
    return entry.kind === 'sprint_ritual' ? !!entry.project_id : !!entry.issue_id;
}

/** How a decision row's ritual is decided: 'review' or 'gate'. */
function decisionMode(entry, r) {
    if (entry.kind === 'sprint_ritual') return r?.approval_mode === 'gate' ? 'gate' : 'review';
    // Attested as a review, it may have become a gate since (CHT-2670).
    return entry.kind === 'review_requested' && r?.approval_mode !== 'gate' ? 'review' : 'gate';
}

/** Whether the server offers this entry's recipient the decision now. */
function canDecide(entry) {
    return (entry.actions || []).some(a => a.kind === 'approve');
}

/** Whether this credential may write at all: the server sends no actions otherwise. */
function canWrite(entry) {
    return (entry.actions || []).length > 0;
}

/**
 * What a decision row's open panel says about the ritual (CHT-2031): who
 * attested what (the ticket gate's own block), what the ritual asks behind
 * a disclosure for a review (the admin knows it already) and in full for a
 * gate (it is what they sign off on), or that nothing waits any more.
 */
function renderDecisionBody(entry) {
    const status = (text) => ({ meta: '', body: `<div class="inbox-decision-status">${text}</div>` });
    if (isInboxEntrySettled(entry)) return renderSettledDecisionBody(entry);
    const d = decisionDetails.get(entry.id);
    if (!d || d.state === 'loading') {
        return { meta: '', body: '<div class="inbox-decision-status" role="status">Loading the attestation…</div>' };
    }
    if (d.state === 'error') {
        return status(`Couldn’t load the attestation.
            <button type="button" class="ticket-gate-text-btn accent" data-action="retry-inbox-decision"
                data-entry-id="${escapeAttr(entry.id)}">Try again</button>`);
    }
    const r = d.ritual;
    if (!r) {
        if (d.sprintClosed) return status('The sprint has closed. Nothing is waiting on you here.');
        if (entry.kind === 'sprint_ritual') {
            return status('Already done. Nothing is waiting on you here.');
        }
        if (d.decided) {
            const by = d.decided.attestation?.approved_by_name && principalLabel(d.decided.attestation.approver, { name: d.decided.attestation.approved_by_name });
            return status(`Already decided${by ? ` by ${escapeHtml(by)}` : ''}. Nothing is waiting on you here.`);
        }
        // Not pending and not completed: the ritual no longer applies to
        // this ticket (its conditions or group changed), or was removed.
        return status('This ritual no longer applies to the ticket. Open it to see where it stands.');
    }
    const isReview = decisionMode(entry, r) === 'review';
    const rej = r.last_rejection && !r.last_rejection.superseded_at ? r.last_rejection : null;
    const asksDisclosure = r.prompt
        ? `<details class="inbox-decision-asks" data-entry-id="${escapeAttr(entry.id)}"${asksOpen.has(entry.id) ? ' open' : ''}><summary>What ${escapeHtml(r.name)} asks</summary>
               <div class="inbox-decision-asks-text markdown-body">${renderMarkdown(r.prompt)}</div></details>`
        : '';
    let state = '';
    if (entry.kind === 'sprint_ritual' && isReview && !r.attestation) {
        state = '<div class="inbox-decision-status">Waiting on an attestation.</div>';
    } else if (isReview && !isAwaitingApproval(r)) {
        state = rej
            ? `<div class="inbox-decision-status">Sent back by ${escapeHtml(principalLabel(rej.rejecter, { name: rej.rejected_by_name }))}: “${escapeHtml(rej.note || '')}”. Waiting on a new attestation.</div>`
            : '<div class="inbox-decision-status">Not attested any more. Waiting on a new attestation.</div>';
    } else if (!isReview && rej) {
        state = `<div class="inbox-decision-status">Sent back by ${escapeHtml(principalLabel(rej.rejecter, { name: rej.rejected_by_name }))}: “${escapeHtml(rej.note || '')}”.</div>`;
    }
    const att = r.attestation;
    if (isReview) {
        if (!att) {
            // Sent back, or the attestation was withdrawn: nothing to show
            // as the body, and nobody to name as having attested.
            return { meta: '', body: '', after: asksDisclosure + state };
        }
        // The attestation is the body; who attested is the meta line, the
        // way every other row says who it came from (CHT-2081).
        return {
            meta: metaLine(principalLabel(att.attester, { name: att.attested_by_name, fallback: 'Someone' }), 'attested'),
            body: `<div class="inbox-expanded-body inbox-expanded-markdown">
                ${att.note ? `<div class="markdown-body">${renderMarkdown(att.note)}</div>` : '<div class="text-muted">No note.</div>'}
                ${renderArtifact(att)}
            </div>`,
            after: earlierRejection(r) + asksDisclosure + state,
        };
    }
    // A gate: what the ritual asks is what the admin signs off on, so it
    // is the body, in full.
    return {
        meta: 'Waiting on a sign-off',
        body: r.prompt
            ? `<div class="inbox-expanded-body inbox-expanded-markdown"><div class="markdown-body">${renderMarkdown(r.prompt)}</div></div>`
            : '',
        after: renderAttestation(r) + earlierRejection(r) + state, // answered while it was a review
    };
}

/**
 * A settled decision row's panel (CHT-1942): the context it showed while
 * open, read-only (who attested, the note, what the ritual asks, or a
 * gate's prompt), so the panel does not collapse under the reader, then
 * who decided when the ticket says so.
 */
function renderSettledDecisionBody(entry) {
    const d = decisionDetails.get(entry.id);
    const r = d?.decided || d?.ritual || d?.prior || null;
    const by = d?.decided?.attestation?.approved_by_name && principalLabel(d.decided.attestation.approver, { name: d.decided.attestation.approved_by_name });
    const rej = d?.ritual?.last_rejection && !d.ritual.last_rejection.superseded_at ? d.ritual.last_rejection : null;
    // Who decided only when the ticket says so: an entry also settles with
    // no decision (its ritual removed, the ticket moved or deleted).
    const gone = deletedReferent(entry);
    let line;
    if (gone) line = `Resolved: the ${gone} was deleted.`;
    else if (by) line = `Already decided by ${escapeHtml(by)}. Nothing is waiting on you here.`;
    else if (rej) line = `Sent back by ${escapeHtml(principalLabel(rej.rejecter, { name: rej.rejected_by_name }))}. Nothing is waiting on you here.`;
    else line = 'Resolved. Nothing is waiting on you here.';
    const after = `<div class="inbox-decision-status" role="status">${line}</div>`;
    if (!r) {
        // Nothing fetched to show: the entry's own text stands in.
        return {
            meta: '',
            body: entry.body ? `<div class="inbox-expanded-body">${escapeHtml(entry.body)}</div>` : '',
            after,
        };
    }
    const asks = r.prompt
        ? `<details class="inbox-decision-asks" data-entry-id="${escapeAttr(entry.id)}"${asksOpen.has(entry.id) ? ' open' : ''}><summary>What ${escapeHtml(r.name)} asks</summary>
               <div class="inbox-decision-asks-text markdown-body">${renderMarkdown(r.prompt)}</div></details>`
        : '';
    const att = r.attestation;
    if (decisionMode(entry, r) === 'review' && att) {
        return {
            meta: metaLine(principalLabel(att.attester, { name: att.attested_by_name, fallback: 'Someone' }), 'attested'),
            body: `<div class="inbox-expanded-body inbox-expanded-markdown">
                ${att.note ? `<div class="markdown-body">${renderMarkdown(att.note)}</div>` : '<div class="text-muted">No note.</div>'}
                ${renderArtifact(att)}
            </div>`,
            after: asks + after,
        };
    }
    return {
        meta: '',
        body: r.prompt
            ? `<div class="inbox-expanded-body inbox-expanded-markdown"><div class="markdown-body">${renderMarkdown(r.prompt)}</div></div>`
            : '',
        after: renderAttestation(r) + after,
    };
}

// A person's answer to something the reader asked. What they wrote is
// Markdown, like the note of the attestation it answers (CHT-2359).
// So is what someone wrote to them (CHT-2393).
const ANSWER_KINDS = new Set(['review_approved', 'gate_rejected', 'mention']);

function renderEntryText(entry) {
    // An assignment's body is the ticket's title, which heads the row.
    if (!entry.body || (entry.kind === 'assignment' && entry.body === inboxRowHeadline(entry))) return '';
    return ANSWER_KINDS.has(entry.kind)
        ? `<div class="inbox-expanded-body inbox-expanded-markdown"><div class="markdown-body">${renderMarkdown(entry.body)}</div></div>`
        : `<div class="inbox-expanded-body">${escapeHtml(entry.body)}</div>`;
}

// It scrolls by itself when long, so the way to answer it stays near.
const renderAskText = (ask, from) => `<div class="inbox-expanded-body inbox-expanded-markdown inbox-ask" tabindex="0" role="region"
    aria-label="What ${escapeAttr(from || 'the sender')} asked"><div class="markdown-body comment-content">${renderCommentContent(ask.content)}</div></div>`;

/** "Ada attested": who did what (CHT-2081). When is the row's own time. */
function metaLine(who, verb) {
    return `${escapeHtml(who)} ${escapeHtml(verb)}`;
}

// The verb of a row's meta line, by kind: what the sender did.
const META_VERBS = {
    assignment: 'assigned you this',
    mention: 'mentioned you',
    review_requested: 'attested',
    gate_rejected: 'sent it back',
    review_approved: 'approved it',
    agent_status: 'changed your agent',
    part_changed: 'changed files of yours',
    part_review: 'needs your review',
};

// A notice that a rename or team join moved an @handle (CHT-1778) is an
// agent_status entry with handle_user_id set. Its sender may now go by the
// very name in question, so "<name> changed your agent" would read as if
// the agent did it: it says what changed instead, and the body says who.
const HANDLE_NOTICE_LABEL = '@handle';

/** The meta line of an @handle notice: whose handle moved. */
export function handleNoticeMeta(entry) {
    return entry.handle_user_id === entry.recipient_user_id
        ? 'Your @handle changed'
        : 'Your agent’s @handle changed';
}

/** The ritual a decision row can still be decided on, or null. */
function decidableRitual(entry) {
    if (isInboxEntrySettled(entry)) return null; // nothing left to decide (CHT-1942)
    const d = decisionDetails.get(entry.id);
    const r = d?.state === 'ready' ? d.ritual : null;
    if (!r || !canDecide(entry)) return null;
    if (entry.kind === 'sprint_ritual') {
        if (r.approval_mode === 'gate') return isOpenGate(r) ? r : null;
        return r.attestation && !r.attestation.approved_at ? r : null;
    }
    if (decisionMode(entry, r) === 'review') return isAwaitingApproval(r) ? r : null;
    const sentBack = r.last_rejection && !r.last_rejection.superseded_at;
    return !r.attestation?.approved_at && !sentBack ? r : null;
}

/**
 * The decision buttons for a row: Approve (or Sign off) and Send back…
 * from the shared approval actions, then Comment…. Comment is offered on
 * any decision row with an issue, decided or not; the rest only while the
 * server says the viewer may decide and the ritual is still waiting.
 */
function renderDecisionActions(entry) {
    // Settled: nothing left to decide or to comment on from here (CHT-1942).
    if (!isDecisionEntry(entry) || isInboxEntrySettled(entry)) return [];
    const r = decidableRitual(entry);
    if (entry.kind === 'sprint_ritual') {
        // No ticket to comment on, and a sprint ritual cannot be sent back.
        if (!r) return [];
        const mode = decisionMode(entry, r);
        return renderApprovalActions(mode, {
            approveAction: mode === 'review' ? 'approve-inbox-entry' : 'sign-off-inbox-entry',
            noteAction: 'approve-note-inbox-entry',
            secondaryClass: 'inbox-action-btn',
            size: 'sm',
            busy: decisionInFlight.has(entry.id),
            data: {
                entryId: entry.id, ritualId: r.id, projectId: entry.project_id, ritualName: r.name,
                // The first answer's link is kept, so none is asked for.
                ...(mode === 'gate' ? { ritualArtifact: r.attestation?.artifact_ref ? '' : r.artifact || '' } : {}),
            },
        });
    }
    const comment = canWrite(entry)
        ? `<button type="button" class="inbox-action-btn" data-action="comment-inbox-entry"
        data-entry-id="${escapeAttr(entry.id)}">Comment…</button>`
        : '';
    if (!r) return comment ? [comment] : [];
    const isReview = decisionMode(entry, r) === 'review';
    const actions = renderApprovalActions(isReview ? 'review' : 'gate', {
        approveAction: isReview ? 'approve-inbox-entry' : 'sign-off-inbox-entry',
        noteAction: 'approve-note-inbox-entry',
        sendBackAction: 'send-back-inbox-entry',
        size: 'sm',
        // In the Inbox's row of buttons, the others match them (CHT-2081).
        secondaryClass: 'inbox-action-btn',
        busy: decisionInFlight.has(entry.id),
        data: {
            entryId: entry.id, ritualId: r.id, issueId: entry.issue_id, ritualName: r.name,
            ...(isReview ? {} : { ritualArtifact: r.artifact || '' }),
        },
    });
    return [...actions, comment].filter(Boolean);
}

const decisionButtons = () => ['approve-inbox-entry', 'approve-note-inbox-entry', 'sign-off-inbox-entry', 'send-back-inbox-entry', 'comment-inbox-entry']
    .map(a => `#${surface.id} [data-action="${a}"]`).join(', ');

function setDecisionBusy(entryId, busy) {
    document.querySelectorAll(decisionButtons()).forEach(btn => {
        if (btn.dataset.entryId !== entryId) return;
        if (busy) {
            btn.setAttribute('aria-disabled', 'true');
            btn.setAttribute('aria-busy', 'true');
        } else {
            btn.removeAttribute('aria-disabled');
            btn.removeAttribute('aria-busy');
        }
    });
}

/**
 * Approve a review, or sign off on a gate, from its Inbox row (CHT-2031),
 * then archive the row: deciding it was the point of it. `comment`, when
 * given, is the decision's note: the approval's (CHT-2359) or the
 * sign-off's. It is not also posted as a comment.
 * The entry stays (and says why) if any call fails.
 */
export async function decideInboxEntry(entryId, { comment = null } = {}) {
    if (decisionInFlight.has(entryId)) return false;
    const entry = getInboxEntries().find(e => e.id === entryId);
    const r = entry ? decidableRitual(entry) : null;
    if (!r) {
        if (entry) showToast('This is no longer waiting on a decision from you.', 'error');
        return false;
    }
    const isReview = decisionMode(entry, r) === 'review';
    const isSprint = entry.kind === 'sprint_ritual';
    decisionInFlight.add(entryId);
    setDecisionBusy(entryId, true);
    const what = `${isReview ? 'approve' : 'sign off on'} ${r.name}`;
    let answered;
    try {
        if (isSprint) {
            if (isReview) answered = await api.approveAttestation(r.id, entry.project_id, comment || null);
            else answered = await api.completeGateRitual(r.id, entry.project_id, comment || null);
        } else if (isReview) answered = await api.approveTicketRitual(r.id, entry.issue_id, comment || null);
        else answered = await api.completeTicketGateRitual(r.id, entry.issue_id, comment || null);
    } catch (e) {
        decisionInFlight.delete(entryId);
        setDecisionBusy(entryId, false);
        showApiError(what, e);
        // The ritual may have moved (someone else decided): show what is true now.
        if (settleAfterOwnAction.has(entryId)) flushSettledAfterOwnActions();
        else loadDecisionDetails(entry, { force: true });
        return false;
    }
    decisionInFlight.delete(entryId);
    settleAfterOwnAction.delete(entryId); // archived just below
    decisionDetails.delete(entryId);
    const ref = entry.issue_identifier ? ` on ${entry.issue_identifier}` : '';
    const refreshed = isSprint ? refreshLimboAfterSprintDecision(entry.project_id) : null;
    showToast(`${isReview ? 'Approved' : 'Signed off on'} ${r.name}${ref}.`, 'success');
    // What the answer should have moved and did not (CHT-2425, CHT-2426).
    if (isSprint) Promise.resolve(refreshed).then(() => warnIfStillInLimbo(answered, entry.project_id));
    else showMentionWarnings(answered);
    archiveInboxEntry(entryId);
    return true;
}

/**
 * Sign off from the row. A gate that needs a note (the default) or an
 * artifact opens its own sign-off dialog, which asks for them; the row is
 * archived once that succeeds, and refreshed if it is refused (CHT-2203).
 * Any other gate is decided at once.
 */
function signOffInboxEntry(data) {
    if (decisionInFlight.has(data.entryId)) return;
    const entry = getInboxEntries().find(e => e.id === data.entryId);
    if (entry?.kind === 'sprint_ritual') {
        // The sprint's own sign-off dialog takes the note and any artifact.
        // The dialog reloads the current project's limbo banner itself,
        // the only one on screen.
        const entryId = data.entryId;
        const sr = decidableRitual(entry);
        completeGateRitual(data.ritualId, data.projectId, data.ritualName, data.ritualArtifact || '', () => {
            decisionDetails.delete(entryId);
            archiveInboxEntry(entryId);
        }, !!sr?.note_required, () => {
            if (settleAfterOwnAction.has(entryId)) flushSettledAfterOwnActions();
            else loadDecisionDetails(entry, { force: true });
        });
        trackDialog(entryId);
        return;
    }
    // A ticket gate that needs a note (the default) or an artifact is signed
    // off in the ticket's dialog, which asks for them (CHT-2203). Without one,
    // the decision goes straight through.
    const r = entry ? decidableRitual(entry) : null;
    const noteRequired = !!r?.note_required;
    if (data.ritualArtifact || noteRequired) {
        const entryId = data.entryId;
        showCompleteTicketRitualModal(data.ritualId, data.issueId, data.ritualName, data.ritualArtifact || '', () => {
            decisionDetails.delete(entryId);
            archiveInboxEntry(entryId);
        }, noteRequired, () => {
            // Refused (someone else decided, say): show the gate as it is now.
            if (settleAfterOwnAction.has(entryId)) flushSettledAfterOwnActions();
            else if (entry) loadDecisionDetails(entry, { force: true });
        });
        trackDialog(entryId);
        return;
    }
    decideInboxEntry(data.entryId);
}

/** "Approve with a note…" from the row (CHT-2359). A refused approval leaves
 * the dialog, and what was typed, where they are. */
function approveInboxEntryWithNote(data) {
    const { entryId } = data;
    if (decisionInFlight.has(entryId)) return;
    showApproveWithNoteModal(data.ritualName, async (note) => {
        if (await decideInboxEntry(entryId, { comment: note })) closeModal();
    });
    trackDialog(entryId);
}

function sendBackInboxEntry(data) {
    const entryId = data.entryId;
    if (decisionInFlight.has(entryId)) return;
    showRejectTicketRitualModal(data.ritualId, data.issueId, data.ritualName, () => {
        decisionDetails.delete(entryId);
        settleAfterOwnAction.delete(entryId);
        archiveInboxEntry(entryId);
    });
    trackDialog(entryId);
}

/**
 * Comment on the entry's ticket from the Inbox (CHT-2031). Where the
 * viewer can also decide, a second button approves (or signs off) with the
 * text as the note, which reaches whoever asked.
 */
export function showInboxCommentModal(entryId) {
    const entry = getInboxEntries().find(e => e.id === entryId);
    if (!entry || !entry.issue_id || decisionInFlight.has(entryId)) return;
    const r = decidableRitual(entry);
    // A gate that needs an artifact is signed off in its own dialog.
    const canDecideHere = !!r && !(decisionMode(entry, r) === 'gate' && r.artifact);
    const decideLabel = decisionMode(entry, r) === 'review' ? 'Approve with this note' : 'Comment and sign off';
    const ref = entry.issue_identifier || 'the ticket';
    // Same shape as the "Reassign back" dialog (CHT-2029): required comment,
    // inline error, Cancel, ⌘/Ctrl+Enter submits the primary button.
    document.getElementById('modal-title').textContent = `Comment on ${ref}`;
    document.getElementById('modal-content').innerHTML = `
        <form id="inbox-comment-form" class="inbox-comment-form" novalidate>
            <div class="form-group">
                <label for="inbox-comment-text">Comment</label>
                <textarea id="inbox-comment-text" rows="5" required aria-describedby="inbox-comment-help"
                    placeholder="${escapeAttr(r ? 'Questions, or what has to change.' : 'Your comment')}"></textarea>
                <p class="form-help" id="inbox-comment-help">${canDecideHere
                    ? `Comment posts it on ${escapeHtml(ref)}; ${decisionMode(entry, r) === 'gate' ? 'Comment and sign off saves it as the sign-off note' : 'Approve with this note sends it to whoever asked, with the approval, and an @mention in it notifies nobody else'}.`
                    : `Posted on ${escapeHtml(ref)}.`}${r ? ' To stop it until something changes, use Send back instead.' : ''}</p>
                <p class="form-error hidden" id="inbox-comment-error" role="alert">Add a comment first.</p>
            </div>
            <div class="inbox-comment-actions">
                <button type="button" class="btn btn-secondary" data-action="close-inbox-comment">Cancel</button>
                ${canDecideHere
                    ? `<button type="submit" class="btn btn-secondary" value="comment">Comment</button>
                       <button type="submit" class="btn btn-primary" value="decide">${escapeHtml(decideLabel)}</button>`
                    : '<button type="submit" class="btn btn-primary" value="comment">Comment</button>'}
            </div>
        </form>
    `;
    const form = document.getElementById('inbox-comment-form');
    const textarea = document.getElementById('inbox-comment-text');
    const error = document.getElementById('inbox-comment-error');
    textarea.addEventListener('input', () => {
        if (textarea.value.trim()) error.classList.add('hidden');
    });
    textarea.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            const primary = form.querySelector('button.btn-primary[type="submit"]');
            if (form.requestSubmit) form.requestSubmit(primary || undefined);
            else primary?.click();
        }
    });
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!textarea.value.trim()) {
            error.classList.remove('hidden');
            textarea.focus();
            return;
        }
        const buttons = [...form.querySelectorAll('button[type="submit"]')];
        buttons.forEach(b => { b.disabled = true; });
        const decide = e.submitter?.value === 'decide';
        const ok = await submitInboxComment(entryId, textarea.value, { decide });
        if (ok) {
            closeModal();
            return;
        }
        buttons.forEach(b => { if (document.contains(b)) b.disabled = false; });
        // The decision may have moved under us (someone else decided):
        // offer only what is still possible. While the ritual reloads
        // nobody knows yet, and a retry must stay possible (CHT-2359).
        const current = getInboxEntries().find(x => x.id === entryId);
        const reloading = decisionDetails.get(entryId)?.state !== 'ready' && current && !isInboxEntrySettled(current);
        if (!reloading && (!current || !decidableRitual(current))) form.querySelector('button[value="decide"]')?.remove();
        flushSettledAfterOwnActions();
    });
    showModal();
    trackDialog(entryId);
    textarea.focus();
}

/**
 * Post an Inbox comment on the entry's ticket; with `decide`, approve the
 * review (or sign off on the gate) with it as the note instead.
 * Resolves true once everything asked for is done.
 */
export async function submitInboxComment(entryId, text, { decide = false } = {}) {
    const content = (text || '').trim();
    const entry = getInboxEntries().find(e => e.id === entryId);
    if (!content || !entry || !entry.issue_id) return false;
    if (decide) return decideInboxEntry(entryId, { comment: content });
    let created;
    try {
        created = await api.createComment(entry.issue_id, content);
    } catch (e) {
        showApiError(`comment on ${entry.issue_identifier || 'the ticket'}`, e);
        return false;
    }
    showMentionWarnings(created);
    showToast(`Comment posted on ${entry.issue_identifier || 'the ticket'}.`, 'success');
    return true;
}

/** Whether this entry can be answered from its row: the server says so. */
function canReply(entry) {
    return !isInboxEntrySettled(entry) && (entry.actions || []).some(a => a.kind === 'reply');
}

/** The reader is in a reply box on screen. */
function isTypingReply() {
    const el = document.activeElement;
    return !!el?.classList?.contains('inbox-reply-text') && !el.closest('.view.hidden');
}

// Kept in the comment-draft store under the entry's own id: what is typed
// survives a redraw, closing the row, and a phone dropping the tab.
const replyDraft = (entryId) => getCommentDraft(`inbox_${entryId}`) || '';
const setReplyDraft = (entryId, text) => setCommentDraft(`inbox_${entryId}`, text || null);

/**
 * The box that answers a mention where it is read (CHT-2393). The answer
 * is an ordinary comment on the ticket or document.
 */
function renderReplyBox(entry) {
    const where = entry.issue_identifier || entry.document_title || 'the ticket';
    const id = `inbox-reply-${entry.id}`;
    const busy = replyInFlight.has(entry.id);
    const gone = !busy && archivedLocally.has(entry.id);
    return `
        <div class="inbox-reply">
            <label class="sr-only" for="${escapeAttr(id)}">Reply on ${escapeHtml(where)}</label>
            <textarea class="inbox-reply-text" id="${escapeAttr(id)}" rows="2" data-entry-id="${escapeAttr(entry.id)}"
                placeholder="${escapeAttr(entry.source_user_name ? `Reply to ${principalLabel(entry.source_user, { name: entry.source_user_name })}` : 'Reply')}"${busy ? ' readonly' : ''}>${escapeHtml(replyDraft(entry.id))}</textarea>
            <p class="inbox-reply-gone" role="status">${gone ? `${REPLY_GONE} Open it to add more.` : ''}</p>
        </div>`;
}

const REPLY_GONE = 'Already answered or archived on another device or tab.';

/**
 * An `archived` event for an entry whose reply is being typed (CHT-2393):
 * the row stays under the reader's hands, but says so and stops sending.
 * While our own reply is on its way the event is most likely its echo.
 */
function noteArchivedElsewhere(entryId) {
    if (replyInFlight.has(entryId)) return;
    const kept = keepAsComment(entryId);
    setReplyDraft(entryId, null);
    replyKeys.delete(entryId);
    const row = inboxRowById(entryId);
    const note = row?.querySelector('.inbox-reply-gone');
    if (!note) return;
    note.textContent = kept
        ? `${REPLY_GONE} What you typed is in the comment box there: open it to post it.`
        : `${REPLY_GONE} Open it to add more.`;
    row.querySelector('.inbox-reply-text').readOnly = true;
    row.querySelector('[data-action="reply-inbox-entry"]')?.setAttribute('aria-disabled', 'true');
}

/**
 * The row leaves with the next refresh, so what was typed in it moves to
 * the comment box of its ticket or document, after anything there.
 */
function keepAsComment(entryId) {
    const text = replyDraft(entryId).trim();
    const entry = getInboxEntries().find(e => e.id === entryId);
    const where = entry?.issue_id || entry?.document_id;
    if (!text || !where) return false;
    addToCommentDraft(where, text);
    return true;
}

/**
 * Put text in the comment box of a ticket or document, after anything there
 * (once: it may have been put there by an earlier try), or in place of
 * `replaces` if that is all there is.
 * @returns {boolean} false if this browser would not store it
 */
function addToCommentDraft(where, text, replaces = '') {
    let there = getCommentDraft(where) || '';
    if (there === replaces) there = '';
    const all = there === text || there.endsWith(`\n\n${text}`) ? there : [there, text].filter(Boolean).join('\n\n');
    setCommentDraft(where, all);
    return getCommentDraft(where) === all;
}

/** Where an answer that was not sent is now, for the toast that says so. */
const whereItIs = (kept) => (kept
    ? ' What you wrote is in its comment box.'
    : ' This browser would not store what you wrote: copy it from here before you close this.');

/** Run the refresh that waited while a reply was typed, once nobody types. */
function runHeldRefresh() {
    if (!refreshHeldByReply || isTypingReply()) return;
    refreshHeldByReply = false;
    if (getCurrentView() === 'inbox') loadInbox({ background: true });
    else surface.reload?.();
}

function setReplyBusy(entryId, busy) {
    const row = inboxRowById(entryId);
    const box = row?.querySelector('.inbox-reply-text');
    if (box) box.readOnly = busy;
    const btn = row?.querySelector('[data-action="reply-inbox-entry"]');
    if (!btn) return;
    if (busy) {
        btn.setAttribute('aria-disabled', 'true');
        btn.setAttribute('aria-busy', 'true');
    } else {
        btn.removeAttribute('aria-disabled');
        btn.removeAttribute('aria-busy');
    }
}

/**
 * Send what is in the entry's reply box (CHT-2393). The server posts it
 * where the mention was made, names whoever asked, and archives the entry,
 * so the row leaves once it answers. On a failure the row and the text stay.
 */
export async function replyToInboxEntry(entryId) {
    if (replyInFlight.has(entryId) || archivedLocally.has(entryId)) return false;
    const entry = getInboxEntries().find(e => e.id === entryId);
    if (!entry || !canReply(entry)) return false;
    const box = inboxRowById(entryId)?.querySelector('.inbox-reply-text');
    const text = (box ? box.value : replyDraft(entryId)).trim();
    if (!text) {
        box?.focus();
        return false;
    }
    const where = entry.issue_identifier || entry.document_title || 'the ticket';
    let sent = replyKeys.get(entryId);
    if (sent?.text !== text) {
        sent = { text, key: uuid4() };
        replyKeys.set(entryId, sent);
    }
    replyInFlight.add(entryId);
    setReplyBusy(entryId, true);
    let result;
    try {
        result = await api.replyInbox(entryId, text, { idempotencyKey: sent.key });
    } catch (e) {
        replyInFlight.delete(entryId);
        setReplyBusy(entryId, false);
        flushSettledAfterOwnActions();
        if (!e?.status && archivedLocally.has(entryId)) {
            // No answer, but the entry was archived meanwhile, as posting
            // the reply does: do not say that it failed.
            setReplyDraft(entryId, null);
            replyKeys.delete(entryId);
            showToast(`The connection dropped, but your reply on ${where} was most likely posted. Check there.`, 'info');
            archiveInboxEntry(entryId, { onServer: true });
            runHeldRefresh();
            return false;
        }
        if (e?.detail?.error_code === 'inbox_entry_archived') {
            // The event that says so may never have come.
            archivedLocally.set(entryId, null);
            confirmArchived(entryId);
            refreshHeldByReply = true;
        }
        if (archivedLocally.has(entryId)) noteArchivedElsewhere(entryId);
        showApiError(`reply on ${where}`, e);
        return false;
    }
    replyInFlight.delete(entryId);
    replyKeys.delete(entryId);
    settleAfterOwnAction.delete(entryId);
    setReplyDraft(entryId, null);
    showToast(`Replied on ${where}.`, 'success');
    showMentionWarnings(result);
    archiveInboxEntry(entryId, { onServer: true });
    // Removing the box is no focusout in every browser.
    runHeldRefresh();
    return true;
}

// Kinds whose stored title only says that something happened ("Wren
// mentioned you in ENG-4"), which the badge and the sender already say. Their
// row is headed by what it is about instead (CHT-2394).
const ABOUT_KINDS = new Set(['mention', 'assignment', 'review_requested', 'gate_pending']);

/** What a row is about, in a line: the ticket's or document's name. */
export function inboxRowHeadline(entry) {
    if (ABOUT_KINDS.has(entry.kind)) {
        const about = entry.issue_id ? entry.issue_title : entry.document_title;
        if (about) return about;
    }
    return entry.title;
}

/** The muted line beside or under the headline: who, and what they said. */
export function inboxRowExcerpt(entry) {
    const text = rowExcerpt(entry);
    // It is part of the row button's name, so CSS alone must not cut it.
    return text.length > EXCERPT_CHARS ? `${text.slice(0, EXCERPT_CHARS).trimEnd()}…` : text;
}

const EXCERPT_CHARS = 240;

function rowExcerpt(entry) {
    const headline = inboxRowHeadline(entry);
    // A list of files is not markdown: __init__.py keeps its underscores.
    if (entry.kind === 'part_changed' || entry.kind === 'part_review') return entry.body || '';
    let text = entry.body ? stripMarkdown(entry.body) : '';
    // Headed by its stored title, which already names whoever did it.
    if (headline === entry.title || !ABOUT_KINDS.has(entry.kind)) return text;
    const who = entry.source_user_name && principalLabel(entry.source_user, { name: entry.source_user_name });
    if (entry.kind === 'assignment') {
        // Its body is the ticket's title when it was assigned.
        return who ? `${who} assigned you this` : 'Assigned to you';
    }
    // It reached the reader, so the one handle in it is theirs and says
    // nothing more. With several, who is asked for what is the point.
    if (entry.kind === 'mention' && (text.match(/(?:^|[^\w.])@\w/g) || []).length === 1) {
        text = text.replace(/^@[\w.-]+[,:]?\s+(?=\S)/, '');
    }
    const said = who && text ? `${who}: ${text}` : (text || who || '');
    if (entry.kind === 'mention') return said;
    // A gate's body is what the ritual asks: nobody said it.
    const what = entry.kind === 'gate_pending' ? text : said;
    return [entry.ritual_name, what].filter(Boolean).join(' · ');
}

const CHECK_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';
const ARCHIVE_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="12" height="3" rx="1"/><path d="M3 6v6.5a1 1 0 001 1h8a1 1 0 001-1V6M6.5 9h3"/></svg>';

// Raw text (the caller escapes it): one grapheme, or a dot (CHT-2005).
// Who it is from, as an initial; square for an agent (CHT-1429).
function inboxAvatar(entry) {
    const face = principalInitial(entry.source_user, { name: entry.source_user_name, fallback: '•' });
    return `<span class="inbox-row-avatar${face.cls}" aria-hidden="true"${face.title}>${face.initial}</span>`;
}

function renderInboxRow(entry) {
    const settled = isInboxEntrySettled(entry);
    // A settled entry is read: resolving one marks it so (CHT-1942).
    const isUnread = !entry.read_at && !settled;
    const isExpanded = entry.id === expandedEntryId;
    const kindLabel = entry.handle_user_id ? HANDLE_NOTICE_LABEL : (KIND_LABELS[entry.kind] || entry.kind);
    const badgeClass = `badge badge-inbox-${entry.kind}`;
    const project = entry.kind === 'sprint_ritual' && entry.project_id
        ? getProjects().find(p => p.id === entry.project_id) : null;
    const sourceRef = entry.issue_identifier || entry.document_title || project?.name || '';
    const headline = inboxRowHeadline(entry);
    const excerpt = isExpanded ? '' : inboxRowExcerpt(entry);
    const dataAttrs = [
        `data-entry-id="${escapeAttr(entry.id)}"`,
        entry.issue_id ? `data-issue-id="${escapeAttr(entry.issue_id)}"` : '',
        entry.document_id ? `data-document-id="${escapeAttr(entry.document_id)}"` : '',
    ].filter(Boolean).join(' ');

    const panelId = `inbox-panel-${entry.id}`;

    // The toggle is a real <button> holding the header, title and (while
    // collapsed) the one-line preview. The expanded panel is its sibling
    // region, so the action-bar buttons are not nested inside another
    // interactive element (PR #260 review finding 2: axe nested-interactive).
    // An expanded row's Archive is its action bar's button, so the hover
    // icon is left out there (CHT-2082).
    return `
        <div class="inbox-row${isUnread ? ' inbox-row-unread' : ''}${isExpanded ? ' inbox-row-expanded' : ''}${settled ? ' inbox-row-resolved' : ''}"
             ${dataAttrs}>
            <div class="inbox-row-main">
                <button type="button" class="inbox-row-toggle" data-action="toggle-inbox-expand"
                        data-entry-id="${escapeAttr(entry.id)}"
                        aria-expanded="${isExpanded ? 'true' : 'false'}"${isExpanded ? ` aria-controls="${escapeAttr(panelId)}"` : ''}>
                    ${isUnread ? '<span class="inbox-row-unread-dot" title="Unread"></span>' : '<span class="inbox-row-dot-spacer" aria-hidden="true"></span>'}
                    ${inboxAvatar(entry)}
                    <span class="inbox-row-header">
                        <span class="${escapeAttr(badgeClass)}">${escapeHtml(kindLabel)}</span>
                        ${sourceRef && sourceRef !== headline ? `<span class="inbox-row-source">${escapeHtml(sourceRef)}</span>` : ''}
                        ${entry.archived_at ? '<span class="inbox-row-archived text-muted">archived</span>' : ''}
                    </span>
                    <span class="inbox-row-text">
                        <span class="inbox-row-title">${escapeHtml(headline)}</span>
                        ${settled ? `<span class="inbox-row-resolved-tag">${CHECK_ICON}Resolved<span class="sr-only">: nothing is waiting on you</span></span>` : ''}
                        ${excerpt ? `<span class="inbox-row-body">${escapeHtml(excerpt)}</span>` : ''}
                        ${settled ? '' : renderClaimedWork(entry)}
                    </span>
                </button>
                ${isExpanded ? renderExpandedPanel(entry, sourceRef, panelId) : ''}
            </div>
            <div class="inbox-row-meta">
                <span class="inbox-row-hover-actions">
                    ${isUnread ? `<button type="button" class="inbox-row-action" data-action="mark-inbox-read"
                        data-entry-id="${escapeAttr(entry.id)}" title="Mark read" aria-label="Mark read">${CHECK_ICON}</button>` : ''}
                    ${entry.archived_at || isExpanded ? '' : `<button type="button" class="inbox-row-archive inbox-row-action" data-action="archive-inbox-entry"
                        data-entry-id="${escapeAttr(entry.id)}" title="Archive (e)" aria-label="Archive">${ARCHIVE_ICON}</button>`}
                </span>
                <span class="inbox-row-time">${escapeHtml(formatRelativeTime(entry.created_at))}</span>
            </div>
        </div>
    `;
}

/** How far work claimed ahead of this decision has got (CHT-1379). */
function renderClaimedWork(entry) {
    const work = entry.claimed_work;
    if (!work) return '';
    const facts = [
        `${principalLabel(work.claimer, { name: work.claimed_by_name, fallback: 'Someone' })} started ${formatRelativeTime(work.since)}`,
        work.status === 'in_review' ? 'now in review' : work.status === 'in_progress' ? '' : 'nobody on it now',
        work.comments ? `${work.comments} comment${work.comments === 1 ? '' : 's'} since` : 'no comments since',
    ].filter(Boolean).join(' · ');
    return `<span class="inbox-row-claimed-work">${escapeHtml(facts)}${work.last_comment
        ? `<span class="inbox-row-claimed-last">Latest: ${escapeHtml(work.last_comment)}</span>` : ''}</span>`;
}

/**
 * The inline expanded panel for a row (CHT-1320): the full triggering body,
 * who it came from, and the action bar. It sits beside the row's toggle, not
 * inside it, so clicks in it never reach the toggle-expand action.
 */
function renderExpandedPanel(entry, sourceRef, panelId) {
    // Not on a review: its source is the attester, and Send back… is how
    // a review goes back to them (CHT-2031).
    // Nor once it is settled (the ticket deleted, say): there is nothing
    // left to hand back (CHT-1942).
    const settled = isInboxEntrySettled(entry);
    const canReassign = canHandBack(entry);
    const { ask, failed: askFailed } = (canReassign && asks.get(entry.id)) || {};
    // Settled: Open only once the ticket or document is known to be
    // there; a deleted one would only 404 (CHT-1942).
    const gone = deletedReferent(entry);
    const canOpen = (entry.issue_id || entry.document_id)
        && (!settled || referentState.get(entry.id) === 'exists');
    const from = entry.source_user_name && principalLabel(entry.source_user, { name: entry.source_user_name });

    const openLabel = sourceRef ? `Open ${escapeHtml(sourceRef)}` : 'Open';
    const isDecision = isDecisionEntry(entry);
    const replies = canReply(entry);
    const actions = [
        ...(isDecision ? renderDecisionActions(entry) : []),
        replies
            ? `<button type="button" class="btn btn-primary btn-sm" data-action="reply-inbox-entry"
                    data-entry-id="${escapeAttr(entry.id)}"${replyInFlight.has(entry.id) ? ' aria-disabled="true" aria-busy="true"' : ''}>Reply</button>`
            : '',
        canReassign
            ? `<button type="button" class="${ask ? 'btn btn-primary btn-sm' : 'inbox-action-btn'}" data-action="reassign-inbox-entry"
                    data-entry-id="${escapeAttr(entry.id)}"${reassignInFlight.has(entry.id) ? ' aria-disabled="true" aria-busy="true"' : ''}>${ask ? 'Answer and reassign' : 'Reassign back'}${from ? ` to ${escapeHtml(from)}` : ''}</button>`
            : '',
        canOpen
            ? `<button type="button" class="inbox-action-btn" data-action="open-inbox-full"
                    data-entry-id="${escapeAttr(entry.id)}"
                    ${entry.issue_id ? `data-issue-id="${escapeAttr(entry.issue_id)}"` : ''}
                    ${entry.document_id ? `data-document-id="${escapeAttr(entry.document_id)}"` : ''}>${openLabel}</button>`
            : '',
        entry.archived_at ? '' : `<button type="button" class="inbox-action-btn" data-action="archive-inbox-entry"
                data-entry-id="${escapeAttr(entry.id)}" title="Archive (e)" aria-keyshortcuts="e">Archive</button>`,
    ].filter(Boolean).join('');

    // One layout for every kind (CHT-2081): a meta line saying who did
    // what and when, one body container, anything about the ritual under
    // it, then the action bar.
    const decision = isDecision ? renderDecisionBody(entry) : null;
    // A decision row's meta comes from the ritual's live state only, never
    // the entry's snapshot (PR #548 review). Other kinds name their sender
    // with a verb, and say nothing when it has none or is the viewer.
    const verb = META_VERBS[entry.kind];
    const fromSomeoneElse = from && entry.source_user_id !== entry.recipient_user_id;
    const meta = decision ? decision.meta
        : entry.handle_user_id ? escapeHtml(handleNoticeMeta(entry))
            : (fromSomeoneElse && verb ? metaLine(from, ask ? `asks you${wasEdited(ask) ? ' (edited)' : ''}` : verb) : '');
    const body = decision
        ? decision.body
        : (ask ? renderAskText(ask, from) : renderEntryText(entry))
            + (askFailed ? `<div class="inbox-decision-status" role="status">Couldn't load what ${escapeHtml(from || 'the sender')} asked, if anything.
                <button type="button" class="ticket-gate-text-btn accent" data-action="retry-inbox-ask"
                    data-entry-id="${escapeAttr(entry.id)}">Try again</button></div>` : '')
            + (settled
                ? `<div class="inbox-decision-status" role="status">${gone ? `Resolved: the ${gone} was deleted.` : 'Resolved. Nothing is waiting on you here.'}</div>`
                : '');
    return `
        <div class="inbox-row-expanded-panel" id="${escapeAttr(panelId)}" role="region"
             aria-label="${escapeAttr(entry.title)}">
            ${meta ? `<div class="inbox-expanded-source">${meta}</div>` : ''}
            ${body || ''}
            ${decision?.after || ''}
            ${replies ? renderReplyBox(entry) : ''}
            <div class="inbox-action-bar">${actions}</div>
        </div>
    `;
}

// What an empty Inbox says under each type filter (CHT-2031).
const EMPTY_COPY = {
    all: {
        noun: 'items', heading: 'Inbox zero',
        description: 'Approvals, mentions, assignments, and more will show up here.',
    },
    approvals: {
        noun: 'approvals', heading: 'Nothing to approve',
        description: 'Reviews, gates and sprint rituals waiting on you show up here. Rituals are the checks a project runs when tickets are claimed or closed and when a sprint closes.',
    },
    mentions: {
        noun: 'mentions', heading: 'No mentions',
        description: 'Comments that @mention you will show up here.',
    },
    assigned: {
        noun: 'assignments', heading: 'Nothing newly assigned',
        description: 'Tickets someone assigns to you will show up here.',
    },
};

/**
 * Render the inbox list from current state.
 */
export function renderInbox() {
    const container = document.getElementById(surface.id);
    if (!container) return;

    const entries = getInboxEntries();
    if (surface.id !== INBOX_SURFACE) {
        // Another page's rows: flat, in its order, its own empty text.
        container.innerHTML = entries.length ? entries.map(renderInboxRow).join('') : (surface.empty || '');
        return;
    }

    if (entries.length === 0) {
        const empty = EMPTY_COPY[kindFilter] || EMPTY_COPY.all;
        container.innerHTML = renderEmptyState({
            icon: EMPTY_ICONS.inbox,
            heading: showUnreadOnly ? `No unread ${empty.noun}` : empty.heading,
            description: showUnreadOnly ? 'Nothing unread right now.' : empty.description,
        });
        return;
    }

    container.innerHTML = renderInboxGroups(entries);
}

/**
 * Which day bucket an entry falls in (CHT-1962): Today, Yesterday, Last 7
 * days or Older, by the reader's local calendar day.
 */
export function inboxDayGroup(iso, now = new Date()) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Older';
    const dayStart = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const days = Math.round((dayStart(now) - dayStart(d)) / 86400000);
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return 'Last 7 days';
    return 'Older';
}

/**
 * The rows under day headers (CHT-1962). Entries keep the server's order
 * (newest first), so each bucket is one contiguous run and the cursor's
 * row index still equals the entry index: headers are not `.inbox-row`s.
 * Labels are computed at render, so a tab left open past midnight shows
 * yesterday as Today until the next load or refresh.
 */
function renderInboxGroups(entries) {
    // Under Approvals, the sprint rituals are pinned above the day groups
    // (CHT-2032); orderForFilter put them first.
    let pinned = '';
    if (kindFilter === 'approvals') {
        const sprint = [];
        while (entries.length && entries[0].kind === 'sprint_ritual') {
            sprint.push(entries[0]);
            entries = entries.slice(1);
        }
        if (sprint.length) {
            pinned = `
        <section class="inbox-group inbox-sprint-close" aria-labelledby="inbox-group-sprint">
            <h3 class="inbox-group-header" id="inbox-group-sprint">Sprint close <span class="section-count">${sprint.length}</span></h3>
            <p class="inbox-group-note text-muted">The sprint closes when these are done.</p>
            ${sprint.map(entry => renderInboxRow(entry)).join('')}
        </section>`;
        }
    }
    // The server sends these first: every hour makes saying no dearer.
    const underWay = [];
    while (entries.length && entries[0].claimed_work) {
        underWay.push(entries[0]);
        entries = entries.slice(1);
    }
    if (underWay.length) {
        pinned += `
        <section class="inbox-group inbox-under-way" aria-labelledby="inbox-group-under-way">
            <h3 class="inbox-group-header" id="inbox-group-under-way">Work already started <span class="section-count">${underWay.length}</span></h3>
            <p class="inbox-group-note text-muted">Started before anyone approved it. Rejecting undoes the claim.</p>
            ${underWay.map(entry => renderInboxRow(entry)).join('')}
        </section>`;
    }
    const groups = [];
    for (const entry of entries) {
        const label = inboxDayGroup(entry.created_at);
        const last = groups[groups.length - 1];
        if (last && last.label === label) last.entries.push(entry);
        else groups.push({ label, entries: [entry] });
    }
    return pinned + groups.map((g, i) => `
        <section class="inbox-group" aria-labelledby="inbox-group-${i}">
            <h3 class="inbox-group-header" id="inbox-group-${i}">${escapeHtml(g.label)}</h3>
            ${g.entries.map(entry => renderInboxRow(entry)).join('')}
        </section>
    `).join('');
}

/**
 * Mark a single entry read -- both server-side and in local state/DOM,
 * so the badge/list stay correct without a full reload.
 */
async function markEntryRead(entryId) {
    const entry = getInboxEntries().find(e => e.id === entryId);
    if (!entry || entry.read_at) return; // already read (or unknown) -- no-op

    // Overlay first (CHT-1514 review): a fetch landing while the request is
    // in flight must not show the row unread again. The list itself is
    // updated only once the server agrees, and from whatever it holds THEN:
    // a background refresh may have replaced it during the await.
    const stamp = new Date().toISOString();
    readLocally.set(entryId, { readAt: stamp, confirmedAfter: null });
    try {
        await api.markInboxRead(entryId);
    } catch (e) {
        if (readLocally.get(entryId)?.readAt === stamp) readLocally.delete(entryId);
        // A refresh during the await may have laid the overlay on the row.
        const current = getInboxEntries().find(x => x.id === entryId);
        if (current && current.read_at === stamp) {
            current.read_at = null;
            setInboxEntries([...getInboxEntries()]);
            rerenderInboxRows([entryId]);
        }
        console.error('Failed to mark inbox entry read:', e);
        return;
    }
    confirmRead(entryId);
    const current = getInboxEntries().find(x => x.id === entryId);
    if (current && !current.read_at) {
        current.read_at = stamp;
        setInboxEntries([...getInboxEntries()]);
        setInboxUnreadCount(Math.max(0, getInboxUnreadCount() - 1));
        renderInboxBadge();
        rerenderInboxRows([entryId]);
    } else {
        // A refresh already showed it read; its badge count may predate
        // the read, so re-sync.
        refreshInboxUnreadCount();
    }
}

/**
 * Mark every unread entry as read (explicit "mark all read" action).
 */
export async function markAllInboxRead() {
    const team = getCurrentTeam();
    if (!team || kindFilter !== 'all') return;
    try {
        await api.markAllInboxRead(team.id);
        const now = new Date().toISOString();
        for (const e of getInboxEntries()) {
            if (!e.read_at) readLocally.set(e.id, { readAt: now, confirmedAfter: loadInboxRequestId });
        }
        setInboxEntries(getInboxEntries().map(e => ({ ...e, read_at: e.read_at || now })));
        setInboxUnreadCount(0);
        renderInboxBadge();
        renderInbox();
        // The overlay above covers only rows already listed. A fetch that
        // started before the mark-all can still bring in an entry that
        // arrived meanwhile, unread; this reload supersedes it. The
        // read-all broadcast did that alone, but it is best-effort and a
        // failed one is dropped (CHT-1527).
        // Only while the Inbox is showing, as the live handler does: a page
        // that left it reloads on return (PR #597 review).
        if (getCurrentView() === 'inbox') loadInbox({ background: true });
    } catch (e) {
        showApiError('mark all inbox entries read', e);
    }
}

/**
 * Open an inbox row: mark it read, then deep-link to its source.
 */
function openInboxEntry(data) {
    openedEntryId = data.entryId || null;
    openedEntryIndex = Math.max(0, getInboxEntries().findIndex(e => e.id === openedEntryId));
    if (data.entryId) markEntryRead(data.entryId);
    if (data.issueId) {
        viewIssue(data.issueId);
    } else if (data.documentId) {
        viewDocument(data.documentId);
    }
}

/**
 * Archive an entry given its rendered DOM row (keyboard `e` path).
 */
export function archiveInboxEntryElement(rowEl) {
    const id = rowEl?.dataset?.entryId;
    if (!id) return;
    // An archived decision offers no Archive (CHT-2032); `e` does nothing
    // either, rather than hide it until the next fetch brings it back.
    if (getInboxEntries().find(e => e.id === id)?.archived_at) return;
    archiveInboxEntry(id);
}

/**
 * Toggle-expand an entry given its rendered DOM row (keyboard Enter path,
 * CHT-1320 -- Enter now expands in place rather than navigating away).
 */
export function toggleInboxEntryElementExpand(rowEl) {
    if (rowEl?.dataset?.entryId) toggleInboxEntryExpand(rowEl.dataset.entryId);
}

// Controls whose own activation (click, Enter, Space) must never also toggle
// the row they sit in (CHT-1320).
const ROW_CONTROL_SELECTOR = 'a[href], button, input, textarea, select, label, summary, [contenteditable]:not([contenteditable="false"])';

/**
 * True when an event that reached a row's toggle belongs to a control or the
 * reading panel inside the row rather than to the toggle itself (CHT-1320).
 */
export function isInsideRowContent(target, toggleEl) {
    if (!target || target === toggleEl || !target.closest) return false;
    const control = target.closest(ROW_CONTROL_SELECTOR);
    if (control && control !== toggleEl && toggleEl?.contains(control)) return true;
    return !!target.closest('.inbox-row-expanded-panel');
}

/**
 * True when the user has a non-empty text selection inside this row, so the
 * click that ended it is a selection, not a toggle. Scoped to the row: a
 * leftover selection elsewhere on the page must not swallow the click (PR
 * #260 review finding 10).
 */
function hasTextSelectionIn(rowEl) {
    const sel = typeof window !== 'undefined' ? window.getSelection?.() : null;
    if (!sel || sel.isCollapsed || sel.toString() === '' || !rowEl) return false;
    return rowEl.contains(sel.anchorNode) || rowEl.contains(sel.focusNode);
}

if (typeof document !== 'undefined') {
    const replyBox = (e) => (e.target?.classList?.contains('inbox-reply-text') ? e.target : null);
    document.addEventListener('input', (e) => {
        const box = replyBox(e);
        if (box && !archivedLocally.has(box.dataset.entryId)) setReplyDraft(box.dataset.entryId, box.value);
    });
    document.addEventListener('keydown', (e) => {
        const box = replyBox(e);
        if (!box || e.isComposing) return;
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            replyToInboxEntry(box.dataset.entryId);
        } else if (e.key === 'Escape') {
            // One layer: back to the list's keys, the row still open.
            e.preventDefault();
            e.stopImmediatePropagation();
            rowToggle(box.closest('.inbox-row'))?.focus({ preventScroll: true });
        }
    }, true);
    document.addEventListener('focusout', (e) => {
        if (!replyBox(e)) return;
        // After the click that took focus, so the redraw cannot swallow it.
        setTimeout(runHeldRefresh, 300);
    });
}

// Remember which "What X asks" disclosures are open (toggle does not
// bubble, so listen in the capture phase).
if (typeof document !== 'undefined') {
    document.addEventListener('toggle', (e) => {
        const el = e.target;
        if (!el?.classList?.contains('inbox-decision-asks') || !el.dataset.entryId) return;
        if (el.open) asksOpen.add(el.dataset.entryId);
        else asksOpen.delete(el.dataset.entryId);
    }, true);
}

registerActions({
    'toggle-inbox-expand': (event, data, toggleEl) => {
        // The inbox keyboard handler (registered before delegation) already
        // handled this Enter and re-rendered the row; toggling again here
        // undid it, so Enter on a focused row did nothing.
        if (event.type === 'keydown' && event.defaultPrevented) return;
        // A click that ends a text selection is a selection, not a toggle.
        if (event.type === 'click' && hasTextSelectionIn(toggleEl?.closest?.('.inbox-row'))) return;
        // Clicks/keys on a link or input inside the toggle belong to it.
        if (isInsideRowContent(event.target, toggleEl)) return;
        event.preventDefault();
        if (data.entryId) toggleInboxEntryExpand(data.entryId);
    },
    'open-inbox-full': (event, data) => {
        // The expanded action-bar "Open" button -- the old navigate-away path.
        event.preventDefault();
        openInboxEntry(data);
    },
    'reassign-inbox-entry': (event, data) => {
        // Opens the comment dialog (CHT-2029); ignored while a reassign for
        // this entry is in flight.
        event.preventDefault();
        if (data.entryId) openReassignInboxDialog(data.entryId);
    },
    'reassign-issue-back': (event, data) => {
        if (event.type !== 'click') return;
        openReassignIssueDialog({ issueId: data.issueId, ref: data.identifier, userId: data.userId, back: data.userName, since: data.since });
    },
    'close-inbox-reassign': (event) => {
        event.preventDefault();
        closeModal();
        // The issue page can have been redrawn behind it, and the button
        // that opened it with it (CHT-2145).
        const at = document.activeElement;
        if (at === document.body || at?.closest('#modal-overlay')) document.querySelector('.reassign-back-btn')?.focus({ preventScroll: true });
    },
    'archive-inbox-entry': (event, data) => {
        // event-delegation dispatches to the nearest [data-action]
        // ancestor, so a click on this button resolves to the button --
        // never the row's toggle-inbox-expand -- on its own. preventDefault
        // stops the button's native activation side effects; that's all
        // that's needed here.
        event.preventDefault();
        if (data.entryId) archiveInboxEntry(data.entryId);
    },
    'toggle-inbox-unread-filter': () => toggleInboxUnreadFilter(),
    'set-inbox-filter': (event, data) => setInboxUnreadFilter(data.filter === 'unread'),
    'mark-inbox-read': (event, data) => {
        event.preventDefault();
        if (data.entryId) markInboxEntryRead(data.entryId);
    },
    'mark-all-inbox-read': () => markAllInboxRead(),
    'set-inbox-kind': (event, data) => setInboxKindFilter(data.kind),
    'approve-inbox-entry': (event, data) => {
        event.preventDefault();
        if (data.entryId) decideInboxEntry(data.entryId);
    },
    'approve-note-inbox-entry': (event, data) => {
        event.preventDefault();
        if (data.entryId) approveInboxEntryWithNote(data);
    },
    'sign-off-inbox-entry': (event, data) => {
        event.preventDefault();
        if (data.entryId) signOffInboxEntry(data);
    },
    'send-back-inbox-entry': (event, data) => {
        event.preventDefault();
        if (data.entryId) sendBackInboxEntry(data);
    },
    'close-inbox-comment': (event) => {
        event.preventDefault();
        closeModal();
    },
    'reply-inbox-entry': (event, data) => {
        event.preventDefault();
        if (data.entryId) replyToInboxEntry(data.entryId);
    },
    'comment-inbox-entry': (event, data) => {
        event.preventDefault();
        if (data.entryId) showInboxCommentModal(data.entryId);
    },
    'retry-inbox-ask': async (event, _data, target) => {
        if (target.getAttribute('aria-busy')) return;
        target.setAttribute('aria-busy', 'true');
        target.textContent = 'Trying…';
        const entry = getInboxEntries().find(e => e.id === target.dataset.entryId);
        if (entry) await loadAsk(entry);
        if (!target.isConnected) return;
        // Still there: it failed again.
        target.removeAttribute('aria-busy');
        target.textContent = 'Try again';
        if (asks.get(target.dataset.entryId)?.failed) showToast("Still couldn't load it. Open the ticket to see it there.", 'error');
    },
    'retry-inbox-decision': (event, data) => {
        event.preventDefault();
        const entry = getInboxEntries().find(e => e.id === data.entryId);
        if (entry) loadDecisionDetails(entry, { force: true });
    },
    'retry-load-inbox': () => loadInbox({ focusFirst: true }),
});

const loadInboxLatest = followLatest(loadInboxOnce);
/** loadInboxOnce, settled once the newest load has painted. */
export function loadInbox(options) {
    return loadInboxLatest(options);
}
