/**
 * Files added in the New issue and New sub-issue dialogs (CHT-2148).
 *
 * An attachment belongs to an issue, and there is none yet, so the dialog
 * holds the files, listed under the description, and sends them once the
 * issue exists. Drop them anywhere on the dialog, pick them, or paste.
 */

import { escapeHtml, escapeAttr } from './utils.js';
import { showToast, markModalDirty } from './ui.js';
import { registerActions } from './event-delegation.js';
import { ATTACHMENT_ICON, formatFileSize, uploadAttachments, uploadRefusal } from './attachments.js';

let files = [];
let listeners = null;

/** The chip that opens the file picker, for the dialog's property row. */
export function renderAttachChip() {
    return `
                    <button type="button" class="toolbar-btn" id="create-issue-attach-btn" data-action="pick-new-issue-files" title="Attach files. You can also drop or paste them here.">
                        ${ATTACHMENT_ICON.clip}
                        <span>Attach</span>
                    </button>
                    <input type="file" multiple hidden id="create-issue-file-input" tabindex="-1" aria-hidden="true">`;
}

/** Where the chosen files are listed. */
export function renderNewIssueFiles() {
    return `
            <ul class="create-issue-files" id="create-issue-files" aria-label="Files to attach"></ul>
            <p class="sr-only" id="create-issue-files-status" role="status"></p>`;
}

function render() {
    const list = document.getElementById('create-issue-files');
    if (!list) return;
    list.innerHTML = files.map((file, i) => `
        <li>
            ${ATTACHMENT_ICON.clip}
            <span class="create-issue-file-name" title="${escapeAttr(file.name)}">${escapeHtml(file.name)}</span>
            <span class="create-issue-file-size">${formatFileSize(file.size)}</span>
            <button type="button" class="icon-btn" data-action="remove-new-issue-file" data-index="${i}" title="Remove" aria-label="Remove ${escapeAttr(file.name)}">${ATTACHMENT_ICON.remove}</button>
        </li>`).join('');
}

function say(text) {
    const status = document.getElementById('create-issue-files-status');
    if (status) status.textContent = text;
}

const same = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified && a.type === b.type;

function add(added) {
    const before = files.length;
    for (const file of added) {
        const refusal = uploadRefusal(file);
        if (refusal) showToast(refusal, 'error');
        else if (!files.some(f => same(f, file))) files.push(file);
    }
    const count = files.length - before;
    if (!count) return;
    markModalDirty(); // files are not form fields (CHT-1231)
    render();
    say(count === 1 ? `${files.at(-1).name} added` : `${count} files added`);
}

function remove(index) {
    const [gone] = files.splice(index, 1);
    if (!gone) return;
    render();
    say(`${gone.name} removed`);
    // Its button is gone: the next one, or the chip that adds files.
    const buttons = document.querySelectorAll('#create-issue-files button');
    (buttons[Math.min(index, buttons.length - 1)] || document.getElementById('create-issue-attach-btn'))?.focus();
}

/**
 * Start with no files, and take them from the dialog now open: the picker,
 * a paste, or a drop anywhere on the page, dimmed part included, where the
 * browser would otherwise open the file in place of the app.
 */
export function setupNewIssueFiles() {
    files = [];
    listeners?.abort();
    listeners = new AbortController();
    const { signal } = listeners;
    const dialog = document.querySelector('#modal-content .create-issue-modal');
    const overlay = document.getElementById('modal-overlay') || dialog;
    if (!dialog) return;

    const input = document.getElementById('create-issue-file-input');
    input?.addEventListener('change', () => {
        add([...input.files]);
        input.value = ''; // so the same file can be picked again
    }, { signal });

    dialog.addEventListener('paste', (e) => {
        const data = e.clipboardData;
        // Text copied from a document can bring a picture of itself along:
        // that is a text paste.
        if (!data?.files?.length || Array.from(data.types || []).includes('text/plain')) return;
        e.preventDefault();
        add([...data.files]);
    }, { signal });

    // The overlay outlives this dialog, so another may be in it by now.
    const open = () => dialog.isConnected && !overlay.classList.contains('hidden');
    const hasFiles = (e) => open() && Array.from(e.dataTransfer?.types || []).includes('Files');
    const mark = (on) => dialog.classList.toggle('is-dragover', on);
    overlay.addEventListener('dragover', (e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        mark(true);
    }, { signal });
    overlay.addEventListener('dragleave', (e) => {
        if (!e.relatedTarget || !overlay.contains(e.relatedTarget)) mark(false);
    }, { signal });
    overlay.addEventListener('drop', (e) => {
        mark(false);
        if (!hasFiles(e)) return;
        e.preventDefault();
        add([...e.dataTransfer.files]);
    }, { signal });
}

/** Hand over the files and empty the list: the issue they were for exists. */
export function takeNewIssueFiles() {
    const taken = files;
    files = [];
    render();
    say('');
    return taken;
}

/**
 * Send the files to the issue just created. Not awaited by the dialog: what
 * went wrong is said by name, since you may be somewhere else by then.
 * @param {{id: string, identifier: string}} issue
 * @param {File[]} taken
 */
export function sendNewIssueFiles(issue, taken) {
    if (!taken.length) return Promise.resolve(0);
    return uploadAttachments(issue.id, taken, { ref: issue.identifier });
}

registerActions({
    'pick-new-issue-files': (event) => {
        if (event.type === 'click') document.getElementById('create-issue-file-input')?.click();
    },
    'remove-new-issue-file': (event, data) => {
        if (event.type === 'click') remove(Number(data.index));
    },
});
