/**
 * Back to a page left on "All projects", through the real app (CHT-2161).
 *
 * Runs the real boot (DOMContentLoaded -> bootApp -> chooseCurrentProject
 * -> handleRoute) and the real popstate listener (restoreProject ->
 * detailPopstate / navigateTo). Only the API is mocked, as in
 * boot-detail-project.test.js.
 *
 * The ticket's repro: Board on All projects -> open a card -> switch to
 * ENG on the issue page -> Board -> Back, Back, Back. The board entry made
 * under All carries no ?project=, so Back to it used to fall back to the
 * saved project, ENG by then.
 *
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import fs from 'fs';
import path from 'path';

const TEAM = { id: 'team-1', name: 'Team One', key: 'T1' };
const APP = { id: 'p-app', team_id: 'team-1', name: 'App', key: 'APP' };
const ENG = { id: 'p-eng', team_id: 'team-1', name: 'Engineering', key: 'ENG' };
const ME = { id: 'user-1', name: 'Me', email: 'me@example.com' };
const ISSUE = {
    id: 'issue-5', identifier: 'APP-5', title: 'Fix the thing', description: '', status: 'todo',
    priority: 'medium', issue_type: 'task', project_id: 'p-app', labels: [],
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
};

vi.mock('./api.js', () => {
    const overrides = {
        getToken: vi.fn(() => 'token'),
        getMe: vi.fn(async () => ME),
        getMyTeams: vi.fn(async () => [TEAM]),
        getProjects: vi.fn(async () => [APP, ENG]),
        getTeamMembers: vi.fn(async () => [{ user_id: 'user-1', user_name: 'Me', user_email: 'me@example.com', role: 'owner' }]),
        getIssueByIdentifier: vi.fn(async () => ISSUE),
        getIssue: vi.fn(async () => ISSUE),
        getTicketRitualsStatus: vi.fn(async () => ({ pending_rituals: [], completed_rituals: [] })),
        queryIssues: vi.fn(async () => ({
            query: { filter: null, order_by: [] }, where: '', order: '', total: 0, skip: 0, limit: 50, issues: [],
        })),
    };
    const fallbacks = new Map();
    const api = new Proxy(overrides, {
        get(target, prop) {
            if (prop in target) return target[prop];
            if (typeof prop !== 'string' || prop === 'then') return undefined;
            if (!fallbacks.has(prop)) fallbacks.set(prop, vi.fn(async () => []));
            return fallbacks.get(prop);
        },
    });
    return { api, ApiClient: class {} };
});

// Back/Forward, settled: jsdom fires popstate on a later task.
const go = (step) => new Promise((resolve) => {
    window.addEventListener('popstate', () => resolve(), { once: true });
    history.go(step);
});

const switcher = () => document.getElementById('project-switcher');
const address = () => window.location.pathname + window.location.search;
const issuesHref = () => document.querySelector('.sidebar-nav .nav-item[data-view="issues"]')?.getAttribute('href');
const viewOnScreen = (view) => !document.getElementById(`${view}-view`).classList.contains('hidden');
const boardOnScreen = () => !document.getElementById('board-view').classList.contains('hidden');
const issueOnScreen = () => !document.getElementById('issue-detail-view').classList.contains('hidden')
    && document.querySelector('#issue-detail-content .issue-detail-title')?.textContent === ISSUE.title;

describe('Back to a page left on All projects restores All (CHT-2161)', () => {
    let app;
    let router;
    let detail;
    let state;
    let query;

    beforeAll(async () => {
        vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
        vi.stubGlobal('WebSocket', vi.fn(() => ({ addEventListener: vi.fn(), close: vi.fn(), send: vi.fn() })));
        const html = fs.readFileSync(path.resolve(__dirname, '..', 'templates', 'index.html'), 'utf-8');
        const { marked } = await import('marked');
        window.marked = marked;
        window.DOMPurify = (await import('dompurify')).default;

        vi.resetModules();
        document.body.innerHTML = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)[1];
        // "All projects" is the remembered choice; the address is the board.
        localStorage.clear();
        const storage = await import('./storage.js');
        storage.setSavedProject((await import('./projects.js')).ALL_PROJECTS);
        history.replaceState(null, '', '/board');

        const addListener = vi.spyOn(document, 'addEventListener');
        app = await import('./app.js');
        router = await import('./router.js');
        detail = await import('./issue-detail-view.js');
        state = await import('./state.js');
        query = await import('./query-view.js');
        const onReady = addListener.mock.calls.find(([type]) => type === 'DOMContentLoaded')[1];
        addListener.mockRestore();
        await onReady();
        await vi.waitFor(() => expect(boardOnScreen()).toBe(true), { timeout: 2000 });
    });

    afterAll(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        localStorage.clear();
    });

    it('boots on the board under All projects', () => {
        expect(state.getCurrentProject()).toBeNull();
        expect(switcher().value).toBe('');
        expect(address()).toBe('/board');
    });

    it('Back after switching on an issue page brings back All, not the later-chosen project', async () => {
        // Open a card: the issue (APP) is in All, so the switcher stays.
        await detail.viewIssue(ISSUE.id);
        await vi.waitFor(() => expect(issueOnScreen()).toBe(true), { timeout: 2000 });
        expect(address()).toBe('/issue/APP-5');
        expect(switcher().value).toBe('');

        // Switch to ENG on the issue page: back to the board, for ENG.
        app.switchProject('p-eng');
        await vi.waitFor(() => expect(address()).toBe('/board?project=ENG'));
        expect(switcher().value).toBe('p-eng');

        // Board again from the sidebar.
        router.navigateTo('board');
        expect(address()).toBe('/board?project=ENG');

        await go(-1);
        await vi.waitFor(() => expect(address()).toBe('/board?project=ENG'));
        expect(switcher().value).toBe('p-eng');

        // The issue entry was made under All projects.
        await go(-1);
        await vi.waitFor(() => {
            expect(window.location.pathname).toBe('/issue/APP-5');
            expect(issueOnScreen()).toBe(true);
        }, { timeout: 2000 });
        expect(state.getCurrentProject()).toBeNull();
        expect(switcher().value).toBe('');

        // And so was the first board entry: it used to show ENG.
        await go(-1);
        await vi.waitFor(() => {
            expect(address()).toBe('/board');
            expect(boardOnScreen()).toBe(true);
        }, { timeout: 2000 });
        expect(state.getCurrentProject()).toBeNull();
        expect(switcher().value).toBe('');
        // Links built from the saved project no longer name ENG.
        expect(document.querySelector('.sidebar-nav .nav-item[data-view="issues"]')?.getAttribute('href')).toBe('/issues');

        // Forward again restores ENG on the entry it was chosen on.
        await go(1);
        await vi.waitFor(() => expect(window.location.pathname).toBe('/issue/APP-5'));
        await go(1);
        await vi.waitFor(() => expect(address()).toBe('/board?project=ENG'));
        await vi.waitFor(() => expect(switcher().value).toBe('p-eng'));
    });

    // The tester's Issues-list repro: /issues on All -> an issue -> switch
    // to ENG -> Back, Back landed on ENG (fixed with CHT-2160's merge:
    // restoring saved filters no longer applies a saved project).
    it('Back to the Issues list left on All brings back All', async () => {
        app.switchProject('');
        await vi.waitFor(() => expect(state.getCurrentProject()).toBeNull());
        router.navigateTo('issues');
        await vi.waitFor(() => expect(viewOnScreen('issues')).toBe(true));
        expect(window.location.pathname).toBe('/issues');
        expect(new URLSearchParams(window.location.search).get('project')).toBeNull();

        await detail.viewIssue(ISSUE.id);
        await vi.waitFor(() => expect(issueOnScreen()).toBe(true), { timeout: 2000 });
        app.switchProject('p-eng');
        await vi.waitFor(() => expect(new URLSearchParams(window.location.search).get('project')).toBe('ENG'));
        expect(window.location.pathname).toBe('/issues');

        await go(-1);
        await vi.waitFor(() => expect(issueOnScreen()).toBe(true), { timeout: 2000 });
        expect(state.getCurrentProject()).toBeNull();

        await go(-1);
        await vi.waitFor(() => expect(viewOnScreen('issues')).toBe(true), { timeout: 2000 });
        // Let the list's own loading settle, then check it did not move.
        await new Promise((r) => setTimeout(r, 50));
        expect(window.location.pathname).toBe('/issues');
        expect(new URLSearchParams(window.location.search).get('project')).toBeNull();
        expect(state.getCurrentProject()).toBeNull();
        expect(switcher().value).toBe('');
        expect(issuesHref()).toBe('/issues');
    });

    // Forward onto a Query entry scoped to the whole team: the app's
    // project was left on APP, so the Issues link named APP.
    it('Forward onto a team-wide Query entry brings back All', async () => {
        app.switchProject('p-app');
        await vi.waitFor(() => expect(state.getCurrentProject()).toBe('p-app'));
        router.navigateTo('query');
        await vi.waitFor(() => expect(window.location.search).toContain('project=APP'));
        await vi.waitFor(() => expect(history.state?.project).toBe('p-app'));

        await query.setQueryScope('');
        expect(window.location.search).toContain('scope=team');
        expect(state.getCurrentProject()).toBeNull();
        expect(history.state).toMatchObject({ view: 'query', project: null });

        await go(-1);
        await vi.waitFor(() => expect(window.location.search).toContain('project=APP'));
        await vi.waitFor(() => expect(state.getCurrentProject()).toBe('p-app'));
        expect(issuesHref()).toBe('/issues?project=APP');

        await go(1);
        await vi.waitFor(() => expect(window.location.search).toContain('scope=team'));
        await vi.waitFor(() => expect(state.getCurrentProject()).toBeNull());
        expect(history.state).toMatchObject({ view: 'query', project: null });
        expect(issuesHref()).toBe('/issues');
    });
});
