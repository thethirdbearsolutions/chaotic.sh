/**
 * "Reassign back to ___": hand a ticket back to whoever assigned it to
 * you, with a comment saying why (CHT-2029). The Inbox and the issue page
 * (CHT-2145) share the dialog and the request here.
 */

import { api } from './api.js';
import { escapeHtml, escapeAttr, formatTimeAgo } from './utils.js';
import { renderCommentContent } from './rich-text.js';
import { registerActions } from './event-delegation.js';
import { showModal, closeModal, isModalOpen, showApiError, showMentionWarnings, showToast } from './ui.js';

// issue and person -> the comment already posted for a reassign whose PATCH
// then failed. Retrying with the same text reassigns without posting it
// twice, from either place.
const commentPosted = new Map();
// Issues being handed back now: a second go would post the comment again.
const inFlight = new Set();

const keyOf = (issueId, userId) => `${issueId} ${userId}`;

/**
 * The comment a failed reassign left on the ticket, if it still belongs to
 * this assignment: one from before they last gave it to you answered
 * something else.
 */
function postedComment(issueId, userId, since) {
    const posted = commentPosted.get(keyOf(issueId, userId));
    if (!posted) return '';
    if (Date.parse(posted.at) < Date.parse(since)) return '';
    return posted.text;
}

export function forgetPostedComment(issueId, userId) {
    commentPosted.delete(keyOf(issueId, userId));
}

export function resetReassignBack() {
    commentPosted.clear();
    inFlight.clear();
}

/**
 * Who gave you this ticket: the person to hand it back to, or null when
 * nobody did (you took it yourself, or it is not yours) or it is closed.
 * @param {Object} issue
 * @param {Array} activities - the issue's activity, newest first
 * @param {string} me - the viewer's user id
 * @param {boolean} [truncated] - older activity was not loaded
 * @returns {{id: string, name: string, since: string|undefined}|null} since: when
 */
export function assignedToMeBy(issue, activities, me, truncated = false) {
    if (!me || issue?.assignee_id !== me) return null;
    if (issue.status === 'done' || issue.status === 'canceled') return null;
    const last = (activities || []).find(a => a.activity_type === 'assigned' || a.activity_type === 'unassigned');
    if (last) {
        if (last.activity_type !== 'assigned' || last.new_value !== me) return null;
        if (!last.user_id || last.user_id === me) return null;
        return { id: last.user_id, name: last.user_name || 'sender', since: last.created_at };
    }
    // Never reassigned: whoever created it gave it to you.
    if (truncated || !issue.creator_id || issue.creator_id === me) return null;
    return { id: issue.creator_id, name: issue.creator_name || 'sender', since: undefined };
}

// The question can come a little before the assignment or after it: asking
// and assigning can be two steps, in either order.
const ASKED_WITHIN_MS = 10 * 60 * 1000;

/**
 * From when an issue's comments can matter to askWith, as an ISO time.
 * @param {{since: string|undefined}} giver
 * @param {{created_at: string}} issue
 */
export function askedFrom(giver, issue) {
    return new Date(Date.parse(giver.since || issue.created_at) - ASKED_WITHIN_MS).toISOString();
}

/**
 * What they are asking you (CHT-2146): the comment that came with the
 * assignment, whoever gave you the ticket having posted it within a few
 * minutes. What they say later ("thanks", a progress note) does not take
 * its place. Null when they gave it to you without a word, or you have
 * commented since: you may well have answered.
 * @param {{id: string, since: string|undefined}|null} giver - assignedToMeBy's
 * @param {Object} issue
 * @param {Array} comments
 * @param {string} me - the viewer's user id
 */
export function askWith(giver, issue, comments, me) {
    if (!giver) return null;
    const at = Date.parse(giver.since || issue.created_at);
    const time = (c) => Date.parse(c.created_at);
    const mine = (comments || []).filter(c => c.author_id === me).map(time);
    // What you answered before they gave it to you belongs to an earlier round.
    const from = Math.max(at - ASKED_WITHIN_MS, ...mine.filter(t => t < at));
    const ask = (comments || [])
        .filter(c => c.author_id === giver.id && time(c) >= from && time(c) <= at + ASKED_WITHIN_MS)
        .sort((a, b) => Math.abs(time(a) - at) - Math.abs(time(b) - at))[0];
    // Only then: "thanks" after your answer is not the question.
    return ask && !mine.some(t => t > time(ask)) ? ask : null;
}

// How much of an issue's activity is loaded (newest first). The endpoint
// defaults to 50, which dropped older events once comments and attestations
// went into the ticket's one stream (PR #527 review I1).
export const ACTIVITY_PAGE = 500;
// The most comments the server gives from a point in time on.
export const COMMENTS_SINCE_MAX = 1000;

/**
 * The `check` for commentAndReassign: a ticket can change hands, or be
 * closed, while you write.
 * @param {Object} target
 * @param {string} target.issueId
 * @param {string} target.ref - the ticket's identifier
 * @param {string} target.userId - who gets it back
 * @param {string} target.me - the viewer's user id
 * @param {boolean} posted - an earlier try put this comment on the ticket
 * @param {() => string} [keep] - puts the text somewhere when nothing is
 *   sent, and answers the sentence that says where
 * @returns {Promise<boolean|'done'>} still yours, and open; false says so
 *   itself; 'done' when an earlier try reassigned it and its answer was lost
 */
export async function stillWaitingOnMe({ issueId, ref, userId, me }, posted, keep = () => '') {
    const now = await api.getIssue(issueId);
    if (posted && now.assignee_id === userId) return 'done';
    const mine = now.assignee_id === me && now.status !== 'done' && now.status !== 'canceled';
    if (!mine) {
        showToast(posted
            ? `${ref} is no longer waiting on you, so it was not reassigned. Your comment is on it.`
            : `${ref} is no longer waiting on you, so ${commentPosted.has(keyOf(issueId, userId)) ? 'your changed comment was not sent' : 'nothing was sent'}.${keep()}`, 'warning');
    }
    return mine;
}

/**
 * What whoever gave you this ticket is asking you, for a place that has
 * not loaded the ticket (the Inbox, CHT-2398): the same rule as its page.
 * @param {string} issueId
 * @param {string} me - the viewer's user id
 * @returns {Promise<{giver: Object, ask: Object, at: string}|null>} at: when they gave it to you
 */
export async function findAsk(issueId, me) {
    const [issue, activities] = await Promise.all([
        api.getIssue(issueId), api.getActivities(issueId, 0, ACTIVITY_PAGE),
    ]);
    const giver = assignedToMeBy(issue, activities, me, activities.length >= ACTIVITY_PAGE);
    if (!giver) return null;
    let comments = await api.getCommentsPage(issueId, { since: askedFrom(giver, issue), limit: COMMENTS_SINCE_MAX });
    // Past that many your answer may be among the newest.
    if (comments.length >= COMMENTS_SINCE_MAX) comments = [...comments, ...await api.getComments(issueId, COMMENTS_SINCE_MAX)];
    const ask = askWith(giver, issue, comments, me);
    return ask && { giver, ask, at: giver.since || issue.created_at };
}

function reassignBackButton(issue, giver, { label, className }) {
    return `<button type="button" class="${className} reassign-back-btn" data-action="reassign-issue-back"
        data-issue-id="${escapeAttr(issue.id)}" data-identifier="${escapeAttr(issue.identifier)}"
        data-user-id="${escapeAttr(giver.id)}" data-user-name="${escapeAttr(giver.name)}" data-since="${escapeAttr(giver.since || '')}">${label}</button>`;
}

/** The button alone, beside the assignee, when nothing was asked. */
export function renderReassignBack(issue, giver) {
    return reassignBackButton(issue, giver, {
        label: `Reassign back to ${escapeHtml(giver.name)}`, className: 'btn btn-secondary btn-small',
    });
}

export const wasEdited = (ask) => Date.parse(ask.updated_at) - Date.parse(ask.created_at) > 1000;

/**
 * The question, above the description, with the way to answer it: in the
 * conversation it can be a long way down, below everything it sums up.
 */
export function renderAsk(issue, giver, ask) {
    const name = escapeHtml(giver.name);
    // A one-word answer agrees to whatever it says now.
    const edited = wasEdited(ask) ? ', edited' : '';
    return `
        <section class="ticket-gate you ticket-ask${ask.id === expandedAsk ? ' is-expanded' : ''}" data-comment-id="${escapeAttr(ask.id)}" aria-labelledby="ticket-ask-who">
            <h2 class="ticket-gate-kicker" id="ticket-ask-who">${name} asks you<span class="ticket-gate-when"> · ${formatTimeAgo(ask.created_at)}${edited}</span></h2>
            <div class="ticket-gate-note comment-content markdown-body">${renderCommentContent(ask.content).trim()}</div>
            <button type="button" class="ticket-gate-text-btn accent ticket-ask-more" data-action="expand-ask">Show all</button>
            <div class="ticket-gate-actions">
                ${reassignBackButton(issue, giver, { label: `Answer and reassign to ${name}`, className: 'btn btn-primary' })}
            </div>
        </section>`;
}

// The question shown whole, by comment id, kept when the page is redrawn.
let expandedAsk = null;

/** Offer "Show all" when the question on the page is cut off. */
export function fitAsk() {
    const section = document.querySelector('.ticket-ask');
    const note = section?.querySelector('.ticket-gate-note');
    if (!note) return;
    const fit = () => section.classList.toggle('is-cut', note.scrollHeight > note.clientHeight + 1);
    fit();
    // A picture has no height until it arrives.
    note.addEventListener('load', fit, true);
}

registerActions({
    'expand-ask': (event, _data, target) => {
        if (event.type !== 'click') return;
        const section = target.closest('.ticket-ask');
        expandedAsk = section.dataset.commentId;
        section.classList.add('is-expanded');
        section.querySelector('.reassign-back-btn')?.focus({ preventScroll: true });
    },
});

/**
 * Post the comment, then reassign: the ticket never changes hands without
 * its reason. Resolves to the reassigned issue; a failure is shown and
 * resolves to null.
 * @param {Object} target
 * @param {string} target.issueId
 * @param {string} target.ref - the ticket's identifier
 * @param {string} target.userId - who gets it back
 * @param {string} target.back - their name
 * @param {string} target.text - the comment
 * @param {string} [target.since] - when they gave it to you
 * @param {(posted: boolean) => Promise<boolean|'done'>} [target.check] -
 *   asked before anything is sent; false stops it, and says why itself;
 *   'done' when there is nothing left to send
 * @param {() => void} [target.onPosted] - the comment is on the ticket
 */
export async function commentAndReassign({ issueId, ref, userId, back, text, since, check, onPosted }) {
    if (inFlight.has(issueId)) {
        showToast(`${ref} is already being reassigned`, 'warning');
        return null;
    }
    inFlight.add(issueId);
    const reassigning = `reassign ${ref} back to ${back}`;
    let doing = reassigning;
    try {
        const posted = postedComment(issueId, userId, since) === text;
        const go = check ? await check(posted) : true;
        if (!go) return null;
        if (go === 'done') {
            onPosted?.();
            forgetPostedComment(issueId, userId);
            return {};
        }
        if (!posted) {
            doing = `comment on ${ref}`;
            const created = await api.createComment(issueId, text);
            doing = reassigning;
            commentPosted.set(keyOf(issueId, userId), { text, at: created?.created_at });
            // @handles in the comment that reached nobody (CHT-1743)
            showMentionWarnings(created);
        }
        onPosted?.();
        const updated = await api.updateIssue(issueId, { assignee_id: userId });
        forgetPostedComment(issueId, userId);
        return updated || {};
    } catch (e) {
        showApiError(doing, e);
        return null;
    } finally {
        inFlight.delete(issueId);
    }
}

/**
 * Open the dialog. The comment is required: a ticket coming back with no
 * word about why leaves the person who gets it guessing.
 * @param {Object} options
 * @param {string} options.issueId
 * @param {string} options.userId - who gets it back
 * @param {string} [options.since] - when they gave it to you
 * @param {string} options.ref - the ticket's identifier
 * @param {string} options.back - their name
 * @param {string} [options.draft] - text to start from
 * @param {Element|null} [options.question] - what they asked, shown again here
 * @param {() => boolean} [options.stillThere] - false: say nothing more, close
 * @param {(comment: string) => Promise<boolean>} options.submit
 * @param {(ours: boolean) => void} [options.done] - reassigned; `ours` if
 *   this dialog was still open, and is now closed
 * @param {() => boolean} [options.moot] - after a failure: nothing to retry
 * @param {() => void} [options.settled] - after any answer
 */
export function openReassignBackDialog({ issueId, userId, since, ref, back, draft = '', question = null, stillThere, submit: send, done, moot, settled }) {
    // Already posted, by a reassign that failed after it: shown again so a
    // retry reassigns without a second comment. Something newer in your own
    // comment box comes first: you must see what is about to be sent.
    const posted = postedComment(issueId, userId, since);
    const start = draft.trim() || posted;
    const help = posted && start === posted
        ? `Already posted on ${escapeHtml(ref)}. Submitting reassigns it to ${escapeHtml(back)} without posting it again, unless you change it.`
        : question
            ? `Posted on ${escapeHtml(ref)}, which then goes back to ${escapeHtml(back)}.`
            : `Posted on ${escapeHtml(ref)} before it is reassigned, so ${escapeHtml(back)} knows why.`;
    document.getElementById('modal-title').textContent = question ? `Answer ${back} on ${ref}` : `Reassign ${ref} back to ${back}`;
    document.getElementById('modal-content').innerHTML = `
        <form id="inbox-reassign-form" class="inbox-reassign-form" novalidate>
            ${question ? `<div class="reassign-question comment-content markdown-body" tabindex="0" role="region" aria-label="What ${escapeAttr(back)} asked"></div>` : ''}
            <div class="form-group">
                <label for="inbox-reassign-comment">Comment for ${escapeHtml(back)}</label>
                <textarea id="inbox-reassign-comment" rows="4" required
                    aria-describedby="inbox-reassign-help"
                    placeholder="${question ? 'Your answer' : 'Why is this coming back, and what should happen next?'}">${escapeHtml(start)}</textarea>
                <p class="form-help" id="inbox-reassign-help">${help}</p>
                <p class="form-error hidden" id="inbox-reassign-error" role="alert">Add a comment first.</p>
            </div>
            <div class="inbox-reassign-actions">
                <button type="button" class="btn btn-secondary" data-action="close-inbox-reassign">Cancel</button>
                <button type="submit" class="btn btn-primary" id="inbox-reassign-submit">Comment and reassign</button>
            </div>
        </form>
    `;
    const form = document.getElementById('inbox-reassign-form');
    // As it was when you opened this: an answer is to what you read.
    if (question) form.querySelector('.reassign-question').append(...question.cloneNode(true).childNodes);
    const textarea = document.getElementById('inbox-reassign-comment');
    const error = document.getElementById('inbox-reassign-error');
    textarea.addEventListener('input', () => {
        if (textarea.value.trim()) error.classList.add('hidden');
    });
    textarea.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true }));
        }
    });
    // Ctrl/Cmd+Enter submits even while the button is disabled, so the
    // dialog keeps its own flag.
    let submitting = false;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (submitting) return;
        if (stillThere && !stillThere()) {
            if (form.isConnected) closeModal();
            return;
        }
        const comment = textarea.value.trim();
        if (!comment) {
            error.classList.remove('hidden');
            textarea.focus();
            return;
        }
        const button = document.getElementById('inbox-reassign-submit');
        submitting = true;
        if (button) button.disabled = true;
        const ok = await send(comment);
        submitting = false;
        // Close only our own dialog: it may have been dismissed mid-flight
        // and another modal opened in its place.
        const ours = form.isConnected && isModalOpen();
        if (ok) {
            if (ours) closeModal();
            done?.(ours);
        } else if (moot?.()) {
            if (ours) closeModal();
        } else if (button && button.isConnected) {
            button.disabled = false;
        }
        settled?.();
    });
    showModal();
}
