/**
 * Attachment space in project settings (CHT-2409): how much of its limit
 * a project's files take, and which files take it, each with a link to
 * the ticket it is on.
 */

import { principalLabel } from './principal.js';
import { api } from './api.js';
import { formatFileSize } from './attachments.js';
import { escapeHtml, escapeAttr, formatTimeAgo, formatStatus } from './utils.js';
import { registerActions } from './event-delegation.js';

const PAGE = 10;
const CONTAINER = 'ps-attachments';

// What is on screen: { projectId, sort, usage, files }. A load that
// answers after the page moved on (another project, another order) finds
// `shown` replaced and draws nothing.
let shown = null;

function draw(html) {
    const el = document.getElementById(CONTAINER);
    if (el) el.innerHTML = html;
}

function renderFile(a) {
    const meta = [formatFileSize(a.size), principalLabel(a.uploader, { name: a.uploader_name, fallback: 'Unknown' }), formatTimeAgo(a.created_at)];
    return `
        <li class="space-file" tabindex="-1">
            <div class="space-file-name">${escapeHtml(a.filename)}</div>
            <a class="space-file-issue" href="/issue/${encodeURIComponent(a.issue_identifier)}" data-action="navigate-issue" data-issue-id="${escapeAttr(a.issue_id)}" data-identifier="${escapeAttr(a.issue_identifier)}">${escapeHtml(a.issue_identifier)} ${escapeHtml(a.issue_title)}</a>
            <div class="space-file-meta">${meta.map(escapeHtml).join(' \u00b7 ')} \u00b7 ${escapeHtml(formatStatus(a.issue_status))}</div>
        </li>`;
}

/** The section's HTML for what the server answered. */
export function renderSpace({ usage, files, sort }) {
    const percent = Math.floor((usage.used_bytes * 100) / usage.limit_bytes);
    const full = usage.used_bytes >= usage.limit_bytes;
    const level = full ? 'budget-over' : (usage.nearly_full ? 'budget-warning' : '');
    const warning = full || usage.nearly_full
        ? `<p class="space-warning">${full ? 'Full: new files are refused.' : 'Nearly full. Once it is, new files are refused.'} Whoever runs this server can raise the limit, the setting <code>CHAOTIC_ATTACHMENT_PROJECT_QUOTA_BYTES</code>.</p>`
        : '';
    const closed = usage.closed_count
        ? `<p class="settings-hint">${escapeHtml(formatFileSize(usage.closed_bytes))} of it is on closed tickets. A team admin can clear old ones with <code>chaotic project clear-attachments</code>.</p>` : '';
    const summary = `
        <div class="space-usage">
            <div class="space-bar" aria-hidden="true"><div class="space-bar-fill ${level}" style="width: ${Math.min(percent, 100)}%"></div></div>
            <div class="space-text">${escapeHtml(formatFileSize(usage.used_bytes))} of ${escapeHtml(formatFileSize(usage.limit_bytes))} used (${percent}%)</div>
        </div>
        ${warning}${closed}`;
    if (!usage.count) return `${summary}<p class="settings-hint">No files attached yet.</p>`;
    const option = (value, label) => `<option value="${value}"${sort === value ? ' selected' : ''}>${label}</option>`;
    return `${summary}
        <div class="space-list-header">
            <span>${usage.count === 1 ? '1 file' : `${usage.count} files`}</span>
            ${usage.count > 1 ? `<select data-action="sort-project-attachments" aria-label="Order of the files">${option('size', 'Largest first')}${option('oldest', 'Oldest first')}</select>` : ''}
        </div>
        <ul class="space-files">${files.map(renderFile).join('')}</ul>
        ${files.length < usage.count ? '<button class="btn btn-secondary btn-small" data-action="more-project-attachments">Show more</button>' : ''}`;
}

async function fetchPage(view) {
    const { attachments, ...usage } = await api.getProjectAttachments(view.projectId, {
        sort: view.sort, skip: view.files.length, limit: PAGE,
    });
    if (shown !== view) return;
    view.usage = usage;
    // A file added or deleted between pages shifts them: never list one twice.
    const have = new Set(view.files.map(a => a.id));
    view.files = [...view.files, ...attachments.filter(a => !have.has(a.id))];
    draw(renderSpace(view));
}

/** Drawing replaces the control in use: put the focus back in the list. */
function focusAgain(el) {
    if (el && (document.activeElement === document.body || !document.activeElement)) el.focus();
}

/** Load the section for a project, from its first page. */
export async function loadProjectAttachments(projectId, { sort = 'size' } = {}) {
    const again = shown?.projectId === projectId;
    const view = { projectId, sort, usage: null, files: [] };
    shown = view;
    if (!again) draw('<p class="settings-hint">Loading\u2026</p>');
    try {
        await fetchPage(view);
    } catch {
        if (shown === view) {
            draw('<p class="settings-hint">Could not load the attachments. <button class="btn btn-secondary btn-small" data-action="retry-project-attachments">Try again</button></p>');
        }
    }
}

async function showMore(button) {
    const view = shown;
    if (!view?.usage) return;
    const had = view.files.length;
    button.disabled = true;
    try {
        await fetchPage(view);
        // The first of the new files, which is where the button was.
        if (shown === view) focusAgain(document.querySelectorAll(`#${CONTAINER} .space-file`)[had]);
    } catch {
        button.disabled = false;
        button.textContent = 'Could not load more. Try again';
    }
}

registerActions({
    'more-project-attachments': (event, dataset, target) => showMore(target),
    'retry-project-attachments': () => shown && loadProjectAttachments(shown.projectId, { sort: shown.sort }),
    'sort-project-attachments': (event) => {
        if (event.type !== 'change' || !shown) return undefined;
        return loadProjectAttachments(shown.projectId, { sort: event.target.value })
            .then(() => focusAgain(document.querySelector(`#${CONTAINER} select`)));
    },
});
