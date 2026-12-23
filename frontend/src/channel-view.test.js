/**
 * Tests for channel-view.js: a ticket's or document's comments as a live
 * chat (CHT-2251).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Small pages, so crossing one is cheap to render (CHT-2514).
vi.mock('./page-sizes.js', async (importOriginal) => ({ ...await importOriginal(), CHAT_PAGE: 3 }));
vi.mock('./event-delegation.js', () => ({ registerActions: vi.fn() }));
vi.mock('./issue-detail-view.js', () => ({
    viewIssueByPath: vi.fn(),
    formatActivityActor: (a) => a.user_name,
    formatActivityText: (a) => `changed ${a.field_name} to ${a.new_value}`,
}));
vi.mock('./teams.js', () => ({ getMembers: () => [{ user_id: 'u-ada', user_name: 'Ada', user_email: 'ada@example.com' }] }));
vi.mock('./agents.js', () => ({ getAgents: () => [{ id: 'u-q', name: 'Quill', mention_handle: 'quill' }] }));
vi.mock('./documents.js', () => ({ viewDocument: vi.fn() }));
vi.mock('./projects.js', () => ({ followDetailProject: vi.fn() }));
vi.mock('./mention-autocomplete.js', () => ({
    setupMentionAutocomplete: vi.fn(),
    getMentionables: (members, agents) => [
        ...members.map(m => ({ id: m.user_id, name: m.user_name, handle: 'ada', isAgent: false })),
        ...agents.map(a => ({ id: a.id, name: a.name, handle: a.mention_handle, isAgent: true })),
    ],
}));
vi.mock('./ui.js', () => ({ showApiError: vi.fn(), showMentionWarnings: vi.fn(), showToast: vi.fn() }));
vi.mock('./router.js', () => ({ navigateTo: vi.fn(), runNavigationCleanup: vi.fn(), saveScrollPosition: vi.fn() }));

const handlers = {};
vi.mock('./ws.js', () => ({
    subscribe: vi.fn((pattern, fn) => { handlers[pattern] = fn; return () => {}; }),
}));

const me = { id: 'u-ada', name: 'Ada' };
vi.mock('./state.js', () => ({ getCurrentUser: () => me }));

vi.mock('./api.js', () => ({
    api: {
        getIssueByIdentifier: vi.fn(),
        getCommentsPage: vi.fn(),
        getDocument: vi.fn(),
        getDocumentCommentsPage: vi.fn(),
        getActivities: vi.fn(),
        createComment: vi.fn(),
        createDocumentComment: vi.fn(),
    },
}));

import { api } from './api.js';
import { navigateTo, runNavigationCleanup } from './router.js';
import {
    viewChannel, messageHtml, addComments, belongsHere, channelPath, abandonChannelLoad, _resetChannel, _channel,
    identityOf, participants, eventHtml,
} from './channel-view.js';
import { registerActions } from './event-delegation.js';
import { followDetailProject } from './projects.js';

// The action table, captured before beforeEach's resetAllMocks clears the record.
const actions = registerActions.mock.calls[0][0];

const at = (min) => new Date(Date.UTC(2026, 11, 12, 15, min)).toISOString();
const comment = (id, author, min, extra = {}) => ({
    id, issue_id: 'iss-1', author_id: author, author_name: author === 'u-ada' ? 'Ada' : 'Quill',
    author: { id: author, name: 'x', is_agent: author !== 'u-ada' },
    content: `message ${id}`, created_at: at(min), updated_at: at(min), recipients: [], ...extra,
});

beforeEach(() => {
    document.body.innerHTML = '<div class="main-content"></div>';
    vi.resetAllMocks();
    window.scrollTo = vi.fn();
    _resetChannel();
    api.getIssueByIdentifier.mockResolvedValue({ id: 'iss-1', identifier: 'APP-1', title: 'Channel', project_id: 'p-1' });
});

afterEach(() => {
    document.body.innerHTML = '';
});

describe('channelPath', () => {
    it('names the chat under its issue or document', () => {
        expect(channelPath('issue', 'APP-1')).toBe('/issue/APP-1/chat');
        expect(channelPath('document', 'a b')).toBe('/document/a%20b/chat');
    });
});

describe('messageHtml', () => {
    it('shows whom a message was addressed to', () => {
        const html = messageHtml(comment('c1', 'u-q', 0, { recipients: [{ id: 'u-t', name: 'Tern' }] }), null, me);
        expect(html).toContain('<span class="chat-chip" data-who="');
        expect(html).toContain('>Tern</span>');
        expect(html).not.toContain('chat-msg-to-me');
    });

    it('marks a message addressed to the reader', () => {
        const html = messageHtml(comment('c1', 'u-q', 0, { recipients: [{ id: 'u-ada', name: 'Ada' }] }), null, me);
        expect(html).toContain('chat-msg-to-me');
    });

    it('groups an unaddressed follow-up by the same author', () => {
        const first = comment('c1', 'u-q', 0);
        expect(messageHtml(comment('c2', 'u-q', 2), first, me)).toContain('chat-msg-cont');
        expect(messageHtml(comment('c2', 'u-q', 9), first, me)).not.toContain('chat-msg-cont');
        expect(messageHtml(comment('c2', 'u-ada', 2), first, me)).not.toContain('chat-msg-cont');
        const addressed = comment('c2', 'u-q', 2, { recipients: [{ id: 'u-t', name: 'Tern' }] });
        expect(messageHtml(addressed, first, me)).not.toContain('chat-msg-cont');
    });

    it('escapes names', () => {
        const c = comment('c1', 'u-q', 0, { author_name: '<b>x</b>', recipients: [{ id: 'u-t', name: '<i>y</i>' }] });
        const html = messageHtml(c, null, me);
        expect(html).not.toContain('<b>x</b>');
        expect(html).not.toContain('<i>y</i>');
    });
});

describe('viewChannel', () => {
    it('loads every page of comments and shows them oldest first', async () => {
        const many = Array.from({ length: 3 }, (_, i) => comment(`c${i}`, 'u-q', 0));
        api.getCommentsPage
            .mockResolvedValueOnce(many)
            .mockResolvedValueOnce([comment('last', 'u-q', 1)]);
        await viewChannel('issue', 'APP-1', { push: false });
        expect(api.getCommentsPage).toHaveBeenNthCalledWith(1, 'iss-1', { skip: 0, limit: 3 });
        expect(api.getCommentsPage).toHaveBeenNthCalledWith(2, 'iss-1', { skip: 3, limit: 3 });
        expect(runNavigationCleanup).toHaveBeenCalled();
        const ids = [...document.querySelectorAll('.chat-msg')].map(m => m.dataset.commentId);
        expect(ids).toEqual(['c0', 'c1', 'c2', 'last']);
    });

    it('says when there is nothing yet', async () => {
        api.getCommentsPage.mockResolvedValueOnce([]);
        await viewChannel('issue', 'APP-1', { push: false });
        expect(document.querySelector('.chat-empty')).not.toBeNull();
    });

    // CHT-2158: /issue/ENG-2/chat loaded with another project saved
    it('shows a ticket\'s project in the switcher, after its entry is pushed', async () => {
        api.getCommentsPage.mockResolvedValueOnce([]);
        const push = vi.spyOn(history, 'pushState');
        await viewChannel('issue', 'APP-1');
        expect(followDetailProject).toHaveBeenCalledWith('p-1', { kind: 'issue', refs: ['APP-1', 'APP-1', 'iss-1'] });
        expect(push.mock.invocationCallOrder[0]).toBeLessThan(followDetailProject.mock.invocationCallOrder[0]);
        push.mockRestore();
    });

    it('leaves the switcher alone for a document\'s chat', async () => {
        api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Doc', project_id: 'p-1' });
        api.getDocumentCommentsPage.mockResolvedValueOnce([]);
        await viewChannel('document', 'doc-1', { push: false });
        expect(followDetailProject).not.toHaveBeenCalled();
    });
});

describe('live comments', () => {
    beforeEach(async () => {
        api.getCommentsPage.mockResolvedValueOnce([comment('c1', 'u-q', 0)]);
        await viewChannel('issue', 'APP-1', { push: false });
    });

    it('appends a new comment on this issue once', () => {
        handlers.comment(comment('c2', 'u-ada', 1), { type: 'created' });
        handlers.comment(comment('c2', 'u-ada', 1), { type: 'created' });
        expect(document.querySelectorAll('.chat-msg').length).toBe(2);
        expect(_channel().comments.map(c => c.id)).toEqual(['c1', 'c2']);
    });

    it('ignores other issues and document comments', () => {
        handlers.comment({ ...comment('x', 'u-q', 1), issue_id: 'other' }, { type: 'created' });
        handlers.comment({ ...comment('y', 'u-q', 1), document_id: 'iss-1' }, { type: 'created' });
        expect(document.querySelectorAll('.chat-msg').length).toBe(1);
    });

    it('shows an edit in place', () => {
        handlers.comment({ ...comment('c1', 'u-q', 0), content: 'changed', updated_at: at(3) }, { type: 'updated' });
        expect(document.querySelector('.chat-msg').textContent).toContain('changed');
        expect(document.querySelector('.chat-msg').textContent).toContain('(edited)');
    });

    it('reloads the whole log after a reconnect, edits and deletes included', async () => {
        api.getCommentsPage.mockResolvedValueOnce([
            { ...comment('c1', 'u-q', 0), content: 'edited meanwhile' }, comment('c3', 'u-q', 4),
        ]);
        handlers['connection:reconnected']();
        await vi.waitFor(() => expect(document.querySelectorAll('.chat-msg').length).toBe(2));
        expect(document.querySelector('.chat-msg').textContent).toContain('edited meanwhile');
        expect(api.getCommentsPage).toHaveBeenLastCalledWith('iss-1', { skip: 0, limit: 3 });
    });

    it('keeps time order when an older comment arrives after a newer one', () => {
        handlers.comment(comment('c4', 'u-q', 9), { type: 'created' });
        handlers.comment(comment('c2', 'u-ada', 3), { type: 'created' });
        const ids = [...document.querySelectorAll('.chat-msg')].map(m => m.dataset.commentId);
        expect(ids).toEqual(['c1', 'c2', 'c4']);
    });

    it('redraws only the edited message', () => {
        handlers.comment(comment('c2', 'u-ada', 1), { type: 'created' });
        const other = document.querySelector('[data-comment-id="c2"]');
        handlers.comment({ ...comment('c1', 'u-q', 0), content: 'changed', updated_at: at(3) }, { type: 'updated' });
        expect(document.querySelector('[data-comment-id="c2"]')).toBe(other);
        expect(document.querySelectorAll('.chat-day').length).toBe(1);
    });

    it('does nothing once another view is showing', () => {
        document.getElementById('channel-view').classList.add('hidden');
        handlers.comment(comment('c2', 'u-ada', 1), { type: 'created' });
        expect(_channel().comments.length).toBe(1);
    });
});

describe('belongsHere / addComments without a channel', () => {
    it('is a no-op', () => {
        expect(belongsHere({ issue_id: 'iss-1' })).toBe(false);
        expect(addComments([comment('c1', 'u-q', 0)])).toBe(0);
    });
});

describe('review fixes (PR #644)', () => {
    it('a load overtaken by a navigation paints nothing', async () => {
        let release;
        api.getCommentsPage.mockReturnValueOnce(new Promise(r => { release = r; }));
        const opening = viewChannel('issue', 'APP-1', { push: false });
        await vi.waitFor(() => expect(api.getCommentsPage).toHaveBeenCalled());
        abandonChannelLoad(); // the router's beforeNavigate
        release([comment('c1', 'u-q', 0)]);
        expect(await opening).toBe(false);
        expect(document.getElementById('channel-view')).toBeNull();
    });

    it('catches up on what was posted while the log loaded', async () => {
        api.getCommentsPage
            .mockResolvedValueOnce([comment('c1', 'u-q', 0)])
            .mockResolvedValueOnce([comment('c2', 'u-ada', 1)]);
        await viewChannel('issue', 'APP-1', { push: false });
        await vi.waitFor(() => expect(document.querySelectorAll('.chat-msg').length).toBe(2));
        expect(api.getCommentsPage).toHaveBeenLastCalledWith('iss-1', { after: 'c1', limit: 3 });
    });

    it('a chat that cannot load, opened by address, falls back to Home', async () => {
        api.getIssueByIdentifier.mockRejectedValueOnce(new Error('404'));
        expect(await viewChannel('issue', 'NOPE-1', { push: false })).toBe(false);
        expect(navigateTo).toHaveBeenCalledWith('my-issues', false);
    });

    it('keeps text typed while a message was sending', async () => {
        api.getCommentsPage.mockResolvedValue([]);
        await viewChannel('issue', 'APP-1', { push: false });
        let release;
        api.createComment.mockReturnValueOnce(new Promise(r => { release = r; }));
        const box = document.getElementById('channel-composer');
        box.value = 'first';
        box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        box.value = 'first second';
        release(comment('c9', 'u-ada', 5, { content: 'first' }));
        await vi.waitFor(() => expect(box.value).toBe('second'));
    });

    it('leaves when its ticket is deleted', async () => {
        api.getCommentsPage.mockResolvedValue([]);
        await viewChannel('issue', 'APP-1', { push: false });
        handlers['issue:deleted']({ id: 'iss-1' });
        expect(navigateTo).toHaveBeenCalledWith('my-issues');
        expect(_channel()).toBeNull();
    });
});

describe('the chat look (CHT-2251)', () => {
    beforeEach(async () => {
        localStorage.clear();
        api.getIssueByIdentifier.mockResolvedValue({ id: 'iss-1', identifier: 'APP-1', title: 'Channel', project_id: 'p1', status: 'in_progress' });
        api.getActivities.mockResolvedValue([]);
    });

    it('gives each person one colour, the same every time', () => {
        expect(identityOf('u-q')).toBe(identityOf('u-q'));
        expect(identityOf('u-q')).toBeGreaterThanOrEqual(0);
        expect(identityOf('u-q')).toBeLessThan(8);
    });

    it('lists participants, most recently heard first, then the only-addressed', () => {
        const people = participants([
            comment('c1', 'u-q', 0, { recipients: [{ id: 'u-x', name: 'Xan' }] }),
            comment('c2', 'u-ada', 1),
        ]);
        expect(people.map(p => p.id)).toEqual(['u-ada', 'u-q', 'u-x']);
        expect(people[2].lastAt).toBeNull();
    });

    it('shows ticket events between the messages, in time order', async () => {
        api.getCommentsPage.mockResolvedValue([comment('c1', 'u-q', 0), comment('c2', 'u-q', 9)]);
        api.getActivities.mockResolvedValue([
            { id: 'a2', activity_type: 'commented', created_at: at(9), user_id: 'u-q' },
            { id: 'a1', activity_type: 'status_changed', field_name: 'status', new_value: 'done', created_at: at(4), user_id: 'u-ada', user_name: 'Ada' },
        ]);
        await viewChannel('issue', 'APP-1', { push: false });
        const order = [...document.querySelectorAll('.chat-msg, .chat-event')].map(n => n.dataset.commentId || n.dataset.eventId);
        expect(order).toEqual(['c1', 'a1', 'c2']);
    });

    it('marks where the reader left off', async () => {
        localStorage.setItem('chaotic.chat.lastRead.iss-1', 'c1');
        api.getCommentsPage.mockResolvedValueOnce([comment('c1', 'u-q', 0), comment('c2', 'u-q', 9)]).mockResolvedValue([]);
        await viewChannel('issue', 'APP-1', { push: false });
        const line = document.querySelector('.chat-new');
        expect(line).not.toBeNull();
        expect(line.nextElementSibling.dataset.commentId).toBe('c2');
    });

    it('Reply addresses the author once', async () => {
        api.getCommentsPage.mockResolvedValue([comment('c1', 'u-q', 0)]);
        await viewChannel('issue', 'APP-1', { push: false });
        actions['channel-reply']({}, { userId: 'u-q' });
        actions['channel-reply']({}, { userId: 'u-q' });
        expect(document.getElementById('channel-composer').value).toBe('@quill ');
    });

    it('an event line names who did it', () => {
        const html = eventHtml({ id: 'a1', activity_type: 'status_changed', field_name: 'status', new_value: 'done', created_at: at(0), user_id: 'u-ada', user_name: 'Ada' });
        expect(html).toContain('Ada');
        expect(html).toContain('data-who=');
    });
});
