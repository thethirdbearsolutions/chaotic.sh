/**
 * The New issue dialog's menus, with the real dropdown code: the assignee
 * menu's search, and the keyboard in all of them (CHT-2373). It took over
 * issue-creation.test.js's assignee menu tests.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('./api.js', () => ({ api: { getSprints: vi.fn(async () => [{ id: 's1', name: 'Sprint 1', status: 'active' }]) } }));
vi.mock('./assignees.js', async (original) => ({ ...await original(), getAssigneeOptionList: vi.fn() }));

import { getAssigneeOptionList } from './assignees.js';
import { setProjects } from './projects.js';
import { initEventDelegation } from './event-delegation.js';
import { showCreateIssueModal, showCreateSubIssueModal } from './issue-creation.js';

initEventDelegation();
const $ = (sel) => document.querySelector(sel);
const chip = (type) => $(`.create-issue-modal [data-dropdown-type="${type}"]`);
const menu = () => $('.inline-dropdown');
const options = () => [...menu().querySelectorAll('.dropdown-option:not([hidden])')].map(o => o.textContent.trim().replace(/\s+/g, ' '));
const key = (k) => {
    const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
    document.activeElement.dispatchEvent(e);
    return e;
};
const type = (text) => { menu().querySelector('input').value = text; menu().querySelector('input').dispatchEvent(new Event('input')); };
const flush = () => new Promise(r => setTimeout(r, 0));
/** Open a dialog and run its timer that puts the focus on the title. */
async function openAndSettle(openDialog) {
    vi.useFakeTimers();
    try {
        await openDialog();
        vi.runAllTimers();
    } finally {
        vi.useRealTimers();
    }
}

beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = `
        <div id="modal-overlay" class="hidden"><div class="modal"><h2 id="modal-title"></h2><div id="modal-content"></div></div></div>`;
    setProjects([{ id: 'p1', key: 'ENG', name: 'Engineering' }]);
    getAssigneeOptionList.mockReturnValue([
        { assignee: { id: 'u1', name: 'Alice' }, indent: 0 },
        { assignee: { id: 'a1', name: 'Juniper', mention_handle: 'jun', parent_user_id: 'u1', parent_user_name: 'Alice' }, indent: 1 },
        { assignee: { id: 'u2', name: 'Bob' }, indent: 0 },
    ]);
});

describe.each([
    ['New issue', () => showCreateIssueModal()],
    ['New sub-issue', () => showCreateSubIssueModal('i1', 'p1')],
])('%s: the assignee menu', (_name, openDialog) => {
    beforeEach(async () => { await openAndSettle(openDialog); chip('assignee').click(); await flush(); });

    it('lists everyone, with the search box ready to type in', () => {
        expect(options()).toHaveLength(4);
        expect(options()[0]).toBe('Unassigned');
        expect(document.activeElement).toBe(menu().querySelector('[data-dropdown-search]'));
    });

    it('filters as you type, and Enter picks the first match', () => {
        type('jun');
        expect(options()).toHaveLength(1);
        key('Enter');
        expect($('#create-issue-assignee').value).toBe('a1');
        expect(menu()).toBeNull();
        expect(document.activeElement).toBe(chip('assignee'));
        // Opened again, it marks who is picked.
        chip('assignee').click();
        expect(menu().querySelector('.selected').textContent).toContain('Juniper');
    });

    it('says when no one matches', () => {
        type('nobody-here');
        expect(menu().querySelector('[data-dropdown-no-match]').hidden).toBe(false);
    });

    it('moves with the arrows, and Escape goes back to the dialog', () => {
        key('ArrowDown');
        key('ArrowDown');
        expect(document.activeElement.textContent).toContain('Alice');
        const reached = vi.fn();
        document.addEventListener('keydown', reached, { once: true });
        key('Escape');
        expect(menu()).toBeNull();
        expect(document.activeElement).toBe(chip('assignee'));
        expect(reached).not.toHaveBeenCalled(); // the dialog's own Escape would ask to close it
        document.removeEventListener('keydown', reached);
    });

    it('can be set back to nobody', () => {
        type('bob');
        key('Enter');
        chip('assignee').click();
        type('unassigned');
        key('Enter');
        expect($('#create-issue-assignee').value).toBe('');
        expect($('#create-issue-assignee-label').textContent).toBe('Assignee');
    });
});

it('says so when there is no one to assign', async () => {
    getAssigneeOptionList.mockReturnValue([]);
    await openAndSettle(showCreateIssueModal);
    chip('assignee').click();
    expect(menu().textContent).toContain('No team members or agents found');
});

it.each(['status', 'priority', 'type', 'estimate', 'sprint'])('the %s menu opens on a choice, moves with the arrows and picks with Enter', async (field) => {
    await openAndSettle(showCreateIssueModal);
    $('#create-issue-project').value = 'p1';
    chip(field).click();
    await flush();
    const start = document.activeElement;
    expect(menu().contains(start)).toBe(true);
    key('ArrowDown');
    expect(document.activeElement).not.toBe(start);
    const { value } = document.activeElement.dataset;
    // Handled, so the browser sends no second click to the chip.
    expect(key('Enter').defaultPrevented).toBe(true);
    expect($(`#create-issue-${field}`).value).toBe(value);
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(chip(field));
});
