/**
 * Review and gate entries decided in the Inbox (CHT-2031): the open row
 * shows the attestation rather than the ritual's prompt, and offers
 * Approve / Sign off, Comment… and Send back… when the server says the
 * viewer may decide. Plus the type filter.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('./api.js', () => ({
    api: {
        getInbox: vi.fn(() => Promise.resolve([])),
        getInboxUnreadCount: vi.fn(() => Promise.resolve({ unread_count: 0 })),
        markInboxRead: vi.fn(() => Promise.resolve({})),
        archiveInbox: vi.fn(() => Promise.resolve({})),
        getTicketRitualsStatus: vi.fn(),
        approveTicketRitual: vi.fn(() => Promise.resolve({})),
        completeTicketGateRitual: vi.fn(() => Promise.resolve({})),
        createComment: vi.fn(() => Promise.resolve({ id: 'c1' })),
        markAllInboxRead: vi.fn(() => Promise.resolve({ marked_count: 0 })),
        getLimboStatus: vi.fn(),
        approveAttestation: vi.fn(() => Promise.resolve({})),
        completeGateRitual: vi.fn(() => Promise.resolve({})),
        getIssue: vi.fn(() => Promise.resolve({ id: 'issue' })),
        getActivities: vi.fn(() => Promise.resolve([])),
        getDocument: vi.fn(() => Promise.resolve({ id: 'doc' })),
    },
}));
vi.mock('./ui.js', () => ({
    showApiError: vi.fn(),
    isModalOpen: vi.fn(() => false),
    showToast: vi.fn(),
    showModal: vi.fn(),
    closeModal: vi.fn(),
    showMentionWarnings: vi.fn(),
}));
vi.mock('./event-delegation.js', () => ({ registerActions: vi.fn() }));
vi.mock('./issue-detail-view.js', () => ({ viewIssue: vi.fn() }));
vi.mock('./documents.js', () => ({ viewDocument: vi.fn() }));
vi.mock('./gate-approvals.js', () => ({
    formatRelativeTime: vi.fn(() => '2h ago'),
    renderMarkdown: vi.fn(s => `<p>${s}</p>`),
}));
vi.mock('./rituals-view.js', () => ({
    showApproveWithNoteModal: vi.fn(),
    showRejectTicketRitualModal: vi.fn(),
    showCompleteTicketRitualModal: vi.fn(),
    completeGateRitual: vi.fn(), warnIfStillInLimbo: vi.fn(),
}));
vi.mock('./projects.js', () => ({ getProjects: vi.fn(() => []) }));
vi.mock('./sprints.js', () => ({ loadLimboStatus: vi.fn() }));
vi.mock('./inline-dropdown.js', () => ({ updateDetailViewField: vi.fn() }));
vi.mock('./rich-composer.js', () => ({ clearComposer: vi.fn(), setComposer: vi.fn() }));
vi.mock('./state.js', () => {
    let entries = [];
    let unread = 0;
    return {
        getCurrentTeam: vi.fn(() => ({ id: 'team-1' })),
        getCurrentUser: vi.fn(() => ({ id: 'me' })),
        getInboxEntries: vi.fn(() => entries),
        setInboxEntries: vi.fn(e => { entries = e; }),
        getInboxUnreadCount: vi.fn(() => unread),
        setInboxUnreadCount: vi.fn(n => { unread = n; }),
        setSelectedInboxIndex: vi.fn(),
        getCurrentProject: vi.fn(() => null),
        getCurrentView: vi.fn(() => 'inbox'),
    };
});

import { api } from './api.js';
import * as uiMocks from './ui.js';
import { showApiError, showToast, closeModal } from './ui.js';
import { showApproveWithNoteModal, showRejectTicketRitualModal, showCompleteTicketRitualModal, completeGateRitual, warnIfStillInLimbo } from './rituals-view.js';
import { setInboxEntries, getInboxEntries, getInboxUnreadCount, getCurrentProject, getCurrentView } from './state.js';
import { getProjects } from './projects.js';
import { loadLimboStatus } from './sprints.js';
import { registerActions } from './event-delegation.js';
import {
    renderInbox, toggleInboxEntryExpand, collapseInboxExpand, resetInboxLocalState,
    decideInboxEntry, submitInboxComment, showInboxCommentModal, setInboxKindFilter, loadInbox,
    markAllInboxRead, setInboxUnreadFilter, applyInboxKindFromUrl, archiveInboxEntryElement,
    recordInboxEvent, openReassignInboxDialog, reassignInboxEntry, refreshWorkUnderWay,
} from './inbox.js';

const actions = Object.assign({}, ...registerActions.mock.calls.map(c => c[0]));
const press = (name, data) => actions[name]({ preventDefault: vi.fn() }, data);
const flush = () => new Promise(r => setTimeout(r, 0));

const PROMPT = 'Does this ticket have clear acceptance criteria?';
const NOTE = 'Spec linked in the description; criteria are the three bullets.';

const REVIEW = {
    id: 'review-1',
    kind: 'review_requested',
    title: 'Review requested: design-review on PRJ-7',
    body: NOTE,
    issue_id: 'issue-7',
    issue_identifier: 'PRJ-7',
    ritual_id: 'rit-1',
    team_id: 'team-1',
    created_at: '2026-11-05T10:00:00Z',
    read_at: null,
    state: 'open',
    actions: [
        { kind: 'approve', path: '/api/rituals/rit-1/approve-issue/issue-7' },
        { kind: 'reject', path: '/api/rituals/rit-1/reject-issue/issue-7', note: 'required' },
        { kind: 'archive', path: '/api/inbox/review-1/archive' },
    ],
};

const RITUAL = {
    id: 'rit-1',
    name: 'design-review',
    prompt: PROMPT,
    approval_mode: 'review',
    trigger: 'ticket_claim',
    attestation: {
        attested_by_name: 'builder-bot',
        attested_at: '2026-11-05T09:58:00Z',
        note: NOTE,
        approved_at: null,
    },
};

const GATE = {
    ...REVIEW,
    id: 'gate-1',
    kind: 'gate_pending',
    title: 'Gate pending: deploy-check on PRJ-7',
    body: 'Deployed to staging?',
    ritual_id: 'gate-r',
    actions: [
        { kind: 'approve', path: '/api/rituals/gate-r/complete-issue/issue-7', note: 'optional' },
        { kind: 'reject', path: '/api/rituals/gate-r/reject-issue/issue-7', note: 'required' },
    ],
};
const GATE_RITUAL = {
    id: 'gate-r', name: 'deploy-check', prompt: 'Deployed to staging?', approval_mode: 'gate',
    trigger: 'ticket_close', attestation: null, artifact: null,
};

function row(id) {
    return [...document.querySelectorAll('#inbox-list .inbox-row')].find(r => r.dataset.entryId === id);
}

async function openRow(entry, status) {
    api.getTicketRitualsStatus.mockResolvedValue(status);
    setInboxEntries([entry]);
    renderInbox();
    toggleInboxEntryExpand(entry.id);
    await flush();
    return row(entry.id);
}

beforeEach(() => {
    vi.clearAllMocks();
    collapseInboxExpand();
    resetInboxLocalState();
    document.body.innerHTML = `
        <div id="inbox-list"></div>
        <span id="inbox-unread-badge" class="hidden">0</span>
        <div id="modal-title"></div><div id="modal-content"></div>
    `;
});

describe('an open review row', () => {
    it('shows the attestation, with the prompt behind a disclosure', async () => {
        const el = await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        expect(api.getTicketRitualsStatus).toHaveBeenCalledWith('issue-7');
        expect(el.querySelector('.inbox-expanded-source').textContent).toContain('builder-bot attested');
        expect(el.querySelector('.inbox-expanded-body').textContent).toContain(NOTE);
        const asks = el.querySelector('details.inbox-decision-asks');
        expect(asks).not.toBeNull();
        expect(asks.open).toBe(false);
        expect(asks.textContent).toContain(PROMPT);
    });

    it('offers Approve first, then with a note, Send back and Comment', async () => {
        const el = await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        const labels = [...el.querySelectorAll('.inbox-action-bar button')].map(b => b.textContent.trim());
        expect(labels.slice(0, 4)).toEqual(['Approve', 'Approve with a note…', 'Send back…', 'Comment…']);
        expect(labels).toContain('Archive');
    });

    it('offers only Comment when the server gives no approve action', async () => {
        const viewOnly = { ...REVIEW, actions: [{ kind: 'archive', path: '/x' }] };
        const el = await openRow(viewOnly, { pending_rituals: [RITUAL], completed_rituals: [] });
        expect(el.querySelector('[data-action="approve-inbox-entry"]')).toBeNull();
        expect(el.querySelector('[data-action="send-back-inbox-entry"]')).toBeNull();
        expect(el.querySelector('[data-action="comment-inbox-entry"]')).not.toBeNull();
    });

    it.each([[true, 700], [false, 1400]])('keeps the buttons in view as the panel grows, if the row was in view: %s', async (inView, bottom) => {
        const box = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: 600, bottom });
        const scrolled = [];
        const before = Element.prototype.scrollIntoView;
        Element.prototype.scrollIntoView = function () { scrolled.push(!!this.querySelector('[data-action="approve-inbox-entry"]')); };
        try {
            await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        } finally {
            box.mockRestore();
            Element.prototype.scrollIntoView = before;
        }
        expect(scrolled.length).toBe(inView ? 2 : 1);
        if (inView) expect(scrolled[1]).toBe(true);
    });

    it('says when it was already decided', async () => {
        const done = { ...RITUAL, attestation: { ...RITUAL.attestation, approved_at: 'x', approved_by_name: 'pat' } };
        const el = await openRow(REVIEW, { pending_rituals: [], completed_rituals: [done] });
        expect(el.textContent).toContain('Already decided by pat');
        expect(el.querySelector('[data-action="approve-inbox-entry"]')).toBeNull();
    });

    it('offers a retry when the ritual fails to load', async () => {
        api.getTicketRitualsStatus.mockRejectedValueOnce(new Error('down'));
        setInboxEntries([REVIEW]);
        renderInbox();
        toggleInboxEntryExpand(REVIEW.id);
        await flush();
        expect(row(REVIEW.id).querySelector('[data-action="retry-inbox-decision"]')).not.toBeNull();
        api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [RITUAL], completed_rituals: [] });
        press('retry-inbox-decision', { entryId: REVIEW.id });
        await flush();
        expect(row(REVIEW.id).querySelector('.inbox-expanded-body').textContent).toContain(NOTE);
    });
});

describe('one expanded layout for every kind (CHT-2081)', () => {
    const ASSIGNED = {
        id: 'e-assign', kind: 'assignment', title: 'Ada assigned you APP-3', body: 'Fix the login page',
        issue_id: 'issue-3', issue_identifier: 'APP-3', source_user_id: 'u-ada', source_user_name: 'Ada',
        created_at: '2026-11-05T09:00:00Z', read_at: null, state: 'open',
        actions: [{ kind: 'archive', path: '/x' }],
    };

    function parts(el) {
        const panel = el.querySelector('.inbox-row-expanded-panel');
        return [...panel.children].map(c => c.className.split(' ')[0]);
    }

    it('gives a review and an assignment the same parts in the same order', async () => {
        const review = await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        expect(parts(review)).toEqual(['inbox-expanded-source', 'inbox-expanded-body', 'inbox-decision-asks', 'inbox-action-bar']);
        toggleInboxEntryExpand(REVIEW.id);

        setInboxEntries([ASSIGNED]);
        renderInbox();
        toggleInboxEntryExpand(ASSIGNED.id);
        const assigned = row(ASSIGNED.id);
        expect(parts(assigned)).toEqual(['inbox-expanded-source', 'inbox-expanded-body', 'inbox-action-bar']);
        expect(assigned.querySelector('.inbox-expanded-source').textContent).toContain('Ada assigned you this');
    });

    it('words an @handle notice by what changed, not as the sender changing the agent (CHT-1778)', () => {
        const notice = {
            id: 'e-handle', kind: 'agent_status', recipient_user_id: 'u-alice', handle_user_id: 'a-mcp',
            title: 'Your agent Claude MCP is now @claude in ENG',
            body: 'Bob renamed themselves "Claude MCP", so @claude-mcp no longer reaches it.',
            source_user_id: 'u-bob', source_user_name: 'Claude MCP',
            created_at: '2026-11-05T09:00:00Z', read_at: null, state: 'open', actions: [],
        };
        const own = { ...notice, id: 'e-own', recipient_user_id: 'a-mcp' };
        setInboxEntries([notice, own]);
        renderInbox();
        toggleInboxEntryExpand(notice.id);
        const el = row(notice.id);
        expect(el.querySelector('.inbox-expanded-source').textContent).toBe('Your agent’s @handle changed');
        expect(el.textContent).not.toContain('changed your agent');
        expect(el.querySelector('.badge').textContent).toBe('@handle');
        toggleInboxEntryExpand(own.id);
        expect(row(own.id).querySelector('.inbox-expanded-source').textContent).toBe('Your @handle changed');
    });

    it('names nobody as attester on a review that was sent back', async () => {
        const sentBack = {
            ...RITUAL, attestation: null,
            last_rejection: { rejected_by_name: 'pat', note: 'Needs numbers', superseded_at: null },
        };
        const el = await openRow(REVIEW, { pending_rituals: [sentBack], completed_rituals: [] });
        expect(el.querySelector('.inbox-expanded-source')).toBeNull();
        expect(el.querySelector('.inbox-expanded-body')).toBeNull();
        expect(el.querySelector('details.inbox-decision-asks').open).toBe(false);
        expect(el.textContent).toContain('Sent back by pat');
    });

    it('names no sender while the ritual loads', async () => {
        api.getTicketRitualsStatus.mockReturnValueOnce(new Promise(() => {}));
        setInboxEntries([REVIEW]);
        renderInbox();
        toggleInboxEntryExpand(REVIEW.id);
        expect(row(REVIEW.id).querySelector('.inbox-expanded-source')).toBeNull();
    });

    it('says a gate is waiting on a sign-off', async () => {
        const el = await openRow(GATE, { pending_rituals: [GATE_RITUAL], completed_rituals: [] });
        expect(el.querySelector('.inbox-expanded-source').textContent).toBe('Waiting on a sign-off');
    });

    it('shows no meta line for a kind with no verb, or about the viewer themself', () => {
        const closed = { ...ASSIGNED, id: 'e-closed', kind: 'children_closed', title: 'Nothing left open on APP-3' };
        const device = { ...ASSIGNED, id: 'e-dev', kind: 'assignment', source_user_id: 'me', recipient_user_id: 'me' };
        for (const entry of [closed, device]) {
            setInboxEntries([entry]);
            renderInbox();
            toggleInboxEntryExpand(entry.id);
            expect(row(entry.id).querySelector('.inbox-expanded-source')).toBeNull();
        }
    });

    it('escapes the attester in the meta line', async () => {
        const evil = { ...RITUAL, attestation: { ...RITUAL.attestation, attested_by_name: '<img src=x onerror=alert(1)>' } };
        const el = await openRow(REVIEW, { pending_rituals: [evil], completed_rituals: [] });
        expect(el.querySelector('.inbox-expanded-source img')).toBeNull();
        expect(el.querySelector('.inbox-expanded-source').textContent).toContain('<img');
    });

    it('puts Send back in the row of outlined buttons, with only the decision filled', async () => {
        const el = await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        const buttons = [...el.querySelectorAll('.inbox-action-bar button')];
        expect(buttons[0].classList.contains('btn-primary')).toBe(true);
        for (const b of buttons.slice(1)) {
            expect(b.classList.contains('inbox-action-btn')).toBe(true);
        }
    });
});

describe('review fixes (PR #532)', () => {
    it('refetches the ritual every time the row is opened', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        toggleInboxEntryExpand(REVIEW.id); // collapse
        // Someone else approved it meanwhile.
        const done = { ...RITUAL, attestation: { ...RITUAL.attestation, approved_at: 'x', approved_by_name: 'pat' } };
        api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [], completed_rituals: [done] });
        toggleInboxEntryExpand(REVIEW.id);
        await flush();
        expect(api.getTicketRitualsStatus).toHaveBeenCalledTimes(2);
        expect(row(REVIEW.id).textContent).toContain('Already decided by pat');
    });

    it('does not claim a decision when the ritual simply no longer applies', async () => {
        const el = await openRow(REVIEW, { pending_rituals: [], completed_rituals: [] });
        expect(el.textContent).not.toContain('Already decided');
        expect(el.textContent).toContain('no longer applies');
    });

    it('offers no Comment to a credential that cannot write', async () => {
        const readOnly = { ...REVIEW, actions: [] };
        const el = await openRow(readOnly, { pending_rituals: [RITUAL], completed_rituals: [] });
        expect(el.querySelector('[data-action="comment-inbox-entry"]')).toBeNull();
    });

    it('asks a resolved entry\'s ticket who decided, and offers no decision (CHT-1942)', async () => {
        const done = { ...RITUAL, attestation: { ...RITUAL.attestation, approved_at: 'x', approved_by_name: 'pat' } };
        const el = await openRow({ ...REVIEW, state: 'resolved' }, { pending_rituals: [], completed_rituals: [done] });
        expect(api.getTicketRitualsStatus).toHaveBeenCalledTimes(1);
        expect(el.textContent).toContain('Already decided by pat');
        expect(el.querySelector('.inbox-expanded-source').textContent).toContain('builder-bot attested');
        expect(el.querySelector('[data-action="approve-inbox-entry"]')).toBeNull();
    });

    it('says so when a decision is no longer possible', async () => {
        const viewOnly = { ...REVIEW, actions: [{ kind: 'archive', path: '/x' }] };
        await openRow(viewOnly, { pending_rituals: [RITUAL], completed_rituals: [] });
        expect(await decideInboxEntry(REVIEW.id)).toBe(false);
        expect(showToast).toHaveBeenCalledWith('This is no longer waiting on a decision from you.', 'error');
    });

    it('a plain Comment after a failed approve posts the comment', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        api.approveTicketRitual.mockRejectedValueOnce(new Error('409'));
        await submitInboxComment(REVIEW.id, 'LGTM', { decide: true });
        await flush();
        expect(await submitInboxComment(REVIEW.id, 'LGTM')).toBe(true);
        expect(api.createComment.mock.calls).toEqual([['issue-7', 'LGTM']]);
    });

    it('marks every decision button busy while approving, and ignores send back meanwhile', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        let release;
        api.approveTicketRitual.mockReturnValueOnce(new Promise(r => { release = r; }));
        const pending = decideInboxEntry(REVIEW.id);
        const el = row(REVIEW.id);
        for (const a of ['approve-inbox-entry', 'send-back-inbox-entry', 'comment-inbox-entry']) {
            expect(el.querySelector(`[data-action="${a}"]`).getAttribute('aria-busy')).toBe('true');
        }
        press('send-back-inbox-entry', { entryId: REVIEW.id, ritualId: 'rit-1', issueId: 'issue-7', ritualName: 'x' });
        expect(showRejectTicketRitualModal).not.toHaveBeenCalled();
        release({});
        await pending;
    });

    it('keeps the "What it asks" disclosure open across a re-render', async () => {
        const el = await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        const details = el.querySelector('details.inbox-decision-asks');
        details.open = true;
        details.dispatchEvent(new Event('toggle'));
        renderInbox();
        expect(row(REVIEW.id).querySelector('details.inbox-decision-asks').open).toBe(true);
    });
});

describe('deciding from the Inbox', () => {
    it('Approve approves the ritual and archives the row', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        press('approve-inbox-entry', { entryId: REVIEW.id });
        await flush();
        expect(api.approveTicketRitual).toHaveBeenCalledWith('rit-1', 'issue-7', null);
        expect(api.archiveInbox).toHaveBeenCalledWith(REVIEW.id);
        expect(getInboxEntries()).toEqual([]);
        expect(showToast).toHaveBeenCalledWith('Approved design-review on PRJ-7.', 'success');
    });

    it('Approve shows what the approval did not set going (CHT-2425)', async () => {
        const answered = { warnings: ['ENG-7 was not closed.'] };
        api.approveTicketRitual.mockResolvedValueOnce(answered);
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        expect(await decideInboxEntry(REVIEW.id)).toBe(true);
        expect(uiMocks.showMentionWarnings).toHaveBeenCalledWith(answered);
    });

    it('a failed approve keeps the row and reloads the ritual', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        api.approveTicketRitual.mockRejectedValueOnce(new Error('409'));
        expect(await decideInboxEntry(REVIEW.id)).toBe(false);
        expect(showApiError).toHaveBeenCalled();
        expect(api.archiveInbox).not.toHaveBeenCalled();
        expect(api.getTicketRitualsStatus).toHaveBeenCalledTimes(2);
        expect(getInboxEntries()).toHaveLength(1);
    });

    it('a second press while approving is ignored', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        let release;
        api.approveTicketRitual.mockReturnValueOnce(new Promise(r => { release = r; }));
        const first = decideInboxEntry(REVIEW.id);
        expect(await decideInboxEntry(REVIEW.id)).toBe(false);
        release({});
        await first;
        expect(api.approveTicketRitual).toHaveBeenCalledTimes(1);
    });

    it('Send back opens the reason dialog and archives once sent', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        press('send-back-inbox-entry', {
            entryId: REVIEW.id, ritualId: 'rit-1', issueId: 'issue-7', ritualName: 'design-review',
        });
        const [ritualId, issueId, name, onRejected] = showRejectTicketRitualModal.mock.calls[0];
        expect([ritualId, issueId, name]).toEqual(['rit-1', 'issue-7', 'design-review']);
        await onRejected();
        expect(api.archiveInbox).toHaveBeenCalledWith(REVIEW.id);
    });

    it('Comment posts on the ticket and leaves the row', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        expect(await submitInboxComment(REVIEW.id, '  Which spec?  ')).toBe(true);
        expect(api.createComment).toHaveBeenCalledWith('issue-7', 'Which spec?');
        expect(api.approveTicketRitual).not.toHaveBeenCalled();
        expect(getInboxEntries()).toHaveLength(1);
    });

    it('Approve with this note sends the text as the approval note, not as a comment (CHT-2359)', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        api.approveTicketRitual.mockRejectedValueOnce(new Error('flaky'));
        expect(await submitInboxComment(REVIEW.id, 'LGTM', { decide: true })).toBe(false);
        await flush();
        expect(await submitInboxComment(REVIEW.id, 'LGTM', { decide: true })).toBe(true);
        expect(api.createComment).not.toHaveBeenCalled();
        expect(api.approveTicketRitual.mock.calls).toEqual([
            ['rit-1', 'issue-7', 'LGTM'], ['rit-1', 'issue-7', 'LGTM'],
        ]);
    });

    it('Approve with a note opens the dialog; approving closes it and archives the row (CHT-2359)', async () => {
        const el = await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        const button = el.querySelector('[data-action="approve-note-inbox-entry"]');
        expect(button.textContent).toBe('Approve with a note…');
        press('approve-note-inbox-entry', { ...button.dataset });
        const [name, approve] = showApproveWithNoteModal.mock.calls[0];
        expect(name).toBe('design-review');
        await approve('Option B');
        expect(api.approveTicketRitual).toHaveBeenCalledWith('rit-1', 'issue-7', 'Option B');
        expect(api.createComment).not.toHaveBeenCalled();
        expect(closeModal).toHaveBeenCalled();
        expect(api.archiveInbox).toHaveBeenCalledWith(REVIEW.id);
    });

    it('a failed approve from the comment dialog keeps the button for a retry', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        showInboxCommentModal(REVIEW.id);
        const form = document.getElementById('inbox-comment-form');
        document.getElementById('inbox-comment-text').value = 'Option B';
        api.approveTicketRitual.mockRejectedValueOnce(new Error('503'));
        let reload;
        api.getTicketRitualsStatus.mockReturnValueOnce(new Promise(r => { reload = r; }));
        const submit = new Event('submit', { cancelable: true });
        submit.submitter = form.querySelector('button[value="decide"]');
        form.dispatchEvent(submit);
        await flush();
        expect(showApiError).toHaveBeenCalled();
        expect(form.querySelector('button[value="decide"]')?.disabled).toBe(false);
        reload({ pending_rituals: [RITUAL], completed_rituals: [] });
        await flush();
    });

    it('a refused approval with a note leaves the dialog open', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        press('approve-note-inbox-entry', { entryId: REVIEW.id, ritualName: 'design-review' });
        api.approveTicketRitual.mockRejectedValueOnce(new Error('409'));
        await showApproveWithNoteModal.mock.calls[0][1]('Option B');
        expect(showApiError).toHaveBeenCalled();
        expect(closeModal).not.toHaveBeenCalled();
        expect(getInboxEntries()).toHaveLength(1);
    });

    it('the asker\'s row shows the note and offers no decision (CHT-2359)', async () => {
        const answered = {
            ...REVIEW, id: 'ans-1', kind: 'review_approved', body: 'Option B',
            title: 'Alice approved your review: design-review on PRJ-7', source_user_name: 'Alice',
        };
        setInboxEntries([answered]);
        renderInbox();
        expect(row('ans-1').textContent).toContain('Option B'); // folded, without the Markdown
        toggleInboxEntryExpand('ans-1');
        const el = row('ans-1');
        // Rendered (and sanitised) as Markdown, like an attestation's note.
        expect(el.querySelector('.inbox-expanded-body > .markdown-body').textContent).toContain('Option');
        expect(el.textContent).toContain('Approved');
        expect(el.querySelector('[data-action="approve-inbox-entry"]')).toBeNull();
    });

    it('the comment dialog requires text and offers Approve with this note', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        showInboxCommentModal(REVIEW.id);
        const form = document.getElementById('inbox-comment-form');
        const labels = [...form.querySelectorAll('button')].map(b => b.textContent.trim());
        expect(labels).toEqual(['Cancel', 'Comment', 'Approve with this note']);
        form.dispatchEvent(new Event('submit', { cancelable: true }));
        await flush();
        expect(document.getElementById('inbox-comment-error').classList.contains('hidden')).toBe(false);
        expect(api.createComment).not.toHaveBeenCalled();
        expect(closeModal).not.toHaveBeenCalled();
    });
});

describe('an open gate row', () => {
    it('shows what it asks in full and offers Sign off', async () => {
        const el = await openRow(GATE, { pending_rituals: [GATE_RITUAL], completed_rituals: [] });
        expect(el.querySelector('details.inbox-decision-asks')).toBeNull();
        expect(el.querySelector('.inbox-expanded-body').textContent).toContain('Deployed to staging?');
        press('sign-off-inbox-entry', {
            entryId: GATE.id, ritualId: 'gate-r', issueId: 'issue-7', ritualName: 'deploy-check', ritualArtifact: '',
        });
        await flush();
        expect(api.completeTicketGateRitual).toHaveBeenCalledWith('gate-r', 'issue-7', null);
        expect(api.archiveInbox).toHaveBeenCalledWith(GATE.id);
    });

    it('a gate that requires a note opens the note dialog instead of signing off at once (CHT-2203)', async () => {
        const noteRequired = { ...GATE_RITUAL, note_required: true };
        await openRow(GATE, { pending_rituals: [noteRequired], completed_rituals: [] });
        press('sign-off-inbox-entry', {
            entryId: GATE.id, ritualId: 'gate-r', issueId: 'issue-7', ritualName: 'deploy-check', ritualArtifact: '',
        });
        const [rid, iid, name, artifact, onCompleted, required] = showCompleteTicketRitualModal.mock.calls[0];
        expect([rid, iid, name, artifact, required]).toEqual(['gate-r', 'issue-7', 'deploy-check', '', true]);
        expect(api.completeTicketGateRitual).not.toHaveBeenCalled();
        // Completing the dialog archives the row.
        await onCompleted();
        expect(api.archiveInbox).toHaveBeenCalledWith(GATE.id);
    });

    it('a gate that needs an artifact opens its sign-off dialog', async () => {
        const withArtifact = { ...GATE_RITUAL, artifact: 'url' };
        await openRow(GATE, { pending_rituals: [withArtifact], completed_rituals: [] });
        press('sign-off-inbox-entry', {
            entryId: GATE.id, ritualId: 'gate-r', issueId: 'issue-7', ritualName: 'deploy-check', ritualArtifact: 'url',
        });
        const [rid, iid, name, artifact, onCompleted] = showCompleteTicketRitualModal.mock.calls[0];
        expect([rid, iid, name, artifact]).toEqual(['gate-r', 'issue-7', 'deploy-check', 'url']);
        expect(api.completeTicketGateRitual).not.toHaveBeenCalled();
        // Completing it archives the row instead of reloading ticket state.
        await onCompleted();
        expect(api.archiveInbox).toHaveBeenCalledWith(GATE.id);
    });
});

describe('a background refresh under Unread', () => {
    it('rechecks an open decision row the server stopped listing', async () => {
        setInboxUnreadFilter(true);
        await flush();
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        const done = { ...RITUAL, attestation: { ...RITUAL.attestation, approved_at: 'x', approved_by_name: 'pat' } };
        api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [], completed_rituals: [done] });
        api.getInbox.mockResolvedValueOnce([]); // approved elsewhere: resolved, so not listed
        await loadInbox({ background: true });
        await flush();
        expect(row(REVIEW.id).textContent).toContain('Already decided by pat');
        expect(row(REVIEW.id).querySelector('[data-action="approve-inbox-entry"]')).toBeNull();
        setInboxUnreadFilter(false);
        await flush();
    });
});

describe('the type filter', () => {
    it('turns Mark all read off and hides the team-wide count while filtered', async () => {
        document.body.insertAdjacentHTML('beforeend', `
            <button data-action="mark-all-inbox-read"></button>
            <span id="inbox-header-count"></span>`);
        getInboxUnreadCount.mockReturnValue(3);
        setInboxKindFilter('mentions');
        await flush();
        const btn = document.querySelector('[data-action="mark-all-inbox-read"]');
        expect(btn.disabled).toBe(true);
        expect(document.getElementById('inbox-header-count').textContent).toBe('');
        await markAllInboxRead();
        expect(api.markAllInboxRead).not.toHaveBeenCalled();
        setInboxKindFilter('all');
        await flush();
        expect(btn.disabled).toBe(false);
        expect(document.getElementById('inbox-header-count').textContent).toBe('3 unread');
    });

    it('asks the server for the chosen kinds', async () => {
        document.body.insertAdjacentHTML('beforeend', `
            <button data-action="set-inbox-kind" data-kind="all" class="active"></button>
            <button data-action="set-inbox-kind" data-kind="approvals"></button>`);
        setInboxKindFilter('approvals');
        await flush();
        expect(api.getInbox).toHaveBeenLastCalledWith('team-1', expect.objectContaining({
            kinds: ['review_requested', 'gate_pending', 'sprint_ritual'],
            includeArchived: true,
        }));
        const approvals = document.querySelector('[data-kind="approvals"]');
        expect(approvals.classList.contains('active')).toBe(true);
        expect(approvals.getAttribute('aria-pressed')).toBe('true');
        expect(document.getElementById('inbox-list').textContent).toContain('Nothing to approve');

        setInboxKindFilter('all');
        await flush();
        expect(api.getInbox).toHaveBeenLastCalledWith('team-1', expect.objectContaining({ kinds: null, includeArchived: false }));
    });

    it('ignores an unknown filter', async () => {
        setInboxKindFilter('bogus');
        await loadInbox();
        expect(api.getInbox).toHaveBeenLastCalledWith('team-1', expect.objectContaining({ kinds: null }));
    });
});

describe('sprint close rituals (CHT-2032)', () => {
    const SPRINT_REVIEW = {
        id: 'sprint-1',
        kind: 'sprint_ritual',
        title: 'Review requested: retro for Sprint 4',
        body: 'Retro notes are in the doc.',
        project_id: 'proj-1',
        ritual_id: 'sr-1',
        team_id: 'team-1',
        created_at: '2026-11-05T10:00:00Z',
        read_at: null,
        state: 'open',
        actions: [{ kind: 'approve', path: '/api/rituals/sr-1/approve?project_id=proj-1' }],
    };
    const SPRINT_GATE = {
        ...SPRINT_REVIEW, id: 'sprint-2', ritual_id: 'sg-1', title: 'Sign-off needed: demo for Sprint 4',
        actions: [{ kind: 'approve', path: '/api/rituals/sg-1/complete?project_id=proj-1', note: 'optional' }],
    };
    const REVIEW_R = {
        id: 'sr-1', name: 'retro', prompt: 'Did the team hold a retro?', approval_mode: 'review',
        attestation: { attested_by_name: 'builder-bot', note: 'Retro notes are in the doc.', approved_at: null },
    };
    const GATE_R = { id: 'sg-1', name: 'demo', prompt: 'Was the demo given?', approval_mode: 'gate', attestation: null, artifact: null };

    async function openSprintRow(entry, limbo) {
        api.getLimboStatus.mockResolvedValue(limbo);
        setInboxEntries([entry]);
        renderInbox();
        toggleInboxEntryExpand(entry.id);
        await flush();
        return row(entry.id);
    }

    beforeEach(() => {
        getProjects.mockReturnValue([{ id: 'proj-1', name: 'Website' }]);
    });

    it('reads the ritual from the project limbo and names the project', async () => {
        const r = await openSprintRow(SPRINT_REVIEW, { in_limbo: true, pending_rituals: [REVIEW_R] });
        expect(api.getLimboStatus).toHaveBeenCalledWith('proj-1');
        expect(api.getTicketRitualsStatus).not.toHaveBeenCalled();
        expect(r.querySelector('.inbox-row-source').textContent).toBe('Website');
        expect(r.querySelector('.badge').className).toContain('badge-inbox-sprint_ritual');
        expect(r.textContent).toContain('builder-bot attested');
        expect(r.textContent).toContain('Retro notes are in the doc.');
    });

    it('offers Approve but no Send back or Comment: there is no ticket', async () => {
        const r = await openSprintRow(SPRINT_REVIEW, { in_limbo: true, pending_rituals: [REVIEW_R] });
        expect(r.querySelector('[data-action="approve-inbox-entry"]')).not.toBeNull();
        expect(r.querySelector('[data-action="send-back-inbox-entry"]')).toBeNull();
        expect(r.querySelector('[data-action="comment-inbox-entry"]')).toBeNull();
        expect(r.querySelector('[data-action="open-inbox-full"]')).toBeNull();
    });

    it('Approve approves on the project, refreshes its limbo banner and archives', async () => {
        getCurrentProject.mockReturnValue('proj-1');
        await openSprintRow(SPRINT_REVIEW, { in_limbo: true, pending_rituals: [REVIEW_R] });
        expect(await decideInboxEntry('sprint-1')).toBe(true);
        expect(api.approveAttestation).toHaveBeenCalledWith('sr-1', 'proj-1', null);
        expect(api.approveTicketRitual).not.toHaveBeenCalled();
        expect(loadLimboStatus).toHaveBeenCalled();
        expect(api.archiveInbox).toHaveBeenCalledWith('sprint-1');
        getCurrentProject.mockReturnValue(null);
    });

    it('says what the sprint did not do only after its limbo status is back (CHT-2426)', async () => {
        const answered = { warnings: ['the sprint did not move on'] };
        api.approveAttestation.mockResolvedValueOnce(answered);
        let loaded;
        loadLimboStatus.mockReturnValueOnce(new Promise(resolve => { loaded = resolve; }));
        getCurrentProject.mockReturnValue('proj-1');
        await openSprintRow(SPRINT_REVIEW, { in_limbo: true, pending_rituals: [REVIEW_R] });
        expect(await decideInboxEntry('sprint-1')).toBe(true);
        expect(warnIfStillInLimbo).not.toHaveBeenCalled();
        loaded();
        await flush();
        expect(warnIfStillInLimbo).toHaveBeenCalledWith(answered, 'proj-1');
        getCurrentProject.mockReturnValue(null);
    });

    it('does not reload the limbo banner of another project', async () => {
        getCurrentProject.mockReturnValue('proj-2');
        await openSprintRow(SPRINT_REVIEW, { in_limbo: true, pending_rituals: [REVIEW_R] });
        await decideInboxEntry('sprint-1');
        expect(loadLimboStatus).not.toHaveBeenCalled();
        getCurrentProject.mockReturnValue(null);
    });

    it('Sign off on a gate opens the sprint sign-off dialog, which archives on success', async () => {
        const r = await openSprintRow(SPRINT_GATE, { in_limbo: true, pending_rituals: [GATE_R] });
        expect(r.textContent).toContain('Waiting on a sign-off');
        expect(r.textContent).toContain('Was the demo given?');
        const btn = r.querySelector('[data-action="sign-off-inbox-entry"]');
        press('sign-off-inbox-entry', { ...btn.dataset });
        // GATE_R has no note_required: no note is asked for.
        expect(completeGateRitual).toHaveBeenCalledWith('sg-1', 'proj-1', 'demo', '', expect.any(Function), false, expect.any(Function));
        await completeGateRitual.mock.calls[0][4]();
        expect(api.archiveInbox).toHaveBeenCalledWith('sprint-2');
    });

    // PR #617 review M3: a sprint gate that needs a note says so, and a
    // refused sign-off reloads the row's gate.
    it('a sprint gate needing a note asks for it, and a refusal reloads the gate', async () => {
        const r = await openSprintRow(SPRINT_GATE, { in_limbo: true, pending_rituals: [{ ...GATE_R, note_required: true }] });
        const btn = r.querySelector('[data-action="sign-off-inbox-entry"]');
        completeGateRitual.mockClear();
        press('sign-off-inbox-entry', { ...btn.dataset });
        const call = completeGateRitual.mock.calls.at(-1);
        expect(call[5]).toBe(true);
        const before = api.getLimboStatus.mock.calls.length;
        call[6]();
        await Promise.resolve();
        expect(api.getLimboStatus.mock.calls.length).toBeGreaterThan(before);
    });

    it('says the sprint has closed when the project left limbo', async () => {
        const r = await openSprintRow(SPRINT_REVIEW, { in_limbo: false, pending_rituals: [] });
        expect(r.textContent).toContain('The sprint has closed');
        expect(r.querySelector('[data-action="approve-inbox-entry"]')).toBeNull();
    });

    it('says it is done when the ritual is no longer pending', async () => {
        const r = await openSprintRow(SPRINT_REVIEW, { in_limbo: true, pending_rituals: [GATE_R] });
        expect(r.textContent).toContain('Already done');
    });

    it('waits on an attestation for a review nobody has attested', async () => {
        const r = await openSprintRow(SPRINT_REVIEW, {
            in_limbo: true, pending_rituals: [{ ...REVIEW_R, attestation: null }],
        });
        expect(r.textContent).toContain('Waiting on an attestation.');
        expect(r.querySelector('[data-action="approve-inbox-entry"]')).toBeNull();
    });

    it('pins sprint rows in a Sprint close section above the day groups under Approvals', async () => {
        api.getInbox.mockResolvedValueOnce([REVIEW, SPRINT_REVIEW, SPRINT_GATE]);
        setInboxKindFilter('approvals');
        await flush();
        try {
            const section = document.querySelector('.inbox-sprint-close');
            expect(section.querySelector('h3').textContent).toContain('Sprint close');
            expect(section.querySelector('.section-count').textContent).toBe('2');
            expect(section.querySelector('h3').className).toBe('inbox-group-header');
            expect(section.querySelector('p.text-muted').textContent).toBe('The sprint closes when these are done.');
            expect([...section.querySelectorAll('.inbox-row')].map(r => r.dataset.entryId)).toEqual(['sprint-1', 'sprint-2']);
            // Pinned first in the list itself too, so keyboard order matches.
            expect(getInboxEntries().map(e => e.id)).toEqual(['sprint-1', 'sprint-2', 'review-1']);
            const first = document.querySelector('#inbox-list .inbox-row');
            expect(first.dataset.entryId).toBe('sprint-1');
        } finally {
            setInboxKindFilter('all');
            await flush();
        }
    });

    it('puts decisions with work under way first, and says how far it got', async () => {
        const claimed = {
            ...REVIEW, id: 'e-claimed', created_at: '2020-01-01T00:00:00Z',
            claimed_work: {
                since: new Date(Date.now() - 3 * 3600e3).toISOString(), status: 'in_review', claimed_by_name: 'Lane',
                claimed_by: 'lane', claimer: { id: 'lane', name: 'Lane', is_agent: true },
                comments: 2, last_comment: 'Tests <pass>', last_comment_at: new Date().toISOString(),
            },
        };
        api.getInbox.mockResolvedValueOnce([claimed, REVIEW]);
        await loadInbox();
        const section = document.querySelector('.inbox-under-way');
        expect(section.querySelector('h3').textContent).toBe('Work already started 1');
        expect([...document.querySelectorAll('.inbox-row')].map(r => r.dataset.entryId)).toEqual(['e-claimed', REVIEW.id]);
        const progress = section.querySelector('.inbox-row-claimed-work').textContent;
        expect(progress).toMatch(/^Lane \(agent\) started .+ · now in review · 2 comments sinceLatest: Tests <pass>$/);
        expect(document.querySelectorAll('.inbox-row-claimed-work').length).toBe(1);
    });

    it('looks again at a listed decision\'s ticket, even while events keep coming (CHT-2429)', async () => {
        const gate = { ...REVIEW, id: 'gate-claimed', kind: 'gate_pending', issue_id: 'issue-8' };
        api.getInbox.mockResolvedValue([REVIEW, gate]);
        await loadInbox();
        vi.useFakeTimers();
        try {
            api.getInbox.mockClear();
            refreshWorkUnderWay('another-ticket');
            await vi.advanceTimersByTimeAsync(5000);
            expect(api.getInbox).not.toHaveBeenCalled();
            // One event every 200 ms for 6 s: a look about every 2 s.
            for (let t = 0; t < 6000; t += 200) {
                refreshWorkUnderWay(REVIEW.issue_id);
                await vi.advanceTimersByTimeAsync(200);
            }
            const looks = api.getInbox.mock.calls.length;
            expect(looks).toBeGreaterThanOrEqual(2);
            expect(looks).toBeLessThanOrEqual(3);
            await vi.advanceTimersByTimeAsync(5000);
            api.getInbox.mockClear();
            refreshWorkUnderWay('issue-8');
            await vi.advanceTimersByTimeAsync(2000);
            expect(api.getInbox).toHaveBeenCalledTimes(1);
        } finally {
            vi.useRealTimers();
        }
    });

    it('loads nothing for it behind an open ticket or on another page (CHT-2429)', async () => {
        api.getInbox.mockResolvedValue([REVIEW]);
        await loadInbox();
        const view = document.createElement('div');
        view.id = 'inbox-view';
        document.body.append(view);
        vi.useFakeTimers();
        try {
            api.getInbox.mockClear();
            view.className = 'view hidden';
            refreshWorkUnderWay(REVIEW.issue_id);
            await vi.advanceTimersByTimeAsync(2000);
            view.className = 'view';
            getCurrentView.mockReturnValue('board');
            refreshWorkUnderWay(REVIEW.issue_id);
            await vi.advanceTimersByTimeAsync(2000);
            expect(api.getInbox).not.toHaveBeenCalled();
            getCurrentView.mockReturnValue('inbox');
            refreshWorkUnderWay(REVIEW.issue_id);
            await vi.advanceTimersByTimeAsync(2000);
            expect(api.getInbox).toHaveBeenCalledTimes(1);
        } finally {
            vi.useRealTimers();
            view.remove();
        }
    });

    it('keeps them in the day groups on the unfiltered view', async () => {
        api.getInbox.mockResolvedValueOnce([REVIEW, SPRINT_REVIEW]);
        await loadInbox();
        expect(document.querySelector('.inbox-sprint-close')).toBeNull();
        expect(getInboxEntries().map(e => e.id)).toEqual(['review-1', 'sprint-1']);
    });

    it('an expanded decision offers Archive once, naming its key (CHT-2082)', async () => {
        const r = await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        const archives = r.querySelectorAll('[data-action="archive-inbox-entry"]');
        expect(archives).toHaveLength(1);
        expect(archives[0].closest('.inbox-action-bar')).not.toBeNull();
        expect(archives[0].getAttribute('aria-keyshortcuts')).toBe('e');
        expect(archives[0].title).toBe('Archive (e)');
    });

    it('marks an archived decision and offers no Archive for it', async () => {
        setInboxEntries([{ ...REVIEW, archived_at: '2026-11-05T11:00:00Z' }]);
        renderInbox();
        toggleInboxEntryExpand('review-1');
        api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [RITUAL], completed_rituals: [] });
        await flush();
        const r = row('review-1');
        expect(r.querySelector('.inbox-row-archived').textContent).toBe('archived');
        expect(r.querySelector('[data-action="archive-inbox-entry"]')).toBeNull();
    });
});

describe('sprint close review fixes (PR #549)', () => {
    const SPRINT = {
        ...REVIEW, id: 'sprint-1', kind: 'sprint_ritual', issue_id: null, issue_identifier: null,
        project_id: 'proj-1', ritual_id: 'sr-1', created_at: '2026-11-05T08:00:00Z',
    };

    it('a background refresh under Unread keeps the sprint rows pinned above a kept newer row', async () => {
        const NEWER = { ...REVIEW, created_at: '2026-11-05T12:00:00Z' };
        api.getInbox.mockReset();
        api.getInbox.mockResolvedValue([SPRINT, NEWER]);
        setInboxKindFilter('approvals');
        await flush();
        setInboxUnreadFilter(true);
        await flush();
        try {
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [RITUAL], completed_rituals: [] });
            toggleInboxEntryExpand(NEWER.id);
            await flush();
            expect(document.querySelector('.inbox-row-expanded').dataset.entryId).toBe('review-1');
            // Read now, so the unread fetch no longer has it; it is kept open.
            api.getInbox.mockResolvedValue([SPRINT]);
            await loadInbox({ background: true });
            await flush();
            expect(getInboxEntries().map(e => e.id)).toEqual(['sprint-1', 'review-1']);
            const pinned = document.querySelector('.inbox-sprint-close');
            expect([...pinned.querySelectorAll('.inbox-row')].map(r => r.dataset.entryId)).toEqual(['sprint-1']);
        } finally {
            api.getInbox.mockResolvedValue([]);
            setInboxUnreadFilter(false);
            setInboxKindFilter('all');
            await flush();
        }
    });

    it('e on an archived row archives nothing', () => {
        setInboxEntries([{ ...REVIEW, archived_at: '2026-11-05T11:00:00Z' }]);
        renderInbox();
        archiveInboxEntryElement(row('review-1'));
        expect(api.archiveInbox).not.toHaveBeenCalled();
        expect(row('review-1')).toBeDefined();
    });

    it('deciding an archived row drops it here without archiving it again', async () => {
        await openRow({ ...REVIEW, archived_at: '2026-11-05T11:00:00Z' }, { pending_rituals: [RITUAL], completed_rituals: [] });
        expect(await decideInboxEntry('review-1')).toBe(true);
        expect(api.approveTicketRitual).toHaveBeenCalled();
        expect(api.archiveInbox).not.toHaveBeenCalled();
        expect(row('review-1')).toBeUndefined();
    });
});

describe('the address picks the type filter (CHT-2032)', () => {
    afterEach(async () => {
        window.history.replaceState({}, '', '/');
        setInboxKindFilter('all');
        await flush();
    });

    it('?kind=approvals turns Approvals on without loading by itself', () => {
        document.body.insertAdjacentHTML('beforeend', `
            <button data-action="set-inbox-kind" data-kind="all" class="active"></button>
            <button data-action="set-inbox-kind" data-kind="approvals"></button>`);
        window.history.replaceState({}, '', '/inbox?kind=approvals');
        applyInboxKindFromUrl();
        expect(api.getInbox).not.toHaveBeenCalled();
        expect(document.querySelector('[data-kind="approvals"]').classList.contains('active')).toBe(true);
    });

    it('an unknown kind, or none, changes nothing', async () => {
        for (const url of ['/inbox?kind=bogus', '/inbox']) {
            window.history.replaceState({}, '', url);
            applyInboxKindFromUrl();
        }
        await loadInbox();
        expect(api.getInbox).toHaveBeenLastCalledWith('team-1', expect.objectContaining({ kinds: null }));
    });
});

describe('a settled entry (CHT-1942)', () => {
    const ASSIGNED = {
        id: 'e-assign', kind: 'assignment', title: 'Ada assigned you APP-3', body: 'Fix the login page',
        issue_id: 'issue-3', issue_identifier: 'APP-3', source_user_id: 'u-ada', source_user_name: 'Ada',
        created_at: '2026-11-05T09:00:00Z', read_at: null, state: 'open',
        actions: [{ kind: 'mark_read', path: '/r' }, { kind: 'archive', path: '/a' }],
    };
    const SETTLED = { ...ASSIGNED, state: 'resolved', resolved_at: '2026-11-05T10:00:00Z', read_at: '2026-11-05T10:00:00Z' };
    const labels = (el) => [...el.querySelectorAll('.inbox-action-bar button')].map(b => b.textContent.trim());

    function show(entry) {
        setInboxEntries([entry]);
        renderInbox();
        toggleInboxEntryExpand(entry.id);
        return row(entry.id);
    }

    it('leaves an open assignment as it was: unread, Reassign back offered, no Resolved mark', () => {
        setInboxEntries([ASSIGNED]);
        renderInbox();
        const collapsed = row(ASSIGNED.id);
        expect(collapsed.classList.contains('inbox-row-unread')).toBe(true);
        expect(collapsed.classList.contains('inbox-row-resolved')).toBe(false);
        expect(collapsed.querySelector('.inbox-row-resolved-tag')).toBeNull();
        toggleInboxEntryExpand(ASSIGNED.id);
        expect(labels(row(ASSIGNED.id))).toEqual(['Reassign back to Ada', 'Open APP-3', 'Archive']);
    });

    it('marks a resolved assignment as settled and offers no Reassign back', async () => {
        const el = show(SETTLED);
        expect(el.classList.contains('inbox-row-resolved')).toBe(true);
        expect(el.classList.contains('inbox-row-unread')).toBe(false);
        const tag = el.querySelector('.inbox-row-resolved-tag');
        expect(tag.textContent).toBe('Resolved: nothing is waiting on you');
        expect(tag.querySelector('.sr-only').textContent).toBe(': nothing is waiting on you');
        expect(el.querySelector('[data-action="reassign-inbox-entry"]')).toBeNull();
        expect(el.querySelector('[data-action="mark-inbox-read"]')).toBeNull();
        const status = el.querySelector('.inbox-decision-status');
        expect(status.getAttribute('role')).toBe('status');
        expect(status.textContent).toBe('Resolved. Nothing is waiting on you here.');
        // Open waits until the ticket is known to be there.
        expect(labels(el)).toEqual(['Archive']);
        expect(api.getIssue).toHaveBeenCalledWith('issue-3');
        await flush();
        expect(labels(row(SETTLED.id))).toEqual(['Open APP-3', 'Archive']);
    });

    it('says the ticket was deleted, with no Open, when it answers 404', async () => {
        api.getIssue.mockRejectedValueOnce(Object.assign(new Error('Issue not found'), { status: 404 }));
        show(SETTLED);
        await flush();
        const el = row(SETTLED.id);
        expect(el.querySelector('.inbox-decision-status').textContent).toBe('Resolved: the ticket was deleted.');
        expect(labels(el)).toEqual(['Archive']);
    });

    it('offers Open when the check fails for another reason', async () => {
        api.getIssue.mockRejectedValueOnce(Object.assign(new Error('down'), { status: 503 }));
        show(SETTLED);
        await flush();
        expect(labels(row(SETTLED.id))).toEqual(['Open APP-3', 'Archive']);
    });

    it('does not infer deletion from the kind (CHT-2279: a close may settle an assignment)', async () => {
        // The server may one day settle an assignment when its ticket
        // closes: a settled assignment whose ticket is there keeps Open.
        show(SETTLED);
        await flush();
        const el = row(SETTLED.id);
        expect(el.textContent).not.toContain('deleted');
        expect(el.querySelector('[data-action="open-inbox-full"]')).not.toBeNull();
    });

    it('keeps the ticket id in the header, with the Resolved pill after the title', () => {
        const el = show(SETTLED);
        expect(el.querySelector('.inbox-row-source').textContent).toBe('APP-3');
        expect(el.querySelector('.inbox-row-header .inbox-row-resolved-tag')).toBeNull();
        const tag = el.querySelector('.inbox-row-text .inbox-row-resolved-tag');
        expect(tag.textContent).toContain('Resolved');
        expect(tag.previousElementSibling.classList.contains('inbox-row-title')).toBe(true);
        const review = show({ ...REVIEW, state: 'resolved' });
        expect(review.querySelector('.inbox-row-source').textContent).toBe('PRJ-7');
    });

    it('says a settled mention on a deleted document was deleted, with no Open', async () => {
        api.getDocument.mockRejectedValueOnce(Object.assign(new Error('gone'), { status: 404 }));
        const doc = {
            ...SETTLED, id: 'e-doc', kind: 'mention', issue_id: null, issue_identifier: null,
            document_id: 'doc-1', document_title: 'Runbook',
        };
        show(doc);
        await flush();
        const el = row(doc.id);
        expect(el.querySelector('.inbox-decision-status').textContent).toBe('Resolved: the document was deleted.');
        expect(el.querySelector('[data-action="open-inbox-full"]')).toBeNull();
    });

    it('takes resolved_at alone as settled', () => {
        const el = show({ ...ASSIGNED, resolved_at: '2026-11-05T10:00:00Z' });
        expect(el.classList.contains('inbox-row-resolved')).toBe(true);
        expect(el.querySelector('[data-action="reassign-inbox-entry"]')).toBeNull();
    });

    it('offers a resolved review neither Approve, Send back nor Comment', async () => {
        const el = await openRow(
            { ...REVIEW, state: 'resolved', resolved_at: '2026-11-05T11:00:00Z', actions: [{ kind: 'archive', path: '/a' }] },
            { pending_rituals: [RITUAL], completed_rituals: [] },
        );
        expect(el.querySelector('.inbox-row-resolved-tag')).not.toBeNull();
        for (const a of ['approve-inbox-entry', 'sign-off-inbox-entry', 'send-back-inbox-entry', 'comment-inbox-entry']) {
            expect(el.querySelector(`[data-action="${a}"]`)).toBeNull();
        }
        expect(labels(el)).toEqual(['Open PRJ-7', 'Archive']);
        // A review may settle with its ticket still there: Open stays, outlined.
        expect(el.querySelector('[data-action="open-inbox-full"]').classList.contains('btn-primary')).toBe(false);
    });

    it('redraws an open row as settled when a resolved event names it', () => {
        const el = show(ASSIGNED);
        expect(el.querySelector('[data-action="reassign-inbox-entry"]')).not.toBeNull();
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [ASSIGNED.id], count: 1 });
        const now = row(ASSIGNED.id);
        expect(now.classList.contains('inbox-row-resolved')).toBe(true);
        expect(now.classList.contains('inbox-row-expanded')).toBe(true);
        expect(now.querySelector('[data-action="reassign-inbox-entry"]')).toBeNull();
        expect(getInboxEntries()[0].actions).toEqual([{ kind: 'archive', path: '/a' }]);
    });

    it('withdraws a review decision when a resolved event names it, keeping its context', async () => {
        const el = await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        expect(el.querySelector('[data-action="approve-inbox-entry"]')).not.toBeNull();
        api.getTicketRitualsStatus.mockReturnValueOnce(new Promise(() => {})); // who decided: not known yet
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [REVIEW.id], count: 1 });
        const now = row(REVIEW.id);
        expect(now.querySelector('[data-action="approve-inbox-entry"]')).toBeNull();
        expect(now.querySelector('[data-action="send-back-inbox-entry"]')).toBeNull();
        expect(now.textContent).toContain('Resolved. Nothing is waiting on you here.');
        expect(now.textContent).not.toContain('Already decided');
        expect(now.querySelector('.inbox-decision-status').getAttribute('role')).toBe('status');
        // The attestation, its note and what the ritual asks stay, read-only.
        expect(now.querySelector('.inbox-expanded-source').textContent).toContain('builder-bot attested');
        expect(now.querySelector('.inbox-expanded-body').textContent).toContain(NOTE);
        expect(now.querySelector('details.inbox-decision-asks').textContent).toContain(PROMPT);
    });

    it('names who decided once the ticket says, after a resolved event', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        const done = { ...RITUAL, attestation: { ...RITUAL.attestation, approved_at: 'x', approved_by_name: 'carol' } };
        api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [], completed_rituals: [done] });
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [REVIEW.id], count: 1 });
        await flush();
        const now = row(REVIEW.id);
        expect(now.textContent).toContain('Already decided by carol');
        expect(now.querySelector('.inbox-expanded-body').textContent).toContain(NOTE);
    });

    it('keeps its context when the ticket cannot be asked any more', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        api.getTicketRitualsStatus.mockRejectedValueOnce(new Error('Issue not found'));
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [REVIEW.id], count: 1 });
        await flush();
        const now = row(REVIEW.id);
        expect(now.querySelector('[data-action="retry-inbox-decision"]')).toBeNull();
        expect(now.querySelector('.inbox-expanded-body').textContent).toContain(NOTE);
        expect(now.textContent).toContain('Resolved. Nothing is waiting on you here.');
        // Not a 404: the ticket may well be there, so Open stays.
        expect(now.querySelector('[data-action="open-inbox-full"]')).not.toBeNull();
    });

    it('hides Open on a settled review whose ticket was deleted', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        api.getTicketRitualsStatus.mockRejectedValueOnce(Object.assign(new Error('Issue not found'), { status: 404 }));
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [REVIEW.id], count: 1 });
        await flush();
        const now = row(REVIEW.id);
        expect(now.querySelector('[data-action="open-inbox-full"]')).toBeNull();
        expect(now.querySelector('.inbox-decision-status').textContent).toBe('Resolved: the ticket was deleted.');
        expect(now.querySelector('.inbox-expanded-body').textContent).toContain(NOTE);
    });

    it('closes the Reassign back dialog when its entry is resolved', () => {
        const { isModalOpen } = uiMocks;
        setInboxEntries([ASSIGNED]);
        renderInbox();
        openReassignInboxDialog(ASSIGNED.id);
        expect(document.getElementById('inbox-reassign-form')).not.toBeNull();
        isModalOpen.mockReturnValue(true);
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [ASSIGNED.id], count: 1 });
        expect(closeModal).toHaveBeenCalled();
        expect(showToast).toHaveBeenCalledWith(expect.stringContaining('resolved in the meantime'), 'warning');
        isModalOpen.mockReturnValue(false);
    });

    it('keeps a typed approval note on screen when its entry is resolved (CHT-2359)', async () => {
        const { isModalOpen } = uiMocks;
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        showApproveWithNoteModal.mockImplementationOnce(() => {
            document.getElementById('modal-content').innerHTML =
                '<form id="approve-ritual-form"><textarea id="approve-ritual-note">Option B</textarea><button type="submit"></button></form>';
        });
        press('approve-note-inbox-entry', { entryId: REVIEW.id, ritualName: 'design-review' });
        isModalOpen.mockReturnValue(true);
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [REVIEW.id], count: 1 });
        expect(closeModal).not.toHaveBeenCalled();
        expect(document.getElementById('approve-ritual-note').value).toBe('Option B');
        expect(document.querySelector('#approve-ritual-form button')).toBeNull();
        expect(showToast).toHaveBeenCalledWith(expect.stringContaining('still here to copy'), 'warning');
        isModalOpen.mockReturnValue(false);
    });

    it('says nothing about a Reassign back dialog that was already closed', () => {
        setInboxEntries([ASSIGNED]);
        renderInbox();
        openReassignInboxDialog(ASSIGNED.id);
        // Cancelled: the overlay is hidden, its form is still in the DOM.
        expect(document.getElementById('inbox-reassign-form')).not.toBeNull();
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [ASSIGNED.id], count: 1 });
        expect(closeModal).not.toHaveBeenCalled();
        expect(showToast).not.toHaveBeenCalled();
    });

    it('closes the Comment dialog when its entry is resolved', async () => {
        const { isModalOpen } = uiMocks;
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        showInboxCommentModal(REVIEW.id);
        expect(document.getElementById('inbox-comment-form')).not.toBeNull();
        isModalOpen.mockReturnValue(true);
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [REVIEW.id], count: 1 });
        expect(closeModal).toHaveBeenCalledTimes(1);
        expect(showToast).toHaveBeenCalledWith(expect.stringContaining('resolved in the meantime'), 'warning');
        isModalOpen.mockReturnValue(false);
    });

    it('closes the Send back dialog when its entry is resolved', async () => {
        const { isModalOpen } = uiMocks;
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        showRejectTicketRitualModal.mockImplementationOnce(() => {
            document.getElementById('modal-content').innerHTML = '<form id="reject-ticket-ritual-form"><button type="submit">Reject</button></form>';
        });
        press('send-back-inbox-entry', { entryId: REVIEW.id, ritualId: 'rit-1', issueId: 'issue-7', ritualName: 'design-review' });
        isModalOpen.mockReturnValue(true);
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [REVIEW.id], count: 1 });
        expect(closeModal).toHaveBeenCalledTimes(1);
        isModalOpen.mockReturnValue(false);
    });

    it('leaves a dialog whose own request is running to finish it', async () => {
        const { isModalOpen } = uiMocks;
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        showRejectTicketRitualModal.mockImplementationOnce(() => {
            document.getElementById('modal-content').innerHTML = '<form id="reject-ticket-ritual-form"><button type="submit" disabled>Reject</button></form>';
        });
        press('send-back-inbox-entry', { entryId: REVIEW.id, ritualId: 'rit-1', issueId: 'issue-7', ritualName: 'design-review' });
        isModalOpen.mockReturnValue(true);
        api.getTicketRitualsStatus.mockClear();
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [REVIEW.id], count: 1 });
        expect(closeModal).not.toHaveBeenCalled();
        expect(showToast).not.toHaveBeenCalled();
        expect(api.getTicketRitualsStatus).not.toHaveBeenCalled();
        expect(row(REVIEW.id).classList.contains('inbox-row-resolved')).toBe(false);
        isModalOpen.mockReturnValue(false);
    });

    it('lets the reader\'s own approve finish the row, not its resolved event', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        let answer;
        api.approveTicketRitual.mockReturnValueOnce(new Promise(r => { answer = r; }));
        const deciding = decideInboxEntry(REVIEW.id);
        api.getTicketRitualsStatus.mockClear();
        // The server settles the entry and its event beats the HTTP answer.
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [REVIEW.id], count: 1 });
        const busy = row(REVIEW.id);
        expect(busy.classList.contains('inbox-row-resolved')).toBe(false);
        expect(busy.querySelector('[data-action="approve-inbox-entry"]').getAttribute('aria-busy')).toBe('true');
        expect(api.getTicketRitualsStatus).not.toHaveBeenCalled();
        api.getInbox.mockResolvedValueOnce([]); // the refetch the event starts
        await loadInbox({ background: true });
        expect(row(REVIEW.id).classList.contains('inbox-row-resolved')).toBe(false);
        answer({});
        expect(await deciding).toBe(true);
        expect(api.archiveInbox).toHaveBeenCalledWith(REVIEW.id);
        expect(showToast).toHaveBeenCalledTimes(1); // the approve's own, no second
        expect(api.getTicketRitualsStatus).not.toHaveBeenCalled();
    });

    it('settles the row once the reader\'s own approve fails', async () => {
        await openRow(REVIEW, { pending_rituals: [RITUAL], completed_rituals: [] });
        let fail;
        api.approveTicketRitual.mockReturnValueOnce(new Promise((_, rej) => { fail = rej; }));
        const deciding = decideInboxEntry(REVIEW.id);
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [REVIEW.id], count: 1 });
        const done = { ...RITUAL, attestation: { ...RITUAL.attestation, approved_at: 'x', approved_by_name: 'carol' } };
        api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [], completed_rituals: [done] });
        fail(Object.assign(new Error('Already decided'), { status: 409 }));
        expect(await deciding).toBe(false);
        await flush();
        const el = row(REVIEW.id);
        expect(el.classList.contains('inbox-row-resolved')).toBe(true);
        expect(el.textContent).toContain('Already decided by carol');
    });

    it('keeps the open row, settled, when a capped resolved event did not name it', async () => {
        show(ASSIGNED);
        // 150 settled, 100 named, the open row not among them.
        const ids = Array.from({ length: 100 }, (_, i) => `other-${i}`);
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids, count: 150 });
        expect(row(ASSIGNED.id).classList.contains('inbox-row-resolved')).toBe(false); // as is until the refetch
        api.getInbox.mockResolvedValueOnce([]);
        await loadInbox({ background: true });
        const el = row(ASSIGNED.id);
        expect(el).toBeDefined();
        expect(el.classList.contains('inbox-row-resolved')).toBe(true);
        expect(el.querySelector('[data-action="reassign-inbox-entry"]')).toBeNull();
    });

    it('drops the open row a refetch no longer lists when no event was capped', async () => {
        show(ASSIGNED);
        api.getInbox.mockResolvedValueOnce([]);
        await loadInbox({ background: true });
        expect(row(ASSIGNED.id)).toBeUndefined();
    });

    it('leaves a Reassign back dialog open when another entry is resolved', () => {
        setInboxEntries([ASSIGNED, { ...ASSIGNED, id: 'e-other' }]);
        renderInbox();
        openReassignInboxDialog(ASSIGNED.id);
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: ['e-other'], count: 1 });
        expect(closeModal).not.toHaveBeenCalled();
    });

    it('leaves rows the event does not name alone', () => {
        const other = { ...ASSIGNED, id: 'e-other' };
        setInboxEntries([ASSIGNED, other]);
        renderInbox();
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [ASSIGNED.id], count: 1 });
        expect(row(other.id).classList.contains('inbox-row-resolved')).toBe(false);
        expect(row(ASSIGNED.id).classList.contains('inbox-row-resolved')).toBe(true);
    });

    it('keeps the open row, settled, when the refetch no longer lists it', async () => {
        show(ASSIGNED);
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [ASSIGNED.id], count: 1 });
        api.getInbox.mockResolvedValueOnce([]); // the server lists no settled entry (CHT-2031)
        await loadInbox({ background: true });
        const el = row(ASSIGNED.id);
        expect(el).toBeDefined();
        expect(el.classList.contains('inbox-row-resolved')).toBe(true);
        expect(el.querySelector('[data-action="reassign-inbox-entry"]')).toBeNull();
    });

    it('drops a settled collapsed row that a stale fetch still lists', async () => {
        const other = { ...ASSIGNED, id: 'e-other' };
        setInboxEntries([ASSIGNED, other]);
        renderInbox();
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [ASSIGNED.id], count: 1 });
        api.getInbox.mockResolvedValueOnce([ASSIGNED, other]); // started before the resolve
        await loadInbox({ background: true });
        expect(row(ASSIGNED.id)).toBeUndefined();
        expect(row(other.id)).toBeDefined();
    });

    it('will not open or send a reassign for a settled entry', async () => {
        setInboxEntries([SETTLED]);
        openReassignInboxDialog(SETTLED.id);
        expect(document.getElementById('modal-content').innerHTML).toBe('');
        expect(await reassignInboxEntry(SETTLED.id, 'Not mine')).toBe(false);
        expect(api.createComment).not.toHaveBeenCalled();
        expect(showToast).toHaveBeenCalledWith(expect.stringContaining('resolved'), 'error');
    });
});

describe('an answer to what has become a gate since (CHT-2670)', () => {
    const answered = { attested_by_name: 'builder-bot', note: 'All read.', approved_at: null };

    it.each([['asked to review', REVIEW, { ...RITUAL, approval_mode: 'gate' }], ['asked to sign off', GATE, { ...GATE_RITUAL, attestation: answered }]])(
        'offers Sign off to somebody %s, and shows the answer', async (_, entry, ritual) => {
            const el = await openRow(entry, { pending_rituals: [ritual], completed_rituals: [] });
            expect(el.querySelector('[data-action="approve-inbox-entry"]')).toBeNull();
            expect(el.querySelector('[data-action="sign-off-inbox-entry"]')).not.toBeNull();
            expect(el.querySelector('.ticket-gate-attestation')).not.toBeNull();
        });

    it('still shows the answer once it is settled', async () => {
        await openRow(REVIEW, { pending_rituals: [{ ...RITUAL, approval_mode: 'gate' }], completed_rituals: [] });
        recordInboxEvent('resolved', { recipient_user_id: 'me', ids: [REVIEW.id], count: 1 });
        expect(row(REVIEW.id).querySelector('.ticket-gate-attestation')).not.toBeNull();
    });

    it('does so for a sprint ritual', async () => {
        api.getLimboStatus.mockResolvedValue({ in_limbo: true, pending_rituals: [
            { id: 'sr-1', name: 'retro', prompt: 'Held?', approval_mode: 'gate', attestation: answered }] });
        const entry = { ...REVIEW, id: 'sprint-9', kind: 'sprint_ritual', issue_id: null, issue_identifier: null, project_id: 'proj-1', ritual_id: 'sr-1' };
        setInboxEntries([entry]);
        renderInbox();
        toggleInboxEntryExpand(entry.id);
        await flush();
        expect(row(entry.id).querySelector('[data-action="sign-off-inbox-entry"]')).not.toBeNull();
        expect(row(entry.id).textContent).toContain('All read.');
    });
});
