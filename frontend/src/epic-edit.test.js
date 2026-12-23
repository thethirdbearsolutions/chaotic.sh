/**
 * Changing an epic's own fields and description on its page (CHT-1765),
 * with the real inline dropdown and description editor.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('./api.js', () => ({ api: {
    getIssue: vi.fn(), getEpicOverview: vi.fn(), getProjectEpicProgress: vi.fn(async () => ({ epics: [] })),
    getInbox: vi.fn(async () => []), updateIssue: vi.fn(), getLabels: vi.fn(), getSprints: vi.fn(async () => []),
} }));
vi.mock('./ui.js', async (original) => ({ ...await original(), showToast: vi.fn(), showApiError: vi.fn() }));

import { api } from './api.js';
import { showApiError } from './ui.js';
import { setCurrentDetailIssue, setCurrentTeam } from './state.js';
import { initEventDelegation } from './event-delegation.js';
import { viewEpic, refreshEpic } from './epic-detail-view.js';

initEventDelegation();
const $ = (sel) => document.querySelector(sel);
const row = (field) => $(`#epic-detail-view [data-field="${field}"] .property-value`);
const option = (value) => $(`.inline-dropdown [data-value="${value}"]`);
const flush = () => new Promise(r => setTimeout(r, 0));
let epic;
let clock = 0;
const later = () => new Date(Date.UTC(2026, 1, 1, 0, 0, clock += 1)).toISOString();

beforeEach(async () => {
    vi.clearAllMocks();
    localStorage.clear();
    window.scrollTo = vi.fn();
    Element.prototype.scrollIntoView = vi.fn();
    document.body.innerHTML = `
        <div id="issue-detail-view" class="view hidden"><div class="property-row"><button class="property-labels-btn">other ticket</button></div></div>
        <div id="epic-detail-view" class="view hidden"><div id="epic-detail-content"></div></div>`;
    epic = {
        id: 'e1', identifier: 'ENG-1', title: 'Faster imports', description: 'Old goal', issue_type: 'epic', project_id: 'p1',
        status: 'backlog', priority: 'low', estimate: null, assignee_id: null, labels: [], created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
    };
    // The ticket page's last ticket stays in memory behind this one.
    setCurrentDetailIssue({ id: 'other', description: 'Another ticket', labels: [], project_id: 'p2' });
    setCurrentTeam({ id: 't1' });
    api.getIssue.mockImplementation(async () => ({ ...epic }));
    api.updateIssue.mockImplementation(async (_id, change) => { epic = { ...epic, ...change, updated_at: later() }; return { ...epic }; });
    api.getEpicOverview.mockResolvedValue({
        tickets: [{ id: 's1', identifier: 'ENG-2', title: 'Sub', status: 'todo', issue_type: 'task' }],
        issues: [{ id: 's1', identifier: 'ENG-2', title: 'Sub', status: 'todo', issue_type: 'task', project_id: 'p1' }],
        documents: [], activities: [], more_activity: false,
    });
    await viewEpic('e1', false);
});

describe('the fields', () => {
    it('changes the priority in place and keeps the focus on it', async () => {
        row('priority').click();
        option('urgent').click();
        expect(row('priority').textContent).toContain('Urgent');
        await flush();
        expect(api.updateIssue).toHaveBeenCalledWith('e1', { priority: 'urgent' });
        expect(document.activeElement).toBe(row('priority'));
        // The live update that follows draws the page again.
        expect(await refreshEpic('e1')).toBe('rendered');
        expect(document.activeElement).toBe(row('priority'));
    });

    it('puts the old value back when the server refuses', async () => {
        api.updateIssue.mockRejectedValueOnce(new Error('Arrears'));
        row('status').click();
        option('done').click();
        await flush();
        expect(showApiError).toHaveBeenCalled();
        expect(row('status').textContent).toContain('Backlog');
    });

    it('says a status set by hand no longer follows the sub-issues', async () => {
        api.updateIssue.mockImplementationOnce(async () => ({ ...epic, status: 'todo', status_pinned: true }));
        row('status').click();
        option('todo').click();
        await flush();
        expect($('.epic-page-pinned').textContent).toContain('set by hand');
    });

    it('adds a label to the epic, not to the ticket opened before it', async () => {
        const label = { id: 'l1', name: 'speed', color: '#888888' };
        api.getLabels.mockResolvedValue([label]);
        api.updateIssue.mockImplementationOnce(async () => ({ ...epic, labels: [label] }));
        row('labels').click();
        await flush();
        $('.inline-dropdown [data-label-id="l1"]').click();
        await flush();
        expect(api.updateIssue).toHaveBeenCalledWith('e1', { label_ids: ['l1'] });
        expect(row('labels').textContent).toContain('speed');
        expect($('#issue-detail-view .property-labels-btn').textContent).toBe('other ticket');
        expect($('.inline-dropdown')).toBeTruthy(); // stays open for the next label
    });
});

describe('the description', () => {
    const open = () => $('#epic-detail-view .description-edit-btn').click();
    const box = () => $('#edit-description');

    it('is edited on the page', async () => {
        open();
        expect(box().value).toBe('Old goal');
        box().value = 'New goal';
        $('#save-description-edit').click();
        await flush();
        expect(api.updateIssue).toHaveBeenCalledWith('e1', { description: 'New goal' });
        expect(box()).toBeNull();
        expect($('.epic-page-goal').textContent).toContain('New goal');
    });

    it('stays open, with what you typed, while the page draws again', async () => {
        open();
        box().value = 'Half a sent';
        expect(await refreshEpic('e1')).toBe('retry');
        $('[data-epic-sub-filter="all"]').click();
        row('priority').click();
        option('high').click();
        await flush();
        expect(row('priority').textContent).toContain('High');
        expect(box().value).toBe('Half a sent');
        $('#save-description-edit').click();
        await flush();
        expect(api.updateIssue).toHaveBeenLastCalledWith('e1', { description: 'Half a sent' });
    });

    it('warns before writing over someone else\'s change', async () => {
        open();
        box().value = 'Mine';
        epic = { ...epic, description: 'Theirs' };
        $('#save-description-edit').click();
        await flush();
        expect(api.updateIssue).not.toHaveBeenCalled();
        expect($('#description-draft-warning').textContent).toContain('changed by someone else');
    });

    /** Answer the next change only when told to, as the server had it then. */
    const hold = () => {
        let go;
        api.updateIssue.mockImplementationOnce((_id, change) => {
            epic = { ...epic, ...change, updated_at: later() };
            const answer = { ...epic };
            return new Promise(r => { go = () => r(answer); });
        });
        return async () => { go(); await flush(); };
    };

    it('keeps the focus while a slow change is answered', async () => {
        const answer = hold();
        row('priority').click();
        option('urgent').click();
        open();
        const typing = box();
        expect(document.activeElement).toBe(typing);
        const left = vi.fn();
        typing.addEventListener('blur', left);
        await answer();
        expect(box()).toBe(typing);
        expect(document.activeElement).toBe(typing);
        expect(left).not.toHaveBeenCalled();
    });

    it('does so on a phone too, where the column is under the title', async () => {
        vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {} }));
        try {
            await viewEpic('e1', false);
            expect($('.detail-main .detail-fold')).toBeTruthy();
            const answer = hold();
            row('priority').click();
            option('urgent').click();
            open();
            const typing = box();
            await answer();
            expect(document.activeElement).toBe(typing);
            expect(document.querySelectorAll('#epic-detail-view .detail-sidebar')).toHaveLength(1);
            expect($('.detail-main .epic-page-progress')).toBeTruthy();
            // A shortcut or menu opens the folded fields; a redraw keeps the focus on the fold.
            $('#cancel-description-edit').click();
            row('estimate').click();
            expect($('.detail-fold').open).toBe(true);
            document.querySelector('.inline-dropdown')?.remove();
            $('.detail-fold > summary').focus();
            await viewEpic('e1', false);
            expect(document.activeElement).toBe($('.detail-fold > summary'));
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('keeps a saved text when an older change is answered after it', async () => {
        const answer = hold();
        row('priority').click();
        option('urgent').click();
        open();
        box().value = 'New goal';
        $('#save-description-edit').click();
        await flush();
        await answer();
        expect($('.epic-page-goal').textContent).toContain('New goal');
        expect(row('priority').textContent).toContain('Urgent');
    });

    it('is closed when you come back, and Cancel shows the newest text', async () => {
        open();
        epic = { ...epic, description: 'Changed meanwhile', updated_at: later() };
        await viewEpic('e1', false);
        expect(box()).toBeNull();
        expect($('.epic-page-goal').textContent).toContain('Changed meanwhile');
        open();
        $('#cancel-description-edit').click();
        expect($('.epic-page-goal').textContent).toContain('Changed meanwhile');
    });

    it('keeps the editor and its text when the save is refused', async () => {
        open();
        box().value = 'New goal';
        api.updateIssue.mockRejectedValueOnce(new Error('no'));
        $('#save-description-edit').click();
        await flush();
        expect(box().value).toBe('New goal');
        expect($('#save-description-edit').disabled).toBe(false);
    });

    it('Cancel puts the text back', () => {
        open();
        $('#cancel-description-edit').click();
        expect(box()).toBeNull();
        expect($('.epic-page-goal').textContent).toContain('Old goal');
        open();
        expect(box().value).toBe('Old goal');
    });

    it('is not taken by an editor left open on the ticket page', () => {
        $('#issue-detail-view').innerHTML = '<div class="description-inline-editor"><textarea id="edit-description">ticket</textarea></div>';
        open();
        expect(document.querySelectorAll('#edit-description')).toHaveLength(1);
        expect(box().value).toBe('Old goal');
    });
});
