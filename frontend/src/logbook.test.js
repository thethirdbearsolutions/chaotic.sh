/**
 * Tests for logbook.js: one principal's activity across the team, and
 * where they are listening (CHT-2252).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('./event-delegation.js', () => ({ registerActions: vi.fn() }));
vi.mock('./issue-detail-view.js', () => ({
    formatActivityText: (a) => `changed ${a.field_name} to ${a.new_value}`,
}));
vi.mock('./channel-view.js', () => ({
    identityOf: () => 3,
    channelPath: (kind, ref) => `/${kind}/${encodeURIComponent(ref)}/chat`,
    viewChannel: vi.fn(),
}));
vi.mock('./documents.js', () => ({ viewDocument: vi.fn() }));
vi.mock('./people.js', () => ({ getRoster: () => roster, viewPerson: vi.fn() }));
vi.mock('./router.js', () => ({ navigateTo: vi.fn(), runNavigationCleanup: vi.fn(), saveScrollPosition: vi.fn() }));

const handlers = {};
vi.mock('./ws.js', () => ({
    subscribe: vi.fn((pattern, fn) => { handlers[pattern] = fn; return () => {}; }),
}));
vi.mock('./state.js', () => ({ getCurrentTeam: () => ({ id: 't1' }) }));
vi.mock('./api.js', () => ({
    api: {
        getTeamActivities: vi.fn(),
        getTeamIssues: vi.fn(),
        getTeamPresence: vi.fn(),
        getTeamRoster: vi.fn(),
    },
}));

const roster = [{ user_id: 'u-q', name: 'Quill', is_agent: true, mention_handle: 'quill' }];

import { api } from './api.js';
import { viewPerson } from './people.js';
import { viewChannel } from './channel-view.js';
import { registerActions } from './event-delegation.js';
import {
    viewLogbook, runs, rowHtml, presenceHtml, abandonLogbookLoad, logbookPath, _resetLogbook, _book,
} from './logbook.js';

const actions = registerActions.mock.calls[0][0];
const at = (min) => new Date(Date.UTC(2026, 11, 12, 15, min)).toISOString();
const comment = (id, ref, min, extra = {}) => ({
    id, issue_id: `iss-${ref}`, issue_identifier: ref, issue_title: `Title ${ref}`, user_id: 'u-q',
    activity_type: 'commented', new_value: `said ${id}`, comment_id: `c-${id}`, recipients: [], created_at: at(min), ...extra,
});

beforeEach(() => {
    document.body.innerHTML = '<div class="main-content"></div>';
    vi.resetAllMocks();
    window.scrollTo = vi.fn();
    _resetLogbook();
    api.getTeamIssues.mockResolvedValue([]);
    api.getTeamPresence.mockResolvedValue({ server_started_at: at(0), entries: [] });
});

afterEach(() => {
    _resetLogbook();
});

describe('runs', () => {
    it('groups consecutive rows on one ticket, on one day', () => {
        const grouped = runs([comment('a', 'APP-1', 9), comment('b', 'APP-1', 8), comment('c', 'APP-2', 7), comment('d', 'APP-1', 6)]);
        expect(grouped.map(r => r.rows.length)).toEqual([2, 1, 1]);
    });
});

describe('rowHtml', () => {
    it('links a comment into its chat at the message, with whom it reached', () => {
        const html = rowHtml(comment('a', 'APP-1', 0, { recipients: [{ id: 'u-t', name: 'Tern' }] }));
        expect(html).toContain('href="/issue/APP-1/chat#c-c-a"');
        expect(html).toContain('>Tern</span>');
        expect(html).toContain('said a');
    });

    it('shows other activity as an event line', () => {
        const html = rowHtml({ id: 'e', issue_id: 'i', issue_identifier: 'APP-1', activity_type: 'status_changed', field_name: 'status', new_value: 'done', created_at: at(0) });
        expect(html).toContain('logbook-event');
        expect(html).toContain('changed status to done');
    });

    it('names a document action', () => {
        const html = rowHtml({ id: 'e', document_id: 'd1', document_title: 'Notes', activity_type: 'doc_created', created_at: at(0) });
        expect(html).toContain('Created the document');
    });

    it('escapes comment text through the renderer', () => {
        const html = rowHtml(comment('a', 'APP-1', 0, { new_value: '<img src=x onerror=alert(1)>' }));
        expect(html).not.toContain('onerror=alert');
    });
});

describe('viewLogbook', () => {
    it('loads one principal\'s rows and shows their open work and presence', async () => {
        api.getTeamActivities.mockResolvedValue([comment('a', 'APP-1', 2)]);
        api.getTeamIssues.mockResolvedValue([{ identifier: 'APP-2', title: 'Open one', status: 'in_progress' }]);
        api.getTeamPresence.mockResolvedValue({
            server_started_at: at(0),
            entries: [{ user_id: 'u-q', issue_identifier: 'APP-1', issue_title: 'Channel', seen_at: new Date().toISOString() }],
        });
        expect(await viewLogbook('u-q', { push: false })).toBe(true);
        expect(api.getTeamActivities).toHaveBeenCalledWith('t1', 0, 100, { userId: 'u-q' });
        expect(document.querySelector('.logbook-card').textContent).toContain('APP-2');
        expect(document.querySelector('.logbook-presence-live').textContent).toContain('Listening on');
        expect(document.querySelector('.logbook-run-head').textContent).toContain('APP-1');
    });

    it('says when an agent has not been seen since the server started', async () => {
        api.getTeamActivities.mockResolvedValue([]);
        await viewLogbook('u-q', { push: false });
        expect(document.querySelector('.logbook-presence-idle').textContent).toContain('since the server started');
        expect(document.querySelector('.logbook-empty')).not.toBeNull();
    });

    it('a load overtaken by navigation paints nothing', async () => {
        let release;
        api.getTeamActivities.mockReturnValueOnce(new Promise(r => { release = r; }));
        const opening = viewLogbook('u-q', { push: false });
        abandonLogbookLoad();
        release([]);
        expect(await opening).toBe(false);
        expect(document.getElementById('logbook-view')).toBeNull();
    });

    it('falls back to the profile when the feed cannot load', async () => {
        api.getTeamActivities.mockRejectedValue(new Error('500'));
        expect(await viewLogbook('u-q', { push: false })).toBe(false);
        expect(viewPerson).toHaveBeenCalledWith('u-q', false);
    });

    it('offers older rows when the first page is full, and appends them', async () => {
        const page = Array.from({ length: 100 }, (_, i) => comment(`r${i}`, 'APP-1', 59 - (i % 60)));
        api.getTeamActivities.mockResolvedValueOnce(page).mockResolvedValueOnce([comment('old', 'APP-9', 0)]);
        await viewLogbook('u-q', { push: false });
        expect(document.querySelector('.logbook-more')).not.toBeNull();
        await actions['logbook-more']();
        expect(api.getTeamActivities).toHaveBeenLastCalledWith('t1', 100, 100, { userId: 'u-q' });
        expect(_book().rows).toHaveLength(101);
        expect(document.querySelector('.logbook-more')).toBeNull();
    });

    it('opens a comment in its chat at the message', async () => {
        api.getTeamActivities.mockResolvedValue([comment('a', 'APP-1', 2)]);
        await viewLogbook('u-q', { push: false });
        actions['logbook-open-chat']({ preventDefault() {} }, { ref: 'APP-1', commentId: 'c-a' });
        expect(location.pathname + location.hash).toBe('/issue/APP-1/chat#c-c-a');
        expect(viewChannel).toHaveBeenCalledWith('issue', 'APP-1', { push: false });
    });
});

describe('live', () => {
    beforeEach(async () => {
        vi.useFakeTimers();
        api.getTeamActivities.mockResolvedValue([]);
        await viewLogbook('u-q', { push: false });
        api.getTeamActivities.mockClear();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('ignores someone else\'s comment', async () => {
        handlers.comment({ author_id: 'u-other' }, { entity: 'comment' });
        await vi.advanceTimersByTimeAsync(2500);
        expect(api.getTeamActivities).not.toHaveBeenCalled();
    });

    it('refreshes once for a burst of activity', async () => {
        handlers.comment({ author_id: 'u-q' }, { entity: 'comment' });
        handlers.activity({ issue_id: 'x' }, { entity: 'activity' });
        await vi.advanceTimersByTimeAsync(2500);
        expect(api.getTeamActivities).toHaveBeenCalledTimes(1);
    });

    it('refreshes presence while open', async () => {
        api.getTeamPresence.mockClear();
        await vi.advanceTimersByTimeAsync(15500);
        expect(api.getTeamPresence).toHaveBeenCalledTimes(1);
        abandonLogbookLoad();
        await vi.advanceTimersByTimeAsync(30000);
        expect(api.getTeamPresence).toHaveBeenCalledTimes(1);
    });
});

describe('presenceHtml', () => {
    it('is empty without an open logbook', () => {
        expect(presenceHtml()).toBe('<span id="logbook-presence"></span>');
    });

    it('logbookPath names the person', () => {
        expect(logbookPath('u q')).toBe('/people/u%20q/logbook');
    });
});
