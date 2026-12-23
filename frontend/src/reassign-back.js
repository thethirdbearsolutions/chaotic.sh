/**
 * "Reassign back to ___": hand a ticket back to whoever assigned it to
 * you, with a comment saying why (CHT-2029). The Inbox and the issue page
 * (CHT-2145) share the dialog and the request here.
 */

import { api } from './api.js';
import { escapeHtml } from './utils.js';
import { showModal, closeModal, isModalOpen, showApiError, showMentionWarnings } from './ui.js';

// key (an inbox entry's id, or an issue's) -> the comment already posted
// for a reassign whose PATCH then failed. Retrying with the same text
// reassigns without posting it twice.
const commentPosted = new Map();

export function postedComment(key) {
    return commentPosted.get(key) || '';
}

export function forgetPostedComment(key) {
    commentPosted.delete(key);
}

export function resetReassignBack() {
    commentPosted.clear();
}

/**
 * Who gave you this ticket: the person to hand it back to, or null when
 * nobody did (you took it yourself, or it is not yours) or it is closed.
 * @param {Object} issue
 * @param {Array} activities - the issue's activity, newest first
 * @param {string} me - the viewer's user id
 * @param {boolean} [truncated] - older activity was not loaded
 * @returns {{id: string, name: string}|null}
 */
export function assignedToMeBy(issue, activities, me, truncated = false) {
    if (!me || issue?.assignee_id !== me) return null;
    if (issue.status === 'done' || issue.status === 'canceled') return null;
    const last = (activities || []).find(a => a.activity_type === 'assigned' || a.activity_type === 'unassigned');
    if (last) {
        if (last.activity_type !== 'assigned' || last.new_value !== me) return null;
        if (!last.user_id || last.user_id === me) return null;
        return { id: last.user_id, name: last.user_name || 'sender' };
    }
    // Never reassigned: whoever created it gave it to you.
    if (truncated || !issue.creator_id || issue.creator_id === me) return null;
    return { id: issue.creator_id, name: issue.creator_name || 'sender' };
}

/**
 * Post the comment, then reassign: the ticket never changes hands without
 * its reason. Resolves true once it is reassigned; a failure is shown and
 * resolves false.
 * @param {{key: string, issueId: string, ref: string, userId: string, back: string, text: string}} target
 */
export async function commentAndReassign({ key, issueId, ref, userId, back, text }) {
    if (commentPosted.get(key) !== text) {
        let created;
        try {
            created = await api.createComment(issueId, text);
        } catch (e) {
            showApiError(`comment on ${ref}`, e);
            return false;
        }
        commentPosted.set(key, text);
        // @handles in the comment that reached nobody (CHT-1743)
        showMentionWarnings(created);
    }
    try {
        await api.updateIssue(issueId, { assignee_id: userId });
    } catch (e) {
        showApiError(`reassign ${ref} back to ${back}`, e);
        return false;
    }
    commentPosted.delete(key);
    return true;
}

/**
 * Open the dialog. The comment is required: a ticket coming back with no
 * word about why leaves the person who gets it guessing.
 * @param {Object} options
 * @param {string} options.key - see commentPosted
 * @param {string} options.ref - the ticket's identifier
 * @param {string} options.back - who gets it back
 * @param {string} [options.draft] - text to start from
 * @param {() => boolean} [options.stillThere] - false: say nothing more, close
 * @param {(comment: string) => Promise<boolean>} options.submit
 * @param {(ours: boolean) => void} [options.done] - reassigned; `ours` if
 *   this dialog was still open, and is now closed
 * @param {() => boolean} [options.moot] - after a failure: nothing to retry
 * @param {() => void} [options.settled] - after any answer
 */
export function openReassignBackDialog({ key, ref, back, draft = '', stillThere, submit: send, done, moot, settled }) {
    // Already posted, by a reassign that failed after it: shown again so a
    // retry reassigns without a second comment.
    const posted = postedComment(key);
    const help = posted
        ? `Already posted on ${escapeHtml(ref)}. Submitting reassigns it to ${escapeHtml(back)} without posting it again, unless you change it.`
        : `Posted on ${escapeHtml(ref)} before it is reassigned, so ${escapeHtml(back)} knows why.`;
    document.getElementById('modal-title').textContent = `Reassign ${ref} back to ${back}`;
    document.getElementById('modal-content').innerHTML = `
        <form id="inbox-reassign-form" class="inbox-reassign-form" novalidate>
            <div class="form-group">
                <label for="inbox-reassign-comment">Comment for ${escapeHtml(back)}</label>
                <textarea id="inbox-reassign-comment" rows="4" required
                    aria-describedby="inbox-reassign-help"
                    placeholder="Why is this coming back, and what should happen next?">${escapeHtml(posted || draft)}</textarea>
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
