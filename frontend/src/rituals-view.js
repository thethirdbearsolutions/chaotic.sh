/**
 * Rituals View module - Rituals management and ticket ritual actions (CHT-784)
 *
 * Extracted from app.js. Handles the rituals route, which opens the rituals
 * tabs in Project settings (CHT-2076), and ticket-level ritual actions
 * (attest, approve, complete).
 */

import { api } from './api.js';
import { escapeHtml, escapeAttr } from './utils.js';
import { showModal, closeModal, showToast, showApiError, showMentionWarnings } from './ui.js';
import { registerActions } from './event-delegation.js';
import { viewProjectSettings } from './projects.js';
import { loadLimboStatus, getLimboStatus, showLimboDetailsModal } from './sprints.js';
import { loadTicketRituals } from './issue-detail-view.js';
import { getCurrentProject, getCurrentView, setCurrentView, subscribe } from './state.js';
import { renderEmptyState, EMPTY_ICONS } from './empty-states.js';

// ========================================
// Rituals route (CHT-2076)
// ========================================
//
// Rituals have one home: the three rituals tabs in Project settings. The
// rituals route (/rituals, g r, the palette) opens them for the project the
// switcher shows. With All projects it shows a "pick a project" state, and
// picking one from the switcher finishes the trip.

// React to project changes while the rituals route is current (CHT-1083).
// Deferred so the switcher's own subscriber writes ?project= first and the
// redirect's replaceState leaves the settings address clean.
subscribe((key) => {
    if (key !== 'currentProject') return;
    if (getCurrentView() !== 'rituals') return;
    queueMicrotask(() => loadRitualsView());
});

/**
 * Open the current project's rituals in Project settings, replacing the
 * /rituals history entry so Back skips it. Once there, the current view is
 * Projects, as when settings is opened from Projects, so the switcher no
 * longer drives the page (PR #546 review I2).
 */
export async function loadRitualsView() {
    const projectId = getCurrentProject();
    if (projectId) {
        setCurrentView('projects');
        await viewProjectSettings(projectId, { tab: 'sprint-rituals', replace: true, onlyIfView: 'projects' });
        return;
    }
    const container = document.getElementById('rituals-content');
    if (container) container.innerHTML = renderEmptyState({
        icon: EMPTY_ICONS.projects,
        heading: 'Select a project',
        description: 'Rituals live in each project\'s settings. Pick a project in the sidebar switcher, or press P.',
    });
}

// ========================================
// Sprint ritual approval (limbo)
// ========================================

/**
 * Say why a sprint did not move on when its last ritual was answered
 * (CHT-2426), unless loading its status just now has moved it on. That
 * status is the current project's: another's says nothing about it.
 */
export function warnIfStillInLimbo(answered, projectId) {
    if (projectId === getCurrentProject() && getLimboStatus()?.in_limbo === false) return;
    showMentionWarnings(answered);
}

export async function approveRitual(ritualId, projectId, note = null) {
    try {
        const answered = await api.approveAttestation(ritualId, projectId, note);
        showToast('Ritual approved!', 'success');
        await loadLimboStatus();
        warnIfStillInLimbo(answered, projectId);
        showLimboDetailsModal();
    } catch (e) {
        showApiError('approve ritual', e);
    }
}

/**
 * The dialog behind every "Approve with a note…" (CHT-2359): the ticket,
 * the sprint dialog and the Inbox. `approve(note)` does the approval,
 * closes or replaces the dialog, and reports its own failure, leaving the
 * dialog open with what was typed. The note is optional here too: left
 * empty, this is a plain approval.
 */
export function showApproveWithNoteModal(ritualName, approve) {
    document.getElementById('modal-title').textContent = `Approve: ${ritualName}`;
    document.getElementById('modal-content').innerHTML = `
        <form id="approve-ritual-form">
            <div class="form-group">
                <label for="approve-ritual-note">Note (optional)</label>
                <textarea id="approve-ritual-note" maxlength="10000" aria-describedby="approve-ritual-help"
                    placeholder="Which option you pick, or anything to keep in mind"></textarea>
                <p class="form-help" id="approve-ritual-help">This approves it. Whoever asked gets your note in their inbox; an @mention in it notifies nobody else. To ask for changes first, send it back instead.</p>
            </div>
            <button type="submit" class="btn btn-primary">Approve</button>
        </form>
    `;
    const form = document.getElementById('approve-ritual-form');
    const textarea = document.getElementById('approve-ritual-note');
    const submit = form.querySelector('button[type="submit"]');
    textarea.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            submit.click();
        }
    });
    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        // One request at a time, as for a sign-off.
        if (submit.disabled) return;
        submit.disabled = true;
        try {
            await approve(textarea.value.trim() || null);
        } finally {
            submit.disabled = false;
        }
    });
    showModal();
    textarea.focus();
}

// ========================================
// Artifact binding (CHT-1359)
// ========================================

/**
 * The form field for a ritual's artifact: a document id or a URL the
 * attestation is bound to. Empty string for a ritual without one.
 */
export function renderArtifactField(artifact) {
    if (artifact === 'document') {
        return `
            <div class="form-group">
                <label for="ritual-artifact-document">Document id (required)</label>
                <input type="text" id="ritual-artifact-document" placeholder="The document you wrote for this ritual" required>
                <p class="form-help">Must be yours and written for this sprint or ticket.</p>
            </div>
        `;
    }
    if (artifact === 'url') {
        return `
            <div class="form-group">
                <label for="ritual-artifact-url">Link (required)</label>
                <input type="url" id="ritual-artifact-url" placeholder="https://..." required>
            </div>
        `;
    }
    return '';
}

/**
 * Read the artifact field back: `{ document_id }` / `{ url }`, null for a
 * ritual without an artifact, or undefined (after a toast) when required
 * and empty.
 */
export function readArtifactField(artifact) {
    if (artifact === 'document') {
        const value = (document.getElementById('ritual-artifact-document')?.value || '').trim();
        if (!value) {
            showToast('This ritual requires the document you wrote for it.', 'error');
            return undefined;
        }
        return { document_id: value };
    }
    if (artifact === 'url') {
        const value = (document.getElementById('ritual-artifact-url')?.value || '').trim();
        if (!value) {
            showToast('This ritual requires a link to the artifact.', 'error');
            return undefined;
        }
        return { url: value };
    }
    return null;
}

/**
 * Sign off on a sprint GATE ritual. `onCompleted`, when given, runs after
 * the sign-off instead of the limbo details dialog: the Inbox signs off
 * from here too (CHT-2032).
 */
export async function completeGateRitual(ritualId, projectId, ritualName, artifact = '', onCompleted = null, noteRequired = false, onFailed = null) {
    document.getElementById('modal-title').textContent = `Sign off: ${ritualName}`;
    document.getElementById('modal-content').innerHTML = `
        <form id="complete-gate-ritual-form">
            <div class="form-group">
                <label for="gate-note">Note${noteRequired ? ' (required)' : ''}</label>
                <textarea id="gate-note" placeholder="Describe what was done..." ${noteRequired ? 'required' : ''}></textarea>
            </div>
            ${renderArtifactField(artifact)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `;
    // Attach event listener programmatically to avoid XSS via inline handlers (CHT-166)
    document.getElementById('complete-gate-ritual-form').addEventListener('submit', (event) => {
        handleCompleteGateRitual(event, ritualId, projectId, artifact, onCompleted, ritualName, noteRequired, onFailed);
    });
    showModal();
}

async function handleCompleteGateRitual(event, ritualId, projectId, artifact = '', onCompleted = null, ritualName = '', noteRequired = false, onFailed = null) {
    event.preventDefault();
    const note = document.getElementById('gate-note').value.trim();
    // As for a ticket gate (CHT-2203, PR #616 independent review M5).
    if (noteRequired && !note) {
        showToast('This sign-off needs a note.', 'error');
        document.getElementById('gate-note').focus();
        return false;
    }
    const bound = readArtifactField(artifact);
    if (bound === undefined) return false;

    // One request at a time, as for a ticket gate (PR #617 review I2).
    const submit = event.target?.querySelector?.('button[type="submit"]');
    if (submit?.disabled) return false;
    if (submit) submit.disabled = true;
    let answered;
    try {
        answered = await api.completeGateRitual(ritualId, projectId, note || null, bound);
    } catch (e) {
        if (submit) submit.disabled = false;
        showApiError('complete gate ritual', e);
        // Somebody took it since the limbo dialog was drawn (CHT-2631).
        if (e?.detail?.error_code === 'ritual_held') await loadLimboStatus();
        if (onFailed) onFailed();
        return false;
    }
    // Signed off: what follows only refreshes the page, so a failure here
    // is not reported as a failed sign-off (PR #617 review M2).
    try {
        showToast(ritualName ? `Signed off on ${ritualName}.` : 'Signed off.', 'success');
        await loadLimboStatus();
        warnIfStillInLimbo(answered, projectId);
        if (onCompleted) {
            closeModal();
            await onCompleted();
            return false;
        }

        const ls = getLimboStatus();
        if (ls && !ls.in_limbo) {
            closeModal();
            showToast('Limbo cleared! Next sprint is now active.', 'success');
        } else {
            showLimboDetailsModal();
        }
    } catch (e) {
        console.error('Failed to refresh after a sign-off:', e);
    }
    return false;
}

// ========================================
// Ticket-level ritual actions
// ========================================

/**
 * Render the action buttons for a ticket ritual based on its state.
 */
export function renderTicketRitualActions(ritual, issueId) {
    // Already attested and approved
    if (ritual.attestation && ritual.attestation.approved_at) {
        return '<span class="text-success">Completed</span>';
    }

    // Attested but awaiting approval. One that has become a gate since takes
    // Complete instead, below (CHT-2670).
    if (ritual.attestation && ritual.approval_mode !== 'gate') {
        return `
            <span class="text-warning">Awaiting approval</span>
            <button class="btn btn-small btn-primary" data-action="approve-ticket-ritual" data-ritual-id="${escapeAttr(ritual.id)}" data-issue-id="${escapeAttr(issueId)}">Approve</button>
            <button class="btn btn-small btn-secondary" data-action="approve-ticket-ritual-note" data-ritual-id="${escapeAttr(ritual.id)}" data-issue-id="${escapeAttr(issueId)}" data-ritual-name="${escapeAttr(ritual.name)}">Approve with a note…</button>
            <button class="btn btn-small btn-secondary" data-action="reject-ticket-ritual" data-ritual-id="${escapeAttr(ritual.id)}" data-issue-id="${escapeAttr(issueId)}" data-ritual-name="${escapeAttr(ritual.name)}">Reject</button>
        `;
    }

    const artifact = escapeAttr(ritual.artifact || '');

    // Not attested - GATE mode requires human completion
    if (ritual.approval_mode === 'gate') {
        const complete = `<button class="btn btn-small btn-primary" data-action="complete-ticket-ritual" data-ritual-id="${escapeAttr(ritual.id)}" data-issue-id="${escapeAttr(issueId)}" data-ritual-name="${escapeAttr(ritual.name)}" data-ritual-artifact="${artifact}" data-ritual-note-required="${ritual.note_required ? '1' : ''}">Complete</button>`;
        // CHT-1606: a gate request can be sent back too, unless it already
        // was and the requester has not asked again (the server refuses a
        // reject when nobody is waiting on the gate, and says so).
        const outstanding = ritual.last_rejection && !ritual.last_rejection.superseded_at;
        if (outstanding) return complete;
        return `${complete}
            <button class="btn btn-small btn-secondary" data-action="reject-ticket-ritual" data-ritual-id="${escapeAttr(ritual.id)}" data-issue-id="${escapeAttr(issueId)}" data-ritual-name="${escapeAttr(ritual.name)}" title="Send the gate request back with a reason">Reject</button>`;
    }

    // AUTO or REVIEW mode - agent can attest. A note or an artifact needs
    // the modal; without either, one click attests.
    if (ritual.note_required || ritual.artifact) {
        return `<button class="btn btn-small btn-secondary" data-action="attest-ticket-ritual-modal" data-ritual-id="${escapeAttr(ritual.id)}" data-issue-id="${escapeAttr(issueId)}" data-ritual-name="${escapeAttr(ritual.name)}" data-ritual-prompt="${escapeAttr(ritual.prompt || '')}" data-ritual-artifact="${artifact}" data-ritual-note-required="${ritual.note_required ? '1' : ''}">Attest</button>`;
    }
    return `<button class="btn btn-small btn-secondary" data-action="attest-ticket-ritual" data-ritual-id="${escapeAttr(ritual.id)}" data-issue-id="${escapeAttr(issueId)}">Attest</button>`;
}

export function showAttestTicketRitualModal(ritualId, issueId, ritualName, ritualPrompt, artifact = '', noteRequired = true) {
    document.getElementById('modal-title').textContent = `Attest: ${ritualName}`;
    document.getElementById('modal-content').innerHTML = `
        <form id="attest-ticket-ritual-form">
            ${ritualPrompt ? `<p class="ritual-prompt-hint">${escapeHtml(ritualPrompt)}</p>` : ''}
            <div class="form-group">
                <label for="attest-ritual-note">Note (${noteRequired ? 'required' : 'optional'})</label>
                <textarea id="attest-ritual-note" placeholder="Describe what was done..." ${noteRequired ? 'required' : ''}></textarea>
            </div>
            ${renderArtifactField(artifact)}
            <button type="submit" class="btn btn-primary">Attest</button>
        </form>
    `;
    document.getElementById('attest-ticket-ritual-form').addEventListener('submit', (event) => {
        handleAttestTicketRitual(event, ritualId, issueId, artifact, noteRequired);
    });
    showModal();
}

async function handleAttestTicketRitual(event, ritualId, issueId, artifact = '', noteRequired = true) {
    event.preventDefault();
    const note = document.getElementById('attest-ritual-note').value.trim();
    if (noteRequired && !note) {
        showToast('A note is required for this attestation.', 'error');
        return false;
    }
    const bound = readArtifactField(artifact);
    if (bound === undefined) return false;
    try {
        const answered = await api.attestTicketRitual(ritualId, issueId, note || null, bound);
        showToast('Ritual attested!', 'success');
        showMentionWarnings(answered);
        closeModal();
        await loadTicketRituals(issueId);
    } catch (e) {
        showApiError('attest ticket ritual', e);
    }
    return false;
}

export async function attestTicketRitual(ritualId, issueId) {
    try {
        const answered = await api.attestTicketRitual(ritualId, issueId);
        showToast('Ritual attested!', 'success');
        showMentionWarnings(answered);
        await loadTicketRituals(issueId);
    } catch (e) {
        showApiError('attest ticket ritual', e);
    }
}

/** `withNote` is the "Approve with a note…" dialog, which closes once approved. */
export async function approveTicketRitual(ritualId, issueId, note = null, { withNote = false } = {}) {
    try {
        const answered = await api.approveTicketRitual(ritualId, issueId, note);
        showToast('Ritual approved!', 'success');
        showMentionWarnings(answered);
        if (withNote) closeModal();
        await loadTicketRituals(issueId);
    } catch (e) {
        showApiError('approve ticket ritual', e);
    }
}

/**
 * The rejection a human has not seen answered yet (CHT-1606): shown on a
 * pending ritual so the attester reads why before trying again.
 */
export function renderOutstandingRejection(rejection) {
    if (!rejection || rejection.superseded_at) return '';
    const who = escapeHtml(rejection.rejected_by_name || 'Someone');
    return `<div class="ticket-ritual-rejection"><strong>Rejected by ${who}:</strong> ${escapeHtml(rejection.note || '')}</div>`;
}

/**
 * Reject a ticket's GATE request or REVIEW attestation with a required
 * reason (CHT-1606). `onRejected` reloads whichever view opened it.
 */
export function showRejectTicketRitualModal(ritualId, issueId, ritualName, onRejected = null) {
    document.getElementById('modal-title').textContent = `Reject: ${ritualName}`;
    document.getElementById('modal-content').innerHTML = `
        <form id="reject-ticket-ritual-form">
            <p class="ritual-prompt-hint">The gate stays pending and the ticket does not move. The attester is told why and can try again.</p>
            <div class="form-group">
                <label for="reject-ritual-note">Reason (required)</label>
                <textarea id="reject-ritual-note" placeholder="What has to change before this can pass?" required></textarea>
            </div>
            <button type="submit" class="btn btn-danger">Reject</button>
        </form>
    `;
    document.getElementById('reject-ticket-ritual-form').addEventListener('submit', (event) => {
        handleRejectTicketRitual(event, ritualId, issueId, ritualName, onRejected);
    });
    showModal();
}

export async function handleRejectTicketRitual(event, ritualId, issueId, ritualName, onRejected = null) {
    event.preventDefault();
    const note = document.getElementById('reject-ritual-note').value.trim();
    if (!note) {
        showToast('A rejection needs a reason.', 'error');
        return false;
    }
    // One request at a time, as for a sign-off; the Inbox also reads the
    // disabled button as the reader's own action running (CHT-1942).
    const submit = event.target?.querySelector?.('button[type="submit"]');
    if (submit?.disabled) return false;
    if (submit) submit.disabled = true;
    try {
        await api.rejectTicketRitual(ritualId, issueId, note);
        showToast(`"${ritualName}" rejected. The attester has been told why.`, 'success');
        closeModal();
        if (onRejected) await onRejected();
    } catch (e) {
        showApiError('reject ritual', e);
    } finally {
        if (submit) submit.disabled = false;
    }
    return false;
}

export function showCompleteTicketRitualModal(ritualId, issueId, ritualName, artifact = '', onCompleted = null, noteRequired = false, onFailed = null) {
    document.getElementById('modal-title').textContent = `Sign off: ${ritualName}`;
    document.getElementById('modal-content').innerHTML = `
        <form id="complete-ticket-ritual-form">
            <div class="form-group">
                <label for="ticket-ritual-note">Note${noteRequired ? ' (required)' : ''}</label>
                <textarea id="ticket-ritual-note" placeholder="Describe what was done..." ${noteRequired ? 'required' : ''}></textarea>
            </div>
            ${renderArtifactField(artifact)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `;
    // Attach event listener programmatically to avoid XSS via inline handlers (CHT-166)
    document.getElementById('complete-ticket-ritual-form').addEventListener('submit', (event) => {
        handleCompleteTicketRitual(event, ritualId, issueId, artifact, onCompleted, noteRequired, onFailed);
    });
    showModal();
}

/**
 * `onCompleted`, when given, replaces the ticket view's reload: the
 * Inbox signs off from here too (CHT-2031) and must not paint ticket
 * detail state behind itself. `onFailed` runs after a refused sign-off,
 * so the Inbox can show the gate as it now stands.
 */
async function handleCompleteTicketRitual(event, ritualId, issueId, artifact = '', onCompleted = null, noteRequired = false, onFailed = null) {
    event.preventDefault();
    const note = document.getElementById('ticket-ritual-note').value.trim();
    // The browser's `required` check counts spaces as text, and the server
    // then refuses the note as missing (CHT-2203).
    if (noteRequired && !note) {
        showToast('This sign-off needs a note.', 'error');
        document.getElementById('ticket-ritual-note').focus();
        return false;
    }
    const bound = readArtifactField(artifact);
    if (bound === undefined) return false;

    // One request at a time: a second click would sign off twice
    // (PR #616 independent review I2).
    const submit = event.target?.querySelector?.('button[type="submit"]');
    if (submit?.disabled) return false;
    if (submit) submit.disabled = true;
    let answered;
    try {
        answered = await api.completeTicketGateRitual(ritualId, issueId, note || null, bound);
    } catch (e) {
        if (submit) submit.disabled = false;
        showApiError('complete ticket ritual', e);
        if (onFailed) onFailed();
        return false;
    }
    // Signed off: a failed refresh below is not a failed sign-off (M2).
    showToast('Signed off.', 'success');
    showMentionWarnings(answered);
    closeModal();
    try {
        if (onCompleted) await onCompleted();
        else await loadTicketRituals(issueId);
    } catch (e) {
        console.error('Failed to refresh after a sign-off:', e);
    }
    return false;
}

// Register delegated event handlers
registerActions({
    'approve-ticket-ritual': (_event, data) => {
        approveTicketRitual(data.ritualId, data.issueId);
    },
    'approve-ticket-ritual-note': (_event, data) => {
        showApproveWithNoteModal(data.ritualName, note =>
            approveTicketRitual(data.ritualId, data.issueId, note, { withNote: true }));
    },
    'reject-ticket-ritual': (_event, data) => {
        showRejectTicketRitualModal(
            data.ritualId, data.issueId, data.ritualName, () => loadTicketRituals(data.issueId),
        );
    },
    'complete-ticket-ritual': (_event, data) => {
        // Every ticket gate's Sign off button says whether its note is
        // required (PR #616 independent review I1); sprints.js does the
        // same for the limbo dialog's Complete.
        showCompleteTicketRitualModal(data.ritualId, data.issueId, data.ritualName, data.ritualArtifact || '', null, data.ritualNoteRequired === '1');
    },
    'attest-ticket-ritual-modal': (_event, data) => {
        showAttestTicketRitualModal(
            data.ritualId, data.issueId, data.ritualName, data.ritualPrompt,
            data.ritualArtifact || '', data.ritualNoteRequired !== '',
        );
    },
    'attest-ticket-ritual': (_event, data) => {
        attestTicketRitual(data.ritualId, data.issueId);
    },
});
