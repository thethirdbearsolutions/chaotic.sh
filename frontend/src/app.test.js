/**
 * Tests for app.js — the main application orchestrator (CHT-1138).
 *
 * app.js runs side effects on import: configureRouter, registerViews,
 * registerActions, setCommandPaletteCommands, and wires up keyboard handlers.
 * We test those registrations by capturing what was passed to the mock functions.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Track what was registered via captured mock call args
let registeredViews = {};
let registeredActions = {};
let routerConfig = {};
let commandPaletteCommands = [];
let paletteIssueOpener = null;
let domReadyCallback = null;

// Capture DOMContentLoaded handler
const originalAddEventListener = document.addEventListener.bind(document);
vi.spyOn(document, 'addEventListener').mockImplementation((event, handler, options) => {
    if (event === 'DOMContentLoaded') {
        domReadyCallback = handler;
    }
    if (event === 'keydown' || event === 'click') {
        originalAddEventListener(event, handler, options);
    }
});

// ─── Mock all imports ──────────────────────────────────────
vi.mock('./api.js', () => ({
    api: {
        getToken: vi.fn().mockReturnValue(null),
        getMe: vi.fn(),
        getMyTeams: vi.fn(() => Promise.resolve([])),
        logout: vi.fn(),
    },
}));
vi.mock('./event-delegation.js', () => ({
    initEventDelegation: vi.fn(),
    registerActions: vi.fn((actions) => { Object.assign(registeredActions, actions); }),
}));
vi.mock('./ui.js', () => ({
    setModalDraftKeeps: vi.fn(),
    modalCloseQuestion: vi.fn(() => 'Close this dialog?'),
    showApiError: vi.fn(),
    showModal: vi.fn(),
    closeModal: vi.fn(),
    isModalOpen: vi.fn().mockReturnValue(false),
    showToast: vi.fn(),
    closeInlineDropdownsFromEscape: vi.fn(),
    isModalDirty: vi.fn().mockReturnValue(false),
    focusModalFirstField: vi.fn(),
}));
vi.mock('./auth.js', () => ({
    showAuthScreen: vi.fn(),
    logout: vi.fn(),
    initAuth: vi.fn(),
    updateUserInfo: vi.fn(),
}));
vi.mock('./boot-cache.js', () => ({
    readSnapshot: vi.fn(() => Promise.resolve(null)),
    userIdFromToken: vi.fn(() => 'user-1'),
    clearSnapshot: vi.fn(() => Promise.resolve()),
}));
vi.mock('./init.js', () => ({ initApp: vi.fn(), showSignedOut: vi.fn() }));
vi.mock('./documents.js', () => ({
    loadDocuments: vi.fn(),
    viewDocument: vi.fn(),
    showCreateDocumentModal: vi.fn(),
    showEditDocumentModal: vi.fn(),
    setDocViewMode: vi.fn(),
    enterSelectionMode: vi.fn(),
    filterDocuments: vi.fn(),
    debounceDocSearch: vi.fn(),
}));
vi.mock('./agents.js', () => ({
    loadAgents: vi.fn(),
    showCreateAgentModal: vi.fn(),
}));
vi.mock('./issue-creation.js', () => ({ showCreateIssueModal: vi.fn() }));
vi.mock('./issue-edit.js', () => ({ showEditIssueModal: vi.fn() }));
vi.mock('./issues-view.js', () => ({
    toggleMultiSelect: vi.fn(),
    updateStatusFilter: vi.fn(),
    clearStatusFilter: vi.fn(),
    updatePriorityFilter: vi.fn(),
    clearPriorityFilter: vi.fn(),
    clearLabelFilter: vi.fn(),
    updateLabelFilterLabel: vi.fn(),
    populateLabelFilter: vi.fn().mockResolvedValue(true),
    syncFiltersToUrlOnEntry: vi.fn(),
    updateFilterChips: vi.fn(),
    updateFilterCountBadge: vi.fn(),
    loadFiltersFromUrl: vi.fn(),
    toggleFilterMenu: vi.fn(),
    toggleDisplayMenu: vi.fn(),
    closeAllFilterMenus: vi.fn(),
    initFilterBar: vi.fn(),
    updateSprintFilter: vi.fn().mockResolvedValue(),
    loadIssues: vi.fn(),
    debounceSearch: vi.fn(),
    filterIssues: vi.fn(),
    updateGroupBy: vi.fn(),
    showCachedIssuesOrSkeleton: vi.fn(),
    getSelectedLabels: vi.fn(() => []),
    getExcludedLabels: vi.fn(() => []),
}));
vi.mock('./inbox.js', () => ({
    loadInbox: vi.fn(),
    applyInboxKindFromUrl: vi.fn(),
    toggleInboxEntryElementExpand: vi.fn(),
    collapseInboxExpand: vi.fn(),
    archiveInboxEntryElement: vi.fn(),
}));
vi.mock('./epics.js', () => ({ showCreateEpicModal: vi.fn(), loadEpics: vi.fn() }));
vi.mock('./epic-detail-view.js', () => ({ viewEpicByPath: vi.fn(), viewEpic: vi.fn() }));
vi.mock('./keyboard.js', () => ({
    createKeyboardHandler: vi.fn().mockReturnValue(vi.fn()),
    createModifierKeyHandler: vi.fn().mockReturnValue(vi.fn()),
    createListNavigationHandler: vi.fn().mockReturnValue(vi.fn()),
    createDocListNavigationHandler: vi.fn().mockReturnValue(vi.fn()),
    createBoardNavigationHandler: vi.fn().mockReturnValue(vi.fn()),
    createInboxNavigationHandler: vi.fn().mockReturnValue(vi.fn()),
    createSidebarNavigationHandler: vi.fn().mockReturnValue(vi.fn()),
    createSimpleListNavigationHandler: vi.fn().mockReturnValue(vi.fn()),
    updateKeyboardSelection: vi.fn(),
    isAnyDetailViewActive: vi.fn(() => false),
    focusMainContent: vi.fn(),
}));
vi.mock('./teams.js', () => ({
    toggleTeamDropdown: vi.fn(),
    toggleUserDropdown: vi.fn(),
    loadTeamMembers: vi.fn(),
    loadTeamInvitations: vi.fn(),
    showInviteModal: vi.fn(),
    showCreateTeamModal: vi.fn(),
    showEditTeamModal: vi.fn(),
    loadTeamAgents: vi.fn(),
}));
vi.mock('./projects.js', () => ({
    adoptProjectFromHistory: vi.fn(),
    getProjects: vi.fn().mockReturnValue([]),
    loadProjects: vi.fn().mockResolvedValue(),
    renderProjects: vi.fn(),
    viewProjectSettings: vi.fn(),
    clearProjectSettingsState: vi.fn(),
    showCreateProjectModal: vi.fn(),
    switchProjectSettingsTab: vi.fn(),
    saveProjectSettingsGeneral: vi.fn(),
    saveProjectSettingsRules: vi.fn(),
    showCreateProjectRitualModal: vi.fn(),
    chooseAllProjects: vi.fn(),
    syncProjectSwitcher: vi.fn(),
    PROJECT_SWITCHER_ID: 'project-switcher',
}));
vi.mock('./query-view.js', () => ({ loadQueryView: vi.fn(), setQueryScope: vi.fn() }));
vi.mock('./select-picker.js', () => ({
    initSelectPickers: vi.fn(),
    openSelectPicker: vi.fn(() => true),
    isSelectPickerOpen: vi.fn(() => false),
    closeSelectPicker: vi.fn(() => false),
}));
vi.mock('./url-helpers.js', () => ({ getProjectFromUrl: vi.fn() }));
vi.mock('./onboarding.js', () => ({ resetOnboarding: vi.fn() }));
vi.mock('./sprints.js', () => ({
    loadSprints: vi.fn(),
    viewSprint: vi.fn(),
    viewSprintByPath: vi.fn(),
}));
vi.mock('./rituals-view.js', () => ({
    loadRitualsView: vi.fn(),
}));
vi.mock('./api-keys.js', () => ({
    loadApiKeys: vi.fn(),
    showCreateApiKeyModal: vi.fn(),
}));
vi.mock('./connected-apps.js', () => ({
    loadConnections: vi.fn(),
}));
vi.mock('./push-devices.js', () => ({
    loadPushDevices: vi.fn(),
}));
vi.mock('./command-palette.js', () => ({
    setCommands: vi.fn((cmds) => { commandPaletteCommands = cmds; }),
    setIssueOpener: vi.fn((fn) => { paletteIssueOpener = fn; }),
    open: vi.fn(),
    close: vi.fn(),
    isOpen: vi.fn().mockReturnValue(false),
}));
vi.mock('./dashboard.js', () => ({
    loadMyIssues: vi.fn(),
    loadDashboardActivity: vi.fn(),
    loadSprintStatus: vi.fn(),
    filterMyIssues: vi.fn(),
    getSelectedMyIssueIndex: vi.fn(() => -1),
    setSelectedMyIssueIndex: vi.fn(),
}));
vi.mock('./board.js', () => ({ loadBoard: vi.fn() }));
vi.mock('./issue-detail-view.js', () => ({
    viewIssueByPath: vi.fn(),
    viewIssue: vi.fn(),
    abandonIssueLoad: vi.fn(),
}));
vi.mock('./issue-store.js', () => ({
    upsertIssue: vi.fn(),
    getStoredIssue: vi.fn(),
}));
vi.mock('./state.js', () => ({
    subscribe: vi.fn(),
    getCurrentView: vi.fn(),
    getCurrentProject: vi.fn(),
    getSelectedIssueIndex: vi.fn(),
    setSelectedIssueIndex: vi.fn(),
    getSelectedDocIndex: vi.fn(),
    setSelectedDocIndex: vi.fn(),
    getSelectedBoardIndex: vi.fn(),
    setSelectedBoardIndex: vi.fn(),
    getSelectedInboxIndex: vi.fn(),
    setSelectedInboxIndex: vi.fn(),
    getSelectedSprintIndex: vi.fn(),
    setSelectedSprintIndex: vi.fn(),
    getSelectedEpicIndex: vi.fn(),
    setSelectedEpicIndex: vi.fn(),
    setCurrentUser: vi.fn(),
    setCurrentProject: vi.fn(),
    setCurrentDetailIssue: vi.fn(),
    setCurrentDetailSprints: vi.fn(),
}));
vi.mock('./issue-tooltip.js', () => ({
    initIssueTooltip: vi.fn(),
    hideTooltip: vi.fn(),
}));
vi.mock('./quote-comment.js', () => ({ isQuoteTooltipVisible: vi.fn().mockReturnValue(false) }));
vi.mock('./router.js', () => ({
    navigateTo: vi.fn(),
    navigateToIssueByIdentifier: vi.fn(),
    navigateToEpicByIdentifier: vi.fn(),
    configureRouter: vi.fn((cfg) => { routerConfig = cfg; }),
    registerViews: vi.fn((views) => { registeredViews = views; }),
    initRouter: vi.fn(),
    primeRoute: vi.fn(),
    syncNavHref: vi.fn(),
    syncAllNavHrefs: vi.fn(),
}));
vi.mock('./ws-handlers.js', () => ({ registerWsHandlers: vi.fn() }));
vi.mock('./sidebar.js', () => ({ toggleSidebar: vi.fn(), closeSidebar: vi.fn() }));
vi.mock('./quick-create.js', () => ({ handleQuickCreate: vi.fn() }));
vi.mock('./storage.js', () => ({
    getTheme: vi.fn().mockReturnValue('dark'),
    setTheme: vi.fn(),
}));
vi.mock('./issue-list.js', () => ({ renderIssueRow: vi.fn(), appendPendingRows: vi.fn() }));
vi.mock('./utils.js', () => ({
    escapeHtml: vi.fn(s => s),
    escapeAttr: vi.fn(s => s),
    formatTimeAgo: vi.fn(),
    formatStatus: vi.fn(),
}));

// Import mocked modules so we can assert on them
import { loadInbox, applyInboxKindFromUrl } from './inbox.js';
import { loadMyIssues, loadDashboardActivity, loadSprintStatus } from './dashboard.js';
import { initFilterBar, loadIssues, loadFiltersFromUrl, populateLabelFilter, updateSprintFilter, showCachedIssuesOrSkeleton, getSelectedLabels, getExcludedLabels, syncFiltersToUrlOnEntry, updateFilterChips, updateFilterCountBadge } from './issues-view.js';
import { loadApiKeys } from './api-keys.js';
import { loadAgents } from './agents.js';
import { viewIssueByPath, viewIssue } from './issue-detail-view.js';
import { viewEpicByPath, viewEpic } from './epic-detail-view.js';
import { viewDocument } from './documents.js';
import { viewSprintByPath, viewSprint } from './sprints.js';
import { viewProjectSettings, clearProjectSettingsState, loadProjects, renderProjects, chooseAllProjects, syncProjectSwitcher } from './projects.js';
import { setQueryScope } from './query-view.js';
import { openSelectPicker } from './select-picker.js';
import { readSnapshot, clearSnapshot } from './boot-cache.js';
import { updateUserInfo } from './auth.js';
import { setCurrentUser, setCurrentDetailIssue, setCurrentDetailSprints, setCurrentProject, getCurrentView } from './state.js';
import { loadEpics } from './epics.js';
import { loadBoard } from './board.js';
import { loadSprints } from './sprints.js';
import { loadRitualsView } from './rituals-view.js';
import { loadDocuments } from './documents.js';
import { initApp, showSignedOut } from './init.js';
import { initIssueTooltip } from './issue-tooltip.js';
import { closeSidebar } from './sidebar.js';
import { hideTooltip } from './issue-tooltip.js';
import { navigateTo, navigateToEpicByIdentifier, syncNavHref, syncAllNavHrefs } from './router.js';
import { isQuoteTooltipVisible } from './quote-comment.js';
import { createKeyboardHandler, createModifierKeyHandler, createListNavigationHandler, createDocListNavigationHandler, createInboxNavigationHandler, createSidebarNavigationHandler, createSimpleListNavigationHandler, isAnyDetailViewActive, focusMainContent } from './keyboard.js';
import { initEventDelegation } from './event-delegation.js';
import { initAuth } from './auth.js';
import { showAuthScreen } from './auth.js';
import { initRouter, primeRoute } from './router.js';
import { registerWsHandlers } from './ws-handlers.js';
import { api } from './api.js';
import { closeModal, showToast } from './ui.js';
import { toggleTeamDropdown, toggleUserDropdown } from './teams.js';
import { showCreateIssueModal } from './issue-creation.js';
import { toggleSidebar } from './sidebar.js';
import { setDocViewMode, enterSelectionMode, filterDocuments, debounceDocSearch } from './documents.js';
import { filterMyIssues } from './dashboard.js';
import {
    toggleMultiSelect, updateStatusFilter, clearStatusFilter,
    updatePriorityFilter, clearPriorityFilter, clearLabelFilter,
    toggleFilterMenu, toggleDisplayMenu, closeAllFilterMenus, debounceSearch, filterIssues, updateGroupBy,
} from './issues-view.js';
import { switchProjectSettingsTab, saveProjectSettingsGeneral, saveProjectSettingsRules, showCreateProjectRitualModal } from './projects.js';
import { handleQuickCreate } from './quick-create.js';
import { setTheme } from './storage.js';

// Import app.js — side effects run on import
const { openProjectSwitcher } = await import('./app.js');

// Capture import-time call args before clearing mocks
const keyboardHandlerConfig = createKeyboardHandler.mock.calls[0]?.[0];
const modifierHandlerConfig = createModifierKeyHandler.mock.calls[0]?.[0];
const listNavCallCount = createListNavigationHandler.mock.calls.length;
const inboxNavConfig = createInboxNavigationHandler.mock.calls[0]?.[0];
const docListNavCallCount = createDocListNavigationHandler.mock.calls.length;
const sidebarNavCallCount = createSidebarNavigationHandler.mock.calls.length;
const simpleNavCallCount = createSimpleListNavigationHandler.mock.calls.length;
const simpleNavConfigs = createSimpleListNavigationHandler.mock.calls.map((c) => c[0]);
const simpleNavViews = simpleNavConfigs.map((c) => c?.view);

// Clear mock call counts after import-time side effects so each test
// starts fresh and assertions aren't cumulative.
beforeEach(() => {
    vi.clearAllMocks();
});

describe('inbox keyboard handler wiring (CHT-1513)', () => {
    it('goes quiet while a detail view is shown over the inbox', () => {
        expect(inboxNavConfig.isDetailViewActive).toBe(isAnyDetailViewActive);
    });
});

describe('app.js view registrations', () => {
    it('registers all expected views', () => {
        const expectedViews = [
            'my-issues', 'issues', 'epics', 'board',
            'projects', 'sprints', 'rituals', 'documents', 'people', 'settings',
        ];
        for (const view of expectedViews) {
            expect(registeredViews[view], `missing view: ${view}`).toBeDefined();
            expect(typeof registeredViews[view]).toBe('function');
        }
    });

    it('my-issues view loads sprint status, issues, and activity', () => {
        registeredViews['my-issues']();
        expect(loadSprintStatus).toHaveBeenCalled();
        expect(loadMyIssues).toHaveBeenCalled();
        expect(loadDashboardActivity).toHaveBeenCalled();
    });

    it('issues view initializes filter bar and loads issues', async () => {
        registeredViews['issues']();
        expect(loadFiltersFromUrl).toHaveBeenCalled();
        expect(initFilterBar).toHaveBeenCalled();
        await vi.waitFor(() => expect(loadIssues).toHaveBeenCalled());
    });

    // CHT-1971: the issues waited on the sprint options, a round trip on
    // every entry to the view, though the request only needs them for a
    // sprint or label filter.
    describe('issues view: when loadIssues waits for the filter options', () => {
        let original;
        beforeEach(() => {
            original = window.location.href;
            document.body.insertAdjacentHTML('beforeend', '<select id="sprint-filter"><option value="">All</option><option value="s1">S1</option></select>');
        });
        afterEach(() => {
            history.replaceState(null, '', original);
            document.getElementById('sprint-filter')?.remove();
        });

        it('loads at once with no sprint or label filter', () => {
            history.replaceState(null, '', '/issues?status=todo');
            populateLabelFilter.mockReturnValueOnce(new Promise(() => {}));
            updateSprintFilter.mockReturnValueOnce(new Promise(() => {}));
            loadIssues.mockClear();
            registeredViews['issues']();
            expect(loadIssues).toHaveBeenCalledTimes(1);
        });

        it.each([
            ['a sprint in the address', '/issues?sprint=s1'],
            ['a label in the address', '/issues?label=l1'],
            ['an excluded label in the address', '/issues?exclude_label=l1'],
        ])('waits for the options with %s', async (_name, url) => {
            history.replaceState(null, '', url);
            let releaseLabels;
            let releaseSprints;
            populateLabelFilter.mockReturnValueOnce(new Promise((r) => { releaseLabels = r; }));
            updateSprintFilter.mockReturnValueOnce(new Promise((r) => { releaseSprints = r; }));
            loadIssues.mockClear();
            registeredViews['issues']();
            expect(loadIssues).not.toHaveBeenCalled();
            releaseSprints();
            await Promise.resolve();
            await Promise.resolve();
            expect(loadIssues).not.toHaveBeenCalled();
            releaseLabels();
            await vi.waitFor(() => expect(loadIssues).toHaveBeenCalledTimes(1));
        });

        // PR #506 review I1: Back from Board keeps a label-free query
        // string while the dropdown still has labels checked.
        it.each([
            ['a checked label', () => getSelectedLabels.mockReturnValueOnce(['l1'])],
            ['a checked excluded label', () => getExcludedLabels.mockReturnValueOnce(['l1'])],
        ])('waits for the options with %s and none in the address', async (_name, check) => {
            history.replaceState(null, '', '/issues?project=p1');
            check();
            populateLabelFilter.mockReturnValueOnce(new Promise(() => {}));
            loadIssues.mockClear();
            registeredViews['issues']();
            await Promise.resolve();
            expect(loadIssues).not.toHaveBeenCalled();
        });

        // PR #506 review I2: a failed option load must not strand the list.
        it('still loads the issues when an option load fails', async () => {
            history.replaceState(null, '', '/issues?label=l1');
            populateLabelFilter.mockReturnValueOnce(Promise.reject(new Error('labels down')));
            loadIssues.mockClear();
            registeredViews['issues']();
            await vi.waitFor(() => expect(loadIssues).toHaveBeenCalledTimes(1));
        });

        it('waits for the options when a sprint is already picked', async () => {
            history.replaceState(null, '', '/issues');
            document.getElementById('sprint-filter').value = 's1';
            updateSprintFilter.mockReturnValueOnce(new Promise(() => {}));
            loadIssues.mockClear();
            registeredViews['issues']();
            await Promise.resolve();
            expect(loadIssues).not.toHaveBeenCalled();
        });
    });

    // CHT-1784: in-app navigation reaches /issues as ?project=... alone;
    // once the label and sprint options are in, the address gets the rest.
    describe('issues view: the address gets every filter once the options load', () => {
        let original;
        beforeEach(() => {
            original = window.location.href;
            getCurrentView.mockReturnValue('issues');
            syncFiltersToUrlOnEntry.mockClear();
            updateFilterChips.mockClear();
            updateFilterCountBadge.mockClear();
        });
        afterEach(() => {
            history.replaceState(null, '', original);
            getCurrentView.mockReset();
        });

        it('writes after the labels and sprints load, not before', async () => {
            history.replaceState(null, '', '/issues?project=p1&sprint=s1');
            let releaseLabels;
            let releaseSprints;
            populateLabelFilter.mockReturnValueOnce(new Promise((r) => { releaseLabels = r; }));
            updateSprintFilter.mockReturnValueOnce(new Promise((r) => { releaseSprints = r; }));
            loadIssues.mockClear();
            registeredViews['issues']();
            releaseSprints();
            await Promise.resolve();
            await Promise.resolve();
            expect(syncFiltersToUrlOnEntry).not.toHaveBeenCalled();
            releaseLabels(true);
            await vi.waitFor(() => expect(syncFiltersToUrlOnEntry).toHaveBeenCalledTimes(1));
            expect(syncFiltersToUrlOnEntry).toHaveBeenCalledWith({ labelsLoaded: true, urlSprint: 's1' });
            // Label chips need the label names, so they are redrawn now.
            expect(updateFilterChips).toHaveBeenCalled();
            expect(updateFilterCountBadge).toHaveBeenCalled();
            expect(updateFilterChips.mock.invocationCallOrder.at(-1))
                .toBeLessThan(syncFiltersToUrlOnEntry.mock.invocationCallOrder[0]);
            // Before the issues load, which key their cache by the address.
            await vi.waitFor(() => expect(loadIssues).toHaveBeenCalledTimes(1));
            expect(syncFiltersToUrlOnEntry.mock.invocationCallOrder[0])
                .toBeLessThan(loadIssues.mock.invocationCallOrder[0]);
        });

        it.each([
            ['reports it', () => Promise.resolve(false)],
            ['throws', () => Promise.reject(new Error('labels down'))],
        ])('says the labels did not load when their load %s', async (_name, result) => {
            history.replaceState(null, '', '/issues?project=p1');
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            populateLabelFilter.mockReturnValueOnce(result());
            registeredViews['issues']();
            await vi.waitFor(() => expect(syncFiltersToUrlOnEntry).toHaveBeenCalledTimes(1));
            expect(syncFiltersToUrlOnEntry).toHaveBeenCalledWith({ labelsLoaded: false, urlSprint: null });
            errorSpy.mockRestore();
        });

        it('does not write once the user has moved to another view', async () => {
            let releaseLabels;
            populateLabelFilter.mockReturnValueOnce(new Promise((r) => { releaseLabels = r; }));
            registeredViews['issues']();
            getCurrentView.mockReturnValue('board');
            releaseLabels(true);
            await new Promise((r) => setTimeout(r, 0));
            expect(syncFiltersToUrlOnEntry).not.toHaveBeenCalled();
        });

        it('does not write for an entry a later one has replaced', async () => {
            let releaseFirst;
            populateLabelFilter.mockReturnValueOnce(new Promise((r) => { releaseFirst = r; }));
            registeredViews['issues']();
            let releaseSecond;
            populateLabelFilter.mockReturnValueOnce(new Promise((r) => { releaseSecond = r; }));
            registeredViews['issues']();
            releaseFirst(true);
            await new Promise((r) => setTimeout(r, 0));
            expect(syncFiltersToUrlOnEntry).not.toHaveBeenCalled();
            releaseSecond(true);
            await vi.waitFor(() => expect(syncFiltersToUrlOnEntry).toHaveBeenCalledTimes(1));
        });
    });

    // CHT-1211 item 8: the previous project/view's rows used to stay in
    // #issues-list until populateLabelFilter()/updateSprintFilter()
    // resolved. They are replaced synchronously on view entry, with the
    // cached rows for this view or the skeleton (CHT-1894), and after the
    // URL filters are read, since those pick the cached rows.
    it('clears stale issue rows synchronously, before label/sprint filters resolve', () => {
        // Never-resolving promises prove the skeleton call isn't waiting on
        // these — if it were, this assertion would never see it happen.
        populateLabelFilter.mockReturnValueOnce(new Promise(() => {}));
        updateSprintFilter.mockReturnValueOnce(new Promise(() => {}));

        registeredViews['issues']();

        expect(showCachedIssuesOrSkeleton).toHaveBeenCalled();
        expect(loadFiltersFromUrl.mock.invocationCallOrder[0])
            .toBeLessThan(showCachedIssuesOrSkeleton.mock.invocationCallOrder[0]);
    });

    // CHT-1973: entering these views paints the last result first; their
    // other callers (reloads after a change) must not.
    it('entering Board, Sprints, Epics or Documents asks for the last result', () => {
        registeredViews['board']();
        registeredViews['sprints']();
        registeredViews['epics']();
        registeredViews['documents']();
        expect(loadBoard).toHaveBeenCalledWith({ fromMemory: true });
        expect(loadSprints).toHaveBeenCalledWith({ fromMemory: true });
        expect(loadEpics).toHaveBeenCalledWith({ fromMemory: true });
        expect(loadDocuments).toHaveBeenCalledWith(null, null, { fromMemory: true });
    });

    // CHT-1973: the projects are in memory from boot; paint them before
    // the refresh answers.
    it('projects view paints the known projects at once, then refreshes', async () => {
        loadProjects.mockReturnValueOnce(new Promise(() => {}));
        renderProjects.mockClear();
        registeredViews['projects']();
        expect(renderProjects).toHaveBeenCalledTimes(1);
        expect(loadProjects).toHaveBeenCalled();
    });

    it('has no Team view: it folded into People (CHT-2044)', () => {
        expect(registeredViews['team']).toBeUndefined();
    });

    it('settings view loads API keys and agents', () => {
        registeredViews['settings']();
        expect(loadApiKeys).toHaveBeenCalled();
        expect(loadAgents).toHaveBeenCalled();
    });

    it('has no approvals view: the Inbox took it over (CHT-2032)', () => {
        expect(registeredViews['approvals']).toBeUndefined();
    });

    it('inbox view takes its type filter from the address first (CHT-2032)', () => {
        registeredViews['inbox']();
        expect(applyInboxKindFromUrl).toHaveBeenCalled();
        expect(applyInboxKindFromUrl.mock.invocationCallOrder[0])
            .toBeLessThan(loadInbox.mock.invocationCallOrder.at(-1));
    });

    it('epics view loads epics', () => {
        registeredViews['epics']();
        expect(loadEpics).toHaveBeenCalled();
    });

    it('board view loads board', () => {
        registeredViews['board']();
        expect(loadBoard).toHaveBeenCalled();
    });

    it('sprints view loads sprints', () => {
        registeredViews['sprints']();
        expect(loadSprints).toHaveBeenCalled();
    });

    it('rituals view loads rituals', () => {
        registeredViews['rituals']();
        expect(loadRitualsView).toHaveBeenCalled();
    });

    it('documents view loads documents', () => {
        registeredViews['documents']();
        expect(loadDocuments).toHaveBeenCalled();
    });
});

describe('app.js router configuration', () => {
    describe('restoreProject (CHT-1233)', () => {
        it('selects the URL\'s project when it differs and exists', async () => {
            const { getProjectFromUrl } = await import('./url-helpers.js');
            const { getProjects } = await import('./projects.js');
            const { getCurrentProject, setCurrentProject } = await import('./state.js');
            getProjectFromUrl.mockReturnValue('p-a');
            getCurrentProject.mockReturnValue('p-b');
            getProjects.mockReturnValue([{ id: 'p-a' }, { id: 'p-b' }]);
            setCurrentProject.mockClear();
            routerConfig.restoreProject();
            expect(setCurrentProject).toHaveBeenCalledWith('p-a');
        });

        it('from Back/Forward, adopts the project quietly instead (subscribers would rewrite the entry)', async () => {
            const { getProjectFromUrl } = await import('./url-helpers.js');
            const { getProjects, adoptProjectFromHistory } = await import('./projects.js');
            const { getCurrentProject, setCurrentProject } = await import('./state.js');
            getProjectFromUrl.mockReturnValue('p-a');
            getCurrentProject.mockReturnValue('p-b');
            getProjects.mockReturnValue([{ id: 'p-a' }, { id: 'p-b' }]);
            setCurrentProject.mockClear();
            adoptProjectFromHistory.mockClear();
            routerConfig.restoreProject({ fromHistory: true });
            expect(adoptProjectFromHistory).toHaveBeenCalledWith('p-a');
            expect(setCurrentProject).not.toHaveBeenCalled();
        });

        it('from Back/Forward, ignores a project the team no longer has', async () => {
            const { getProjectFromUrl } = await import('./url-helpers.js');
            const { getProjects, adoptProjectFromHistory } = await import('./projects.js');
            const { getCurrentProject, setCurrentProject } = await import('./state.js');
            getProjectFromUrl.mockReturnValue('p-gone');
            getCurrentProject.mockReturnValue('p-b');
            getProjects.mockReturnValue([{ id: 'p-b' }]);
            setCurrentProject.mockClear();
            adoptProjectFromHistory.mockClear();
            routerConfig.restoreProject({ fromHistory: true });
            expect(adoptProjectFromHistory).not.toHaveBeenCalled();
            expect(setCurrentProject).not.toHaveBeenCalled();
        });

        it('leaves an unchanged project alone, so subscribers do not re-run', async () => {
            const { getProjectFromUrl } = await import('./url-helpers.js');
            const { getProjects } = await import('./projects.js');
            const { getCurrentProject, setCurrentProject } = await import('./state.js');
            getProjectFromUrl.mockReturnValue('p-a');
            getCurrentProject.mockReturnValue('p-a');
            getProjects.mockReturnValue([{ id: 'p-a' }]);
            setCurrentProject.mockClear();
            routerConfig.restoreProject();
            expect(setCurrentProject).not.toHaveBeenCalled();
        });
    });

    it('configures detailRoute for issue paths', () => {
        const result = routerConfig.detailRoute(['issue', 'CHT-123']);
        expect(result).toBe(true);
        expect(viewIssueByPath).toHaveBeenCalledWith('CHT-123');
    });

    // CHT-1182: /issues/<id> (plural) redirects to the canonical /issue/<id>
    it('detailRoute aliases /issues/<id> to /issue/<id> once the issue renders', async () => {
        viewIssueByPath.mockResolvedValue(true);
        history.replaceState(null, '', '/issues/CHT-123');

        const result = routerConfig.detailRoute(['issues', 'CHT-123']);
        expect(result).toBe(true);
        expect(viewIssueByPath).toHaveBeenCalledWith('CHT-123');

        await new Promise(r => setTimeout(r, 0));
        expect(window.location.pathname).toBe('/issue/CHT-123');
        expect(history.state).toEqual({ view: 'issue', identifier: 'CHT-123' });
    });

    it('preserves the query string when canonicalizing /issues/<id>', async () => {
        viewIssueByPath.mockResolvedValue(true);
        history.replaceState(null, '', '/issues/CHT-123?project=proj-1');

        routerConfig.detailRoute(['issues', 'CHT-123']);

        await new Promise(r => setTimeout(r, 0));
        expect(window.location.pathname + window.location.search).toBe('/issue/CHT-123?project=proj-1');
    });

    it('does not rewrite the URL when the issue lookup fails', async () => {
        viewIssueByPath.mockResolvedValue(false);
        history.replaceState(null, '', '/issues/JUNK-999');

        const result = routerConfig.detailRoute(['issues', 'JUNK-999']);
        expect(result).toBe(true);

        await new Promise(r => setTimeout(r, 0));
        expect(window.location.pathname).toBe('/issues/JUNK-999');
    });

    it('detailRoute leaves bare /issues (no id) to standard view routing', () => {
        const result = routerConfig.detailRoute(['issues']);
        expect(result).toBe(false);
        expect(viewIssueByPath).not.toHaveBeenCalled();
    });

    it('configures detailRoute for epic paths', () => {
        const result = routerConfig.detailRoute(['epic', 'epic-1']);
        expect(result).toBe(true);
        expect(viewEpicByPath).toHaveBeenCalledWith('epic-1');
    });

    it('configures detailRoute for sprint paths', () => {
        const result = routerConfig.detailRoute(['sprint', 'sprint-1']);
        expect(result).toBe(true);
        expect(viewSprintByPath).toHaveBeenCalledWith('sprint-1');
    });

    it('configures detailRoute for document paths', () => {
        // viewDocumentByPath is internal to app.js; it calls viewDocument
        const result = routerConfig.detailRoute(['document', 'doc-1']);
        expect(result).toBe(true);
        expect(viewDocument).toHaveBeenCalledWith('doc-1', false);
    });

    it('configures detailRoute for project settings paths', () => {
        const result = routerConfig.detailRoute(['projects', 'proj-1', 'settings']);
        expect(result).toBe(true);
        expect(viewProjectSettings).toHaveBeenCalledWith('proj-1', { tab: undefined, replace: true });
    });

    // PR #546 review I4: the tab is in the address, and the state.
    it('detailRoute reopens the tab named in the address', () => {
        const prev = window.location.href;
        window.history.replaceState(null, '', '/projects/proj-1/settings?tab=close-rituals');
        routerConfig.detailRoute(['projects', 'proj-1', 'settings']);
        expect(viewProjectSettings).toHaveBeenCalledWith('proj-1', { tab: 'close-rituals', replace: true });
        window.history.replaceState(null, '', prev);
    });

    it('detailPopstate reopens a settings entry in place', () => {
        const result = routerConfig.detailPopstate({ view: 'project-settings', settingsProjectId: 'proj-2', tab: 'sprint-rituals' });
        expect(result).toBe(true);
        expect(viewProjectSettings).toHaveBeenCalledWith('proj-2', { tab: 'sprint-rituals', replace: true });
    });

    it('detailRoute returns false for unknown paths', () => {
        const result = routerConfig.detailRoute(['unknown', '123']);
        expect(result).toBe(false);
    });

    it('configures detailPopstate for issue state', () => {
        const result = routerConfig.detailPopstate({ issueId: 'issue-1' });
        expect(result).toBeTruthy();
        expect(viewIssue).toHaveBeenCalledWith('issue-1', false);
    });

    // CHT-2205: the load's promise goes back to the router, which restores
    // the scroll once the issue has painted.
    it('detailPopstate hands back the issue load\'s promise', () => {
        const load = Promise.resolve('rendered');
        viewIssue.mockReturnValueOnce(load);
        expect(routerConfig.detailPopstate({ issueId: 'issue-1' })).toBe(load);
    });

    // CHT-2205: a link to an issue opens it at its top.
    it('issueNavigate opens the issue at its top', () => {
        routerConfig.issueNavigate('ENG-3');
        expect(viewIssueByPath).toHaveBeenCalledWith('ENG-3', { scrollToTop: true });
    });

    // CHT-2207: the palette opens a typed issue key through the router.
    it('points the command palette\'s issue opener at the router', async () => {
        const { navigateToIssueByIdentifier } = await import('./router.js');
        expect(typeof paletteIssueOpener).toBe('function');
        paletteIssueOpener('ENG-7');
        expect(navigateToIssueByIdentifier).toHaveBeenCalledWith('ENG-7');
    });

    it('configures detailPopstate for identifier state', () => {
        const result = routerConfig.detailPopstate({ identifier: 'CHT-456' });
        expect(result).toBeTruthy();
        expect(viewIssueByPath).toHaveBeenCalledWith('CHT-456');
    });

    it('configures detailPopstate for epic state', () => {
        const result = routerConfig.detailPopstate({ epicId: 'epic-1' });
        expect(result).toBe(true);
        expect(viewEpic).toHaveBeenCalledWith('epic-1', false);
    });

    it('configures detailPopstate for document state', () => {
        const result = routerConfig.detailPopstate({ documentId: 'doc-1' });
        expect(result).toBe(true);
        expect(viewDocument).toHaveBeenCalledWith('doc-1', false);
    });

    it('configures detailPopstate for sprint state', () => {
        const result = routerConfig.detailPopstate({ sprintId: 'sprint-1' });
        expect(result).toBe(true);
        expect(viewSprint).toHaveBeenCalledWith('sprint-1', false);
    });

    it('beforeNavigate clears detail state and closes sidebar', () => {
        routerConfig.beforeNavigate();
        expect(clearProjectSettingsState).toHaveBeenCalled();
        expect(setCurrentDetailIssue).toHaveBeenCalledWith(null);
        expect(setCurrentDetailSprints).toHaveBeenCalledWith(null);
        expect(closeSidebar).toHaveBeenCalled();
        expect(hideTooltip).toHaveBeenCalled();
        // PR #543 review I1: the switcher shows the shared scope again.
        expect(syncProjectSwitcher).toHaveBeenCalled();
    });
});

describe('app.js action registrations', () => {
    it('registers all expected actions', () => {
        const expectedActions = [
            'navigate-to', 'switch-project',
            'showCreateIssueModal', 'showCreateEpicModal', 'showCreateProjectModal',
            'showCreateDocumentModal', 'showCreateTeamModal', 'showEditTeamModal',
            'showInviteModal', 'showCreateApiKeyModal', 'showCreateAgentModal',
            'resetOnboarding', 'logout', 'navigateToProjects',
        ];
        for (const action of expectedActions) {
            expect(registeredActions[action], `missing action: ${action}`).toBeDefined();
        }
    });

    it('navigate-to action calls navigateTo with view', () => {
        registeredActions['navigate-to']({}, { view: 'issues' });
        expect(navigateTo).toHaveBeenCalledWith('issues');
    });

    // The sidebar switcher (CHT-2058).
    it('switch-project sets the current project from the switcher', () => {
        getCurrentView.mockReturnValue('issues');
        registeredActions['switch-project']({ type: 'change' }, {}, { value: 'proj-123' });
        expect(setCurrentProject).toHaveBeenCalledWith('proj-123');
        // The phone drawer closes so the switched view shows.
        expect(closeSidebar).toHaveBeenCalled();
    });

    it('switch-project ignores the click that reaches the hidden select', () => {
        setCurrentProject.mockClear();
        registeredActions['switch-project']({ type: 'click' }, {}, { value: 'proj-123' });
        expect(setCurrentProject).not.toHaveBeenCalled();
    });

    it('switch-project to all projects is remembered as a choice', () => {
        getCurrentView.mockReturnValue('board');
        setCurrentProject.mockClear();
        registeredActions['switch-project']({ type: 'change' }, {}, { value: '' });
        expect(chooseAllProjects).toHaveBeenCalled();
        expect(setCurrentProject).not.toHaveBeenCalled();
    });

    it('switch-project on Query changes the query scope instead', () => {
        getCurrentView.mockReturnValue('query');
        setCurrentProject.mockClear();
        registeredActions['switch-project']({ type: 'change' }, {}, { value: 'proj-9' });
        expect(setQueryScope).toHaveBeenCalledWith('proj-9');
        expect(setCurrentProject).not.toHaveBeenCalled();
        getCurrentView.mockReturnValue(undefined);
    });

    // PR #543 review I3: a switch on a detail page goes back to its list.
    it('switch-project on a detail page returns to the list first', () => {
        getCurrentView.mockReturnValue('board');
        isAnyDetailViewActive.mockReturnValueOnce(true);
        navigateTo.mockClear();
        registeredActions['switch-project']({ type: 'change' }, {}, { value: 'proj-5' });
        expect(navigateTo).toHaveBeenCalledWith('board');
        expect(setCurrentProject).toHaveBeenCalledWith('proj-5');
        getCurrentView.mockReturnValue(undefined);
    });

    it('openProjectSwitcher opens the sidebar picker, returning focus after (review I4)', () => {
        const select = document.createElement('select');
        select.id = 'project-switcher';
        document.body.appendChild(select);
        expect(openProjectSwitcher()).toBe(true);
        expect(openSelectPicker).toHaveBeenCalledWith(select, { returnFocus: true });
        select.remove();
    });
});

describe('app.js command palette registration', () => {
    it('offers Switch project on P and Projects on G P (CHT-2058)', () => {
        const byId = Object.fromEntries(commandPaletteCommands.map(c => [c.id, c]));
        expect(byId['switch-project'].shortcut).toBe('P');
        expect(byId['nav-projects'].shortcut).toBe('G P');
        openSelectPicker.mockClear();
        const select = document.createElement('select');
        select.id = 'project-switcher';
        document.body.appendChild(select);
        byId['switch-project'].action();
        expect(openSelectPicker).toHaveBeenCalledWith(select, { returnFocus: true });
        select.remove();
    });

    it('registers navigation commands', () => {
        const navCommands = commandPaletteCommands.filter(c => c.category === 'Navigation');
        expect(navCommands.length).toBeGreaterThanOrEqual(10);
        expect(navCommands.map(c => c.id)).toContain('nav-issues');
        expect(navCommands.map(c => c.id)).toContain('nav-my-issues');
        expect(navCommands.map(c => c.id)).toContain('nav-rituals');
        expect(navCommands.map(c => c.id)).not.toContain('nav-approvals');
        expect(navCommands.map(c => c.id)).toContain('nav-settings');
        expect(navCommands.map(c => c.id)).toContain('nav-epics');
    });

    it('registers create commands', () => {
        const createCommands = commandPaletteCommands.filter(c => c.category === 'Create');
        expect(createCommands.length).toBeGreaterThanOrEqual(3);
        expect(createCommands.map(c => c.id)).toContain('create-issue');
    });

    it('registers keyboard shortcuts help command', () => {
        const help = commandPaletteCommands.find(c => c.id === 'show-shortcuts');
        expect(help).toBeDefined();
        expect(help.shortcut).toBe('?');
    });

    it('every command has an action function', () => {
        for (const cmd of commandPaletteCommands) {
            expect(typeof cmd.action, `command ${cmd.id} missing action`).toBe('function');
        }
    });
});

describe('app.js keyboard handler wiring', () => {
    it('creates keyboard handler with correct action callbacks', () => {
        expect(keyboardHandlerConfig).toBeDefined();
        expect(keyboardHandlerConfig).toHaveProperty('closeModal');
        expect(keyboardHandlerConfig).toHaveProperty('navigateTo');
        expect(keyboardHandlerConfig).toHaveProperty('showCreateIssueModal');
        expect(keyboardHandlerConfig).toHaveProperty('isModalOpen');
        expect(keyboardHandlerConfig).toHaveProperty('focusSearch');
        expect(keyboardHandlerConfig).toHaveProperty('closeDropdowns');
    });

    // CHT-1873: '/' focused the box 100 ms after the view switch, so the
    // first keys typed after it were lost.
    describe('focusSearch (CHT-1873)', () => {
        let input;

        beforeEach(() => {
            input = document.createElement('input');
            input.id = 'issue-search';
            document.body.appendChild(input);
            navigateTo.mockClear();
        });

        afterEach(() => input.remove());

        it('focuses the search box in the same tick as the view switch', () => {
            vi.useFakeTimers();
            try {
                keyboardHandlerConfig.focusSearch();
                // No timer has been allowed to run: focus is already there.
                expect(document.activeElement).toBe(input);
            } finally {
                vi.useRealTimers();
            }
        });

        it('switches views without a deferred View Transition', () => {
            keyboardHandlerConfig.focusSearch();
            expect(navigateTo).toHaveBeenCalledWith('issues', true, { transition: false });
        });

        it('the palette command uses the same path', () => {
            commandPaletteCommands.find(c => c.id === 'search-issues').action();
            expect(document.activeElement).toBe(input);
            expect(navigateTo).toHaveBeenCalledWith('issues', true, { transition: false });
        });
    });

    describe('Escape on issue detail (CHT-1873)', () => {
        let container;

        beforeEach(() => {
            container = document.createElement('div');
            container.innerHTML = `
                <div id="team-dropdown" class="hidden"></div>
                <div id="user-dropdown" class="hidden"></div>
                <div id="filter-menu-dropdown" class="hidden"></div>
                <div id="display-menu-dropdown" class="hidden"></div>
                <div id="issue-detail-view">
                    <button class="back-link"></button>
                </div>
            `;
            document.body.appendChild(container);
        });

        afterEach(() => container.remove());

        it('reports no menu open when all are hidden', () => {
            expect(keyboardHandlerConfig.isMenuOpen()).toBe(false);
        });

        it.each(['team-dropdown', 'user-dropdown', 'filter-menu-dropdown', 'display-menu-dropdown'])(
            'reports #%s as an open menu', (id) => {
                document.getElementById(id).classList.remove('hidden');
                expect(keyboardHandlerConfig.isMenuOpen()).toBe(true);
            });

        it('reports a visible Quote tooltip as an open menu', () => {
            isQuoteTooltipVisible.mockReturnValue(true);
            try {
                expect(keyboardHandlerConfig.isMenuOpen()).toBe(true);
            } finally {
                isQuoteTooltipVisible.mockReturnValue(false);
            }
        });

        it('leaves through the Back button', () => {
            const click = vi.fn();
            container.querySelector('.back-link').addEventListener('click', click);
            keyboardHandlerConfig.leaveDetailView();
            expect(click).toHaveBeenCalledTimes(1);
        });
    });

    it('creates modifier key handler', () => {
        expect(modifierHandlerConfig).toBeDefined();
        expect(modifierHandlerConfig).toHaveProperty('isModalOpen');
        expect(modifierHandlerConfig).toHaveProperty('isCommandPaletteOpen');
    });

    // CHT-1212: Escape was a no-op on the Filter/Display popovers because
    // closeDropdowns only ever touched team/user dropdowns.
    describe('closeDropdowns (CHT-1212)', () => {
        let container;

        beforeEach(() => {
            container = document.createElement('div');
            container.innerHTML = `
                <div id="team-dropdown"></div>
                <div id="user-dropdown"></div>
            `;
            document.body.appendChild(container);
        });

        afterEach(() => container.remove());

        it('hides the team and user dropdowns', () => {
            keyboardHandlerConfig.closeDropdowns();
            expect(document.getElementById('team-dropdown').classList.contains('hidden')).toBe(true);
            expect(document.getElementById('user-dropdown').classList.contains('hidden')).toBe(true);
        });

        it('also closes the Filter/Display popovers', () => {
            keyboardHandlerConfig.closeDropdowns();
            expect(closeAllFilterMenus).toHaveBeenCalled();
        });
    });

    it('creates list navigation handlers for issues and documents', () => {
        expect(listNavCallCount).toBe(1);
        expect(docListNavCallCount).toBe(1);
    });

    it('creates the sidebar navigation handler (CHT-1289)', () => {
        expect(sidebarNavCallCount).toBe(1);
    });

    it('creates simple list-nav handlers for the sprints, epics and dashboard views (CHT-1291, CHT-1963)', () => {
        expect(simpleNavCallCount).toBe(3);
        expect(simpleNavViews).toEqual(expect.arrayContaining(['sprints', 'epics', 'my-issues']));
    });

    it('dashboard open() clicks the row title, the same path as a pointer click (CHT-1963)', () => {
        const cfg = simpleNavConfigs.find((c) => c.view === 'my-issues');
        expect(cfg.selector).toBe('#my-issues-list .issue-row');
        const click = vi.fn();
        cfg.open({ querySelector: (sel) => (sel === '.issue-title' ? { click } : null) });
        expect(click).toHaveBeenCalled();
    });

    it('sprints open() calls viewSprint with the row sprint id (CHT-1291)', () => {
        const cfg = simpleNavConfigs.find((c) => c.view === 'sprints');
        cfg.open({ dataset: { sprintId: 'sprint-9' } });
        expect(viewSprint).toHaveBeenCalledWith('sprint-9');
    });

    it('epics open() matches the row click — navigateToEpicByIdentifier, not a bare render (CHT-1291 review)', () => {
        const cfg = simpleNavConfigs.find((c) => c.view === 'epics');
        cfg.open({ dataset: { identifier: 'CHT-42' } });
        expect(navigateToEpicByIdentifier).toHaveBeenCalledWith('CHT-42');
    });
});

describe('app.js DOMContentLoaded initialization', () => {
    it('registers a DOMContentLoaded handler', () => {
        expect(domReadyCallback).toBeDefined();
        expect(typeof domReadyCallback).toBe('function');
    });

    it('init sequence calls core initialization functions', async () => {
        api.getToken.mockReturnValue(null);
        await domReadyCallback();
        expect(initEventDelegation).toHaveBeenCalled();
        expect(initAuth).toHaveBeenCalled();
        // The popstate listener waits for initApp (CHT-1697).
        expect(initRouter).not.toHaveBeenCalled();
        expect(registerWsHandlers).toHaveBeenCalled();
        expect(initIssueTooltip).toHaveBeenCalled();
    });

    it('shows the signed-out page when no token', async () => {
        // showSignedOut picks the invitation page on /invite/ (CHT-1265)
        // and the auth screen everywhere else; see init.test.js.
        api.getToken.mockReturnValue(null);
        await domReadyCallback();
        expect(showSignedOut).toHaveBeenCalled();
        expect(initApp).not.toHaveBeenCalled();
    });

    it('loads user and calls initApp when token present', async () => {
        const fakeUser = { id: 'user-1', name: 'Alice' };
        api.getToken.mockReturnValue('valid-token');
        api.getMe.mockResolvedValue(fakeUser);
        await domReadyCallback();
        expect(api.getMe).toHaveBeenCalled();
        expect(setCurrentUser).toHaveBeenCalledWith(fakeUser);
        expect(initApp).toHaveBeenCalled();
        expect(showAuthScreen).not.toHaveBeenCalled();
    });

    // CHT-1971: /teams goes out beside /auth/me, not after it, and the
    // routed view's shell shows before either answers.
    it('asks for the teams before /auth/me answers, and primes the route', async () => {
        api.getToken.mockReturnValue('valid-token');
        let answerMe;
        api.getMe.mockReturnValue(new Promise((r) => { answerMe = r; }));
        const teams = Promise.resolve([{ id: 't1' }]);
        api.getMyTeams.mockReturnValue(teams);
        const booting = domReadyCallback();
        await Promise.resolve();
        expect(api.getMyTeams).toHaveBeenCalled();
        expect(primeRoute).toHaveBeenCalled();
        expect(initApp).not.toHaveBeenCalled();
        answerMe({ id: 'user-1' });
        await booting;
        expect(initApp).toHaveBeenCalledWith({ teamsRequest: teams });
    });

    it('a failed /teams beside a 401 is not an unhandled rejection', async () => {
        api.getToken.mockReturnValue('valid-token');
        api.getMe.mockRejectedValue(Object.assign(new Error('no'), { status: 401 }));
        api.getMyTeams.mockReturnValue(Promise.reject(Object.assign(new Error('no'), { status: 401 })));
        await domReadyCallback();
        expect(initApp).not.toHaveBeenCalled();
    });

    // CHT-1224: only a real auth failure (401/403, matching api.js's error
    // shape) should log the user out — a network blip must not.
    it('logs out and falls back to auth screen on a real 401', async () => {
        api.getToken.mockReturnValue('expired-token');
        const error = new Error('Unauthorized');
        error.status = 401;
        api.getMe.mockRejectedValue(error);
        await domReadyCallback();
        expect(api.logout).toHaveBeenCalled();
        expect(showSignedOut).toHaveBeenCalled();
    });

    it('logs out and falls back to auth screen on a real 403', async () => {
        api.getToken.mockReturnValue('expired-token');
        const error = new Error('Forbidden');
        error.status = 403;
        api.getMe.mockRejectedValue(error);
        await domReadyCallback();
        expect(api.logout).toHaveBeenCalled();
        expect(showSignedOut).toHaveBeenCalled();
    });

    it('does NOT log out on a network error during boot (retains the token)', async () => {
        api.getToken.mockReturnValue('valid-token');
        const error = new Error('Network error - check your connection');
        error.isNetworkError = true;
        api.getMe.mockRejectedValue(error);
        await domReadyCallback();
        expect(api.logout).not.toHaveBeenCalled();
        expect(showToast).toHaveBeenCalledWith(expect.stringContaining('check your connection and retry'), 'error');
    });

    // CHT-1972: with a snapshot, the app paints from it and /auth/me
    // confirms the session behind the paint.
    describe('boot cache (CHT-1972)', () => {
        afterEach(() => {
            readSnapshot.mockResolvedValue(null);
            vi.unstubAllGlobals();
        });

        it('boots on the snapshot without waiting for /auth/me', async () => {
            const snapshot = { user: { id: 'user-1', name: 'Cached' }, teams: [] };
            readSnapshot.mockResolvedValue(snapshot);
            api.getToken.mockReturnValue('valid-token');
            let answerMe;
            api.getMe.mockReturnValue(new Promise((r) => { answerMe = r; }));
            const teams = Promise.resolve([]);
            api.getMyTeams.mockReturnValue(teams);
            await domReadyCallback();
            expect(setCurrentUser).toHaveBeenCalledWith(snapshot.user);
            expect(initApp).toHaveBeenCalledWith({ teamsRequest: teams, snapshot });
            answerMe({ id: 'user-1', name: 'Fresh' });
            await new Promise((r) => setTimeout(r, 0));
            expect(setCurrentUser).toHaveBeenLastCalledWith({ id: 'user-1', name: 'Fresh' });
            expect(updateUserInfo).toHaveBeenCalled();
        });

        it('a 401 behind the snapshot signs out, drops it and reloads', async () => {
            const reload = vi.fn();
            vi.stubGlobal('location', { ...window.location, reload });
            readSnapshot.mockResolvedValue({ user: { id: 'user-1' }, teams: [] });
            api.getToken.mockReturnValue('expired-token');
            api.getMe.mockRejectedValue(Object.assign(new Error('no'), { status: 401 }));
            await domReadyCallback();
            await new Promise((r) => setTimeout(r, 0));
            expect(api.logout).toHaveBeenCalled();
            expect(clearSnapshot).toHaveBeenCalled();
            expect(reload).toHaveBeenCalled();
        });

        it('a network error behind the snapshot keeps the session', async () => {
            const reload = vi.fn();
            vi.stubGlobal('location', { ...window.location, reload });
            readSnapshot.mockResolvedValue({ user: { id: 'user-1' }, teams: [] });
            api.getToken.mockReturnValue('valid-token');
            api.getMe.mockRejectedValue(Object.assign(new Error('net'), { isNetworkError: true }));
            const err = vi.spyOn(console, 'error').mockImplementation(() => {});
            await domReadyCallback();
            await new Promise((r) => setTimeout(r, 0));
            expect(api.logout).not.toHaveBeenCalled();
            expect(reload).not.toHaveBeenCalled();
            expect(showToast).toHaveBeenCalledWith(expect.stringContaining('saved data'), 'error');
            err.mockRestore();
        });
    });

    it('does NOT log out on a 5xx error during boot (retains the token)', async () => {
        api.getToken.mockReturnValue('valid-token');
        const error = new Error('Internal server error');
        error.status = 500;
        api.getMe.mockRejectedValue(error);
        await domReadyCallback();
        expect(api.logout).not.toHaveBeenCalled();
        expect(showToast).toHaveBeenCalledWith(expect.stringContaining('check your connection and retry'), 'error');
    });
});

// ============================================================================
// DOM event binding tests (CHT-1142)
// These test the init* functions that wire DOM elements to event handlers.
// ============================================================================

describe('initModal DOM bindings', () => {
    let overlay, closeBtn;

    beforeEach(async () => {
        overlay = document.createElement('div');
        overlay.id = 'modal-overlay';
        const modalBox = document.createElement('div');
        modalBox.className = 'modal';
        overlay.appendChild(modalBox);
        closeBtn = document.createElement('button');
        closeBtn.className = 'modal-close';
        overlay.appendChild(closeBtn);
        document.body.appendChild(overlay);

        api.getToken.mockReturnValue(null);
        await domReadyCallback();
    });

    afterEach(() => overlay.remove());

    it('closes modal when clicking overlay outside modal box', () => {
        overlay.click();
        expect(closeModal).toHaveBeenCalled();
    });

    it('does not close modal when clicking inside modal box', () => {
        overlay.querySelector('.modal').click();
        expect(closeModal).not.toHaveBeenCalled();
    });

    it('close button triggers closeModal', () => {
        closeBtn.click();
        expect(closeModal).toHaveBeenCalled();
    });
});

describe('initSidebarNav DOM bindings', () => {
    let container;

    beforeEach(async () => {
        container = document.createElement('div');
        container.innerHTML = `
            <div class="team-selector"></div>
            <button class="sidebar-create-btn"></button>
            <nav class="sidebar-nav">
                <a class="nav-item" data-view="issues" href="/issues">Issues</a>
                <a class="nav-item" data-view="board" href="/board">Board</a>
            </nav>
            <nav class="issues-layout-toggle"><a data-view="board" href="/board">Board</a></nav>
            <div class="user-menu"></div>
            <div class="sidebar-backdrop"></div>
            <button id="hamburger-btn"></button>
            <button class="mobile-fab"></button>
        `;
        document.body.appendChild(container);

        api.getToken.mockReturnValue(null);
        await domReadyCallback();
    });

    afterEach(() => container.remove());

    it('team selector click toggles dropdown', () => {
        container.querySelector('.team-selector').click();
        expect(toggleTeamDropdown).toHaveBeenCalled();
    });

    it('sidebar create button shows create issue modal', () => {
        container.querySelector('.sidebar-create-btn').click();
        expect(showCreateIssueModal).toHaveBeenCalled();
    });

    it('nav items call navigateTo with view', () => {
        container.querySelector('[data-view="issues"]').click();
        expect(navigateTo).toHaveBeenCalledWith('issues');
    });

    // CHT-1959: focus left on the link made the list ignore j/k until a click.
    it('nav click moves focus off the sidebar into the content', () => {
        focusMainContent.mockClear();
        const link = container.querySelector('[data-view="issues"]');
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
        expect(focusMainContent).toHaveBeenCalled();
    });

    it('Enter on a focused nav link keeps focus in the sidebar (CHT-1289)', () => {
        focusMainContent.mockClear();
        const link = container.querySelector('[data-view="issues"]');
        // Keyboard activation dispatches a click with detail 0.
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
        expect(navigateTo).toHaveBeenCalledWith('issues');
        expect(focusMainContent).not.toHaveBeenCalled();
    });

    it('modified nav click leaves focus alone', () => {
        focusMainContent.mockClear();
        const link = container.querySelector('[data-view="issues"]');
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true }));
        expect(focusMainContent).not.toHaveBeenCalled();
    });

    // CHT-1205: the href carries the project before the browser can use it
    it.each(['mouseenter', 'focus', 'pointerdown', 'contextmenu'])('%s on a nav link syncs its href', (type) => {
        syncNavHref.mockClear();
        const link = container.querySelector('.nav-item[data-view="issues"]');
        link.dispatchEvent(new Event(type));
        expect(syncNavHref).toHaveBeenCalledWith(link);
    });

    it('pointerdown on a List/Board toggle link syncs its href too', () => {
        syncNavHref.mockClear();
        const link = container.querySelector('.issues-layout-toggle a[data-view="board"]');
        link.dispatchEvent(new Event('pointerdown'));
        expect(syncNavHref).toHaveBeenCalledWith(link);
    });

    it('a project change re-syncs every view link; other keys do not', async () => {
        const { subscribe } = await import('./state.js');
        const listeners = subscribe.mock.calls.map(c => c[0]);
        syncAllNavHrefs.mockClear();
        listeners.forEach(fn => fn('currentView', 'issues'));
        expect(syncAllNavHrefs).not.toHaveBeenCalled();
        listeners.forEach(fn => fn('currentProject', 'p1'));
        expect(syncAllNavHrefs).toHaveBeenCalled();
    });

    // CHT-1183: real hrefs on nav items; modified clicks fall through to the browser
    it('plain nav click prevents default so SPA routing handles it', () => {
        const link = container.querySelector('[data-view="issues"]');
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        link.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
        expect(navigateTo).toHaveBeenCalledWith('issues');
    });

    it('cmd-click on nav item falls through to the browser', () => {
        const link = container.querySelector('[data-view="issues"]');
        const event = new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true });
        link.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(navigateTo).not.toHaveBeenCalled();
    });

    it('ctrl-click on nav item falls through to the browser', () => {
        const link = container.querySelector('[data-view="issues"]');
        const event = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
        link.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(navigateTo).not.toHaveBeenCalled();
    });

    it('shift-click on nav item falls through to the browser', () => {
        const link = container.querySelector('[data-view="board"]');
        const event = new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true });
        link.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(navigateTo).not.toHaveBeenCalled();
    });

    it('alt-click on nav item falls through to the browser', () => {
        const link = container.querySelector('[data-view="board"]');
        const event = new MouseEvent('click', { bubbles: true, cancelable: true, altKey: true });
        link.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(navigateTo).not.toHaveBeenCalled();
    });

    it('middle-click on nav item falls through to the browser', () => {
        const link = container.querySelector('[data-view="issues"]');
        const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 1 });
        link.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(navigateTo).not.toHaveBeenCalled();
    });

    it('user menu click toggles dropdown', () => {
        container.querySelector('.user-menu').click();
        expect(toggleUserDropdown).toHaveBeenCalled();
    });

    it('sidebar backdrop click closes sidebar', () => {
        container.querySelector('.sidebar-backdrop').click();
        expect(closeSidebar).toHaveBeenCalled();
    });

    it('hamburger button toggles sidebar', () => {
        container.querySelector('#hamburger-btn').click();
        expect(toggleSidebar).toHaveBeenCalled();
    });

    it('mobile FAB shows create issue modal', () => {
        container.querySelector('.mobile-fab').click();
        expect(showCreateIssueModal).toHaveBeenCalled();
    });
});

describe('initDocumentsView DOM bindings', () => {
    let container;

    beforeEach(async () => {
        container = document.createElement('div');
        container.innerHTML = `
            <button id="doc-view-list"></button>
            <button id="doc-view-grid"></button>
            <button id="doc-select-btn"></button>
            <input id="doc-search" />
            <select id="doc-sort"><option>Date</option></select>
        `;
        document.body.appendChild(container);

        api.getToken.mockReturnValue(null);
        await domReadyCallback();
    });

    afterEach(() => container.remove());

    it('list view button sets list mode', () => {
        document.getElementById('doc-view-list').click();
        expect(setDocViewMode).toHaveBeenCalledWith('list');
    });

    it('grid view button sets grid mode', () => {
        document.getElementById('doc-view-grid').click();
        expect(setDocViewMode).toHaveBeenCalledWith('grid');
    });

    it('select button enters selection mode', () => {
        document.getElementById('doc-select-btn').click();
        expect(enterSelectionMode).toHaveBeenCalled();
    });

    it('search input triggers debounced search', () => {
        document.getElementById('doc-search').dispatchEvent(new Event('input'));
        expect(debounceDocSearch).toHaveBeenCalled();
    });

    it('sort select triggers filter', () => {
        document.getElementById('doc-sort').dispatchEvent(new Event('change'));
        expect(filterDocuments).toHaveBeenCalled();
    });
});

describe('initDashboardView DOM bindings', () => {
    let container;

    beforeEach(async () => {
        container = document.createElement('div');
        container.innerHTML = `<select id="my-issues-status-filter"><option>All</option></select>`;
        document.body.appendChild(container);

        api.getToken.mockReturnValue(null);
        await domReadyCallback();
    });

    afterEach(() => container.remove());

    it('status filter change triggers filterMyIssues', () => {
        document.getElementById('my-issues-status-filter').dispatchEvent(new Event('change'));
        expect(filterMyIssues).toHaveBeenCalled();
    });
});

describe('initIssuesView DOM bindings', () => {
    let container;

    beforeEach(async () => {
        container = document.createElement('div');
        container.innerHTML = `
            <input id="issue-search" />
            <button id="filter-menu-btn"></button>
            <button id="display-menu-btn"></button>
            <div>
                <button class="multi-select-btn"></button>
                <div id="status-filter-dropdown">
                    <input type="checkbox" />
                    <button class="btn-small">Clear</button>
                </div>
            </div>
            <div>
                <button class="multi-select-btn"></button>
                <div id="priority-filter-dropdown">
                    <input type="checkbox" />
                    <button class="btn-small">Clear</button>
                </div>
            </div>
            <div>
                <button class="multi-select-btn"></button>
                <div id="label-filter-dropdown">
                    <button class="btn-small">Clear</button>
                </div>
            </div>
            <select id="issue-type-filter"><option>All</option></select>
            <select id="assignee-filter"><option>All</option></select>
            <select id="sprint-filter"><option>All</option></select>
            <select id="sort-by-select"><option>Created</option></select>
            <select id="group-by-select"><option>None</option></select>
            <input class="quick-create-input" />
        `;
        document.body.appendChild(container);

        api.getToken.mockReturnValue(null);
        await domReadyCallback();
    });

    afterEach(() => container.remove());

    it('search input triggers debounced search', () => {
        document.getElementById('issue-search').dispatchEvent(new Event('input'));
        expect(debounceSearch).toHaveBeenCalled();
    });

    it('filter menu button toggles filter menu', () => {
        document.getElementById('filter-menu-btn').click();
        expect(toggleFilterMenu).toHaveBeenCalled();
    });

    it('display menu button toggles display menu', () => {
        document.getElementById('display-menu-btn').click();
        expect(toggleDisplayMenu).toHaveBeenCalled();
    });

    it('status multi-select button toggles status dropdown', () => {
        const btns = container.querySelectorAll('.multi-select-btn');
        btns[0].click();
        expect(toggleMultiSelect).toHaveBeenCalledWith('status-filter-dropdown');
    });

    it('status checkbox change triggers updateStatusFilter', () => {
        document.querySelector('#status-filter-dropdown input[type="checkbox"]').dispatchEvent(new Event('change'));
        expect(updateStatusFilter).toHaveBeenCalled();
    });

    it('status clear button triggers clearStatusFilter', () => {
        document.querySelector('#status-filter-dropdown .btn-small').click();
        expect(clearStatusFilter).toHaveBeenCalled();
    });

    it('priority multi-select button toggles priority dropdown', () => {
        const btns = container.querySelectorAll('.multi-select-btn');
        btns[1].click();
        expect(toggleMultiSelect).toHaveBeenCalledWith('priority-filter-dropdown');
    });

    it('priority checkbox triggers updatePriorityFilter', () => {
        document.querySelector('#priority-filter-dropdown input[type="checkbox"]').dispatchEvent(new Event('change'));
        expect(updatePriorityFilter).toHaveBeenCalled();
    });

    it('priority clear button triggers clearPriorityFilter', () => {
        document.querySelector('#priority-filter-dropdown .btn-small').click();
        expect(clearPriorityFilter).toHaveBeenCalled();
    });

    it('label clear button triggers clearLabelFilter', () => {
        document.querySelector('#label-filter-dropdown .btn-small').click();
        expect(clearLabelFilter).toHaveBeenCalled();
    });

    it('type filter change triggers filterIssues', () => {
        document.getElementById('issue-type-filter').dispatchEvent(new Event('change'));
        expect(filterIssues).toHaveBeenCalled();
    });

    it('assignee filter change triggers filterIssues', () => {
        document.getElementById('assignee-filter').dispatchEvent(new Event('change'));
        expect(filterIssues).toHaveBeenCalled();
    });

    it('sprint filter change triggers filterIssues', () => {
        document.getElementById('sprint-filter').dispatchEvent(new Event('change'));
        expect(filterIssues).toHaveBeenCalled();
    });

    it('sort select change triggers loadIssues', () => {
        document.getElementById('sort-by-select').dispatchEvent(new Event('change'));
        expect(loadIssues).toHaveBeenCalled();
    });

    it('group select change triggers updateGroupBy', () => {
        document.getElementById('group-by-select').dispatchEvent(new Event('change'));
        expect(updateGroupBy).toHaveBeenCalled();
    });

    it('quick create input keydown triggers handleQuickCreate', () => {
        container.querySelector('.quick-create-input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        expect(handleQuickCreate).toHaveBeenCalled();
    });
});

describe('initProjectSettings DOM bindings', () => {
    let container;

    beforeEach(async () => {
        container = document.createElement('div');
        container.id = 'project-settings-view';
        container.innerHTML = `
            <button class="settings-tab" data-tab="general">General</button>
            <button class="settings-tab" data-tab="rules">Rules</button>
            <div id="project-settings-tab-general"><button class="btn-primary">Save</button></div>
            <div id="project-settings-tab-rules"><button class="btn-primary">Save</button></div>
            <div id="project-settings-tab-sprint-rituals"><button class="btn-primary">Create</button></div>
            <div id="project-settings-tab-close-rituals"><button class="btn-primary">Create</button></div>
            <div id="project-settings-tab-claim-rituals"><button class="btn-primary">Create</button></div>
        `;
        document.body.appendChild(container);

        api.getToken.mockReturnValue(null);
        await domReadyCallback();
    });

    afterEach(() => container.remove());

    it('settings tab clicks switch tab', () => {
        container.querySelector('[data-tab="rules"]').click();
        expect(switchProjectSettingsTab).toHaveBeenCalledWith('rules');
    });

    it('general save button saves general settings', () => {
        container.querySelector('#project-settings-tab-general .btn-primary').click();
        expect(saveProjectSettingsGeneral).toHaveBeenCalled();
    });

    it('rules save button saves rules settings', () => {
        container.querySelector('#project-settings-tab-rules .btn-primary').click();
        expect(saveProjectSettingsRules).toHaveBeenCalled();
    });

    it('sprint ritual create button shows create modal', () => {
        container.querySelector('#project-settings-tab-sprint-rituals .btn-primary').click();
        expect(showCreateProjectRitualModal).toHaveBeenCalledWith('every_sprint');
    });

    it('close ritual create button shows create modal', () => {
        container.querySelector('#project-settings-tab-close-rituals .btn-primary').click();
        expect(showCreateProjectRitualModal).toHaveBeenCalledWith('ticket_close');
    });

    it('claim ritual create button shows create modal', () => {
        container.querySelector('#project-settings-tab-claim-rituals .btn-primary').click();
        expect(showCreateProjectRitualModal).toHaveBeenCalledWith('ticket_claim');
    });
});

// CHT-2076: Board left the sidebar; Issues and Board both carry a
// List | Board toggle whose links navigate in-app.
describe('Issues layout toggle DOM bindings', () => {
    let container;

    beforeEach(async () => {
        container = document.createElement('div');
        container.innerHTML = `
            <div id="issues-view">
                <nav class="issues-layout-toggle"><a href="/issues" data-view="issues">List</a><a href="/board" data-view="board">Board</a></nav>
            </div>
            <div id="board-view">
                <nav class="issues-layout-toggle"><a href="/issues" data-view="issues">List</a><a href="/board" data-view="board">Board</a></nav>
            </div>
        `;
        document.body.appendChild(container);

        api.getToken.mockReturnValue(null);
        await domReadyCallback();
        navigateTo.mockClear();
    });

    afterEach(() => container.remove());

    it('Board navigates to the board and moves focus to the board view\'s toggle', () => {
        getCurrentView.mockReturnValue('issues');
        container.querySelector('#issues-view a[data-view="board"]').click();
        expect(navigateTo).toHaveBeenCalledWith('board');
        expect(document.activeElement).toBe(container.querySelector('#board-view a[data-view="board"]'));
    });

    it('List navigates back to issues', () => {
        getCurrentView.mockReturnValue('board');
        container.querySelector('#board-view a[data-view="issues"]').click();
        expect(navigateTo).toHaveBeenCalledWith('issues');
    });

    it('the current layout does not navigate again', () => {
        getCurrentView.mockReturnValue('issues');
        container.querySelector('#issues-view a[data-view="issues"]').click();
        expect(navigateTo).not.toHaveBeenCalled();
    });

    it('a modified click is left to the browser', () => {
        getCurrentView.mockReturnValue('issues');
        const link = container.querySelector('#issues-view a[data-view="board"]');
        const event = new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true });
        link.dispatchEvent(event);
        expect(navigateTo).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });
});

describe('initThemeToggle DOM bindings', () => {
    let container;

    beforeEach(async () => {
        container = document.createElement('div');
        container.innerHTML = `<input type="checkbox" id="theme-toggle" />`;
        document.body.appendChild(container);

        api.getToken.mockReturnValue(null);
        await domReadyCallback();
    });

    afterEach(() => {
        container.remove();
        document.body.classList.remove('theme-light');
    });

    it('theme toggle change updates body class and storage', () => {
        const toggle = document.getElementById('theme-toggle');
        toggle.checked = true;
        toggle.dispatchEvent(new Event('change'));
        expect(document.body.classList.contains('theme-light')).toBe(true);
        expect(setTheme).toHaveBeenCalledWith('light');
    });

    it('toggling back to dark removes light class', () => {
        const toggle = document.getElementById('theme-toggle');
        toggle.checked = true;
        toggle.dispatchEvent(new Event('change'));
        toggle.checked = false;
        toggle.dispatchEvent(new Event('change'));
        expect(document.body.classList.contains('theme-light')).toBe(false);
        expect(setTheme).toHaveBeenCalledWith('dark');
    });
});

describe('initIssueLinkHandler DOM bindings', () => {
    it('clicking issue-link anchor navigates to issue', async () => {
        const link = document.createElement('a');
        link.className = 'issue-link';
        link.href = '/issue/CHT-999';
        document.body.appendChild(link);

        api.getToken.mockReturnValue(null);
        await domReadyCallback();

        const { navigateToIssueByIdentifier } = await import('./router.js');
        link.click();
        expect(navigateToIssueByIdentifier).toHaveBeenCalledWith('CHT-999');

        link.remove();
    });

    it.each([['metaKey'], ['ctrlKey'], ['shiftKey']])('leaves a %s click to the browser (CHT-2117)', async (mod) => {
        const link = document.createElement('a');
        link.className = 'issue-link';
        link.href = '/issue/CHT-998';
        document.body.appendChild(link);

        api.getToken.mockReturnValue(null);
        await domReadyCallback();

        const { navigateToIssueByIdentifier } = await import('./router.js');
        navigateToIssueByIdentifier.mockClear();
        const event = new MouseEvent('click', { bubbles: true, cancelable: true, [mod]: true });
        link.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(navigateToIssueByIdentifier).not.toHaveBeenCalled();

        link.remove();
    });

    it.each([
        ['an Alt click', '/issue/CHT-996', { altKey: true }],
        ['a non-main button', '/issue/CHT-996', { button: 1 }],
        ['a link that is not to an issue', 'https://example.com/x', {}],
        ['a malformed escape', '/issue/%E0', {}],
    ])('neither blocks nor routes %s (CHT-2117)', async (_name, href, init) => {
        const link = document.createElement('a');
        link.className = 'issue-link';
        link.setAttribute('href', href);
        document.body.appendChild(link);

        api.getToken.mockReturnValue(null);
        await domReadyCallback();

        const { navigateToIssueByIdentifier } = await import('./router.js');
        navigateToIssueByIdentifier.mockClear();
        const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
        // Keep jsdom from attempting the navigation itself.
        document.addEventListener('click', (ev) => ev.preventDefault(), { once: true });
        link.dispatchEvent(event);
        expect(navigateToIssueByIdentifier).not.toHaveBeenCalled();

        link.remove();
    });

    it('still follows the older #/issue/ form', async () => {
        const link = document.createElement('a');
        link.className = 'issue-link';
        link.href = '#/issue/CHT-997';
        document.body.appendChild(link);

        api.getToken.mockReturnValue(null);
        await domReadyCallback();

        const { navigateToIssueByIdentifier } = await import('./router.js');
        link.click();
        expect(navigateToIssueByIdentifier).toHaveBeenCalledWith('CHT-997');

        link.remove();
    });
});
