/**
 * Issue Creation module - Create issue and sub-issue modals (CHT-1034)
 *
 * Extracted from app.js to decouple issue creation logic from the main application module.
 */

import { getCreateIssueLabelIds, setCreateIssueLabelIds, updateCreateIssueLabelsLabel, renderCreateIssueLabelDropdown, positionDropdown, renderAssigneeOptions, setupDropdownKeys } from './inline-dropdown.js';
import { getCreateIssueDraft, setCreateIssueDraft, clearCreateIssueDraft } from './storage.js';
import { api } from './api.js';
import { getProjects, getEstimateOptions, ZERO_ESTIMATE_HINT } from './projects.js';
import { getCurrentView, getLabels, setLabels, getCurrentTeam, getCurrentProject } from './state.js';
import { showModal, closeModal, showToast, showApiError, showMentionWarnings, closeAllDropdowns, registerDropdownClickOutside, markModalDirty, clearModalDirty, setModalDraftKeeps } from './ui.js';
import { viewIssue } from './issue-detail-view.js';
import { loadIssues } from './issues-view.js';
import { loadMyIssues } from './dashboard.js';
import { getStatusIcon, getPriorityIcon } from './issue-list.js';
import { formatStatus, formatPriority, formatIssueType, escapeHtml, escapeAttr } from './utils.js';
import { getAssigneeOptionList } from './assignees.js';
import { registerActions } from './event-delegation.js';
import { BOARD_STATUSES, PRIORITY_OPTIONS } from './constants.js';
import { enhanceSelect } from './select-picker.js';
import { fieldShown } from './hidden-fields.js';
import { refreshAttachments } from './attachments.js';
import { renderAttachChip, renderNewIssueFiles, setupNewIssueFiles, submittingNewIssueFiles, sendNewIssueFiles, createdMessage } from './new-issue-files.js';

const ISSUE_TEMPLATES = [
    {
        id: 'none',
        label: 'No template',
        title: '',
        description: '',
    },
    {
        id: 'bug',
        label: 'Bug report',
        title: 'Bug: ',
        description: `## Summary

## Steps to Reproduce
1.
2.
3.

## Expected Behavior

## Actual Behavior

## Environment
-

## Notes
`,
    },
    {
        id: 'feature',
        label: 'Feature request',
        title: 'Feature: ',
        description: `## Problem

## Proposed Solution

## Alternatives Considered

## Acceptance Criteria
-
`,
    },
    {
        id: 'task',
        label: 'Task',
        title: 'Task: ',
        description: `## Goal

## Plan
-

## Notes
`,
    },
];

const CHIP_ICON = {
    labels: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12.99V3h9.99l7.6 7.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>',
    assignee: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>',
    estimate: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    sprint: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>',
};

const CHIP_DEFAULTS = { status: 'backlog', priority: 'no_priority', type: 'task' };

/** The type's dot, coloured as on the issue page's Type (CHT-2023). */
function typeDot(type) {
    const tone = type === 'bug' ? ' is-over' : (type === 'feature' || type === 'epic' ? ' is-accent' : '');
    return `<span class="state-dot${tone}" aria-hidden="true"></span>`;
}

/**
 * The property chips, the same row for an issue and a sub-issue. All of
 * them are up front (CHT-1770); `more` is what follows them in the row.
 */
function renderCreateChips({ sprint = false, more = '' } = {}) {
    const chip = (type, icon, label) => `
                    <button type="button" class="toolbar-btn" id="create-issue-${type}-btn" data-action="toggle-create-dropdown" data-dropdown-type="${type}">
                        ${icon}
                        <span id="create-issue-${type}-label">${label}</span>
                    </button>`;
    return `${renderNewIssueFiles()}
            <div class="create-issue-toolbar">
                <div class="toolbar-buttons">
                    ${chip('status', getStatusIcon('backlog'), 'Backlog')}
                    ${chip('priority', getPriorityIcon('no_priority'), 'Priority')}
                    ${fieldShown('issue_type') ? chip('type', typeDot('task'), 'Task') : ''}
                    ${fieldShown('labels') ? chip('labels', CHIP_ICON.labels, 'Labels') : ''}
                    ${chip('assignee', CHIP_ICON.assignee, 'Assignee')}
                    ${fieldShown('estimate') ? chip('estimate', CHIP_ICON.estimate, 'Estimate') : ''}
                    ${sprint ? chip('sprint', CHIP_ICON.sprint, 'Sprint') : ''}
                    ${renderAttachChip()}
                    ${more}
                </div>
            </div>`;
}

/**
 * What the disclosure holds: the template and the due date, each unless
 * the team hides it (CHT-2790). Both hidden, there is no disclosure.
 */
function moreOptions() {
    return [fieldShown('templates') && 'template', fieldShown('due_date') && 'due date'].filter(Boolean);
}

function moreOptionsToggle() {
    const parts = moreOptions();
    if (!parts.length) return '';
    const text = parts.join(' and ');
    return `
                    <button type="button" class="more-options-toggle" id="more-options-toggle" data-action="toggle-create-options" aria-expanded="false" aria-controls="create-issue-options-panel">
                        ${text[0].toUpperCase()}${text.slice(1)}
                        <svg class="chevron-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>`;
}

function moreOptionsPanel() {
    if (!moreOptions().length) return '';
    return `
            <div class="create-issue-options collapsed" id="create-issue-options-panel" inert>
                <div class="create-issue-options-content">
                    ${fieldShown('templates') ? `
                    <div class="create-issue-option">
                        <label for="create-issue-template">Template</label>
                        <select id="create-issue-template" aria-label="Template" data-action="apply-template">
                            ${ISSUE_TEMPLATES.map(t => `<option value="${t.id}">${t.label}</option>`).join('')}
                        </select>
                    </div>` : ''}
                    ${fieldShown('due_date') ? `
                    <div class="create-issue-option">
                        <label for="create-issue-due-date">Due date</label>
                        <input type="date" id="create-issue-due-date">
                    </div>` : ''}
                </div>
            </div>`;
}

const SUBMIT_KEYS = () => `${/Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl'}+Enter`;

/**
 * Cmd/Ctrl+Enter anywhere in the dialog presses its main button, once.
 * keyboard.js does this for every dialog, but there the browser also clicks
 * a focused button: from "Create & new" that made two issues. Handling the
 * key here first, and preventing the click, makes one.
 */
function submitOnCmdEnter() {
    const dialog = document.querySelector('#modal-content .create-issue-modal');
    dialog?.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey) || e.isComposing) return;
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) dialog.querySelector('.create-issue-footer .btn-primary')?.click();
    });
}

export function showCreateIssueModal(preselectedProjectId = null) {
    const projectId = preselectedProjectId || getCurrentProject() || '';
    setCreateIssueLabelIds([]);

    const projectOptions = getProjects().map(p => `
        <option value="${escapeAttr(p.id)}" data-hint="${escapeAttr(p.key || '')}" ${p.id === projectId ? 'selected' : ''}>${escapeHtml(p.name)}</option>
    `).join('');

    document.getElementById('modal-title').textContent = 'New issue';
    document.getElementById('modal-content').innerHTML = `
        <div class="create-issue-modal">
            <div class="create-issue-header">
                <select id="create-issue-project" class="project-select" data-picker aria-label="Project" data-action="update-create-project">
                    <option value="">Select project</option>
                    ${projectOptions}
                </select>
                <span class="create-issue-breadcrumb">› New issue</span>
            </div>
            <div class="create-issue-body">
                <input type="text" id="create-issue-title" class="create-issue-title-input" placeholder="Issue title" aria-label="Issue title" autofocus>
                <textarea id="create-issue-description" class="create-issue-description-input" placeholder="Add description…" aria-label="Description" rows="5"></textarea>
            </div>
            <!-- Only template and due date stay behind the disclosure (CHT-1770). -->
            ${renderCreateChips({ sprint: true, more: moreOptionsToggle() })}
            ${moreOptionsPanel()}
            <div class="create-issue-footer">
                <button type="button" id="btn-create-and-new" class="btn btn-secondary" data-action="create-issue-and-new" title="Create it and keep this dialog open for another">Create &amp; new</button>
                <button type="button" id="btn-create-issue" class="btn btn-primary" data-action="create-issue-submit" title="Create issue (${SUBMIT_KEYS()})">Create issue</button>
            </div>
            <input type="hidden" id="create-issue-status" value="backlog">
            <input type="hidden" id="create-issue-priority" value="no_priority">
            <input type="hidden" id="create-issue-type" value="task">
            <input type="hidden" id="create-issue-assignee" value="">
            <input type="hidden" id="create-issue-estimate" value="">
            <input type="hidden" id="create-issue-sprint" value="">
        </div>
    `;
    // The same searchable picker as the sidebar's project switcher, not the
    // browser's own dropdown (CHT-2119).
    enhanceSelect(document.getElementById('create-issue-project'));
    const template = document.getElementById('create-issue-template');
    if (template) enhanceSelect(template);
    showModal();
    submitOnCmdEnter();
    setupNewIssueFiles();
    updateCreateIssueLabelsLabel();

    // Restore draft title/description if available (CHT-1041)
    setModalDraftKeeps('the title and description');
    const titleInput = document.getElementById('create-issue-title');
    const descInput = document.getElementById('create-issue-description');
    const draft = getCreateIssueDraft();
    if (draft.title) titleInput.value = draft.title;
    if (draft.description) descInput.value = draft.description;
    // Save drafts on input
    titleInput.addEventListener('input', () => {
        setCreateIssueDraft(titleInput.value, descInput.value);
    });
    descInput.addEventListener('input', () => {
        setCreateIssueDraft(titleInput.value, descInput.value);
    });

    titleInput.focus();
}

export function toggleCreateIssueOptions() {
    const panel = document.getElementById('create-issue-options-panel');
    const toggle = document.getElementById('more-options-toggle');
    if (panel && toggle) {
        const collapsed = panel.classList.toggle('collapsed');
        toggle.classList.toggle('expanded');
        // A collapsed panel's fields are out of the Tab order (CHT-1770 review L3)
        panel.toggleAttribute('inert', collapsed);
        toggle.setAttribute('aria-expanded', String(!collapsed));
    }
}

export function applyIssueTemplate(templateId) {
    const template = ISSUE_TEMPLATES.find(t => t.id === templateId);
    if (!template) return;
    const titleInput = document.getElementById('create-issue-title');
    const descriptionInput = document.getElementById('create-issue-description');
    if (titleInput && template.title !== undefined) {
        titleInput.value = template.title;
    }
    if (descriptionInput && template.description !== undefined) {
        descriptionInput.value = template.description;
    }
}

export function showCreateSubIssueModal(parentId, projectId) {
    const project = getProjects().find(p => p.id === projectId);
    setCreateIssueLabelIds([]);

    document.getElementById('modal-title').textContent = 'New sub-issue';
    document.getElementById('modal-content').innerHTML = `
        <div class="create-issue-modal">
            <div class="create-issue-header">
                <span class="project-name">${project ? escapeHtml(project.name) : 'Project'}</span>
                <span class="create-issue-breadcrumb">› New sub-issue</span>
            </div>
            <div class="create-issue-body">
                <input type="text" id="create-issue-title" class="create-issue-title-input" placeholder="Sub-issue title" aria-label="Sub-issue title" autofocus>
                <textarea id="create-issue-description" class="create-issue-description-input" placeholder="Add description…" aria-label="Description" rows="5"></textarea>
            </div>
            ${renderCreateChips()}
            <div class="create-issue-footer">
                <button type="button" class="btn btn-primary" data-action="create-sub-issue-submit" data-parent-id="${escapeAttr(parentId)}" data-project-id="${escapeAttr(projectId)}" title="Create sub-issue (${SUBMIT_KEYS()})">Create sub-issue</button>
            </div>
            <input type="hidden" id="create-issue-status" value="backlog">
            <input type="hidden" id="create-issue-priority" value="no_priority">
            <input type="hidden" id="create-issue-type" value="task">
            <input type="hidden" id="create-issue-assignee" value="">
            <input type="hidden" id="create-issue-estimate" value="">
        </div>
    `;
    showModal();
    submitOnCmdEnter();
    setupNewIssueFiles();
    updateCreateIssueLabelsLabel();
    document.getElementById('create-issue-title').focus();
}

export async function handleCreateSubIssue(parentId, projectId) {
    const title = document.getElementById('create-issue-title').value.trim();
    const description = document.getElementById('create-issue-description').value.trim();
    const status = document.getElementById('create-issue-status').value;
    const priority = document.getElementById('create-issue-priority').value;
    const issueType = document.getElementById('create-issue-type').value || 'task';
    const assigneeId = document.getElementById('create-issue-assignee').value || null;
    const estimateValue = document.getElementById('create-issue-estimate').value;
    const estimate = estimateValue ? parseInt(estimateValue) : null;

    if (!title) {
        showToast('Please enter a title', 'error');
        return;
    }

    const submit = document.querySelector('.create-issue-footer .btn-primary');
    if (submit) submit.disabled = true;
    const dialog = submittingNewIssueFiles();
    const labelIds = getCreateIssueLabelIds();
    try {
        await dialog.ready();
        const issue = await api.createIssue(projectId, {
            title,
            description: description || null,
            status,
            priority,
            issue_type: issueType,
            assignee_id: assigneeId,
            estimate,
            label_ids: labelIds,
            parent_id: parentId
        });

        const files = await dialog.take();
        showToast(createdMessage(`sub-issue ${issue.identifier}`, files), 'success');
        showMentionWarnings(issue);
        sendNewIssueFiles(issue, files);
        // Another dialog opened meanwhile stays, with the page behind it.
        if (dialog.isReplaced()) return;
        closeModal();
        viewIssue(parentId);
    } catch (e) {
        showApiError('create sub-issue', e);
    } finally {
        dialog.done();
        if (submit) submit.disabled = false;
    }
}

export async function toggleCreateIssueDropdown(type, event, anchorEl) {
    closeAllDropdowns();

    const btn = anchorEl || event.currentTarget;
    const rect = btn.getBoundingClientRect();

    const dropdown = document.createElement('div');
    dropdown.className = 'inline-dropdown dropdown-positioning';
    dropdown.style.animation = 'none';

    if (type === 'status') {
        const currentStatus = document.getElementById('create-issue-status').value;
        dropdown.innerHTML = `
            <div class="dropdown-header">Status</div>
            ${BOARD_STATUSES.map(status => `
                <button class="dropdown-option ${status === currentStatus ? 'selected' : ''}" data-action="set-create-field" data-field="status" data-value="${status}" data-label="${escapeAttr(formatStatus(status))}">
                    ${getStatusIcon(status)}
                    <span>${formatStatus(status)}</span>
                </button>
            `).join('')}
        `;
    } else if (type === 'priority') {
        const currentPriority = document.getElementById('create-issue-priority').value;
        dropdown.innerHTML = `
            <div class="dropdown-header">Priority</div>
            ${PRIORITY_OPTIONS.map(priority => `
                <button class="dropdown-option ${priority === currentPriority ? 'selected' : ''}" data-action="set-create-field" data-field="priority" data-value="${priority}" data-label="${escapeAttr(formatPriority(priority))}">
                    ${getPriorityIcon(priority)}
                    <span>${formatPriority(priority)}</span>
                </button>
            `).join('')}
        `;
    } else if (type === 'type') {
        const currentType = document.getElementById('create-issue-type').value;
        dropdown.innerHTML = `
            <div class="dropdown-header">Type</div>
            ${['task', 'bug', 'feature', 'chore', 'docs', 'tech_debt', 'refactor', 'epic'].map(issueType => `
                <button class="dropdown-option ${issueType === currentType ? 'selected' : ''}" data-action="set-create-field" data-field="type" data-value="${issueType}" data-label="${escapeAttr(formatIssueType(issueType))}">
                    ${typeDot(issueType)}
                    <span>${formatIssueType(issueType)}</span>
                </button>
            `).join('')}
        `;
    } else if (type === 'labels') {
        if (!getCurrentTeam()) {
            dropdown.innerHTML = `<div class="dropdown-header">Select a team first</div>`;
        } else {
            let labels = getLabels();
            let labelsLoadFailed = false;
            if (labels.length === 0) {
                try {
                    labels = await api.getLabels(getCurrentTeam().id);
                    setLabels(labels);
                } catch (e) {
                    // CHT-1224: was console.error-only, then fell through to
                    // render against the still-empty labels array — identical
                    // UI to a team that has genuinely never created a label.
                    console.error('Failed to load labels:', e);
                    labelsLoadFailed = true;
                }
            }
            renderCreateIssueLabelDropdown(dropdown, { failed: labelsLoadFailed });

            document.body.appendChild(dropdown);
            positionDropdown(dropdown, rect);
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    dropdown.classList.remove('dropdown-positioning');
                });
            });
            registerDropdownClickOutside(dropdown, { multiSelect: true });
            return;
        }
    } else if (type === 'assignee') {
        const currentAssignee = document.getElementById('create-issue-assignee').value;
        const assigneeOptions = getAssigneeOptionList({ keepId: currentAssignee, toAssign: true });
        dropdown.innerHTML = `
            <div class="dropdown-header">Assignee</div>
            ${renderAssigneeOptions(assigneeOptions, (id, name) => `data-action="set-create-field" data-field="assignee" data-value="${escapeAttr(id || '')}" data-label="${escapeAttr(id ? name : 'Assignee')}"`, currentAssignee)}
        `;
    } else if (type === 'estimate') {
        const currentEstimate = document.getElementById('create-issue-estimate').value;
        const projectId = document.getElementById('create-issue-project')?.value;
        const estimateOptions = getEstimateOptions(projectId);
        dropdown.innerHTML = `
            <div class="dropdown-header">Estimate</div>
            ${estimateOptions.map(est => {
                const strValue = est.value === null ? '' : String(est.value);
                return `
                <button class="dropdown-option ${strValue === currentEstimate ? 'selected' : ''}${est.value === 0 ? ' dropdown-option-zero-estimate' : ''}" data-action="set-create-field" data-field="estimate" data-value="${escapeAttr(strValue)}" data-label="${escapeAttr(est.value !== null ? est.label : 'Estimate')}"${est.value === 0 ? ` title="${escapeAttr(ZERO_ESTIMATE_HINT)}"` : ''}>
                    <span>${escapeHtml(est.label)}</span>
                </button>
            `}).join('')}
        `;
    } else if (type === 'sprint') {
        const currentSprintId = document.getElementById('create-issue-sprint').value;
        const projectId = document.getElementById('create-issue-project')?.value;
        if (!projectId) {
            dropdown.innerHTML = `<div class="dropdown-header">Select a project first</div>`;
        } else {
            // On the page while it loads, so that whatever closes a menu (a
            // click elsewhere, another menu, closing the dialog) ends this one.
            dropdown.innerHTML = '<div class="dropdown-header">Sprint</div><div class="dropdown-empty">Loading…</div>';
            showCreateIssueDropdown(dropdown, rect);
            const from = document.activeElement;
            try {
                const projectSprints = await api.getSprints(projectId);
                const available = projectSprints.filter(s => s.status !== 'completed');
                dropdown.innerHTML = `
                    <div class="dropdown-header">Sprint</div>
                    <button class="dropdown-option ${!currentSprintId ? 'selected' : ''}" data-action="set-create-field" data-field="sprint" data-value="" data-label="Sprint">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                        <span>No Sprint</span>
                    </button>
                    ${available.map(sprint => `
                        <button class="dropdown-option ${sprint.id === currentSprintId ? 'selected' : ''}" data-action="set-create-field" data-field="sprint" data-value="${escapeAttr(sprint.id)}" data-label="${escapeAttr(sprint.name)}">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                            <span>${escapeHtml(sprint.name)}${sprint.status === 'active' ? ' (Active)' : ''}</span>
                        </button>
                    `).join('')}
                `;
            } catch {
                dropdown.innerHTML = `<div class="dropdown-header">Failed to load sprints</div>`;
            }
            if (!dropdown.isConnected) return;
            // You moved on with the keyboard: don't take the focus back.
            if (![from, btn, document.body].includes(document.activeElement)) {
                closeAllDropdowns();
                return;
            }
        }
    }

    if (dropdown.isConnected) positionDropdown(dropdown, rect);
    else showCreateIssueDropdown(dropdown, rect);
    // Same keys as the menus on the issue page (CHT-2373). Escape and Tab
    // are caught here, before the dialog's own handling of them: focus goes
    // back to the chip, and Tab goes on from there.
    dropdown.addEventListener('keydown', (e) => {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            // In a menu this picks, like Enter. Pressed again, on the chip,
            // it creates the issue; at once, it would send the old value.
            e.preventDefault();
            e.stopPropagation();
            const search = e.target.closest('[data-dropdown-search]');
            if (!search) e.target.closest('.dropdown-option')?.click();
            else if (search.value.trim()) dropdown.querySelector('.dropdown-option[data-action]:not([hidden])')?.click();
            return;
        }
        if (e.key !== 'Escape' && e.key !== 'Tab') return;
        closeAllDropdowns();
        btn.focus();
        if (e.key === 'Escape') e.stopPropagation();
    });
    setupDropdownKeys(dropdown);
}

function showCreateIssueDropdown(dropdown, rect) {
    document.body.appendChild(dropdown);
    positionDropdown(dropdown, rect);
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            dropdown.classList.remove('dropdown-positioning');
        });
    });
    registerDropdownClickOutside(dropdown, { ignore: dropdown.querySelector('[data-dropdown-search]') });
}

export function updateCreateIssueProject() {
    const sprintInput = document.getElementById('create-issue-sprint');
    const sprintLabel = document.getElementById('create-issue-sprint-label');
    if (sprintInput) sprintInput.value = '';
    if (sprintLabel) {
        sprintLabel.textContent = 'Sprint';
        const chip = sprintLabel.closest('.toolbar-btn');
        chip?.classList.remove('is-set');
        chip?.removeAttribute('title');
    }
}

export function setCreateIssueField(field, value, label) {
    document.getElementById(`create-issue-${field}`).value = value;
    // A field the team hides has no chip to label (CHT-2790).
    const chipLabel = document.getElementById(`create-issue-${field}-label`);
    if (chipLabel) chipLabel.textContent = label;
    // Hidden inputs can't be diffed against their defaults, so tell the
    // modal it now holds a choice Escape shouldn't throw away (CHT-1231).
    markModalDirty();

    const safeLabel = escapeHtml(label);
    // Find the chip by what it edits, inside the create modal, not by its
    // position among every .toolbar-btn on the page (CHT-1770 review N5)
    const chip = document.querySelector(
        `.create-issue-modal .toolbar-btn[data-action="toggle-create-dropdown"][data-dropdown-type="${field}"]`);
    if (field === 'status') {
        if (chip) chip.innerHTML = `${getStatusIcon(value)}<span id="create-issue-status-label">${safeLabel}</span>`;
    } else if (field === 'priority') {
        if (chip) chip.innerHTML = `${getPriorityIcon(value)}<span id="create-issue-priority-label">${safeLabel}</span>`;
    } else if (field === 'type') {
        const btn = document.getElementById('create-issue-type-btn');
        if (btn) {
            btn.innerHTML = `${typeDot(value)}<span id="create-issue-type-label">${safeLabel}</span>`;
        }
    }

    // A chip holding a choice reads as text; an empty one, or one still at
    // what a new issue starts with, stays muted.
    const isSet = Boolean(value) && value !== CHIP_DEFAULTS[field];
    chip?.classList.toggle('is-set', isSet);
    // Long names are cut off in the chip: the tooltip has them whole.
    if (isSet) chip?.setAttribute('title', label);
    else chip?.removeAttribute('title');

    closeAllDropdowns();
    // The chosen option had focus and is gone with the dropdown; put focus
    // back on the toolbar button that opened it rather than on <body>
    // (CHT-1231).
    chip?.focus();
}

async function submitCreateIssue({ keepOpen = false } = {}) {
    const projectId = document.getElementById('create-issue-project').value;
    const title = document.getElementById('create-issue-title').value.trim();
    const description = document.getElementById('create-issue-description').value.trim();
    const status = document.getElementById('create-issue-status').value;
    const priority = document.getElementById('create-issue-priority').value;
    const issueType = document.getElementById('create-issue-type').value || 'task';
    const assigneeId = document.getElementById('create-issue-assignee').value || null;
    const estimateValue = document.getElementById('create-issue-estimate').value;
    const estimate = estimateValue ? parseInt(estimateValue) : null;
    const sprintId = document.getElementById('create-issue-sprint')?.value || null;
    const dueDateValue = document.getElementById('create-issue-due-date')?.value;
    const dueDate = dueDateValue ? new Date(`${dueDateValue}T00:00:00Z`).toISOString() : null;

    if (!projectId) {
        showToast('Please select a project', 'error');
        return;
    }
    if (!title) {
        showToast('Please enter a title', 'error');
        return;
    }

    const btnCreate = document.getElementById('btn-create-issue');
    const btnCreateAndNew = document.getElementById('btn-create-and-new');
    if (btnCreate) btnCreate.disabled = true;
    if (btnCreateAndNew) btnCreateAndNew.disabled = true;
    const dialog = submittingNewIssueFiles();
    const labelIds = getCreateIssueLabelIds();

    try {
        await dialog.ready();
        const issue = await api.createIssue(projectId, {
            title,
            description: description || null,
            status,
            priority,
            issue_type: issueType,
            assignee_id: assigneeId,
            estimate,
            sprint_id: sprintId,
            label_ids: labelIds,
            due_date: dueDate
        });

        const files = await dialog.take();
        showToast(createdMessage(issue.identifier, files), 'success');
        showMentionWarnings(issue);
        const sent = sendNewIssueFiles(issue, files);

        if (getCurrentView() === 'issues') {
            loadIssues();
        } else if (getCurrentView() === 'my-issues') {
            loadMyIssues();
        }

        // Another dialog opened meanwhile stays, with its text and draft.
        if (dialog.isReplaced()) return;
        clearCreateIssueDraft();
        if (keepOpen && dialog.isOpen()) {
            document.getElementById('create-issue-title').value = '';
            document.getElementById('create-issue-description').value = '';
            // The form is reset for the next issue; what it held was just
            // saved, so Escape may close it again (CHT-1231).
            clearModalDirty();
            document.getElementById('create-issue-title').focus();
        } else if (!keepOpen) {
            closeModal();
            const shown = viewIssue(issue.id);
            // The page may have asked for its list before the last file was
            // in: ask again once both are done.
            if (files.length) Promise.allSettled([shown, sent]).then(() => refreshAttachments(issue.id));
        }
    } catch (e) {
        showApiError('create issue', e);
    } finally {
        dialog.done();
        if (btnCreate) btnCreate.disabled = false;
        if (btnCreateAndNew) btnCreateAndNew.disabled = false;
    }
}

export async function handleCreateIssueNew() {
    await submitCreateIssue({ keepOpen: false });
}

export async function handleCreateIssueAndNew() {
    await submitCreateIssue({ keepOpen: true });
}

// Register delegated event handlers
registerActions({
    'toggle-create-dropdown': (event, data, target) => {
        // The menu takes the focus, and the browser's own click for this
        // Enter would land in it and pick.
        if (event.type === 'keydown') event.preventDefault();
        toggleCreateIssueDropdown(data.dropdownType, event, target);
    },
    'set-create-field': (event, data) => {
        // No second, native click on the chip that just got the focus
        // (CHT-1993): it would open the menu again.
        if (event.type === 'keydown') event.preventDefault();
        setCreateIssueField(data.field, data.value, data.label);
    },
    'create-issue-submit': () => {
        handleCreateIssueNew();
    },
    'create-issue-and-new': () => {
        handleCreateIssueAndNew();
    },
    'update-create-project': () => {
        updateCreateIssueProject();
    },
    'apply-template': (event) => {
        applyIssueTemplate(event.target.value);
    },
    'toggle-create-options': () => {
        toggleCreateIssueOptions();
    },
    'create-sub-issue-submit': (event, data) => {
        handleCreateSubIssue(data.parentId, data.projectId);
    },
});
