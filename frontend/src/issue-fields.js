/**
 * A ticket's own fields as click-to-change rows, drawn the same way on the
 * ticket page and on the epic page (CHT-1765). A click opens the inline
 * dropdown (inline-dropdown.js) for that field.
 */

import { renderPrincipal } from './principal.js';
import { reviewChip } from './review-chip.js';
import { getStatusIcon, getPriorityIcon } from './issue-list.js';
import { getAssigneeById } from './assignees.js';
import { formatEstimate, isOutOfScale } from './projects.js';
import { formatStatus, formatPriority, formatIssueType, escapeHtml, escapeAttr, sanitizeColor } from './utils.js';
import { fieldShown, typeIsSet } from './hidden-fields.js';

const opens = (field, issue) => `data-field="${field}" data-action="show-detail-dropdown" data-dropdown-type="${field}" data-issue-id="${escapeAttr(issue.id)}"`;

/**
 * Status, assignee and priority, for the line under the title.
 * @param {Object} issue
 * @param {string} prefix - for the ids: both pages are in the document at once
 */
export function renderStateRows(issue, prefix) {
    const assignee = issue.assignee_id ? getAssigneeById(issue.assignee_id) : null;
    const row = (field, label, value) => `
                    <div class="property-row" ${opens(field, issue)}>
                        <span class="property-label sr-only" id="${prefix}-${field}-label">${label}</span>
                        <button class="property-value" id="${prefix}-${field}" aria-labelledby="${prefix}-${field}-label ${prefix}-${field}">
                            ${value}
                        </button>
                    </div>`;
    return row('status', 'Status', `${getStatusIcon(issue.status)}
                            <span>${formatStatus(issue.status)}</span>`)
        + row('assignee', 'Assignee', assignee ? renderPrincipal(assignee, { avatar: true, fallback: 'User', nameClass: '' }) : '<span class="text-muted">Unassigned</span>')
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

/**
 * A row for a field the team hides (CHT-2790): its value, read-only, when
 * the ticket has one; nothing when it hasn't. It opens nothing, so the
 * field's key does nothing either.
 */
export function renderReadOnlyRow(field, label, value) {
    if (!value) return '';
    return `
                        <div class="property-row" data-row="${field}">
                            <span class="property-label">${label}</span>
                            <span class="property-value-static">${value}</span>
                        </div>`;
}

export function renderLabelsRow(issue, prefix) {
    if (!fieldShown('labels')) {
        return renderReadOnlyRow('labels', 'Labels', issue.labels?.length ? renderLabelChips(issue.labels) : '');
    }
    return `
                        <div class="property-row" ${opens('labels', issue)}>
                            <span class="property-label" id="${prefix}-labels-label">Labels</span>
                            <button class="property-value property-labels-btn" id="${prefix}-labels" aria-labelledby="${prefix}-labels-label ${prefix}-labels">
                                ${renderLabelChips(issue.labels)}
                            </button>
                        </div>`;
}

export function renderEstimateRow(issue, prefix) {
    if (!fieldShown('estimate')) {
        return renderReadOnlyRow('estimate', 'Estimate',
            issue.estimate != null ? `<span>${escapeHtml(formatEstimate(issue.estimate, issue.project_id))}</span>` : '');
    }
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

/**
 * The Type row. On a team that hides types, a type other than task shows
 * read-only and a task shows nothing (CHT-2790).
 */
export function renderTypeRow(issue) {
    const badge = `<span class="issue-type-badge type-${escapeAttr(issue.issue_type || 'task')}">${formatIssueType(issue.issue_type)}</span>`;
    if (!fieldShown('issue_type')) {
        return renderReadOnlyRow('type', 'Type', typeIsSet(issue.issue_type) ? badge : '');
    }
    return `
                        <div class="property-row" ${opens('type', issue)}>
                            <span class="property-label">Type</span>
                            <button class="property-value">
                                ${badge}
                            </button>
                        </div>`;
}
