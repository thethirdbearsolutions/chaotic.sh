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

// The dialog now open, and its files. Each dialog has its own, so an answer
// that comes late can only send what was chosen in the dialog that asked.
let form = null;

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
    if (!list || !form) return;
    list.innerHTML = form.files.map((file, i) => `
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

/**
 * A copy of the file as it is now, or null if it can't be read. The browser
 * won't send a file that changed on disk after it was chosen (a log still
 * being written), and what it calls a file can be a folder: better to find
 * out now than once the issue exists.
 */
async function copyOf(file) {
    try {
        return new File([await file.arrayBuffer()], file.name, { type: file.type, lastModified: file.lastModified });
    } catch {
        return null;
    }
}

async function read(to, added) {
    const copies = await Promise.all(added.map(copyOf));
    const fresh = [];
    copies.forEach((copy, i) => {
        if (!copy) showToast(`${added[i].name} couldn't be read. If it is a folder, add the files in it instead.`, 'error');
        else if (to.files.some(f => same(f, copy))) showToast(`${copy.name} is already added`, 'info');
        else {
            to.files.push(copy);
            fresh.push(copy);
        }
    });
    if (!fresh.length || to !== form) return;
    markModalDirty(); // files are not form fields (CHT-1231)
    render();
    say(fresh.length === 1 ? `${fresh[0].name} added` : `${fresh.length} files added`);
}

function add(added) {
    const to = form;
    const wanted = added.filter(file => {
        const refusal = uploadRefusal(file);
        if (refusal) showToast(refusal, 'error');
        return !refusal;
    });
    // One lot after another, so the same file twice is still seen as one.
    if (wanted.length) to.reading = to.reading.then(() => read(to, wanted));
}

function remove(index) {
    const [gone] = form?.files.splice(index, 1) || [];
    if (!gone) return;
    render();
    say(`${gone.name} removed`);
    // Its button is gone: the next one, or the chip that adds files.
    const buttons = document.querySelectorAll('#create-issue-files button');
    (buttons[Math.min(index, buttons.length - 1)] || document.getElementById('create-issue-attach-btn'))?.focus();
}

// Text on the clipboard that only names the files beside it, as file
// managers put there: a name, a path or a file:// address on each line.
function onlyNames(text, pasted) {
    const names = pasted.map(f => f.name);
    const last = (line) => {
        const name = line.trim().split(/[\\/]/).pop();
        try { return decodeURIComponent(name); } catch { return name; }
    };
    return text.trim().split(/\r?\n/).every(line => names.includes(line.trim()) || names.includes(last(line)));
}

/**
 * Start with no files, and take them from the dialog now open: the picker,
 * a paste, or a drop anywhere on the page, where the browser would
 * otherwise open the file in place of the app. Listening on the document
 * covers the dialog's menus too, which are not inside it.
 */
export function setupNewIssueFiles() {
    form?.listeners.abort();
    const dialog = document.querySelector('#modal-content .create-issue-modal');
    if (!dialog) {
        form = null;
        return;
    }
    const overlay = document.getElementById('modal-overlay');
    const listeners = new AbortController();
    form = {
        files: [], reading: Promise.resolve(), sending: false, listeners,
        // The overlay outlives this dialog, so another may be in it by now.
        isOpen: () => dialog.isConnected && !overlay?.classList.contains('hidden'),
    };
    const { isOpen } = form;

    const input = document.getElementById('create-issue-file-input');
    input?.addEventListener('change', () => {
        add([...input.files]);
        input.value = ''; // so the same file can be picked again
    }, { signal: listeners.signal });

    // First, before the issue page behind the dialog takes or refuses it.
    const options = { signal: listeners.signal, capture: true };
    document.addEventListener('paste', (e) => {
        const data = e.clipboardData;
        if (!isOpen() || !data?.files?.length) return;
        // Text copied from a document can bring a picture of itself along:
        // that is a text paste.
        const text = Array.from(data.types || []).includes('text/plain') ? data.getData('text/plain') : '';
        if (text.trim() && !onlyNames(text, [...data.files])) return;
        e.preventDefault();
        add([...data.files]);
    }, options);

    const hasFiles = (e) => isOpen() && Array.from(e.dataTransfer?.types || []).includes('Files');
    const mark = (on) => dialog.classList.toggle('is-dragover', on);
    document.addEventListener('dragover', (e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'copy';
        mark(true);
    }, options);
    document.addEventListener('dragleave', (e) => {
        if (!e.relatedTarget) mark(false); // out of the window
    }, options);
    document.addEventListener('drop', (e) => {
        mark(false);
        if (!hasFiles(e)) return;
        e.preventDefault();
        e.stopPropagation();
        add([...e.dataTransfer.files]);
    }, options);
}

/** Whether closing the dialog now would lose files. */
export function holdsNewIssueFiles() {
    return Boolean(form?.isOpen() && !form.sending && form.files.length);
}

/**
 * The files of the dialog being submitted. Ask for it before the request:
 * by the time the issue exists, another dialog may be open.
 */
export function submittingNewIssueFiles() {
    const mine = form;
    mine.sending = true;
    return {
        /** Every file added so far has been read. */
        ready: () => mine.reading,
        /** This dialog is still the one on screen. */
        isOpen: () => mine === form && mine.isOpen(),
        /** A different dialog has taken its place. */
        isReplaced: () => !mine.isOpen() && !document.getElementById('modal-overlay')?.classList.contains('hidden'),
        /** Hand over the files and empty the list: their issue exists. */
        async take() {
            await mine.reading;
            const taken = mine.files;
            mine.files = [];
            if (mine === form) {
                render();
                say('');
            }
            return taken;
        },
        done: () => { mine.sending = false; },
    };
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

/** What to say once the issue exists: its files may still be on their way. */
export function createdMessage(what, taken) {
    if (!taken.length) return `Created ${what}`;
    return `Created ${what}, attaching ${taken.length === 1 ? taken[0].name : `${taken.length} files`}…`;
}

registerActions({
    'pick-new-issue-files': (event) => {
        if (event.type === 'click') document.getElementById('create-issue-file-input')?.click();
    },
    'remove-new-issue-file': (event, data) => {
        if (event.type === 'click') remove(Number(data.index));
    },
});
