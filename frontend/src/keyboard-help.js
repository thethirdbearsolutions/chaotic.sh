/**
 * Keyboard shortcuts help overlay (CHT-1145)
 *
 * Data-driven shortcut help modal triggered by '?' key.
 * Extracts and improves the inline HTML that was in app.js.
 */

import { showModal } from './ui.js';
import { escapeHtml } from './utils.js';
import { fieldShown } from './hidden-fields.js';

const SHORTCUT_GROUPS = [
    {
        title: 'Navigation',
        shortcuts: [
            { key: 'm', description: 'Home' },
            { key: 'i', description: 'Issues' },
            { key: 'b', description: 'Issues as a board' },
            { key: 'p', description: 'Switch project' },
            { key: 'g p', description: 'Projects' },
            { key: 'g s', description: 'Sprints' },
            { key: 'g d', description: 'Documents' },
            { key: 'g e', description: 'Epics' },
            { key: 'g r', description: 'Rituals (in Project settings)' },
            { key: 'g a', description: 'Approvals' },
            { key: 'g w', description: 'Inbox' },
            { key: 'g t', description: 'People' },
            { key: 'g ,', description: 'Settings' },
        ],
    },
    {
        title: 'Actions',
        shortcuts: [
            { key: '⌘K', description: 'Command palette' },
            { key: '/', description: 'Filter this screen, or search issues' },
            { key: 'c', description: 'Create new item' },
            { key: '?', description: 'Show shortcuts' },
            { key: 'Esc', description: 'Close modal / dropdown' },
        ],
    },
    {
        title: 'Issue List',
        shortcuts: [
            { key: 'j / k', description: 'Navigate list' },
            { key: 'Enter', description: 'Open selected issue' },
            { key: 'e', description: 'Edit selected issue' },
            { key: 's', description: 'Change status' },
            { key: 'p', description: 'Change priority' },
            { key: 'a', description: 'Change assignee' },
            { key: 't', description: 'Change type', field: 'issue_type' },
        ],
    },
    {
        title: 'Issue Detail',
        shortcuts: [
            { key: 'c', description: 'Focus comment box' },
            { key: 'd', description: 'Edit description' },
            { key: 'j / k', description: 'Next / previous issue' },
            { key: '\u2190 / \u2192', description: 'Previous / next issue' },
            { key: 's', description: 'Status' },
            { key: 'p', description: 'Priority' },
            { key: 'a', description: 'Assignee' },
            { key: 'l', description: 'Labels', field: 'labels' },
            { key: 'e', description: 'Estimate', field: 'estimate' },
            { key: 't', description: 'Type', field: 'issue_type' },
            { key: '⌘⇧.', description: 'Quote selection into comment' },
        ],
    },
    {
        title: 'Documents',
        shortcuts: [
            { key: 'j / k', description: 'Navigate list' },
            { key: 'Enter', description: 'Open selected document' },
            { key: 'e', description: 'Edit selected document' },
        ],
    },
    {
        title: 'Document Detail',
        shortcuts: [
            { key: '← / →', description: 'Previous / next document' },
            { key: '⌘⇧.', description: 'Quote selection into comment' },
        ],
    },
    {
        title: 'Board',
        shortcuts: [
            { key: 'j / k', description: 'Navigate cards' },
            { key: 'Enter', description: 'Open selected card' },
        ],
    },
    {
        title: 'Inbox',
        shortcuts: [
            { key: 'j / k', description: 'Navigate entries' },
            { key: 'Enter', description: 'Open selected entry (marks it read)' },
        ],
    },
    {
        title: 'General',
        shortcuts: [
            { key: '⌘Enter', description: 'Submit form / comment' },
        ],
    },
];

function renderShortcutRow(shortcut) {
    return `<div class="shortcut-row">
        <span class="shortcut-description">${escapeHtml(shortcut.description)}</span>
        <span class="shortcut-keys">${shortcut.key.split(' / ').map(k =>
        `<kbd class="kbd-hint">${escapeHtml(k.trim())}</kbd>`
    ).join('<span class="shortcut-separator">/</span>')}</span>
    </div>`;
}

function renderGroup(group) {
    return `<div class="shortcut-group">
        <h4 class="shortcut-group-title">${escapeHtml(group.title)}</h4>
        ${group.shortcuts
            // A key for a field the team hides does nothing (CHT-2790).
            .filter(shortcut => !shortcut.field || fieldShown(shortcut.field))
            .map(renderShortcutRow).join('')}
    </div>`;
}

export function showKeyboardShortcutsHelp() {
    document.getElementById('modal-title').textContent = 'Keyboard Shortcuts';
    document.getElementById('modal-content').innerHTML = `
        <div class="shortcuts-help">
            ${SHORTCUT_GROUPS.map(renderGroup).join('')}
        </div>
    `;
    showModal();
}

// Exported for testing
export { SHORTCUT_GROUPS };
