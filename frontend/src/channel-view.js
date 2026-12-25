/**
 * A ticket's or document's comments as a live chat (CHT-2251).
 *
 * Agent sessions that share a ticket as their channel (docs/agents.md)
 * talk in its comments. This page shows them as a chat: who is in the
 * channel, their messages oldest at the top with the ticket's own events
 * (status, assignee) between them, and a box at the bottom that posts an
 * ordinary comment, so @handle addressing and the lanes' `await --for-me`
 * apply to a person's messages exactly as to theirs.
 *
 * Each participant keeps one colour, on their avatar, their name and
 * wherever a message is addressed to them, so a conversation between two
 * lanes can be followed by eye. Whom a message reached is the record kept
 * when it was posted (`recipients`, CHT-2247); document comments have no
 * such record and name nobody.
 *
 * New comments arrive over the websocket's `comment` events, which carry
 * the whole comment. Ticket events are refetched when an `activity` event
 * names the ticket. A dropped connection reloads the log.
 */

import { principalInitial, principalLabel } from './principal.js';
import { api } from './api.js';
import { escapeHtml, escapeAttr, formatStatus, getStatusIcon, formatTimeAgo } from './utils.js';
import { initialsOf } from './initials.js';
import { showApiError, showMentionWarnings, showToast } from './ui.js';
import { renderCommentContent } from './rich-text.js';
import { subscribe } from './ws.js';
import { getCurrentUser } from './state.js';
import { registerActions } from './event-delegation.js';
import { setupMentionAutocomplete, getMentionables } from './mention-autocomplete.js';
import { getMembers } from './teams.js';
import { getAgents } from './agents.js';
import { viewIssueByPath, formatActivityText, formatActivityActor } from './issue-detail-view.js';
import { viewDocument } from './documents.js';
import { navigateTo, runNavigationCleanup, saveScrollPosition } from './router.js';
import { followDetailProject } from './projects.js';
import { keepEntryProject } from './url-helpers.js';
import { CHAT_PAGE } from './page-sizes.js';

// Ticket events shown between the messages: the newest this many.
const EVENT_PAGE = 200;
// Messages by one author this close together share one header.
const GROUP_MS = 5 * 60 * 1000;
// Within this many pixels of the bottom counts as reading the newest.
const STICKY_PX = 80;
// Ticket events worth a line in a conversation. Comments are the
// messages themselves; description and title edits are noise here.
const EVENT_TYPES = new Set(['created', 'status_changed', 'assigned', 'unassigned', 'updated', 'closed', 'reopened']);
const EVENT_FIELDS = new Set(['status', 'assignee_id', 'priority', 'sprint_id', 'estimate', 'parent_id', null, undefined, '']);
// Identity colours, chosen to read on both themes and to stay clear of
// the accent (which means "your turn" elsewhere in the app).
const IDENTITY = 8;

/** The open channel: {kind, ref, id, title, projectId, status, comments, events}. */
let channel = null;
let subscribed = false;
// Bumped by every open and by every navigation (abandonChannelLoad): a
// load that finishes after either paints nothing (PR #644 review 2).
let loadSeq = 0;

/** The router's beforeNavigate: a chat still loading must not paint over where the user went. */
export function abandonChannelLoad() {
    loadSeq++;
}

export function channelPath(kind, ref) {
    return `/${kind}/${encodeURIComponent(ref)}/chat`;
}

/** One of IDENTITY colours for a principal, the same on every load. */
export function identityOf(id) {
    let h = 0;
    for (const ch of String(id || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h % IDENTITY;
}

function viewEl() {
    let view = document.getElementById('channel-view');
    if (!view) {
        view = document.createElement('div');
        view.id = 'channel-view';
        view.className = 'view hidden';
        document.querySelector('.main-content').appendChild(view);
    }
    return view;
}

function isOpen() {
    const view = document.getElementById('channel-view');
    return Boolean(channel && view && !view.classList.contains('hidden'));
}

/** Every comment, oldest first, paged by offset (any server allows it). */
async function loadAll(kind, id) {
    const out = [];
    for (let skip = 0; ; skip += CHAT_PAGE) {
        const page = kind === 'issue'
            ? await api.getCommentsPage(id, { skip, limit: CHAT_PAGE })
            : await api.getDocumentCommentsPage(id, { skip, limit: CHAT_PAGE });
        out.push(...(page || []));
        if (!page || page.length < CHAT_PAGE) return out;
    }
}

/** The ticket's own events worth a line, oldest first ([] for a document). */
async function loadEvents(kind, id) {
    if (kind !== 'issue') return [];
    try {
        const rows = await api.getActivities(id, 0, EVENT_PAGE);
        return (rows || [])
            .filter(a => a.activity_type !== 'commented' && EVENT_TYPES.has(a.activity_type)
                && EVENT_FIELDS.has(a.field_name))
            .reverse();
    } catch {
        return []; // The conversation stands without them.
    }
}

/**
 * Open a channel. `kind` is 'issue' (ref: its identifier, e.g. ENG-40)
 * or 'document' (ref: its id). `push`: a click (add a history entry);
 * otherwise the address or Back/Forward already names it. Returns
 * whether it opened.
 */
export async function viewChannel(kind, ref, { push = true } = {}) {
    if (push) saveScrollPosition();
    // What every detail page does on the way in: close the mobile drawer,
    // drop the previous page's pending loads (an issue still loading
    // would otherwise paint over this one).
    runNavigationCleanup();
    const seq = ++loadSeq;
    const stale = () => seq !== loadSeq;
    let target;
    try {
        if (kind === 'issue') {
            const issue = await api.getIssueByIdentifier(ref);
            target = {
                id: issue.id, key: issue.identifier, title: issue.title,
                projectId: issue.project_id, status: issue.status,
            };
        } else {
            const doc = await api.getDocument(ref);
            target = { id: doc.id, key: null, title: doc.title, projectId: doc.project_id || null, status: null };
        }
        const [comments, events] = await Promise.all([loadAll(kind, target.id), loadEvents(kind, target.id)]);
        target.comments = comments;
        target.events = events;
    } catch (e) {
        if (stale()) return false;
        showApiError(`open this ${kind === 'issue' ? 'ticket' : 'document'}'s chat`, e);
        // Arrived by address or Back/Forward: show a page, not nothing
        // (PR #644 review 3). A click leaves the page it came from.
        if (!push) {
            history.replaceState(keepEntryProject({ view: 'my-issues' }), '', '/my-issues');
            navigateTo('my-issues', false);
        }
        return false;
    }
    if (stale()) return false;
    channel = { kind, ref, ...target, lastRead: readMark(target.id) };
    if (push) history.pushState({ channel: { kind, ref } }, '', channelPath(kind, ref));
    // A ticket's chat shows its project in the switcher, as its page does
    // (CHT-2158). After the push, so a stale ?project= is taken off the
    // chat's address, not the page being left.
    if (kind === 'issue') followDetailProject(target.projectId, { kind: 'issue', refs: [ref, target.key, target.id] });
    if (!subscribed) {
        subscribed = true;
        subscribe('comment', onComment);
        subscribe('activity', onActivity);
        subscribe('issue:updated', onIssueUpdated);
        subscribe('connection:reconnected', () => { if (isOpen()) reload(); });
        subscribe('issue:deleted', (data) => leaveIfGone('issue', data?.id));
        subscribe('document:deleted', (data) => leaveIfGone('document', data?.id));
    }
    render();
    window.scrollTo(0, 0);
    // Comments posted while the log was loading reached no open channel:
    // fetch what came after the last one loaded (PR #644 review 4).
    catchUp();
    return true;
}

/** The open channel's ticket or document was deleted: nothing to post to. */
function leaveIfGone(kind, id) {
    if (!isOpen() || channel.kind !== kind || channel.id !== id) return;
    showToast(`This ${kind === 'issue' ? 'ticket' : 'document'} was deleted`, 'info');
    channel = null;
    navigateTo('my-issues');
}

// ---------------------------------------------------------------------------
// Where the reader left off: the last message they saw, per channel, in
// this browser. Messages after it get a "New" line.

const MARK_KEY = 'chaotic.chat.lastRead.';

function readMark(id) {
    try { return localStorage.getItem(MARK_KEY + id); } catch { return null; }
}

function markRead() {
    if (!channel) return;
    const last = channel.comments[channel.comments.length - 1];
    if (!last) return;
    try { localStorage.setItem(MARK_KEY + channel.id, last.id); } catch { /* private mode */ }
}

// ---------------------------------------------------------------------------
// People

/** id → {id, name, handle, isAgent} for everyone the team directory knows. */
function directory() {
    const out = new Map();
    for (const m of getMentionables(getMembers() || [], getAgents() || [])) out.set(m.id, m);
    return out;
}

/**
 * Everyone in the conversation, most recently heard first: each author
 * with when they last spoke, then anyone only addressed.
 */
export function participants(comments) {
    const byId = new Map();
    for (const c of comments) {
        if (!c.author_id) continue;
        const p = byId.get(c.author_id) || {
            id: c.author_id, name: c.author_name || 'Deleted user', isAgent: !!c.author?.is_agent,
            ownerName: c.author?.owner_name || null, lastAt: null, count: 0,
        };
        p.lastAt = c.created_at;
        p.count += 1;
        byId.set(c.author_id, p);
    }
    for (const c of comments) {
        for (const r of c.recipients || []) {
            if (!byId.has(r.id)) byId.set(r.id, { id: r.id, name: r.name, isAgent: false, lastAt: null, count: 0 });
        }
    }
    return [...byId.values()].sort((a, b) => (b.lastAt || '').localeCompare(a.lastAt || ''));
}

const initials = (name) => initialsOf(name); // whole graphemes (CHT-2005)

function avatar(id, name, { size = '', principal = null } = {}) {
    // A room's own avatar, coloured per identity; square for an agent (CHT-1429).
    const face = principalInitial(principal, { name });
    return `<span class="chat-avatar${size ? ` chat-avatar-${size}` : ''}${face.cls}" data-who="${identityOf(id)}" aria-hidden="true">${escapeHtml(initials(name))}</span>`;
}

function chip(r) {
    return `<span class="chat-chip" data-who="${identityOf(r.id)}">${escapeHtml(r.name)}</span>`;
}

// ---------------------------------------------------------------------------
// The log

function sameDay(a, b) {
    return a.toDateString() === b.toDateString();
}

function clock(date) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function dayLabel(date) {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (sameDay(date, today)) return 'Today';
    if (sameDay(date, yesterday)) return 'Yesterday';
    return date.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
}

const isComment = (item) => item && item.content !== undefined;

/** Whether `c` continues `prev`'s group: same author, soon after, unaddressed. */
function continues(prev, c) {
    if (!isComment(prev) || prev.author_id !== c.author_id) return false;
    if ((c.recipients || []).length) return false;
    const gap = new Date(c.created_at) - new Date(prev.created_at);
    return gap >= 0 && gap < GROUP_MS && sameDay(new Date(prev.created_at), new Date(c.created_at));
}

function dividerHtml(at) {
    return `<div class="chat-day" role="separator"><span>${escapeHtml(dayLabel(at))}</span></div>`;
}

/** One message's HTML, with a day divider when the day changes. */
export function messageHtml(c, prev, me, { withDivider = true, fresh = false } = {}) {
    const at = new Date(c.created_at);
    const newDay = !prev || !sameDay(new Date(prev.created_at), at);
    const divider = newDay && withDivider ? dividerHtml(at) : '';
    const recipients = c.recipients || [];
    const toMe = me && recipients.some(r => r.id === me.id);
    const mine = me && c.author_id === me.id;
    const cont = !newDay && continues(prev, c);
    const classes = ['chat-msg'];
    if (cont) classes.push('chat-msg-cont');
    if (toMe) classes.push('chat-msg-to-me');
    if (mine) classes.push('chat-msg-mine');
    if (fresh) classes.push('chat-msg-arrived');
    const edited = c.updated_at && c.updated_at !== c.created_at
        && new Date(c.updated_at) - at > 1000 ? ' <span class="chat-edited">(edited)</span>' : '';
    const time = `<time class="chat-time" datetime="${escapeAttr(c.created_at)}" title="${escapeAttr(at.toLocaleString())}">${escapeHtml(clock(at))}</time>`;
    const to = recipients.length
        ? `<span class="chat-to"><span class="chat-to-arrow" aria-label="to">→</span>${recipients.map(chip).join('')}</span>`
        : '';
    const agent = c.author?.is_agent
        ? `<span class="chat-agent" title="${escapeAttr(c.author.owner_name ? `AI agent of ${c.author.owner_name}` : 'AI agent')}">agent</span>`
        : '';
    const author = c.author_name || 'Deleted user'; // principal-ok: a room marks an agent with its own chat-agent chip, below
    const gutter = cont ? `<div class="chat-gutter">${time}</div>` : `<div class="chat-gutter">${avatar(c.author_id, c.author_name, { principal: c.author })}</div>`; // principal-ok: the room's avatar, given the summary
    const head = cont ? '' : `
                <div class="chat-msg-head">
                    <span class="chat-author" data-who="${identityOf(c.author_id)}">${escapeHtml(author)}</span>${agent}
                    ${time}
                    ${to}
                </div>`;
    const actions = `
            <div class="chat-actions" role="toolbar" aria-label="Message actions">
                ${c.author_id && !mine ? `<button type="button" data-action="channel-reply" data-user-id="${escapeAttr(c.author_id)}" title="Reply to ${escapeAttr(principalLabel(c.author, { name: c.author_name, fallback: '' }))}">Reply</button>` : ''}
                <button type="button" data-action="channel-copy-link" data-comment-id="${escapeAttr(c.id)}" title="Copy a link to this message">Copy link</button>
            </div>`;
    return `${divider}
        <div class="${classes.join(' ')}" id="c-${escapeAttr(c.id)}" data-comment-id="${escapeAttr(c.id)}">
            ${gutter}
            <div class="chat-msg-main">${head}
                <div class="chat-body markdown-body comment-content">${renderCommentContent(c.content).trim()}${edited}</div>
            </div>${actions}
        </div>`;
}

/** A ticket event as a quiet line between messages. */
export function eventHtml(a, prev) {
    const at = new Date(a.created_at);
    const divider = !prev || !sameDay(new Date(prev.created_at), at) ? dividerHtml(at) : '';
    return `${divider}
        <div class="chat-event" data-event-id="${escapeAttr(a.id)}">
            <span class="chat-event-dot" data-who="${identityOf(a.user_id)}" aria-hidden="true"></span>
            <span><span class="chat-event-who">${escapeHtml(formatActivityActor(a))}</span> ${formatActivityText(a)}</span>
            <time class="chat-time" datetime="${escapeAttr(a.created_at)}" title="${escapeAttr(at.toLocaleString())}">${escapeHtml(clock(at))}</time>
        </div>`;
}

const byTime = (a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1
    : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Messages and events, in time order. */
function timeline() {
    return [...channel.comments, ...(channel.events || [])].sort(byTime);
}

function newLineHtml() {
    return '<div class="chat-new" role="separator" aria-label="New messages"><span>New</span></div>';
}

/**
 * The whole log. The "New" line goes before the first message after
 * the one the reader last saw here, unless that message is their own.
 */
function logHtml(me) {
    const items = timeline();
    if (!channel.comments.length) {
        return `${items.map((a, i) => eventHtml(a, items[i - 1])).join('')}
            <div class="chat-empty">
                <p class="chat-empty-title">Nothing said here yet.</p>
            </div>`;
    }
    const markAt = channel.lastRead ? channel.comments.findIndex(c => c.id === channel.lastRead) : -1;
    const firstNew = markAt >= 0 ? channel.comments[markAt + 1] : null;
    const showNew = firstNew && !(me && firstNew.author_id === me.id);
    return items.map((item, i) => {
        const line = showNew && item === firstNew ? newLineHtml() : '';
        return line + (isComment(item) ? messageHtml(item, items[i - 1], me) : eventHtml(item, items[i - 1]));
    }).join('');
}

function headerHtml() {
    const people = participants(channel.comments);
    const stack = people.slice(0, 5).map(p => avatar(p.id, p.name, { size: 'sm' })).join('');
    const more = people.length > 5 ? `<span class="chat-stack-more">+${people.length - 5}</span>` : '';
    const back = channel.kind === 'issue'
        ? `data-action="channel-back" data-kind="issue" data-ref="${escapeAttr(channel.ref)}"`
        : `data-action="channel-back" data-kind="document" data-ref="${escapeAttr(channel.id)}"`;
    const status = channel.status
        ? `<span class="chat-status">${getStatusIcon(channel.status)}<span>${escapeHtml(formatStatus(channel.status))}</span></span>`
        : '';
    return `
        <header class="channel-header">
            <button class="back-link" ${back} title="Back to the ${channel.kind === 'issue' ? 'ticket' : 'document'}" aria-label="Back">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
            </button>
            <div class="channel-heading">
                <h2 class="channel-title">${channel.key ? `<span class="channel-key">${escapeHtml(channel.key)}</span>` : ''}${escapeHtml(channel.title)}</h2>
                <div class="channel-sub">${status}<span class="channel-count">${people.length === 1 ? '1 participant' : `${people.length} participants`}</span></div>
            </div>
            <div class="chat-stack" aria-hidden="true">${stack}${more}</div>
            <span class="channel-live" title="New messages appear as they are posted">Live</span>
        </header>`;
}

function railHtml() {
    const people = participants(channel.comments);
    const rows = people.map(p => `
        <li>
            <button type="button" class="chat-person" data-action="channel-address" data-user-id="${escapeAttr(p.id)}" title="Address ${escapeAttr(p.name)}">
                ${avatar(p.id, p.name, { size: 'sm' })}
                <span class="chat-person-text">
                    <span class="chat-person-name" data-who="${identityOf(p.id)}">${escapeHtml(p.name)}${p.isAgent ? ' <span class="chat-agent">agent</span>' : ''}</span>
                    <span class="chat-person-meta">${p.lastAt ? `Spoke ${escapeHtml(formatTimeAgo(p.lastAt))}` : 'Addressed, has not spoken'}</span>
                </span>
            </button>
        </li>`).join('');
    return `
        <aside class="channel-rail" aria-label="Participants">
            <h3>In this conversation</h3>
            ${people.length ? `<ul>${rows}</ul>` : '<p class="chat-rail-empty">No one yet.</p>'}
        </aside>`;
}

function render() {
    const view = viewEl();
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    view.classList.remove('hidden');
    const placeholder = channel.key ? `Message ${channel.key}` : 'Message this document';
    view.innerHTML = `
        <div class="channel">
            ${headerHtml()}
            <div class="channel-body">
                <div class="channel-main">
                    <div class="channel-log" id="channel-log" role="log" aria-live="polite">${logHtml(getCurrentUser())}</div>
                    <button type="button" class="channel-jump hidden" id="channel-jump" data-action="channel-jump">New messages below</button>
                    <form class="channel-composer" id="channel-composer-form">
                        <div class="channel-composer-box">
                            <textarea id="channel-composer" rows="1" aria-label="Message" placeholder="${escapeAttr(placeholder)}"></textarea>
                            <div id="channel-mention-suggestions" class="mention-suggestions hidden"></div>
                            <div class="channel-composer-bar">
                                <button type="button" class="channel-at" data-action="channel-at" title="Mention someone" aria-label="Mention someone">@</button>
                                <span class="channel-composer-spacer"></span>
                                <button type="submit" class="channel-send" id="channel-send" aria-label="Send">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg>
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
                ${railHtml()}
            </div>
        </div>`;
    const log = view.querySelector('#channel-log');
    const target = location.hash.startsWith('#c-') ? view.querySelector(location.hash) : null;
    // Scroll the log itself, never the page: a linked message to the
    // middle, else the "New" line to the top, else the newest.
    const within = (node) => node.offsetTop - log.offsetTop;
    if (target) {
        log.scrollTop = within(target) - log.clientHeight / 2;
        target.classList.add('chat-msg-linked');
    } else {
        const line = view.querySelector('.chat-new');
        log.scrollTop = line ? within(line) - 16 : log.scrollHeight;
    }
    if (nearBottom(log)) markRead();
    log.addEventListener('scroll', () => {
        if (nearBottom(log)) {
            view.querySelector('#channel-jump')?.classList.add('hidden');
            markRead();
        }
    });
    setupMentionAutocomplete('channel-composer', 'channel-mention-suggestions', { projectId: channel.projectId });
    const box = view.querySelector('#channel-composer');
    // After the autocomplete's own listener: an Enter that picked a
    // suggestion is already handled (defaultPrevented).
    box.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && !event.defaultPrevented) {
            event.preventDefault();
            send();
        }
    });
    box.addEventListener('input', () => grow(box));
    view.querySelector('#channel-composer-form').addEventListener('submit', (event) => {
        event.preventDefault();
        send();
    });
    box.focus();
}

/** Redraw the log (and the people, who may have changed), keeping the reader's place. */
function redraw({ stick } = {}) {
    const log = document.getElementById('channel-log');
    if (!log) return;
    const keep = stick ?? nearBottom(log);
    const top = log.scrollTop;
    log.innerHTML = logHtml(getCurrentUser());
    log.scrollTop = keep ? log.scrollHeight : Math.min(top, log.scrollHeight);
    refreshPeople();
}

function refreshPeople() {
    const view = document.getElementById('channel-view');
    if (!view || !channel) return;
    const header = view.querySelector('.channel-header');
    if (header) header.outerHTML = headerHtml();
    const rail = view.querySelector('.channel-rail');
    if (rail) rail.outerHTML = railHtml();
}

function grow(box) {
    box.style.height = 'auto';
    box.style.height = `${Math.min(box.scrollHeight, 200)}px`;
}

function nearBottom(log) {
    return log.scrollHeight - log.scrollTop - log.clientHeight < STICKY_PX;
}

/**
 * Add comments not yet shown, in (created_at, id) order; keep the
 * reader's place. Newer than everything shown (the usual case) appends;
 * anything older redraws the log in order (PR #644 review 5).
 */
export function addComments(incoming) {
    if (!channel) return 0;
    const known = new Set(channel.comments.map(c => c.id));
    const fresh = incoming.filter(c => c && !known.has(c.id)).sort(byTime);
    if (!fresh.length) return 0;
    const log = document.getElementById('channel-log');
    const stick = !log || nearBottom(log);
    const me = getCurrentUser();
    const items = timeline();
    const last = items[items.length - 1];
    const appends = channel.comments.length > 0 && last && byTime(last, fresh[0]) < 0;
    channel.comments = [...channel.comments, ...fresh].sort(byTime);
    if (!log) return fresh.length;
    if (appends) {
        let prev = last;
        for (const c of fresh) {
            log.insertAdjacentHTML('beforeend', messageHtml(c, prev, me, { fresh: true }));
            prev = c;
        }
        refreshPeople();
        if (stick) log.scrollTop = log.scrollHeight;
    } else {
        redraw({ stick });
    }
    if (stick) markRead();
    else document.getElementById('channel-jump')?.classList.remove('hidden');
    return fresh.length;
}

function replaceComment(updated) {
    const i = channel.comments.findIndex(c => c.id === updated.id);
    if (i < 0) return;
    channel.comments[i] = { ...channel.comments[i], ...updated };
    // Only this message: an edit changes neither its author, time nor
    // recipients, so its neighbours' grouping stands (PR #644 review 7).
    const node = document.getElementById(`c-${updated.id}`);
    if (!node) return;
    const items = timeline();
    const at = items.indexOf(channel.comments[i]);
    node.outerHTML = messageHtml(channel.comments[i], items[at - 1], getCurrentUser(), { withDivider: false });
}

function removeComment(id) {
    const before = channel.comments.length;
    channel.comments = channel.comments.filter(c => c.id !== id);
    // A delete can change the next message's grouping and day divider,
    // so the log is redrawn; deletes are rare (only document comments
    // broadcast one).
    if (channel.comments.length !== before) redraw();
}

/** Whether a `comment` event belongs to the open channel. */
export function belongsHere(data) {
    if (!channel || !data) return false;
    return channel.kind === 'issue'
        ? data.issue_id === channel.id && !data.document_id
        : data.document_id === channel.id;
}

function onComment(data, { type } = {}) {
    if (!isOpen() || !belongsHere(data)) return;
    if (type === 'created') addComments([data]);
    else if (type === 'updated') replaceComment(data);
    else if (type === 'deleted' && data.id) removeComment(data.id);
}

/** Something happened on the ticket: pick up a new event line, if any. */
async function onActivity(data) {
    if (!isOpen() || channel.kind !== 'issue' || data?.issue_id !== channel.id) return;
    const open = channel;
    const events = await loadEvents('issue', open.id);
    if (channel !== open) return;
    const known = new Set(open.events.map(a => a.id));
    if (!events.some(a => !known.has(a.id))) return;
    open.events = events;
    redraw();
}

function onIssueUpdated(data) {
    if (!isOpen() || channel.kind !== 'issue' || data?.id !== channel.id || !data.status) return;
    if (data.status === channel.status && data.title === channel.title) return;
    channel.status = data.status;
    if (data.title) channel.title = data.title;
    refreshPeople();
}

/** Right after opening: what was posted while the log was loading. */
async function catchUp() {
    const open = channel;
    const last = open.comments[open.comments.length - 1];
    if (open.kind !== 'issue' || !last) return reload();
    try {
        const fresh = [];
        let after = last.id;
        for (;;) {
            const page = await api.getCommentsPage(open.id, { after, limit: CHAT_PAGE });
            fresh.push(...(page || []));
            if (!page || page.length < CHAT_PAGE) break;
            after = page[page.length - 1].id;
        }
        if (channel === open) addComments(fresh);
    } catch {
        // The live events carry on; the next reconnect reloads.
    }
}

/**
 * After a dropped connection: the whole log again, so edits and deletes
 * made meanwhile show too, not only new comments (PR #644 review 8).
 */
async function reload() {
    const open = channel;
    let comments;
    let events;
    try {
        [comments, events] = await Promise.all([loadAll(open.kind, open.id), loadEvents(open.kind, open.id)]);
    } catch {
        return; // The next reconnect tries again; the log is only behind.
    }
    if (channel !== open) return;
    open.comments = comments.sort(byTime);
    open.events = events;
    redraw();
}

let sending = false;

async function send() {
    const box = document.getElementById('channel-composer');
    const raw = box?.value ?? '';
    const content = raw.trim();
    if (!content || sending || !channel) return;
    const open = channel;
    sending = true;
    document.getElementById('channel-send')?.setAttribute('disabled', '');
    try {
        const created = open.kind === 'issue'
            ? await api.createComment(open.id, content)
            : await api.createDocumentComment(open.id, content);
        showMentionWarnings(created);
        // Keep whatever was typed while it was sending (PR #644 review 6).
        box.value = box.value.startsWith(raw) ? box.value.slice(raw.length).trimStart() : box.value;
        grow(box);
        if (channel === open) {
            const log = document.getElementById('channel-log');
            if (log) log.scrollTop = log.scrollHeight;
            addComments([created]);
        }
    } catch (e) {
        showApiError('send the message', e);
    } finally {
        sending = false;
        document.getElementById('channel-send')?.removeAttribute('disabled');
        box?.focus();
    }
}

/** Put "@handle " at the start of the box, once, and focus it. */
function address(userId) {
    const box = document.getElementById('channel-composer');
    if (!box) return;
    const person = directory().get(userId);
    if (!person) {
        showToast('That person can no longer be mentioned here', 'info');
        return;
    }
    const tag = `@${person.handle}`;
    if (!new RegExp(`(^|\\s)${tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`).test(box.value)) {
        box.value = `${tag} ${box.value.trimStart()}`;
    }
    grow(box);
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
}

registerActions({
    'open-channel': (event, data) => {
        event.preventDefault();
        viewChannel(data.kind, data.ref);
    },
    'channel-back': (event, data) => {
        event.preventDefault();
        if (data.kind === 'issue') {
            history.pushState({ identifier: data.ref }, '', `/issue/${encodeURIComponent(data.ref)}`);
            viewIssueByPath(data.ref);
        } else {
            viewDocument(data.ref);
        }
    },
    'channel-jump': () => {
        const log = document.getElementById('channel-log');
        if (log) log.scrollTop = log.scrollHeight;
        document.getElementById('channel-jump')?.classList.add('hidden');
        markRead();
    },
    'channel-reply': (_event, data) => address(data.userId),
    'channel-address': (_event, data) => address(data.userId),
    'channel-at': () => {
        const box = document.getElementById('channel-composer');
        if (!box) return;
        const pos = box.selectionStart ?? box.value.length;
        const before = box.value.slice(0, pos);
        const lead = before && !/\s$/.test(before) ? ' @' : '@';
        box.value = before + lead + box.value.slice(pos);
        box.focus();
        box.setSelectionRange(pos + lead.length, pos + lead.length);
        box.dispatchEvent(new Event('input', { bubbles: true }));
    },
    'channel-copy-link': async (_event, data) => {
        if (!channel) return;
        const url = `${location.origin}${channelPath(channel.kind, channel.ref)}#c-${data.commentId}`;
        try {
            await navigator.clipboard.writeText(url);
            showToast('Link copied', 'success');
        } catch {
            showToast(url, 'info');
        }
    },
});

/** For tests. */
export function _resetChannel() {
    channel = null;
    sending = false;
}

export function _channel() {
    return channel;
}
