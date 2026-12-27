/**
 * Router module - View routing and navigation (CHT-782)
 *
 * Extracted from app.js to decouple routing logic from view implementations.
 * Uses a registration pattern so the router has zero knowledge of specific views.
 */

import { getCurrentView, setCurrentView, getCurrentProject } from './state.js';
import { projectUrlParam, keepEntryProject } from './url-helpers.js';
import { ISSUES_FILTER_PARAMS } from './issue-filter-keys.js';

// View handler registry: { viewName: loadFunction }
const viewHandlers = {};

// Scroll position cache: { url: scrollY }
const scrollPositions = new Map();

// Configuration callbacks
let onBeforeNavigate = null;
let onDetailRoute = null;
let onDetailPopstate = null;
let onRestoreProject = null;
let onIssueNavigate = null;
let onEpicNavigate = null;
let onBeforeScrollRestore = null;
let initialized = false;
// True from a Back/Forward until its scroll position is restored: the
// scroll events in between (the browser clamping to a shorter page) are
// not the user's and must not overwrite the saved position (CHT-2205).
let restoringScroll = false;
// Bumped by every Back/Forward and forward navigation: only the newest may
// restore a position or end restoringScroll (PR #612 review I3).
let restoreGeneration = 0;
// Positions kept, oldest dropped first (PR #612 review M3).
const MAX_SCROLL_POSITIONS = 200;

/**
 * Reset all router state. Used by tests for isolation.
 */
export function resetRouter() {
    for (const key of Object.keys(viewHandlers)) {
        delete viewHandlers[key];
    }
    scrollPositions.clear();
    onBeforeNavigate = null;
    onDetailRoute = null;
    onDetailPopstate = null;
    onRestoreProject = null;
    onIssueNavigate = null;
    onEpicNavigate = null;
    onBeforeScrollRestore = null;
    initialized = false;
    restoringScroll = false;
    restoreGeneration = 0;
}

/**
 * Register view load handlers for the navigateTo switch.
 * @param {Object<string, Function>} handlers - Map of view name to load function
 */
export function registerViews(handlers) {
    Object.assign(viewHandlers, handlers);
}

/**
 * Configure router callbacks for detail routes, cleanup, etc.
 * @param {Object} opts
 * @param {Function} [opts.beforeNavigate] - Called before each navigation (cleanup)
 * @param {Function} [opts.detailRoute] - (parts) => bool, handles detail URL routes
 * @param {Function} [opts.detailPopstate] - (state) => bool, or a promise
 *   for the load, handles detail popstate; with a promise the scroll is
 *   restored once it settles (CHT-2205)
 * @param {Function} [opts.restoreProject] - Restores project selection from URL
 * @param {Function} [opts.issueNavigate] - (identifier) => void, navigates to issue
 * @param {Function} [opts.beforeScrollRestore] - Called just before Back
 *   restores a scroll position, to finish painting anything still queued
 *   so the position isn't clamped by a half-painted page (CHT-1897)
 */
export function configureRouter({ beforeNavigate, detailRoute, detailPopstate, restoreProject, issueNavigate, epicNavigate, beforeScrollRestore } = {}) {
    if (beforeNavigate) onBeforeNavigate = beforeNavigate;
    if (detailRoute) onDetailRoute = detailRoute;
    if (detailPopstate) onDetailPopstate = detailPopstate;
    if (restoreProject) onRestoreProject = restoreProject;
    if (issueNavigate) onIssueNavigate = issueNavigate;
    if (epicNavigate) onEpicNavigate = epicNavigate;
    if (beforeScrollRestore) onBeforeScrollRestore = beforeScrollRestore;
}

/**
 * Returns the list of valid view names (derived from registered handlers).
 */
export function getValidViews() {
    return Object.keys(viewHandlers);
}

// Views that read getCurrentProject()/getCurrentView() to scope their data
// and so should round-trip ?project= in the URL (CHT-1211 item 5). Every
// one follows the sidebar's project switcher (CHT-2058).
const viewsWithProject = ['issues', 'query', 'board', 'sprints', 'epics', 'documents', 'rituals', 'my-issues', 'owners'];

// The sidebar section each detail route belongs to, keyed by the first URL
// segment (CHT-1752). Used only when a detail page is the first page loaded:
// in-app navigation keeps the section the user came from highlighted.
const detailRouteSection = {
    issue: 'issues',
    issues: 'issues',
    epic: 'epics',
    sprint: 'sprints',
    document: 'documents',
    projects: 'projects',
    people: 'people',
};

// Views with no sidebar item of their own, and the item that stands for
// them (CHT-2076): Board is the Issues list in another layout, and the
// rituals route opens Project settings, reached from Projects.
const navItemFor = { board: 'issues', rituals: 'projects', owners: 'people' };

/**
 * The address of `view`, for a plain click (navigateTo) and for a link's
 * href (a new tab, a copied link) alike (CHT-2160): the path, plus
 * ?project= for a project-scoped view. The project is this tab's current
 * one (null for "All projects"), not the saved one, which every tab
 * shares (PR #567 review). Issues keeps its own filters, and Board its
 * sprint, when the address is Issues or Board, the two layouts of one list; from any other
 * page it keeps none of that page's query string (/inbox?kind=approvals
 * must not become /issues?kind=approvals).
 */
export function navHref(view) {
    const path = view === 'my-issues' ? '/' : `/${view}`;
    const projectId = viewsWithProject.includes(view) ? getCurrentProject() : null;
    const parts = projectId ? [`project=${encodeURIComponent(projectUrlParam(projectId))}`] : [];
    // Board reads only the sprint of them, so it keeps only that (CHT-467).
    if (view === 'board') {
        const sprint = new URLSearchParams(currentIssuesFilters()).get('sprint');
        if (sprint) parts.push(`sprint=${encodeURIComponent(sprint)}`);
    }
    if (view === 'issues') {
        const filters = currentIssuesFilters();
        if (filters) parts.push(filters);
    }
    return parts.length ? `${path}?${parts.join('&')}` : path;
}

/** The Issues filters in this address, if it is Issues or Board; else ''. */
function currentIssuesFilters() {
    const { pathname, search } = window.location;
    if (pathname !== '/issues' && pathname !== '/board') return '';
    const kept = [...new URLSearchParams(search)].filter(([key]) => ISSUES_FILTER_PARAMS.includes(key));
    return new URLSearchParams(kept).toString();
}

/**
 * syncNavHref() every sidebar link and Issues List/Board toggle link.
 */
export function syncAllNavHrefs() {
    document.querySelectorAll('.sidebar-nav .nav-item[data-view], .issues-layout-toggle a[data-view]')
        .forEach(syncNavHref);
}

/**
 * Point a view link's href (a sidebar item or a List/Board toggle link) at
 * navHref() of its view, so a ctrl/cmd/middle click, "open in new tab" or
 * a copied link opens this tab's project (CHT-1205). app.js runs it at
 * startup, on each project change, and on hover, focus, pointer down and
 * the context menu. The static hrefs in index.html carry no project.
 */
export function syncNavHref(item) {
    const view = item?.dataset?.view;
    if (!view) return;
    const href = navHref(view);
    if (item.getAttribute('href') !== href) item.setAttribute('href', href);
}

/**
 * Mark the sidebar nav item for `view` active and clear the others.
 */
export function setActiveNav(view) {
    const target = navItemFor[view] || view;
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.view === target);
    });
}

/**
 * The cleanup every navigation runs (closing the mobile drawer, dropping
 * the previous detail page's pending loads). A detail view that renders
 * without navigateTo (a profile page, CHT-1984) runs it too.
 */
export function runNavigationCleanup() {
    if (onBeforeNavigate) onBeforeNavigate();
}

/**
 * Navigate to a view by name.
 * Updates URL, highlights nav item, hides/shows view containers, calls load handler.
 *
 * The view swaps synchronously. `options.transition: true` swaps it
 * through a View Transition (a 120 ms crossfade) instead, whose callback
 * runs after this call returns. It is off by default: the crossfade and
 * its snapshot held every view switch, Back included, past VISION.md's
 * 100 ms bar (CHT-1898, about 80 ms of a 100 ms Back), and a caller that
 * focuses something in the new view right away needs it shown first
 * (CHT-1873).
 *
 * The load handler gets `{ fromHistory }`: true on a Back or Forward.
 * @returns whatever the handler returns; a promise for its load has the
 *   scroll position restored once it has painted (CHT-2209)
 */
export function navigateTo(view, pushHistory = true, { transition = false, fromHistory = false } = {}) {
    // Save scroll position of the current page before navigating away
    if (pushHistory) {
        saveScrollPosition();
    }

    setCurrentView(view);

    // Update URL: the same address the link's href names (CHT-2160)
    if (pushHistory) {
        const url = navHref(view);
        history.pushState({ view }, '', url);
    }

    setActiveNav(view);

    // Run cleanup callbacks
    runNavigationCleanup();

    const switchView = () => {
        // Hide all views
        document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));

        // Show selected view
        const viewEl = document.getElementById(`${view}-view`);
        if (viewEl) {
            viewEl.classList.remove('hidden');
        }
    };

    // Use View Transitions API for smooth crossfade (progressive enhancement)
    if (transition && document.startViewTransition) {
        document.startViewTransition(switchView);
    } else {
        switchView();
    }

    // Load view data
    const handler = viewHandlers[view];
    const loaded = handler ? handler({ fromHistory }) : undefined;

    // Scroll to top on forward navigation; popstate restores saved position
    if (pushHistory) {
        window.scrollTo(0, 0);
    }
    return loaded;
}

// Backward-compat aliases for renamed routes. Team folded into People
// (CHT-2044); its address is rewritten so a bookmark lands there for good.
// The Approvals tab folded into the Inbox's Approvals filter (CHT-2032):
// its addresses land there, with the filter on.
const routeAliases = { 'gate-approvals': 'inbox', approvals: 'inbox', team: 'people' };
const rewrittenAliases = new Set(['team', 'approvals', 'gate-approvals']);
const aliasQuery = { approvals: 'kind=approvals', 'gate-approvals': 'kind=approvals' };

/**
 * Boot (CHT-1971): before the team's data loads, show the shell of the
 * view the address routes to, and leave no view current. The page HTML
 * shows the Dashboard, and `currentView` starts as 'my-issues', so a
 * reload of /issues used to show the Dashboard until the team loaded and
 * run the Dashboard's project subscriber, three requests for a view
 * nobody asked for. With no view current, no view's project subscriber
 * runs while the team loads; handleRoute() then loads the routed one.
 */
export function primeRoute() {
    setCurrentView(null);
    const parts = window.location.pathname.split('/').filter(Boolean);
    const first = parts.length === 0 ? 'my-issues' : (routeAliases[parts[0]] || parts[0]);
    const isStandard = parts.length <= 1 && getValidViews().includes(first);
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    if (isStandard) {
        document.getElementById(`${first}-view`)?.classList.remove('hidden');
        setActiveNav(first);
    } else {
        // A detail route paints its own view once its row loads; until
        // then, no view rather than the wrong one.
        setActiveNav(detailRouteSection[parts[0]] || null);
    }
}

/**
 * Route based on the current URL path.
 * Handles detail routes (/issue/:id, /document/:id, etc.) and standard views.
 */
export function handleRoute({ fromHistory = false } = {}) {
    const path = window.location.pathname;
    const parts = path.split('/').filter(Boolean);

    // Restore project selection from URL
    if (onRestoreProject) onRestoreProject();

    // primeRoute() left no view current while the team loaded. Restore
    // the old default before routing: a detail route keeps it, so its
    // Back still falls back to the Dashboard (CHT-1971).
    if (!getCurrentView()) setCurrentView('my-issues');

    let view = 'my-issues';
    let routed;
    if (parts.length === 0 || parts[0] === '') {
        routed = navigateTo('my-issues', false, { fromHistory });
    } else if (onDetailRoute && (routed = onDetailRoute(parts))) {
        // Detail route handled. The page HTML marks Dashboard active, so on a
        // direct load or reload point the sidebar at the page's own section.
        const section = detailRouteSection[parts[0]];
        if (section) setActiveNav(section);
        // The detail route's load, when it hands one back (CHT-2205).
        return routed;
    } else {
        // Standard view routing
        view = parts[0];
        if (routeAliases[view]) {
            if (parts.length === 1 && rewrittenAliases.has(view)) {
                const query = aliasQuery[view] || window.location.search.slice(1);
                history.replaceState(keepEntryProject({ view: routeAliases[view] }), '', `/${routeAliases[view]}${query ? `?${query}` : ''}`);
            }
            view = routeAliases[view];
        }
        const validViews = getValidViews();
        if (validViews.includes(view)) {
            routed = navigateTo(view, false, { fromHistory });
        } else {
            view = 'my-issues';
            routed = navigateTo('my-issues', false, { fromHistory });
        }
    }

    // Ensure history state is set for this entry (handles initial page load)
    if (!history.state?.view) {
        history.replaceState({ ...(history.state || {}), view }, '', window.location.href);
    }
    return routed;
}

/**
 * Record the current URL's scroll offset so it can be restored on Back
 * (CHT-1211). Every detail-view entry point (viewIssue/viewEpic/viewSprint/
 * viewDocument) calls this before replacing the page with detail content.
 */
export function saveScrollPosition() {
    // A forward navigation: whatever restore was pending is moot.
    restoringScroll = false;
    restoreGeneration++;
    recordScrollPosition(window.scrollY);
}

/**
 * Navigate to an issue by its identifier (e.g., "CHT-123").
 */
export function navigateToIssueByIdentifier(identifier) {
    saveScrollPosition();
    history.pushState({ view: 'issue', identifier }, '', `/issue/${identifier}`);
    if (onIssueNavigate) onIssueNavigate(identifier);
}

/**
 * Navigate to an epic by its identifier (e.g., "CHT-123").
 */
export function navigateToEpicByIdentifier(identifier) {
    saveScrollPosition();
    history.pushState({ view: 'epic', identifier }, '', `/epic/${identifier}`);
    if (onEpicNavigate) onEpicNavigate(identifier);
}

/** Scroll to the position saved under `keys`, next frame. False if none is. */
function goToSaved(keys, generation, then = () => {}) {
    const savedY = keys.map(k => scrollPositions.get(k)).find(y => y !== undefined);
    if (savedY === undefined) return false;
    requestAnimationFrame(() => {
        if (generation !== restoreGeneration) return;
        if (onBeforeScrollRestore) onBeforeScrollRestore();
        window.scrollTo(0, savedY);
        then();
    });
    return true;
}

/**
 * Restore saved scroll position for the current URL after a brief delay
 * to allow the DOM to render.
 */
function restoreScrollPosition(keys = scrollKeys(), generation = restoreGeneration) {
    if (goToSaved(keys, generation, () => { restoringScroll = false; })) return;
    if (generation === restoreGeneration) {
        restoringScroll = false;
    }
}

let scrollKeySeq = 0;

/**
 * The keys a position is kept under for the current history entry: the
 * entry's own key first, then its address. The entry key, kept in its
 * history state, tells two visits to one address apart, so Back to the
 * first doesn't get the second's position (PR #612 loop finding). The
 * address is the fallback for an entry whose state was replaced since.
 * @param {boolean} [assign] - give the entry a key if it has none
 */
function scrollKeys(assign = false) {
    const href = window.location.href;
    let key = history.state?.scrollKey;
    if (!key && assign) {
        key = `s${Date.now().toString(36)}${++scrollKeySeq}`;
        try {
            history.replaceState({ ...(history.state || {}), scrollKey: key }, '', href);
        } catch {
            key = null;
        }
    }
    return key ? [`entry:${key}`, href] : [href];
}

/** Keep `y` for this entry, most recent last, at most MAX_SCROLL_POSITIONS. */
function recordScrollPosition(y) {
    for (const k of scrollKeys(true)) {
        scrollPositions.delete(k);
        scrollPositions.set(k, y);
    }
    while (scrollPositions.size > MAX_SCROLL_POSITIONS) {
        scrollPositions.delete(scrollPositions.keys().next().value);
    }
}

/**
 * Restore the scroll position once `result` settles when it is a promise
 * (a detail page still loading), else on the next frame as before. On the
 * next frame a loading page's position would be clamped to whatever is
 * still on screen (CHT-2205). Skipped if the address changed meanwhile.
 */
function restoreScrollAfter(result, { early = false } = {}) {
    const generation = restoreGeneration;
    // The position saved for this entry, even if the page rewrites its
    // address while loading (?project=, say).
    const keys = scrollKeys();
    if (result && typeof result.then === 'function') {
        const settle = () => {
            if (generation === restoreGeneration) restoreScrollPosition(keys, generation);
        };
        result.then(settle, () => {
            if (generation === restoreGeneration) restoringScroll = false;
        });
        // A view made of several loads can be all but painted while one is
        // slow: go to the position now, and again when all of it is there.
        if (early) setTimeout(() => {
            if (generation === restoreGeneration && restoringScroll) goToSaved(keys, generation);
        }, RESTORE_EARLY_MS);
        // A load that never settles must not leave recording off for good.
        setTimeout(() => {
            if (generation === restoreGeneration) restoringScroll = false;
        }, RESTORE_TIMEOUT_MS);
    } else {
        restoreScrollPosition(keys, generation);
    }
}
const RESTORE_TIMEOUT_MS = 10000;
const RESTORE_EARLY_MS = 1500;

/** The reader is scrolling: a restore still pending would fight them. */
function dropPendingRestore() {
    if (!restoringScroll) return;
    restoringScroll = false;
    restoreGeneration++;
}
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'j', 'k']);

/**
 * Initialize the router: sets up the popstate listener for browser back/forward.
 * Call this once during app startup.
 */
export function initRouter() {
    if (initialized) return;
    initialized = true;
    // Keep each address's scroll position as the user scrolls, so it is
    // saved however the page is left: a link, Back, or Forward. Forward
    // used to leave the old position in place (CHT-2205).
    window.addEventListener('scroll', () => {
        if (!restoringScroll) recordScrollPosition(window.scrollY);
    }, { passive: true });
    for (const type of ['touchmove', 'pointerdown']) {
        window.addEventListener(type, dropPendingRestore, { passive: true, capture: true });
    }
    window.addEventListener('wheel', (e) => {
        // The rest of the sideways swipe that went Back is no scrolling.
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) dropPendingRestore();
    }, { passive: true, capture: true });
    window.addEventListener('keydown', (e) => {
        if (SCROLL_KEYS.has(e.key)) dropPendingRestore();
    }, { capture: true });
    window.addEventListener('popstate', (e) => {
        restoringScroll = true;
        restoreGeneration++;
        // The entry's ?project= wins over whatever project the page now
        // has selected, as it does on a reload (CHT-1233): Back from
        // project B's issues to project A's shows A again. Quietly: the
        // routing below loads the page for it.
        if (onRestoreProject) onRestoreProject({ fromHistory: true });

        // Try detail popstate handler first (issues, documents, sprints)
        const handled = e.state && onDetailPopstate ? onDetailPopstate(e.state) : false;
        if (handled) {
            restoreScrollAfter(handled);
            return;
        }
        // Standard view navigation
        if (e.state?.view) {
            restoreScrollAfter(navigateTo(e.state.view, false, { fromHistory: true }), { early: true });
        } else {
            // An entry with no state (the page's first load, say) routes by
            // its address; a detail route hands back its load (CHT-2205).
            restoreScrollAfter(handleRoute({ fromHistory: true }));
        }
    });
}
