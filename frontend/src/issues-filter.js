/**
 * Issues Filter State module (CHT-1137)
 *
 * Pure filter state management: getters, URL sync, label population.
 * No side-effects (doesn't call filterIssues/renderIssues/updateChips).
 */

import { api } from './api.js';
import { formatStatus, formatPriority, escapeHtml, sanitizeColor } from './utils.js';
import { getCurrentTeam, getCurrentProject, setCurrentProject, getLabels } from './state.js';
import { getIssueFilters, setIssueFilters } from './storage.js';
import { selectAssigneeFilter } from './assignees.js';
import { OPEN_STATUSES } from './constants.js';
import { getProjects, projectIdFromUrlParam, projectUrlParam, looksLikeProjectId } from './projects.js';
import { ISSUES_FILTER_PARAMS } from './issue-filter-keys.js';
import { fieldShown } from './hidden-fields.js';

// ========================================
// Filter Getter Functions
// ========================================

export function getSelectedStatuses() {
    const dropdown = document.getElementById('status-filter-dropdown');
    if (!dropdown) return [];
    const checkboxes = dropdown.querySelectorAll('input[type="checkbox"]:checked');
    return Array.from(checkboxes).map(cb => cb.value);
}

export function getSelectedPriorities() {
    const dropdown = document.getElementById('priority-filter-dropdown');
    if (!dropdown) return [];
    const checkboxes = dropdown.querySelectorAll('input[type="checkbox"]:checked');
    return Array.from(checkboxes).map(cb => cb.value);
}

export function getSelectedLabels() {
    const dropdown = document.getElementById('label-filter-dropdown');
    if (!dropdown) return [];
    const checkboxes = dropdown.querySelectorAll('input[type="checkbox"]:checked');
    return Array.from(checkboxes).map(cb => cb.value);
}

export function getExcludedLabels() {
    const dropdown = document.getElementById('exclude-label-filter-dropdown');
    if (!dropdown) return [];
    const checkboxes = dropdown.querySelectorAll('input[type="checkbox"]:checked');
    return Array.from(checkboxes).map(cb => cb.value);
}

export function getGroupByValue() {
    const select = document.getElementById('group-by-select');
    return select ? select.value : '';
}

// ========================================
// Constants
// ========================================

export const FILTER_CATEGORIES = [
    { key: 'status', label: 'Status' },
    { key: 'priority', label: 'Priority' },
    { key: 'type', label: 'Type' },
    { key: 'assignee', label: 'Assignee' },
    { key: 'sprint', label: 'Sprint' },
    { key: 'labels', label: 'Labels' },
    { key: 'exclude_labels', label: 'Exclude Labels' },
];

export const CLOSED_STATUSES = ['done', 'canceled'];

// How many labels the team had at the last load of the label filter, or
// null before one answered. Labels with none to pick are left out of the
// Filter menu, but only once a load says so: hiding them before it would
// flicker them in on every entry (CHT-2791).
let labelCount = null;

/** Tests only: forget what the label loads found. */
export function _resetLabelCountForTest() {
    labelCount = null;
}

/** Whether the label filter last loaded found the current team with no labels. */
export function teamHasNoLabels(team = getCurrentTeam()) {
    if (!team || labelCount?.teamId !== team.id || labelCount.count !== 0) return false;
    // A label made since, from any picker, is in the team's labels the
    // store keeps: the Labels filters come back at once (#982 review).
    const known = getLabels();
    return !(Array.isArray(known) && known.length > 0);
}

/**
 * Whether the Filter menu offers a category. A team that hides a field
 * gets no control to add a filter on it (CHT-2791); one already in the
 * address still applies, and keeps its chip and its clear button.
 */
export function filterCategoryOffered(key) {
    if (key === 'type') return fieldShown('issue_type');
    if (key === 'labels' || key === 'exclude_labels') return fieldShown('labels') && !teamHasNoLabels();
    return true;
}

/** The Filter menu's categories, less those filterCategoryOffered() leaves out. */
export function offeredFilterCategories() {
    return FILTER_CATEGORIES.filter(cat => filterCategoryOffered(cat.key));
}

// The issue list opens on the Open preset (CHT-1755): with no `status` in
// the URL it shows open work only. Choosing every status is a choice too,
// so it is written as `status=all` and survives a reload or a shared link.
// `all` matches no checkbox, so restoring it leaves every box unchecked,
// which is what "no status filter" has always meant here.
export const DEFAULT_STATUSES = OPEN_STATUSES;
export const ALL_STATUSES_PARAM = 'all';

function sameStatusSet(selected, preset) {
    return selected.length === preset.length && preset.every(s => selected.includes(s));
}

/**
 * Name the preset a status selection matches: 'open', 'closed', 'all'
 * (nothing selected), or null for a hand-picked set.
 */
export function getStatusPreset(selected = getSelectedStatuses()) {
    if (selected.length === 0) return 'all';
    if (sameStatusSet(selected, OPEN_STATUSES)) return 'open';
    if (sameStatusSet(selected, CLOSED_STATUSES)) return 'closed';
    return null;
}

// ========================================
// Filter Count Functions
// ========================================

export function getFilterCategoryCount(category) {
    switch (category) {
        case 'status': {
            // A preset is one filter, not four (CHT-1755)
            const preset = getStatusPreset();
            if (preset === 'all') return 0;
            return preset ? 1 : getSelectedStatuses().length;
        }
        case 'priority':
            return getSelectedPriorities().length;
        case 'type':
            return document.getElementById('issue-type-filter')?.value ? 1 : 0;
        case 'assignee':
            return document.getElementById('assignee-filter')?.value ? 1 : 0;
        case 'sprint':
            return document.getElementById('sprint-filter')?.value ? 1 : 0;
        case 'labels':
            return getSelectedLabels().length;
        case 'exclude_labels':
            return getExcludedLabels().length;
        default:
            return 0;
    }
}

export function getTotalFilterCount() {
    let total = 0;
    FILTER_CATEGORIES.forEach(cat => {
        total += getFilterCategoryCount(cat.key);
    });
    return total;
}

// ========================================
// URL Filter State Management
// ========================================

export function syncFiltersToUrl() {
    const params = new URLSearchParams();

    const statuses = getSelectedStatuses();
    const priorities = getSelectedPriorities();
    const labels = getSelectedLabels();
    const excludedLabels = getExcludedLabels();
    const assignee = document.getElementById('assignee-filter')?.value;
    const project = getCurrentProject() || '';
    const sprint = document.getElementById('sprint-filter')?.value;
    const issueType = document.getElementById('issue-type-filter')?.value;
    const groupBy = document.getElementById('group-by-select')?.value;
    const sort = document.getElementById('sort-by-select')?.value;

    // The default (Open) is left out to keep the common URL clean, like the
    // default sort below; "every status" is spelled out (CHT-1755).
    const statusPreset = getStatusPreset(statuses);
    if (statusPreset === 'all') {
        params.append('status', ALL_STATUSES_PARAM);
    } else if (statusPreset !== 'open') {
        statuses.forEach(s => params.append('status', s));
    }
    priorities.forEach(p => params.append('priority', p));
    labels.forEach(l => params.append('label', l));
    excludedLabels.forEach(l => params.append('exclude_label', l));
    if (assignee) params.set('assignee', assignee);
    // By key, which a person can read and type (CHT-2204).
    if (project) params.set('project', projectUrlParam(project));
    if (sprint) params.set('sprint', sprint);
    if (issueType) params.set('issue_type', issueType);
    if (groupBy) params.set('groupBy', groupBy);
    // Only persist non-default sort — 'created-desc' is the select's default,
    // so omitting it keeps the URL/localStorage clean for the common case (CHT-1212)
    if (sort && sort !== 'created-desc') params.set('sort', sort);

    const queryString = params.toString();
    const newUrl = queryString ? `/issues?${queryString}` : '/issues';
    // Keep the rest of the entry's state: the router's scroll key lives
    // there (PR #612), and this runs on every entry to the view (CHT-1784).
    history.replaceState({ ...(history.state || {}), view: 'issues' }, '', newUrl);

    // Also persist for cross-session recall (CHT-1042)
    setIssueFilters(getCurrentTeam()?.id, queryString);
}

/**
 * Restore filter state from URL or localStorage.
 * @param {Function} setSuppressProjectSubscriber - callback to set the suppress flag
 */
export function loadFiltersFromUrl(setSuppressProjectSubscriber) {
    let params = new URLSearchParams(window.location.search);

    // Fall back to saved filters if URL has no issue-specific filter params (CHT-1042, CHT-1085)
    const FILTER_KEYS = [...ISSUES_FILTER_PARAMS, 'project'];
    const hasFilterParams = FILTER_KEYS.some(k => params.has(k));
    if (!hasFilterParams) {
        const saved = getIssueFilters(getCurrentTeam()?.id);
        // The saved filters are shared by every tab of the team; the project
        // is this tab's own (null for "All projects"), so a saved one never
        // moves it (CHT-2160).
        const restored = new URLSearchParams(saved || '');
        const current = getCurrentProject();
        // A sprint belongs to the project it was saved with (PR #705 M2).
        if ((projectIdFromUrlParam(restored.get('project')) || null) !== (current || null)) restored.delete('sprint');
        restored.delete('project');
        if (current) restored.set('project', projectUrlParam(current));
        if (saved && restored.toString()) {
            params = restored;
            const newUrl = `/issues?${params.toString()}`;
            history.replaceState({ ...(history.state || {}), view: 'issues' }, '', newUrl);
        }
    }

    // Apply status filters (CHT-1755). `status=all` checks nothing, i.e.
    // every status. No status in the URL means the Open default, but only
    // the first time the dropdown is filled on this page load: in-app
    // navigation reaches /issues as `?project=...` alone (the router keeps
    // just that param), and there the boxes already hold the user's last
    // choice, as every other filter's controls do.
    const urlStatuses = params.getAll('status');
    const statusDropdown = document.getElementById('status-filter-dropdown');
    if (statusDropdown && (urlStatuses.length > 0 || !statusDropdown.dataset.statusApplied)) {
        const statuses = urlStatuses.length > 0 ? urlStatuses : DEFAULT_STATUSES;
        const checkboxes = statusDropdown.querySelectorAll('input[type="checkbox"]');
        checkboxes.forEach(cb => {
            cb.checked = statuses.includes(cb.value);
        });
        statusDropdown.dataset.statusApplied = 'true';
        updateStatusFilterLabel();
    }

    // Apply priority filters
    const priorities = params.getAll('priority');
    if (priorities.length > 0) {
        const dropdown = document.getElementById('priority-filter-dropdown');
        if (dropdown) {
            const checkboxes = dropdown.querySelectorAll('input[type="checkbox"]');
            checkboxes.forEach(cb => {
                cb.checked = priorities.includes(cb.value);
            });
            updatePriorityFilterLabel();
        }
    }

    // Apply assignee filter
    const assignee = params.get('assignee');
    if (assignee) {
        selectAssigneeFilter(assignee);
    }

    // Apply project filter — suppress subscriber to prevent sprint clearing
    // Only a project this team has: a stale or hand-edited ?project= must
    // not become the scope of every view (PR #543 review C1). Before the
    // list has loaded there is nothing to check against yet.
    // The address names it by key, or by id in older links and saved
    // filters (CHT-2204). An unresolved key can't be set before the list
    // has loaded: it is not an id.
    const project = projectIdFromUrlParam(params.get('project'));
    const known = getProjects();
    if (project && (known.length ? known.some(p => p.id === project) : looksLikeProjectId(project))) {
        setSuppressProjectSubscriber(true);
        setCurrentProject(project);
        setSuppressProjectSubscriber(false);
    }

    // Apply sprint filter
    const sprint = params.get('sprint');
    if (sprint) {
        const sprintFilter = document.getElementById('sprint-filter');
        if (sprintFilter) sprintFilter.value = sprint;
    }

    // Apply issue type filter
    const issueType = params.get('issue_type');
    if (issueType) {
        const issueTypeFilter = document.getElementById('issue-type-filter');
        if (issueTypeFilter) issueTypeFilter.value = issueType;
    }

    // Apply label filters
    const labels = params.getAll('label');
    if (labels.length > 0) {
        const dropdown = document.getElementById('label-filter-dropdown');
        if (dropdown) {
            const checkboxes = dropdown.querySelectorAll('input[type="checkbox"]');
            checkboxes.forEach(cb => {
                cb.checked = labels.includes(cb.value);
            });
            updateLabelFilterLabel();
        }
    }

    // Apply exclude-label filters
    const excludedLabels = params.getAll('exclude_label');
    if (excludedLabels.length > 0) {
        const dropdown = document.getElementById('exclude-label-filter-dropdown');
        if (dropdown) {
            const checkboxes = dropdown.querySelectorAll('input[type="checkbox"]');
            checkboxes.forEach(cb => {
                cb.checked = excludedLabels.includes(cb.value);
            });
            updateExcludeLabelFilterLabel();
        }
    }

    // Apply group-by
    const groupBy = params.get('groupBy');
    if (groupBy) {
        const groupBySelect = document.getElementById('group-by-select');
        if (groupBySelect) groupBySelect.value = groupBy;
    }

    // Apply sort (CHT-1212)
    const sort = params.get('sort');
    if (sort) {
        const sortSelect = document.getElementById('sort-by-select');
        if (sortSelect) sortSelect.value = sort;
    }
}

// ========================================
// Filter Label Updaters (label text only, no side effects)
// ========================================

export function updateStatusFilterLabel() {
    const selectedStatuses = getSelectedStatuses();
    const dropdown = document.getElementById('status-filter-dropdown');
    const label = dropdown?.querySelector('.multi-select-label');
    if (!label) return;

    const preset = getStatusPreset(selectedStatuses);
    if (preset === 'all') {
        label.textContent = 'All Statuses';
    } else if (preset === 'open' || preset === 'closed') {
        label.textContent = preset === 'open' ? 'Open' : 'Closed';
    } else if (selectedStatuses.length === 1) {
        label.textContent = formatStatus(selectedStatuses[0]);
    } else {
        label.innerHTML = `${selectedStatuses.length} statuses<span class="multi-select-badge">${selectedStatuses.length}</span>`;
    }
}

export function updatePriorityFilterLabel() {
    const selectedPriorities = getSelectedPriorities();
    const dropdown = document.getElementById('priority-filter-dropdown');
    const label = dropdown?.querySelector('.multi-select-label');
    if (!label) return;

    if (selectedPriorities.length === 0) {
        label.textContent = 'All Priorities';
    } else if (selectedPriorities.length === 1) {
        label.textContent = formatPriority(selectedPriorities[0]);
    } else {
        label.innerHTML = `${selectedPriorities.length} priorities<span class="multi-select-badge">${selectedPriorities.length}</span>`;
    }
}

export function updateLabelFilterLabel() {
    const selectedLabels = getSelectedLabels();
    const dropdown = document.getElementById('label-filter-dropdown');
    const label = dropdown?.querySelector('.multi-select-label');
    if (!label) return;

    if (selectedLabels.length === 0) {
        label.textContent = 'All Labels';
    } else if (selectedLabels.length === 1) {
        const checkbox = dropdown.querySelector(`input[value="${selectedLabels[0]}"]`);
        const labelName = checkbox?.closest('label')?.querySelector('.label-name')?.textContent || '1 Label';
        label.textContent = labelName;
    } else {
        label.textContent = `${selectedLabels.length} Labels`;
    }
}

export function updateExcludeLabelFilterLabel() {
    const excluded = getExcludedLabels();
    const dropdown = document.getElementById('exclude-label-filter-dropdown');
    const label = dropdown?.querySelector('.multi-select-label');
    if (!label) return;

    if (excluded.length === 0) {
        label.textContent = 'Exclude Labels';
    } else if (excluded.length === 1) {
        const checkbox = dropdown.querySelector(`input[value="${excluded[0]}"]`);
        const labelName = checkbox?.closest('label')?.querySelector('.label-name')?.textContent || '1 Label';
        label.textContent = `Excl: ${labelName}`;
    } else {
        label.textContent = `Excl: ${excluded.length} Labels`;
    }
}

// ========================================
// Label Filter Population
// ========================================

/**
 * Fill the label and exclude-label dropdowns with the team's labels.
 * Labels that were checked stay checked if the team still has them: in-app
 * navigation reaches /issues without `label=` in the address, and the
 * dropdowns are what still hold the user's choice (CHT-1784).
 * @returns {Promise<boolean>} whether the options were loaded; on false the
 *   dropdowns are left as they were.
 */
export async function populateLabelFilter() {
    if (!getCurrentTeam()) return false;

    const teamId = getCurrentTeam().id;
    let labels;
    try {
        labels = await api.getLabels(teamId);
    } catch (e) {
        console.error('Failed to load labels for filter:', e);
        // Not knowing is not "none": the Labels filters show (#982 review).
        if (labelCount?.teamId === teamId) labelCount = null;
        return false;
    }
    // An answer for a team no longer current is no answer for this one.
    if (getCurrentTeam()?.id !== teamId) return false;
    labelCount = { teamId, count: labels.length };

    _renderLabelFilterDropdown(
        'label-filter-dropdown',
        labels,
        'update-label-filter',
        'clear-label-filter',
        getSelectedLabels(),
    );
    _renderLabelFilterDropdown(
        'exclude-label-filter-dropdown',
        labels,
        'update-exclude-label-filter',
        'clear-exclude-label-filter',
        getExcludedLabels(),
    );
    updateLabelFilterLabel();
    updateExcludeLabelFilterLabel();
    return true;
}

function _renderLabelFilterDropdown(dropdownId, labels, updateAction, clearAction, checkedIds = []) {
    const dropdown = document.getElementById(dropdownId);
    if (!dropdown) return;

    const optionsContainer = dropdown.querySelector('.multi-select-options');
    optionsContainer.innerHTML = '';

    if (labels.length === 0) {
        optionsContainer.innerHTML = '<div class="multi-select-empty">No labels available</div>';
    } else {
        labels.forEach(lbl => {
            const option = document.createElement('label');
            option.className = 'multi-select-option';
            option.innerHTML = `
                <input type="checkbox" value="${lbl.id}" data-action="${updateAction}">
                <span class="label-badge" style="background: ${sanitizeColor(lbl.color)}; color: white; padding: 2px 6px; border-radius: 4px; font-size: 12px;">
                    <span class="label-name">${escapeHtml(lbl.name)}</span>
                </span>
            `;
            option.querySelector('input').checked = checkedIds.includes(String(lbl.id));
            optionsContainer.appendChild(option);
        });
    }

    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'multi-select-actions';
    actionsDiv.innerHTML = `<button type="button" class="btn btn-small" data-action="${clearAction}">Clear</button>`;
    optionsContainer.appendChild(actionsDiv);
}
