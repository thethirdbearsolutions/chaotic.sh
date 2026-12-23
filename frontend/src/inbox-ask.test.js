/**
 * The question that came with an assignment, in its opened Inbox entry
 * (CHT-2398). Real delegation, and the ticket page's own rule for finding it.
 */
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

vi.mock('./api.js', () => ({
    api: {
        getInbox: vi.fn(() => Promise.resolve([])),
        getInboxUnreadCount: vi.fn(() => Promise.resolve({ unread_count: 0 })),
        markInboxRead: vi.fn(() => Promise.resolve({})),
        archiveInbox: vi.fn(() => Promise.resolve({})),
        getIssue: vi.fn(), getActivities: vi.fn(), getCommentsPage: vi.fn(), getComments: vi.fn(),
        createComment: vi.fn(() => Promise.resolve({ id: 'c-9', created_at: '2026-07-06T13:00:00Z' })),
        updateIssue: vi.fn(() => Promise.resolve({ id: 'i-4' })),
    },
}));
vi.mock('./ui.js', () => ({
    showApiError: vi.fn(), isModalOpen: vi.fn(() => true), showToast: vi.fn(),
    showModal: vi.fn(), closeModal: vi.fn(), showMentionWarnings: vi.fn(),
}));
vi.mock('./issue-detail-view.js', () => ({ viewIssue: vi.fn() }));
vi.mock('./rituals-view.js', () => ({
    showRejectTicketRitualModal: vi.fn(), showCompleteTicketRitualModal: vi.fn(),
    completeGateRitual: vi.fn(), showApproveWithNoteModal: vi.fn(),
}));
vi.mock('./documents.js', () => ({ viewDocument: vi.fn() }));
vi.mock('./gate-approvals.js', () => ({ formatRelativeTime: () => '2h ago', renderMarkdown: s => `<p>${s}</p>` }));
vi.mock('./sprints.js', () => ({ loadLimboStatus: vi.fn() }));
vi.mock('./projects.js', () => ({ getProjects: () => [] }));

import { api } from './api.js';
import { showToast } from './ui.js';
import { setInboxEntries, setCurrentTeam, setCurrentUser, setCurrentView } from './state.js';
import { buildAssignees } from './assignees.js';
import { initEventDelegation } from './event-delegation.js';
import { renderInbox, resetInboxLocalState, collapseInboxExpand, refreshOpenAsk, loadInbox } from './inbox.js';

const AT = '2026-07-06T12:00:00Z';
const ENTRY = {
    id: 'a-1', kind: 'assignment', title: 'Wren assigned you ENG-4', body: 'Weekly report',
    issue_id: 'i-4', issue_identifier: 'ENG-4', issue_title: 'Weekly report',
    source_user_id: 'wren', source_user_name: 'Wren', recipient_user_id: 'ada', created_at: AT, read_at: AT,
};
const ISSUE = { id: 'i-4', assignee_id: 'ada', creator_id: 'ada', status: 'todo', created_at: '2026-07-01T00:00:00Z' };
const ASSIGNED = { activity_type: 'assigned', user_id: 'wren', user_name: 'Wren', new_value: 'ada', created_at: AT };
const QUESTION = { id: 'c-1', author_id: 'wren', content: 'Which timezone? I suggest UTC.', created_at: '2026-07-06T12:00:01Z' };

const settle = () => new Promise(r => setTimeout(r, 0));
const click = el => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
const panel = () => document.querySelector('.inbox-row-expanded-panel');
const button = () => document.querySelector('[data-action="reassign-inbox-entry"]');
const toggle = async () => { click(document.querySelector('.inbox-row-toggle')); await settle(); };

beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
    initEventDelegation();
});

beforeEach(() => {
    vi.clearAllMocks();
    resetInboxLocalState();
    collapseInboxExpand();
    document.body.innerHTML = '<div id="inbox-list"></div><h2 id="modal-title"></h2><div id="modal-content"></div>';
    setCurrentTeam({ id: 't' });
    setCurrentUser({ id: 'ada' });
    setCurrentView('inbox');
    api.getIssue.mockResolvedValue(ISSUE);
    api.getActivities.mockResolvedValue([ASSIGNED]);
    api.getCommentsPage.mockResolvedValue([QUESTION]);
    setInboxEntries([{ ...ENTRY }]);
    renderInbox();
});

const plain = () => {
    expect(panel().querySelector('.inbox-ask')).toBeNull();
    expect(panel().textContent).toContain('Wren assigned you this');
    expect(button().textContent).toBe('Reassign back to Wren');
};

describe('an assignment that came with a question', () => {
    it('shows it, and answers it from there', async () => {
        await toggle();
        expect(panel().querySelector('.inbox-ask').textContent).toBe('Which timezone? I suggest UTC.');
        expect(panel().querySelector('.inbox-expanded-source').textContent).toBe('Wren asks you');
        expect(api.getCommentsPage).toHaveBeenCalledWith('i-4', { since: '2026-07-06T11:50:00.000Z', limit: 1000 });

        expect(button().textContent).toBe('Answer and reassign to Wren');
        click(button());
        expect(document.getElementById('modal-title').textContent).toBe('Answer Wren on ENG-4');
        expect(document.querySelector('.reassign-question').textContent).toBe('Which timezone? I suggest UTC.');
        document.getElementById('inbox-reassign-comment').value = 'agree';
        document.getElementById('inbox-reassign-form').dispatchEvent(new Event('submit', { cancelable: true }));
        await settle();
        await settle();
        expect(api.createComment).toHaveBeenCalledWith('i-4', 'agree');
        expect(api.updateIssue).toHaveBeenCalledWith('i-4', { assignee_id: 'wren' });
        expect(document.querySelector('.inbox-row')).toBeNull();
    });

    it.each([
        ['it came without a word', () => api.getCommentsPage.mockResolvedValue([])],
        ['the reader has answered', () => api.getCommentsPage.mockResolvedValue([
            QUESTION, { id: 'c-2', author_id: 'ada', content: 'agree', created_at: '2026-07-06T12:30:00Z' },
        ])],
        ['someone else has given it to them since', () => {
            api.getActivities.mockResolvedValue([{ ...ASSIGNED, user_id: 'quill', user_name: 'Quill' }]);
            api.getCommentsPage.mockResolvedValue([{ ...QUESTION, author_id: 'quill' }]);
        }],
        ['the ticket is no longer theirs', () => api.getIssue.mockResolvedValue({ ...ISSUE, assignee_id: 'bob' })],
    ])('is an ordinary assignment when %s', async (_why, arrange) => {
        arrange();
        await toggle();
        plain();
    });

    it('goes once it was answered on the ticket, and the entry is opened again', async () => {
        await toggle();
        api.getCommentsPage.mockResolvedValue([
            QUESTION, { id: 'c-2', author_id: 'ada', content: 'agree', created_at: '2026-07-06T12:30:00Z' },
        ]);
        await toggle();
        await toggle();
        plain();
    });

    it('finds the reader\'s answer past the first thousand comments', async () => {
        api.getCommentsPage.mockResolvedValue(Array.from({ length: 1000 }, (_, i) => (i ? { ...QUESTION, id: `n-${i}`, author_id: 'bob' } : QUESTION)));
        api.getComments.mockResolvedValue([{ id: 'c-2', author_id: 'ada', content: 'agree', created_at: '2026-07-07T12:30:00Z' }]);
        await toggle();
        plain();
    });

    const answered = [QUESTION, { id: 'c-2', author_id: 'ada', content: 'agree', created_at: '2026-07-06T12:30:00Z' }];
    const send = async (text) => {
        document.getElementById('inbox-reassign-comment').value = text;
        document.getElementById('inbox-reassign-form').dispatchEvent(new Event('submit', { cancelable: true }));
        await settle();
        await settle();
    };

    it.each([
        ['went to someone else', { assignee_id: 'bob' }], ['was closed', { status: 'done' }],
    ])('sends nothing when the ticket %s meanwhile, and stops asking', async (_why, change) => {
        await toggle();
        click(button());
        api.getIssue.mockResolvedValue({ ...ISSUE, ...change });
        await send('agree');
        expect(api.createComment).not.toHaveBeenCalled();
        expect(api.updateIssue).not.toHaveBeenCalled();
        expect(showToast).toHaveBeenCalledWith('ENG-4 is no longer waiting on you, so nothing was sent.', 'warning');
        plain();
    });

    it('is not brought back by an earlier, slower lookup', async () => {
        let late;
        api.getCommentsPage.mockReturnValueOnce(new Promise(r => { late = r; }));
        await toggle();
        await toggle();
        api.getCommentsPage.mockResolvedValue(answered);
        await toggle();
        late([QUESTION]);
        await settle();
        plain();
    });

    it('appears when it is posted while the row is open', async () => {
        api.getCommentsPage.mockResolvedValue([]);
        await toggle();
        api.getCommentsPage.mockResolvedValue([QUESTION]);
        refreshOpenAsk('another-ticket');
        await settle();
        plain();
        refreshOpenAsk('i-4');
        await settle();
        expect(panel().querySelector('.inbox-ask')).not.toBeNull();
    });

    it('is looked up again by a background refresh', async () => {
        await toggle();
        api.getCommentsPage.mockResolvedValue(answered);
        api.getInbox.mockResolvedValue([{ ...ENTRY }]);
        await loadInbox({ background: true });
        await settle();
        plain();
    });

    it('is not shown on the entry of an earlier assignment by the same person', async () => {
        setInboxEntries([{ ...ENTRY, created_at: '2026-07-05T12:00:00Z' }]);
        renderInbox();
        await toggle();
        plain();
    });

    it('offers nothing back to someone who has left', async () => {
        buildAssignees(() => [{ user_id: 'ada', id: 'ada', name: 'Ada' }], () => []);
        await toggle();
        expect(button()).toBeNull();
        expect(api.getIssue).not.toHaveBeenCalled();
        buildAssignees(() => [], () => []);
    });

    it('says so when it cannot be looked up, and tries again', async () => {
        api.getIssue.mockRejectedValue(new Error('offline'));
        await toggle();
        plain();
        expect(panel().textContent).toContain("Couldn't load what Wren asked, if anything.");
        api.getIssue.mockResolvedValue(ISSUE);
        click(document.querySelector('[data-action="retry-inbox-ask"]'));
        await settle();
        expect(panel().querySelector('.inbox-ask')).not.toBeNull();
        expect(panel().textContent).not.toContain("Couldn't load");
    });

    it('links tickets, and says when it was edited', async () => {
        api.getCommentsPage.mockResolvedValue([{ ...QUESTION, content: 'ENG-7 first?', updated_at: '2026-07-06T12:20:00Z' }]);
        await toggle();
        expect(panel().querySelector('.inbox-ask a').getAttribute('href')).toBe('/issue/ENG-7');
        expect(panel().querySelector('.inbox-expanded-source').textContent).toBe('Wren asks you (edited)');
    });

    it('asks nothing for a mention', async () => {
        setInboxEntries([{ ...ENTRY, kind: 'mention' }]);
        renderInbox();
        await toggle();
        expect(api.getIssue).not.toHaveBeenCalled();
    });
});
