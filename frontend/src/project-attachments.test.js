/** Attachment space in project settings (CHT-2409). */
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('./api.js', () => ({ api: { getProjectAttachments: vi.fn() } }));
vi.mock('./ui.js', () => ({ showModal: vi.fn(), showToast: vi.fn(), showApiError: vi.fn() }));
vi.mock('./event-delegation.js', () => ({ registerActions: vi.fn() }));

import { api } from './api.js';
import { registerActions } from './event-delegation.js';
import { loadProjectAttachments } from './project-attachments.js';

const actions = Object.assign({}, ...registerActions.mock.calls.map(c => c[0]));
const GB = 1024 ** 3;

const file = (n, extra = {}) => ({
    id: `f${n}`, filename: `shot-${n}.png`, size: 2 * 1024 * 1024, uploader_name: 'Alice',
    created_at: '2026-03-01T09:30:00Z', issue_id: `i${n}`, issue_identifier: `ENG-${n}`,
    issue_title: 'Fix <login>', issue_status: 'done', issue_closed: true, ...extra,
});
const answer = (attachments, extra = {}) => ({
    used_bytes: GB / 2, limit_bytes: GB, nearly_full: false, count: attachments.length,
    closed_count: 0, closed_bytes: 0, attachments, ...extra,
});
const section = () => document.getElementById('ps-attachments');
const text = () => section().textContent.replace(/\s+/g, ' ');

beforeEach(() => {
    document.body.innerHTML = '<div id="ps-attachments"></div>';
    api.getProjectAttachments.mockReset();
});

describe('attachment space', () => {
    it('shows the usage and each file with its ticket, escaped', async () => {
        api.getProjectAttachments.mockResolvedValue(answer([file(1)], { closed_count: 1, closed_bytes: GB / 4 }));
        await loadProjectAttachments('p1');
        expect(api.getProjectAttachments).toHaveBeenCalledWith('p1', { sort: 'size', skip: 0, limit: 10 });
        expect(text()).toContain('512.0 MB of 1.0 GB used (50%)');
        expect(text()).toContain('256.0 MB of it is on closed tickets. A team admin can clear old ones');
        const link = section().querySelector('a');
        expect(link.getAttribute('href')).toBe('/issue/ENG-1');
        expect(link.textContent).toBe('ENG-1 Fix <login>');
        expect(text()).not.toContain('refused');
        expect(section().querySelector('button, select')).toBeNull();
    });

    it.each([
        [0.92, 'Nearly full. Once it is, new files are refused.', 'budget-warning'],
        [1, 'Full: new files are refused.', 'budget-over'],
    ])('at %s of the limit says so, and who can raise it', async (share, says, level) => {
        api.getProjectAttachments.mockResolvedValue(answer([file(1)], { used_bytes: GB * share, nearly_full: true }));
        await loadProjectAttachments('p1');
        expect(text()).toContain(says);
        expect(text()).toContain('CHAOTIC_ATTACHMENT_PROJECT_QUOTA_BYTES');
        expect(section().querySelector('.space-bar-fill').classList.contains(level)).toBe(true);
    });

    it('says when there are none', async () => {
        api.getProjectAttachments.mockResolvedValue(answer([], { used_bytes: 0 }));
        await loadProjectAttachments('p1');
        expect(text()).toContain('No files attached yet.');
    });

    it('shows more, and never a file twice', async () => {
        api.getProjectAttachments
            .mockResolvedValueOnce(answer([file(1), file(2)], { count: 3 }))
            .mockResolvedValueOnce(answer([file(2), file(3)], { count: 3 }));
        await loadProjectAttachments('p1');
        const more = section().querySelector('[data-action="more-project-attachments"]');
        more.focus();
        await actions['more-project-attachments']({}, {}, more);
        expect(document.activeElement).toBe(section().querySelectorAll('.space-file')[2]);
        expect(api.getProjectAttachments).toHaveBeenLastCalledWith('p1', { sort: 'size', skip: 2, limit: 10 });
        expect(section().querySelectorAll('.space-file')).toHaveLength(3);
        expect(section().querySelector('[data-action="more-project-attachments"]')).toBeNull();
    });

    it('sorts on a change, not on the click that opens the menu', async () => {
        api.getProjectAttachments.mockResolvedValue(answer([file(1), file(2)]));
        await loadProjectAttachments('p1');
        const select = section().querySelector('select');
        select.focus();
        select.value = 'oldest';
        actions['sort-project-attachments']({ type: 'click', target: select });
        expect(api.getProjectAttachments).toHaveBeenCalledTimes(1);
        await actions['sort-project-attachments']({ type: 'change', target: select });
        expect(api.getProjectAttachments).toHaveBeenLastCalledWith('p1', { sort: 'oldest', skip: 0, limit: 10 });
        expect(document.activeElement).toBe(section().querySelector('select'));
    });

    it('an answer for a project since left draws nothing', async () => {
        let late;
        api.getProjectAttachments.mockReturnValueOnce(new Promise(resolve => { late = resolve; }));
        const first = loadProjectAttachments('p1');
        api.getProjectAttachments.mockResolvedValueOnce(answer([file(2)]));
        await loadProjectAttachments('p2');
        late(answer([file(1)]));
        await first;
        expect(text()).toContain('ENG-2');
        expect(text()).not.toContain('ENG-1');
    });

    it('a failure offers another try', async () => {
        api.getProjectAttachments.mockRejectedValueOnce(new Error('offline'));
        await loadProjectAttachments('p1');
        expect(text()).toContain('Could not load the attachments.');
        api.getProjectAttachments.mockResolvedValueOnce(answer([file(1)]));
        await actions['retry-project-attachments']();
        expect(text()).toContain('ENG-1');
    });
});
