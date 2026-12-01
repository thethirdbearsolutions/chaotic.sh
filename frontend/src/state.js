/**
 * Centralized state management module (CHT-279)
 * Simple reactive store with getState/setState/subscribe pattern
 */

// Initial state
const initialState = {
    // User & auth
    currentUser: null,

    // Navigation
    currentView: 'my-issues',

    // Issues (project view)
    issues: [],

    // Issue detail prev/next context: the last list of issues a detail view
    // was actually opened from (Issues/Board/Dashboard/Sprint). Distinct from
    // `issues` above, which is Issues-view-only state used for optimistic
    // patching — this is nav-only and never used to render a list (CHT-1211).
    detailNavContext: [],

    // Team members / assignees
    assignees: [],

    // Labels
    labels: [],

    // UI state
    activeFilterCategory: 'status',
    selectedIssueIndex: -1,
    selectedDocIndex: -1,
    selectedBoardIndex: -1,
    selectedInboxIndex: -1,
    selectedSprintIndex: -1,
    selectedEpicIndex: -1,

    // Pending gates for ritual completion

    // Inbox (CHT-1250): entries for the current view + unread badge count
    // (the count is independent of the loaded page -- it's a team-wide
    // tally, kept fresh via ws 'created'/'read'/'read-all' events).
    inboxEntries: [],
    inboxUnreadCount: 0,

    // Timers (not reactive)
    searchDebounceTimer: null,

    // WebSocket connection (not reactive)
    websocket: null,

    // Team
    currentTeam: null,

    // Global project selection (synced across all views)
    currentProject: null,

    // Issue detail view
    currentDetailIssue: null,
    currentDetailSprints: null,
};

// Current state (mutable)
let state = { ...initialState };

// Subscribers for reactive updates
const subscribers = new Set();

/**
 * Get a state value by key, or entire state if no key provided
 * @param {string} [key] - State key to retrieve
 * @returns {*} State value or entire state object (shallow copy)
 */
export function getState(key) {
    if (key === undefined) {
        return { ...state };
    }
    return state[key];
}

/**
 * Set state values
 * @param {string|Object} keyOrUpdates - State key or object with updates
 * @param {*} [value] - Value to set (if keyOrUpdates is a string)
 */
export function setState(keyOrUpdates, value) {
    if (typeof keyOrUpdates === 'string') {
        const oldValue = state[keyOrUpdates];
        state[keyOrUpdates] = value;
        notifySubscribers(keyOrUpdates, value, oldValue);
    } else if (typeof keyOrUpdates === 'object') {
        const changes = [];
        for (const [key, val] of Object.entries(keyOrUpdates)) {
            const oldValue = state[key];
            state[key] = val;
            changes.push({ key, value: val, oldValue });
        }
        changes.forEach(({ key, value, oldValue }) => {
            notifySubscribers(key, value, oldValue);
        });
    }
}

/**
 * Subscribe to state changes
 * @param {Function} listener - Callback function(key, newValue, oldValue)
 * @returns {Function} Unsubscribe function
 */
export function subscribe(listener) {
    subscribers.add(listener);
    return () => subscribers.delete(listener);
}

/**
 * Notify all subscribers of a state change
 * @param {string} key - State key that changed
 * @param {*} newValue - New value
 * @param {*} oldValue - Previous value
 */
function notifySubscribers(key, newValue, oldValue) {
    if (newValue !== oldValue) {
        subscribers.forEach(listener => {
            try {
                listener(key, newValue, oldValue);
            } catch (e) {
                console.error('State subscriber error:', e);
            }
        });
    }
}

/**
 * Reset state to initial values (useful for testing)
 */
export function resetState() {
    state = { ...initialState };
}

// Convenience getters for common state
export const getCurrentUser = () => state.currentUser;
export const setCurrentUser = (user) => setState('currentUser', user);

export const getCurrentView = () => state.currentView;
export const setCurrentView = (view) => setState('currentView', view);

export const getIssues = () => state.issues;
export const setIssues = (issues) => setState('issues', issues);

export const getDetailNavContext = () => state.detailNavContext;
export const setDetailNavContext = (issues) => setState('detailNavContext', issues);

export const getAssignees = () => state.assignees;
export const setAssignees = (assignees) => setState('assignees', assignees);

export const getLabels = () => state.labels;
export const setLabels = (labels) => setState('labels', labels);

export const getActiveFilterCategory = () => state.activeFilterCategory;
export const setActiveFilterCategory = (category) => setState('activeFilterCategory', category);

export const getSelectedIssueIndex = () => state.selectedIssueIndex;
export const setSelectedIssueIndex = (index) => setState('selectedIssueIndex', index);

export const getSelectedDocIndex = () => state.selectedDocIndex;
export const setSelectedDocIndex = (index) => setState('selectedDocIndex', index);

export const getSelectedBoardIndex = () => state.selectedBoardIndex;
export const setSelectedBoardIndex = (index) => setState('selectedBoardIndex', index);

export const getSelectedInboxIndex = () => state.selectedInboxIndex;
export const setSelectedInboxIndex = (index) => setState('selectedInboxIndex', index);

export const getSelectedSprintIndex = () => state.selectedSprintIndex;
export const setSelectedSprintIndex = (index) => setState('selectedSprintIndex', index);

export const getSelectedEpicIndex = () => state.selectedEpicIndex;
export const setSelectedEpicIndex = (index) => setState('selectedEpicIndex', index);


export const getInboxEntries = () => state.inboxEntries;
export const setInboxEntries = (entries) => setState('inboxEntries', entries);

export const getInboxUnreadCount = () => state.inboxUnreadCount;
export const setInboxUnreadCount = (count) => setState('inboxUnreadCount', count);

export const getSearchDebounceTimer = () => state.searchDebounceTimer;
export const setSearchDebounceTimer = (timer) => setState('searchDebounceTimer', timer);

export const getWebsocket = () => state.websocket;
export const setWebsocket = (ws) => setState('websocket', ws);

export const getCurrentTeam = () => state.currentTeam;
export const setCurrentTeam = (team) => setState('currentTeam', team);

export const getCurrentProject = () => state.currentProject;
export const setCurrentProject = (projectId) => setState('currentProject', projectId || null);
/**
 * Set the current project without notifying subscribers (CHT-1233). Only
 * for projects.js adoptProjectFromHistory(), on Back/Forward, where the page about to be routed loads itself for
 * this project: a subscriber run now would act for the page being left
 * (the issues view's rewrites the address of the entry being entered).
 */
export const setCurrentProjectQuietly = (projectId) => { state.currentProject = projectId || null; };

export const getCurrentDetailIssue = () => state.currentDetailIssue;
export const setCurrentDetailIssue = (issue) => setState('currentDetailIssue', issue);

export const getCurrentDetailSprints = () => state.currentDetailSprints;
export const setCurrentDetailSprints = (sprints) => setState('currentDetailSprints', sprints);
