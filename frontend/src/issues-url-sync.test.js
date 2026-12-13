/**
 * Entering the Issues view, against the real filter modules (CHT-1784).
 *
 * A file of its own because it needs jsdom's real `window.location` and
 * `history`: the other issues-view and issues-filter tests replace
 * `window.location` with a plain object, and that sticks for the rest of
 * their file.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('./state.js', () => ({
    getActiveFilterCategory: vi.fn(() => 'status'),
    setActiveFilterCategory: vi.fn(),
    getCurrentUser: vi.fn(() => ({ id: 'user-1', name: 'Test User' })),
    getIssues: vi.fn(() => []),
    setIssues: vi.fn(),
    setDetailNavContext: vi.fn(),
    getSearchDebounceTimer: vi.fn(() => null),
    setSearchDebounceTimer: vi.fn(),
    setSelectedIssueIndex: vi.fn(),
    getCurrentTeam: vi.fn(() => ({ id: 'team-1' })),
    setCurrentTeam: vi.fn(),
    getCurrentProject: vi.fn(() => 'proj-1'),
    setCurrentProject: vi.fn(),
    getCurrentView: vi.fn(() => 'issues'),
    subscribe: vi.fn(),
}));
vi.mock('./projects.js', () => ({
    getProjects: vi.fn(() => [{ id: 'proj-1', key: 'proj-1' }]),
    projectIdFromUrlParam: vi.fn((v) => v || null),
    projectUrlParam: vi.fn((id) => id),
    looksLikeProjectId: vi.fn(() => false),
}));
vi.mock('./teams.js', () => ({
    getMembers: vi.fn(() => []),
}));
vi.mock('./sprints.js', () => ({
    ensureSprintCacheForIssues: vi.fn(),
    getCachedCurrentSprintId: vi.fn(() => undefined),
    setCachedCurrentSprintId: vi.fn(),
    getSprintCache: vi.fn(() => ({})),
}));
vi.mock('./inline-dropdown.js', () => ({
    withEditsInFlight: vi.fn((issue) => issue),
}));
vi.mock('./issue-list.js', () => ({
    renderIssues: vi.fn(),
}));
vi.mock('./ui.js', () => ({
    showApiError: vi.fn(),
    showToast: vi.fn(),
}));
vi.mock('./event-delegation.js', () => ({
    registerActions: vi.fn(),
}));
vi.mock('./api.js', () => ({
    api: {
        getIssues: vi.fn().mockResolvedValue([]),
        getTeamIssues: vi.fn().mockResolvedValue([]),
        getLabels: vi.fn(),
        getSprints: vi.fn(),
    },
}));

import { api } from './api.js';
import { getCurrentTeam, getCurrentProject, getCurrentView } from './state.js';
import { clearIssueStore } from './issue-store.js';
import { enterIssuesView, populateLabelFilter, syncFiltersToUrl } from './issues-view.js';

const LABELS = [
    { id: 'lbl-1', name: 'Bug', color: '#ff0000' },
    { id: 'lbl-2', name: 'Feature', color: '#00ff00' },
];
const SPRINTS = [
    { id: 's-1', name: 'Sprint 1', status: 'active' },
    { id: 's-2', name: 'Sprint 2', status: 'planned' },
];

const STATUSES = ['backlog', 'todo', 'in_progress', 'in_review', 'done', 'canceled'];
const PRIORITIES = ['urgent', 'high', 'medium', 'low'];

function checkboxes(values) {
    return values.map(v => `<label class="multi-select-option"><input type="checkbox" value="${v}"></label>`).join('');
}

function setChecked(dropdownId, value, checked = true) {
    document.querySelector(`#${dropdownId} input[value="${value}"]`).checked = checked;
}

function checked(dropdownId) {
    return [...document.querySelectorAll(`#${dropdownId} input:checked`)].map(cb => cb.value);
}

function address() {
    return window.location.pathname + window.location.search;
}

function params() {
    return new URLSearchParams(window.location.search);
}

function saved() {
    return localStorage.getItem('chaotic_issues_filters_team-1');
}

function issueFetches() {
    return api.getIssues.mock.calls.length + api.getTeamIssues.mock.calls.length;
}

/** A promise and the function that settles it. */
function deferred() {
    let resolve;
    let reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
}

/** Load both option lists once, as a previous visit to the view would. */
async function visitOnce() {
    history.replaceState(null, '', '/issues');
    await enterIssuesView();
}

describe('enterIssuesView (CHT-1784)', () => {
    let original;

    beforeEach(() => {
        vi.clearAllMocks();
        clearIssueStore();
        localStorage.clear();
        original = address();
        getCurrentTeam.mockReturnValue({ id: 'team-1' });
        getCurrentProject.mockReturnValue('proj-1');
        getCurrentView.mockReturnValue('issues');
        api.getLabels.mockResolvedValue(LABELS);
        api.getSprints.mockResolvedValue(SPRINTS);
        api.getIssues.mockResolvedValue([]);
        document.body.innerHTML = `
            <div id="status-filter-dropdown"><span class="multi-select-label"></span>
                <div class="multi-select-options">${checkboxes(STATUSES)}</div></div>
            <div id="priority-filter-dropdown"><span class="multi-select-label"></span>
                <div class="multi-select-options">${checkboxes(PRIORITIES)}</div></div>
            <div id="label-filter-dropdown"><span class="multi-select-label"></span>
                <div class="multi-select-options"></div></div>
            <div id="exclude-label-filter-dropdown"><span class="multi-select-label"></span>
                <div class="multi-select-options"></div></div>
            <select id="assignee-filter">
                <option value="">All</option><option value="user-1">User 1</option>
            </select>
            <select id="sprint-filter"><option value="">All Sprints</option></select>
            <select id="issue-type-filter"><option value="">All</option></select>
            <select id="group-by-select"><option value="">None</option></select>
            <select id="sort-by-select"><option value="created-desc">Newest</option></select>
            <input id="issue-search" value="">
            <div id="issues-list"></div>
            <div id="filter-chips-row" class="hidden"></div>
            <div id="filter-count-badge" class="hidden"></div>
            <div id="sprint-budget-bar" class="hidden"></div>
        `;
        history.replaceState(null, '', '/issues');
    });

    afterEach(() => {
        history.replaceState(null, '', original);
        vi.restoreAllMocks();
    });

    // The ticket's repro: filters set on /issues, then Board, then Issues,
    // which the router pushes as /issues?project=... alone.
    it('puts every filter back in the address after Board and back, labels included', async () => {
        await visitOnce();
        document.querySelectorAll('#status-filter-dropdown input').forEach(cb => { cb.checked = false; }); // All
        setChecked('priority-filter-dropdown', 'high');
        setChecked('label-filter-dropdown', 'lbl-2');
        setChecked('exclude-label-filter-dropdown', 'lbl-1');
        document.getElementById('sprint-filter').value = 's-2';
        syncFiltersToUrl();
        const withFilters = address();
        expect(withFilters).toContain('label=lbl-2');

        history.pushState({ view: 'board' }, '', '/board?project=proj-1');
        history.pushState({ view: 'issues', scrollKey: 'k-7' }, '', '/issues?project=proj-1');
        const historyLength = history.length;

        const labels = deferred();
        api.getLabels.mockReturnValueOnce(labels.promise);
        const entered = enterIssuesView();
        expect(address()).toBe('/issues?project=proj-1');
        labels.resolve(LABELS);
        await entered;

        const p = params();
        expect(p.get('status')).toBe('all');
        expect(p.getAll('priority')).toEqual(['high']);
        expect(p.getAll('label')).toEqual(['lbl-2']);
        expect(p.getAll('exclude_label')).toEqual(['lbl-1']);
        expect(p.get('sprint')).toBe('s-2');
        expect(address()).toBe(withFilters);
        expect(saved()).toBe(window.location.search.slice(1));
        // Replaced, not pushed: Back still goes to Board; and the router's
        // scroll key stays on the entry (review M2).
        expect(history.length).toBe(historyLength);
        expect(history.state).toEqual({ view: 'issues', scrollKey: 'k-7' });
    });

    it('selects the labels and sprint of a deep link once their options load, and shows their chips', async () => {
        history.replaceState(null, '', '/issues?project=proj-1&label=lbl-2&sprint=s-1');
        await enterIssuesView();
        expect(checked('label-filter-dropdown')).toEqual(['lbl-2']);
        expect(document.getElementById('sprint-filter').value).toBe('s-1');
        expect(document.getElementById('filter-chips-row').textContent).toContain('Feature');
        expect(params().getAll('label')).toEqual(['lbl-2']);
        expect(params().get('sprint')).toBe('s-1');
    });

    // CHT-1211 item 8, CHT-1894: rows are replaced at once, not after the
    // option loads.
    it('paints the skeleton before the options load', () => {
        document.getElementById('issues-list').innerHTML = '<div class="stale-row"></div>';
        api.getLabels.mockReturnValueOnce(new Promise(() => {}));
        api.getSprints.mockReturnValueOnce(new Promise(() => {}));
        enterIssuesView();
        expect(document.querySelector('#issues-list .stale-row')).toBeNull();
        expect(document.querySelector('#issues-list .skeleton-list-item')).not.toBeNull();
    });

    // CHT-1971: the issues wait for the options only when they need them.
    it('loads the issues at once with no sprint or label filter', () => {
        history.replaceState(null, '', '/issues?project=proj-1&priority=high');
        api.getLabels.mockReturnValueOnce(new Promise(() => {}));
        api.getSprints.mockReturnValueOnce(new Promise(() => {}));
        enterIssuesView();
        expect(issueFetches()).toBe(1);
    });

    it.each([
        ['a sprint in the address', '/issues?project=proj-1&sprint=s-1'],
        ['a label in the address', '/issues?project=proj-1&label=lbl-1'],
        ['an excluded label in the address', '/issues?project=proj-1&exclude_label=lbl-1'],
    ])('waits for the options with %s', async (_name, url) => {
        history.replaceState(null, '', url);
        const labels = deferred();
        const sprints = deferred();
        api.getLabels.mockReturnValueOnce(labels.promise);
        api.getSprints.mockReturnValueOnce(sprints.promise);
        const entered = enterIssuesView();
        sprints.resolve(SPRINTS);
        await Promise.resolve();
        expect(issueFetches()).toBe(0);
        labels.resolve(LABELS);
        await entered;
        expect(issueFetches()).toBe(1);
    });

    it('waits for the options with a label checked and none in the address', async () => {
        await visitOnce();
        setChecked('label-filter-dropdown', 'lbl-1');
        history.replaceState(null, '', '/issues?project=proj-1');
        api.getIssues.mockClear();
        const labels = deferred();
        api.getLabels.mockReturnValueOnce(labels.promise);
        const entered = enterIssuesView();
        await Promise.resolve();
        expect(issueFetches()).toBe(0);
        labels.resolve(LABELS);
        await entered;
        expect(issueFetches()).toBe(1);
        expect(checked('label-filter-dropdown')).toEqual(['lbl-1']);
    });

    // PR #506 review I2: a failed option load must not strand the list.
    it('still loads the issues when the labels fail, and leaves the address alone', async () => {
        history.replaceState(null, '', '/issues?project=proj-1&label=lbl-2&priority=high');
        vi.spyOn(console, 'error').mockImplementation(() => {});
        api.getLabels.mockRejectedValueOnce(new Error('labels down'));
        await enterIssuesView();
        expect(issueFetches()).toBe(1);
        expect(address()).toBe('/issues?project=proj-1&label=lbl-2&priority=high');
    });

    // Review I1: in-app entry carries no sprint in the address, so the
    // picked sprint lives only in the select and the saved filters.
    it('keeps the sprint in the address and saved filters when the sprint load fails', async () => {
        await visitOnce();
        document.getElementById('sprint-filter').value = 's-1';
        syncFiltersToUrl();
        expect(saved()).toContain('sprint=s-1');
        history.pushState({ view: 'issues' }, '', '/issues?project=proj-1');

        vi.spyOn(console, 'error').mockImplementation(() => {});
        api.getSprints.mockRejectedValueOnce(new Error('sprints down'));
        await enterIssuesView();

        expect(address()).toBe('/issues?project=proj-1');
        expect(saved()).toContain('sprint=s-1');
    });

    it('still writes when the sprint load fails but no sprint was in play', async () => {
        await visitOnce();
        setChecked('priority-filter-dropdown', 'low');
        history.pushState({ view: 'issues' }, '', '/issues?project=proj-1');
        vi.spyOn(console, 'error').mockImplementation(() => {});
        api.getSprints.mockRejectedValueOnce(new Error('sprints down'));
        await enterIssuesView();
        expect(params().getAll('priority')).toEqual(['low']);
    });

    // Review I2: a change made while the options load is the user's
    // choice; the late re-apply of the address must not undo it.
    it('keeps a label and sprint change the user made while the options loaded', async () => {
        await visitOnce();
        history.pushState({ view: 'issues' }, '', '/issues?project=proj-1&label=lbl-1&sprint=s-1');
        const labels = deferred();
        const sprints = deferred();
        api.getLabels.mockReturnValueOnce(labels.promise);
        api.getSprints.mockReturnValueOnce(sprints.promise);
        const entered = enterIssuesView();
        expect(checked('label-filter-dropdown')).toEqual(['lbl-1']);
        expect(document.getElementById('sprint-filter').value).toBe('s-1');

        // The user unchecks the label and picks All Sprints (filterIssues).
        setChecked('label-filter-dropdown', 'lbl-1', false);
        document.getElementById('sprint-filter').value = '';
        syncFiltersToUrl();

        sprints.resolve(SPRINTS);
        labels.resolve(LABELS);
        await entered;

        expect(checked('label-filter-dropdown')).toEqual([]);
        expect(document.getElementById('sprint-filter').value).toBe('');
        expect(params().getAll('label')).toEqual([]);
        expect(params().get('sprint')).toBeNull();
        expect(saved()).toBe('project=proj-1');
    });

    it('keeps a sprint the user picked while the sprints loaded', async () => {
        await visitOnce();
        history.pushState({ view: 'issues' }, '', '/issues?project=proj-1');
        const sprints = deferred();
        api.getSprints.mockReturnValueOnce(sprints.promise);
        const entered = enterIssuesView();
        document.getElementById('sprint-filter').value = 's-2';
        sprints.resolve(SPRINTS);
        await entered;
        expect(document.getElementById('sprint-filter').value).toBe('s-2');
        expect(params().get('sprint')).toBe('s-2');
    });

    // Review M1: a team or project switch while the options load.
    it.each([
        ['team', () => getCurrentTeam.mockReturnValue({ id: 'team-2' })],
        ['project', () => getCurrentProject.mockReturnValue('proj-2')],
    ])('neither writes nor loads when the %s changes meanwhile', async (_name, change) => {
        history.replaceState(null, '', '/issues?project=proj-1&label=lbl-1');
        const labels = deferred();
        api.getLabels.mockReturnValueOnce(labels.promise);
        const entered = enterIssuesView();
        change();
        setChecked('priority-filter-dropdown', 'urgent');
        labels.resolve(LABELS);
        await entered;
        expect(address()).toBe('/issues?project=proj-1&label=lbl-1');
        expect(localStorage.getItem('chaotic_issues_filters_team-2')).toBeNull();
        expect(issueFetches()).toBe(0);
    });

    it('neither writes nor loads after the user moved to another view', async () => {
        history.replaceState(null, '', '/issues?project=proj-1&label=lbl-1');
        const labels = deferred();
        api.getLabels.mockReturnValueOnce(labels.promise);
        const entered = enterIssuesView();
        getCurrentView.mockReturnValue('board');
        history.pushState({ view: 'board' }, '', '/board?project=proj-1');
        labels.resolve(LABELS);
        await entered;
        expect(address()).toBe('/board?project=proj-1');
        expect(issueFetches()).toBe(0);
    });

    // Review M5: a replaced entry must not load the issues.
    it('loads the issues once, for the latest of two entries', async () => {
        history.replaceState(null, '', '/issues?project=proj-1&label=lbl-1');
        const first = deferred();
        const second = deferred();
        api.getLabels.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
        const firstEntry = enterIssuesView();
        const secondEntry = enterIssuesView();
        first.resolve(LABELS);
        await firstEntry;
        expect(issueFetches()).toBe(0);
        second.resolve(LABELS);
        await secondEntry;
        expect(issueFetches()).toBe(1);
    });

    it('does not write /issues over an issue opened meanwhile', async () => {
        history.replaceState(null, '', '/issues?project=proj-1&label=lbl-1');
        const labels = deferred();
        api.getLabels.mockReturnValueOnce(labels.promise);
        const entered = enterIssuesView();
        history.pushState({ view: 'issues' }, '', '/issue/CHT-1');
        labels.resolve(LABELS);
        await entered;
        expect(address()).toBe('/issue/CHT-1');
    });

    // Review M4: an assignee the select cannot show yet (a boot-cache
    // paint without that member) is not dropped from the address.
    it('leaves the address alone while its assignee has no option', async () => {
        history.replaceState(null, '', '/issues?project=proj-1&assignee=user-9');
        await enterIssuesView();
        expect(address()).toBe('/issues?project=proj-1&assignee=user-9');
    });

    it('writes once the user has changed the assignee themselves', async () => {
        history.replaceState(null, '', '/issues?project=proj-1&assignee=user-9');
        const labels = deferred();
        api.getLabels.mockReturnValueOnce(labels.promise);
        const entered = enterIssuesView();
        document.getElementById('assignee-filter').value = 'user-1';
        labels.resolve(LABELS);
        await entered;
        expect(params().get('assignee')).toBe('user-1');
    });
});

describe('populateLabelFilter keeps checks (CHT-1784)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getCurrentTeam.mockReturnValue({ id: 'team-1' });
        document.body.innerHTML = `
            <div id="label-filter-dropdown"><span class="multi-select-label"></span>
                <div class="multi-select-options"></div></div>
            <div id="exclude-label-filter-dropdown"><span class="multi-select-label"></span>
                <div class="multi-select-options"></div></div>`;
    });

    it('returns false with no team, and leaves the dropdowns alone', async () => {
        getCurrentTeam.mockReturnValue(null);
        expect(await populateLabelFilter()).toBe(false);
        expect(api.getLabels).not.toHaveBeenCalled();
    });

});
