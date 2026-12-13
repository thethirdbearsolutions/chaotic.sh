/**
 * The Issues view's address after in-app navigation (CHT-1784).
 *
 * A file of its own because it needs jsdom's real `window.location` and
 * `history`: the other issues-filter tests replace `window.location` with a
 * plain object, and that sticks for the rest of their file.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('./api.js', () => ({
    api: { getLabels: vi.fn() },
}));
vi.mock('./assignees.js', () => ({
    selectAssigneeFilter: vi.fn(),
}));
vi.mock('./projects.js', () => ({
    getProjects: vi.fn(() => []),
    projectIdFromUrlParam: vi.fn((v) => v || null),
    projectUrlParam: vi.fn((id) => id),
    looksLikeProjectId: vi.fn(() => false),
}));
vi.mock('./state.js', () => ({
    getCurrentTeam: vi.fn(() => ({ id: 'team-1' })),
    getCurrentProject: vi.fn(() => 'proj-1'),
    setCurrentProject: vi.fn(),
}));

import { api } from './api.js';
import {
    loadFiltersFromUrl,
    populateLabelFilter,
    syncFiltersToUrl,
    syncFiltersToUrlOnEntry,
} from './issues-filter.js';

const LABELS = [
    { id: 'lbl-1', name: 'Bug', color: '#ff0000' },
    { id: 'lbl-2', name: 'Feature', color: '#00ff00' },
];

const STATUSES = ['backlog', 'todo', 'in_progress', 'in_review', 'done', 'canceled'];
const PRIORITIES = ['urgent', 'high', 'medium', 'low'];

function checkboxes(values) {
    return values.map(v => `<label class="multi-select-option"><input type="checkbox" value="${v}"></label>`).join('');
}

function check(dropdownId, value) {
    document.querySelector(`#${dropdownId} input[value="${value}"]`).checked = true;
}

function address() {
    return window.location.pathname + window.location.search;
}

describe('the Issues address after in-app navigation (CHT-1784)', () => {
    let original;

    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        original = address();
        api.getLabels.mockResolvedValue(LABELS);
        document.body.innerHTML = `
            <div id="status-filter-dropdown"><span class="multi-select-label"></span>
                <div class="multi-select-options">${checkboxes(STATUSES)}</div></div>
            <div id="priority-filter-dropdown"><span class="multi-select-label"></span>
                <div class="multi-select-options">${checkboxes(PRIORITIES)}</div></div>
            <div id="label-filter-dropdown"><span class="multi-select-label"></span>
                <div class="multi-select-options"></div></div>
            <div id="exclude-label-filter-dropdown"><span class="multi-select-label"></span>
                <div class="multi-select-options"></div></div>
            <select id="sprint-filter"><option value="">All Sprints</option></select>
            <select id="issue-type-filter"><option value="">All</option></select>
            <select id="group-by-select"><option value="">None</option></select>
            <select id="sort-by-select"><option value="created-desc">Newest</option></select>
        `;
        history.replaceState(null, '', '/issues');
    });

    afterEach(() => {
        history.replaceState(null, '', original);
    });

    // The ticket's repro: filters set on /issues, then Board, then Issues,
    // which the router pushes as /issues?project=... alone.
    it('puts every filter back in the address after Board and back, labels included', async () => {
        loadFiltersFromUrl(() => {});
        await populateLabelFilter();
        document.querySelectorAll('#status-filter-dropdown input').forEach(cb => { cb.checked = false; }); // All
        check('priority-filter-dropdown', 'high');
        check('label-filter-dropdown', 'lbl-2');
        check('exclude-label-filter-dropdown', 'lbl-1');
        syncFiltersToUrl();
        const withFilters = address();
        expect(withFilters).toContain('label=lbl-2');

        history.pushState({ view: 'board' }, '', '/board?project=proj-1');
        history.pushState({ view: 'issues' }, '', '/issues?project=proj-1');
        const historyLength = history.length;

        // Entering the view: the label options are still loading.
        loadFiltersFromUrl(() => {});
        let releaseLabels;
        api.getLabels.mockReturnValueOnce(new Promise((r) => { releaseLabels = r; }));
        const labelsReady = populateLabelFilter();
        expect(address()).toBe('/issues?project=proj-1');

        releaseLabels(LABELS);
        expect(syncFiltersToUrlOnEntry({ labelsLoaded: await labelsReady })).toBe(true);

        const params = new URLSearchParams(window.location.search);
        expect(params.get('status')).toBe('all');
        expect(params.getAll('priority')).toEqual(['high']);
        expect(params.getAll('label')).toEqual(['lbl-2']);
        expect(params.getAll('exclude_label')).toEqual(['lbl-1']);
        expect(params.get('project')).toBe('proj-1');
        expect(address()).toBe(withFilters);
        expect(localStorage.getItem('chaotic_issues_filters_team-1')).toBe(window.location.search.slice(1));
        // Replaced, not pushed: Back still goes to Board.
        expect(history.length).toBe(historyLength);
        expect(history.state).toEqual({ view: 'issues' });
    });

    it('leaves the address alone when the labels did not load', async () => {
        history.replaceState(null, '', '/issues?project=proj-1&label=lbl-2');
        api.getLabels.mockRejectedValueOnce(new Error('down'));
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const labelsLoaded = await populateLabelFilter();
        expect(labelsLoaded).toBe(false);
        expect(syncFiltersToUrlOnEntry({ labelsLoaded })).toBe(false);
        expect(address()).toBe('/issues?project=proj-1&label=lbl-2');
        console.error.mockRestore();
    });

    it('leaves the address alone when its sprint did not survive the sprint options', () => {
        history.replaceState(null, '', '/issues?project=proj-1&sprint=s-9');
        expect(syncFiltersToUrlOnEntry({ labelsLoaded: true, urlSprint: 's-9' })).toBe(false);
        expect(address()).toBe('/issues?project=proj-1&sprint=s-9');
    });

    it('writes when the address sprint is selected', () => {
        const sprintFilter = document.getElementById('sprint-filter');
        sprintFilter.insertAdjacentHTML('beforeend', '<option value="s-9">S9</option>');
        sprintFilter.value = 's-9';
        check('priority-filter-dropdown', 'low');
        history.replaceState(null, '', '/issues?project=proj-1&sprint=s-9');
        expect(syncFiltersToUrlOnEntry({ labelsLoaded: true, urlSprint: 's-9' })).toBe(true);
        const params = new URLSearchParams(window.location.search);
        expect(params.get('sprint')).toBe('s-9');
        expect(params.getAll('priority')).toEqual(['low']);
    });

    it('does not write /issues over another page', () => {
        history.replaceState(null, '', '/issue/CHT-1');
        expect(syncFiltersToUrlOnEntry({ labelsLoaded: true })).toBe(false);
        expect(address()).toBe('/issue/CHT-1');
    });
});
