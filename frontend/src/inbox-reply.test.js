/**
 * Answering a mention from its Inbox row (CHT-2393), and rows headed by
 * what they are about (CHT-2394). Real delegation and keyboard handling.
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';

vi.mock('./api.js', () => ({
    api: {
        getInbox: vi.fn(() => Promise.resolve([])),
        getInboxUnreadCount: vi.fn(() => Promise.resolve({ unread_count: 0 })),
        markInboxRead: vi.fn(() => Promise.resolve({})),
        archiveInbox: vi.fn(() => Promise.resolve({})),
        replyInbox: vi.fn(() => Promise.resolve({ warnings: [] })),
    },
}));
vi.mock('./ui.js', () => ({
    showApiError: vi.fn(), isModalOpen: vi.fn(() => false), showToast: vi.fn(),
    showModal: vi.fn(), closeModal: vi.fn(), showMentionWarnings: vi.fn(),
}));
vi.mock('./issue-detail-view.js', () => ({ viewIssue: vi.fn() }));
vi.mock('./rituals-view.js', () => ({
    showRejectTicketRitualModal: vi.fn(), showCompleteTicketRitualModal: vi.fn(),
    completeGateRitual: vi.fn(), warnIfStillInLimbo: vi.fn(), showApproveWithNoteModal: vi.fn(),
}));
vi.mock('./documents.js', () => ({ viewDocument: vi.fn() }));
vi.mock('./gate-approvals.js', () => ({ formatRelativeTime: () => '2h ago', renderMarkdown: s => s || '' }));
vi.mock('./sprints.js', () => ({ loadLimboStatus: vi.fn() }));
vi.mock('./projects.js', () => ({ getProjects: () => [] }));

import { api } from './api.js';
import { showApiError, showToast, showMentionWarnings } from './ui.js';
import { getInboxEntries, setInboxEntries, setCurrentTeam, setCurrentView } from './state.js';
import { getCommentDraft, setCommentDraft } from './storage.js';
import { initEventDelegation } from './event-delegation.js';
import {
    renderInbox, loadInbox, resetInboxLocalState, collapseInboxExpand, recordInboxEvent,
    archiveInboxEntry, inboxRowHeadline, inboxRowExcerpt,
} from './inbox.js';

const MENTION = {
    id: 'm-1', kind: 'mention', title: 'Wren mentioned you in ENG-4', body: '@ada which timezone should it use?',
    issue_id: 'i-4', issue_identifier: 'ENG-4', issue_title: 'Weekly report',
    source_user_id: 'wren', source_user_name: 'Wren', recipient_user_id: 'ada',
    created_at: '2026-07-06T12:00:00Z', read_at: null,
    actions: [
        { kind: 'reply', method: 'POST', path: '/api/inbox/m-1/reply', note: 'required' },
        { kind: 'archive', method: 'POST', path: '/api/inbox/m-1/archive', note: 'none' },
    ],
};
const OTHER = {
    ...MENTION, id: 'm-2', issue_id: 'i-5', issue_identifier: 'ENG-5', issue_title: 'Other', created_at: '2026-07-06T11:00:00Z',
};

const box = () => document.querySelector('.inbox-reply-text');
const button = () => document.querySelector('[data-action="reply-inbox-entry"]');
const rows = () => [...document.querySelectorAll('.inbox-row')].map(r => r.dataset.entryId);
const settle = () => new Promise(r => setTimeout(r, 0));
const click = el => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
const press = (el, key, more = {}) => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }));
const open = () => click(document.querySelector('.inbox-row-toggle'));
function type(text) {
    box().focus();
    box().value = text;
    box().dispatchEvent(new Event('input', { bubbles: true }));
}

beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
    initEventDelegation();
});

beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetInboxLocalState();
    collapseInboxExpand();
    document.body.innerHTML = '<div id="inbox-list"></div><button id="elsewhere"></button>';
    setCurrentTeam({ id: 't' });
    setCurrentView('inbox');
    setInboxEntries([{ ...MENTION }, { ...OTHER }]);
    renderInbox();
});
afterEach(() => vi.useRealTimers());

describe('replying from a mention', () => {
    it('sends what was typed and drops the row without archiving it again', async () => {
        open();
        type('  Eastern  ');
        click(button());
        expect(api.replyInbox).toHaveBeenCalledWith('m-1', 'Eastern', { idempotencyKey: expect.any(String) });
        await settle();
        expect(rows()).toEqual(['m-2']);
        expect(api.archiveInbox).not.toHaveBeenCalled();
        expect(showToast).toHaveBeenCalledWith('Replied on ENG-4.', 'success');
        expect(showMentionWarnings).toHaveBeenCalledWith({ warnings: [] });
    });

    it('sends on Ctrl+Enter', async () => {
        open();
        type('Eastern');
        press(box(), 'Enter', { ctrlKey: true });
        await settle();
        expect(api.replyInbox).toHaveBeenCalledTimes(1);
    });

    it('sends nothing empty, and puts the cursor in the box', () => {
        open();
        click(button());
        expect(api.replyInbox).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(box());
    });

    it('ignores a second press while the first is on its way', () => {
        api.replyInbox.mockReturnValueOnce(new Promise(() => {}));
        open();
        type('Eastern');
        click(button());
        click(button());
        expect(api.replyInbox).toHaveBeenCalledTimes(1);
        expect(button().getAttribute('aria-busy')).toBe('true');
        expect(box().readOnly).toBe(true);
    });

    it('keeps the text after a failure, and resends it with the same key', async () => {
        api.replyInbox.mockRejectedValueOnce(new Error('offline'));
        open();
        type('Eastern');
        click(button());
        await settle();
        expect(showApiError).toHaveBeenCalled();
        expect(box().value).toBe('Eastern');
        expect(box().readOnly).toBe(false);
        click(button());
        await settle();
        const keys = api.replyInbox.mock.calls.map(c => c[2].idempotencyKey);
        expect(keys[0]).toBe(keys[1]);
        expect(rows()).toEqual(['m-2']);
    });

    it('uses a new key once the text changed', async () => {
        api.replyInbox.mockRejectedValue(new Error('offline'));
        open();
        type('Eastern');
        click(button());
        await settle();
        type('Pacific');
        click(button());
        await settle();
        api.replyInbox.mockResolvedValue({ warnings: [] });
        const keys = api.replyInbox.mock.calls.map(c => c[2].idempotencyKey);
        expect(keys[0]).not.toBe(keys[1]);
    });

    it('keeps what was typed when the row is closed and opened again', () => {
        open();
        type('Half a thou');
        open();
        expect(box()).toBeNull();
        open();
        expect(box().value).toBe('Half a thou');
    });

    it('holds a refresh until the reader leaves the box, then runs it', async () => {
        vi.useFakeTimers();
        open();
        type('Half');
        const typing = box();
        await loadInbox({ background: true });
        expect(api.getInbox).not.toHaveBeenCalled();
        expect(box()).toBe(typing);
        document.getElementById('elsewhere').focus();
        await vi.advanceTimersByTimeAsync(300);
        expect(api.getInbox).toHaveBeenCalledTimes(1);
    });

    it('Escape leaves the box with the row still open', () => {
        open();
        type('Half');
        press(box(), 'Escape');
        expect(document.activeElement.classList.contains('inbox-row-toggle')).toBe(true);
        expect(box()).not.toBeNull();
    });

    it('a refresh held while typing runs once the reply is sent, without a focusout', async () => {
        open();
        type('Eastern');
        await loadInbox({ background: true });
        expect(api.getInbox).not.toHaveBeenCalled();
        press(box(), 'Enter', { ctrlKey: true });
        await settle();
        expect(api.getInbox).toHaveBeenCalledTimes(1);
    });

    it('answered elsewhere while typing: says so and sends nothing', async () => {
        open();
        type('Eastern');
        recordInboxEvent('archived', { id: 'm-1' });
        expect(document.querySelector('.inbox-reply-gone').textContent).toContain('Already answered');
        expect(box().value).toBe('Eastern');
        type('Eastern!');
        click(button());
        await settle();
        expect(api.replyInbox).not.toHaveBeenCalled();
        expect(Object.keys(localStorage).filter(k => k.includes('m-1'))).toEqual([]);
    });

    it('answered elsewhere: what was typed moves to the comment box of the ticket', async () => {
        setCommentDraft('i-4', 'Started there');
        open();
        type('Eastern');
        recordInboxEvent('archived', { id: 'm-1' });
        expect(document.querySelector('.inbox-reply-gone').textContent).toContain('What you typed is in the comment box there');
        expect(box().readOnly).toBe(true);
        expect(getCommentDraft('i-4')).toBe('Started there\n\nEastern');
        setCommentDraft('i-4', null);
    });

    it('does not say a reply failed when its answer is lost but the entry was archived', async () => {
        let fail;
        api.replyInbox.mockReturnValueOnce(new Promise((_, no) => { fail = no; }));
        open();
        type('Eastern');
        click(button());
        recordInboxEvent('archived', { id: 'm-1' });
        fail(new Error('offline'));
        await settle();
        expect(showApiError).not.toHaveBeenCalled();
        expect(showToast).toHaveBeenCalledWith(expect.stringContaining('most likely posted'), 'info');
        expect(rows()).toEqual(['m-2']);
    });

    it('says so when the server refuses a second answer', async () => {
        api.replyInbox.mockRejectedValueOnce(Object.assign(new Error('This was already answered'), {
            status: 409, detail: { error_code: 'inbox_entry_archived', message: 'This was already answered' },
        }));
        open();
        type('Eastern');
        click(button());
        await settle();
        expect(showApiError).toHaveBeenCalled();
        expect(box().value).toBe('Eastern');
        // No event said so: the row stops offering it all the same, and the text is not lost.
        expect(button().getAttribute('aria-disabled')).toBe('true');
        expect(getCommentDraft('i-4')).toBe('Eastern');
        setCommentDraft('i-4', null);
    });

    it('a reply still being posted elsewhere can be tried again', async () => {
        api.replyInbox.mockRejectedValueOnce(Object.assign(new Error('In flight'), {
            status: 409, detail: { error_code: 'idempotency_in_flight', message: 'In flight' },
        }));
        open();
        type('Eastern');
        click(button());
        await settle();
        expect(button().getAttribute('aria-disabled')).toBeNull();
        expect(getCommentDraft('i-4')).toBeNull();
    });

    it('forgets what was typed once the entry is archived', async () => {
        open();
        type('Half');
        expect(Object.keys(localStorage).some(k => k.includes('m-1'))).toBe(true);
        await archiveInboxEntry('m-1');
        expect(Object.keys(localStorage).some(k => k.includes('m-1'))).toBe(false);
    });

    it('is not offered once the entry is settled, or without the action', () => {
        open();
        recordInboxEvent('resolved', { ids: ['m-1'] });
        expect(box()).toBeNull();
        setInboxEntries([{ ...MENTION, id: 'm-3', actions: [] }]);
        collapseInboxExpand();
        renderInbox();
        open();
        expect(box()).toBeNull();
        expect(button()).toBeNull();
        expect(getInboxEntries()).toHaveLength(1);
    });
});

describe('coming back to the Inbox (CHT-2209)', () => {
    const selected = () => document.querySelector('.inbox-row.keyboard-selected')?.dataset.entryId;

    it('selects the row that was opened; a fresh visit starts at the top', async () => {
        api.getInbox.mockResolvedValue([{ ...MENTION }, { ...OTHER }]);
        click(document.querySelectorAll('.inbox-row-toggle')[1]);
        click(document.querySelector('.inbox-row[data-entry-id="m-2"] [data-action="open-inbox-full"]'));
        await loadInbox({ focusFirst: true, returning: true });
        expect(selected()).toBe('m-2');
        await loadInbox({ focusFirst: true });
        expect(selected()).toBe('m-1');
        api.getInbox.mockResolvedValue([{ ...MENTION }]);
        await loadInbox({ focusFirst: true, returning: true });
        expect(selected()).toBe('m-1');
        api.getInbox.mockResolvedValue([]);
    });
});

describe('what a row says', () => {
    const line = e => [inboxRowHeadline(e), inboxRowExcerpt(e)];

    it('a mention: the ticket, then who said what', () => {
        expect(line(MENTION)).toEqual(['Weekly report', 'Wren: which timezone should it use?']);
        expect(line({ ...MENTION, body: '@ada' })).toEqual(['Weekly report', 'Wren: @ada']);
    });

    it('cuts a long comment, which is part of the row button\'s name', () => {
        expect(inboxRowExcerpt({ ...MENTION, body: 'word '.repeat(800) }).length).toBeLessThan(250);
    });

    it('a mention on a document: the document, once', () => {
        const entry = { ...MENTION, issue_id: null, issue_identifier: null, issue_title: null, document_id: 'd', document_title: 'Plan' };
        expect(line(entry)).toEqual(['Plan', 'Wren: which timezone should it use?']);
        setInboxEntries([entry]);
        renderInbox();
        expect(document.querySelector('.inbox-row-source')).toBeNull();
    });

    it('an assignment: the ticket, not its title twice', () => {
        const entry = { ...MENTION, kind: 'assignment', title: 'Wren assigned you ENG-4', body: 'Weekly report' };
        expect(line(entry)).toEqual(['Weekly report', 'Wren assigned you this']);
        expect(inboxRowExcerpt({ ...entry, source_user_name: null })).toBe('Assigned to you');
        setInboxEntries([{ ...entry, actions: [] }]);
        renderInbox();
        open();
        expect(document.querySelector('.inbox-expanded-body')).toBeNull();
    });

    it('a decision: the ticket, then which ritual and what was attested', () => {
        const review = { ...MENTION, kind: 'review_requested', ritual_name: 'design-review', body: 'Two options' };
        expect(line(review)).toEqual(['Weekly report', 'design-review · Wren: Two options']);
        expect(line({ ...review, kind: 'gate_pending', body: 'Is it safe?' })).toEqual(['Weekly report', 'design-review · Is it safe?']);
    });

    it('anything else, or an older server, keeps the stored title', () => {
        const old = { ...MENTION, issue_title: undefined };
        expect(line(old)).toEqual(['Wren mentioned you in ENG-4', '@ada which timezone should it use?']);
        const approved = { ...MENTION, kind: 'review_approved', title: 'Ada approved design-review on ENG-4', body: 'Option B' };
        expect(line(approved)).toEqual(['Ada approved design-review on ENG-4', 'Option B']);
    });
});
