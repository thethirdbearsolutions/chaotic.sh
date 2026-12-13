/**
 * Chaotic - Main Application
 */

import { appendPendingRows } from './issue-list.js';
import { api } from './api.js';
import { initEventDelegation, registerActions } from './event-delegation.js';
import { initAttachmentImages } from './attachments.js';
import { focusViewFilter } from './view-filter.js';
import { closeModal, isModalOpen, showToast, closeInlineDropdownsFromEscape, isModalDirty, focusModalFirstField, modalCloseQuestion } from './ui.js';
import { showAuthScreen, logout, initAuth, updateUserInfo } from './auth.js';
import { initApp, showSignedOut } from './init.js';
import { readSnapshot, userIdFromToken, clearSnapshot } from './boot-cache.js';
import { loadDocuments, viewDocument, showCreateDocumentModal, showEditDocumentModal, setDocViewMode, enterSelectionMode, filterDocuments, debounceDocSearch } from './documents.js';
import { loadAgents, showCreateAgentModal } from './agents.js';
import { showCreateIssueModal } from './issue-creation.js';
import { showKeyboardShortcutsHelp } from './keyboard-help.js';
import { showEditIssueModal } from './issue-edit.js';
import {
    toggleMultiSelect,
    updateStatusFilter,
    clearStatusFilter,
    updatePriorityFilter,
    clearPriorityFilter,
    clearLabelFilter,
    clearExcludeLabelFilter,
    updateLabelFilterLabel,
    updateExcludeLabelFilterLabel,
    populateLabelFilter,
    syncFiltersToUrlOnEntry,
    updateFilterChips,
    updateFilterCountBadge,
    loadFiltersFromUrl,
    toggleFilterMenu,
    toggleDisplayMenu,
    closeAllFilterMenus,
    initFilterBar,
    updateSprintFilter,
    loadIssues,
    debounceSearch,
    filterIssues,
    updateGroupBy,
    showCachedIssuesOrSkeleton,
    getSelectedLabels,
    getExcludedLabels,
} from './issues-view.js';
import { loadQueryView, setQueryScope } from './query-view.js';
import { loadInbox, toggleInboxEntryElementExpand, collapseInboxExpand, archiveInboxEntryElement, applyInboxKindFromUrl } from './inbox.js';
import { showCreateEpicModal, loadEpics } from './epics.js';
import { viewEpicByPath, viewEpic } from './epic-detail-view.js';
import { createKeyboardHandler, createModifierKeyHandler, createListNavigationHandler, createDocListNavigationHandler, createBoardNavigationHandler, createInboxNavigationHandler, createSidebarNavigationHandler, createSimpleListNavigationHandler, isAnyDetailViewActive, focusMainContent } from './keyboard.js';
import { showInlineDropdown, isInlineDropdownOpen } from './inline-dropdown.js';
import { isQuoteTooltipVisible } from './quote-comment.js';
import { initSelectPickers, openSelectPicker } from './select-picker.js';
import './revisions.js';
import {
    toggleTeamDropdown,
    toggleUserDropdown,
    showInviteModal,
    showCreateTeamModal,
    showEditTeamModal,
} from './teams.js';
import { loadPeople, viewPerson } from './people.js';
import {
    getProjects,
    loadProjects,
    renderProjects,
    viewProjectSettings,
    clearProjectSettingsState,
    showCreateProjectModal,
    switchProjectSettingsTab,
    saveProjectSettingsGeneral,
    saveProjectSettingsRules,
    showCreateProjectRitualModal,
    chooseAllProjects,
    syncProjectSwitcher,
    adoptProjectFromHistory,
    PROJECT_SWITCHER_ID,
} from './projects.js';
import { getProjectFromUrl } from './url-helpers.js';
import { resetOnboarding } from './onboarding.js';
import {
    loadSprints,
    viewSprint,
    viewSprintByPath,
} from './sprints.js';
import {
    loadRitualsView,
} from './rituals-view.js';
import { loadApiKeys, showCreateApiKeyModal } from './api-keys.js';
import { loadConnections } from './connected-apps.js';
import { loadPushDevices } from './push-devices.js';
import {
    setCommands as setCommandPaletteCommands,
    setIssueOpener as setCommandPaletteIssueOpener,
    open as openCommandPalette,
    close as closeCommandPalette,
    isOpen as isCommandPaletteOpen,
} from './command-palette.js';
import { loadMyIssues, loadDashboardActivity, loadSprintStatus, filterMyIssues, getSelectedMyIssueIndex, setSelectedMyIssueIndex } from './dashboard.js';
import { loadBoard } from './board.js';
import { viewIssueByPath, viewIssue, abandonIssueLoad } from './issue-detail-view.js';
import { viewChannel, abandonChannelLoad } from './channel-view.js';
import { viewLogbook, abandonLogbookLoad } from './logbook.js';
import {
    getCurrentView,
    getSelectedIssueIndex,
    setSelectedIssueIndex,
    getSelectedDocIndex,
    setSelectedDocIndex,
    getSelectedBoardIndex,
    setSelectedBoardIndex,
    getSelectedInboxIndex,
    setSelectedInboxIndex,
    getSelectedSprintIndex,
    setSelectedSprintIndex,
    getSelectedEpicIndex,
    setSelectedEpicIndex,
    setCurrentUser,
    getCurrentProject,
    setCurrentProject,
    setCurrentDetailIssue,
    setCurrentDetailSprints,
    subscribe,
} from './state.js';
import { initIssueTooltip, hideTooltip } from './issue-tooltip.js';
import {
    navigateTo,
    navigateToIssueByIdentifier,
    navigateToEpicByIdentifier,
    configureRouter,
    registerViews,
    primeRoute,
    syncNavHref,
    syncAllNavHrefs,
} from './router.js';
import { registerWsHandlers } from './ws-handlers.js';
import { toggleSidebar, closeSidebar } from './sidebar.js';
import { handleQuickCreate } from './quick-create.js';
import { getTheme, setTheme } from './storage.js';

// Mobile sidebar toggle, closeSidebar, focus trap moved to sidebar.js (CHT-1046)

// Configure router (CHT-782)
configureRouter({
    beforeScrollRestore: appendPendingRows,
    beforeNavigate: () => {
        abandonIssueLoad();
        abandonChannelLoad();
        abandonLogbookLoad();
        clearProjectSettingsState();
        setCurrentDetailIssue(null);
        setCurrentDetailSprints(null);
        closeSidebar();
        hideTooltip();
        // The switcher shows the shared scope again: a Query that showed its
        // own, or a scope change abandoned mid-run, leaves no trace (PR #543
        // review I1). Query re-shows its own scope when it loads.
        syncProjectSwitcher();
    },
    detailRoute: (parts) => {
        // A ticket's or document's comments as a chat (CHT-2251).
        if ((parts[0] === 'issue' || parts[0] === 'document') && parts[1] && parts[2] === 'chat') {
            return viewChannel(parts[0], decodeURIComponent(parts[1]), { push: false }) || true;
        }
        if (parts[0] === 'epic' && parts[1]) {
            viewEpicByPath(parts[1]);
            return true;
        }
        if (parts[0] === 'issue' && parts[1]) {
            // The load's promise, so Back/Forward to this entry restore
            // the scroll once it has painted (CHT-2205).
            return viewIssueByPath(parts[1]) || true;
        }
        if (parts[0] === 'issues' && parts[1]) {
            // CHT-1182: alias /issues/<id> to canonical /issue/<id> — rewrite
            // the URL only once the issue actually renders, preserving the
            // query string; unknown ids keep the typed URL
            const identifier = parts[1];
            const search = window.location.search;
            Promise.resolve(viewIssueByPath(identifier)).then((ok) => {
                if (ok) history.replaceState({ view: 'issue', identifier }, '', `/issue/${identifier}${search}`);
            });
            return true;
        }
        if (parts[0] === 'document' && parts[1]) {
            viewDocumentByPath(parts[1]);
            return true;
        }
        if (parts[0] === 'sprint' && parts[1]) {
            viewSprintByPath(parts[1]);
            return true;
        }
        // Someone's logbook (CHT-2252).
        if (parts[0] === 'people' && parts[1] && parts[2] === 'logbook') {
            viewLogbook(decodeURIComponent(parts[1]), { push: false });
            return true;
        }
        if (parts[0] === 'people' && parts[1]) {
            viewPerson(decodeURIComponent(parts[1]), false);
            return true;
        }
        if (parts[0] === 'projects' && parts[1] && parts[2] === 'settings') {
            const tab = new URLSearchParams(window.location.search).get('tab') || undefined;
            viewProjectSettings(decodeURIComponent(parts[1]), { tab, replace: true });
            return true;
        }
        return false;
    },
    detailPopstate: (state) => {
        if (state.channel) return viewChannel(state.channel.kind, state.channel.ref, { push: false }) || true;
        if (state.epicId) { viewEpic(state.epicId, false); return true; }
        // The promise, so the router restores the scroll once the issue
        // has painted, not onto the page it is replacing (CHT-2205).
        if (state.issueId) return viewIssue(state.issueId, false) || true;
        if (state.identifier) return viewIssueByPath(state.identifier) || true;
        if (state.documentId) { viewDocument(state.documentId, false); return true; }
        if (state.sprintId) { viewSprint(state.sprintId, false); return true; }
        // The promise: the router restores the scroll once it has painted (CHT-2205).
        if (state.logbook) return viewLogbook(state.logbook, { push: false }) || true;
        if (state.personId) { viewPerson(state.personId, false); return true; }
        if (state.settingsProjectId) {
            viewProjectSettings(state.settingsProjectId, { tab: state.tab, replace: true });
            return true;
        }
        return false;
    },
    restoreProject: ({ fromHistory = false } = {}) => {
        const urlProject = getProjectFromUrl();
        // Unchanged: setting it again would re-run every project
        // subscriber (the issues view clears its filters), on each Back.
        if (urlProject === getCurrentProject()) return;
        if (urlProject && getProjects().some(p => p.id === urlProject)) {
            if (fromHistory) adoptProjectFromHistory(urlProject);
            else setCurrentProject(urlProject);
        }
    },
    // A link to an issue opens it at its top (CHT-2205).
    issueNavigate: (identifier) => viewIssueByPath(identifier, { scrollToTop: true }),
    epicNavigate: (identifier) => viewEpicByPath(identifier),
});

// Counts entries to the Issues view, so an entry's late option load can
// tell it has been superseded (CHT-1784).
let issuesViewEntry = 0;

registerViews({
    'my-issues': () => {
        loadSprintStatus();
        loadMyIssues();
        loadDashboardActivity();
    },
    'inbox': () => {
        // /approvals lands here with ?kind=approvals (CHT-2032).
        applyInboxKindFromUrl();
        loadInbox({ focusFirst: true });
    },
    'issues': () => {
        // Load filters from URL if present
        loadFiltersFromUrl();
        // Replace the previous project/view's rows synchronously, before the
        // async label/sprint filter population below (CHT-1211 item 8):
        // with the rows this view showed last time when the store has them,
        // so Back and switching views paint at once (CHT-1894), else the
        // skeleton. loadIssues() below refreshes them.
        showCachedIssuesOrSkeleton();
        // Initialize filter bar chips and badge
        initFilterBar();
        // The label and sprint options load beside the issues. The issues
        // wait for them only when the address filters by a label or a
        // sprint, or a sprint is already picked: the request is built from
        // those options then. Otherwise the wait was a round trip on every
        // entry to the view, boot included (CHT-1971).
        const urlParams = new URLSearchParams(window.location.search);
        const labelIds = urlParams.getAll('label');
        const excludeLabelIds = urlParams.getAll('exclude_label');
        const urlSprint = urlParams.get('sprint');
        // Checked labels count even with none in the address: Back from
        // Board keeps this view's query string, and the dropdown keeps its
        // checks until populateLabelFilter() rebuilds it (PR #506 review I1).
        const needsOptions = labelIds.length > 0 || excludeLabelIds.length > 0 || !!urlSprint
            || !!document.getElementById('sprint-filter')?.value
            || getSelectedLabels().length > 0 || getExcludedLabels().length > 0;
        if (!needsOptions) loadIssues();
        const labelsReady = populateLabelFilter().then((loaded) => {
            // Re-apply label filter from URL after options are loaded
            if (labelIds.length > 0) {
                const dropdown = document.getElementById('label-filter-dropdown');
                if (dropdown) {
                    const checkboxes = dropdown.querySelectorAll('input[type="checkbox"]');
                    checkboxes.forEach(cb => {
                        cb.checked = labelIds.includes(cb.value);
                    });
                    updateLabelFilterLabel();
                }
            }
            if (excludeLabelIds.length > 0) {
                const dropdown = document.getElementById('exclude-label-filter-dropdown');
                if (dropdown) {
                    const checkboxes = dropdown.querySelectorAll('input[type="checkbox"]');
                    checkboxes.forEach(cb => {
                        cb.checked = excludeLabelIds.includes(cb.value);
                    });
                    updateExcludeLabelFilterLabel();
                }
            }
            return loaded;
        });
        // Update sprint filter based on selected project
        const sprintsReady = updateSprintFilter().then(() => {
            // Re-apply sprint filter from URL after options are loaded
            if (urlSprint) {
                const sprintFilter = document.getElementById('sprint-filter');
                if (sprintFilter) sprintFilter.value = urlSprint;
            }
        });
        // Once the options are in, the address gets every filter the
        // controls hold, not just the ?project= the router kept, so a reload
        // or a copied link keeps them (CHT-1784). Not after a later entry
        // or a move to another view: it would write a stale list's filters.
        const entry = ++issuesViewEntry;
        const optionsReady = Promise.allSettled([labelsReady, sprintsReady]).then(([labels, sprints]) => {
            if (labels.status === 'rejected') console.error('Failed to populate label filter:', labels.reason);
            if (sprints.status === 'rejected') console.error('Failed to update sprint filter:', sprints.reason);
            if (entry !== issuesViewEntry || getCurrentView() !== 'issues') return;
            // The chips and the Filter count were drawn before the label
            // options existed, so label filters read from the address had
            // no chip: redraw them now the names are known (CHT-1784).
            updateFilterChips();
            updateFilterCountBadge();
            syncFiltersToUrlOnEntry({
                labelsLoaded: labels.status === 'fulfilled' && labels.value === true,
                urlSprint,
            });
        });
        // A failed option load still loads the issues (review I2).
        if (needsOptions) optionsReady.then(() => loadIssues());
    },
    'query': () => {
        loadQueryView();
    },
    // Entering a view paints what it showed last time, then refreshes
    // (CHT-1973).
    'epics': () => {
        loadEpics({ fromMemory: true });
    },
    'board': () => {
        loadBoard({ fromMemory: true });
    },
    'projects': () => {
        // The team's projects are in memory from boot: paint them at once,
        // then refresh (CHT-1973).
        renderProjects();
        loadProjects().then(renderProjects);
    },
    'sprints': () => {
        loadSprints({ fromMemory: true });
    },
    'rituals': () => {
        loadRitualsView();
    },
    'documents': () => {
        loadDocuments(null, null, { fromMemory: true });
    },
    'people': loadPeople,
    'settings': () => {
        loadApiKeys();
        loadConnections();
        loadPushDevices();
        loadAgents();
    },
});

/**
 * Initialize modal event listeners (CHT-1057)
 * Replaces inline onclick handlers on the modal overlay and close button.
 */
function initModal() {
    const overlay = document.getElementById('modal-overlay');
    if (overlay) {
        // Close modal only when clicking outside the modal box (CHT-1117)
        // Uses closest() check instead of stopPropagation (CHT-1121)
        overlay.addEventListener('click', (e) => {
            if (!e.target.closest('.modal')) closeModal();
        });
    }
    const closeBtn = document.querySelector('.modal-close');
    if (closeBtn) closeBtn.addEventListener('click', () => closeModal());
}

// initActionButtons removed (CHT-1120) — all actions now use event delegation via registerActions()

/**
 * Initialize project settings view event listeners (CHT-1057)
 * Replaces inline onclick handlers on tabs, save buttons, and ritual create buttons.
 */
function initProjectSettings() {
    const view = document.getElementById('project-settings-view');
    if (!view) return;

    // Settings tabs
    view.querySelectorAll('.settings-tab[data-tab]').forEach(tab => {
        tab.addEventListener('click', () => switchProjectSettingsTab(tab.dataset.tab));
    });

    // Save buttons
    const generalSave = view.querySelector('#project-settings-tab-general .btn-primary');
    if (generalSave) generalSave.addEventListener('click', () => saveProjectSettingsGeneral());

    const rulesSave = view.querySelector('#project-settings-tab-rules .btn-primary');
    if (rulesSave) rulesSave.addEventListener('click', () => saveProjectSettingsRules());

    // Create ritual buttons — use the tab ID to determine trigger type
    const ritualTabMap = {
        'project-settings-tab-sprint-rituals': 'every_sprint',
        'project-settings-tab-close-rituals': 'ticket_close',
        'project-settings-tab-claim-rituals': 'ticket_claim',
    };
    Object.entries(ritualTabMap).forEach(([tabId, trigger]) => {
        const btn = view.querySelector(`#${tabId} .btn-primary`);
        if (btn) btn.addEventListener('click', () => showCreateProjectRitualModal(trigger));
    });
}

/**
 * Initialize documents view event listeners (CHT-1057)
 */
function initDocumentsView() {
    const docListBtn = document.getElementById('doc-view-list');
    if (docListBtn) docListBtn.addEventListener('click', () => setDocViewMode('list'));

    const docGridBtn = document.getElementById('doc-view-grid');
    if (docGridBtn) docGridBtn.addEventListener('click', () => setDocViewMode('grid'));

    const docSelectBtn = document.getElementById('doc-select-btn');
    if (docSelectBtn) docSelectBtn.addEventListener('click', () => enterSelectionMode());

    const docSearch = document.getElementById('doc-search');
    if (docSearch) docSearch.addEventListener('input', () => debounceDocSearch());

    const docSort = document.getElementById('doc-sort');
    if (docSort) docSort.addEventListener('change', () => filterDocuments());
}

/**
 * Initialize dashboard view event listeners (CHT-1057)
 */
function initDashboardView() {
    const statusFilter = document.getElementById('my-issues-status-filter');
    if (statusFilter) statusFilter.addEventListener('change', () => filterMyIssues());
}

/**
 * Initialize issues view event listeners (CHT-1057)
 * Handles search, filter buttons, filter dropdowns, select changes, and quick-create.
 */
function initIssuesView() {
    const search = document.getElementById('issue-search');
    if (search) search.addEventListener('input', () => debounceSearch());

    // Filter & display menu buttons
    const filterMenuBtn = document.getElementById('filter-menu-btn');
    if (filterMenuBtn) filterMenuBtn.addEventListener('click', () => toggleFilterMenu());

    const displayMenuBtn = document.getElementById('display-menu-btn');
    if (displayMenuBtn) displayMenuBtn.addEventListener('click', () => toggleDisplayMenu());

    // Multi-select toggle buttons (status, priority, label)
    document.querySelectorAll('.multi-select-btn').forEach(btn => {
        const wrapper = btn.parentElement;
        if (wrapper?.querySelector('#status-filter-dropdown')) {
            btn.addEventListener('click', () => toggleMultiSelect('status-filter-dropdown'));
        } else if (wrapper?.querySelector('#priority-filter-dropdown')) {
            btn.addEventListener('click', () => toggleMultiSelect('priority-filter-dropdown'));
        } else if (wrapper?.querySelector('#label-filter-dropdown')) {
            btn.addEventListener('click', () => toggleMultiSelect('label-filter-dropdown'));
        } else if (wrapper?.querySelector('#exclude-label-filter-dropdown')) {
            btn.addEventListener('click', () => toggleMultiSelect('exclude-label-filter-dropdown'));
        }
    });

    // Status filter checkboxes
    const statusDropdown = document.getElementById('status-filter-dropdown');
    if (statusDropdown) {
        statusDropdown.querySelectorAll('input[type="checkbox"]').forEach(cb => {
            cb.addEventListener('change', () => updateStatusFilter());
        });
        const clearBtn = statusDropdown.querySelector('.btn-small');
        if (clearBtn) clearBtn.addEventListener('click', () => clearStatusFilter());
    }

    // Priority filter checkboxes
    const priorityDropdown = document.getElementById('priority-filter-dropdown');
    if (priorityDropdown) {
        priorityDropdown.querySelectorAll('input[type="checkbox"]').forEach(cb => {
            cb.addEventListener('change', () => updatePriorityFilter());
        });
        const clearBtn = priorityDropdown.querySelector('.btn-small');
        if (clearBtn) clearBtn.addEventListener('click', () => clearPriorityFilter());
    }

    // Label filter clear button
    const labelDropdown = document.getElementById('label-filter-dropdown');
    if (labelDropdown) {
        const clearBtn = labelDropdown.querySelector('.btn-small');
        if (clearBtn) clearBtn.addEventListener('click', () => clearLabelFilter());
    }

    // Exclude-label filter clear button
    const excludeLabelDropdown = document.getElementById('exclude-label-filter-dropdown');
    if (excludeLabelDropdown) {
        const clearBtn = excludeLabelDropdown.querySelector('.btn-small');
        if (clearBtn) clearBtn.addEventListener('click', () => clearExcludeLabelFilter());
    }

    // Simple select filters
    const typeFilter = document.getElementById('issue-type-filter');
    if (typeFilter) typeFilter.addEventListener('change', () => filterIssues());

    const assigneeFilter = document.getElementById('assignee-filter');
    if (assigneeFilter) assigneeFilter.addEventListener('change', () => filterIssues());

    const sprintFilter = document.getElementById('sprint-filter');
    if (sprintFilter) sprintFilter.addEventListener('change', () => filterIssues());

    const sortSelect = document.getElementById('sort-by-select');
    if (sortSelect) sortSelect.addEventListener('change', () => loadIssues());

    const groupSelect = document.getElementById('group-by-select');
    if (groupSelect) groupSelect.addEventListener('change', () => updateGroupBy());

    // Quick create input
    const quickCreate = document.querySelector('.quick-create-input');
    if (quickCreate) quickCreate.addEventListener('keydown', (e) => handleQuickCreate(e));
}

/**
 * Keep a view link's href carrying the current project (CHT-1205), so a
 * new tab, a middle click or a copied link opens what a plain click does.
 * Synced at startup and on each project change, and again just before the
 * browser can use it (hover, focus, pointer or touch press, context menu),
 * which covers a change this tab did not see.
 */
function watchNavHref(link) {
    syncNavHref(link);
    for (const type of ['mouseenter', 'focus', 'pointerdown', 'contextmenu']) {
        link.addEventListener(type, () => syncNavHref(link), { passive: true });
    }
}

/**
 * Initialize sidebar/nav event listeners (CHT-1057)
 * Replaces inline onclick handlers on sidebar, nav, and mobile header elements.
 */
function initSidebarNav() {
    subscribe((key) => { if (key === 'currentProject') syncAllNavHrefs(); });

    // Team selector dropdown
    const teamSelector = document.querySelector('.team-selector');
    if (teamSelector) teamSelector.addEventListener('click', () => toggleTeamDropdown());

    // Sidebar create issue button
    const createBtn = document.querySelector('.sidebar-create-btn');
    if (createBtn) createBtn.addEventListener('click', () => showCreateIssueModal());

    // Navigation items — use data-view attribute (CHT-1183: real hrefs;
    // let modified clicks fall through to the browser for new-tab behavior)
    document.querySelectorAll('.sidebar-nav .nav-item[data-view]').forEach(item => {
        watchNavHref(item);
        item.addEventListener('click', (e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            navigateTo(item.dataset.view);
            // Leave the sidebar so j/k drive the new view at once (CHT-1959).
            // Only for a pointer click: Enter on a focused link (detail 0)
            // keeps focus in the sidebar for arrow roving (CHT-1289); j/k
            // from there still reach the list through yieldsToSidebar.
            if (e.detail > 0) focusMainContent();
        });
    });

    // Issues List | Board toggle (CHT-2076). Board left the sidebar; both
    // layouts carry the toggle. Focus follows to the same toggle in the
    // view it opened, since the one clicked is now hidden.
    document.querySelectorAll('.issues-layout-toggle a[data-view]').forEach(link => {
        watchNavHref(link);
        link.addEventListener('click', (e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            const view = link.dataset.view;
            if (getCurrentView() !== view) navigateTo(view);
            document.querySelector(`#${view}-view .issues-layout-toggle a[data-view="${view}"]`)?.focus();
        });
    });

    // User menu dropdown
    const userMenu = document.querySelector('.user-menu');
    if (userMenu) userMenu.addEventListener('click', () => toggleUserDropdown());

    // Sidebar backdrop (close on click)
    const backdrop = document.querySelector('.sidebar-backdrop');
    if (backdrop) backdrop.addEventListener('click', () => closeSidebar());

    // Mobile hamburger button
    const hamburger = document.getElementById('hamburger-btn');
    if (hamburger) hamburger.addEventListener('click', () => toggleSidebar());

    // Mobile FAB (create issue)
    const fab = document.querySelector('.mobile-fab');
    if (fab) fab.addEventListener('click', () => showCreateIssueModal());
}

/**
 * The sidebar switcher picked a project, or '' for all of them (CHT-2058).
 * Query keeps its scope in its own URL, so it changes the scope there and
 * follows on success; every other view follows currentProject.
 */
export function switchProject(projectId) {
    // On a phone the switcher is in the drawer: close it to show the result.
    closeSidebar();
    // A detail page keeps the list's view name. Go back to that list, so the
    // switch shows (and Query does not push its URL under the detail page,
    // PR #543 review I3).
    if (isAnyDetailViewActive()) navigateTo(getCurrentView());
    if (getCurrentView() === 'query') {
        setQueryScope(projectId);
    } else if (projectId) {
        setCurrentProject(projectId);
    } else {
        chooseAllProjects();
    }
}

/**
 * P: open the project switcher. Focus goes back to where it was, not to
 * the switcher button, whose single-key guard would swallow the next
 * shortcut (PR #543 review I4).
 */
export function openProjectSwitcher() {
    return openSelectPicker(document.getElementById(PROJECT_SWITCHER_ID), { returnFocus: true });
}

// Register shared delegated actions (CHT-1120: migrated from initActionButtons)
registerActions({
    'navigate-to': (_event, data) => {
        navigateTo(data.view);
    },
    'switch-project': (event, _data, target) => {
        if (event.type !== 'change') return;
        switchProject(target.value);
    },
    'showCreateIssueModal': () => showCreateIssueModal(),
    'showCreateEpicModal': () => showCreateEpicModal(),
    'retry-load-epics': () => loadEpics(),
    'showCreateProjectModal': () => showCreateProjectModal(),
    'showCreateDocumentModal': () => showCreateDocumentModal(),
    'showCreateTeamModal': () => showCreateTeamModal(),
    'showEditTeamModal': () => showEditTeamModal(),
    'showInviteModal': () => showInviteModal(),
    'showCreateApiKeyModal': () => showCreateApiKeyModal(),
    'showCreateAgentModal': () => showCreateAgentModal(),
    'resetOnboarding': () => resetOnboarding(),
    'logout': () => logout(),
    'navigateToProjects': () => navigateTo('projects'),
});

/**
 * Resolve the current user for a stored token and boot into the app, or
 * show the auth screen if there's no token / the token is invalid.
 *
 * CHT-1224: previously ANY getMe() failure — including a transient network
 * blip during page load, not just a real 401 — cleared the stored token and
 * booted the user to the login screen with zero explanation. Only a real
 * auth failure (401/403) should log the user out; a network/5xx failure
 * must retain the token and let the user retry, per api.js's isNetworkError
 * distinction.
 */
async function bootApp() {
    if (!api.getToken()) {
        // An /invite/ link opens on the invitation, not the sign-in form
        // (CHT-1265).
        await showSignedOut();
        return;
    }
    // The teams are asked for beside /auth/me, not after it: the two are
    // independent, and in series they were a round trip of every boot.
    // The routed view's shell shows at once, not the page HTML's
    // Dashboard (CHT-1971).
    primeRoute();
    const teamsRequest = api.getMyTeams();
    teamsRequest.catch(() => {}); // a 401 is reported by /auth/me below
    const meRequest = api.getMe();
    // What this user saw last time (CHT-1972), read while /auth/me and
    // /teams are in flight. With it, the app paints at once and those
    // requests confirm the session and refresh behind the paint.
    const snapshot = await readSnapshot(userIdFromToken(api.getToken()));
    if (snapshot) {
        meRequest.then((user) => {
            setCurrentUser(user);
            updateUserInfo();
        }, async (e) => {
            if (e?.status === 401 || e?.status === 403) {
                // The session ended: drop what was painted from the cache
                // and boot again, signed out.
                api.logout();
                await clearSnapshot();
                window.location.reload();
                return;
            }
            console.error('Failed to confirm the session on boot:', e);
            // What shows is the saved copy; say so (PR #517 review M3).
            showToast('Showing saved data — check your connection and reload', 'error');
        });
        setCurrentUser(snapshot.user);
        await initApp({ teamsRequest, snapshot });
        return;
    }
    try {
        const user = await meRequest;
        setCurrentUser(user);
        await initApp({ teamsRequest });
    } catch (e) {
        if (e?.status === 401 || e?.status === 403) {
            api.logout();
            await showSignedOut();
            return;
        }
        console.error('Failed to load current user on boot:', e);
        showAuthScreen();
        showToast('Failed to load your session — check your connection and retry', 'error');
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    initEventDelegation();
    initAttachmentImages();
    initAuth();
    initSidebarNav();
    initModal();
    initDashboardView();
    initIssuesView();
    initProjectSettings();
    initDocumentsView();
    initThemeToggle();
    initSelectPickers();
    document.querySelector(`[data-picker-for="${PROJECT_SWITCHER_ID}"]`)?.setAttribute('aria-keyshortcuts', 'P');
    initIssueLinkHandler();
    initIssueTooltip({ api });
    registerWsHandlers();
    await bootApp();
});

function initThemeToggle() {
    const toggle = document.getElementById('theme-toggle');
    if (!toggle) return;
    const useLight = getTheme() === 'light';
    document.body.classList.toggle('theme-light', useLight);
    toggle.checked = useLight;

    toggle.addEventListener('change', () => {
        const isLight = toggle.checked;
        document.body.classList.toggle('theme-light', isLight);
        setTheme(isLight ? 'light' : 'dark');
    });
}

function initIssueLinkHandler() {
    // Handle clicks on issue-link anchors created by convertIssueReferencesToMarkdown
    document.addEventListener('click', (e) => {
        const target = e.target.closest('a.issue-link');
        if (!target) return;
        // A modified click (Cmd/Ctrl/Shift, middle button) is the browser's:
        // new tab or window. This used to preventDefault every click, so
        // Cmd+click on an issue reference did nothing at all (CHT-2117).
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        const href = target.getAttribute('href') || '';
        // `/issue/X` since CHT-2117. The older `#/issue/X` form is only
        // reachable from hand-written HTML now, and still works.
        const match = href.match(/^(?:#)?\/issue\/([^/?#]+)$/);
        if (!match) return;
        let identifier;
        try { identifier = decodeURIComponent(match[1]); } catch { return; }
        e.preventDefault();
        navigateToIssueByIdentifier(identifier);
    });
}

// initApp extracted to init.js (CHT-1093) to break circular deps


// viewDocumentByPath helper (used by router detail route config)
async function viewDocumentByPath(docId) {
    try {
        await viewDocument(docId, false);
    } catch {
        navigateTo('documents', false);
    }
}

// getMemberHandle, setupMentionAutocomplete moved to mention-autocomplete.js (CHT-1044)


// isAnyDetailViewActive (keyboard.js): detail views hide the list via CSS
// but leave currentView and the list DOM intact, so the list/board/inbox nav
// handlers need an explicit "a detail view is overlaying me" check (CHT-1215).

// List navigation handlers registered BEFORE global shortcuts so
// stopImmediatePropagation can block conflicts (e.g. 'p' = priority, not projects)
document.addEventListener('keydown', createListNavigationHandler({
    getCurrentView,
    getSelectedIndex: getSelectedIssueIndex,
    setSelectedIndex: setSelectedIssueIndex,
    viewIssue,
    showEditIssueModal,
    showInlineDropdown,
    isInlineDropdownOpen,
    isModalOpen,
    isCommandPaletteOpen,
    isDetailViewActive: isAnyDetailViewActive,
    // The list paints its first rows at once and appends the rest in
    // chunks (CHT-1897); a key reads the whole list.
    beforeNavigate: appendPendingRows,
}));

// j/k/Enter/e list navigation for documents
document.addEventListener('keydown', createDocListNavigationHandler({
    getCurrentView,
    getSelectedIndex: getSelectedDocIndex,
    setSelectedIndex: setSelectedDocIndex,
    viewDocument,
    showEditDocumentModal,
    isModalOpen,
    isCommandPaletteOpen,
    isDetailViewActive: isAnyDetailViewActive,
}));

// j/k/Enter card navigation for the Board (CHT-1215)
document.addEventListener('keydown', createBoardNavigationHandler({
    getCurrentView,
    getSelectedIndex: getSelectedBoardIndex,
    setSelectedIndex: setSelectedBoardIndex,
    viewIssue,
    isModalOpen,
    isCommandPaletteOpen,
    isDetailViewActive: isAnyDetailViewActive,
}));

// j/k/Enter list navigation for the Inbox (CHT-1250)
document.addEventListener('keydown', createInboxNavigationHandler({
    getCurrentView,
    getSelectedIndex: getSelectedInboxIndex,
    setSelectedIndex: setSelectedInboxIndex,
    toggleInboxExpand: toggleInboxEntryElementExpand,
    collapseInboxExpand,
    archiveInboxEntry: archiveInboxEntryElement,
    isInlineDropdownOpen,
    // What the global handler's Escape closes ahead of the list (PR #260
    // review finding 4): the mobile sidebar drawer and the header dropdowns.
    isEscapeLayerAbove: () => document.body.classList.contains('sidebar-open')
        || ['team-dropdown', 'user-dropdown'].some(id => {
            const el = document.getElementById(id);
            return !!el && !el.classList.contains('hidden');
        }),
    isModalOpen,
    isCommandPaletteOpen,
    // CHT-1513: "Open" shows the issue/document detail over the inbox
    // without changing currentView; the handler must go quiet behind it.
    isDetailViewActive: isAnyDetailViewActive,
}));

// ArrowUp/Down/Home/End roving focus through the sidebar nav links (CHT-1289).
// Self-scopes to when a .nav-item is focused, so no view/modal/input guards.
document.addEventListener('keydown', createSidebarNavigationHandler());

// j/k/arrows/Enter/Escape list nav for the Sprints and Epics views (CHT-1291).
// Sprints nav covers the always-visible NOW/NEXT cards (completed sprints live
// behind a <details> disclosure and are intentionally out of the cursor).
document.addEventListener('keydown', createSimpleListNavigationHandler({
    view: 'sprints',
    selector: '#sprints-list .sprint-card',
    open: (el) => { if (el.dataset.sprintId) viewSprint(el.dataset.sprintId); },
    getCurrentView,
    getSelectedIndex: getSelectedSprintIndex,
    setSelectedIndex: setSelectedSprintIndex,
    isModalOpen,
    isCommandPaletteOpen,
    isDetailViewActive: isAnyDetailViewActive,
}));
document.addEventListener('keydown', createSimpleListNavigationHandler({
    view: 'epics',
    selector: '#epics-list .epic-row',
    // navigateToEpicByIdentifier (not viewEpicByPath) so keyboard-Enter matches
    // the row click: saves scroll + pushes /epic/<id> history (CHT-1291 review).
    open: (el) => { if (el.dataset.identifier) navigateToEpicByIdentifier(el.dataset.identifier); },
    getCurrentView,
    getSelectedIndex: getSelectedEpicIndex,
    setSelectedIndex: setSelectedEpicIndex,
    isModalOpen,
    isCommandPaletteOpen,
    isDetailViewActive: isAnyDetailViewActive,
}));
// j/k/arrows/Enter/Escape through Assigned to me on the Dashboard (CHT-1963).
// Enter opens the row the way its title link does, so the detail view's
// prev/next follows this list.
document.addEventListener('keydown', createSimpleListNavigationHandler({
    view: 'my-issues',
    selector: '#my-issues-list .issue-row',
    open: (el) => el.querySelector('.issue-title')?.click(),
    getCurrentView,
    getSelectedIndex: getSelectedMyIssueIndex,
    setSelectedIndex: setSelectedMyIssueIndex,
    isInlineDropdownOpen,
    isModalOpen,
    isCommandPaletteOpen,
    isDetailViewActive: isAnyDetailViewActive,
}));

/**
 * `/` and the palette's Search Issues: show the Issues view and focus its
 * search box in the same tick, so the keys typed right after land in it
 * (CHT-1873). The view swaps without a View Transition, whose deferred
 * callback would leave the box hidden, and so unfocusable, here.
 */
function focusIssueSearch() {
    // A screen that filters its own rows takes / for that (CHT-2096).
    if (focusViewFilter(getCurrentView())) return;
    navigateTo('issues', true, { transition: false });
    document.getElementById('issue-search')?.focus();
}

/** True while a menu Escape should close first is open (CHT-1873). */
function isAnyMenuOpen() {
    const shown = (id) => {
        const el = document.getElementById(id);
        return !!el && !el.classList.contains('hidden');
    };
    return shown('team-dropdown') || shown('user-dropdown')
        || shown('filter-menu-dropdown') || shown('display-menu-dropdown')
        || !!document.querySelector('#issue-detail-view details.related-add[open]')
        || isQuoteTooltipVisible();
}

// Keyboard shortcuts (logic in keyboard.js)
document.addEventListener('keydown', createKeyboardHandler({
    closeModal,
    closeSidebar,
    navigateTo,
    openProjectSwitcher,
    showCreateIssueModal,
    showKeyboardShortcutsHelp,
    isModalOpen,
    focusSearch: focusIssueSearch,
    // CHT-1231: an open field picker is the topmost layer for Escape, and
    // a field in a clean modal closes it instead of just blurring.
    isInlineDropdownOpen,
    closeInlineDropdowns: closeInlineDropdownsFromEscape,
    isModalDirty,
    focusModalField: focusModalFirstField,
    // CHT-1488: a native confirm, as the description editor uses (CHT-1214),
    // saying what closing loses and what the dialog keeps as a draft.
    confirmDiscardModal: () => window.confirm(modalCloseQuestion()),
    closeDropdowns: () => {
        document.getElementById('team-dropdown').classList.add('hidden');
        document.getElementById('user-dropdown').classList.add('hidden');
        closeAllFilterMenus();
    },
    // CHT-1215: lets bare 'p'/'c' defer to the issue detail view's own
    // Priority/focus-comment-box actions instead of Projects/Create Issue.
    isDetailViewActive: () => !document.getElementById('issue-detail-view')?.classList.contains('hidden'),
    // CHT-1873: Escape on issue detail goes back, as the Back button does,
    // once no menu is left for it to close.
    isMenuOpen: isAnyMenuOpen,
    leaveDetailView: () => document.querySelector('#issue-detail-view .back-link')?.click(),
}));

// ============================================
// COMMAND PALETTE (logic in command-palette.js)
// ============================================

// Initialize command palette with available commands
// Typing an issue key in the palette opens it (CHT-2207).
setCommandPaletteIssueOpener(
    (identifier) => navigateToIssueByIdentifier(identifier),
    (key) => getProjects().some(p => typeof p.key === 'string' && p.key.toUpperCase() === key),
);
setCommandPaletteCommands([
    // Navigation
    { id: 'nav-my-issues', title: 'Home', subtitle: 'View issues assigned to you', icon: '👤', shortcut: 'M', action: () => navigateTo('my-issues'), category: 'Navigation' },
    { id: 'nav-issues', title: 'Issues', subtitle: 'View all issues', icon: '📋', shortcut: 'I', action: () => navigateTo('issues'), category: 'Navigation' },
    { id: 'nav-board', title: 'Board', subtitle: 'Issues laid out by status', icon: '📊', shortcut: 'B', action: () => navigateTo('board'), category: 'Navigation' },
    { id: 'switch-project', title: 'Switch project', subtitle: 'Change the project every view shows', icon: '🔀', shortcut: 'P', action: () => openProjectSwitcher(), category: 'Navigation' },
    { id: 'nav-projects', title: 'Go to Projects', subtitle: 'View all projects', icon: '📁', shortcut: 'G P', action: () => navigateTo('projects'), category: 'Navigation' },
    { id: 'nav-sprints', title: 'Go to Sprints', subtitle: 'View all sprints', icon: '🏃', shortcut: 'G S', action: () => navigateTo('sprints'), category: 'Navigation' },
    { id: 'nav-documents', title: 'Go to Documents', subtitle: 'View all documents', icon: '📄', shortcut: 'G D', action: () => navigateTo('documents'), category: 'Navigation' },
    { id: 'nav-epics', title: 'Go to Epics', subtitle: 'View all epics', icon: '🎯', shortcut: 'G E', action: () => navigateTo('epics'), category: 'Navigation' },
    { id: 'nav-rituals', title: 'Go to Rituals', subtitle: 'The rituals tabs in Project settings', icon: '🔮', shortcut: 'G R', action: () => navigateTo('rituals'), category: 'Navigation' },
    { id: 'nav-inbox', title: 'Go to Inbox', subtitle: 'Approvals, mentions and assignments awaiting you', icon: '📥', shortcut: 'G W', action: () => navigateTo('inbox'), category: 'Navigation' },
    { id: 'nav-team', title: 'Go to People', subtitle: 'Everyone on the team, people and agents', icon: '👥', shortcut: 'G T', action: () => navigateTo('people'), category: 'Navigation' },
    { id: 'nav-settings', title: 'Go to Settings', subtitle: 'Project and team settings', icon: '⚙️', shortcut: 'G ,', action: () => navigateTo('settings'), category: 'Navigation' },

    // Create
    { id: 'create-issue', title: 'Create Issue', subtitle: 'Add a new issue', icon: '➕', shortcut: 'C', action: () => { navigateTo('issues'); setTimeout(showCreateIssueModal, 100); }, category: 'Create' },
    { id: 'create-project', title: 'Create Project', subtitle: 'Start a new project', icon: '📁', action: () => { navigateTo('projects'); setTimeout(showCreateProjectModal, 100); }, category: 'Create' },
    { id: 'create-document', title: 'Create Document', subtitle: 'Write a new document', icon: '📝', action: () => { navigateTo('documents'); setTimeout(showCreateDocumentModal, 100); }, category: 'Create' },
    { id: 'create-team', title: 'Create Team', subtitle: 'Start a new team', icon: '👥', action: () => showCreateTeamModal(), category: 'Create' },

    // Actions
    { id: 'search-issues', title: 'Search Issues', subtitle: 'Find issues by title or ID', icon: '🔍', shortcut: '/', action: focusIssueSearch, category: 'Actions' },
    { id: 'invite-member', title: 'Invite Team Member', subtitle: 'Send an invitation', icon: '✉️', action: () => { navigateTo('people'); setTimeout(showInviteModal, 100); }, category: 'Actions' },
    { id: 'show-shortcuts', title: 'Keyboard Shortcuts', subtitle: 'View all shortcuts', icon: '⌨️', shortcut: '?', action: () => showKeyboardShortcutsHelp(), category: 'Help' },
    { id: 'show-me-around', title: 'Show Me Around', subtitle: 'Replay the onboarding tour', icon: '🎓', action: () => resetOnboarding(), category: 'Help' },
    { id: 'logout', title: 'Sign Out', subtitle: 'Log out of your account', icon: '🚪', action: () => logout(), category: 'Account' },
]);

// ============================================
// IMPROVED MODAL UX
// ============================================

// Cmd+Enter (submit forms/modals) and Cmd+K (command palette) - logic in keyboard.js
document.addEventListener('keydown', createModifierKeyHandler({
    isModalOpen,
    getModalForm: () => document.querySelector('#modal-content form'),
    getModalPrimaryBtn: () => document.querySelector('#modal-content .btn-primary'),
    isCommandPaletteOpen,
    openCommandPalette,
    closeCommandPalette,
}));


// handleQuickCreate moved to quick-create.js (CHT-1045)

