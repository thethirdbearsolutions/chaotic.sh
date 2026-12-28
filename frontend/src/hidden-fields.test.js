/**
 * A team's hidden fields (CHT-2790): every control for a field, listed
 * here per field, is left out while the team hides it, and a value a ticket
 * already has still shows, read-only. A new control for one of these fields
 * belongs in CONTROLS, so this fails if it forgets to ask fieldShown().
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('./api.js', () => ({
    api: {
        getIssue: vi.fn(),
        getSprints: vi.fn(async () => []),
        getLabels: vi.fn(async () => []),
        updateTeam: vi.fn(),
        getComments: vi.fn(async () => []),
    },
}));

// Saving an edit opens the ticket again: not this test's business.
vi.mock('./issue-detail-view.js', async (importOriginal) => ({
    ...(await importOriginal()),
    viewIssue: vi.fn(async () => {}),
}));

import { api } from './api.js';
import { setCurrentTeam, getCurrentTeam } from './state.js';
import { fieldShown, hiddenFields, hiddenFieldsDiffer, typeIsSet, adoptTeam, onHiddenFieldsChanged, HIDEABLE_FIELDS } from './hidden-fields.js';
import { showCreateIssueModal, setCreateIssueField } from './issue-creation.js';
import { showEditIssueModal, handleUpdateIssue } from './issue-edit.js';
import { renderLabelsRow, renderEstimateRow, renderTypeRow } from './issue-fields.js';
import { showKeyboardShortcutsHelp } from './keyboard-help.js';
import { showInlineDropdown } from './inline-dropdown.js';
import { showCreateSubIssueModal } from './issue-creation.js';
import { paintDetailFromRow } from './issue-detail-view.js';
import { showEditTeamModal, handleUpdateTeam, setMembers, setTeams, getTeams } from './teams.js';
import { registerWsHandlers } from './ws-handlers.js';
import { dispatch } from './ws.js';
import { setCurrentUser } from './state.js';

const TEAM = { id: 'team-1', name: 'Eng', key: 'ENG', description: null };

function setup() {
    document.body.innerHTML = `
        <div id="modal-overlay" class="hidden"><div id="modal-title"></div><div id="modal-content"></div></div>
        <span id="current-team-name">Eng</span><div id="team-list"></div><div id="toast-container"></div>`;
}

const plain = { id: 'i-1', project_id: 'p-1', issue_type: 'task', estimate: null, labels: [], due_date: null };
const filled = {
    ...plain, issue_type: 'bug', estimate: 3,
    labels: [{ id: 'l-1', name: 'backend', color: '#336699' }], due_date: '2030-01-02T00:00:00Z',
};

// Each field's controls: a selector for what must be gone when it is hidden.
const CONTROLS = {
    issue_type: {
        create: ['#create-issue-type-btn'],
        edit: ['#edit-issue-type'],
        rows: (i) => renderTypeRow(i),
        rowControl: '[data-field="type"]',
        helpKey: 'Type',
    },
    estimate: {
        create: ['#create-issue-estimate-btn'],
        edit: ['#edit-issue-estimate'],
        rows: (i) => renderEstimateRow(i, 'issue-field'),
        rowControl: '[data-field="estimate"]',
        helpKey: 'Estimate',
    },
    labels: {
        create: ['#create-issue-labels-btn'],
        edit: [],
        rows: (i) => renderLabelsRow(i, 'issue-field'),
        rowControl: '[data-field="labels"]',
        helpKey: 'Labels',
    },
    due_date: { create: ['#create-issue-due-date'], edit: [] },
    templates: { create: ['#create-issue-template'], edit: [] },
};

describe('the helper', () => {
    beforeEach(() => setCurrentTeam({ ...TEAM }));

    it('lists every field the server can hide', () => {
        expect(HIDEABLE_FIELDS.map(f => f.name).sort()).toEqual(Object.keys(CONTROLS).sort());
    });

    it('shows everything for a team without the setting (an older server)', () => {
        expect(hiddenFields()).toEqual([]);
        for (const name of Object.keys(CONTROLS)) expect(fieldShown(name)).toBe(true);
        setCurrentTeam(null);
        expect(fieldShown('estimate')).toBe(true);
    });

    it('reads the current team', () => {
        setCurrentTeam({ ...TEAM, hidden_fields: ['estimate'] });
        expect(fieldShown('estimate')).toBe(false);
        expect(fieldShown('labels')).toBe(true);
    });

    it('compares lists in any order, and a type is set unless it is task', () => {
        expect(hiddenFieldsDiffer({ hidden_fields: ['a', 'b'] }, { hidden_fields: ['b', 'a'] })).toBe(false);
        expect(hiddenFieldsDiffer({ hidden_fields: ['a'] }, {})).toBe(true);
        expect(typeIsSet('task')).toBe(false);
        expect(typeIsSet(null)).toBe(false);
        expect(typeIsSet('bug')).toBe(true);
    });
});

describe('adoptTeam', () => {
    beforeEach(() => { setup(); setCurrentTeam({ ...TEAM, hidden_fields: [] }); });

    it('takes a fresher copy and tells listeners when the hidden list changed', () => {
        const heard = vi.fn();
        const stop = onHiddenFieldsChanged(heard);
        expect(adoptTeam({ id: 'team-1', hidden_fields: ['labels'] })).toBe(true);
        expect(getCurrentTeam().hidden_fields).toEqual(['labels']);
        expect(getCurrentTeam().key).toBe('ENG'); // fields the copy lacks are kept
        expect(heard).toHaveBeenCalledTimes(1);
        // A rename alone is taken but redraws nothing.
        expect(adoptTeam({ id: 'team-1', name: 'Renamed', hidden_fields: ['labels'] })).toBe(false);
        expect(document.getElementById('current-team-name').textContent).toBe('Renamed');
        expect(heard).toHaveBeenCalledTimes(1);
        stop();
    });

    it('ignores a copy older than the one held: events can arrive out of order', () => {
        setCurrentTeam({ ...TEAM, hidden_fields: ['labels'], updated_at: '2030-01-01T00:00:02Z' });
        expect(adoptTeam({ id: 'team-1', hidden_fields: [], updated_at: '2030-01-01T00:00:01Z' })).toBe(false);
        expect(getCurrentTeam().hidden_fields).toEqual(['labels']);
        expect(adoptTeam({ id: 'team-1', hidden_fields: [], updated_at: '2030-01-01T00:00:03Z' })).toBe(true);
    });

    it("ignores another team's row", () => {
        expect(adoptTeam({ id: 'team-2', hidden_fields: ['labels'] })).toBe(false);
        expect(getCurrentTeam().hidden_fields).toEqual([]);
    });
});

describe.each(Object.keys(CONTROLS))('hiding %s', (field) => {
    const c = CONTROLS[field];
    beforeEach(() => {
        setup();
        setCurrentTeam({ ...TEAM, hidden_fields: [field] });
    });

    it('leaves its controls out of New issue, and keeps the others', () => {
        showCreateIssueModal('p-1');
        for (const sel of c.create) expect(document.querySelector(sel), sel).toBeNull();
        for (const [other, oc] of Object.entries(CONTROLS)) {
            if (other === field) continue;
            for (const sel of oc.create) expect(document.querySelector(sel), sel).not.toBeNull();
        }
        // Choosing a value for a field without a chip doesn't throw.
        expect(() => setCreateIssueField('type', 'task', 'Task')).not.toThrow();
    });

    it('shows everything when nothing is hidden', () => {
        setCurrentTeam({ ...TEAM, hidden_fields: [] });
        showCreateIssueModal('p-1');
        for (const sel of c.create) expect(document.querySelector(sel), sel).not.toBeNull();
    });

    if (c.edit.length) {
        it('leaves its control out of Edit Issue, shows a set value read-only, and leaves it unsent', async () => {
            api.getIssue.mockResolvedValueOnce({ ...plain, title: 'T', status: 'todo', priority: 'low' });
            await showEditIssueModal('i-1');
            for (const sel of c.edit) expect(document.querySelector(sel), sel).toBeNull();
            expect(document.getElementById('modal-content').textContent).not.toMatch(field === 'estimate' ? /Estimate/ : /Type/);

            api.getIssue.mockResolvedValueOnce({ ...filled, title: 'T', status: 'todo', priority: 'low' });
            await showEditIssueModal('i-1');
            for (const sel of c.edit) expect(document.querySelector(sel), sel).toBeNull();
            expect(document.getElementById('modal-content').textContent).toMatch(field === 'estimate' ? /Estimate/ : /Bug/);

            api.updateIssue = vi.fn(async () => ({ id: 'i-1' }));
            await handleUpdateIssue({ preventDefault() {} }, 'i-1');
            expect(api.updateIssue).toHaveBeenCalledTimes(1);
            const sent = api.updateIssue.mock.calls[0][1];
            expect(sent.title).toBe('T');
            expect(sent).not.toHaveProperty(field);
        });
    }

    if (c.rows) {
        it('has no row that opens a picker; a set value shows read-only', () => {
            const empty = document.createElement('div');
            empty.innerHTML = c.rows(plain);
            expect(empty.querySelector('.property-row')).toBeNull();

            const set = document.createElement('div');
            set.innerHTML = c.rows(filled);
            expect(set.querySelector(c.rowControl)).toBeNull();
            expect(set.querySelector('[data-action]')).toBeNull();
            expect(set.querySelector('.property-row')).not.toBeNull();
        });

        it('keeps the row that opens a picker while shown', () => {
            setCurrentTeam({ ...TEAM, hidden_fields: [] });
            const el = document.createElement('div');
            el.innerHTML = c.rows(plain);
            expect(el.querySelector(c.rowControl)).not.toBeNull();
        });

        it('leaves its key out of the keyboard help, and its picker never opens', async () => {
            showKeyboardShortcutsHelp();
            const lines = [...document.querySelectorAll('.shortcut-description')].map(e => e.textContent);
            expect(lines).not.toContain(c.helpKey);
            expect(lines).toContain('Status');

            const pickerType = { issue_type: 'type', estimate: 'estimate', labels: 'labels' }[field];
            const anchor = document.createElement('button');
            document.body.append(anchor);
            await showInlineDropdown({ preventDefault() {}, currentTarget: anchor }, pickerType, 'i-1', anchor);
            expect(document.querySelector('.inline-dropdown')).toBeNull();
        });
    }
});

describe('more places (PR #980 review)', () => {
    beforeEach(() => {
        setup();
        setCurrentTeam({ ...TEAM, hidden_fields: ['issue_type', 'estimate', 'labels'] });
    });

    it('leaves the chips out of New sub-issue too', () => {
        showCreateSubIssueModal('parent-1', 'p-1');
        for (const sel of ['#create-issue-type-btn', '#create-issue-estimate-btn', '#create-issue-labels-btn']) {
            expect(document.querySelector(sel), sel).toBeNull();
        }
        expect(document.querySelector('#create-issue-assignee-btn')).not.toBeNull();
    });

    it('leaves unset hidden fields out of the first paint from a list row, and keeps set ones', () => {
        document.body.innerHTML += '<div id="issue-detail-view"><div id="issue-detail-content"></div></div>';
        paintDetailFromRow({ ...plain, identifier: 'ENG-1', title: 'T', status: 'todo', priority: 'low' });
        const view = document.getElementById('issue-detail-view');
        for (const f of ['type', 'labels', 'estimate']) expect(view.querySelector(`[data-row="${f}"]`), f).toBeNull();
        paintDetailFromRow({ ...filled, identifier: 'ENG-2', title: 'T', status: 'todo', priority: 'low' });
        for (const f of ['type', 'labels', 'estimate']) expect(view.querySelector(`[data-row="${f}"]`), f).not.toBeNull();
    });
});

describe('Edit Team → Fields', () => {
    beforeEach(() => {
        setup();
        setCurrentUser({ id: 'u-1', name: 'Alice' });
        setMembers([{ user_id: 'u-1', role: 'admin' }]);
        setCurrentTeam({ ...TEAM, hidden_fields: ['labels'] });
    });

    it('sends only the switches turned since it opened', async () => {
        showEditTeamModal();
        const box = (n) => document.querySelector(`[data-team-field="${n}"]`);
        expect(box('labels').checked).toBe(false);
        expect(box('estimate').checked).toBe(true);
        box('estimate').checked = false;
        box('labels').checked = true;
        api.updateTeam.mockResolvedValueOnce({ ...TEAM, hidden_fields: ['estimate'] });
        await handleUpdateTeam({ preventDefault() {} });
        const sent = api.updateTeam.mock.calls.at(-1)[1];
        expect(sent.hide_fields).toEqual(['estimate']);
        expect(sent.show_fields).toEqual(['labels']);
        expect(sent).not.toHaveProperty('hidden_fields');
        expect(getCurrentTeam().hidden_fields).toEqual(['estimate']);
    });

    it('sends no field change when no switch turned, and is not shown to a member', async () => {
        showEditTeamModal();
        api.updateTeam.mockResolvedValueOnce({ ...TEAM, hidden_fields: ['labels'] });
        await handleUpdateTeam({ preventDefault() {} });
        const sent = api.updateTeam.mock.calls.at(-1)[1];
        expect(sent).not.toHaveProperty('hide_fields');
        expect(sent).not.toHaveProperty('show_fields');
        setMembers([{ user_id: 'u-1', role: 'member' }]);
        showEditTeamModal();
        expect(document.getElementById('team-fields')).toBeNull();
    });
});

describe('a change from another admin', () => {
    beforeEach(() => {
        setup();
        setCurrentTeam({ ...TEAM, hidden_fields: [] });
    });

    it('arrives over the websocket and patches the team menu row, so switching back keeps it', () => {
        registerWsHandlers();
        setTeams([{ ...TEAM, hidden_fields: [] }, { id: 'team-2', name: 'Ops', key: 'OPS', hidden_fields: [] }]);
        dispatch({ entity: 'team', type: 'updated', data: { ...TEAM, hidden_fields: ['estimate'] } });
        expect(fieldShown('estimate')).toBe(false);
        expect(getTeams().find(t => t.id === 'team-1').hidden_fields).toEqual(['estimate']);
        expect(getTeams().find(t => t.id === 'team-2').hidden_fields).toEqual([]);
    });
});
