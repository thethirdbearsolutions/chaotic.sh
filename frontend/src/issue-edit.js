/**
 * Issue Edit module - Edit issue modal and delete (CHT-1035)
 *
 * Extracted from app.js to decouple issue editing logic from the main application module.
 */

import { handleCloseFollowups } from './epic-prompt.js';
import { api } from './api.js';
import { showModal, closeModal, showToast, showApiError, showMentionWarnings, setModalDraftKeeps } from './ui.js';
import { escapeHtml, escapeAttr, formatIssueType } from './utils.js';
import { getEstimateOptions, loadProjects, ZERO_ESTIMATE_HINT, formatEstimate } from './projects.js';
import { viewIssue, syncDescriptionDraftBadge } from './issue-detail-view.js';
import { navigateTo } from './router.js';
import { loadIssues } from './issues-view.js';
import { registerActions } from './event-delegation.js';
import { fieldShown, typeIsSet } from './hidden-fields.js';
import { getDescriptionDraft, setDescriptionDraft, getDescriptionDraftBase } from './storage.js';

/**
 * A field the team hides (CHT-2790): its value, read-only, when the ticket
 * has one; nothing when it hasn't.
 */
function readOnlyField(label, text) {
    if (text == null) return '';
    const id = `edit-issue-readonly-${label.toLowerCase()}`;
    return `
                <div class="form-group" role="group" aria-labelledby="${id}">
                    <span class="form-label" id="${id}">${escapeHtml(label)}</span>
                    <span class="property-value-static">${escapeHtml(text)}</span>
                </div>`;
}

export async function showEditIssueModal(issueId) {
    try {
        const issue = await api.getIssue(issueId);
        const projectSprints = await api.getSprints(issue.project_id);

        const estimateOptions = getEstimateOptions(issue.project_id);

        const estimateSelectOptions = estimateOptions.map(opt => `
            <option value="${opt.value === null ? '' : opt.value}" ${issue.estimate === opt.value ? 'selected' : ''}${opt.value === 0 ? ` title="${escapeAttr(ZERO_ESTIMATE_HINT)}"` : ''}>${escapeHtml(opt.label)}</option>
        `).join('');

        document.getElementById('modal-title').textContent = 'Edit Issue';
        document.getElementById('modal-content').innerHTML = `
            <form data-action="update-issue" data-issue-id="${escapeAttr(issueId)}">
                <div class="form-group">
                    <label for="edit-issue-title">Title</label>
                    <input type="text" id="edit-issue-title" value="${escapeAttr(issue.title)}" required>
                </div>
                <div class="form-group">
                    <label for="edit-issue-description">Description</label>
                    <div id="edit-issue-description-draft-warning" class="description-draft-warning hidden"></div>
                    <textarea id="edit-issue-description">${escapeHtml(issue.description || '')}</textarea>
                </div>
                <div class="form-group">
                    <label for="edit-issue-status">Status</label>
                    <select id="edit-issue-status" data-original="${escapeAttr(issue.status)}">
                        <option value="backlog" ${issue.status === 'backlog' ? 'selected' : ''}>Backlog</option>
                        <option value="todo" ${issue.status === 'todo' ? 'selected' : ''}>Todo</option>
                        <option value="in_progress" ${issue.status === 'in_progress' ? 'selected' : ''}>In Progress</option>
                        <option value="in_review" ${issue.status === 'in_review' ? 'selected' : ''}>In Review</option>
                        <option value="done" ${issue.status === 'done' ? 'selected' : ''}>Done</option>
                        <option value="canceled" ${issue.status === 'canceled' ? 'selected' : ''}>Canceled</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="edit-issue-priority">Priority</label>
                    <select id="edit-issue-priority">
                        <option value="no_priority" ${issue.priority === 'no_priority' ? 'selected' : ''}>No Priority</option>
                        <option value="low" ${issue.priority === 'low' ? 'selected' : ''}>Low</option>
                        <option value="medium" ${issue.priority === 'medium' ? 'selected' : ''}>Medium</option>
                        <option value="high" ${issue.priority === 'high' ? 'selected' : ''}>High</option>
                        <option value="urgent" ${issue.priority === 'urgent' ? 'selected' : ''}>Urgent</option>
                    </select>
                </div>
                ${fieldShown('issue_type') ? `
                <div class="form-group">
                    <label for="edit-issue-type">Type</label>
                    <select id="edit-issue-type">
                        <option value="task" ${issue.issue_type === 'task' ? 'selected' : ''}>Task</option>
                        <option value="bug" ${issue.issue_type === 'bug' ? 'selected' : ''}>Bug</option>
                        <option value="feature" ${issue.issue_type === 'feature' ? 'selected' : ''}>Feature</option>
                        <option value="chore" ${issue.issue_type === 'chore' ? 'selected' : ''}>Chore</option>
                        <option value="docs" ${issue.issue_type === 'docs' ? 'selected' : ''}>Docs</option>
                        <option value="tech_debt" ${issue.issue_type === 'tech_debt' ? 'selected' : ''}>Tech Debt</option>
                        <option value="refactor" ${issue.issue_type === 'refactor' ? 'selected' : ''}>Refactor</option>
                        <option value="epic" ${issue.issue_type === 'epic' ? 'selected' : ''}>Epic</option>
                    </select>
                </div>
                ` : readOnlyField('Type', typeIsSet(issue.issue_type) ? formatIssueType(issue.issue_type) : null)}
                ${fieldShown('estimate') ? `
                <div class="form-group">
                    <label for="edit-issue-estimate">Estimate</label>
                    <select id="edit-issue-estimate">
                        ${estimateSelectOptions}
                    </select>
                </div>
                ` : readOnlyField('Estimate', issue.estimate != null ? formatEstimate(issue.estimate, issue.project_id) : null)}
                <div class="form-group">
                    <label for="edit-issue-sprint">Sprint</label>
                    <select id="edit-issue-sprint">
                        <option value="">No Sprint</option>
                        ${projectSprints.filter(s => s.status !== 'completed').map(s => `
                            <option value="${s.id}" ${issue.sprint_id === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>
                        `).join('')}
                    </select>
                </div>
                <button type="submit" class="btn btn-primary">Update Issue</button>
            </form>
        `;
        showModal();

        // Draft persistence for the description field only (CHT-1214),
        // sharing the inline editor's storage slot. Restore policy differs
        // from the inline editor on purpose — see the DRAFT POLICY block in
        // storage.js (the single source of truth): the modal only prefills a
        // draft whose basedOn matches the live server description, and never
        // silently. A stale/legacy draft is NOT loaded here, because a user
        // opening this modal to edit an unrelated field (title, status)
        // would otherwise commit a forgotten week-old draft with zero signal
        // (PR #209 review finding 1). The stored draft is left untouched.
        const descEl = document.getElementById('edit-issue-description');
        if (descEl) {
            const draft = getDescriptionDraft(issueId);
            // A stale or legacy draft left unloaded keeps the draft slot to
            // itself until the user reviews it on the issue page (CHT-2162):
            // typing here would otherwise overwrite it with the first
            // keystroke, and typing back to the saved text would delete it.
            // The description is read-only meanwhile, so nothing typed here
            // can be lost on close either (PR #577 review I1).
            let keepStaleDraft = false;
            const serverDescription = issue.description || '';
            if (draft && draft === serverDescription) {
                // Nothing left to review: the draft is the live text
                // (PR #577 re-review N2).
                setDescriptionDraft(issueId, null);
                syncDescriptionDraftBadge(issueId);
            } else if (draft) {
                const base = getDescriptionDraftBase(issueId);
                const warnEl = document.getElementById('edit-issue-description-draft-warning');
                if (base !== null && base === serverDescription) {
                    descEl.value = draft;
                    if (warnEl) {
                        warnEl.textContent = 'Restored your unsaved description draft.';
                        warnEl.classList.remove('hidden');
                    }
                } else {
                    keepStaleDraft = true;
                    descEl.readOnly = true;
                    descEl.classList.add('field-locked');
                    if (warnEl) {
                        descEl.setAttribute('aria-describedby', warnEl.id);
                        warnEl.textContent = 'You have an unsaved description draft that was not written against the current description. Review it in the description editor on the issue page; until then the description can\'t be edited here. Other fields can.';
                        warnEl.classList.remove('hidden');
                    }
                }
            }
            // Typing in the description saves a draft, unless a stale one
            // holds the field read-only (CHT-1488, PR #595 re-review).
            if (!keepStaleDraft) setModalDraftKeeps('the description');
            descEl.addEventListener('input', () => {
                if (keepStaleDraft) return;
                const val = descEl.value;
                if (val !== (issue.description || '')) {
                    setDescriptionDraft(issueId, val, issue.description || '');
                } else {
                    setDescriptionDraft(issueId, null);
                }
                // The issue page behind the modal shows the same draft
                // (CHT-1235).
                syncDescriptionDraftBadge(issueId);
            });
        }
    } catch (e) {
        showApiError('load issue', e);
    }
}

export async function handleUpdateIssue(event, issueId) {
    try {
        const titleEl = document.getElementById('edit-issue-title');
        const descEl = document.getElementById('edit-issue-description');
        const statusEl = document.getElementById('edit-issue-status');
        const priorityEl = document.getElementById('edit-issue-priority');
        const typeEl = document.getElementById('edit-issue-type');
        const estimateEl = document.getElementById('edit-issue-estimate');
        const sprintEl = document.getElementById('edit-issue-sprint');

        if (!titleEl || !statusEl || !priorityEl) {
            throw new Error('Required form fields not found');
        }

        const data = {
            title: titleEl.value,
            description: descEl ? descEl.value : '',
            priority: priorityEl.value,
            sprint_id: sprintEl && sprintEl.value ? sprintEl.value : null,
        };
        // A field the team hides has no control and is left as it is (CHT-2790).
        if (typeEl) data.issue_type = typeEl.value;
        if (estimateEl) data.estimate = estimateEl.value ? parseInt(estimateEl.value) : null;

        // Status only when the user changed it: a form opened before a
        // derived epic status moved would otherwise put it back and pin
        // it (CHT-1901).
        if (!statusEl.dataset.original || statusEl.value !== statusEl.dataset.original) {
            data.status = statusEl.value;
        }
        const updated = await api.updateIssue(issueId, data);
        // Clear the draft only when this save actually committed it — a save
        // that never loaded a stale draft (finding 1's no-prefill path) must
        // not delete the draft the warning just told the user to review.
        if (getDescriptionDraft(issueId) === data.description) {
            setDescriptionDraft(issueId, null);
        }
        closeModal();
        await viewIssue(issueId);
        showToast('Issue updated!', 'success');
        showMentionWarnings(updated);
        handleCloseFollowups(updated);
    } catch (e) {
        showApiError('update issue', e);
    }
}

export async function deleteIssue(issueId) {
    if (!confirm('Are you sure you want to delete this issue?')) return;

    try {
        await api.deleteIssue(issueId);
        await loadIssues();
        await loadProjects();
        navigateTo('issues');
        showToast('Issue deleted!', 'success');
    } catch (e) {
        showApiError('delete issue', e);
    }
}

// Register delegated event handlers
registerActions({
    'update-issue': (event, data) => {
        handleUpdateIssue(event, data.issueId);
    },
});
