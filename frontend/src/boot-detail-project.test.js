/**
 * The project switcher on an issue page, through the real app (CHT-2158).
 *
 * Runs the real boot (DOMContentLoaded -> bootApp -> chooseCurrentProject
 * -> handleRoute -> viewIssueByPath -> viewIssue) and the real popstate
 * listener (restoreProject -> detailPopstate -> viewIssue). Only the API is
 * mocked, as in boot-assignee.test.js.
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
const issueOnScreen = () => !document.getElementById('issue-detail-view').classList.contains('hidden')
    && document.querySelector('#issue-detail-content .issue-detail-title')?.textContent === ISSUE.title;

describe('the switcher on an issue page follows the issue (CHT-2158)', () => {
    let app;

    beforeAll(async () => {
        vi.stubGlobal('WebSocket', vi.fn(() => ({ addEventListener: vi.fn(), close: vi.fn(), send: vi.fn() })));
        const html = fs.readFileSync(path.resolve(__dirname, '..', 'templates', 'index.html'), 'utf-8');
        const { marked } = await import('marked');
        window.marked = marked;
        window.DOMPurify = (await import('dompurify')).default;

        vi.resetModules();
        document.body.innerHTML = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)[1];
        // ENG is the remembered project; the address is APP's issue.
        localStorage.clear();
        (await import('./storage.js')).setSavedProject('p-eng');
        history.replaceState(null, '', '/issue/APP-5');

        const addListener = vi.spyOn(document, 'addEventListener');
        app = await import('./app.js');
        const onReady = addListener.mock.calls.find(([type]) => type === 'DOMContentLoaded')[1];
        addListener.mockRestore();
        await onReady();
        await vi.waitFor(() => expect(issueOnScreen()).toBe(true), { timeout: 2000 });
    });

    afterAll(() => {
        vi.unstubAllGlobals();
        localStorage.clear();
    });

    it('on a full load, shows the issue\'s project, with no stale ?project= and APP links', async () => {
        await vi.waitFor(() => expect(switcher().value).toBe('p-app'));
        expect(window.location.pathname + window.location.search).toBe('/issue/APP-5');
        expect(issuesHref()).toBe('/issues?project=APP');
    });

    it('after switching to ENG and pressing Back, shows APP again', async () => {
        app.switchProject('p-eng');
        // A full load's list view is the dashboard: the switch goes there.
        await vi.waitFor(() => expect(window.location.pathname + window.location.search).toBe('/?project=ENG'));
        expect(switcher().value).toBe('p-eng');
        expect(issuesHref()).toBe('/issues?project=ENG');

        history.back();
        await vi.waitFor(() => {
            expect(window.location.pathname).toBe('/issue/APP-5');
            expect(issueOnScreen()).toBe(true);
            expect(switcher().value).toBe('p-app');
        }, { timeout: 2000 });
        expect(window.location.search).toBe('');
        expect(issuesHref()).toBe('/issues?project=APP');
    });
});
