/**
 * "Reassign back to ___": hand a ticket back to whoever assigned it to
 * you, with a comment saying why (CHT-2029). The Inbox and the issue page
 * (CHT-2145) share the dialog and the request here.
 */

import { api } from './api.js';
import { escapeHtml, escapeAttr, formatTimeAgo } from './utils.js';
import { renderCommentContent } from './rich-text.js';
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

// How long before the assignment the question can have been posted: asking
// and assigning can be two steps, in either order.
const ASKED_BEFORE_MS = 10 * 60 * 1000;

/**
 * What they are asking you (CHT-2146): the newest comment from whoever gave
 * you the ticket, posted with the assignment or since. Null when they gave
 * it to you without a word.
 * @param {{id: string, since: string|undefined}|null} giver - assignedToMeBy's
 * @param {Array} comments - oldest first
 */
export function askWith(giver, comments) {
    if (!giver) return null;
    const from = Date.parse(giver.since) - ASKED_BEFORE_MS;
    return (comments || []).findLast(c => c.author_id === giver.id && !(Date.parse(c.created_at) < from)) || null;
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

/**
 * The question, above the description, with the way to answer it: in the
 * conversation it can be a long way down, below everything it sums up.
 */
export function renderAsk(issue, giver, ask) {
    const name = escapeHtml(giver.name);
    return `
        <section class="ticket-gate you ticket-ask" aria-labelledby="ticket-ask-who">
            <div class="ticket-gate-kicker" id="ticket-ask-who">Waiting on you<span class="ticket-gate-when"> · ${name}, ${formatTimeAgo(ask.created_at)}</span></div>
            <div class="ticket-gate-note comment-content markdown-body">${renderCommentContent(ask.content).trim()}</div>
            <div class="ticket-gate-actions">
                ${reassignBackButton(issue, giver, { label: `Answer and reassign to ${name}`, className: 'btn btn-primary' })}
            </div>
        </section>`;
}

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
 * @param {() => Promise<boolean>} [target.check] - asked before anything is
 *   sent; false stops it, and says why itself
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
        if (check && !await check()) return null;
        if (postedComment(issueId, userId, since) !== text) {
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
 * @param {() => boolean} [options.stillThere] - false: say nothing more, close
 * @param {(comment: string) => Promise<boolean>} options.submit
 * @param {(ours: boolean) => void} [options.done] - reassigned; `ours` if
 *   this dialog was still open, and is now closed
 * @param {() => boolean} [options.moot] - after a failure: nothing to retry
 * @param {() => void} [options.settled] - after any answer
 */
export function openReassignBackDialog({ issueId, userId, since, ref, back, draft = '', stillThere, submit: send, done, moot, settled }) {
    // Already posted, by a reassign that failed after it: shown again so a
    // retry reassigns without a second comment. Something newer in your own
    // comment box comes first: you must see what is about to be sent.
    const posted = postedComment(issueId, userId, since);
    const start = draft.trim() || posted;
    const help = posted && start === posted
        ? `Already posted on ${escapeHtml(ref)}. Submitting reassigns it to ${escapeHtml(back)} without posting it again, unless you change it.`
        : `Posted on ${escapeHtml(ref)} before it is reassigned, so ${escapeHtml(back)} knows why.`;
    document.getElementById('modal-title').textContent = `Reassign ${ref} back to ${back}`;
    document.getElementById('modal-content').innerHTML = `
        <form id="inbox-reassign-form" class="inbox-reassign-form" novalidate>
            <div class="form-group">
                <label for="inbox-reassign-comment">Comment for ${escapeHtml(back)}</label>
                <textarea id="inbox-reassign-comment" rows="4" required
                    aria-describedby="inbox-reassign-help"
                    placeholder="Why is this coming back, and what should happen next?">${escapeHtml(start)}</textarea>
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
