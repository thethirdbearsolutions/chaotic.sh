/**
 * A full load of an entry that recorded its project (CHT-2161): Back
 * across documents (from a typed address into an entry of the previous
 * document), a Forward without the back-forward cache, or a reload. The
 * entry was left on "All projects" and ENG is the saved project; the
 * load used to record ENG over the entry's All.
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

const switcher = () => document.getElementById('project-switcher');
const issuesHref = () => document.querySelector('.sidebar-nav .nav-item[data-view="issues"]')?.getAttribute('href');

describe('a full load of an entry left on All projects keeps All (CHT-2161)', () => {
    let state;

    beforeAll(async () => {
        vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
        vi.stubGlobal('WebSocket', vi.fn(() => ({ addEventListener: vi.fn(), close: vi.fn(), send: vi.fn() })));
        const html = fs.readFileSync(path.resolve(__dirname, '..', 'templates', 'index.html'), 'utf-8');
        const { marked } = await import('marked');
        window.marked = marked;
        window.DOMPurify = (await import('dompurify')).default;

        vi.resetModules();
        document.body.innerHTML = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)[1];
        localStorage.clear();
        (await import('./storage.js')).setSavedProject('p-eng');
        // The entry, as the previous document left it.
        history.replaceState({ view: 'board', scrollKey: 's1', project: null }, '', '/board');

        const addListener = vi.spyOn(document, 'addEventListener');
        await import('./app.js');
        state = await import('./state.js');
        const onReady = addListener.mock.calls.find(([type]) => type === 'DOMContentLoaded')[1];
        addListener.mockRestore();
        await onReady();
        await vi.waitFor(() => expect(document.getElementById('board-view').classList.contains('hidden')).toBe(false), { timeout: 2000 });
    });

    afterAll(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        localStorage.clear();
    });

    it('shows All projects and keeps the entry\'s record', async () => {
        await vi.waitFor(() => expect(state.getCurrentProject()).toBeNull());
        expect(switcher().value).toBe('');
        expect(window.location.pathname + window.location.search).toBe('/board');
        expect(history.state).toEqual({ view: 'board', scrollKey: 's1', project: null });
        expect(issuesHref()).toBe('/issues');
    });
});
