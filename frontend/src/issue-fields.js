/**
 * A ticket's own fields as click-to-change rows, drawn the same way on the
 * ticket page and on the epic page (CHT-1765). A click opens the inline
 * dropdown (inline-dropdown.js) for that field.
 */

import { reviewChip } from './review-chip.js';
import { getStatusIcon, getPriorityIcon } from './issue-list.js';
import { getAssigneeById, formatAssigneeName } from './assignees.js';
import { formatEstimate, isOutOfScale } from './projects.js';
import { formatStatus, formatPriority, escapeHtml, escapeAttr, sanitizeColor, renderAvatar } from './utils.js';

const opens = (field, issue) => `data-field="${field}" data-action="show-detail-dropdown" data-dropdown-type="${field}" data-issue-id="${escapeAttr(issue.id)}"`;

/**
 * Status, assignee and priority, for the line under the title.
 * @param {Object} issue
 * @param {string} prefix - for the ids: both pages are in the document at once
 */
export function renderStateRows(issue, prefix) {
    const assignee = issue.assignee_id ? getAssigneeById(issue.assignee_id) : null;
    const assigneeName = assignee ? formatAssigneeName(assignee) : null;
    const row = (field, label, value) => `
                    <div class="property-row" ${opens(field, issue)}>
                        <span class="property-label sr-only" id="${prefix}-${field}-label">${label}</span>
                        <button class="property-value" id="${prefix}-${field}" aria-labelledby="${prefix}-${field}-label ${prefix}-${field}">
                            ${value}
                        </button>
                    </div>`;
    return row('status', 'Status', `${getStatusIcon(issue.status)}
                            <span>${formatStatus(issue.status)}</span>`)
        + row('assignee', 'Assignee', assigneeName ? `${renderAvatar(assignee, 'avatar-small')}<span>${escapeHtml(assigneeName)}</span>` : '<span class="text-muted">Unassigned</span>')
        + row('priority', 'Priority', `${getPriorityIcon(issue.priority)}
                            <span>${formatPriority(issue.priority)}</span>`)
        + reviewChip(issue);
}

export function renderLabelChips(labels) {
    return labels && labels.length > 0
        ? labels.map(label => `
                                    <span class="issue-label" style="background: ${sanitizeColor(label.color)}20; color: ${sanitizeColor(label.color)}">${escapeHtml(label.name)}</span>
                                `).join('')
        : '<span class="text-muted">No Labels</span>';
}

export function renderLabelsRow(issue, prefix) {
    return `
                        <div class="property-row" ${opens('labels', issue)}>
                            <span class="property-label" id="${prefix}-labels-label">Labels</span>
                            <button class="property-value property-labels-btn" id="${prefix}-labels" aria-labelledby="${prefix}-labels-label ${prefix}-labels">
                                ${renderLabelChips(issue.labels)}
                            </button>
                        </div>`;
}

export function renderEstimateRow(issue, prefix) {
    const off = isOutOfScale(issue.estimate, issue.project_id);
    return `
                        <div class="property-row" ${opens('estimate', issue)}>
                            <span class="property-label" id="${prefix}-estimate-label">Estimate</span>
                            <button id="${prefix}-estimate" aria-labelledby="${prefix}-estimate-label ${prefix}-estimate" class="property-value${off ? ' out-of-scale' : ''}" ${off ? 'title="Estimate outside current scale"' : ''}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                                <span>${formatEstimate(issue.estimate, issue.project_id)}</span>
                            </button>
                        </div>`;
}
