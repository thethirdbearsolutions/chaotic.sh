/**
 * Tests for issues-view.js module (CHT-783)
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { served } from './sprint.fixture.js';

// Mock state.js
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
    getCurrentTeam: vi.fn(() => null),
    setCurrentTeam: vi.fn(),
    getCurrentProject: vi.fn(() => null),
    setCurrentProject: vi.fn(),
    getCurrentView: vi.fn(() => 'issues'),
    subscribe: vi.fn(),
}));

// Mock projects.js
// projectIdFromUrlParam / projectUrlParam resolve against getProjects(),
// as the real ones resolve against the loaded list (CHT-2204).
vi.mock('./projects.js', () => {
    const getProjects = vi.fn(() => []);
    return {
        getProjects,
        projectIdFromUrlParam: vi.fn((v) => {
            if (!v) return v || null;
            const list = getProjects();
            if (list.some(p => p.id === v)) return v;
            return list.find(p => p.key && p.key.toUpperCase() === v.toUpperCase())?.id || v;
        }),
        projectUrlParam: vi.fn((id) => getProjects().find(p => p.id === id)?.key || id),
        looksLikeProjectId: vi.fn((v) => /^[0-9a-f-]{36}$/i.test(v || '')),
    };
});

// Mock teams.js
vi.mock('./teams.js', () => ({
    getMembers: vi.fn(() => []),
}));

// Mock sprints.js
vi.mock('./sprints.js', () => ({
    ensureSprintCacheForIssues: vi.fn(),
    getCachedCurrentSprintId: vi.fn(() => undefined),
    setCachedCurrentSprintId: vi.fn(),
    getSprintCache: vi.fn(() => ({})),
}));

vi.mock('./inline-dropdown.js', () => ({
    withEditsInFlight: vi.fn((issue) => issue),
}));

// Mock issue-list.js
vi.mock('./issue-list.js', () => ({
    renderIssues: vi.fn(),
}));

// Mock ui.js
vi.mock('./ui.js', () => ({
    showApiError: vi.fn(),
    showToast: vi.fn(),
}));

// Mock event-delegation.js
vi.mock('./event-delegation.js', () => ({
    registerActions: vi.fn(),
}));

// Mock api.js
vi.mock('./api.js', () => ({
    api: {
        getIssues: vi.fn().mockResolvedValue([]),
        getTeamIssues: vi.fn().mockResolvedValue([]),
        getLabels: vi.fn().mockResolvedValue([]),
        getSprints: vi.fn().mockResolvedValue([]),
    },
}));

import { api } from './api.js';
import { getIssues, getActiveFilterCategory, setActiveFilterCategory, getCurrentUser, setIssues, setDetailNavContext, setSelectedIssueIndex, setSearchDebounceTimer, getCurrentTeam, getCurrentProject, setCurrentProject, getCurrentView } from './state.js';
import { getProjects } from './projects.js';
import { buildAssignees, resetAssignees, updateAssigneeFilter } from './assignees.js';
import { getCachedCurrentSprintId, setCachedCurrentSprintId } from './sprints.js';
import { renderIssues } from './issue-list.js';
import { withEditsInFlight } from './inline-dropdown.js';
import { showApiError } from './ui.js';
import { clearIssueStore, getCurrentQueryKey } from './issue-store.js';

import { registerActions } from './event-delegation.js';

import {
    toggleMultiSelect,
    toggleFilterMenu,
    showFilterCategories,
    getSelectedStatuses,
    getSelectedPriorities,
    getSelectedLabels,
    getExcludedLabels,
    populateLabelFilter,
    syncFiltersToUrl,
    loadFiltersFromUrl,
    FILTER_CATEGORIES,
    closeAllFilterMenus,
    getFilterCategoryCount,
    getTotalFilterCount,
    renderFilterMenuCategories,
    showFilterCategoryOptions,
    setSort,
    setGroupBy,
    updateFilterChips,
    clearAllFilters,
    updateFilterCountBadge,
    initFilterBar,
    updateSprintFilter,
    updateSprintBudgetBar,
    loadIssues,
    keepLocalChanges,
    showCachedIssuesOrSkeleton,
    debounceSearch,
    filterIssues,
    getGroupByValue,
    showIssuesLoadingSkeleton,
    renderDisplayMenuOptions,
    setTypeFilter,
    setAssigneeFilter,
    setSprintFilter,
    setStatusPreset,
} from './issues-view.js';

// Actions registered at module import time — capture before vi.clearAllMocks wipes them
const issuesViewActions = Object.assign({}, ...registerActions.mock.calls.map(c => c[0]));

// Status checkbox helpers (CHT-1755)
function checkStatuses(values) {
    document.querySelectorAll('#status-filter-dropdown input[type="checkbox"]').forEach(cb => {
        cb.checked = values.includes(cb.value);
    });
}
function checkedStatuses() {
    return [...document.querySelectorAll('#status-filter-dropdown input[type="checkbox"]:checked')].map(cb => cb.value);
}

describe('issues-view', () => {
    let replaceStateSpy;

    beforeEach(() => {
        resetAssignees();
        vi.clearAllMocks();
        clearIssueStore();
        replaceStateSpy = vi.spyOn(history, 'replaceState').mockImplementation(() => {});

        getCurrentTeam.mockReturnValue({ id: 'team-1' });
        getCurrentProject.mockReturnValue(null);

        // Set up minimal DOM for filter elements
        document.body.innerHTML = `
            <div id="status-filter-dropdown" class="multi-select-dropdown">
                <span class="multi-select-label">All Statuses</span>
                <div class="multi-select-options hidden">
                    <label class="multi-select-option"><input type="checkbox" value="backlog"></label>
                    <label class="multi-select-option"><input type="checkbox" value="todo"></label>
                    <label class="multi-select-option"><input type="checkbox" value="in_progress"></label>
                    <label class="multi-select-option"><input type="checkbox" value="in_review"></label>
                    <label class="multi-select-option"><input type="checkbox" value="done"></label>
                    <label class="multi-select-option"><input type="checkbox" value="canceled"></label>
                </div>
            </div>
            <div id="priority-filter-dropdown" class="multi-select-dropdown">
                <span class="multi-select-label">All Priorities</span>
                <div class="multi-select-options hidden">
                    <label class="multi-select-option"><input type="checkbox" value="urgent"></label>
                    <label class="multi-select-option"><input type="checkbox" value="high"></label>
                    <label class="multi-select-option"><input type="checkbox" value="medium"></label>
                    <label class="multi-select-option"><input type="checkbox" value="low"></label>
                </div>
            </div>
            <div id="label-filter-dropdown" class="multi-select-dropdown">
                <span class="multi-select-label">All Labels</span>
                <div class="multi-select-options hidden"></div>
            </div>
            <div id="exclude-label-filter-dropdown" class="multi-select-dropdown">
                <span class="multi-select-label">Exclude Labels</span>
                <div class="multi-select-options hidden"></div>
            </div>
            <select id="assignee-filter">
                <option value="">All</option>
                <option value="me">Me</option>
                <option value="unassigned">Unassigned</option>
                <option value="user-1">User 1</option>
            </select>
            <select id="sprint-filter">
                <option value="">All Sprints</option>
                <option value="no_sprint">No Sprint</option>
            </select>
            <select id="issue-type-filter">
                <option value="">All Types</option>
                <option value="bug">Bug</option>
            </select>
            <select id="sort-by-select">
                <option value="created-desc">Newest</option>
                <option value="created-asc">Oldest</option>
                <option value="priority-asc">Priority ↑</option>
                <option value="priority-desc">Priority ↓</option>
            </select>
            <select id="group-by-select">
                <option value="">No grouping</option>
                <option value="status">Status</option>
                <option value="priority">Priority</option>
            </select>
            <div id="issues-list"></div>
            <input id="issue-search" type="text" value="">
            <div id="filter-chips-row" class="hidden"></div>
            <div id="filter-count-badge" class="hidden"></div>
            <div id="filter-menu-dropdown" class="hidden">
                <div id="filter-menu-categories"></div>
                <div id="filter-menu-options"></div>
            </div>
            <div id="display-menu-dropdown" class="hidden"></div>
            <div id="sprint-budget-bar" class="hidden"></div>
        `;
    });

    afterEach(() => {
        replaceStateSpy.mockRestore();
        document.body.innerHTML = '';
        getCurrentTeam.mockReturnValue(null);
    });

    // ========================================
    // Filter Getters
    // ========================================

    describe('getSelectedStatuses', () => {
        it('returns empty array when no statuses checked', () => {
            expect(getSelectedStatuses()).toEqual([]);
        });

        it('returns checked status values', () => {
            const backlog = document.querySelector('#status-filter-dropdown input[value="backlog"]');
            const done = document.querySelector('#status-filter-dropdown input[value="done"]');
            backlog.checked = true;
            done.checked = true;
            expect(getSelectedStatuses()).toEqual(['backlog', 'done']);
        });

        it('returns empty array when dropdown does not exist', () => {
            document.getElementById('status-filter-dropdown').remove();
            expect(getSelectedStatuses()).toEqual([]);
        });
    });

    describe('getSelectedPriorities', () => {
        it('returns empty array when no priorities checked', () => {
            expect(getSelectedPriorities()).toEqual([]);
        });

        it('returns checked priority values', () => {
            const urgent = document.querySelector('#priority-filter-dropdown input[value="urgent"]');
            urgent.checked = true;
            expect(getSelectedPriorities()).toEqual(['urgent']);
        });
    });

    describe('getSelectedLabels', () => {
        it('returns empty array when no labels checked', () => {
            expect(getSelectedLabels()).toEqual([]);
        });
    });

    describe('getExcludedLabels', () => {
        it('returns empty array when no labels checked', () => {
            expect(getExcludedLabels()).toEqual([]);
        });

        it('returns checked label IDs from the exclude dropdown', () => {
            const dropdown = document.getElementById('exclude-label-filter-dropdown');
            dropdown.querySelector('.multi-select-options').innerHTML = `
                <label class="multi-select-option"><input type="checkbox" value="lbl-a" checked></label>
                <label class="multi-select-option"><input type="checkbox" value="lbl-b"></label>
                <label class="multi-select-option"><input type="checkbox" value="lbl-c" checked></label>
            `;
            expect(getExcludedLabels().sort()).toEqual(['lbl-a', 'lbl-c']);
        });

        it('is independent from include labels', () => {
            // Check an include label
            document.getElementById('label-filter-dropdown')
                .querySelector('.multi-select-options').innerHTML =
                '<label class="multi-select-option"><input type="checkbox" value="lbl-a" checked></label>';
            // Excludes empty
            expect(getSelectedLabels()).toEqual(['lbl-a']);
            expect(getExcludedLabels()).toEqual([]);
        });
    });

    // ========================================
    // FILTER_CATEGORIES
    // ========================================

    describe('FILTER_CATEGORIES', () => {
        it('has 7 categories', () => {
            expect(FILTER_CATEGORIES).toHaveLength(7);
        });

        // The project is the sidebar switcher's scope, not a filter (CHT-2058).
        it('includes status, priority, type, assignee, sprint, labels, exclude_labels', () => {
            const keys = FILTER_CATEGORIES.map(c => c.key);
            expect(keys).toEqual(['status', 'priority', 'type', 'assignee', 'sprint', 'labels', 'exclude_labels']);
        });
    });

    // ========================================
    // getFilterCategoryCount / getTotalFilterCount
    // ========================================

    describe('getFilterCategoryCount', () => {
        it('returns 0 for project when no project selected', () => {
            expect(getFilterCategoryCount('project')).toBe(0);
        });

        it('does not count the project as a filter (CHT-2058)', () => {
            getCurrentProject.mockReturnValue('proj-1');
            expect(getFilterCategoryCount('project')).toBe(0);
            getCurrentProject.mockReturnValue(null);
        });

        it('returns number of selected statuses', () => {
            document.querySelector('#status-filter-dropdown input[value="backlog"]').checked = true;
            document.querySelector('#status-filter-dropdown input[value="todo"]').checked = true;
            expect(getFilterCategoryCount('status')).toBe(2);
        });

        it('returns 0 for unknown category', () => {
            expect(getFilterCategoryCount('unknown')).toBe(0);
        });
    });

    describe('getTotalFilterCount', () => {
        it('returns 0 when no filters selected', () => {
            expect(getTotalFilterCount()).toBe(0);
        });

        it('sums counts across all categories', () => {
            getCurrentProject.mockReturnValue('proj-1');
            document.querySelector('#status-filter-dropdown input[value="backlog"]').checked = true;
            document.getElementById('issue-type-filter').value = 'bug';
            expect(getTotalFilterCount()).toBe(2);
            getCurrentProject.mockReturnValue(null);
        });
    });

    // ========================================
    // closeAllFilterMenus
    // ========================================

    describe('closeAllFilterMenus', () => {
        it('hides filter and display dropdowns', () => {
            document.getElementById('filter-menu-dropdown').classList.remove('hidden');
            document.getElementById('display-menu-dropdown').classList.remove('hidden');

            closeAllFilterMenus();

            expect(document.getElementById('filter-menu-dropdown').classList.contains('hidden')).toBe(true);
            expect(document.getElementById('display-menu-dropdown').classList.contains('hidden')).toBe(true);
        });
    });

    // ========================================
    // showFilterCategoryOptions
    // ========================================

    describe('showFilterCategoryOptions', () => {
        it('calls setActiveFilterCategory', () => {
            showFilterCategoryOptions('priority');
            expect(setActiveFilterCategory).toHaveBeenCalledWith('priority');
        });

        it('renders status options', () => {
            showFilterCategoryOptions('status');
            const container = document.getElementById('filter-menu-options');
            expect(container.innerHTML).toContain('Backlog');
            expect(container.innerHTML).toContain('Todo');
            expect(container.innerHTML).toContain('In Progress');
        });

        it('renders priority options', () => {
            showFilterCategoryOptions('priority');
            const container = document.getElementById('filter-menu-options');
            expect(container.innerHTML).toContain('Urgent');
            expect(container.innerHTML).toContain('High');
        });

        it('renders type options', () => {
            showFilterCategoryOptions('type');
            const container = document.getElementById('filter-menu-options');
            expect(container.innerHTML).toContain('Task');
            expect(container.innerHTML).toContain('Bug');
            expect(container.innerHTML).toContain('Feature');
            expect(container.innerHTML).toContain('Tech Debt');
            expect(container.innerHTML).toContain('Epic');
        });

        it('renders assignee options with team members', () => {
            // The real member shape: user_name / user_email (CHT-1983)
            buildAssignees(() => [
                { user_id: 'u-1', user_name: 'Alice', user_email: 'alice@example.com' },
                { user_id: 'u-2', user_name: 'Bob', user_email: 'bob@example.com' },
            ], () => []);
            showFilterCategoryOptions('assignee');
            const container = document.getElementById('filter-menu-options');
            expect(container.innerHTML).toContain('Alice');
            expect(container.innerHTML).toContain('Bob');
            expect(container.innerHTML).toContain('Assigned to me');
            expect(container.innerHTML).toContain('Unassigned');
            const labels = [...container.querySelectorAll('.filter-option-label')].map(l => l.textContent.trim());
            expect(labels.every(Boolean)).toBe(true);
        });

        it('renders agents, registrars and their session identities as assignees (CHT-1983)', () => {
            buildAssignees(() => [
                { user_id: 'u-1', user_name: 'Alice', user_email: 'alice@example.com' },
            ], () => [
                { id: 'a-reg', name: 'Registrar', parent_user_id: 'u-1', parent_user_name: 'Alice', kind: 'service' },
                { id: 'a-s1', name: 'Session One', parent_user_id: 'u-1', parent_user_name: 'Alice', kind: 'session', registered_by_id: 'a-reg' },
                { id: 'a-idle', name: 'Idle Session', parent_user_id: 'u-1', kind: 'session', registered_by_id: 'a-reg', idle: true },
            ]);
            showFilterCategoryOptions('assignee');
            const container = document.getElementById('filter-menu-options');
            const values = [...container.querySelectorAll('.filter-option')].map(l => l.dataset.value);
            expect(values).toEqual(['', 'me', 'unassigned', 'u-1', 'a-reg', 'a-s1']);
            expect(container.innerHTML).toContain('Registrar');
            expect(container.innerHTML).toContain('Session One');
            expect(container.innerHTML).not.toContain('Idle Session');
        });

        it('keeps the selected idle session identity listed and checked', () => {
            buildAssignees(() => [], () => [
                { id: 'a-idle', name: 'Idle Session', kind: 'session', idle: true },
            ]);
            const select = document.getElementById('assignee-filter');
            select.innerHTML = '<option value="a-idle">Idle Session</option>';
            select.value = 'a-idle';
            showFilterCategoryOptions('assignee');
            const container = document.getElementById('filter-menu-options');
            expect(container.querySelector('input[value="a-idle"]').checked).toBe(true);
        });

        it('choosing a session identity in the popover keeps it in the filter select (CHT-1983)', () => {
            buildAssignees(() => [
                { user_id: 'u-1', user_name: 'Alice', user_email: 'alice@example.com' },
            ], () => [
                { id: 'a-reg', name: 'Registrar', parent_user_id: 'u-1', kind: 'service' },
                { id: 'a-s1', name: 'Session One', parent_user_id: 'u-1', kind: 'session', registered_by_id: 'a-reg' },
            ]);
            updateAssigneeFilter();
            showFilterCategoryOptions('assignee');
            const popoverValues = [...document.querySelectorAll('#filter-menu-options .filter-option')].map(l => l.dataset.value);
            const selectValues = [...document.getElementById('assignee-filter').options].map(o => o.value);
            expect(popoverValues).toEqual(selectValues);
            setAssigneeFilter('a-s1');
            expect(document.getElementById('assignee-filter').value).toBe('a-s1');
            expect(document.body.innerHTML).toContain('Session One');
        });

        it('names an agent in the assignee filter chip (CHT-1983)', () => {
            buildAssignees(() => [], () => [
                { id: 'a-s1', name: 'Session One', kind: 'session' },
            ]);
            const select = document.getElementById('assignee-filter');
            select.innerHTML = '<option value="a-s1">Session One</option>';
            select.value = 'a-s1';
            updateFilterChips();
            expect(document.body.innerHTML).toContain('Session One');
            expect(document.body.innerHTML).not.toContain('Unknown');
        });

        it('has no project options: the sidebar switcher picks the project (CHT-2058)', () => {
            getProjects.mockReturnValue([
                { id: 'p-1', name: 'Project Alpha', color: '#ff0000' },
            ]);
            const container = document.getElementById('filter-menu-options');
            container.innerHTML = '';
            showFilterCategoryOptions('project');
            expect(container.innerHTML).not.toContain('Project Alpha');
        });

        it('renders sprint options from select element', () => {
            getCurrentProject.mockReturnValue('proj-1');
            showFilterCategoryOptions('sprint');
            const container = document.getElementById('filter-menu-options');
            expect(container.innerHTML).toContain('All Sprints');
            expect(container.innerHTML).toContain('No Sprint');
        });

        it('shows empty message for sprint when no project selected (CHT-1084)', () => {
            getCurrentProject.mockReturnValue(null);
            showFilterCategoryOptions('sprint');
            const container = document.getElementById('filter-menu-options');
            expect(container.innerHTML).toContain('Select a project first');
            expect(container.innerHTML).not.toContain('No Sprint');
        });
    });

    // ========================================
    // renderFilterMenuCategories
    // ========================================

    describe('renderFilterMenuCategories', () => {
        it('renders all 7 categories', () => {
            renderFilterMenuCategories();
            const container = document.getElementById('filter-menu-categories');
            expect(container.querySelectorAll('.filter-menu-category')).toHaveLength(7);
        });

        it('marks active category', () => {
            getActiveFilterCategory.mockReturnValue('priority');
            renderFilterMenuCategories();
            const container = document.getElementById('filter-menu-categories');
            const active = container.querySelector('.filter-menu-category.active');
            expect(active).not.toBeNull();
            expect(active.textContent).toContain('Priority');
        });

        it('shows count badge for filtered categories', () => {
            document.querySelector('#status-filter-dropdown input[value="todo"]').checked = true;
            renderFilterMenuCategories();
            const container = document.getElementById('filter-menu-categories');
            expect(container.innerHTML).toContain('filter-menu-category-count');
        });

        // CHT-1161: arrows are a persistent affordance, not conditional on filter state
        it('shows arrow indicator on every category even with no filters', () => {
            renderFilterMenuCategories();
            const container = document.getElementById('filter-menu-categories');
            expect(container.querySelectorAll('.filter-menu-category-arrow')).toHaveLength(7);
        });

        it('shows arrow indicator alongside count badge when filters are applied', () => {
            document.querySelector('#status-filter-dropdown input[value="todo"]').checked = true;
            renderFilterMenuCategories();
            const container = document.getElementById('filter-menu-categories');
            const statusCat = container.querySelector('[data-category="status"]');
            expect(statusCat.querySelector('.filter-menu-category-count')).not.toBeNull();
            expect(statusCat.querySelector('.filter-menu-category-arrow')).not.toBeNull();
            expect(container.querySelectorAll('.filter-menu-category-arrow')).toHaveLength(7);
        });
    });

    // ========================================
    // Filter menu back navigation (CHT-1161)
    // ========================================

    describe('filter menu back navigation (CHT-1161)', () => {
        it('showFilterCategoryOptions injects a back button into the options header', () => {
            showFilterCategoryOptions('status');
            const back = document.querySelector('#filter-menu-options .filter-options-header .filter-options-back');
            expect(back).not.toBeNull();
            expect(back.tagName).toBe('BUTTON');
            expect(back.dataset.action).toBe('filter-menu-back');
            expect(back.getAttribute('aria-label')).toBe('Back to filter categories');
        });

        it('injects a back button for every category', () => {
            for (const cat of FILTER_CATEGORIES) {
                showFilterCategoryOptions(cat.key);
                const back = document.querySelector('#filter-menu-options .filter-options-back');
                expect(back, `back button missing for ${cat.key}`).not.toBeNull();
            }
        });

        it('show-filter-category action switches the dropdown to the options pane', () => {
            const dropdown = document.getElementById('filter-menu-dropdown');
            issuesViewActions['show-filter-category'](null, { category: 'status' });
            expect(dropdown.classList.contains('show-options')).toBe(true);
        });

        it('filter-menu-back action returns to the category pane', () => {
            const dropdown = document.getElementById('filter-menu-dropdown');
            dropdown.classList.add('show-options');
            issuesViewActions['filter-menu-back']();
            expect(dropdown.classList.contains('show-options')).toBe(false);
        });

        // CHT-1212: pane switches dropped keyboard focus into the void
        describe('focus management on pane switch (CHT-1212)', () => {
            it('show-filter-category focuses the back button in the newly rendered options pane', () => {
                issuesViewActions['show-filter-category'](null, { category: 'status' });
                const back = document.querySelector('#filter-menu-options .filter-options-back');
                expect(document.activeElement).toBe(back);
            });

            it('filter-menu-back focuses the active category row', () => {
                getActiveFilterCategory.mockReturnValue('priority');
                issuesViewActions['show-filter-category'](null, { category: 'priority' });
                issuesViewActions['filter-menu-back']();
                const active = document.querySelector('#filter-menu-categories .filter-menu-category.active');
                expect(document.activeElement).toBe(active);
                expect(active.textContent).toContain('Priority');
            });

            it('filter-menu-back falls back to the first category row when none is active', () => {
                getActiveFilterCategory.mockReturnValue(undefined);
                issuesViewActions['filter-menu-back']();
                const first = document.querySelector('#filter-menu-categories .filter-menu-category');
                expect(document.activeElement).toBe(first);
            });
        });

        it('showFilterCategories re-renders the category list', () => {
            document.getElementById('filter-menu-categories').innerHTML = '';
            showFilterCategories();
            const container = document.getElementById('filter-menu-categories');
            expect(container.querySelectorAll('.filter-menu-category')).toHaveLength(7);
        });

        it('toggleFilterMenu opens on the category pane, not a stale options pane', () => {
            const dropdown = document.getElementById('filter-menu-dropdown');
            dropdown.classList.add('show-options');
            toggleFilterMenu();
            expect(dropdown.classList.contains('hidden')).toBe(false);
            expect(dropdown.classList.contains('show-options')).toBe(false);
        });
    });

    // ========================================
    // syncFiltersToUrl
    // ========================================

    describe('syncFiltersToUrl', () => {
        it('calls replaceState with filter params', () => {
            getCurrentProject.mockReturnValue('proj-1');
            document.querySelector('#status-filter-dropdown input[value="todo"]').checked = true;

            syncFiltersToUrl();

            expect(replaceStateSpy).toHaveBeenCalled();
            const url = replaceStateSpy.mock.calls[0][2];
            expect(url).toContain('project=proj-1');
            expect(url).toContain('status=todo');
        });

        // CHT-1755: the Open preset is the default, so it stays out of the URL
        it('generates clean URL when only the default (Open) status filter is set', () => {
            checkStatuses(['backlog', 'todo', 'in_progress', 'in_review']);
            syncFiltersToUrl();

            expect(replaceStateSpy).toHaveBeenCalledWith(
                { view: 'issues' },
                '',
                '/issues'
            );
        });

        it('writes status=all when every status is shown (CHT-1755)', () => {
            syncFiltersToUrl();
            expect(replaceStateSpy).toHaveBeenCalledWith({ view: 'issues' }, '', '/issues?status=all');
            expect(localStorage.getItem('chaotic_issues_filters_team-1')).toBe('status=all');
        });

        it('still lists a hand-picked status set, even one inside Open (CHT-1755)', () => {
            checkStatuses(['todo', 'in_progress']);
            syncFiltersToUrl();
            const url = replaceStateSpy.mock.calls[0][2];
            expect(url).toBe('/issues?status=todo&status=in_progress');
        });

        it('saves filters to localStorage scoped by team (CHT-1042)', () => {
            getCurrentProject.mockReturnValue('proj-1');
            syncFiltersToUrl();
            expect(localStorage.getItem('chaotic_issues_filters_team-1')).toContain('project=proj-1');
        });

        it('clears localStorage when no filters (CHT-1042)', () => {
            localStorage.setItem('chaotic_issues_filters_team-1', 'project=proj-1');
            checkStatuses(['backlog', 'todo', 'in_progress', 'in_review']);
            syncFiltersToUrl();
            expect(localStorage.getItem('chaotic_issues_filters_team-1')).toBeNull();
        });

        it('does not save to localStorage when no team (CHT-1042)', () => {
            getCurrentTeam.mockReturnValue(null);
            getCurrentProject.mockReturnValue('proj-1');
            syncFiltersToUrl();
            expect(localStorage.getItem('chaotic_issues_filters_null')).toBeNull();
            getCurrentTeam.mockReturnValue({ id: 'team-1' });
        });

        it('serializes excluded labels as exclude_label= params', () => {
            document.getElementById('exclude-label-filter-dropdown')
                .querySelector('.multi-select-options').innerHTML = `
                    <label class="multi-select-option"><input type="checkbox" value="lbl-x" checked></label>
                    <label class="multi-select-option"><input type="checkbox" value="lbl-y" checked></label>
                `;
            syncFiltersToUrl();
            const url = replaceStateSpy.mock.calls[0][2];
            expect(url).toContain('exclude_label=lbl-x');
            expect(url).toContain('exclude_label=lbl-y');
        });

        // CHT-1212: Sort wasn't part of shareable/persisted filter state, unlike Group-by
        it('persists a non-default sort choice as sort=', () => {
            document.getElementById('sort-by-select').value = 'priority-desc';
            syncFiltersToUrl();
            const url = replaceStateSpy.mock.calls[0][2];
            expect(url).toContain('sort=priority-desc');
        });

        it('omits sort= when the default (created-desc) is selected', () => {
            document.getElementById('sort-by-select').value = 'created-desc';
            syncFiltersToUrl();
            const url = replaceStateSpy.mock.calls[0][2];
            expect(url).not.toContain('sort=');
        });

        it('persists sort alongside groupBy', () => {
            document.getElementById('sort-by-select').value = 'priority-asc';
            document.getElementById('group-by-select').value = 'priority';
            syncFiltersToUrl();
            const url = replaceStateSpy.mock.calls[0][2];
            expect(url).toContain('sort=priority-asc');
            expect(url).toContain('groupBy=priority');
        });
    });

    // ========================================
    // loadFiltersFromUrl
    // ========================================

    describe('loadFiltersFromUrl', () => {
        it('applies status filters from URL', () => {
            // Simulate URL with status params
            Object.defineProperty(window, 'location', {
                value: { search: '?status=todo&status=done', pathname: '/issues', href: 'http://localhost/issues' },
                writable: true,
                configurable: true,
            });

            loadFiltersFromUrl();

            const todoCheckbox = document.querySelector('#status-filter-dropdown input[value="todo"]');
            const doneCheckbox = document.querySelector('#status-filter-dropdown input[value="done"]');
            expect(todoCheckbox.checked).toBe(true);
            expect(doneCheckbox.checked).toBe(true);
        });

        it('applies project filter from URL before the project list loads', () => {
            getProjects.mockReturnValue([]);
            const id = '0f8fad5b-d9cb-469f-a165-70867728950e';
            Object.defineProperty(window, 'location', {
                value: { search: `?project=${id}`, pathname: '/issues', href: 'http://localhost/issues' },
                writable: true,
                configurable: true,
            });

            loadFiltersFromUrl();

            expect(setCurrentProject).toHaveBeenCalledWith(id);
        });

        // CHT-2204: a key is not an id, so before the list loads there is
        // nothing to resolve it to and it is not set as the scope.
        it('does not set a key as the project before the project list loads', () => {
            getProjects.mockReturnValue([]);
            Object.defineProperty(window, 'location', {
                value: { search: '?project=ENG', pathname: '/issues', href: 'http://localhost/issues' },
                writable: true,
                configurable: true,
            });
            setCurrentProject.mockClear();

            loadFiltersFromUrl();

            expect(setCurrentProject).not.toHaveBeenCalled();
        });

        it('resolves a project key in the URL, in any case, to its id (CHT-2204)', () => {
            getProjects.mockReturnValue([{ id: 'proj-1', key: 'ENG' }, { id: 'proj-2', key: 'OPS' }]);
            Object.defineProperty(window, 'location', {
                value: { search: '?project=ops', pathname: '/issues', href: 'http://localhost/issues' },
                writable: true,
                configurable: true,
            });
            setCurrentProject.mockClear();

            loadFiltersFromUrl();

            expect(setCurrentProject).toHaveBeenCalledWith('proj-2');
        });

        // PR #543 review C1: a stale or hand-edited id, such as a saved
        // "all", must not become every view's scope.
        it('ignores a project the team does not have', () => {
            getProjects.mockReturnValue([{ id: 'proj-1' }]);
            Object.defineProperty(window, 'location', {
                value: { search: '?project=all', pathname: '/issues', href: 'http://localhost/issues' },
                writable: true,
                configurable: true,
            });
            setCurrentProject.mockClear();

            loadFiltersFromUrl();

            expect(setCurrentProject).not.toHaveBeenCalled();
        });

        it('applies a project the team has', () => {
            getProjects.mockReturnValue([{ id: 'proj-1' }]);
            Object.defineProperty(window, 'location', {
                value: { search: '?project=proj-1', pathname: '/issues', href: 'http://localhost/issues' },
                writable: true,
                configurable: true,
            });
            setCurrentProject.mockClear();

            loadFiltersFromUrl();

            expect(setCurrentProject).toHaveBeenCalledWith('proj-1');
        });

        it('applies exclude_label filters from URL', () => {
            // Pre-populate the exclude dropdown with the relevant options so
            // loadFiltersFromUrl can flip the checkboxes on.
            document.getElementById('exclude-label-filter-dropdown')
                .querySelector('.multi-select-options').innerHTML = `
                    <label class="multi-select-option"><input type="checkbox" value="lbl-x"></label>
                    <label class="multi-select-option"><input type="checkbox" value="lbl-y"></label>
                    <label class="multi-select-option"><input type="checkbox" value="lbl-z"></label>
                `;

            Object.defineProperty(window, 'location', {
                value: { search: '?exclude_label=lbl-x&exclude_label=lbl-z', pathname: '/issues', href: 'http://localhost/issues' },
                writable: true,
                configurable: true,
            });

            loadFiltersFromUrl();

            expect(document.querySelector('#exclude-label-filter-dropdown input[value="lbl-x"]').checked).toBe(true);
            expect(document.querySelector('#exclude-label-filter-dropdown input[value="lbl-y"]').checked).toBe(false);
            expect(document.querySelector('#exclude-label-filter-dropdown input[value="lbl-z"]').checked).toBe(true);
        });

        it('falls back to team-scoped localStorage when URL has no params (CHT-1042)', () => {
            Object.defineProperty(window, 'location', {
                value: { search: '', pathname: '/issues', href: 'http://localhost/issues' },
                writable: true,
                configurable: true,
            });
            localStorage.setItem('chaotic_issues_filters_team-1', 'status=todo&priority=high&project=proj-1');
            getCurrentProject.mockReturnValue('proj-2');

            loadFiltersFromUrl();

            // The other filters come back; the project stays this tab's (CHT-2160).
            expect(setCurrentProject).not.toHaveBeenCalledWith('proj-1');
            expect(replaceStateSpy).toHaveBeenCalledWith(
                { view: 'issues' },
                '',
                '/issues?status=todo&priority=high&project=proj-2'
            );
            expect(document.querySelector('#priority-filter-dropdown input[value="high"]').checked).toBe(true);
            localStorage.removeItem('chaotic_issues_filters_team-1');
        });

        it('keeps a tab on All projects when another tab saved a project (CHT-2160)', () => {
            Object.defineProperty(window, 'location', {
                value: { search: '', pathname: '/issues', href: 'http://localhost/issues' },
                writable: true,
                configurable: true,
            });
            // Another tab of the team chose ENG's project and saved its filters.
            localStorage.setItem('chaotic_issues_filters_team-1', 'status=todo&project=proj-1');
            getCurrentProject.mockReturnValue(null);

            loadFiltersFromUrl();

            expect(setCurrentProject).not.toHaveBeenCalled();
            expect(replaceStateSpy).toHaveBeenCalledWith({ view: 'issues' }, '', '/issues?status=todo');
            localStorage.removeItem('chaotic_issues_filters_team-1');
        });

        describe('a saved sprint belongs to its project (PR #705 M2)', () => {
            beforeEach(() => {
                Object.defineProperty(window, 'location', {
                    value: { search: '', pathname: '/issues', href: 'http://localhost/issues' },
                    writable: true,
                    configurable: true,
                });
            });
            afterEach(() => localStorage.removeItem('chaotic_issues_filters_team-1'));

            it('drops it when the tab is on another project', () => {
                localStorage.setItem('chaotic_issues_filters_team-1', 'status=todo&sprint=s-1&project=proj-1');
                getCurrentProject.mockReturnValue('proj-2');
                loadFiltersFromUrl();
                expect(replaceStateSpy).toHaveBeenCalledWith({ view: 'issues' }, '', '/issues?status=todo&project=proj-2');
            });

            it('drops it when the tab is on All projects', () => {
                localStorage.setItem('chaotic_issues_filters_team-1', 'sprint=s-1&project=proj-1');
                getCurrentProject.mockReturnValue(null);
                loadFiltersFromUrl();
                expect(replaceStateSpy).not.toHaveBeenCalled();
            });

            it('drops a sprint saved on All projects when the tab has a project', () => {
                localStorage.setItem('chaotic_issues_filters_team-1', 'status=todo&sprint=s-1');
                getCurrentProject.mockReturnValue('proj-2');
                loadFiltersFromUrl();
                expect(replaceStateSpy).toHaveBeenCalledWith({ view: 'issues' }, '', '/issues?status=todo&project=proj-2');
            });

            it('keeps it when the tab is on the project it was saved with', () => {
                localStorage.setItem('chaotic_issues_filters_team-1', 'sprint=s-1&project=proj-1');
                getCurrentProject.mockReturnValue('proj-1');
                loadFiltersFromUrl();
                expect(replaceStateSpy).toHaveBeenCalledWith({ view: 'issues' }, '', '/issues?sprint=s-1&project=proj-1');
            });
        });

        it('restores nothing from a saved filter set that is only a project, on All projects (CHT-2160)', () => {
            Object.defineProperty(window, 'location', {
                value: { search: '', pathname: '/issues', href: 'http://localhost/issues' },
                writable: true,
                configurable: true,
            });
            localStorage.setItem('chaotic_issues_filters_team-1', 'project=proj-1');
            getCurrentProject.mockReturnValue(null);

            loadFiltersFromUrl();

            expect(setCurrentProject).not.toHaveBeenCalled();
            expect(replaceStateSpy).not.toHaveBeenCalled();
            localStorage.removeItem('chaotic_issues_filters_team-1');
        });

        it('does not restore localStorage filters when URL has project param (CHT-1156)', () => {
            // Navigating to /issues?project=proj-1 should show all issues for that project
            // without mixing in stale filters from localStorage
            Object.defineProperty(window, 'location', {
                value: { search: '?project=proj-1', pathname: '/issues', href: 'http://localhost/issues?project=proj-1' },
                writable: true,
                configurable: true,
            });
            localStorage.setItem('chaotic_issues_filters_team-1', 'status=todo&status=in_progress&project=proj-1');

            loadFiltersFromUrl();

            // Should apply project from URL
            expect(setCurrentProject).toHaveBeenCalledWith('proj-1');
            // Should NOT restore stale status filters from localStorage: the
            // statuses are the Open default (CHT-1755), not the saved pair
            expect(checkedStatuses()).toEqual(['backlog', 'todo', 'in_progress', 'in_review']);
            localStorage.removeItem('chaotic_issues_filters_team-1');
        });

        it('URL project param prevents localStorage fallback (CHT-1156)', () => {
            Object.defineProperty(window, 'location', {
                value: { search: '?project=proj-1', pathname: '/issues', href: 'http://localhost/issues?project=proj-1' },
                writable: true,
                configurable: true,
            });
            localStorage.setItem('chaotic_issues_filters_team-1', 'status=todo&project=p-1');

            loadFiltersFromUrl();

            // URL project should be applied
            expect(setCurrentProject).toHaveBeenCalledWith('proj-1');
            // Stale status filter from localStorage should NOT be restored
            expect(checkedStatuses()).toEqual(['backlog', 'todo', 'in_progress', 'in_review']);
            localStorage.removeItem('chaotic_issues_filters_team-1');
        });

        // CHT-1755: the list opens on open work, and "every status" sticks
        describe('default status filter (CHT-1755)', () => {
            beforeEach(() => localStorage.removeItem('chaotic_issues_filters_team-1'));
            afterEach(() => localStorage.removeItem('chaotic_issues_filters_team-1'));

            const setSearch = (search) => Object.defineProperty(window, 'location', {
                value: { search, pathname: '/issues', href: `http://localhost/issues${search}` },
                writable: true,
                configurable: true,
            });

            it('checks the Open preset when neither the URL nor storage names a status', () => {
                setSearch('');
                loadFiltersFromUrl();
                expect(checkedStatuses()).toEqual(['backlog', 'todo', 'in_progress', 'in_review']);
            });

            it('applies the default over unset boxes on the first load of the page', () => {
                checkStatuses(['done']);
                setSearch('?project=proj-1');
                loadFiltersFromUrl();
                expect(checkedStatuses()).toEqual(['backlog', 'todo', 'in_progress', 'in_review']);
            });

            it('keeps the user\'s choice when in-app navigation returns with only ?project=', () => {
                setSearch('');
                loadFiltersFromUrl();               // first load: Open
                setStatusPreset('all');             // user shows every status
                setSearch('?project=proj-1');       // router: /board?project= -> /issues?project=
                loadFiltersFromUrl();
                expect(checkedStatuses()).toEqual([]);
            });

            it('status=all from the URL checks nothing, i.e. every status', () => {
                checkStatuses(['todo']);
                setSearch('?status=all');
                loadFiltersFromUrl();
                expect(checkedStatuses()).toEqual([]);
            });

            it('restores a saved status=all instead of the default', () => {
                setSearch('');
                localStorage.setItem('chaotic_issues_filters_team-1', 'status=all&project=proj-1');
                loadFiltersFromUrl();
                expect(checkedStatuses()).toEqual([]);
                // Not the saved project: the tab's own decides (CHT-2160).
                expect(setCurrentProject).not.toHaveBeenCalled();
                localStorage.removeItem('chaotic_issues_filters_team-1');
            });

            it('round-trips every preset through the URL', () => {
                for (const set of [['backlog', 'todo', 'in_progress', 'in_review'], ['done', 'canceled'], [], ['in_review']]) {
                    checkStatuses(set);
                    replaceStateSpy.mockClear();
                    syncFiltersToUrl();
                    const url = replaceStateSpy.mock.calls[0][2];
                    // a fresh page: boxes in some other state, default not yet applied
                    checkStatuses(['todo', 'done']);
                    delete document.getElementById('status-filter-dropdown').dataset.statusApplied;
                    setSearch(url.slice('/issues'.length));
                    loadFiltersFromUrl();
                    expect(checkedStatuses()).toEqual(set);
                }
            });

            it('labels the status dropdown with the preset name', () => {
                setSearch('');
                loadFiltersFromUrl();
                expect(document.querySelector('#status-filter-dropdown .multi-select-label').textContent).toBe('Open');
            });

            it('counts a preset as one filter and "all" as none', () => {
                checkStatuses(['backlog', 'todo', 'in_progress', 'in_review']);
                expect(getFilterCategoryCount('status')).toBe(1);
                checkStatuses(['done', 'canceled']);
                expect(getFilterCategoryCount('status')).toBe(1);
                checkStatuses([]);
                expect(getFilterCategoryCount('status')).toBe(0);
                checkStatuses(['todo', 'done']);
                expect(getFilterCategoryCount('status')).toBe(2);
            });

            it('setStatusPreset("all") clears every status', () => {
                checkStatuses(['todo']);
                setStatusPreset('all');
                expect(checkedStatuses()).toEqual([]);
            });

            it('names the preset on the filter chip', () => {
                checkStatuses(['backlog', 'todo', 'in_progress', 'in_review']);
                updateFilterChips();
                expect(document.getElementById('filter-chips-row').textContent.replace(/\s+/g, '')).toContain('Status:Open');
            });
        });

        it('does not fall back when URL has filter params (CHT-1085)', () => {
            Object.defineProperty(window, 'location', {
                value: { search: '?project=proj-1&status=done', pathname: '/issues', href: 'http://localhost/issues?project=proj-1&status=done' },
                writable: true,
                configurable: true,
            });
            localStorage.setItem('chaotic_issues_filters_team-1', 'status=todo&project=proj-2');

            loadFiltersFromUrl();

            // Should apply URL filters, NOT localStorage
            expect(setCurrentProject).toHaveBeenCalledWith('proj-1');
            const doneCheckbox = document.querySelector('#status-filter-dropdown input[value="done"]');
            expect(doneCheckbox.checked).toBe(true);
            // 'todo' from localStorage should NOT be applied
            const todoCheckbox = document.querySelector('#status-filter-dropdown input[value="todo"]');
            expect(todoCheckbox.checked).toBe(false);
            localStorage.removeItem('chaotic_issues_filters_team-1');
        });

        it('applies sort filter from URL (CHT-1212)', () => {
            Object.defineProperty(window, 'location', {
                value: { search: '?sort=priority-asc', pathname: '/issues', href: 'http://localhost/issues?sort=priority-asc' },
                writable: true,
                configurable: true,
            });

            loadFiltersFromUrl();

            expect(document.getElementById('sort-by-select').value).toBe('priority-asc');
        });

        it('a bare sort= param alone still counts as a filter param, skipping localStorage fallback (CHT-1212)', () => {
            Object.defineProperty(window, 'location', {
                value: { search: '?sort=title-desc', pathname: '/issues', href: 'http://localhost/issues?sort=title-desc' },
                writable: true,
                configurable: true,
            });
            localStorage.setItem('chaotic_issues_filters_team-1', 'project=proj-9');

            loadFiltersFromUrl();

            expect(setCurrentProject).not.toHaveBeenCalledWith('proj-9');
            localStorage.removeItem('chaotic_issues_filters_team-1');
        });

        it('does not fall back to localStorage when no team (CHT-1042)', () => {
            Object.defineProperty(window, 'location', {
                value: { search: '', pathname: '/issues', href: 'http://localhost/issues' },
                writable: true,
                configurable: true,
            });
            getCurrentTeam.mockReturnValue(null);
            localStorage.setItem('chaotic_issues_filters_team-1', 'project=proj-1');
            setCurrentProject.mockClear();

            loadFiltersFromUrl();

            // Should not apply the saved filter
            expect(setCurrentProject).not.toHaveBeenCalled();
            getCurrentTeam.mockReturnValue({ id: 'team-1' });
            localStorage.removeItem('chaotic_issues_filters_team-1');
        });
    });

    // ========================================
    // Filter Chips
    // ========================================

    describe('updateFilterChips', () => {
        it('hides chip container when no filters', () => {
            updateFilterChips();
            const container = document.getElementById('filter-chips-row');
            expect(container.classList.contains('hidden')).toBe(true);
        });

        it('shows chips when filters are active', () => {
            document.getElementById('issue-type-filter').value = 'bug';

            updateFilterChips();

            const container = document.getElementById('filter-chips-row');
            expect(container.classList.contains('hidden')).toBe(false);
            expect(container.innerHTML).toContain('Type');
        });

        it('shows no project chip: the project is the sidebar scope (CHT-2058)', () => {
            getCurrentProject.mockReturnValue('proj-1');
            getProjects.mockReturnValue([{ id: 'proj-1', name: 'Project Alpha' }]);

            updateFilterChips();

            const container = document.getElementById('filter-chips-row');
            expect(container.innerHTML).not.toContain('Project Alpha');
        });

        it('shows clear all button when multiple filters', () => {
            document.getElementById('issue-type-filter').value = 'bug';
            document.querySelector('#status-filter-dropdown input[value="todo"]').checked = true;
            getProjects.mockReturnValue([{ id: 'proj-1', name: 'Test' }]);

            updateFilterChips();

            const container = document.getElementById('filter-chips-row');
            expect(container.innerHTML).toContain('Clear all');
        });

        // CHT-1212: Excluded Labels chip was wired inconsistently with its
        // sibling Labels chip (different clearAction, inconsistent casing)
        describe('Excluded Labels chip (CHT-1212)', () => {
            beforeEach(() => {
                document.getElementById('exclude-label-filter-dropdown')
                    .querySelector('.multi-select-options').innerHTML = `
                        <label class="multi-select-option">
                            <input type="checkbox" value="lbl-x" checked>
                            <span class="label-badge"><span class="label-name">Wontfix</span></span>
                        </label>
                    `;
            });

            it('renders "Excluded Labels" in Title Case, matching the Labels chip', () => {
                updateFilterChips();
                const container = document.getElementById('filter-chips-row');
                expect(container.innerHTML).toContain('Excluded Labels');
                expect(container.innerHTML).not.toContain('Excluded labels');
            });

            it('wires the × to clear-exclude-label-filter-new, matching the Labels chip pattern', () => {
                updateFilterChips();
                const container = document.getElementById('filter-chips-row');
                const removeBtn = Array.from(container.querySelectorAll('.filter-chip-remove'))
                    .find(btn => btn.closest('.filter-chip').textContent.includes('Excluded Labels'));
                expect(removeBtn.dataset.action).toBe('clear-exclude-label-filter-new');
            });
        });
    });

    describe('updateFilterCountBadge', () => {
        it('hides badge when no filters', () => {
            updateFilterCountBadge();
            const badge = document.getElementById('filter-count-badge');
            expect(badge.classList.contains('hidden')).toBe(true);
        });

        it('shows badge with count when filters active', () => {
            document.getElementById('issue-type-filter').value = 'bug';
            document.querySelector('#status-filter-dropdown input[value="todo"]').checked = true;

            updateFilterCountBadge();

            const badge = document.getElementById('filter-count-badge');
            expect(badge.classList.contains('hidden')).toBe(false);
            expect(badge.textContent).toBe('2');
        });
    });

    // ========================================
    // initFilterBar
    // ========================================

    describe('initFilterBar', () => {
        it('calls updateFilterChips and updateFilterCountBadge without error', () => {
            initFilterBar();
            // Should not throw
            expect(true).toBe(true);
        });

        it('can be called multiple times safely', () => {
            initFilterBar();
            initFilterBar();
            // Should not throw
            expect(true).toBe(true);
        });
    });

    // ========================================
    // Sprint Budget Bar
    // ========================================

    describe('updateSprintBudgetBar', () => {
        it('hides bar when no active sprint', () => {
            updateSprintBudgetBar(null);
            const bar = document.getElementById('sprint-budget-bar');
            expect(bar.classList.contains('hidden')).toBe(true);
        });

        it('shows budget progress when sprint has budget', () => {
            updateSprintBudgetBar(served({
                name: 'Sprint 1',
                points_spent: 5,
                budget: 10,
            }));
            const bar = document.getElementById('sprint-budget-bar');
            expect(bar.classList.contains('hidden')).toBe(false);
            expect(bar.innerHTML).toContain('Sprint 1');
            expect(bar.innerHTML).toContain('5 / 10 points');
        });

        it('shows arrears badge when over budget', () => {
            updateSprintBudgetBar(served({
                name: 'Sprint 2',
                points_spent: 15,
                budget: 10,
            }));
            const bar = document.getElementById('sprint-budget-bar');
            expect(bar.innerHTML).toContain('In Arrears');
            expect(bar.classList.contains('arrears')).toBe(true);
        });

        it('shows no budget message for unlimited budget', () => {
            updateSprintBudgetBar(served({
                name: 'Sprint 3',
                points_spent: 5,
                budget: null,
            }));
            const bar = document.getElementById('sprint-budget-bar');
            expect(bar.innerHTML).toContain('no budget');
        });

        it('shows warning class at 80%+ usage', () => {
            updateSprintBudgetBar(served({
                name: 'Sprint 4',
                points_spent: 8,
                budget: 10,
            }));
            const bar = document.getElementById('sprint-budget-bar');
            expect(bar.innerHTML).toContain('budget-warning');
        });
    });

    // ========================================
    // loadIssues
    // ========================================

    describe('loadIssues', () => {
        beforeEach(() => {
            getProjects.mockReturnValue([{ id: 'p-1', name: 'Test' }]);
            getCurrentProject.mockReturnValue('p-1');
        });

        it('resets selected issue index', async () => {
            api.getIssues.mockResolvedValue([]);
            await loadIssues();
            expect(setSelectedIssueIndex).toHaveBeenCalledWith(-1);
        });

        // CHT-1893/CHT-1894: the compact shape, and rendering from the store
        describe('issue store', () => {
            const rowsV1 = [
                { id: 'i-1', project_id: 'p-1', updated_at: 't1', title: 'One' },
                { id: 'i-2', project_id: 'p-1', updated_at: 't1', title: 'Two' },
            ];
            const listHtml = () => document.getElementById('issues-list').innerHTML;

            it('asks for the compact list shape unless searching', async () => {
                await loadIssues();
                expect(api.getIssues).toHaveBeenLastCalledWith(expect.objectContaining({ fields: 'list' }));
                document.getElementById('issue-search').value = 'login';
                await loadIssues();
                expect(api.getIssues.mock.lastCall[0].fields).toBeUndefined();
            });

            it('shows the skeleton on first load only, then renders cached rows at once', async () => {
                api.getIssues.mockResolvedValue(rowsV1);
                await loadIssues();
                expect(setIssues).toHaveBeenLastCalledWith(rowsV1);

                // Second load: the cached rows render before the request resolves
                let resolve;
                api.getIssues.mockReturnValue(new Promise(r => { resolve = r; }));
                setIssues.mockClear();
                renderIssues.mockClear();
                document.getElementById('issues-list').innerHTML = '<div class="issue-row"></div>';
                const pending = loadIssues();
                await vi.waitFor(() => expect(setIssues).toHaveBeenCalledWith(rowsV1));
                expect(renderIssues).toHaveBeenCalledTimes(1);
                expect(listHtml()).not.toContain('skeleton');

                const rowsV2 = [{ ...rowsV1[0], updated_at: 't2', title: 'One, renamed' }];
                resolve(rowsV2);
                await pending;
                expect(setIssues).toHaveBeenLastCalledWith(rowsV2);
                expect(renderIssues).toHaveBeenCalledTimes(2);
            });

            // CHT-2002: members or agents loading late repaint the rows shown
            it('re-renders shown rows when the assignee list is rebuilt', async () => {
                api.getIssues.mockResolvedValue(rowsV1);
                await loadIssues();
                renderIssues.mockClear();

                buildAssignees(() => [{ user_id: 'u-9', user_name: 'Grace' }], () => []);
                buildAssignees(() => [{ user_id: 'u-9', user_name: 'Grace' }], () => [{ id: 'a-1', name: 'Bot' }]);
                await Promise.resolve();

                expect(renderIssues).toHaveBeenCalledTimes(1);
            });

            it('does not paint over the skeleton when the assignee list is rebuilt', async () => {
                api.getIssues.mockReturnValue(new Promise(() => {}));
                loadIssues();
                renderIssues.mockClear();

                buildAssignees(() => [], () => []);
                await Promise.resolve();

                expect(renderIssues).not.toHaveBeenCalled();
            });

            it('skips the re-render when the refresh brings the same rows', async () => {
                api.getIssues.mockResolvedValue(rowsV1);
                await loadIssues();
                getIssues.mockReturnValue(rowsV1);
                renderIssues.mockClear();
                api.getIssues.mockResolvedValue(rowsV1.map(r => ({ ...r })));
                await loadIssues();
                // These rows are already on screen under this query, and the
                // refresh changed nothing: no paint at all.
                expect(renderIssues).not.toHaveBeenCalled();
                getIssues.mockReturnValue([]);
            });

            it('keeps the rows on screen, dimmed, while an uncached query loads', async () => {
                api.getIssues.mockResolvedValue(rowsV1);
                const list = document.getElementById('issues-list');
                list.innerHTML = '<div class="issue-row" data-issue-id="i-1"></div>';
                let resolve;
                api.getIssues.mockReturnValue(new Promise(r => { resolve = r; }));
                const pending = loadIssues();
                await vi.waitFor(() => expect(list.classList.contains('is-refreshing')).toBe(true));
                expect(list.innerHTML).toContain('issue-row');
                resolve(rowsV1);
                await pending;
                expect(list.classList.contains('is-refreshing')).toBe(false);
            });

            describe('changes made while the request runs (CHT-1921)', () => {
                const first = [
                    { id: 'a', project_id: 'p-1', updated_at: 't1', title: 'A', status: 'todo' },
                    { id: 'b', project_id: 'p-1', updated_at: 't1', title: 'B', status: 'todo' },
                ];
                let live;
                beforeEach(() => {
                    live = [];
                    getIssues.mockImplementation(() => live);
                    setIssues.mockImplementation((v) => { live = v; });
                });
                afterEach(() => {
                    getIssues.mockImplementation(() => []);
                    setIssues.mockImplementation(() => {});
                });

                it('keeps an edit that landed on the cached rows over the older answer', async () => {
                    api.getIssues.mockResolvedValue(first);
                    await loadIssues();
                    let resolve;
                    api.getIssues.mockReturnValue(new Promise(r => { resolve = r; }));
                    const pending = loadIssues(); // cached rows paint at once
                    await vi.waitFor(() => expect(api.getIssues).toHaveBeenCalledTimes(2));
                    const edited = { ...first[0], status: 'done', updated_at: 't2' };
                    live = [edited, first[1]];
                    resolve(first); // computed before the edit
                    await pending;
                    expect(live).toEqual([edited, first[1]]);
                });

                it('keeps a quick-create the answer does not have yet', async () => {
                    api.getIssues.mockResolvedValue(first);
                    await loadIssues();
                    let resolve;
                    api.getIssues.mockReturnValue(new Promise(r => { resolve = r; }));
                    const pending = loadIssues();
                    await vi.waitFor(() => expect(api.getIssues).toHaveBeenCalledTimes(2));
                    const created = { id: 'temp-1', title: 'New', status: 'backlog', _isOptimistic: true };
                    live = [created, ...live];
                    resolve(first);
                    await pending;
                    expect(live.map(i => i.id)).toEqual(['temp-1', 'a', 'b']);
                });

                it('takes the answer as is when nothing was on screen for it', async () => {
                    live = [{ id: 'z', updated_at: 't9' }];
                    api.getIssues.mockResolvedValue(first);
                    await loadIssues();
                    expect(live).toEqual(first);
                });
            });

            // CHT-1910: a filter the store can answer paints at once
            describe('rows derived from a covering query', () => {
                const mixed = [
                    { id: 'a', project_id: 'p-1', updated_at: 't1', title: 'A', status: 'todo' },
                    { id: 'b', project_id: 'p-1', updated_at: 't1', title: 'B', status: 'done' },
                    { id: 'c', project_id: 'p-1', updated_at: 't1', title: 'C', status: 'todo' },
                ];
                afterEach(() => checkStatuses([]));

                it('paints the filtered rows before the server answers, then its answer', async () => {
                    checkStatuses([]);
                    api.getIssues.mockResolvedValue(mixed);
                    await loadIssues();
                    checkStatuses(['todo']);
                    let resolve;
                    api.getIssues.mockReturnValue(new Promise(r => { resolve = r; }));
                    setIssues.mockClear();
                    const pending = loadIssues();
                    await vi.waitFor(() => expect(setIssues).toHaveBeenCalledWith([mixed[0], mixed[2]]));
                    const fromServer = [mixed[0], { ...mixed[2], updated_at: 't2' }];
                    resolve(fromServer);
                    await pending;
                    expect(setIssues).toHaveBeenLastCalledWith(fromServer);
                });

                it('shows a complete derived list as final, with no current query meanwhile', async () => {
                    checkStatuses([]);
                    api.getIssues.mockResolvedValue(mixed);
                    await loadIssues();
                    checkStatuses(['todo']);
                    let resolve;
                    api.getIssues.mockReturnValue(new Promise(r => { resolve = r; }));
                    const pending = loadIssues();
                    await vi.waitFor(() => expect(setIssues).toHaveBeenCalledWith([mixed[0], mixed[2]]));
                    expect(document.getElementById('issues-list').classList.contains('is-refreshing')).toBe(false);
                    expect(getCurrentQueryKey()).toBeNull();
                    resolve([mixed[0], mixed[2]]);
                    await pending;
                });

                it('shows the error, not the derived rows, when the request fails', async () => {
                    checkStatuses([]);
                    api.getIssues.mockResolvedValue(mixed);
                    await loadIssues();
                    checkStatuses(['done']);
                    api.getIssues.mockRejectedValue(new Error('offline'));
                    await loadIssues();
                    expect(listHtml()).toContain('Failed to load issues');
                });
            });

            it('keeps cached rows when the background refresh fails', async () => {
                api.getIssues.mockResolvedValue(rowsV1);
                await loadIssues();
                document.getElementById('issues-list').innerHTML = '<div class="issue-row"></div>';
                api.getIssues.mockRejectedValue(new Error('offline'));
                await loadIssues();
                expect(listHtml()).not.toContain('Failed to load issues');
                expect(showApiError).toHaveBeenCalledWith('refresh issues', expect.any(Error));
            });

            it('renders the rows last loaded for this view on entry, before any request', async () => {
                api.getIssues.mockResolvedValue(rowsV1);
                await loadIssues();
                setIssues.mockClear();
                api.getIssues.mockClear();
                expect(showCachedIssuesOrSkeleton()).toBe(true);
                expect(setIssues).toHaveBeenCalledWith(rowsV1);
                expect(api.getIssues).not.toHaveBeenCalled();

                clearIssueStore();
                expect(showCachedIssuesOrSkeleton()).toBe(false);
                expect(listHtml()).toContain('skeleton');
            });

            // CHT-1894 review 1: an error screen leaves the issues state
            // behind; going back to that query must repaint, not skip.
            it('repaints a cached query after an error screen replaced it', async () => {
                api.getIssues.mockResolvedValue(rowsV1);
                await loadIssues();
                getIssues.mockReturnValue(rowsV1);
                document.getElementById('issues-list').innerHTML = '<div class="issue-row"></div>';

                // An uncached filter fails: the error state replaces the rows
                checkStatuses(['done']);
                api.getIssues.mockRejectedValueOnce(new Error('offline'));
                await loadIssues();
                expect(listHtml()).toContain('Failed to load issues');

                // Back to the first query: cached, same rows, but not on screen
                checkStatuses([]);
                renderIssues.mockClear();
                api.getIssues.mockResolvedValue(rowsV1);
                await loadIssues();
                expect(renderIssues).toHaveBeenCalled();
                getIssues.mockReturnValue([]);
            });

            // CHT-1894 review 3: the view key follows the controls, not the URL
            it('keys the view on the status checkboxes, not only the URL', async () => {
                api.getIssues.mockResolvedValue(rowsV1);
                await loadIssues();
                checkStatuses(['done']);
                expect(showCachedIssuesOrSkeleton()).toBe(false);
                checkStatuses([]);
                expect(showCachedIssuesOrSkeleton()).toBe(true);
            });

            // CHT-1894 review 8
            it('forgets the rows when the refresh is refused', async () => {
                api.getIssues.mockResolvedValue(rowsV1);
                await loadIssues();
                document.getElementById('issues-list').innerHTML = '<div class="issue-row"></div>';
                api.getIssues.mockRejectedValue(Object.assign(new Error('Not found'), { status: 404 }));
                await loadIssues();
                expect(listHtml()).toContain('Failed to load issues');
                expect(showCachedIssuesOrSkeleton()).toBe(false);
            });

            // CHT-1894 review 7
            it('clears a stale keyboard highlight when it resets the index', async () => {
                document.getElementById('issues-list').innerHTML = '<div class="issue-row keyboard-selected"></div>';
                await loadIssues();
                expect(document.querySelector('#issues-list .keyboard-selected')).toBeNull();
            });

            // CHT-1894 review 10
            it('hides the last query\'s closed-match hint while a new one loads', async () => {
                const hint = document.createElement('div');
                hint.id = 'issues-hidden-closed-hint';
                hint.textContent = '3 closed matches hidden';
                document.body.appendChild(hint);
                document.getElementById('issues-list').innerHTML = '<div class="issue-row"></div>';
                let resolve;
                api.getIssues.mockReturnValue(new Promise(r => { resolve = r; }));
                const pending = loadIssues();
                await vi.waitFor(() => expect(hint.classList.contains('hidden')).toBe(true));
                resolve([]);
                await pending;
            });

            it('keeps a different query separate', async () => {
                api.getIssues.mockResolvedValue(rowsV1);
                await loadIssues();
                document.getElementById('issue-search').value = 'other';
                expect(showCachedIssuesOrSkeleton()).toBe(false);
            });
        });

        // CHT-1755 review M1: under the Open default a search must say how
        // many closed matches it hides, not just come back empty
        describe('closed matches hidden by the Open default', () => {
            const OPEN = ['backlog', 'todo', 'in_progress', 'in_review'];
            let hint;
            beforeEach(() => {
                hint = document.createElement('div');
                hint.id = 'issues-hidden-closed-hint';
                hint.className = 'hidden';
                document.body.appendChild(hint);
                api.getIssues.mockImplementation(async (p) =>
                    (Array.isArray(p.status) && p.status.includes('done'))
                        ? [{ id: 'c-1', status: 'done' }, { id: 'c-2', status: 'canceled' }]
                        : []);
            });

            it('counts closed matches with a second, closed-only request and offers to show them', async () => {
                checkStatuses(OPEN);
                document.getElementById('issue-search').value = 'sign-in';
                await loadIssues();

                expect(api.getIssues).toHaveBeenCalledWith(expect.objectContaining({
                    search: 'sign-in', status: ['done', 'canceled'], project_id: 'p-1',
                }));
                // the list itself still honours the Open filter
                expect(api.getIssues).toHaveBeenCalledWith(expect.objectContaining({ search: 'sign-in', status: OPEN }));
                expect(hint.classList.contains('hidden')).toBe(false);
                expect(hint.textContent).toContain('2 closed matches hidden');
                expect(hint.querySelector('[data-action="show-all-statuses"]').textContent).toBe('Show all statuses');
            });

            it('"Show all statuses" drops the status filter', () => {
                checkStatuses(OPEN);
                issuesViewActions['show-all-statuses']();
                expect(checkedStatuses()).toEqual([]);
            });

            it('makes no extra request and shows no hint without a search', async () => {
                checkStatuses(OPEN);
                await loadIssues();
                expect(api.getIssues).toHaveBeenCalledTimes(1);
                expect(hint.classList.contains('hidden')).toBe(true);
            });

            it('makes no extra request when the status filter is not the Open preset', async () => {
                checkStatuses([]);
                document.getElementById('issue-search').value = 'sign-in';
                await loadIssues();
                expect(api.getIssues).toHaveBeenCalledTimes(1);
                expect(hint.classList.contains('hidden')).toBe(true);
            });

            it('shows no hint when nothing closed matches', async () => {
                api.getIssues.mockResolvedValue([]);
                checkStatuses(OPEN);
                document.getElementById('issue-search').value = 'sign-in';
                await loadIssues();
                expect(hint.classList.contains('hidden')).toBe(true);
            });

            it('still renders the list when the count request fails', async () => {
                const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
                api.getIssues.mockImplementation(async (p) => {
                    if (Array.isArray(p.status) && p.status.includes('done')) throw new Error('boom');
                    return [{ id: 'o-1', status: 'todo' }];
                });
                checkStatuses(OPEN);
                document.getElementById('issue-search').value = 'sign-in';
                await loadIssues();
                expect(renderIssues).toHaveBeenCalled();
                expect(hint.classList.contains('hidden')).toBe(true);
                errSpy.mockRestore();
            });
        });

        it('calls api.getIssues with project ID', async () => {
            api.getIssues.mockResolvedValue([]);
            await loadIssues();
            expect(api.getIssues).toHaveBeenCalledWith(
                expect.objectContaining({ project_id: 'p-1' })
            );
        });

        it('stores issues in centralized state', async () => {
            const mockIssues = [{ id: 'i-1', project_id: 'p-1' }];
            api.getIssues.mockResolvedValue(mockIssues);
            await loadIssues();
            expect(setIssues).toHaveBeenCalledWith(mockIssues);
        });

        it('calls renderIssues after loading', async () => {
            api.getIssues.mockResolvedValue([]);
            await loadIssues();
            expect(renderIssues).toHaveBeenCalled();
        });

        // CHT-1211 item 2: issue-detail prev/next should page through this
        // same list — Issues-view is the one legitimate source for it.
        it('sets the detail nav context to the loaded issues', async () => {
            const mockIssues = [{ id: 'i-1', project_id: 'p-1' }];
            api.getIssues.mockResolvedValue(mockIssues);
            await loadIssues();
            expect(setDetailNavContext).toHaveBeenCalledWith(mockIssues);
        });

        // CHT-1211 review #2: a slow loadIssues() response landing after the
        // user navigated to another view must not clobber that view's
        // fresher context (the request id only orders loadIssues() against
        // itself).
        it('does not write the detail nav context when the user has navigated away', async () => {
            const mockIssues = [{ id: 'i-1', project_id: 'p-1' }];
            api.getIssues.mockResolvedValue(mockIssues);
            getCurrentView.mockReturnValue('board'); // no longer on Issues

            await loadIssues();

            expect(setDetailNavContext).not.toHaveBeenCalled();
            // Issues-view's own state still updates
            expect(setIssues).toHaveBeenCalledWith(mockIssues);
        });

        // CHT-1211 item 7: a stale response from a superseded loadIssues()
        // call (rapid filter/search changes) must not overwrite newer data.
        describe('request sequencing (out-of-order responses)', () => {
            it('drops a slow response from an earlier filter change', async () => {
                let resolveFirst;
                const firstRequest = new Promise((resolve) => { resolveFirst = resolve; });
                const firstIssues = [{ id: 'stale', project_id: 'p-1' }];
                const secondIssues = [{ id: 'fresh', project_id: 'p-1' }];

                api.getIssues.mockImplementationOnce(() => firstRequest);
                const firstLoad = loadIssues(); // in flight, slow

                api.getIssues.mockImplementationOnce(() => Promise.resolve(secondIssues));
                await loadIssues(); // resolves first (faster)

                expect(setIssues).toHaveBeenLastCalledWith(secondIssues);

                // The slow first request now resolves — must be dropped, not
                // overwrite the already-current second response.
                setIssues.mockClear();
                resolveFirst(firstIssues);
                await firstLoad;

                expect(setIssues).not.toHaveBeenCalled();
            });
        });

        it('includes status filters in params', async () => {
            document.querySelector('#status-filter-dropdown input[value="todo"]').checked = true;
            api.getIssues.mockResolvedValue([]);
            await loadIssues();
            expect(api.getIssues).toHaveBeenCalledWith(
                expect.objectContaining({ status: ['todo'] })
            );
        });

        it('includes priority filters in params', async () => {
            document.querySelector('#priority-filter-dropdown input[value="urgent"]').checked = true;
            api.getIssues.mockResolvedValue([]);
            await loadIssues();
            expect(api.getIssues).toHaveBeenCalledWith(
                expect.objectContaining({ priority: ['urgent'] })
            );
        });

        it('handles "me" assignee filter', async () => {
            getCurrentUser.mockReturnValue({ id: 'user-1' });
            document.getElementById('assignee-filter').innerHTML = '<option value="me">Me</option>';
            document.getElementById('assignee-filter').value = 'me';
            api.getIssues.mockResolvedValue([]);
            await loadIssues();
            expect(api.getIssues).toHaveBeenCalledWith(
                expect.objectContaining({ assignee_id: 'user-1' })
            );
        });

        it('shows empty state when no projects', async () => {
            getCurrentProject.mockReturnValue(null);
            getProjects.mockReturnValue([]);
            await loadIssues();
            const list = document.getElementById('issues-list');
            expect(list.innerHTML).toContain('No projects yet');
        });

        it('returns early when no currentTeam', async () => {
            getCurrentTeam.mockReturnValue(null);
            await loadIssues();
            expect(api.getIssues).not.toHaveBeenCalled();
        });

        // CHT-1212: label/exclude-label filters are sent to the server
        // (which matches by name) instead of over-fetching and filtering
        // client-side against a hard 1000-row page.
        it('resolves selected label ids to names and sends them as params.label', async () => {
            const labelDropdown = document.getElementById('label-filter-dropdown');
            labelDropdown.querySelector('.multi-select-options').innerHTML = `
                <label class="multi-select-option">
                    <input type="checkbox" value="label-1" checked>
                    <span class="label-badge"><span class="label-name">Bug</span></span>
                </label>
            `;

            api.getIssues.mockResolvedValue([]);
            await loadIssues();

            expect(api.getIssues).toHaveBeenCalledWith(
                expect.objectContaining({ label: ['Bug'] })
            );
        });

        // The multi-select UI is OR-of-labels; the server default (all) is
        // the CLI's documented AND contract — the UI must opt into `any`.
        it('sends label_match=any alongside params.label', async () => {
            const labelDropdown = document.getElementById('label-filter-dropdown');
            labelDropdown.querySelector('.multi-select-options').innerHTML = `
                <label class="multi-select-option">
                    <input type="checkbox" value="label-1" checked>
                    <span class="label-badge"><span class="label-name">Bug</span></span>
                </label>
            `;

            api.getIssues.mockResolvedValue([]);
            await loadIssues();

            expect(api.getIssues).toHaveBeenCalledWith(
                expect.objectContaining({ label: ['Bug'], label_match: 'any' })
            );
        });

        it('omits label_match when no labels are selected', async () => {
            api.getIssues.mockResolvedValue([]);
            await loadIssues();

            expect(api.getIssues).toHaveBeenCalledWith(
                expect.not.objectContaining({ label_match: expect.anything() })
            );
        });

        // CHT-1212 review nit: a label id must not be interpolated raw into
        // querySelector — quotes/backslashes are escaped for the quoted
        // attribute selector, and the resolution runs inside the try/catch.
        it('handles a label id containing selector metacharacters without throwing', async () => {
            const labelDropdown = document.getElementById('label-filter-dropdown');
            labelDropdown.querySelector('.multi-select-options').innerHTML = `
                <label class="multi-select-option">
                    <input type="checkbox" checked>
                    <span class="label-badge"><span class="label-name">Weird</span></span>
                </label>
            `;
            labelDropdown.querySelector('input').setAttribute('value', 'we"ird]id');

            api.getIssues.mockResolvedValue([]);
            await loadIssues();

            expect(api.getIssues).toHaveBeenCalledWith(
                expect.objectContaining({ label: ['Weird'] })
            );
        });

        it('resolves selected exclude-label ids to names and sends them as params.exclude_label', async () => {
            const excludeDropdown = document.getElementById('exclude-label-filter-dropdown');
            excludeDropdown.querySelector('.multi-select-options').innerHTML = `
                <label class="multi-select-option">
                    <input type="checkbox" value="label-2" checked>
                    <span class="label-badge"><span class="label-name">Wontfix</span></span>
                </label>
            `;

            api.getIssues.mockResolvedValue([]);
            await loadIssues();

            expect(api.getIssues).toHaveBeenCalledWith(
                expect.objectContaining({ exclude_label: ['Wontfix'] })
            );
        });

        it('resolves multiple selected labels to multiple names', async () => {
            const labelDropdown = document.getElementById('label-filter-dropdown');
            labelDropdown.querySelector('.multi-select-options').innerHTML = `
                <label class="multi-select-option">
                    <input type="checkbox" value="label-1" checked>
                    <span class="label-badge"><span class="label-name">Bug</span></span>
                </label>
                <label class="multi-select-option">
                    <input type="checkbox" value="label-2" checked>
                    <span class="label-badge"><span class="label-name">Urgent</span></span>
                </label>
            `;

            api.getIssues.mockResolvedValue([]);
            await loadIssues();

            expect(api.getIssues).toHaveBeenCalledWith(
                expect.objectContaining({ label: ['Bug', 'Urgent'] })
            );
        });

        it('stores whatever the server returns without re-filtering by label client-side', async () => {
            const labelDropdown = document.getElementById('label-filter-dropdown');
            labelDropdown.querySelector('.multi-select-options').innerHTML = `
                <label class="multi-select-option">
                    <input type="checkbox" value="label-1" checked>
                    <span class="label-badge"><span class="label-name">Bug</span></span>
                </label>
            `;

            const mockIssues = [
                { id: 'i-1', project_id: 'p-1', labels: [{ id: 'label-1', name: 'Bug' }] },
                { id: 'i-2', project_id: 'p-1', labels: [{ id: 'label-1', name: 'Bug' }] },
            ];
            api.getIssues.mockResolvedValue(mockIssues);
            await loadIssues();

            expect(setIssues).toHaveBeenCalledWith(mockIssues);
        });

        it('omits params.label when a selected label id has no resolvable name', async () => {
            const labelDropdown = document.getElementById('label-filter-dropdown');
            // Checkbox with no .label-name sibling — can't resolve a name
            labelDropdown.querySelector('.multi-select-options').innerHTML = `
                <label class="multi-select-option"><input type="checkbox" value="label-1" checked></label>
            `;

            api.getIssues.mockResolvedValue([]);
            await loadIssues();

            expect(api.getIssues).toHaveBeenCalledWith(
                expect.not.objectContaining({ label: expect.anything() })
            );
        });

        it('omits params.label/exclude_label entirely when nothing is selected', async () => {
            api.getIssues.mockResolvedValue([]);
            await loadIssues();

            expect(api.getIssues).toHaveBeenCalledWith(
                expect.not.objectContaining({ label: expect.anything(), exclude_label: expect.anything() })
            );
        });

        it('shows error toast on API failure', async () => {
            api.getIssues.mockRejectedValue(new Error('Network error'));
            await loadIssues();
            expect(showApiError).toHaveBeenCalledWith('load issues', expect.objectContaining({ message: 'Network error' }));
        });

        // CHT-1224: the loading skeleton must not be left stuck on screen
        // forever when the fetch fails.
        it('replaces the stuck loading skeleton with a persistent error + Retry cta on failure', async () => {
            api.getIssues.mockRejectedValue(new Error('Network error'));
            await loadIssues();
            const list = document.getElementById('issues-list');
            expect(list.innerHTML).toContain('Failed to load issues');
            expect(list.innerHTML).toContain('data-action="retry-load-issues"');
            // CHT-1224: error state visually distinguishable from empty state
            expect(list.innerHTML).toContain('empty-state-error');
        });

        it('wires the retry-load-issues action to re-run loadIssues()', async () => {
            api.getIssues.mockRejectedValue(new Error('Network error'));
            await loadIssues();
            api.getIssues.mockResolvedValue([]);
            await issuesViewActions['retry-load-issues']();
            expect(api.getIssues).toHaveBeenCalledTimes(2);
        });

        // CHT-1212: sub-2-char search used to silently no-op even though the
        // backend only requires min_length=1
        it('includes a 1-character search query in params', async () => {
            document.getElementById('issue-search').value = 'b';
            api.getIssues.mockResolvedValue([]);
            await loadIssues();
            expect(api.getIssues).toHaveBeenCalledWith(
                expect.objectContaining({ search: 'b' })
            );
        });

        it('includes a 2+ character search query in params', async () => {
            document.getElementById('issue-search').value = 'bug';
            api.getIssues.mockResolvedValue([]);
            await loadIssues();
            expect(api.getIssues).toHaveBeenCalledWith(
                expect.objectContaining({ search: 'bug' })
            );
        });

        it('omits search from params when the query is empty', async () => {
            document.getElementById('issue-search').value = '';
            api.getIssues.mockResolvedValue([]);
            await loadIssues();
            expect(api.getIssues).toHaveBeenCalledWith(
                expect.not.objectContaining({ search: expect.anything() })
            );
        });

        it('loads team issues when no project selected', async () => {
            getCurrentProject.mockReturnValue(null);
            getProjects.mockReturnValue([{ id: 'p-1' }]);
            api.getTeamIssues.mockResolvedValue([]);
            await loadIssues();
            expect(api.getTeamIssues).toHaveBeenCalledWith('team-1', expect.any(Object));
        });

        // CHT-1212: "Current Sprint" filter used to re-fetch sprints from
        // the server on every loadIssues() call (including every debounced
        // search keystroke) just to resolve "current" -> a sprint id.
        describe('Current Sprint filter caching (CHT-1212)', () => {
            beforeEach(() => {
                const sprintFilter = document.getElementById('sprint-filter');
                sprintFilter.innerHTML += '<option value="current">Current Sprint</option>';
                sprintFilter.value = 'current';
                api.getIssues.mockResolvedValue([]);
            });

            it('reuses a cached current-sprint id without calling api.getSprints', async () => {
                getCachedCurrentSprintId.mockReturnValue('sprint-active-1');

                await loadIssues();

                expect(api.getSprints).not.toHaveBeenCalled();
                expect(api.getIssues).toHaveBeenCalledWith(
                    expect.objectContaining({ sprint_id: 'sprint-active-1' })
                );
            });

            it('does not call api.getSprints when the cache says there is no active sprint (cached null)', async () => {
                getCachedCurrentSprintId.mockReturnValue(null);

                await loadIssues();

                expect(api.getSprints).not.toHaveBeenCalled();
                expect(api.getIssues).toHaveBeenCalledWith(
                    expect.not.objectContaining({ sprint_id: expect.anything() })
                );
            });

            it('falls back to fetching sprints when not yet cached, then caches the resolved id', async () => {
                getCachedCurrentSprintId.mockReturnValue(undefined);
                api.getSprints.mockResolvedValue([
                    { id: 'sprint-active-1', status: 'active' },
                    { id: 'sprint-done-1', status: 'completed' },
                ]);

                await loadIssues();

                expect(api.getSprints).toHaveBeenCalledWith('p-1');
                expect(setCachedCurrentSprintId).toHaveBeenCalledWith('p-1', 'sprint-active-1');
                expect(api.getIssues).toHaveBeenCalledWith(
                    expect.objectContaining({ sprint_id: 'sprint-active-1' })
                );
            });

            it('caches undefined (no active sprint) when a fetch resolves with none active', async () => {
                getCachedCurrentSprintId.mockReturnValue(undefined);
                api.getSprints.mockResolvedValue([
                    { id: 'sprint-done-1', status: 'completed' },
                ]);

                await loadIssues();

                expect(setCachedCurrentSprintId).toHaveBeenCalledWith('p-1', undefined);
                expect(api.getIssues).toHaveBeenCalledWith(
                    expect.not.objectContaining({ sprint_id: expect.anything() })
                );
            });
        });
    });

    // ========================================
    // debounceSearch
    // ========================================

    describe('debounceSearch', () => {
        it('calls setSearchDebounceTimer with a timeout', () => {
            debounceSearch();
            expect(setSearchDebounceTimer).toHaveBeenCalled();
        });
    });

    // ========================================
    // showIssuesLoadingSkeleton
    // ========================================

    describe('showIssuesLoadingSkeleton', () => {
        it('renders skeleton items', () => {
            showIssuesLoadingSkeleton();
            const list = document.getElementById('issues-list');
            expect(list.querySelectorAll('.skeleton-list-item')).toHaveLength(5);
        });
    });

    // ========================================
    // getGroupByValue
    // ========================================

    describe('getGroupByValue', () => {
        it('returns current group-by value', () => {
            document.getElementById('group-by-select').value = 'status';
            expect(getGroupByValue()).toBe('status');
        });

        it('returns empty string by default', () => {
            expect(getGroupByValue()).toBe('');
        });
    });

    // ========================================
    // clearAllFilters
    // ========================================

    describe('clearAllFilters', () => {
        it('leaves the project scope alone (CHT-2058)', () => {
            getCurrentProject.mockReturnValue('proj-1');
            getProjects.mockReturnValue([{ id: 'proj-1' }]);
            api.getTeamIssues.mockResolvedValue([]);
            setCurrentProject.mockClear();
            clearAllFilters();
            expect(setCurrentProject).not.toHaveBeenCalled();
        });

        it('clears type filter', () => {
            document.getElementById('issue-type-filter').value = 'bug';
            getProjects.mockReturnValue([]);
            clearAllFilters();
            expect(document.getElementById('issue-type-filter').value).toBe('');
        });

        it('clears assignee filter', () => {
            document.getElementById('assignee-filter').value = 'user-1';
            getProjects.mockReturnValue([]);
            clearAllFilters();
            expect(document.getElementById('assignee-filter').value).toBe('');
        });
    });

    // ========================================
    // setSort / setGroupBy
    // ========================================

    describe('setSort', () => {
        it('updates sort select value', () => {
            getProjects.mockReturnValue([]);
            setSort('priority-asc');
            expect(document.getElementById('sort-by-select').value).toBe('priority-asc');
        });
    });

    describe('setGroupBy', () => {
        it('updates group-by select value', () => {
            setGroupBy('status');
            expect(document.getElementById('group-by-select').value).toBe('status');
        });
    });

    // ========================================
    // Single-select filter categories auto-close the popover (CHT-1212)
    // ========================================

    describe('single-select filter auto-close (CHT-1212)', () => {
        beforeEach(() => {
            getProjects.mockReturnValue([]);
            document.getElementById('filter-menu-dropdown').classList.remove('hidden');
            document.getElementById('display-menu-dropdown').classList.remove('hidden');
        });

        it('setTypeFilter closes the filter menu', () => {
            setTypeFilter('bug');
            expect(document.getElementById('filter-menu-dropdown').classList.contains('hidden')).toBe(true);
        });

        it('setAssigneeFilter closes the filter menu', () => {
            setAssigneeFilter('me');
            expect(document.getElementById('filter-menu-dropdown').classList.contains('hidden')).toBe(true);
        });

        it('setSprintFilter closes the filter menu', () => {
            setSprintFilter('sprint-1');
            expect(document.getElementById('filter-menu-dropdown').classList.contains('hidden')).toBe(true);
        });
    });

    // ========================================
    // toggleMultiSelect
    // ========================================

    describe('toggleMultiSelect', () => {
        it('opens multi-select options when closed', () => {
            toggleMultiSelect('status-filter-dropdown');
            const options = document.querySelector('#status-filter-dropdown .multi-select-options');
            expect(options.classList.contains('hidden')).toBe(false);
        });

        it('closes all multi-selects first', () => {
            // Open one first
            toggleMultiSelect('status-filter-dropdown');
            // Open another
            toggleMultiSelect('priority-filter-dropdown');
            const statusOptions = document.querySelector('#status-filter-dropdown .multi-select-options');
            expect(statusOptions.classList.contains('hidden')).toBe(true);
        });
    });

    // ========================================
    // populateLabelFilter
    // ========================================

    describe('populateLabelFilter', () => {
        it('populates label options from API', async () => {
            api.getLabels.mockResolvedValue([
                { id: 'lbl-1', name: 'Bug', color: '#ff0000' },
                { id: 'lbl-2', name: 'Feature', color: '#00ff00' },
            ]);
            await populateLabelFilter();
            const options = document.querySelectorAll('#label-filter-dropdown .multi-select-option');
            expect(options).toHaveLength(2);
        });

        it('shows empty message when no labels', async () => {
            api.getLabels.mockResolvedValue([]);
            await populateLabelFilter();
            const empty = document.querySelector('#label-filter-dropdown .multi-select-empty');
            expect(empty).not.toBeNull();
            expect(empty.textContent).toContain('No labels available');
        });

        it('does nothing when no team', async () => {
            getCurrentTeam.mockReturnValue(null);
            expect(await populateLabelFilter()).toBe(false);
            expect(api.getLabels).not.toHaveBeenCalled();
        });

        // CHT-1784: in-app navigation reaches /issues without label= in
        // the address; the checks are the only record of the choice.
        it('keeps checked labels that still exist across a reload of the options', async () => {
            api.getLabels.mockResolvedValue([
                { id: 'lbl-1', name: 'Bug', color: '#ff0000' },
                { id: 'lbl-2', name: 'Feature', color: '#00ff00' },
            ]);
            expect(await populateLabelFilter()).toBe(true);
            document.querySelector('#label-filter-dropdown input[value="lbl-2"]').checked = true;
            document.querySelector('#exclude-label-filter-dropdown input[value="lbl-1"]').checked = true;
            api.getLabels.mockResolvedValue([
                { id: 'lbl-2', name: 'Feature', color: '#00ff00' },
                { id: 'lbl-3', name: 'Docs', color: '#0000ff' },
            ]);
            await populateLabelFilter();
            expect(getSelectedLabels()).toEqual(['lbl-2']);
            expect(getExcludedLabels()).toEqual([]);
            expect(document.querySelector('#label-filter-dropdown .multi-select-label').textContent)
                .toBe('Feature');
        });

        it('leaves the dropdowns as they were and says so when the fetch fails', async () => {
            api.getLabels.mockResolvedValue([{ id: 'lbl-1', name: 'Bug', color: '#ff0000' }]);
            await populateLabelFilter();
            document.querySelector('#label-filter-dropdown input[value="lbl-1"]').checked = true;
            api.getLabels.mockRejectedValue(new Error('down'));
            vi.spyOn(console, 'error').mockImplementation(() => {});
            expect(await populateLabelFilter()).toBe(false);
            expect(getSelectedLabels()).toEqual(['lbl-1']);
        });
    });

    // ========================================
    // renderDisplayMenuOptions
    // ========================================

    describe('renderDisplayMenuOptions', () => {
        it('renders sort and group options', () => {
            renderDisplayMenuOptions();
            const container = document.getElementById('display-menu-dropdown');
            expect(container.innerHTML).toContain('Sort by');
            expect(container.innerHTML).toContain('Group by');
            expect(container.innerHTML).toContain('Newest');
            expect(container.innerHTML).toContain('Random');
            expect(container.innerHTML).toContain('No grouping');
            expect(container.innerHTML).toContain('Assignee');
        });

        it('marks current sort as active', () => {
            document.getElementById('sort-by-select').value = 'created-desc';
            renderDisplayMenuOptions();
            const container = document.getElementById('display-menu-dropdown');
            // The 'Newest' option should be active
            expect(container.innerHTML).toContain('active');
        });
    });

    // ========================================
    // updateSprintFilter
    // ========================================

    describe('updateSprintFilter', () => {
        it('shows only All Sprints without project (CHT-1084)', async () => {
            getCurrentProject.mockReturnValue(null);
            await updateSprintFilter();
            const sprintFilter = document.getElementById('sprint-filter');
            expect(sprintFilter.innerHTML).toContain('All Sprints');
            expect(sprintFilter.innerHTML).not.toContain('No Sprint');
            expect(sprintFilter.value).toBe('');
        });

        it('loads sprints for selected project', async () => {
            getCurrentProject.mockReturnValue('proj-1');
            api.getSprints.mockResolvedValue([
                { id: 's-1', name: 'Sprint 1', status: 'active' },
                { id: 's-2', name: 'Sprint 2', status: 'completed' },
            ]);
            await updateSprintFilter();
            const sprintFilter = document.getElementById('sprint-filter');
            expect(sprintFilter.innerHTML).toContain('Sprint 1');
            expect(sprintFilter.innerHTML).toContain('Sprint 2');
            expect(sprintFilter.innerHTML).toContain('Current Sprint');
        });

        // CHT-1212: updateSprintFilter() is the write-side of the
        // current-sprint-id cache loadIssues() reads from
        it('caches the resolved active-sprint id', async () => {
            getCurrentProject.mockReturnValue('proj-1');
            api.getSprints.mockResolvedValue([
                { id: 's-1', name: 'Sprint 1', status: 'active' },
                { id: 's-2', name: 'Sprint 2', status: 'completed' },
            ]);
            await updateSprintFilter();
            expect(setCachedCurrentSprintId).toHaveBeenCalledWith('proj-1', 's-1');
        });

        it('caches undefined when no sprint is active', async () => {
            getCurrentProject.mockReturnValue('proj-1');
            api.getSprints.mockResolvedValue([
                { id: 's-2', name: 'Sprint 2', status: 'completed' },
            ]);
            await updateSprintFilter();
            expect(setCachedCurrentSprintId).toHaveBeenCalledWith('proj-1', undefined);
        });
    });

    // ========================================
    // filterIssues
    // ========================================

    describe('filterIssues', () => {
        it('calls syncFiltersToUrl and loadIssues', async () => {
            getProjects.mockReturnValue([]);
            filterIssues();
            // filterIssues calls syncFiltersToUrl which calls replaceState
            expect(replaceStateSpy).toHaveBeenCalled();
        });
    });

    describe('keepLocalChanges (CHT-1921)', () => {
        const row = (id, extra = {}) => ({ id, updated_at: 't1', status: 'todo', ...extra });

        it('keeps a newer local copy and takes the server copy otherwise', () => {
            const local = [row('a', { updated_at: 't2', status: 'done' }), row('b', { status: 'done' })];
            const server = [row('a'), row('b', { updated_at: 't2' })];
            expect(keepLocalChanges(local, server, new Set(['a', 'b']))).toEqual([local[0], server[1]]);
        });

        it('keeps rows added since the request and drops rows removed since', () => {
            const local = [row('new'), row('a')];
            const server = [row('a'), row('gone')];
            const merged = keepLocalChanges(local, server, new Set(['a', 'gone']));
            expect(merged.map(i => i.id)).toEqual(['new', 'a']);
        });

        it('takes a row that only the server has, if the list never held it', () => {
            const merged = keepLocalChanges([row('a')], [row('a'), row('b')], new Set(['a']));
            expect(merged.map(i => i.id)).toEqual(['a', 'b']);
        });

        it('drops a quick-create placeholder whose real row the response has (review I1)', () => {
            const temp = { id: 'temp-1', title: 'New', _isOptimistic: true };
            const merged = keepLocalChanges([temp, row('a')], [row('real', { title: 'New' }), row('a')], new Set(['a']));
            expect(merged.map(i => i.id)).toEqual(['real', 'a']);
        });

        it('keeps an added row only if it belongs in the list (review M1)', () => {
            const belongs = (i) => i.status === 'todo';
            const local = [row('n1', { status: 'backlog' }), row('n2'), row('a')];
            const merged = keepLocalChanges(local, [row('a')], new Set(['a']), belongs);
            expect(merged.map(i => i.id)).toEqual(['n2', 'a']);
        });

        it('compares updated_at as times, not strings (review M2)', () => {
            const local = [row('a', { updated_at: '2026-01-01T00:00:00Z', status: 'mine' })];
            const server = [row('a', { updated_at: '2026-01-01T00:00:00.500000Z' })];
            expect(keepLocalChanges(local, server, new Set(['a']))[0]).toBe(server[0]);
        });

        it('applies field edits still in flight', () => {
            withEditsInFlight.mockImplementation((i) => (i.id === 'a' ? { ...i, priority: 'urgent' } : i));
            try {
                const merged = keepLocalChanges([row('a')], [row('a')], new Set(['a']));
                expect(merged[0].priority).toBe('urgent');
            } finally {
                withEditsInFlight.mockImplementation((i) => i);
            }
        });
    });
});
