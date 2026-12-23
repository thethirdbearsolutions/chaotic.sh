/**
 * Files added while creating an issue (CHT-2148).
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('./api.js', () => ({ api: { createIssue: vi.fn(), uploadAttachment: vi.fn(), getAttachments: vi.fn() } }));
vi.mock('./ui.js', async (original) => ({
    ...await original(),
    showToast: vi.fn(), showApiError: vi.fn(),
}));
vi.mock('./issue-detail-view.js', () => ({ viewIssue: vi.fn() }));
vi.mock('./issues-view.js', () => ({ loadIssues: vi.fn() }));
vi.mock('./dashboard.js', () => ({ loadMyIssues: vi.fn() }));
vi.mock('./inline-dropdown.js', () => ({
    getCreateIssueLabelIds: vi.fn(() => []), setCreateIssueLabelIds: vi.fn(), updateCreateIssueLabelsLabel: vi.fn(),
    renderCreateIssueLabelDropdown: vi.fn(), positionDropdown: vi.fn(),
}));
vi.mock('./projects.js', () => ({
    ZERO_ESTIMATE_HINT: '', getEstimateOptions: vi.fn(() => []),
    getProjects: vi.fn(() => [{ id: 'p-1', key: 'ENG', name: 'Engineering' }]),
}));
vi.mock('./event-delegation.js', () => ({ registerActions: vi.fn() }));

import { api } from './api.js';
import { showToast, showApiError, isModalDirty, closeModal } from './ui.js';
import { viewIssue } from './issue-detail-view.js';
import { registerActions } from './event-delegation.js';
import {
    showCreateIssueModal, showCreateSubIssueModal, handleCreateIssueNew, handleCreateIssueAndNew, handleCreateSubIssue,
} from './issue-creation.js';
import { holdsNewIssueFiles } from './new-issue-files.js';

const actions = Object.assign({}, ...registerActions.mock.calls.map(c => c[0]));
// jsdom's files can't be read into a buffer.
File.prototype.arrayBuffer = function () {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(this);
    });
};
const flush = () => new Promise(r => setTimeout(r, 25)); // FileReader needs a few turns
const png = (name = 'shot.png', body = 'x') => new File([body], name, { type: 'image/png', lastModified: 1 });
const $ = (id) => document.getElementById(id);
const listed = () => [...document.querySelectorAll('.create-issue-file-name')].map(e => e.textContent);

function fire(type, target, props) {
    const e = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(e, props);
    target.dispatchEvent(e);
    return e;
}
const drag = (type, files, target = document.querySelector('.create-issue-modal')) =>
    fire(type, target, { dataTransfer: { types: ['Files'], files } });

beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.body.innerHTML = `<div id="modal-overlay" class="hidden"><div class="modal"><h3 id="modal-title"></h3><div id="modal-content"></div></div></div>`;
    api.createIssue.mockResolvedValue({ id: 'i-9', identifier: 'ENG-9' });
    api.uploadAttachment.mockImplementation(async (_id, file) => ({ id: `a-${file.name}`, filename: file.name }));
    showCreateIssueModal('p-1');
});

describe('adding files', () => {
    it('takes a drop anywhere on the dialog, the dimmed page and open menus included', async () => {
        expect(drag('dragover', []).defaultPrevented).toBe(true);
        expect(document.querySelector('.create-issue-modal').classList.contains('is-dragover')).toBe(true);
        expect(drag('drop', [png()]).defaultPrevented).toBe(true);
        expect(drag('drop', [png('two.png')], $('modal-overlay')).defaultPrevented).toBe(true);
        const menu = document.body.appendChild(document.createElement('div'));
        expect(drag('drop', [png('three.png')], menu).defaultPrevented).toBe(true);
        await flush();
        expect(document.querySelector('.create-issue-modal').classList.contains('is-dragover')).toBe(false);
        expect(listed()).toEqual(['shot.png', 'two.png', 'three.png']);
        expect(isModalDirty()).toBe(true);
    });

    it('leaves dragged text, and other dialogs, alone', () => {
        const e = fire('drop', $('create-issue-title'), { dataTransfer: { types: ['text/plain'], files: [] } });
        expect(e.defaultPrevented).toBe(false);
        $('modal-content').innerHTML = '<p>Another dialog</p>';
        expect(drag('drop', [png()], $('modal-overlay')).defaultPrevented).toBe(false);
    });

    it('takes a pasted picture, but not the picture that comes with copied text', async () => {
        const paste = (text, name) => fire('paste', document.body, {
            clipboardData: { types: text ? ['text/plain', 'Files'] : ['Files'], files: [png(name)], getData: () => text },
        });
        expect(paste('a table of numbers', 'image.png').defaultPrevented).toBe(false);
        await flush();
        expect(listed()).toEqual([]);
        expect(paste('', 'image.png').defaultPrevented).toBe(true);
        // Copied in a file manager: the text is only the file's name.
        expect(paste('my shot.png', 'my shot.png').defaultPrevented).toBe(true);
        expect(paste('file:///home/ada/other%20shot.png\n', 'other shot.png').defaultPrevented).toBe(true);
        await flush();
        expect(listed()).toEqual(['image.png', 'my shot.png', 'other shot.png']);
    });

    it('says why a file is refused, and lists the same file once', async () => {
        drag('drop', [png(), png(), new File(['x'], 'film.mp4', { type: 'video/mp4' })]);
        await flush();
        expect(showToast).toHaveBeenCalledWith('shot.png is already added', 'info');
        expect(listed()).toEqual(['shot.png']);
        expect(showToast).toHaveBeenCalledWith(expect.stringContaining("film.mp4 can't be attached"), 'error');
    });

    it('removes one, keeping focus in the list, then on Attach', async () => {
        drag('drop', [png('a.png'), png('b.png')]);
        await flush();
        actions['remove-new-issue-file']({ type: 'click' }, { index: '0' });
        expect(listed()).toEqual(['b.png']);
        expect(document.activeElement.getAttribute('aria-label')).toBe('Remove b.png');
        actions['remove-new-issue-file']({ type: 'click' }, { index: '0' });
        expect(document.activeElement).toBe($('create-issue-attach-btn'));
    });

    it('starts empty the next time', async () => {
        drag('drop', [png()]);
        await flush();
        expect(holdsNewIssueFiles()).toBe(true);
        closeModal();
        expect(holdsNewIssueFiles()).toBe(false);
        showCreateIssueModal('p-1');
        expect(listed()).toEqual([]);
    });

    it('refuses a folder, or a file it cannot read, before there is an issue', async () => {
        const folder = png('photos');
        folder.arrayBuffer = () => Promise.reject(new Error('NotReadableError'));
        drag('drop', [folder, png()]);
        await flush();
        expect(listed()).toEqual(['shot.png']);
        expect(showToast).toHaveBeenCalledWith(expect.stringContaining("photos couldn't be read"), 'error');
    });

    it('takes files from the picker', async () => {
        const input = $('create-issue-file-input');
        Object.defineProperty(input, 'files', { value: [png('picked.png')] });
        input.dispatchEvent(new Event('change'));
        await flush();
        expect(listed()).toEqual(['picked.png']);
    });
});

describe('sending them', () => {
    beforeEach(async () => {
        drag('drop', [png('a.png'), png('b.png')]);
        await flush();
        $('create-issue-title').value = 'Title';
    });

    it('sends them to the new issue at once, not waiting for its page', async () => {
        viewIssue.mockReturnValueOnce(new Promise(() => {}));
        await handleCreateIssueNew();
        await flush();
        expect(api.uploadAttachment.mock.calls.map(c => [c[0], c[1].name])).toEqual([['i-9', 'a.png'], ['i-9', 'b.png']]);
        expect(showToast).toHaveBeenCalledWith('Created ENG-9, attaching 2 files…', 'success');
        expect(showToast).toHaveBeenCalledWith('2 files attached to ENG-9', 'success');
    });

    it('sends only its own files when another dialog was opened meanwhile, and leaves that one alone', async () => {
        let created;
        api.createIssue.mockReturnValueOnce(new Promise(r => { created = r; }));
        const creating = handleCreateIssueNew();
        closeModal();
        showCreateIssueModal('p-1');
        $('create-issue-title').value = 'Another';
        drag('drop', [png('private.png')]);
        await flush();
        created({ id: 'i-1', identifier: 'ENG-1' });
        await creating;
        await flush();
        expect(api.uploadAttachment.mock.calls.map(c => [c[0], c[1].name])).toEqual([['i-1', 'a.png'], ['i-1', 'b.png']]);
        expect($('modal-overlay').classList.contains('hidden')).toBe(false);
        expect($('create-issue-title').value).toBe('Another');
        expect(listed()).toEqual(['private.png']);
        expect(viewIssue).not.toHaveBeenCalled();
    });

    it('waits for a file still being read', async () => {
        drag('drop', [png('late.png')]);
        await handleCreateIssueNew();
        await flush();
        expect(api.uploadAttachment.mock.calls.map(c => c[1].name)).toEqual(['a.png', 'b.png', 'late.png']);
    });

    it('asks before the page is left while they are on their way, and not after', async () => {
        let stored;
        api.uploadAttachment.mockReturnValueOnce(new Promise(r => { stored = r; }));
        await handleCreateIssueNew();
        await flush();
        const leave = () => fire('beforeunload', window, {}).defaultPrevented;
        expect(leave()).toBe(true);
        stored({ id: 'a-1', filename: 'a.png' });
        await flush();
        expect(leave()).toBe(false);
    });

    it('says which issue to look at when a file may not have arrived', async () => {
        api.uploadAttachment.mockRejectedValue(Object.assign(new Error('gone'), { isNetworkError: true }));
        await handleCreateIssueNew();
        await flush();
        expect(showToast).toHaveBeenCalledWith('a.png may not have been attached to ENG-9; open it to see', 'error');
    });

    it('sends them even if the page fails to show', async () => {
        viewIssue.mockReturnValueOnce(Promise.reject(new Error('down')));
        await handleCreateIssueNew();
        await flush();
        expect(api.uploadAttachment).toHaveBeenCalledTimes(2);
    });

    it('keeps them when the issue could not be created', async () => {
        api.createIssue.mockRejectedValueOnce(new Error('down'));
        await handleCreateIssueNew();
        expect(listed()).toEqual(['a.png', 'b.png']);
        expect(api.uploadAttachment).not.toHaveBeenCalled();
    });

    it('empties the list for the next issue after Create & new', async () => {
        await handleCreateIssueAndNew();
        await flush();
        expect(listed()).toEqual([]);
        expect(isModalDirty()).toBe(false);
        expect(api.uploadAttachment).toHaveBeenCalledTimes(2);
        $('create-issue-title').value = 'Next';
        await handleCreateIssueAndNew();
        await flush();
        expect(api.uploadAttachment).toHaveBeenCalledTimes(2);
    });

    it('names the file and the issue when one fails, and sends the rest', async () => {
        const error = new Error('too big');
        api.uploadAttachment.mockRejectedValueOnce(error);
        await handleCreateIssueNew();
        await flush();
        expect(showApiError).toHaveBeenCalledWith('attach a.png to ENG-9', error);
        expect(showToast).toHaveBeenCalledWith('File attached to ENG-9', 'success');
    });

    it('sends a sub-issue\'s files to the sub-issue, not its parent', async () => {
        showCreateSubIssueModal('parent-1', 'p-1');
        drag('drop', [png('c.png')]);
        await flush();
        $('create-issue-title').value = 'Sub';
        await handleCreateSubIssue('parent-1', 'p-1');
        await flush();
        expect(api.uploadAttachment.mock.calls.map(c => [c[0], c[1].name])).toEqual([['i-9', 'c.png']]);
    });
});
