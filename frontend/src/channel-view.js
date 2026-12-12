/**
 * A ticket's or document's comments as a live chat (CHT-2251).
 *
 * Agent sessions that share a ticket as their channel (docs/agents.md)
 * talk in its comments. This page shows them as a chat log, oldest at
 * the top, with a box at the bottom that posts an ordinary comment, so
 * @handle addressing and the lanes' `await --for-me` apply to a
 * person's messages exactly as to theirs.
 *
 * New comments arrive over the websocket's `comment` events, which carry
 * the whole comment; after a dropped connection the log catches up from
 * its last message (`after`, CHT-2249). Each message names whom its
 * @mentions reached when it was posted (`recipients`, CHT-2247);
 * document comments have no such record and name nobody.
 */

import { api } from './api.js';
import { escapeHtml, escapeAttr, renderPrincipalBadge } from './utils.js';
import { showApiError, showMentionWarnings } from './ui.js';
import { renderCommentContent } from './rich-text.js';
import { subscribe } from './ws.js';
import { getCurrentUser } from './state.js';
import { registerActions } from './event-delegation.js';
import { setupMentionAutocomplete } from './mention-autocomplete.js';
import { viewIssueByPath } from './issue-detail-view.js';
import { viewDocument } from './documents.js';

const PAGE = 1000;
// Messages by one author this close together share one header.
const GROUP_MS = 5 * 60 * 1000;
// Within this many pixels of the bottom counts as reading the newest.
const STICKY_PX = 80;

/** The open channel: {kind, ref, id, title, projectId, comments}. */
let channel = null;
let subscribed = false;

export function channelPath(kind, ref) {
    return `/${kind}/${encodeURIComponent(ref)}/chat`;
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
    for (let skip = 0; ; skip += PAGE) {
        const page = kind === 'issue'
            ? await api.getCommentsPage(id, { skip, limit: PAGE })
            : await api.getDocumentCommentsPage(id, { skip, limit: PAGE });
        out.push(...(page || []));
        if (!page || page.length < PAGE) return out;
    }
}

/**
 * Open a channel. `kind` is 'issue' (ref: its identifier, e.g. ENG-40)
 * or 'document' (ref: its id). Returns whether it opened.
 */
export async function viewChannel(kind, ref, { push = true } = {}) {
    let target;
    try {
        if (kind === 'issue') {
            const issue = await api.getIssueByIdentifier(ref);
            target = { id: issue.id, title: `${issue.identifier} · ${issue.title}`, projectId: issue.project_id };
        } else {
            const doc = await api.getDocument(ref);
            target = { id: doc.id, title: doc.title, projectId: doc.project_id || null };
        }
        target.comments = await loadAll(kind, target.id);
    } catch (e) {
        showApiError(`open this ${kind === 'issue' ? 'ticket' : 'document'}'s chat`, e);
        return false;
    }
    channel = { kind, ref, ...target };
    if (push) history.pushState({ channel: { kind, ref } }, '', channelPath(kind, ref));
    if (!subscribed) {
        subscribed = true;
        subscribe('comment', onComment);
        subscribe('connection:reconnected', () => { if (isOpen()) catchUp(); });
    }
    render();
    return true;
}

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
    return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

/** Whether `c` continues `prev`'s group: same author, soon after, unaddressed. */
function continues(prev, c) {
    if (!prev || prev.author_id !== c.author_id) return false;
    if ((c.recipients || []).length) return false;
    const gap = new Date(c.created_at) - new Date(prev.created_at);
    return gap >= 0 && gap < GROUP_MS && sameDay(new Date(prev.created_at), new Date(c.created_at));
}

/** One message's HTML, with a day divider when the day changes. */
export function messageHtml(c, prev, me) {
    const at = new Date(c.created_at);
    const divider = !prev || !sameDay(new Date(prev.created_at), at)
        ? `<div class="chat-day" role="separator"><span>${escapeHtml(dayLabel(at))}</span></div>`
        : '';
    const recipients = c.recipients || [];
    const toMe = me && recipients.some(r => r.id === me.id);
    const mine = me && c.author_id === me.id;
    const classes = ['chat-msg'];
    if (divider === '' && continues(prev, c)) classes.push('chat-msg-cont');
    if (toMe) classes.push('chat-msg-to-me');
    if (mine) classes.push('chat-msg-mine');
    const edited = c.updated_at && c.updated_at !== c.created_at
        && new Date(c.updated_at) - at > 1000 ? ' <span class="chat-edited">(edited)</span>' : '';
    const to = recipients.length
        ? `<span class="chat-to" title="Addressed to">→ ${recipients.map(r => escapeHtml(r.name)).join(', ')}</span>`
        : '';
    const head = classes.includes('chat-msg-cont') ? '' : `
            <div class="chat-msg-head">
                <span class="chat-author">${escapeHtml(c.author_name || 'Deleted user')}</span>${renderPrincipalBadge(c.author)}
                <time class="chat-time" datetime="${escapeAttr(c.created_at)}" title="${escapeAttr(at.toLocaleString())}">${escapeHtml(clock(at))}</time>
                ${to}
            </div>`;
    return `${divider}
        <div class="${classes.join(' ')}" data-comment-id="${escapeAttr(c.id)}">${head}
            <div class="chat-body markdown-body comment-content">${renderCommentContent(c.content).trim()}${edited}</div>
        </div>`;
}

function logHtml(comments, me) {
    if (!comments.length) {
        return '<p class="chat-empty">No messages yet. Say something, or @mention someone to wake just them.</p>';
    }
    return comments.map((c, i) => messageHtml(c, comments[i - 1], me)).join('');
}

function render() {
    const view = viewEl();
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    view.classList.remove('hidden');
    const back = channel.kind === 'issue'
        ? `data-action="channel-back" data-kind="issue" data-ref="${escapeAttr(channel.ref)}"`
        : `data-action="channel-back" data-kind="document" data-ref="${escapeAttr(channel.id)}"`;
    view.innerHTML = `
        <div class="channel">
            <header class="channel-header">
                <button class="back-link" ${back} title="Back to the ${channel.kind === 'issue' ? 'ticket' : 'document'}" aria-label="Back">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                </button>
                <h2 class="channel-title">${escapeHtml(channel.title)}</h2>
                <span class="channel-live" title="New messages appear as they are posted">Live</span>
            </header>
            <div class="channel-log" id="channel-log" role="log" aria-live="polite">${logHtml(channel.comments, getCurrentUser())}</div>
            <button type="button" class="channel-jump hidden" id="channel-jump" data-action="channel-jump">New messages ↓</button>
            <form class="channel-composer" id="channel-composer-form">
                <div class="channel-composer-box">
                    <textarea id="channel-composer" rows="1" placeholder="Message · @handle to address someone · Enter to send, Shift+Enter for a new line"></textarea>
                    <div id="channel-mention-suggestions" class="mention-suggestions hidden"></div>
                </div>
                <button type="submit" class="btn btn-primary" id="channel-send">Send</button>
            </form>
        </div>`;
    const log = view.querySelector('#channel-log');
    log.scrollTop = log.scrollHeight;
    log.addEventListener('scroll', () => {
        if (nearBottom(log)) view.querySelector('#channel-jump')?.classList.add('hidden');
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

function grow(box) {
    box.style.height = 'auto';
    box.style.height = `${Math.min(box.scrollHeight, 200)}px`;
}

function nearBottom(log) {
    return log.scrollHeight - log.scrollTop - log.clientHeight < STICKY_PX;
}

/** Add comments not yet shown, in order; keep the reader's place. */
export function addComments(incoming) {
    if (!channel) return 0;
    const known = new Set(channel.comments.map(c => c.id));
    const fresh = incoming.filter(c => c && !known.has(c.id));
    if (!fresh.length) return 0;
    const log = document.getElementById('channel-log');
    const stick = !log || nearBottom(log);
    const me = getCurrentUser();
    const wasEmpty = channel.comments.length === 0;
    for (const c of fresh) {
        const prev = channel.comments[channel.comments.length - 1];
        channel.comments.push(c);
        if (log && !wasEmpty) log.insertAdjacentHTML('beforeend', messageHtml(c, prev, me));
    }
    if (log && wasEmpty) log.innerHTML = logHtml(channel.comments, me);
    if (log) {
        if (stick) log.scrollTop = log.scrollHeight;
        else document.getElementById('channel-jump')?.classList.remove('hidden');
    }
    return fresh.length;
}

function replaceComment(updated) {
    const i = channel.comments.findIndex(c => c.id === updated.id);
    if (i < 0) return;
    channel.comments[i] = { ...channel.comments[i], ...updated };
    const log = document.getElementById('channel-log');
    if (!log) return;
    const top = log.scrollTop;
    log.innerHTML = logHtml(channel.comments, getCurrentUser());
    log.scrollTop = top;
}

function removeComment(id) {
    const before = channel.comments.length;
    channel.comments = channel.comments.filter(c => c.id !== id);
    if (channel.comments.length === before) return;
    const log = document.getElementById('channel-log');
    if (log) log.innerHTML = logHtml(channel.comments, getCurrentUser());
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

/** After a dropped connection: what was posted meanwhile. */
async function catchUp() {
    const open = channel;
    try {
        let fresh;
        if (open.kind === 'issue' && open.comments.length) {
            fresh = [];
            let after = open.comments[open.comments.length - 1].id;
            for (;;) {
                const page = await api.getCommentsPage(open.id, { after, limit: PAGE });
                fresh.push(...(page || []));
                if (!page || page.length < PAGE) break;
                after = page[page.length - 1].id;
            }
        } else {
            fresh = await loadAll(open.kind, open.id);
        }
        if (channel === open) addComments(fresh);
    } catch {
        // The next event or reconnect tries again; the log is only behind.
    }
}

let sending = false;

async function send() {
    const box = document.getElementById('channel-composer');
    const content = box?.value.trim();
    if (!content || sending || !channel) return;
    const open = channel;
    sending = true;
    document.getElementById('channel-send')?.setAttribute('disabled', '');
    try {
        const created = open.kind === 'issue'
            ? await api.createComment(open.id, content)
            : await api.createDocumentComment(open.id, content);
        showMentionWarnings(created);
        box.value = '';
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

