/**
 * Tests for router.js module (CHT-782)
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock state.js
// A one-field store, so primeRoute()'s null and handleRoute()'s fallback
// can be observed (CHT-1971).
let mockView = 'my-issues';
let mockProject = null;
vi.mock('./state.js', () => ({
    setCurrentView: vi.fn((v) => { mockView = v; }),
    getCurrentView: vi.fn(() => mockView),
    getCurrentProject: vi.fn(() => mockProject),
}));

// Mock url-helpers.js
vi.mock('./url-helpers.js', () => ({
    keepEntryProject: (s) => s,
    getProjectFromUrl: vi.fn(() => null),
    // One project has a key (CHT-2204); other ids pass through as the
    // real helper does for a project it doesn't know.
    projectUrlParam: vi.fn((id) => (id === 'proj-eng' ? 'ENG' : id)),
}));

import { setCurrentView, getCurrentView } from './state.js';
import { getProjectFromUrl } from './url-helpers.js';
import {
    registerViews,
    configureRouter,
    getValidViews,
    navigateTo,
    handleRoute,
    navigateToIssueByIdentifier,
    navigateToEpicByIdentifier,
    initRouter,
    resetRouter,
    saveScrollPosition,
    primeRoute,
    setActiveNav,
    navHref,
    syncNavHref,
    syncAllNavHrefs,
} from './router.js';

describe('router', () => {
    let pushStateSpy;
    let replaceStateSpy;
    let originalLocation;

    beforeEach(() => {
        // Reset router state for test isolation
        resetRouter();
        vi.clearAllMocks();
        mockView = 'my-issues';
        mockProject = null;

        // Mock history
        pushStateSpy = vi.spyOn(history, 'pushState').mockImplementation(() => {});
        replaceStateSpy = vi.spyOn(history, 'replaceState').mockImplementation(() => {});

        // Mock location
        originalLocation = window.location;
        delete window.location;
        window.location = {
            pathname: '/',
            search: '',
            href: 'http://localhost/',
        };

        // Set up minimal DOM
        document.body.innerHTML = `
            <a class="nav-item" data-view="my-issues"></a>
            <a class="nav-item" data-view="issues"></a>
            <a class="nav-item" data-view="settings"></a>
            <div id="my-issues-view" class="view hidden"></div>
            <div id="issues-view" class="view hidden"></div>
            <div id="board-view" class="view hidden"></div>
            <div id="settings-view" class="view hidden"></div>
        `;
    });

    afterEach(() => {
        window.location = originalLocation;
        pushStateSpy.mockRestore();
        replaceStateSpy.mockRestore();
        document.body.innerHTML = '';
    });

    describe('registerViews', () => {
        it('registers view handlers', () => {
            registerViews({ 'my-issues': vi.fn(), 'issues': vi.fn() });
            expect(getValidViews()).toContain('my-issues');
            expect(getValidViews()).toContain('issues');
        });

        it('merges with existing handlers', () => {
            registerViews({ 'my-issues': vi.fn() });
            registerViews({ 'board': vi.fn() });
            expect(getValidViews()).toContain('my-issues');
            expect(getValidViews()).toContain('board');
        });
    });

    describe('getValidViews', () => {
        it('returns list of registered view names', () => {
            registerViews({ 'my-issues': vi.fn(), 'board': vi.fn() });
            const views = getValidViews();
            expect(Array.isArray(views)).toBe(true);
            expect(views).toContain('my-issues');
            expect(views).toContain('board');
        });

        it('returns empty list when no views registered', () => {
            expect(getValidViews()).toEqual([]);
        });
    });

    describe('navigateTo', () => {
        let myIssuesHandler;
        let issuesHandler;

        beforeEach(() => {
            myIssuesHandler = vi.fn();
            issuesHandler = vi.fn();
            registerViews({
                'my-issues': myIssuesHandler,
                'issues': issuesHandler,
                'board': vi.fn(),
                'settings': vi.fn(),
            });
        });

        it('updates centralized state', () => {
            navigateTo('issues');
            expect(setCurrentView).toHaveBeenCalledWith('issues');
        });

        it('pushes history state by default', () => {
            navigateTo('issues');
            expect(pushStateSpy).toHaveBeenCalledWith(
                { view: 'issues' },
                '',
                '/issues'
            );
        });

        describe('view transitions (CHT-1873)', () => {
            afterEach(() => { delete document.startViewTransition; });

            it('swaps synchronously by default (CHT-1898)', () => {
                document.startViewTransition = vi.fn();
                navigateTo('issues');
                expect(document.startViewTransition).not.toHaveBeenCalled();
                expect(document.getElementById('issues-view').classList.contains('hidden')).toBe(false);
            });

            it('defers the swap to a View Transition with transition: true', () => {
                document.startViewTransition = vi.fn();
                navigateTo('issues', true, { transition: true });
                expect(document.startViewTransition).toHaveBeenCalled();
                // The callback has not run: the view is still hidden.
                expect(document.getElementById('issues-view').classList.contains('hidden')).toBe(true);
            });

            it('swaps synchronously with transition: false', () => {
                document.startViewTransition = vi.fn();
                navigateTo('issues', true, { transition: false });
                expect(document.startViewTransition).not.toHaveBeenCalled();
                expect(document.getElementById('issues-view').classList.contains('hidden')).toBe(false);
            });
        });

        it('skips history push when pushHistory=false', () => {
            navigateTo('issues', false);
            expect(pushStateSpy).not.toHaveBeenCalled();
        });

        it('uses / for my-issues URL', () => {
            navigateTo('my-issues');
            expect(pushStateSpy).toHaveBeenCalledWith(
                { view: 'my-issues' },
                '',
                '/'
            );
        });

        it('preserves query params for issues view', () => {
            window.location.pathname = '/issues';
            window.location.search = '?status=todo&priority=high';
            navigateTo('issues');
            expect(pushStateSpy).toHaveBeenCalledWith(
                { view: 'issues' },
                '',
                '/issues?status=todo&priority=high'
            );
        });

        it('includes project param for project-filtered views', () => {
            mockProject = 'proj-123';
            navigateTo('board');
            expect(pushStateSpy).toHaveBeenCalledWith(
                { view: 'board' },
                '',
                '/board?project=proj-123'
            );
        });

        it('includes project param for sprints view', () => {
            mockProject = 'proj-456';
            registerViews({ 'sprints': vi.fn() });
            navigateTo('sprints');
            expect(pushStateSpy).toHaveBeenCalledWith(
                { view: 'sprints' },
                '',
                '/sprints?project=proj-456'
            );
        });

        // CHT-1211 item 5: epics/documents/rituals/approvals/my-issues are
        // project-scoped exactly like issues/board/sprints but were missing
        // from the ?project= round-trip whitelist.
        it.each([
            ['epics', '/epics?project=proj-789'],
            ['documents', '/documents?project=proj-789'],
            ['rituals', '/rituals?project=proj-789'],
            ['query', '/query?project=proj-789'], // CHT-1810
        ])('includes project param for %s view', (view, expectedUrl) => {
            mockProject = 'proj-789';
            registerViews({ [view]: vi.fn() });
            navigateTo(view);
            expect(pushStateSpy).toHaveBeenCalledWith({ view }, '', expectedUrl);
        });

        it('names the project by key, not id (CHT-2204)', () => {
            mockProject = 'proj-eng';
            registerViews({ 'sprints': vi.fn() });
            navigateTo('sprints');
            expect(pushStateSpy).toHaveBeenCalledWith({ view: 'sprints' }, '', '/sprints?project=ENG');
            navigateTo('my-issues');
            expect(pushStateSpy).toHaveBeenCalledWith({ view: 'my-issues' }, '', '/?project=ENG');
        });

        it('includes project param for my-issues (served at /) URL', () => {
            mockProject = 'proj-999';
            navigateTo('my-issues');
            expect(pushStateSpy).toHaveBeenCalledWith(
                { view: 'my-issues' },
                '',
                '/?project=proj-999'
            );
        });

        it('uses plain / for my-issues when no project is set', () => {
            mockProject = null;
            navigateTo('my-issues');
            expect(pushStateSpy).toHaveBeenCalledWith(
                { view: 'my-issues' },
                '',
                '/'
            );
        });

        describe('one address for a click and a link (CHT-2160)', () => {
            it('drops another page\'s query string on the way to Issues', () => {
                window.location.pathname = '/inbox';
                window.location.search = '?kind=approvals';
                navigateTo('issues');
                expect(pushStateSpy).toHaveBeenCalledWith({ view: 'issues' }, '', '/issues');
            });

            it('names this tab\'s project, not the one in the address or the saved one', () => {
                window.location.pathname = '/inbox';
                window.location.search = '?kind=approvals&project=theirs';
                getProjectFromUrl.mockReturnValue('theirs');
                mockProject = 'proj-eng';
                navigateTo('issues');
                expect(pushStateSpy).toHaveBeenCalledWith({ view: 'issues' }, '', '/issues?project=ENG');
                navigateTo('epics');
                expect(pushStateSpy).toHaveBeenLastCalledWith({ view: 'epics' }, '', '/epics?project=ENG');
            });

            it('keeps "All projects" bare even when another tab saved a project', () => {
                window.location.pathname = '/epics';
                getProjectFromUrl.mockReturnValue('theirs');
                mockProject = null;
                navigateTo('issues');
                expect(pushStateSpy).toHaveBeenCalledWith({ view: 'issues' }, '', '/issues');
                navigateTo('my-issues');
                expect(pushStateSpy).toHaveBeenLastCalledWith({ view: 'my-issues' }, '', '/');
            });

            it('keeps the Issues filters from Issues and Board, with this tab\'s project', () => {
                mockProject = 'proj-eng';
                window.location.pathname = '/issues';
                window.location.search = '?status=todo&project=APP&label=l1&label=l2&kind=approvals';
                navigateTo('issues');
                expect(pushStateSpy).toHaveBeenLastCalledWith(
                    { view: 'issues' }, '', '/issues?project=ENG&status=todo&label=l1&label=l2');
                window.location.pathname = '/board';
                window.location.search = '?project=APP&sort=priority';
                navigateTo('issues');
                expect(pushStateSpy).toHaveBeenLastCalledWith({ view: 'issues' }, '', '/issues?project=ENG&sort=priority');
            });

            it('drops the filters of a detail page\'s address', () => {
                mockProject = 'proj-eng';
                window.location.pathname = '/issue/ENG-1';
                window.location.search = '?status=todo';
                navigateTo('issues');
                expect(pushStateSpy).toHaveBeenLastCalledWith({ view: 'issues' }, '', '/issues?project=ENG');
            });

            it.each(['issues', 'board', 'my-issues', 'epics', 'settings', 'inbox'])(
                'pushes exactly navHref(%s)', (view) => {
                    registerViews({ [view]: vi.fn() });
                    mockProject = 'p 1';
                    window.location.pathname = '/issues';
                    window.location.search = '?priority=high&project=other';
                    const href = navHref(view);
                    navigateTo(view);
                    expect(pushStateSpy).toHaveBeenLastCalledWith({ view }, '', href);
                });
        });

        it('does not include project param for non-filtered views', () => {
            mockProject = 'proj-123';
            navigateTo('settings');
            expect(pushStateSpy).toHaveBeenCalledWith(
                { view: 'settings' },
                '',
                '/settings'
            );
        });

        it('highlights the active nav item', () => {
            navigateTo('issues', false);
            const issuesNav = document.querySelector('[data-view="issues"]');
            const myIssuesNav = document.querySelector('[data-view="my-issues"]');
            expect(issuesNav.classList.contains('active')).toBe(true);
            expect(myIssuesNav.classList.contains('active')).toBe(false);
        });

        // CHT-2076: Board has no sidebar item; Issues stands for it.
        it('highlights Issues for the board layout', () => {
            navigateTo('board', false);
            expect(document.querySelector('[data-view="issues"]').classList.contains('active')).toBe(true);
            expect(document.querySelectorAll('.nav-item.active')).toHaveLength(1);
        });

        it('highlights Projects for the rituals route', () => {
            document.body.insertAdjacentHTML('beforeend', '<a class="nav-item" data-view="projects"></a>');
            setActiveNav('rituals');
            expect(document.querySelector('[data-view="projects"]').classList.contains('active')).toBe(true);
            expect(document.querySelectorAll('.nav-item.active')).toHaveLength(1);
        });

        it('hides all views then shows the selected one', () => {
            navigateTo('issues', false);
            expect(document.getElementById('my-issues-view').classList.contains('hidden')).toBe(true);
            expect(document.getElementById('board-view').classList.contains('hidden')).toBe(true);
            expect(document.getElementById('issues-view').classList.contains('hidden')).toBe(false);
        });

        it('calls the registered view handler', () => {
            navigateTo('issues', false);
            expect(issuesHandler).toHaveBeenCalled();
            expect(myIssuesHandler).not.toHaveBeenCalled();
        });

        it('calls beforeNavigate cleanup', () => {
            const cleanup = vi.fn();
            configureRouter({ beforeNavigate: cleanup });
            navigateTo('issues', false);
            expect(cleanup).toHaveBeenCalled();
        });

        it('does not crash if view element does not exist', () => {
            expect(() => navigateTo('nonexistent', false)).not.toThrow();
        });

        it('does not crash if no handler registered for view', () => {
            expect(() => navigateTo('unknown-view', false)).not.toThrow();
        });
    });

    // CHT-1971: a reload of /issues showed the Dashboard (the page HTML's
    // default) and ran its project subscriber until the team loaded.
    describe('primeRoute', () => {
        let handlers;
        beforeEach(() => {
            handlers = { 'my-issues': vi.fn(), 'issues': vi.fn(), 'board': vi.fn() };
            registerViews(handlers);
            document.getElementById('my-issues-view').classList.remove('hidden');
            document.querySelector('.nav-item[data-view="my-issues"]').classList.add('active');
        });

        it('shows the routed view, not the Dashboard, and loads nothing', () => {
            window.location.pathname = '/issues';
            primeRoute();
            expect(document.getElementById('issues-view').classList.contains('hidden')).toBe(false);
            expect(document.getElementById('my-issues-view').classList.contains('hidden')).toBe(true);
            expect(document.querySelector('.nav-item.active').dataset.view).toBe('issues');
            expect(getCurrentView()).toBeNull();
            expect(Object.values(handlers).some((h) => h.mock.calls.length > 0)).toBe(false);
        });

        it('shows no view for a detail route', () => {
            window.location.pathname = '/issue/CHT-1';
            primeRoute();
            expect(document.querySelectorAll('.view:not(.hidden)')).toHaveLength(0);
            expect(document.querySelector('.nav-item.active').dataset.view).toBe('issues');
        });

        it('shows the Dashboard at /', () => {
            window.location.pathname = '/';
            primeRoute();
            expect(document.getElementById('my-issues-view').classList.contains('hidden')).toBe(false);
        });

        it('handleRoute brings the old default back for a detail route', () => {
            const detailRoute = vi.fn(() => true);
            configureRouter({ detailRoute });
            window.location.pathname = '/issue/CHT-1';
            primeRoute();
            expect(getCurrentView()).toBeNull();
            handleRoute();
            expect(getCurrentView()).toBe('my-issues');
        });

        it('handleRoute then routes a standard view', () => {
            window.location.pathname = '/board';
            primeRoute();
            handleRoute();
            expect(getCurrentView()).toBe('board');
        });
    });

    describe('handleRoute', () => {
        beforeEach(() => {
            registerViews({
                'my-issues': vi.fn(),
                'issues': vi.fn(),
                'board': vi.fn(),
                'settings': vi.fn(),
            });
        });

        it('routes / to my-issues', () => {
            window.location.pathname = '/';
            handleRoute();
            expect(setCurrentView).toHaveBeenCalledWith('my-issues');
        });

        it('routes /issues to issues view', () => {
            window.location.pathname = '/issues';
            handleRoute();
            expect(setCurrentView).toHaveBeenCalledWith('issues');
        });

        it('routes /board to board view', () => {
            window.location.pathname = '/board';
            handleRoute();
            expect(setCurrentView).toHaveBeenCalledWith('board');
        });

        it('sends the old /team address to People, rewriting it (CHT-2044)', () => {
            registerViews({ 'my-issues': vi.fn(), 'people': vi.fn() });
            const replace = vi.spyOn(history, 'replaceState');
            window.location.pathname = '/team';
            handleRoute();
            expect(setCurrentView).toHaveBeenCalledWith('people');
            expect(replace).toHaveBeenCalledWith({ view: 'people' }, '', expect.stringMatching(/^\/people/));
            replace.mockRestore();
        });

        it.each(['/approvals', '/gate-approvals'])(
            'sends the old %s address to the Inbox with Approvals on, rewriting it (CHT-2032)', (path) => {
                registerViews({ 'my-issues': vi.fn(), 'inbox': vi.fn() });
                const replace = vi.spyOn(history, 'replaceState');
                window.location.pathname = path;
                handleRoute();
                expect(setCurrentView).toHaveBeenCalledWith('inbox');
                expect(replace).toHaveBeenCalledWith({ view: 'inbox' }, '', '/inbox?kind=approvals');
                replace.mockRestore();
            });

        it('routes unknown paths to my-issues', () => {
            window.location.pathname = '/nonexistent';
            handleRoute();
            expect(setCurrentView).toHaveBeenCalledWith('my-issues');
        });

        it('calls restoreProject callback', () => {
            const restorer = vi.fn();
            configureRouter({ restoreProject: restorer });
            window.location.pathname = '/';
            handleRoute();
            expect(restorer).toHaveBeenCalled();
        });

        it('delegates to detailRoute for /issue/:id', () => {
            const detailRoute = vi.fn((parts) => {
                if (parts[0] === 'issue' && parts[1]) return true;
                return false;
            });
            configureRouter({ detailRoute });
            window.location.pathname = '/issue/CHT-123';
            handleRoute();
            expect(detailRoute).toHaveBeenCalledWith(['issue', 'CHT-123']);
            // Should NOT have navigated to a standard view
            expect(setCurrentView).not.toHaveBeenCalled();
        });

        it('delegates to detailRoute for /document/:id', () => {
            const detailRoute = vi.fn((parts) => {
                if (parts[0] === 'document' && parts[1]) return true;
                return false;
            });
            configureRouter({ detailRoute });
            window.location.pathname = '/document/abc-123';
            handleRoute();
            expect(detailRoute).toHaveBeenCalledWith(['document', 'abc-123']);
            expect(setCurrentView).not.toHaveBeenCalled();
        });

        it('delegates to detailRoute for /projects/:id/settings', () => {
            const detailRoute = vi.fn((parts) => {
                if (parts[0] === 'projects' && parts[1] && parts[2] === 'settings') return true;
                return false;
            });
            configureRouter({ detailRoute });
            window.location.pathname = '/projects/proj-1/settings';
            handleRoute();
            expect(detailRoute).toHaveBeenCalledWith(['projects', 'proj-1', 'settings']);
            expect(setCurrentView).not.toHaveBeenCalled();
        });

        // CHT-1752: the page HTML marks Dashboard active; a directly loaded
        // detail page must point the sidebar at its own section instead.
        it.each([
            ['/issue/CHT-1', 'issues'],
            ['/issues/CHT-1', 'issues'],
            ['/epic/CHT-2', 'epics'],
            ['/sprint/s-1', 'sprints'],
            ['/document/d-1', 'documents'],
            ['/projects/p-1/settings', 'projects'],
        ])('highlights the parent section for a directly loaded %s', (path, section) => {
            document.body.insertAdjacentHTML('beforeend', `
                <a class="nav-item" data-view="epics"></a>
                <a class="nav-item" data-view="sprints"></a>
                <a class="nav-item" data-view="documents"></a>
                <a class="nav-item" data-view="projects"></a>
            `);
            document.querySelector('[data-view="my-issues"]').classList.add('active');
            configureRouter({ detailRoute: vi.fn(() => true) });
            window.location.pathname = path;
            handleRoute();
            const active = [...document.querySelectorAll('.nav-item.active')].map(n => n.dataset.view);
            expect(active).toEqual([section]);
        });

        it('leaves the nav alone for a detail route with no known section', () => {
            document.querySelector('[data-view="settings"]').classList.add('active');
            configureRouter({ detailRoute: vi.fn(() => true) });
            window.location.pathname = '/mystery/x';
            handleRoute();
            const active = [...document.querySelectorAll('.nav-item.active')].map(n => n.dataset.view);
            expect(active).toEqual(['settings']);
        });

        it('falls through to standard routing when detailRoute returns false', () => {
            const detailRoute = vi.fn(() => false);
            configureRouter({ detailRoute });
            window.location.pathname = '/board';
            handleRoute();
            expect(detailRoute).toHaveBeenCalled();
            expect(setCurrentView).toHaveBeenCalledWith('board');
        });

        it('sets history state on initial page load', () => {
            Object.defineProperty(history, 'state', { value: null, writable: true, configurable: true });
            window.location.pathname = '/issues';
            window.location.href = 'http://localhost/issues';
            handleRoute();
            expect(replaceStateSpy).toHaveBeenCalledWith(
                { view: 'issues' },
                '',
                'http://localhost/issues'
            );
        });
    });

    describe('navigateToIssueByIdentifier', () => {
        it('pushes history state with identifier', () => {
            navigateToIssueByIdentifier('CHT-42');
            expect(pushStateSpy).toHaveBeenCalledWith(
                { view: 'issue', identifier: 'CHT-42' },
                '',
                '/issue/CHT-42'
            );
        });

        it('calls the issueNavigate callback', () => {
            const issueNavigate = vi.fn();
            configureRouter({ issueNavigate });
            navigateToIssueByIdentifier('WEB-7');
            expect(issueNavigate).toHaveBeenCalledWith('WEB-7');
        });
    });

    describe('navigateToEpicByIdentifier', () => {
        it('pushes history state with identifier', () => {
            navigateToEpicByIdentifier('CHT-42');
            expect(pushStateSpy).toHaveBeenCalledWith(
                { view: 'epic', identifier: 'CHT-42' },
                '',
                '/epic/CHT-42'
            );
        });

        it('calls the epicNavigate callback', () => {
            const epicNavigate = vi.fn();
            configureRouter({ epicNavigate });
            navigateToEpicByIdentifier('WEB-7');
            expect(epicNavigate).toHaveBeenCalledWith('WEB-7');
        });
    });

    describe('initRouter', () => {
        it('listens for popstate events', () => {
            const addEventSpy = vi.spyOn(window, 'addEventListener');
            initRouter();
            expect(addEventSpy).toHaveBeenCalledWith('popstate', expect.any(Function));
            addEventSpy.mockRestore();
        });

        it('navigates to view on popstate with view state', () => {
            registerViews({ 'board': vi.fn() });
            initRouter();
            const event = new PopStateEvent('popstate', { state: { view: 'board' } });
            window.dispatchEvent(event);
            expect(setCurrentView).toHaveBeenCalledWith('board');
        });

        it('restores the entry\'s project before routing a Back (CHT-1233)', () => {
            const order = [];
            const restorer = vi.fn(() => order.push('restore'));
            const detailPopstate = vi.fn(() => { order.push('detail'); return true; });
            registerViews({ 'issues': vi.fn(() => order.push('view')) });
            configureRouter({ restoreProject: restorer, detailPopstate });
            initRouter();
            window.dispatchEvent(new PopStateEvent('popstate', { state: { view: 'issue', identifier: 'APP-1' } }));
            // initRouter() listeners from earlier tests run too: each one
            // restores before it routes.
            expect(order.slice(0, 2)).toEqual(['restore', 'detail']);
            expect(restorer).toHaveBeenCalledWith({ fromHistory: true });
            order.length = 0;
            detailPopstate.mockImplementation(() => false);
            window.dispatchEvent(new PopStateEvent('popstate', { state: { view: 'issues' } }));
            expect(order[0]).toBe('restore');
            expect(setCurrentView).toHaveBeenCalledWith('issues');
        });

        it('delegates to detailPopstate handler first', () => {
            const detailPopstate = vi.fn((state) => {
                if (state.issueId) return true;
                return false;
            });
            configureRouter({ detailPopstate });
            initRouter();
            const event = new PopStateEvent('popstate', {
                state: { issueId: 'abc-123', view: 'issue' },
            });
            window.dispatchEvent(event);
            expect(detailPopstate).toHaveBeenCalledWith({ issueId: 'abc-123', view: 'issue' });
            // Should NOT have called standard navigateTo
            expect(setCurrentView).not.toHaveBeenCalled();
        });

        it('falls back to handleRoute on popstate with no state', () => {
            registerViews({ 'my-issues': vi.fn() });
            window.location.pathname = '/';
            initRouter();
            const event = new PopStateEvent('popstate', { state: null });
            window.dispatchEvent(event);
            // handleRoute should navigate to my-issues for /
            expect(setCurrentView).toHaveBeenCalledWith('my-issues');
        });
    });

    describe('configureRouter', () => {
        it('sets beforeNavigate callback', () => {
            const cleanup = vi.fn();
            configureRouter({ beforeNavigate: cleanup });
            registerViews({ 'issues': vi.fn() });
            navigateTo('issues', false);
            expect(cleanup).toHaveBeenCalledTimes(1);
        });

        it('sets restoreProject callback', () => {
            const restorer = vi.fn();
            configureRouter({ restoreProject: restorer });
            registerViews({ 'my-issues': vi.fn() });
            window.location.pathname = '/';
            handleRoute();
            expect(restorer).toHaveBeenCalledTimes(1);
        });

        it('sets issueNavigate callback', () => {
            const nav = vi.fn();
            configureRouter({ issueNavigate: nav });
            navigateToIssueByIdentifier('TEST-1');
            expect(nav).toHaveBeenCalledWith('TEST-1');
        });

        it('preserves previously set callbacks when updating partially', () => {
            const cleanup = vi.fn();
            const restorer = vi.fn();
            configureRouter({ beforeNavigate: cleanup });
            configureRouter({ restoreProject: restorer });
            registerViews({ 'my-issues': vi.fn() });
            // Both should be set
            navigateTo('my-issues', false);
            expect(cleanup).toHaveBeenCalled();
            window.location.pathname = '/';
            handleRoute();
            expect(restorer).toHaveBeenCalled();
        });
    });

    describe('resetRouter', () => {
        it('clears all registered views', () => {
            registerViews({ 'board': vi.fn(), 'settings': vi.fn() });
            expect(getValidViews()).toContain('board');
            resetRouter();
            expect(getValidViews()).toEqual([]);
        });

        it('clears all callbacks', () => {
            const cleanup = vi.fn();
            configureRouter({ beforeNavigate: cleanup });
            resetRouter();
            registerViews({ 'issues': vi.fn() });
            navigateTo('issues', false);
            expect(cleanup).not.toHaveBeenCalled();
        });

        it('allows initRouter to be called again', () => {
            const addEventSpy = vi.spyOn(window, 'addEventListener');
            initRouter();
            const firstCallCount = addEventSpy.mock.calls.filter(c => c[0] === 'popstate').length;
            // Without reset, second call is a no-op
            initRouter();
            const secondCallCount = addEventSpy.mock.calls.filter(c => c[0] === 'popstate').length;
            expect(secondCallCount).toBe(firstCallCount); // guard prevented double-add
            // After reset, can init again
            resetRouter();
            initRouter();
            const thirdCallCount = addEventSpy.mock.calls.filter(c => c[0] === 'popstate').length;
            expect(thirdCallCount).toBe(firstCallCount + 1);
            addEventSpy.mockRestore();
        });
    });

    describe('saveScrollPosition (CHT-1211 item 1)', () => {
        it('records the current href scroll offset', () => {
            window.location.href = 'http://localhost/issues';
            Object.defineProperty(window, 'scrollY', { value: 240, configurable: true });

            saveScrollPosition();

            // Verified indirectly via the popstate restore path below —
            // scrollPositions is a private module map.
            registerViews({ 'issues': vi.fn() });
            const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => cb());
            const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
            initRouter();
            window.dispatchEvent(new PopStateEvent('popstate', { state: { view: 'issues' } }));

            expect(scrollToSpy).toHaveBeenCalledWith(0, 240);
            rafSpy.mockRestore();
            scrollToSpy.mockRestore();
        });

        // CHT-1897 review C1: queued rows are painted before the restore, so
        // the position is not clamped by a half-painted list.
        it('finishes painting before restoring the scroll position', () => {
            const order = [];
            configureRouter({ beforeScrollRestore: () => order.push('paint') });
            registerViews({ 'issues': vi.fn() });
            const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => cb());
            const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => order.push('scroll'));
            initRouter();
            window.location.href = 'http://localhost/issues';
            Object.defineProperty(window, 'scrollY', { value: 900, configurable: true });
            saveScrollPosition();
            window.dispatchEvent(new PopStateEvent('popstate', { state: { view: 'issues' } }));
            expect(order.slice(0, 2)).toEqual(['paint', 'scroll']);
            rafSpy.mockRestore();
            scrollToSpy.mockRestore();
        });

        // Behavioral test for the actual bug: a detail view (simulated here
        // via a bare saveScrollPosition() call, mirroring what viewIssue/
        // viewEpic/viewSprint/viewDocument now do) records the list's scroll
        // position, and browser Back restores it instead of landing at the
        // top of the list (CHT-1211 item 1).
        it('restores list scroll position when browser Back returns from a detail view', () => {
            registerViews({ 'issues': vi.fn() });
            const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => cb());
            const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
            initRouter();

            // User is scrolled down the issues list...
            window.location.href = 'http://localhost/issues';
            Object.defineProperty(window, 'scrollY', { value: 480, configurable: true });

            // ...opens a detail view, which saves scroll position before
            // pushState (mirrors viewIssue()'s pushHistory branch)
            saveScrollPosition();
            window.location.href = 'http://localhost/issue/CHT-1';

            // Browser Back returns to the issues list URL via popstate
            window.location.href = 'http://localhost/issues';
            window.dispatchEvent(new PopStateEvent('popstate', { state: { view: 'issues' } }));

            expect(scrollToSpy).toHaveBeenCalledWith(0, 480);
            rafSpy.mockRestore();
            scrollToSpy.mockRestore();
        });
    });

    // CHT-2205: a detail page that loads asynchronously gets its scroll
    // back once it has painted, not on the next frame onto the old page.
    describe('restoring a detail page\'s scroll after it loads (CHT-2205)', () => {
        it('waits for the promise the detail handler returns', async () => {
            let finish;
            const load = new Promise((r) => { finish = r; });
            configureRouter({ detailPopstate: vi.fn(() => load) });
            const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => cb());
            const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
            initRouter();
            window.location.href = 'http://localhost/issue/ENG-2';
            Object.defineProperty(window, 'scrollY', { value: 900, configurable: true });
            saveScrollPosition();
            window.dispatchEvent(new PopStateEvent('popstate', { state: { issueId: 'i2' } }));
            expect(scrollToSpy).not.toHaveBeenCalledWith(0, 900);
            finish('rendered');
            await load;
            await Promise.resolve();
            expect(scrollToSpy).toHaveBeenCalledWith(0, 900);
            rafSpy.mockRestore();
            scrollToSpy.mockRestore();
        });

        it('an entry with no state waits for the detail route\'s load too', async () => {
            let finish;
            const load = new Promise((r) => { finish = r; });
            configureRouter({ detailRoute: vi.fn(() => load), detailPopstate: vi.fn(() => false) });
            const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => cb());
            const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
            initRouter();
            window.location.href = 'http://localhost/issue/ENG-4';
            window.location.pathname = '/issue/ENG-4';
            Object.defineProperty(window, 'scrollY', { value: 1400, configurable: true });
            saveScrollPosition();
            window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
            expect(scrollToSpy).not.toHaveBeenCalledWith(0, 1400);
            finish(true);
            await load;
            await Promise.resolve();
            expect(scrollToSpy).toHaveBeenCalledWith(0, 1400);
            rafSpy.mockRestore();
            scrollToSpy.mockRestore();
        });

        // CHT-2209: the Inbox and Dashboard paint a skeleton first.
        it('waits for the promise a view\'s handler returns, and tells it this is a Back', async () => {
            let finish;
            const load = new Promise((r) => { finish = r; });
            const inbox = vi.fn(() => load);
            registerViews({ inbox });
            const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => cb());
            const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
            initRouter();
            window.location.href = 'http://localhost/inbox';
            window.location.pathname = '/inbox';
            Object.defineProperty(window, 'scrollY', { value: 500, configurable: true });
            saveScrollPosition();
            window.dispatchEvent(new PopStateEvent('popstate', { state: { view: 'inbox' } }));
            expect(inbox).toHaveBeenCalledWith({ fromHistory: true });
            expect(scrollToSpy).not.toHaveBeenCalledWith(0, 500);
            finish();
            await load;
            await Promise.resolve();
            expect(scrollToSpy).toHaveBeenCalledWith(0, 500);
            rafSpy.mockRestore();
            scrollToSpy.mockRestore();
        });

        it.each([['wheel', false], ['sideways wheel', true], ['none', true]])('a slow load restores early, and not over the reader\'s own scroll (%s)', async (by, again) => {
            vi.useFakeTimers();
            let finish;
            const load = new Promise((r) => { finish = r; });
            registerViews({ inbox: () => load });
            const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => cb());
            const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
            initRouter();
            window.location.href = 'http://localhost/inbox';
            window.location.pathname = '/inbox';
            Object.defineProperty(window, 'scrollY', { value: 510, configurable: true });
            saveScrollPosition();
            window.dispatchEvent(new PopStateEvent('popstate', { state: { view: 'inbox' } }));
            vi.advanceTimersByTime(1600);
            expect(scrollToSpy).toHaveBeenCalledWith(0, 510);
            scrollToSpy.mockClear();
            const [dx, dy] = by === 'wheel' ? [0, 40] : [40, 3];
            if (by !== 'none') window.dispatchEvent(new WheelEvent('wheel', { deltaX: dx, deltaY: dy }));
            finish();
            await load;
            await Promise.resolve();
            expect(scrollToSpy.mock.calls.length > 0).toBe(again);
            vi.useRealTimers();
            rafSpy.mockRestore();
            scrollToSpy.mockRestore();
        });

        // PR #612 review I3: an address rewrite during the load (?project=
        // canonicalised, say) still restores the entry's own position.
        it('restores the entry\'s position even if its address is rewritten while loading', async () => {
            let finish;
            const load = new Promise((r) => { finish = r; });
            configureRouter({ detailPopstate: vi.fn(() => load) });
            const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => cb());
            const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
            initRouter();
            window.location.href = 'http://localhost/issues?project=x';
            Object.defineProperty(window, 'scrollY', { value: 333, configurable: true });
            saveScrollPosition();
            window.dispatchEvent(new PopStateEvent('popstate', { state: { issueId: 'i' } }));
            window.location.href = 'http://localhost/issues?project=ENG';
            finish('rendered');
            await load;
            await Promise.resolve();
            expect(scrollToSpy).toHaveBeenCalledWith(0, 333);
            rafSpy.mockRestore();
            scrollToSpy.mockRestore();
        });

        it('an older Back\'s load settling does not end a newer one\'s restore', async () => {
            const finishers = [];
            configureRouter({ detailPopstate: vi.fn(() => new Promise((r) => finishers.push(r))) });
            const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => cb());
            const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
            initRouter();
            window.location.href = 'http://localhost/issue/ENG-1';
            Object.defineProperty(window, 'scrollY', { value: 100, configurable: true });
            saveScrollPosition();
            window.location.href = 'http://localhost/issue/ENG-2';
            Object.defineProperty(window, 'scrollY', { value: 200, configurable: true });
            saveScrollPosition();
            window.dispatchEvent(new PopStateEvent('popstate', { state: { issueId: 'a' } }));
            // Listeners from earlier tests' initRouter() calls run too.
            const perEvent = finishers.length;
            window.location.href = 'http://localhost/issue/ENG-1';
            window.dispatchEvent(new PopStateEvent('popstate', { state: { issueId: 'b' } }));
            finishers.slice(0, perEvent).forEach(f => f('rendered'));
            await Promise.resolve(); await Promise.resolve();
            expect(scrollToSpy).not.toHaveBeenCalledWith(0, 200);
            // Still restoring: a clamp-scroll now is not recorded.
            Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
            window.dispatchEvent(new Event('scroll'));
            finishers.slice(perEvent).forEach(f => f('rendered'));
            await Promise.resolve(); await Promise.resolve();
            expect(scrollToSpy).toHaveBeenCalledWith(0, 100);
            rafSpy.mockRestore();
            scrollToSpy.mockRestore();
        });

        // PR #612 loop finding: two visits to one address in the history
        // keep their own positions (keyed by entry, the address as fallback).
        it('two visits to the same address keep their own positions', async () => {
            let state = { issueId: 'first' };
            const stateSpy = vi.spyOn(history, 'state', 'get').mockImplementation(() => state);
            const replaceSpy = vi.spyOn(history, 'replaceState').mockImplementation((s) => { state = s; });
            configureRouter({ detailPopstate: vi.fn(() => Promise.resolve('rendered')) });
            const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => cb());
            const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
            initRouter();
            window.location.href = 'http://localhost/issue/ENG-1';
            Object.defineProperty(window, 'scrollY', { value: 900, configurable: true });
            window.dispatchEvent(new Event('scroll'));
            const firstEntry = state;
            expect(firstEntry.scrollKey).toBeTruthy();
            // ...a link away and a link back: a new entry at the same address
            saveScrollPosition();
            state = { issueId: 'second' };
            Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
            window.dispatchEvent(new Event('scroll'));
            // Back, Back to the first visit
            state = firstEntry;
            window.dispatchEvent(new PopStateEvent('popstate', { state: firstEntry }));
            await Promise.resolve(); await Promise.resolve();
            expect(scrollToSpy).toHaveBeenCalledWith(0, 900);
            stateSpy.mockRestore();
            replaceSpy.mockRestore();
            rafSpy.mockRestore();
            scrollToSpy.mockRestore();
        });

        // Loop finding: leaving by Forward didn't save the page's scroll.
        it('saves the scroll as the user scrolls, but not while a Back is being restored', async () => {
            let finish;
            const load = new Promise((r) => { finish = r; });
            configureRouter({ detailPopstate: vi.fn(() => load) });
            const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => cb());
            const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
            initRouter();
            window.location.href = 'http://localhost/issue/ENG-5';
            Object.defineProperty(window, 'scrollY', { value: 640, configurable: true });
            window.dispatchEvent(new Event('scroll'));
            // A Back to ENG-5 while the browser clamps the page to 0
            window.dispatchEvent(new PopStateEvent('popstate', { state: { issueId: 'i5' } }));
            Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
            window.dispatchEvent(new Event('scroll'));
            finish('rendered');
            await load;
            await Promise.resolve();
            expect(scrollToSpy).toHaveBeenCalledWith(0, 640);
            rafSpy.mockRestore();
            scrollToSpy.mockRestore();
        });

        it('does not restore when the user navigated on while it loaded', async () => {
            let finish;
            const load = new Promise((r) => { finish = r; });
            configureRouter({ detailPopstate: vi.fn(() => load) });
            const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => cb());
            const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
            initRouter();
            window.location.href = 'http://localhost/issue/ENG-3';
            Object.defineProperty(window, 'scrollY', { value: 700, configurable: true });
            saveScrollPosition();
            window.dispatchEvent(new PopStateEvent('popstate', { state: { issueId: 'i3' } }));
            // The user navigates on before it loads (every forward
            // navigation saves its scroll first).
            saveScrollPosition();
            window.location.href = 'http://localhost/issue/ENG-9';
            finish('rendered');
            await load;
            await Promise.resolve();
            expect(scrollToSpy).not.toHaveBeenCalledWith(0, 700);
            rafSpy.mockRestore();
            scrollToSpy.mockRestore();
        });
    });

    describe('initRouter guard', () => {
        it('only adds popstate listener once', () => {
            const addEventSpy = vi.spyOn(window, 'addEventListener');
            initRouter();
            initRouter();
            initRouter();
            const popstateCalls = addEventSpy.mock.calls.filter(c => c[0] === 'popstate');
            expect(popstateCalls.length).toBe(1);
            addEventSpy.mockRestore();
        });
    });

    describe('navHref / syncNavHref (CHT-1205)', () => {
        afterEach(() => { mockProject = null; });

        it('adds this tab\'s current project to project-scoped views', () => {
            mockProject = 'p 1';
            expect(navHref('issues')).toBe('/issues?project=p%201');
            expect(navHref('my-issues')).toBe('/?project=p%201');
            expect(navHref('board')).toBe('/board?project=p%201');
        });

        it('ignores the saved project other tabs share (PR #567 review)', () => {
            mockProject = 'mine';
            getProjectFromUrl.mockReturnValue('theirs');
            expect(navHref('issues')).toBe('/issues?project=mine');
            mockProject = null;  // "All projects" in this tab
            expect(navHref('issues')).toBe('/issues');
        });

        it('names the project by key (CHT-2204)', () => {
            mockProject = 'proj-eng';
            expect(navHref('issues')).toBe('/issues?project=ENG');
        });

        it('keeps the Issues filters only on Issues and Board (CHT-2160)', () => {
            mockProject = 'p1';
            window.location.pathname = '/board';
            window.location.search = '?project=p9&status=done';
            expect(navHref('issues')).toBe('/issues?project=p1&status=done');
            expect(navHref('board')).toBe('/board?project=p1');
            window.location.pathname = '/inbox';
            window.location.search = '?kind=approvals&status=done';
            expect(navHref('issues')).toBe('/issues?project=p1');
        });

        it('Board keeps only the sprint of the Issues filters (CHT-467)', () => {
            mockProject = 'p1';
            window.location.pathname = '/issues';
            window.location.search = '?project=p1&status=done&sprint=current';
            expect(navHref('board')).toBe('/board?project=p1&sprint=current');
            window.location.pathname = '/inbox';
            window.location.search = '?sprint=current';
            expect(navHref('board')).toBe('/board?project=p1');
        });

        it('leaves team-wide views bare', () => {
            mockProject = 'p1';
            expect(navHref('settings')).toBe('/settings');
            expect(navHref('people')).toBe('/people');
            expect(navHref('inbox')).toBe('/inbox');
        });

        it('rewrites a link href to match, and ignores an element with no view', () => {
            mockProject = 'p2';
            const link = document.querySelector('[data-view="issues"]');
            link.setAttribute('href', '/issues');
            syncNavHref(link);
            expect(link.getAttribute('href')).toBe('/issues?project=p2');
            const bare = document.createElement('a');
            syncNavHref(bare);
            expect(bare.hasAttribute('href')).toBe(false);
            expect(() => syncNavHref(null)).not.toThrow();
        });

        it('syncAllNavHrefs covers sidebar items and the List/Board toggle', () => {
            mockProject = 'p3';
            document.body.innerHTML = `
                <nav class="sidebar-nav"><a class="nav-item" data-view="epics" href="/epics"></a></nav>
                <nav class="issues-layout-toggle"><a data-view="board" href="/board"></a></nav>`;
            syncAllNavHrefs();
            expect(document.querySelector('[data-view="epics"]').getAttribute('href')).toBe('/epics?project=p3');
            expect(document.querySelector('[data-view="board"]').getAttribute('href')).toBe('/board?project=p3');
        });
    });
});
