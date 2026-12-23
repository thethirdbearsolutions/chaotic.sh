/**
 * A principal's logbook (CHT-2252): where they are listening now, what
 * they have open, and everything they said and did across the team,
 * newest first, in runs by ticket or document.
 *
 * It reads like the ticket chat (CHT-2251) and shares its look: the
 * person's identity colour, message bodies with whom each comment
 * reached, quiet event lines. Each comment links into its ticket's chat
 * at that message.
 *
 * Presence comes from GET /teams/{id}/presence, which the server keeps
 * in memory from `chaotic await` polls; it is refreshed while the page
 * is open. New activity arrives over the websocket's activity events.
 */

import { api } from './api.js';
import { escapeHtml, escapeAttr, formatStatus, getStatusIcon, formatTimeAgo } from './utils.js';
import { initialsOf } from './initials.js';
import { renderCommentContent } from './rich-text.js';
import { subscribe } from './ws.js';
import { getCurrentTeam } from './state.js';
import { registerActions } from './event-delegation.js';
import { formatActivityText } from './issue-detail-view.js';
import { identityOf, channelPath, viewChannel } from './channel-view.js';
import { getRoster, viewPerson } from './people.js';
import { viewDocument } from './documents.js';
import { navigateTo, runNavigationCleanup, saveScrollPosition } from './router.js';
import { leaseState, leaseChip } from './lease.js';
import { serverNow } from './server-clock.js';
import { keepEntryProject } from './url-helpers.js';
import { LOGBOOK_PAGE } from './page-sizes.js';

const PRESENCE_MS = 15 * 1000;
// A poll this recent counts as listening now: `chaotic await` polls every
// few seconds while it waits.
const LIVE_MS = 60 * 1000;
const OPEN_STATUSES = ['in_progress', 'in_review', 'todo'];

/** The open logbook: {userId, entry, rows, done, presence, startedAt, open}. */
let book = null;
let subscribed = false;
let loadSeq = 0;
let presenceTimer = null;
let leaseTimer = null;

// The logbook last shown, kept after leaving it: Back to it repaints
// what was loaded (older pages too) so the router can restore the
// reader's place, then refreshes (PR #645 review 3).
let lastBook = null;

/** The router's beforeNavigate: a logbook still loading paints nothing; stop polling and refreshing. */
export function abandonLogbookLoad() {
    loadSeq++;
    refreshSeq++;
    stopPresence();
    if (refreshing) clearTimeout(refreshing);
    refreshing = null;
}

export function logbookPath(userId) {
    return `/people/${encodeURIComponent(userId)}/logbook`;
}

function viewEl() {
    let view = document.getElementById('logbook-view');
    if (!view) {
        view = document.createElement('div');
        view.id = 'logbook-view';
        view.className = 'view hidden';
        document.querySelector('.main-content').appendChild(view);
    }
    return view;
}

function isOpen() {
    const view = document.getElementById('logbook-view');
    return Boolean(book && view && !view.classList.contains('hidden'));
}

async function findEntry(teamId, userId) {
    const cached = (getRoster() || []).find(r => r.user_id === userId);
    if (cached) return cached;
    const roster = await api.getTeamRoster(teamId, { includeIdle: true });
    return (roster || []).find(r => r.user_id === userId) || null;
}

/** Open someone's logbook. Returns whether it opened. */
export async function viewLogbook(userId, { push = true } = {}) {
    if (push) saveScrollPosition();
    runNavigationCleanup();
    const seq = ++loadSeq;
    const stale = () => seq !== loadSeq;
    const team = getCurrentTeam();
    if (!team) return false;
    if (!push && lastBook && lastBook.userId === userId && lastBook.teamId === team.id) {
        // Back or Forward to the logbook just left: as it was, then fresh.
        book = lastBook;
        ensureSubscribed();
        render();
        startPresence();
        refresh();
        return true;
    }
    let entry;
    let rows;
    let open;
    let seen;
    try {
        [entry, rows, open, seen] = await Promise.all([
            findEntry(team.id, userId),
            api.getTeamActivities(team.id, 0, LOGBOOK_PAGE, { userId }),
            api.getTeamIssues(team.id, { assignee_id: userId, status: OPEN_STATUSES, limit: 30 }),
            api.getTeamPresence(team.id).catch(() => null),
        ]);
    } catch {
        if (stale()) return false;
        // Nothing to show: the profile says what went wrong better than a blank page.
        if (!push) history.replaceState(keepEntryProject({ personId: userId, view: 'people' }), '', `/people/${encodeURIComponent(userId)}`);
        viewPerson(userId, push);
        return false;
    }
    if (stale()) return false;
    if (!entry) {
        if (!push) history.replaceState(keepEntryProject({ view: 'people' }), '', '/people');
        navigateTo('people', push);
        return false;
    }
    book = {
        userId, teamId: team.id, entry, rows: rows || [], done: (rows || []).length < LOGBOOK_PAGE,
        open: open || [], presence: findPresence(seen, userId), startedAt: seen?.server_started_at || null,
    };
    lastBook = book;
    if (push) history.pushState({ logbook: userId, view: 'people' }, '', logbookPath(userId));
    ensureSubscribed();
    render();
    // A click opens it at the top; Back/Forward leaves the scroll to the router.
    if (push) window.scrollTo(0, 0);
    startPresence();
    return true;
}

/**
 * Live updates. Events do not say who acted (an `activity` event carries
 * only its issue, and every comment sends one), so any of them refreshes
 * the newest page, at most every two seconds (PR #645 review 4).
 */
function ensureSubscribed() {
    if (subscribed) return;
    subscribed = true;
    for (const pattern of ['activity', 'comment', 'issue:updated', 'document']) subscribe(pattern, onActivity);
    subscribe('connection:reconnected', () => { if (isOpen()) refresh(); });
}

function findPresence(seen, userId) {
    return seen?.entries?.find(p => p.user_id === userId) || null;
}

// ---------------------------------------------------------------------------
// Presence

function startPresence() {
    stopPresence();
    if (!book?.entry?.is_agent) return startLeaseTick();
    presenceTimer = setInterval(async () => {
        if (!isOpen()) return stopPresence();
        const open = book;
        let seen;
        try { seen = await api.getTeamPresence(open.teamId); } catch { return; }
        if (book !== open) return;
        open.presence = findPresence(seen, open.userId);
        open.startedAt = seen?.server_started_at || open.startedAt;
        const slot = document.getElementById('logbook-presence');
        if (slot) slot.outerHTML = presenceHtml();
    }, PRESENCE_MS);
    startLeaseTick();
}

function stopPresence() {
    if (presenceTimer) clearInterval(presenceTimer);
    presenceTimer = null;
    if (leaseTimer) clearInterval(leaseTimer);
    leaseTimer = null;
}

/**
 * While any open ticket is held, its time left moves: each tick rewrites
 * only the chips whose text changed, never the cards, so focus and hover
 * stay put. A lease that runs out while the page is open refreshes it:
 * the server releases a lease only when something reads it, and the
 * refresh's reads are what turn "held" into "Lease lapsed" (CHT-2256
 * review 2, 3). Runs for people too: they take leases as well.
 */
export function tickLeases(now = serverNow()) {
    if (!isOpen()) return stopPresence();
    let ran = false;
    const cards = new Map([...document.querySelectorAll('#logbook-view .logbook-card')].map(c => [c.dataset.issueId, c]));
    for (const issue of book.open) {
        const card = cards.get(issue.id);
        if (!card) continue;
        const was = card.querySelector('.lease-held') !== null;
        const html = leaseChip(issue, { now, lapsedAt: lapsedAt(issue, book.rows) });
        if (was && leaseState(issue, now)?.kind !== 'held') ran = true;
        const chip = card.querySelector('.lease-chip');
        if ((chip?.outerHTML || '') === html) continue;
        if (chip) chip.remove();
        if (html) card.insertAdjacentHTML('beforeend', html);
    }
    if (ran) refresh();
}

function startLeaseTick() {
    if (leaseTimer) clearInterval(leaseTimer);
    leaseTimer = null;
    if (!book?.open?.some(i => leaseState(i)?.kind === 'held')) return;
    leaseTimer = setInterval(() => tickLeases(), PRESENCE_MS);
}

/** Where they are listening, for an agent; nothing for a person. */
export function presenceHtml(now = Date.now()) {
    if (!book?.entry?.is_agent) return '<span id="logbook-presence"></span>';
    const p = book.presence;
    if (!p) {
        const since = book.startedAt ? ` since the server started ${escapeHtml(formatTimeAgo(book.startedAt))}` : '';
        return `<span id="logbook-presence" class="logbook-presence logbook-presence-idle">Not seen listening${since}</span>`;
    }
    const live = now - new Date(p.seen_at) < LIVE_MS;
    let where;
    if (p.issue_identifier) {
        where = `<a href="${escapeAttr(channelPath('issue', p.issue_identifier))}" data-action="logbook-open-chat" data-ref="${escapeAttr(p.issue_identifier)}"><strong>${escapeHtml(p.issue_identifier)}</strong> ${escapeHtml(p.issue_title || '')}</a>`;
    } else if (p.document_title) {
        where = `<a href="/document/${encodeURIComponent(p.document_id)}" data-action="logbook-open-doc" data-id="${escapeAttr(p.document_id)}"><strong>${escapeHtml(p.document_title)}</strong></a>`;
    } else if (p.kind === 'project' && p.project_key) {
        where = `<strong>${escapeHtml(p.project_key)}</strong>`;
    } else if (p.kind === 'team') {
        where = 'the whole team';
    } else {
        where = p.kind === 'document' ? 'a document since deleted' : 'a ticket since deleted';
    }
    return `<span id="logbook-presence" class="logbook-presence${live ? ' logbook-presence-live' : ''}">
        ${live ? 'Listening on' : 'Last listened on'} ${where}
        <span class="logbook-seen">${escapeHtml(formatTimeAgo(p.seen_at))}</span>
    </span>`;
}

// ---------------------------------------------------------------------------
// The stream

function sameDay(a, b) {
    return new Date(a).toDateString() === new Date(b).toDateString();
}

function dayLabel(date) {
    const d = new Date(date);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
}

function clock(date) {
    return new Date(date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

const subjectOf = (row) => (row.document_id ? `d:${row.document_id}` : `i:${row.issue_id}`);

/**
 * Rows in runs: consecutive rows on the same ticket or document, on the
 * same day, share one heading. Newest first.
 */
export function runs(rows) {
    const out = [];
    for (const row of rows) {
        const last = out[out.length - 1];
        if (last && last.key === subjectOf(row) && sameDay(last.rows[0].created_at, row.created_at)) {
            last.rows.push(row);
        } else {
            out.push({ key: subjectOf(row), rows: [row] });
        }
    }
    return out;
}

const DOC_VERBS = {
    doc_created: 'Created the document',
    doc_updated: 'Edited the document',
    doc_deleted: 'Deleted the document',
    doc_commented: 'Commented on the document',
};

function chip(r) {
    return `<span class="chat-chip" data-who="${identityOf(r.id)}">${escapeHtml(r.name)}</span>`;
}

function time(at) {
    return `<time class="chat-time" datetime="${escapeAttr(at)}" title="${escapeAttr(new Date(at).toLocaleString())}">${escapeHtml(clock(at))}</time>`;
}

/** One row: a comment as a message, anything else as an event line. */
export function rowHtml(row) {
    // A comment since deleted (its body null on this feed) is only a line.
    if (row.activity_type === 'commented' && row.issue_identifier && row.new_value != null) {
        const href = `${channelPath('issue', row.issue_identifier)}${row.comment_id ? `#c-${row.comment_id}` : ''}`;
        const to = (row.recipients || []).length
            ? `<span class="chat-to"><span class="chat-to-arrow" aria-label="to">→</span>${row.recipients.map(chip).join('')}</span>`
            : '';
        // Not one big link: the body has links of its own (PR #645 review 2).
        // The time opens the message in its chat.
        return `
            <div class="logbook-msg">
                <div class="logbook-msg-head">
                    <a class="logbook-msg-link" href="${escapeAttr(href)}" data-action="logbook-open-chat" data-ref="${escapeAttr(row.issue_identifier)}" data-comment-id="${escapeAttr(row.comment_id || '')}" title="Open in the chat">${time(row.created_at)}</a>${to}
                </div>
                <div class="chat-body markdown-body comment-content">${renderCommentContent(row.new_value).trim()}</div>
            </div>`;
    }
    if (row.activity_type === 'commented' && !row.document_id) {
        return `
        <div class="logbook-event">
            <span class="chat-event-dot" aria-hidden="true"></span>
            <span class="logbook-event-text">Deleted a comment</span>
            ${time(row.created_at)}
        </div>`;
    }
    const text = row.document_id
        ? escapeHtml(DOC_VERBS[row.activity_type] || 'Changed the document')
        : formatActivityText(row);
    return `
        <div class="logbook-event">
            <span class="chat-event-dot" aria-hidden="true"></span>
            <span class="logbook-event-text">${text}</span>
            ${time(row.created_at)}
        </div>`;
}

function runHeadHtml(run) {
    const row = run.rows[0];
    if (row.document_id) {
        return `
            <a class="logbook-run-head" href="/document/${encodeURIComponent(row.document_id)}" data-action="logbook-open-doc" data-id="${escapeAttr(row.document_id)}">
                <span class="logbook-run-icon" aria-hidden="true">${escapeHtml(row.document_icon || '📄')}</span>
                <span class="logbook-run-title">${escapeHtml(row.document_title || 'Untitled document')}</span>
            </a>`;
    }
    const ref = row.issue_identifier;
    if (!ref) return '<div class="logbook-run-head"><span class="logbook-run-title">A deleted ticket</span></div>';
    return `
        <a class="logbook-run-head" href="${escapeAttr(channelPath('issue', ref))}" data-action="logbook-open-chat" data-ref="${escapeAttr(ref)}">
            <span class="logbook-run-key">${escapeHtml(ref)}</span>
            <span class="logbook-run-title">${escapeHtml(row.issue_title || '')}</span>
        </a>`;
}

function streamHtml() {
    if (!book.rows.length) return '<p class="logbook-empty">Nothing yet.</p>';
    let prevDay = null;
    const parts = runs(book.rows).map(run => {
        const day = new Date(run.rows[0].created_at).toDateString();
        const divider = day !== prevDay
            ? `<div class="chat-day" role="separator"><span>${escapeHtml(dayLabel(run.rows[0].created_at))}</span></div>`
            : '';
        prevDay = day;
        return `${divider}
            <section class="logbook-run">
                ${runHeadHtml(run)}
                <div class="logbook-run-body">${run.rows.map(rowHtml).join('')}</div>
            </section>`;
    });
    const more = book.done ? '' : '<button type="button" class="logbook-more" data-action="logbook-more">Older</button>';
    return parts.join('') + more;
}

/**
 * When a ticket's lease ran out, if that is the newest thing this
 * principal's loaded rows say about it and it is back in todo: the
 * claim lapsed and nobody has picked it up again.
 *
 * The rows are this principal's own, so someone else's change since is
 * not among them; the ticket's `updated_at` catches it instead (a few
 * seconds' grace: the release itself touches the ticket).
 */
const LAPSE_GRACE_MS = 5000;

export function lapsedAt(issue, rows) {
    if (issue.status !== 'todo') return null;
    const newest = rows.find(r => r.issue_id === issue.id);
    if (newest?.activity_type !== 'lease_expired') return null;
    if (issue.updated_at && new Date(issue.updated_at) - new Date(newest.created_at) > LAPSE_GRACE_MS) return null;
    return newest.created_at;
}

/** Open tickets: held leases first, then by status. */
export function nowHtml(now = serverNow()) {
    if (!book.open.length) return '';
    const rank = (i) => (leaseState(i, now)?.kind === 'held' ? -1 : OPEN_STATUSES.indexOf(i.status));
    const cards = [...book.open].sort((a, b) => rank(a) - rank(b)).map(i => `
        <a class="logbook-card" data-issue-id="${escapeAttr(i.id)}" href="${escapeAttr(channelPath('issue', i.identifier))}" data-action="logbook-open-chat" data-ref="${escapeAttr(i.identifier)}" title="${escapeAttr(formatStatus(i.status))}">
            <span class="logbook-card-status">${getStatusIcon(i.status)}</span>
            <span class="logbook-card-key">${escapeHtml(i.identifier)}</span>
            <span class="logbook-card-title">${escapeHtml(i.title)}</span>
            ${leaseChip(i, { now, lapsedAt: lapsedAt(i, book.rows) })}
        </a>`).join('');
    return `<div class="logbook-now" aria-label="Open tickets">${cards}</div>`;
}

const initials = (name) => initialsOf(name); // whole graphemes (CHT-2005)

function render() {
    const view = viewEl();
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    view.classList.remove('hidden');
    const e = book.entry;
    const who = identityOf(book.userId);
    view.innerHTML = `
        <div class="logbook" data-who="${who}">
            <header class="logbook-header">
                <a class="back-link" href="/people/${encodeURIComponent(book.userId)}" data-action="logbook-back" data-user-id="${escapeAttr(book.userId)}" aria-label="Back to the profile">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                </a>
                <span class="chat-avatar chat-avatar-lg" data-who="${who}" aria-hidden="true">${escapeHtml(initials(e.name))}</span>
                <div class="logbook-heading">
                    <h2 class="logbook-name">${escapeHtml(e.name)}${e.is_agent ? '<span class="chat-agent">agent</span>' : ''}${e.mention_handle ? `<span class="logbook-handle">@${escapeHtml(e.mention_handle)}</span>` : ''}</h2>
                    ${presenceHtml()}
                </div>
            </header>
            ${nowHtml()}
            <div class="logbook-stream" id="logbook-stream">${streamHtml()}</div>
        </div>`;
}

function redrawStream() {
    const stream = document.getElementById('logbook-stream');
    if (stream) stream.innerHTML = streamHtml();
}

// ---------------------------------------------------------------------------
// Live

let refreshing = null;
let refreshSeq = 0;

function onActivity() {
    if (!isOpen() || refreshing) return;
    refreshing = setTimeout(() => { refreshing = null; refresh(); }, 2000);
}

const newestFirst = (a, b) => (a.created_at > b.created_at ? -1 : a.created_at < b.created_at ? 1
    : a.id > b.id ? -1 : a.id < b.id ? 1 : 0);

/**
 * The newest page again, merged into everything loaded (fresh rows win:
 * a comment may have been edited or deleted), so no row already shown
 * drops out (PR #645 review 1). `more()` pages on from the merged
 * length, which moves by the same number of new rows as the server's.
 */
export async function refresh() {
    if (!isOpen()) return;
    const open = book;
    const seq = ++refreshSeq;
    let rows;
    let issues;
    try {
        [rows, issues] = await Promise.all([
            api.getTeamActivities(open.teamId, 0, LOGBOOK_PAGE, { userId: open.userId }),
            api.getTeamIssues(open.teamId, { assignee_id: open.userId, status: OPEN_STATUSES, limit: 30 }),
        ]);
    } catch {
        return;
    }
    if (book !== open || seq !== refreshSeq || !isOpen()) return;
    const byId = new Map(open.rows.map(r => [r.id, r]));
    for (const r of rows || []) byId.set(r.id, r);
    open.rows = [...byId.values()].sort(newestFirst);
    open.open = issues || [];
    const now = document.querySelector('#logbook-view .logbook-now');
    const html = nowHtml();
    // Unchanged cards are left alone, so focus on one survives a refresh.
    if (now && now.outerHTML.replace(/\s+/g, ' ') !== html.replace(/\s+/g, ' ')) now.outerHTML = html || '';
    else if (!now && html) document.querySelector('#logbook-view .logbook-header')?.insertAdjacentHTML('afterend', html);
    redrawStream();
    startLeaseTick();
}

async function more() {
    const open = book;
    let rows;
    try {
        rows = await api.getTeamActivities(open.teamId, open.rows.length, LOGBOOK_PAGE, { userId: open.userId });
    } catch {
        // Past the feed's deepest page (or a failure): stop offering more
        // rather than leave a button that does nothing (PR #645 review 9).
        if (book !== open) return;
        open.done = true;
        redrawStream();
        return;
    }
    if (book !== open) return;
    const known = new Set(open.rows.map(r => r.id));
    open.rows.push(...(rows || []).filter(r => !known.has(r.id)));
    open.done = (rows || []).length < LOGBOOK_PAGE;
    redrawStream();
}

registerActions({
    'open-logbook': (event, data) => {
        event.preventDefault();
        viewLogbook(data.userId);
    },
    'logbook-back': (event, data) => {
        event.preventDefault();
        viewPerson(data.userId);
    },
    'logbook-open-chat': (event, data) => {
        event.preventDefault();
        if (data.commentId) {
            saveScrollPosition();
            // The chat scrolls to and marks the message the address names.
            history.pushState({ channel: { kind: 'issue', ref: data.ref } }, '', `${channelPath('issue', data.ref)}#c-${data.commentId}`);
            viewChannel('issue', data.ref, { push: false });
        } else {
            viewChannel('issue', data.ref);
        }
    },
    'logbook-open-doc': (event, data) => {
        event.preventDefault();
        saveScrollPosition();
        history.pushState({ documentId: data.id }, '', `/document/${encodeURIComponent(data.id)}`);
        viewDocument(data.id, false);
    },
    'logbook-more': () => more(),
});

/** For tests. */
export function _resetLogbook() {
    book = null;
    lastBook = null;
    abandonLogbookLoad();
}

export function _book() {
    return book;
}
