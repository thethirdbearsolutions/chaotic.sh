/**
 * Tests for channel-view.js: a ticket's or document's comments as a live
 * chat (CHT-2251).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('./event-delegation.js', () => ({ registerActions: vi.fn() }));
vi.mock('./issue-detail-view.js', () => ({ viewIssueByPath: vi.fn() }));
vi.mock('./documents.js', () => ({ viewDocument: vi.fn() }));
vi.mock('./mention-autocomplete.js', () => ({ setupMentionAutocomplete: vi.fn() }));
vi.mock('./ui.js', () => ({ showApiError: vi.fn(), showMentionWarnings: vi.fn() }));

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
        createComment: vi.fn(),
        createDocumentComment: vi.fn(),
    },
}));

import { api } from './api.js';
import {
    viewChannel, messageHtml, addComments, belongsHere, channelPath, _resetChannel, _channel,
} from './channel-view.js';

const at = (min) => new Date(Date.UTC(2026, 11, 12, 15, min)).toISOString();
const comment = (id, author, min, extra = {}) => ({
    id, issue_id: 'iss-1', author_id: author, author_name: author === 'u-ada' ? 'Ada' : 'Quill',
    author: { id: author, name: 'x', is_agent: author !== 'u-ada' },
    content: `message ${id}`, created_at: at(min), updated_at: at(min), recipients: [], ...extra,
});

beforeEach(() => {
    document.body.innerHTML = '<div class="main-content"></div>';
    vi.clearAllMocks();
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
        expect(html).toContain('→ Tern');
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
        const many = Array.from({ length: 1000 }, (_, i) => comment(`c${i}`, 'u-q', 0));
        api.getCommentsPage
            .mockResolvedValueOnce(many)
            .mockResolvedValueOnce([comment('last', 'u-q', 1)]);
        await viewChannel('issue', 'APP-1', { push: false });
        expect(api.getCommentsPage).toHaveBeenNthCalledWith(1, 'iss-1', { skip: 0, limit: 1000 });
        expect(api.getCommentsPage).toHaveBeenNthCalledWith(2, 'iss-1', { skip: 1000, limit: 1000 });
        const ids = [...document.querySelectorAll('.chat-msg')].map(m => m.dataset.commentId);
        expect(ids.length).toBe(1001);
        expect(ids.at(-1)).toBe('last');
    });

    it('says when there is nothing yet', async () => {
        api.getCommentsPage.mockResolvedValueOnce([]);
        await viewChannel('issue', 'APP-1', { push: false });
        expect(document.querySelector('.chat-empty')).not.toBeNull();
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

    it('catches up after a reconnect from its last message', async () => {
        api.getCommentsPage.mockResolvedValueOnce([comment('c3', 'u-q', 4)]);
        handlers['connection:reconnected']();
        await vi.waitFor(() => expect(document.querySelectorAll('.chat-msg').length).toBe(2));
        expect(api.getCommentsPage).toHaveBeenLastCalledWith('iss-1', { after: 'c1', limit: 1000 });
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
