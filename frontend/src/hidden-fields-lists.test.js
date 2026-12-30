/**
 * A team's hidden fields in the lists (CHT-2791): the issue list's rows and
 * its Filter and Display menus, the sprint page, the issue tooltip and the
 * query page's column picker. Every control for a field, listed here per
 * field, is left out while the team hides it; a value a ticket already has
 * still shows, read-only. A new control for one of these fields belongs in
 * CONTROLS, so this fails if it forgets to ask fieldShown().
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { served } from './sprint.fixture.js';

vi.mock('./api.js', () => ({
    api: {
        getLabels: vi.fn(async () => []),
        getSprints: vi.fn(async () => []),
        getSprint: vi.fn(),
        getIssues: vi.fn(async () => []),
        getSprintTransactions: vi.fn(async () => []),
        getDocuments: vi.fn(async () => []),
        getComments: vi.fn(async () => []),
        getTeamIssues: vi.fn(async () => []),
        queryIssues: vi.fn(async () => ({ issues: [], total: 0, where: '', order: '' })),
    },
}));

import { api } from './api.js';
import { setCurrentTeam, setCurrentView, setIssues, setLabels } from './state.js';
import { HIDEABLE_FIELDS, adoptTeam } from './hidden-fields.js';
import { renderIssueRow, renderIssues } from './issue-list.js';
import { renderFilterMenuCategories, renderDisplayMenuOptions, showFilterCategoryOptions, updateFilterChips } from './issues-render.js';
import {
    populateLabelFilter, loadFiltersFromUrl, syncFiltersToUrl, getTotalFilterCount, teamHasNoLabels,
    _resetLabelCountForTest,
} from './issues-filter.js';
import { loadIssues } from './issues-view.js';
import { setMyIssues, renderMyIssues } from './dashboard.js';
import { setProjects } from './projects.js';
import { loadQueryView } from './query-view.js';
import { renderEpicPage } from './epic-detail-view.js';
import { showInlineDropdown } from './inline-dropdown.js';
import { tooltipHtml } from './issue-tooltip.js';
import { pickableColumns, DEFAULT_COLUMNS } from './query-view.js';
import { viewSprint } from './sprints.js';
import { renderBoardCard } from './board.js';
import { registerWsHandlers } from './ws-handlers.js';

const TEAM = { id: 'team-1', name: 'Eng', key: 'ENG' };
const hide = (...fields) => setCurrentTeam({ ...TEAM, hidden_fields: fields });

const plain = {
    id: 'i-1', identifier: 'ENG-1', title: 'Plain', status: 'todo', priority: 'medium', project_id: 'p-1',
    issue_type: 'task', estimate: null, labels: [], due_date: null, created_at: '2030-01-01T00:00:00Z',
};
const filled = {
    ...plain, id: 'i-2', identifier: 'ENG-2', title: 'Filled', issue_type: 'bug', estimate: 3,
    labels: [{ id: 'l-1', name: 'backend', color: '#336699' }], due_date: '2030-01-02T00:00:00Z',
};

function setup() {
    document.body.innerHTML = `
        <div class="main-content">
            <div id="issues-view" class="view">
                <div id="filter-menu-dropdown"><div id="filter-menu-categories"></div><div id="filter-menu-options"></div></div>
                <span id="filter-count-badge" class="hidden"></span>
                <div id="display-menu-dropdown"></div>
                <div id="filter-chips-row" class="hidden"></div>
                <select id="issue-type-filter"><option value="">All</option><option value="bug">Bug</option></select>
                <select id="assignee-filter"><option value=""></option></select>
                <select id="sprint-filter"><option value=""></option></select>
                <select id="group-by-select"><option value=""></option><option value="status">Status</option><option value="type">Type</option></select>
                <select id="sort-by-select"><option value="created-desc"></option></select>
                <div class="multi-select-dropdown" id="label-filter-dropdown"><span class="multi-select-label"></span><div class="multi-select-options"></div></div>
                <div class="multi-select-dropdown" id="exclude-label-filter-dropdown"><span class="multi-select-label"></span><div class="multi-select-options"></div></div>
                <div id="issues-list"></div>
            </div>
        </div>`;
}

function html(markup) {
    const div = document.createElement('div');
    div.innerHTML = markup;
    return div;
}

function filterMenu() {
    renderFilterMenuCategories();
    renderDisplayMenuOptions();
    return document.body;
}

function groupedList() {
    document.getElementById('group-by-select').value = 'status';
    setIssues([plain, filled]);
    renderIssues();
    return document.getElementById('issues-list');
}

function epicPage() {
    const epic = { ...plain, id: 'e-1', identifier: 'ENG-9', title: 'Goal', issue_type: 'epic', description: '' };
    return html(renderEpicPage({
        epic, progress: null, inbox: [],
        overview: { tickets: [plain, { ...filled, status: 'done' }], issues: [plain, filled], documents: [], activities: [], more_activity: false },
    }));
}

async function sprintPage() {
    api.getSprint.mockResolvedValue(served({ id: 's-1', name: 'Sprint 1', status: 'active', budget: 20, points_spent: 3, project_id: 'p-1' }));
    api.getIssues.mockResolvedValue([plain, { ...filled, status: 'done' }]);
    await viewSprint('s-1', false);
    return document.getElementById('sprint-detail-view');
}

// Each field's controls in the lists, as selectors that must find nothing
// while the field is hidden, on the surface each is drawn on. `plain`
// rows are drawn for a ticket with no value set.
const CONTROLS = {
    issue_type: {
        filterMenu: ['[data-category="type"]', '[data-action="set-group-by"][data-value="type"]'],
        plainRow: ['.issue-type-badge', '.type-btn'],
        filledRow: ['.type-btn'],
        tooltip: ['.issue-tooltip-type'],
        columns: ['type'],
    },
    estimate: {
        plainRow: ['.estimate-btn'],
        filledRow: ['.estimate-btn'],
        list: ['.group-points', '.summary-points'],
        epic: ['.epic-points'],
        sprint: ['[data-stat="points"]'],
        columns: ['estimate'],
    },
    labels: {
        filterMenu: ['[data-category="labels"]', '[data-category="exclude_labels"]'],
        columns: ['labels'],
    },
    due_date: { columns: ['due'] },
    // Templates have no control in the lists.
    templates: {},
};

async function surfaces() {
    setup();
    return {
        filterMenu: filterMenu(),
        plainRow: html(renderIssueRow(plain)),
        filledRow: html(renderIssueRow(filled)),
        tooltip: html(tooltipHtml(plain)),
        list: groupedList(),
        epic: epicPage(),
        sprint: await sprintPage(),
    };
}

describe('the lists cover every field a team can hide', () => {
    it('has an entry for each', () => {
        expect(Object.keys(CONTROLS).sort()).toEqual(HIDEABLE_FIELDS.map(f => f.name).sort());
    });
});

describe.each(Object.keys(CONTROLS))('hiding %s in the lists', (field) => {
    const controls = CONTROLS[field];
    const places = Object.keys(controls).filter(k => k !== 'columns');

    it('draws each of its controls while shown', async () => {
        setCurrentTeam({ ...TEAM, hidden_fields: [] });
        const drawn = await surfaces();
        for (const place of places) {
            for (const selector of controls[place]) {
                expect(drawn[place].querySelector(selector), `${place}: ${selector}`).not.toBeNull();
            }
        }
        for (const col of controls.columns || []) {
            expect(pickableColumns(DEFAULT_COLUMNS).map(c => c.id)).toContain(col);
        }
    });

    it('leaves every one of them out while hidden', async () => {
        hide(field);
        const drawn = await surfaces();
        for (const place of places) {
            for (const selector of controls[place]) {
                expect(drawn[place].querySelector(selector), `${place}: ${selector}`).toBeNull();
            }
        }
        for (const col of controls.columns || []) {
            expect(pickableColumns(DEFAULT_COLUMNS).map(c => c.id)).not.toContain(col);
        }
    });
});

describe('a value a ticket has still shows, read-only', () => {
    beforeEach(() => hide('issue_type', 'estimate', 'labels', 'due_date'));

    it('in a list row: the type unless task, the estimate and labels, with no button', () => {
        const row = html(renderIssueRow(filled));
        expect(row.querySelector('.issue-type-badge').textContent).toBe('Bug');
        expect(row.querySelector('.estimate-badge').textContent).toBe('3 points');
        expect(row.querySelector('.estimate-badge').closest('button')).toBeNull();
        expect(row.querySelector('.issue-label').textContent).toBe('backend');
        expect(row.querySelector('.issue-label').closest('button')).toBeNull();
        expect(row.querySelector('[data-dropdown-type="estimate"], [data-dropdown-type="labels"], [data-dropdown-type="type"]')).toBeNull();
    });

    it('in the tooltip and on a board card', () => {
        const tip = html(tooltipHtml(filled));
        expect(tip.querySelector('.issue-tooltip-type').textContent).toBe('bug');
        expect(tip.querySelector('.issue-tooltip-estimate').textContent).toBe('3pt');
        const card = html(renderBoardCard(filled));
        expect(card.querySelector('.estimate-badge').textContent).toBe('3 points');
        expect(card.querySelector('.issue-label').textContent).toBe('backend');
        expect(html(renderBoardCard(plain)).querySelector('.estimate-badge, .issue-label')).toBeNull();
    });

    it("in a sprint's rows, with no sum of estimates", async () => {
        const page = await sprintPage();
        expect(page.querySelector('.badge-estimate').textContent).toBe('3pt');
        expect(page.textContent).not.toContain('Points done of scope');
        expect(page.textContent).toContain('Budget spent'); // the budget is the sprint's, not an estimate
    });

    it('in the query page: a column a saved link names stays pickable', () => {
        const ids = pickableColumns([...DEFAULT_COLUMNS, 'estimate', 'due']).map(c => c.id);
        expect(ids).toContain('estimate');
        expect(ids).toContain('due');
        expect(ids).not.toContain('labels');
        expect(ids).not.toContain('type');
    });
});

describe('a filter already in the address', () => {
    beforeEach(async () => {
        setup();
        setCurrentTeam({ ...TEAM, hidden_fields: [] });
        api.getLabels.mockResolvedValue([{ id: 'l-1', name: 'backend', color: '#336699' }]);
        await populateLabelFilter();
        hide('issue_type', 'labels');
        history.replaceState({}, '', '/issues?issue_type=bug&label=l-1&exclude_label=l-1');
        loadFiltersFromUrl(() => {});
    });

    it('keeps applying, and keeps its chip and its clear button', () => {
        expect(getTotalFilterCount()).toBe(3); // type, label, excluded label
        updateFilterChips();
        const chips = [...document.querySelectorAll('#filter-chips-row .filter-chip')];
        const byLabel = (l) => chips.find(c => c.querySelector('.filter-chip-label').textContent === `${l}:`);
        expect(byLabel('Type').querySelector('[data-action="clear-type-filter"]')).not.toBeNull();
        expect(byLabel('Labels').querySelector('[data-action="clear-label-filter-new"]')).not.toBeNull();
        expect(byLabel('Excluded Labels').querySelector('[data-action="clear-exclude-label-filter-new"]')).not.toBeNull();
        syncFiltersToUrl();
        const params = new URLSearchParams(window.location.search);
        expect(params.get('issue_type')).toBe('bug');
        expect(params.get('label')).toBe('l-1');
    });

    it('has no control to add another, and a hidden category opens Status', () => {
        renderFilterMenuCategories();
        const keys = [...document.querySelectorAll('.filter-menu-category')].map(c => c.dataset.category);
        expect(keys).toEqual(['status', 'priority', 'assignee', 'sprint']);
        showFilterCategoryOptions('type');
        expect(document.querySelector('#filter-menu-options .filter-options-title').textContent).toBe('Status');
    });
});

describe('labels with none to pick', () => {
    beforeEach(() => { setup(); _resetLabelCountForTest(); setLabels([]); setCurrentTeam({ ...TEAM, hidden_fields: [] }); });

    const offered = () => {
        renderFilterMenuCategories();
        return [...document.querySelectorAll('.filter-menu-category')].map(c => c.dataset.category);
    };

    it('stay in the menu until the load answers, then go when the team has none', async () => {
        let answer;
        api.getLabels.mockReturnValueOnce(new Promise((resolve) => { answer = resolve; }));
        const loading = populateLabelFilter();
        expect(offered()).toContain('labels'); // no flicker: not hidden before the load says so
        answer([]);
        await loading;
        expect(teamHasNoLabels()).toBe(true);
        expect(offered()).not.toContain('labels');
        expect(offered()).not.toContain('exclude_labels');
    });

    it('come back once the team has one, and stay after a failed load', async () => {
        api.getLabels.mockResolvedValueOnce([]);
        await populateLabelFilter();
        api.getLabels.mockResolvedValueOnce([{ id: 'l-1', name: 'backend', color: '#336699' }]);
        await populateLabelFilter();
        expect(offered()).toContain('labels');
        api.getLabels.mockRejectedValueOnce(new Error('offline'));
        vi.spyOn(console, 'error').mockImplementation(() => {});
        await populateLabelFilter();
        expect(offered()).toContain('labels');
    });

    it('come back when a failed load follows a load that found none: not knowing is not none', async () => {
        api.getLabels.mockResolvedValueOnce([]);
        await populateLabelFilter();
        expect(offered()).not.toContain('labels');
        api.getLabels.mockRejectedValueOnce(new Error('offline'));
        vi.spyOn(console, 'error').mockImplementation(() => {});
        await populateLabelFilter();
        expect(offered()).toContain('labels');
    });

    it('come back as soon as a label is made, from any picker', async () => {
        api.getLabels.mockResolvedValueOnce([]);
        await populateLabelFilter();
        expect(offered()).not.toContain('labels');
        setLabels([{ id: 'l-9', name: 'new', color: '#336699' }]);
        expect(offered()).toContain('labels');
    });

    it('ignore a load that answers after the team changed', async () => {
        let answer;
        api.getLabels.mockReturnValueOnce(new Promise((resolve) => { answer = resolve; }));
        const loading = populateLabelFilter();
        setCurrentTeam({ ...TEAM, id: 'team-other', hidden_fields: [] });
        answer([]);
        expect(await loading).toBe(false);
        expect(teamHasNoLabels()).toBe(false);
        setCurrentTeam({ ...TEAM, hidden_fields: [] });
        expect(teamHasNoLabels()).toBe(false);
    });

    it("are another team's answer only for that team", async () => {
        api.getLabels.mockResolvedValueOnce([]);
        await populateLabelFilter();
        setCurrentTeam({ ...TEAM, id: 'team-other', hidden_fields: [] });
        expect(teamHasNoLabels()).toBe(false);
        expect(offered()).toContain('labels');
    });
});

describe('a change to the hidden list, live', () => {
    let registered = false;
    beforeEach(() => {
        if (!registered) registerWsHandlers();
        registered = true;
        setup();
        setCurrentTeam({ ...TEAM, hidden_fields: [] });
    });

    it('redraws a painted Issues list, and gives focus on a control it took away to the row title', async () => {
        setCurrentView('issues');
        setProjects([{ id: 'p-1', key: 'ENG', name: 'Eng' }]);
        api.getTeamIssues.mockResolvedValue([filled]);
        api.getIssues.mockResolvedValue([filled]);
        await loadIssues();
        const list = document.getElementById('issues-list');
        const btn = list.querySelector('.estimate-btn');
        expect(btn).not.toBeNull();
        btn.focus();
        adoptTeam({ id: TEAM.id, hidden_fields: ['estimate'] });
        expect(list.querySelector('.estimate-btn')).toBeNull();
        expect(list.querySelector('.estimate-badge').textContent).toBe('3 points');
        expect(document.activeElement).toBe(list.querySelector('.issue-title'));
    });

    it('redraws My Issues, focus included', () => {
        document.body.insertAdjacentHTML('beforeend', '<div id="my-issues-list"></div>');
        setCurrentView('my-issues');
        setMyIssues([filled]);
        renderMyIssues();
        const list = document.getElementById('my-issues-list');
        list.querySelector('.estimate-btn').focus();
        adoptTeam({ id: TEAM.id, hidden_fields: ['estimate'] });
        expect(list.querySelector('.estimate-btn')).toBeNull();
        expect(document.activeElement).toBe(list.querySelector('.issue-title'));
    });

    it("redraws the query page's column picker", async () => {
        document.body.insertAdjacentHTML('beforeend', '<div id="query-columns-menu"></div><div id="query-results"></div>');
        history.replaceState({}, '', '/query?scope=team');
        setCurrentView('query');
        await loadQueryView();
        const menu = document.getElementById('query-columns-menu');
        expect(menu.querySelector('input[value="estimate"]')).not.toBeNull();
        adoptTeam({ id: TEAM.id, hidden_fields: ['estimate'] });
        expect(menu.querySelector('input[value="estimate"]')).toBeNull();
    });

    it('closes an open picker for the field it hides, and only that', async () => {
        setCurrentView('issues');
        setIssues([filled]);
        const anchor = document.createElement('button');
        document.body.appendChild(anchor);
        const event = { preventDefault() {}, stopPropagation() {}, currentTarget: anchor };
        await showInlineDropdown(event, 'priority', filled.id, anchor);
        expect(document.querySelector('.inline-dropdown')).not.toBeNull();
        adoptTeam({ id: TEAM.id, hidden_fields: ['estimate'] });
        expect(document.querySelector('.inline-dropdown')).not.toBeNull(); // priority is not hidden
        await showInlineDropdown(event, 'labels', filled.id, anchor);
        expect(document.querySelector('.inline-dropdown[data-dropdown-type="labels"]')).not.toBeNull();
        adoptTeam({ id: TEAM.id, hidden_fields: ['estimate', 'labels'] });
        expect(document.querySelector('.inline-dropdown')).toBeNull();
    });

    it('redraws the Filter menu, the Display menu and the open sprint', async () => {
        api.getLabels.mockResolvedValue([{ id: 'l-1', name: 'backend', color: '#336699' }]);
        await populateLabelFilter();
        // The sprint page, drawn while estimates show.
        const page = await sprintPage();
        expect(page.textContent).toContain('Points done of scope');
        adoptTeam({ id: TEAM.id, hidden_fields: ['estimate'] });
        expect(page.textContent).not.toContain('Points done of scope');

        // The Issues view with both menus open.
        page.classList.add('hidden');
        document.getElementById('issues-view').classList.remove('hidden');
        setCurrentView('issues');
        filterMenu();
        expect(document.querySelector('[data-category="type"]')).not.toBeNull();
        adoptTeam({ id: TEAM.id, hidden_fields: ['estimate', 'issue_type'] });
        expect(document.querySelector('[data-category="type"]')).toBeNull();
        expect(document.querySelector('[data-action="set-group-by"][data-value="type"]')).toBeNull();
    });
});
