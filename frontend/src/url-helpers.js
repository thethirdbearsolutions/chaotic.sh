/**
 * URL state management helpers
 *
 * Provides functions to read/write URL parameters for persistent state
 * (e.g., project selection that survives page reloads)
 */

import { getSavedProjectId, projectIdFromUrlParam, projectUrlParam } from './projects.js';

// Re-exported so modules that only build addresses (the router) needn't
// import projects.js (CHT-2204).
export { projectIdFromUrlParam, projectUrlParam };

/**
 * Get project ID from URL query param, falling back to localStorage.
 * The address names the project by key or, in older links, by id; this
 * returns the id either way (CHT-2204).
 * @returns {string|null} Project ID or null if not found
 */
export function getProjectFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const urlProject = params.get('project');
    if (urlProject) return projectIdFromUrlParam(urlProject);
    return getSavedProjectId();
}

/**
 * The history state key an entry's project is kept under (CHT-2161):
 * the project id, or null for "All projects".
 */
export const ENTRY_PROJECT_KEY = 'project';

/**
 * `state` for a replaceState that rebuilds the current entry's state from
 * scratch, keeping the project the entry recorded (CHT-2161), which Back
 * restores. Nothing else of the old state is kept: its keys route the
 * entry (issueId, personId...), and the replacement names another page.
 * @param {object} state
 */
export function keepEntryProject(state) {
    const current = history.state;
    if (current === null || typeof current !== 'object' || !(ENTRY_PROJECT_KEY in current)) return state;
    return { ...state, [ENTRY_PROJECT_KEY]: current[ENTRY_PROJECT_KEY] };
}

/**
 * Rewrite an address's `?project=<id>` to `?project=<KEY>` in place
 * (replaceState, no new history entry) when the id is a loaded project
 * (CHT-2204). Anything else in the address is left alone.
 */
export function canonicalizeProjectParam() {
    const params = new URLSearchParams(window.location.search);
    const value = params.get('project');
    if (!value) return;
    const key = projectUrlParam(projectIdFromUrlParam(value));
    if (!key || key === value) return;
    params.set('project', key);
    history.replaceState(history.state, '', `${window.location.pathname}?${params.toString()}${window.location.hash}`);
}

/**
 * Update URL with project param, preserving other query params
 * Uses replaceState to avoid polluting browser history
 * @param {string|null} projectId - Project ID to set, or null/empty to remove
 */
export function updateUrlWithProject(projectId) {
    const params = new URLSearchParams(window.location.search);
    if (projectId) {
        params.set('project', projectUrlParam(projectId));
    } else {
        params.delete('project');
    }
    const queryString = params.toString();
    const newUrl = queryString ? `${window.location.pathname}?${queryString}` : window.location.pathname;
    history.replaceState(history.state, '', newUrl);
}
