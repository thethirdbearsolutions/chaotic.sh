/**
 * Tests for logbook.js: one principal's activity across the team, and
 * where they are listening (CHT-2252).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Small pages, so crossing one is cheap to render (CHT-2514).
vi.mock('./page-sizes.js', async (importOriginal) => ({ ...await importOriginal(), LOGBOOK_PAGE: 10 }));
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
vi.mock('./url-helpers.js', () => ({ keepEntryProject: (s) => s }));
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
    viewLogbook, runs, rowHtml, presenceHtml, abandonLogbookLoad, logbookPath, refresh, lapsedAt, tickLeases, _resetLogbook, _book,
} from './logbook.js';
import { saveScrollPosition } from './router.js';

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
        expect(api.getTeamActivities).toHaveBeenCalledWith('t1', 0, 10, { userId: 'u-q' });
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
        const page = Array.from({ length: 10 }, (_, i) => comment(`r${i}`, 'APP-1', 59 - i));
        api.getTeamActivities.mockResolvedValueOnce(page).mockResolvedValueOnce([comment('old', 'APP-9', 0)]);
        await viewLogbook('u-q', { push: false });
        expect(document.querySelector('.logbook-more')).not.toBeNull();
        await actions['logbook-more']();
        expect(api.getTeamActivities).toHaveBeenLastCalledWith('t1', 10, 10, { userId: 'u-q' });
        expect(_book().rows).toHaveLength(11);
        expect(_book().rows.at(-1).id).toBe('old');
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

    it('listens for documents too', () => {
        expect(Object.keys(handlers)).toEqual(expect.arrayContaining(['activity', 'comment', 'issue:updated', 'document']));
    });

    it('does not refresh once the reader has left', async () => {
        handlers.activity({ issue_id: 'x' }, { entity: 'activity' });
        abandonLogbookLoad();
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

describe('PR #645 review fixes', () => {
    const page = (n, from = 0) => Array.from({ length: n }, (_, i) => comment(`r${from + i}`, 'APP-1', 59, { created_at: new Date(Date.UTC(2026, 11, 12, 15, 0, 0, 0) - (from + i) * 1000).toISOString() }));

    it('a refresh after Older keeps every loaded row', async () => {
        api.getTeamActivities.mockResolvedValueOnce(page(10)).mockResolvedValueOnce(page(10, 10));
        await viewLogbook('u-q', { push: false });
        await actions['logbook-more']();
        const newer = [comment('n1', 'APP-1', 59, { created_at: '2026-12-12T16:00:00.000Z' })];
        api.getTeamActivities.mockResolvedValueOnce([...newer, ...page(9)]);
        await refresh();
        expect(_book().rows).toHaveLength(21);
        expect(_book().rows[0].id).toBe('n1');
    });

    it('a refresh after a short first page keeps the oldest rows', async () => {
        api.getTeamActivities.mockResolvedValueOnce(page(9));
        await viewLogbook('u-q', { push: false });
        const newer = Array.from({ length: 5 }, (_, i) => comment(`n${i}`, 'APP-1', 0, { created_at: `2026-12-12T16:00:0${i}.000Z` }));
        api.getTeamActivities.mockResolvedValueOnce([...newer, ...page(5)]);
        await refresh();
        expect(_book().rows).toHaveLength(14);
    });

    it('a refresh shows a comment as it is now', async () => {
        api.getTeamActivities.mockResolvedValueOnce([comment('a', 'APP-1', 2)]);
        await viewLogbook('u-q', { push: false });
        api.getTeamActivities.mockResolvedValueOnce([comment('a', 'APP-1', 2, { new_value: 'edited' })]);
        await refresh();
        expect(document.querySelector('.logbook-msg').textContent).toContain('edited');
    });

    it('a comment is not one big link, so its own links stay intact', () => {
        const html = rowHtml(comment('a', 'APP-1', 0, { new_value: 'see [the doc](https://example.com)' }));
        const box = document.createElement('div');
        box.innerHTML = html;
        expect(box.querySelector('.logbook-msg').tagName).toBe('DIV');
        expect(box.querySelector('.logbook-msg-link').getAttribute('href')).toBe('/issue/APP-1/chat#c-c-a');
        expect(box.querySelector('.chat-body a').getAttribute('href')).toBe('https://example.com');
    });

    it('a deleted comment is a line, not its old text', () => {
        const html = rowHtml(comment('a', 'APP-1', 0, { new_value: null }));
        expect(html).toContain('Deleted a comment');
        expect(html).not.toContain('logbook-msg');
    });

    it('Older stops being offered when the feed refuses to page further', async () => {
        api.getTeamActivities.mockResolvedValueOnce(page(10)).mockRejectedValueOnce(new Error('422'));
        await viewLogbook('u-q', { push: false });
        await actions['logbook-more']();
        expect(document.querySelector('.logbook-more')).toBeNull();
    });

    it('opening a comment remembers the reader\'s place first', async () => {
        api.getTeamActivities.mockResolvedValue([comment('a', 'APP-1', 2)]);
        await viewLogbook('u-q', { push: false });
        actions['logbook-open-chat']({ preventDefault() {} }, { ref: 'APP-1', commentId: 'c-a' });
        expect(saveScrollPosition).toHaveBeenCalled();
    });

    it('Back to the logbook just left repaints what was loaded, without scrolling', async () => {
        api.getTeamActivities.mockResolvedValueOnce(page(10)).mockResolvedValueOnce(page(10, 10));
        await viewLogbook('u-q', { push: true });
        await actions['logbook-more']();
        abandonLogbookLoad();
        document.getElementById('logbook-view').classList.add('hidden');
        window.scrollTo.mockClear();
        api.getTeamActivities.mockResolvedValue(page(10));
        expect(await viewLogbook('u-q', { push: false })).toBe(true);
        expect(document.querySelectorAll('.logbook-msg').length).toBe(20);
        expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it('names each kind of wait', async () => {
        const seen = (entry) => ({ server_started_at: at(0), entries: [{ user_id: 'u-q', seen_at: new Date().toISOString(), ...entry }] });
        api.getTeamActivities.mockResolvedValue([]);
        api.getTeamPresence.mockResolvedValueOnce(seen({ kind: 'team' }));
        await viewLogbook('u-q', { push: false });
        expect(document.getElementById('logbook-presence').textContent).toContain('the whole team');
        _resetLogbook();
        api.getTeamPresence.mockResolvedValueOnce(seen({ kind: 'document', document_id: 'd1', document_title: 'Plan' }));
        await viewLogbook('u-q', { push: false });
        expect(document.getElementById('logbook-presence').textContent).toContain('Plan');
        _resetLogbook();
        api.getTeamPresence.mockResolvedValueOnce(seen({ kind: 'issue' }));
        await viewLogbook('u-q', { push: false });
        expect(document.getElementById('logbook-presence').textContent).toContain('a ticket since deleted');
    });
});

describe('leases on the open tickets', () => {
    const soon = (m) => new Date(Date.now() + m * 60000).toISOString();
    const quill = { id: 'u-q', is_agent: true };

    it('a held ticket comes first, with its time left', async () => {
        api.getTeamActivities.mockResolvedValue([]);
        api.getTeamIssues.mockResolvedValueOnce([
            { id: 'i1', identifier: 'APP-1', title: 'Review', status: 'in_review', assignee: quill },
            { id: 'i2', identifier: 'APP-2', title: 'Build', status: 'in_progress', lease_expires_at: soon(90), assignee: quill },
        ]);
        await viewLogbook('u-q', { push: false });
        const cards = [...document.querySelectorAll('.logbook-card')];
        expect(cards[0].textContent).toContain('APP-2');
        expect(cards[0].querySelector('.lease-held').textContent).toMatch(/1h 29m left|1h 30m left/);
    });

    it('a ticket the lease ran out on is lapsed', async () => {
        const rows = [
            { id: 'x', issue_id: 'i3', activity_type: 'lease_expired', created_at: at(5) },
            { id: 'y', issue_id: 'i3', activity_type: 'status_changed', created_at: at(1) },
        ];
        api.getTeamActivities.mockResolvedValue(rows);
        api.getTeamIssues.mockResolvedValueOnce([{ id: 'i3', identifier: 'APP-3', title: 'Lapsed', status: 'todo', assignee: quill }]);
        await viewLogbook('u-q', { push: false });
        expect(document.querySelector('.logbook-card .lease-lapsed')).not.toBeNull();
    });

    it('lapsedAt: only when the newest thing about it is the lease running out, and it is back in todo', () => {
        const issue = { id: 'i', status: 'todo' };
        expect(lapsedAt(issue, [{ issue_id: 'i', activity_type: 'lease_expired', created_at: at(5) }])).toBe(at(5));
        expect(lapsedAt(issue, [
            { issue_id: 'i', activity_type: 'commented', created_at: at(6) },
            { issue_id: 'i', activity_type: 'lease_expired', created_at: at(5) },
        ])).toBeNull();
        expect(lapsedAt({ ...issue, status: 'in_progress' }, [{ issue_id: 'i', activity_type: 'lease_expired' }])).toBeNull();
    });
});

describe('lease review fixes (CHT-2256 review)', () => {
    const soon = (m) => new Date(Date.now() + m * 60000).toISOString();
    const ada = { id: 'u-a', is_agent: false };
    const quill = { id: 'u-q', is_agent: true };

    it('a tick changes only the chip, so focus on a card stays', async () => {
        api.getTeamActivities.mockResolvedValue([]);
        api.getTeamIssues.mockResolvedValueOnce([
            { id: 'i1', identifier: 'APP-1', title: 'Build', status: 'in_progress', lease_expires_at: soon(90), assignee: quill },
        ]);
        await viewLogbook('u-q', { push: false });
        const card = document.querySelector('.logbook-card');
        card.focus();
        tickLeases(Date.now() + 30 * 60000);
        expect(document.querySelector('.logbook-card')).toBe(card);
        expect(document.activeElement).toBe(card);
        expect(card.querySelector('.lease-held').textContent).toBe('59m left');
    });

    it('a lease running out while open refreshes, so the reads release it', async () => {
        api.getTeamActivities.mockResolvedValue([]);
        api.getTeamIssues.mockResolvedValue([
            { id: 'i1', identifier: 'APP-1', title: 'Build', status: 'in_progress', lease_expires_at: soon(1), assignee: quill },
        ]);
        await viewLogbook('u-q', { push: false });
        api.getTeamActivities.mockClear();
        tickLeases(Date.now() + 2 * 60000);
        expect(api.getTeamActivities).toHaveBeenCalled();
    });

    it('a person\'s lease ticks too', async () => {
        vi.useFakeTimers();
        api.getTeamRoster.mockResolvedValue?.({ members: [{ user_id: 'u-a', name: 'Ada', is_agent: false }], agents: [] });
        api.getTeamActivities.mockResolvedValue([]);
        api.getTeamIssues.mockResolvedValue([
            { id: 'i1', identifier: 'APP-1', title: 'Build', status: 'in_progress', lease_expires_at: soon(90), assignee: ada },
        ]);
        await viewLogbook('u-q', { push: false });
        _book().entry = { ..._book().entry, is_agent: false };
        abandonLogbookLoad();
        document.getElementById('logbook-view').classList.remove('hidden');
        expect(await viewLogbook('u-q', { push: false })).toBe(true);
        vi.advanceTimersByTime(16000);
        expect(document.querySelector('.lease-held').textContent).toMatch(/1h 29m left|1h 30m left/);
        vi.useRealTimers();
    });

    it('not lapsed when someone has touched the ticket since', () => {
        const rows = [{ issue_id: 'i', activity_type: 'lease_expired', created_at: at(5) }];
        expect(lapsedAt({ id: 'i', status: 'todo', updated_at: at(5) }, rows)).toBe(at(5));
        expect(lapsedAt({ id: 'i', status: 'todo', updated_at: at(9) }, rows)).toBeNull();
    });

    it('a lapsed ticket sorts by its status, after held ones', async () => {
        api.getTeamActivities.mockResolvedValue([{ id: 'x', issue_id: 'i2', activity_type: 'lease_expired', created_at: at(5) }]);
        api.getTeamIssues.mockResolvedValueOnce([
            { id: 'i2', identifier: 'APP-2', title: 'Lapsed', status: 'todo', assignee: quill },
            { id: 'i1', identifier: 'APP-1', title: 'Held', status: 'in_progress', lease_expires_at: soon(30), assignee: quill },
        ]);
        await viewLogbook('u-q', { push: false });
        expect([...document.querySelectorAll('.logbook-card-key')].map(e => e.textContent)).toEqual(['APP-1', 'APP-2']);
    });
});
