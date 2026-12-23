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

const actions = Object.assign({}, ...registerActions.mock.calls.map(c => c[0]));
const flush = () => new Promise(r => setTimeout(r, 0));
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
    it('takes a drop anywhere on the dialog, the dimmed page included', () => {
        expect(drag('dragover', []).defaultPrevented).toBe(true);
        expect(document.querySelector('.create-issue-modal').classList.contains('is-dragover')).toBe(true);
        expect(drag('drop', [png()]).defaultPrevented).toBe(true);
        expect(drag('drop', [png('two.png')], $('modal-overlay')).defaultPrevented).toBe(true);
        expect(document.querySelector('.create-issue-modal').classList.contains('is-dragover')).toBe(false);
        expect(listed()).toEqual(['shot.png', 'two.png']);
        expect(isModalDirty()).toBe(true);
    });

    it('leaves dragged text, and other dialogs, alone', () => {
        const e = fire('drop', $('create-issue-title'), { dataTransfer: { types: ['text/plain'], files: [] } });
        expect(e.defaultPrevented).toBe(false);
        $('modal-content').innerHTML = '<p>Another dialog</p>';
        expect(drag('drop', [png()], $('modal-overlay')).defaultPrevented).toBe(false);
    });

    it('takes a pasted picture, but not the picture that comes with copied text', () => {
        const paste = (types) => fire('paste', $('create-issue-description'), { clipboardData: { types, files: [png('image.png')] } });
        expect(paste(['text/plain', 'Files']).defaultPrevented).toBe(false);
        expect(listed()).toEqual([]);
        expect(paste(['Files']).defaultPrevented).toBe(true);
        expect(listed()).toEqual(['image.png']);
    });

    it('says why a file is refused, and lists the same file once', () => {
        drag('drop', [png(), png(), new File(['x'], 'film.mp4', { type: 'video/mp4' })]);
        expect(listed()).toEqual(['shot.png']);
        expect(showToast).toHaveBeenCalledWith(expect.stringContaining("film.mp4 can't be attached"), 'error');
    });

    it('removes one, keeping focus in the list, then on Attach', () => {
        drag('drop', [png('a.png'), png('b.png')]);
        actions['remove-new-issue-file']({ type: 'click' }, { index: '0' });
        expect(listed()).toEqual(['b.png']);
        expect(document.activeElement.getAttribute('aria-label')).toBe('Remove b.png');
        actions['remove-new-issue-file']({ type: 'click' }, { index: '0' });
        expect(document.activeElement).toBe($('create-issue-attach-btn'));
    });

    it('starts empty the next time', () => {
        drag('drop', [png()]);
        closeModal();
        showCreateIssueModal('p-1');
        expect(listed()).toEqual([]);
    });
});

describe('sending them', () => {
    beforeEach(() => {
        drag('drop', [png('a.png'), png('b.png')]);
        $('create-issue-title').value = 'Title';
    });

    it('sends them to the new issue once its page is up', async () => {
        let shown;
        viewIssue.mockReturnValueOnce(new Promise(r => { shown = r; }));
        await handleCreateIssueNew();
        expect(api.uploadAttachment).not.toHaveBeenCalled();
        shown('rendered');
        await flush();
        expect(api.uploadAttachment.mock.calls.map(c => [c[0], c[1].name])).toEqual([['i-9', 'a.png'], ['i-9', 'b.png']]);
        expect(showToast).toHaveBeenCalledWith('2 files attached to ENG-9', 'success');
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
        $('create-issue-title').value = 'Sub';
        await handleCreateSubIssue('parent-1', 'p-1');
        await flush();
        expect(api.uploadAttachment.mock.calls.map(c => [c[0], c[1].name])).toEqual([['i-9', 'c.png']]);
    });
});
