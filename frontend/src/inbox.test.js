/**
 * Tests for inbox.js module (CHT-1250)
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('./api.js', () => ({
    api: {
        getInbox: vi.fn(() => Promise.resolve([])),
        getInboxUnreadCount: vi.fn(() => Promise.resolve({ unread_count: 0 })),
        markInboxRead: vi.fn(() => Promise.resolve({})),
        archiveInbox: vi.fn(() => Promise.resolve({})),
        markAllInboxRead: vi.fn(() => Promise.resolve({ marked_count: 0 })),
        updateIssue: vi.fn(() => Promise.resolve({})),
        getIssue: vi.fn(() => Promise.resolve({ id: 'issue-9', assignee_id: 'u-me', status: 'in_progress' })),
        getActivities: vi.fn(() => Promise.resolve([])),
        getCommentsPage: vi.fn(() => Promise.resolve([])),
        createComment: vi.fn(() => Promise.resolve({ id: 'c-1' })),
    },
}));

vi.mock('./ui.js', () => ({
    showApiError: vi.fn(),
    isModalOpen: vi.fn(() => false),
    showModal: vi.fn(),
    closeModal: vi.fn(),
    showMentionWarnings: vi.fn(),
    showToast: vi.fn(),
}));

vi.mock('./utils.js', () => ({
    escapeHtml: vi.fn(s => s || ''),
    escapeAttr: vi.fn(s => s || ''),
    formatTimeAgo: vi.fn(() => '2h ago'),
    shownAvatar: vi.fn(() => null),
    isImageAvatar: vi.fn(() => false),
}));

vi.mock('./event-delegation.js', () => ({
    registerActions: vi.fn(),
}));

vi.mock('./issue-detail-view.js', () => ({
    viewIssue: vi.fn(),
}));

vi.mock('./rituals-view.js', () => ({ showRejectTicketRitualModal: vi.fn(), showCompleteTicketRitualModal: vi.fn(), completeGateRitual: vi.fn(), warnIfStillInLimbo: vi.fn() }));
vi.mock('./documents.js', () => ({
    viewDocument: vi.fn(),
}));

vi.mock('./gate-approvals.js', () => ({
    formatRelativeTime: vi.fn(() => '2h ago'), renderMarkdown: vi.fn(s => s || ''),
}));

vi.mock('./projects.js', () => ({ getProjects: vi.fn(() => []) }));
vi.mock('./sprints.js', () => ({ loadLimboStatus: vi.fn() }));
vi.mock('./state.js', () => ({
    getCurrentTeam: vi.fn(),
    getInboxEntries: vi.fn(),
    setInboxEntries: vi.fn(),
    getInboxUnreadCount: vi.fn(),
    setInboxUnreadCount: vi.fn(),
    getSelectedInboxIndex: vi.fn(),
    setSelectedInboxIndex: vi.fn(),
    getCurrentProject: vi.fn(() => null),
    getCurrentView: vi.fn(() => 'inbox'),
    getCurrentUser: vi.fn(() => ({ id: 'u-me' })),
    getCurrentDetailIssue: vi.fn(() => null),
    setCurrentDetailIssue: vi.fn(),
}));
vi.mock('./inline-dropdown.js', () => ({ updateDetailViewField: vi.fn() }));
vi.mock('./rich-composer.js', () => ({
    clearComposer: vi.fn(id => { document.getElementById(id).value = ''; }),
    setComposer: vi.fn((id, text) => { document.getElementById(id).value = text; }),
}));

import { api } from './api.js';
import { showApiError, isModalOpen, showModal, closeModal, showMentionWarnings, showToast } from './ui.js';
import { viewIssue } from './issue-detail-view.js';
import { viewDocument } from './documents.js';
import { getCommentDraft, setCommentDraft } from './storage.js';
import {
    getCurrentTeam, getInboxEntries, setInboxEntries, getCurrentView,
    getInboxUnreadCount, setInboxUnreadCount, setSelectedInboxIndex, getCurrentDetailIssue,
} from './state.js';
import { updateDetailViewField } from './inline-dropdown.js';
import {
    loadInbox, renderInbox, renderInboxBadge, refreshInboxUnreadCount,
    markAllInboxRead, toggleInboxUnreadFilter,
    archiveInboxEntry, focusFirstInboxRow,
    toggleInboxEntryExpand, collapseInboxExpand, reassignInboxEntry, openReassignInboxDialog,
    resetInboxLocalState,
    inboxDayGroup,
    mountInboxSurface,
} from './inbox.js';
import { registerActions } from './event-delegation.js';

// The action map inbox.js registered at import (captured before any
// beforeEach clearAllMocks wipes the mock's call log).
const inboxActions = Object.assign({}, ...registerActions.mock.calls.map(c => c[0]));
const openFull = (data) => inboxActions['open-inbox-full']({ preventDefault: vi.fn() }, data);

// Reassignable entry: an assignment carrying both a source user and an issue.
const ASSIGN = {
    id: 'assign-1',
    kind: 'assignment',
    title: 'ethan assigned you PRJ-9',
    body: 'Please pick this up',
    issue_id: 'issue-9',
    issue_identifier: 'PRJ-9',
    document_id: null,
    document_title: null,
    source_user_id: 'user-ethan',
    source_user_name: 'ethan',
    created_at: '2026-07-06T12:00:00Z',
    read_at: null,
};

const ENTRY = {
    id: 'entry-1',
    kind: 'gate_pending',
    title: 'Gate pending: deploy_check on PRJ-1',
    body: 'Did you deploy?',
    issue_id: 'issue-1',
    issue_identifier: 'PRJ-1',
    document_id: null,
    document_title: null,
    created_at: '2026-07-06T12:00:00Z',
    read_at: null,
};

beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = `
        <div id="inbox-list"></div>
        <span id="inbox-unread-badge" class="hidden">0</span>
    `;
    getCurrentTeam.mockReturnValue({ id: 'team-1' });
    getInboxEntries.mockReturnValue([]);
    getInboxUnreadCount.mockReturnValue(0);
    collapseInboxExpand(); // reset module-level expand state between tests (CHT-1320)
    resetInboxLocalState();
});

describe('loadInbox', () => {
    it('returns early if no currentTeam', async () => {
        getCurrentTeam.mockReturnValue(null);
        await loadInbox();
        expect(api.getInbox).not.toHaveBeenCalled();
    });

    it('fetches entries and stores them', async () => {
        api.getInbox.mockResolvedValue([ENTRY]);
        await loadInbox();
        expect(api.getInbox).toHaveBeenCalledWith('team-1', expect.objectContaining({ unread: false }));
        expect(setInboxEntries).toHaveBeenCalledWith([ENTRY]);
    });

    it('shows a standardized error state with retry on failure', async () => {
        api.getInbox.mockRejectedValue(new Error('Network error'));
        await loadInbox();
        const container = document.getElementById('inbox-list');
        expect(container.innerHTML).toContain('Failed to load inbox');
        expect(container.innerHTML).toContain('data-action="retry-load-inbox"');
        expect(container.innerHTML).not.toContain('Network error');
        expect(showApiError).toHaveBeenCalledWith('load inbox', expect.any(Error));
    });

    it('refreshes the unread badge after loading', async () => {
        api.getInbox.mockResolvedValue([]);
        api.getInboxUnreadCount.mockResolvedValue({ unread_count: 4 });
        await loadInbox();
        expect(setInboxUnreadCount).toHaveBeenCalledWith(4);
    });

    it('drops a stale response from a superseded request', async () => {
        let resolveFirst;
        api.getInbox.mockImplementationOnce(() => new Promise(r => { resolveFirst = r; }));
        api.getInbox.mockImplementationOnce(() => Promise.resolve([ENTRY]));

        const first = loadInbox();
        const second = loadInbox();
        await second;
        resolveFirst([]);
        await first;

        // Only the second (later) call's data should have been committed.
        const setCalls = setInboxEntries.mock.calls.map(c => c[0]);
        expect(setCalls[setCalls.length - 1]).toEqual([ENTRY]);
    });
});

describe('renderInbox', () => {
    it('renders empty state when there are no entries', () => {
        getInboxEntries.mockReturnValue([]);
        renderInbox();
        expect(document.getElementById('inbox-list').innerHTML).toContain('Inbox zero');
    });

    it('renders a row per entry with kind badge and title', () => {
        getInboxEntries.mockReturnValue([ENTRY]);
        renderInbox();
        const html = document.getElementById('inbox-list').innerHTML;
        expect(html).toContain('PRJ-1');
        expect(html).toContain('Gate pending: deploy_check on PRJ-1');
        expect(html).toContain('badge-inbox-gate_pending');
        expect(html).toContain('inbox-row-unread');
    });

    it('previews a markdown body as plain text (CHT-2048)', () => {
        getInboxEntries.mockReturnValue([{ ...ENTRY, body: '**Ran** `just ci`: see [the log](https://example.com/log)\n```\nok\n```' }]);
        renderInbox();
        const preview = document.querySelector('#inbox-list .inbox-row-body').textContent;
        expect(preview).toBe('Ran just ci: see the log ok');
    });

    it('does not mark read entries as unread', () => {
        getInboxEntries.mockReturnValue([{ ...ENTRY, read_at: '2026-07-06T13:00:00Z' }]);
        renderInbox();
        expect(document.getElementById('inbox-list').innerHTML).not.toContain('inbox-row-unread');
    });
});

describe('mountInboxSurface (CHT-2097)', () => {
    beforeEach(() => {
        document.body.innerHTML += '<div id="other-rows"></div>';
        setInboxEntries.mockImplementation(e => getInboxEntries.mockReturnValue(e));
    });

    it('draws the same rows elsewhere, flat, then its own empty text', () => {
        mountInboxSurface('other-rows', [ENTRY], { empty: '<p class="gone">Nothing here.</p>' });
        const el = document.getElementById('other-rows');
        expect(el.querySelectorAll('.inbox-row').length).toBe(1);
        expect(el.innerHTML).toContain('badge-inbox-gate_pending');
        expect(el.querySelector('.inbox-group')).toBeNull();
        expect(document.getElementById('inbox-list').innerHTML).toBe('');
        getInboxEntries.mockReturnValue([]);
        renderInbox();
        expect(el.querySelector('.gone')).toBeTruthy();
    });

    it('hands a live refresh to the other page, until the Inbox view loads', async () => {
        const reload = vi.fn();
        getCurrentView.mockReturnValue('epics');
        mountInboxSurface('other-rows', [ENTRY], { reload });
        await loadInbox({ background: true });
        expect(reload).toHaveBeenCalled();
        expect(api.getInbox).not.toHaveBeenCalled();
        getCurrentView.mockReturnValue('inbox');
        api.getInbox.mockResolvedValue([]);
        await loadInbox();
        expect(api.getInbox).toHaveBeenCalled();
        expect(document.getElementById('inbox-list').innerHTML).toContain('Inbox zero');
    });

    it('lets the Inbox rows go once the other page is hidden', async () => {
        document.body.innerHTML += '<div class="view hidden"><div id="hidden-rows"></div></div>';
        const reload = vi.fn();
        getCurrentView.mockReturnValue('issues');
        mountInboxSurface('hidden-rows', [ENTRY], { reload });
        api.getInbox.mockResolvedValue([ASSIGN]);
        await loadInbox({ background: true });
        expect(reload).not.toHaveBeenCalled();
        expect(api.getInbox).toHaveBeenCalled();
        renderInbox();
        expect(document.getElementById('hidden-rows').querySelectorAll('.inbox-row').length).toBe(1);
        expect(document.getElementById('inbox-list').querySelectorAll('.inbox-row').length).toBeGreaterThan(0);
    });
});

describe('renderInboxBadge', () => {
    it('hides the badge when unread count is 0', () => {
        getInboxUnreadCount.mockReturnValue(0);
        renderInboxBadge();
        const badge = document.getElementById('inbox-unread-badge');
        expect(badge.classList.contains('hidden')).toBe(true);
    });

    it('shows the count when unread > 0', () => {
        getInboxUnreadCount.mockReturnValue(5);
        renderInboxBadge();
        const badge = document.getElementById('inbox-unread-badge');
        expect(badge.classList.contains('hidden')).toBe(false);
        expect(badge.textContent).toBe('5');
    });

    it('caps display at 99+', () => {
        getInboxUnreadCount.mockReturnValue(150);
        renderInboxBadge();
        expect(document.getElementById('inbox-unread-badge').textContent).toBe('99+');
    });
});

describe('refreshInboxUnreadCount', () => {
    it('does nothing without a current team', async () => {
        getCurrentTeam.mockReturnValue(null);
        await refreshInboxUnreadCount();
        expect(api.getInboxUnreadCount).not.toHaveBeenCalled();
    });

    it('fetches and stores the count', async () => {
        api.getInboxUnreadCount.mockResolvedValue({ unread_count: 7 });
        await refreshInboxUnreadCount();
        expect(setInboxUnreadCount).toHaveBeenCalledWith(7);
    });
});

describe('markAllInboxRead', () => {
    it('calls the API and clears local unread state', async () => {
        getInboxEntries.mockReturnValue([ENTRY]);
        api.markAllInboxRead.mockResolvedValue({ marked_count: 1 });
        await markAllInboxRead();
        expect(api.markAllInboxRead).toHaveBeenCalledWith('team-1');
        expect(setInboxUnreadCount).toHaveBeenCalledWith(0);
    });

    it('shows an API error toast on failure', async () => {
        api.markAllInboxRead.mockRejectedValue(new Error('boom'));
        await markAllInboxRead();
        expect(showApiError).toHaveBeenCalledWith('mark all inbox entries read', expect.any(Error));
    });
});

describe('toggleInboxUnreadFilter', () => {
    it('reloads the inbox with the unread filter toggled on', async () => {
        api.getInbox.mockResolvedValue([]);
        document.body.innerHTML += `
            <button data-action="set-inbox-filter" data-filter="all" class="active"></button>
            <button data-action="set-inbox-filter" data-filter="unread"></button>`;
        await toggleInboxUnreadFilter();
        expect(api.getInbox).toHaveBeenCalledWith('team-1', expect.objectContaining({ unread: true }));
        const unread = document.querySelector('[data-filter="unread"]');
        const all = document.querySelector('[data-filter="all"]');
        expect(unread.classList.contains('active')).toBe(true);
        expect(unread.getAttribute('aria-pressed')).toBe('true');
        expect(all.classList.contains('active')).toBe(false);
        // Toggling back restores All (CHT-1962 segmented control).
        await toggleInboxUnreadFilter();
        expect(all.classList.contains('active')).toBe(true);
    });
});

describe("open-inbox-full action (the action bar's Open button)", () => {
    it('marks the entry read and opens the linked issue', () => {
        getInboxEntries.mockReturnValue([{ ...ENTRY }]);
        openFull({ entryId: 'entry-1', issueId: 'issue-1' });
        expect(viewIssue).toHaveBeenCalledWith('issue-1');
        expect(api.markInboxRead).toHaveBeenCalledWith('entry-1');
    });

    it('opens a linked document when there is no issue', () => {
        getInboxEntries.mockReturnValue([{ ...ENTRY, id: 'entry-2', issue_id: null }]);
        openFull({ entryId: 'entry-2', documentId: 'doc-1' });
        expect(viewDocument).toHaveBeenCalledWith('doc-1');
    });

    it('does not re-mark an already-read entry', () => {
        getInboxEntries.mockReturnValue([{ ...ENTRY, read_at: '2026-07-06T13:00:00Z' }]);
        openFull({ entryId: 'entry-1', issueId: 'issue-1' });
        expect(api.markInboxRead).not.toHaveBeenCalled();
    });
});

describe('archiveInboxEntry (CHT-1250 UX: clear from inbox in place)', () => {
    const A = { ...ENTRY, id: 'a', read_at: null };
    const B = { ...ENTRY, id: 'b', read_at: null };
    const C = { ...ENTRY, id: 'c', read_at: '2026-07-06T13:00:00Z' };

    it('removes an unread entry from the list and archives it server-side', async () => {
        getInboxEntries.mockReturnValue([A, B, C]);
        getInboxUnreadCount.mockReturnValue(2);
        await archiveInboxEntry('a');
        expect(setInboxEntries.mock.calls.at(-1)[0].map(e => e.id)).toEqual(['b', 'c']);
        expect(api.archiveInbox).toHaveBeenCalledWith('a');
        expect(setInboxUnreadCount).toHaveBeenCalledWith(1);
    });

    it('archives an already-read entry (persist) but does not touch the unread count', async () => {
        getInboxEntries.mockReturnValue([A, B, C]);
        getInboxUnreadCount.mockReturnValue(2);
        await archiveInboxEntry('c');
        expect(api.archiveInbox).toHaveBeenCalledWith('c'); // archive is its own action
        expect(setInboxEntries.mock.calls.at(-1)[0].map(e => e.id)).toEqual(['a', 'b']);
        expect(setInboxUnreadCount).not.toHaveBeenCalled();
    });

    it('no-ops for an unknown entry id', async () => {
        getInboxEntries.mockReturnValue([A]);
        await archiveInboxEntry('nope');
        expect(setInboxEntries).not.toHaveBeenCalled();
        expect(api.archiveInbox).not.toHaveBeenCalled();
    });

    it('still removes the row optimistically and swallows a failed archive POST', async () => {
        getInboxEntries.mockReturnValue([A, B]);
        getInboxUnreadCount.mockReturnValue(2);
        api.archiveInbox.mockRejectedValueOnce(new Error('network'));
        // Must not throw; the row is already gone locally (self-heals on refetch).
        await expect(archiveInboxEntry('a')).resolves.toBeUndefined();
        expect(setInboxEntries.mock.calls.at(-1)[0].map(e => e.id)).toEqual(['b']);
        expect(api.archiveInbox).toHaveBeenCalledWith('a');
    });
});

describe('loadInbox focus gating (PR #252 review finding 1)', () => {
    it('focuses the first row on an intentional entry (focusFirst) with no modal', async () => {
        api.getInbox.mockResolvedValue([ENTRY]);
        getInboxEntries.mockReturnValue([ENTRY]); // what renderInbox reads
        isModalOpen.mockReturnValue(false);
        await loadInbox({ focusFirst: true });
        expect(document.activeElement).toBe(document.querySelector('#inbox-list .inbox-row .inbox-row-toggle'));
    });

    it('does NOT focus on a background load (focusFirst omitted)', async () => {
        api.getInbox.mockResolvedValue([ENTRY]);
        getInboxEntries.mockReturnValue([ENTRY]);
        await loadInbox({ background: true }); // ws/reconnect path
        expect(document.querySelector('#inbox-list').contains(document.activeElement)).toBe(false);
    });

    it('does NOT steal focus while a modal is open, even on focusFirst', async () => {
        api.getInbox.mockResolvedValue([ENTRY]);
        getInboxEntries.mockReturnValue([ENTRY]);
        isModalOpen.mockReturnValue(true);
        await loadInbox({ focusFirst: true });
        expect(document.activeElement).not.toBe(document.querySelector('#inbox-list .inbox-row'));
    });
});

describe('focusFirstInboxRow (CHT-1250 UX: keyboard nav engages immediately)', () => {
    it('selects and focuses the first row', () => {
        getInboxEntries.mockReturnValue([ENTRY]);
        renderInbox();
        focusFirstInboxRow();
        expect(setSelectedInboxIndex).toHaveBeenCalledWith(0);
        const row = document.querySelector('#inbox-list .inbox-row');
        expect(row.classList.contains('keyboard-selected')).toBe(true);
        expect(document.activeElement).toBe(row.querySelector('.inbox-row-toggle'));
    });

    it('sets index -1 when the list is empty', () => {
        getInboxEntries.mockReturnValue([]);
        renderInbox();
        focusFirstInboxRow();
        expect(setSelectedInboxIndex).toHaveBeenCalledWith(-1);
    });
});

describe('renderInboxRow archive button (CHT-1250 UX)', () => {
    it('shows a list of files as they are named, not as markdown (CHT-2455)', () => {
        getInboxEntries.mockReturnValue([{ ...ENTRY, kind: 'part_changed', body: 'src/app/__init__.py' }]);
        renderInbox();
        expect(document.querySelector('.inbox-row').textContent).toContain('src/app/__init__.py');
    });

    it('renders a per-row archive button wired to archive-inbox-entry', () => {
        getInboxEntries.mockReturnValue([ENTRY]);
        renderInbox();
        const btn = document.querySelector('.inbox-row-archive');
        expect(btn).not.toBeNull();
        expect(btn.getAttribute('data-action')).toBe('archive-inbox-entry');
        expect(btn.getAttribute('data-entry-id')).toBe('entry-1');
    });

    it('toggles from a real <button> in the row, not a role=button row (PR #260 review 2)', () => {
        getInboxEntries.mockReturnValue([ENTRY]);
        renderInbox();
        const row = document.querySelector('.inbox-row');
        expect(row.hasAttribute('data-action')).toBe(false);
        expect(row.hasAttribute('role')).toBe(false);
        const toggle = row.querySelector('.inbox-row-toggle');
        expect(toggle.tagName).toBe('BUTTON');
        expect(toggle.getAttribute('data-action')).toBe('toggle-inbox-expand');
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        // No interactive element is nested inside another one.
        expect(row.querySelector('button button, button a, [role="button"] button')).toBeNull();
    });
});

describe('toggleInboxEntryExpand (CHT-1320: Gmail-style expand in place)', () => {
    it('expands the row inline with an action bar and marks it read', () => {
        getInboxEntries.mockReturnValue([{ ...ASSIGN }]);
        renderInbox();
        toggleInboxEntryExpand('assign-1');
        const row = document.querySelector('.inbox-row');
        expect(row.classList.contains('inbox-row-expanded')).toBe(true);
        const toggle = row.querySelector('.inbox-row-toggle');
        expect(toggle.getAttribute('aria-expanded')).toBe('true');
        // aria-controls names the panel, a labelled region beside the toggle.
        const panel = document.getElementById(toggle.getAttribute('aria-controls'));
        expect(panel).not.toBeNull();
        expect(panel.getAttribute('role')).toBe('region');
        expect(panel.getAttribute('aria-label')).toBe(ASSIGN.title);
        expect(toggle.contains(panel)).toBe(false);
        expect(document.querySelector('.inbox-action-bar')).not.toBeNull();
        // Expanding = you've seen it -> marked read.
        expect(api.markInboxRead).toHaveBeenCalledWith('assign-1');
    });

    it('clears the unread dot immediately on expand (PR #260 review)', () => {
        getInboxEntries.mockReturnValue([{ ...ASSIGN, read_at: null }]);
        renderInbox();
        expect(document.querySelector('.inbox-row-unread-dot')).not.toBeNull();
        toggleInboxEntryExpand('assign-1');
        // Optimistic read is applied before the re-render, so the dot is gone
        // without waiting for the mark-read API to resolve.
        expect(document.querySelector('.inbox-row-unread-dot')).toBeNull();
    });

    it('shows a Reassign-back button for an assignment with a source user + issue', () => {
        getInboxEntries.mockReturnValue([{ ...ASSIGN }]);
        renderInbox();
        toggleInboxEntryExpand('assign-1');
        const btn = document.querySelector('[data-action="reassign-inbox-entry"]');
        expect(btn).not.toBeNull();
        expect(btn.textContent).toContain('ethan');
        // Open-full button too (there's a linked issue).
        expect(document.querySelector('[data-action="open-inbox-full"]')).not.toBeNull();
    });

    it('does NOT show Reassign for a gate_pending entry (no source user)', () => {
        getInboxEntries.mockReturnValue([{ ...ENTRY }]);
        renderInbox();
        toggleInboxEntryExpand('entry-1');
        expect(document.querySelector('[data-action="reassign-inbox-entry"]')).toBeNull();
    });

    it('collapses on a second toggle', () => {
        getInboxEntries.mockReturnValue([{ ...ASSIGN }]);
        renderInbox();
        toggleInboxEntryExpand('assign-1');
        toggleInboxEntryExpand('assign-1');
        expect(document.querySelector('.inbox-row-expanded')).toBeNull();
    });
});

describe('collapseInboxExpand (CHT-1320)', () => {
    it('returns false when nothing is expanded', () => {
        getInboxEntries.mockReturnValue([{ ...ASSIGN }]);
        renderInbox();
        expect(collapseInboxExpand()).toBe(false);
    });

    it('returns true and collapses when a row is open', () => {
        getInboxEntries.mockReturnValue([{ ...ASSIGN }]);
        renderInbox();
        toggleInboxEntryExpand('assign-1');
        expect(collapseInboxExpand()).toBe(true);
        expect(document.querySelector('.inbox-row-expanded')).toBeNull();
    });
});

describe('reassignInboxEntry (CHT-1320, CHT-2029: comment, then PATCH, archive on success)', () => {
    it('posts the comment, reassigns back to the source user, then archives', async () => {
        getInboxEntries.mockReturnValue([{ ...ASSIGN }]);
        getInboxUnreadCount.mockReturnValue(1);
        const order = [];
        api.createComment.mockImplementationOnce(async () => { order.push('comment'); return { id: 'c-1' }; });
        api.updateIssue.mockImplementationOnce(async () => { order.push('patch'); return {}; });
        expect(await reassignInboxEntry('assign-1', '  Needs your call on scope  ')).toBe(true);
        expect(api.createComment).toHaveBeenCalledWith('issue-9', 'Needs your call on scope');
        expect(api.updateIssue).toHaveBeenCalledWith('issue-9', { assignee_id: 'user-ethan' });
        expect(order).toEqual(['comment', 'patch']); // never changes hands without its reason
        expect(showMentionWarnings).toHaveBeenCalledWith({ id: 'c-1' });
        expect(api.archiveInbox).toHaveBeenCalledWith('assign-1'); // cleared only after reassign lands
    });

    it.each([undefined, '', '   \n '])('refuses to reassign without a comment (%j)', async (comment) => {
        getInboxEntries.mockReturnValue([{ ...ASSIGN }]);
        expect(await reassignInboxEntry('assign-1', comment)).toBe(false);
        expect(api.createComment).not.toHaveBeenCalled();
        expect(api.updateIssue).not.toHaveBeenCalled();
    });

    it('no-ops when the entry lacks an issue or source user', async () => {
        getInboxEntries.mockReturnValue([{ ...ASSIGN, source_user_id: null }]);
        await reassignInboxEntry('assign-1', 'why');
        expect(api.createComment).not.toHaveBeenCalled();
        expect(api.updateIssue).not.toHaveBeenCalled();
    });

    it('does not reassign when the comment fails to post', async () => {
        getInboxEntries.mockReturnValue([{ ...ASSIGN }]);
        api.createComment.mockRejectedValueOnce(new Error('nope'));
        expect(await reassignInboxEntry('assign-1', 'why')).toBe(false);
        expect(showApiError).toHaveBeenCalledWith(expect.stringContaining('comment'), expect.any(Error));
        expect(api.updateIssue).not.toHaveBeenCalled();
        expect(api.archiveInbox).not.toHaveBeenCalled();
    });

    it('leaves the entry in the inbox (does NOT archive) when the PATCH fails', async () => {
        getInboxEntries.mockReturnValue([{ ...ASSIGN }]);
        api.updateIssue.mockRejectedValueOnce(new Error('nope'));
        expect(await reassignInboxEntry('assign-1', 'why')).toBe(false);
        expect(showApiError).toHaveBeenCalledWith(expect.stringContaining('reassign'), expect.any(Error));
        // The whole point of PATCH-first: a failed reassign must not orphan the
        // entry by archiving it (archive persists server-side, CHT-1316).
        expect(api.archiveInbox).not.toHaveBeenCalled();
    });

    it('a retry after a failed PATCH does not post the same comment twice', async () => {
        getInboxEntries.mockReturnValue([{ ...ASSIGN }]);
        api.updateIssue.mockRejectedValueOnce(new Error('nope'));
        await reassignInboxEntry('assign-1', 'why');
        expect(await reassignInboxEntry('assign-1', 'why')).toBe(true);
        expect(api.createComment).toHaveBeenCalledTimes(1);
        expect(api.updateIssue).toHaveBeenCalledTimes(2);
    });

    it('a retry with an edited comment posts the edited one', async () => {
        getInboxEntries.mockReturnValue([{ ...ASSIGN }]);
        api.updateIssue.mockRejectedValueOnce(new Error('nope'));
        await reassignInboxEntry('assign-1', 'why');
        await reassignInboxEntry('assign-1', 'why, and also this');
        expect(api.createComment).toHaveBeenNthCalledWith(2, 'issue-9', 'why, and also this');
    });
});

describe('openReassignInboxDialog (CHT-2029)', () => {
    beforeEach(() => {
        document.body.innerHTML += '<div id="modal-title"></div><div id="modal-content"></div>';
        getInboxEntries.mockReturnValue([{ ...ASSIGN }]);
        isModalOpen.mockReturnValue(true); // the dialog is the open modal
    });
    afterEach(() => isModalOpen.mockReturnValue(false));
    const submit = () => document.getElementById('inbox-reassign-form')
        .dispatchEvent(new Event('submit', { cancelable: true }));
    const flush = () => new Promise(r => setTimeout(r, 0));

    it('opens a dialog naming who gets it back, and reassigns nothing yet', () => {
        openReassignInboxDialog('assign-1');
        expect(showModal).toHaveBeenCalled();
        expect(document.getElementById('modal-title').textContent).toBe('Reassign PRJ-9 back to ethan');
        expect(document.getElementById('inbox-reassign-comment')).not.toBeNull();
        expect(api.createComment).not.toHaveBeenCalled();
        expect(api.updateIssue).not.toHaveBeenCalled();
    });

    it('the reassign button is registered to open the dialog, not to reassign', () => {
        inboxActions['reassign-inbox-entry']({ preventDefault: vi.fn() }, { entryId: 'assign-1' });
        expect(showModal).toHaveBeenCalled();
        expect(api.updateIssue).not.toHaveBeenCalled();
    });

    it('an empty comment shows the error and sends nothing', async () => {
        openReassignInboxDialog('assign-1');
        document.getElementById('inbox-reassign-comment').value = '   ';
        submit();
        await flush();
        expect(document.getElementById('inbox-reassign-error').classList.contains('hidden')).toBe(false);
        expect(api.createComment).not.toHaveBeenCalled();
        expect(api.updateIssue).not.toHaveBeenCalled();
        expect(closeModal).not.toHaveBeenCalled();
    });

    it('a comment posts, reassigns and closes the dialog', async () => {
        openReassignInboxDialog('assign-1');
        document.getElementById('inbox-reassign-comment').value = 'Blocked on your design call';
        submit();
        await flush();
        expect(api.createComment).toHaveBeenCalledWith('issue-9', 'Blocked on your design call');
        expect(api.updateIssue).toHaveBeenCalledWith('issue-9', { assignee_id: 'user-ethan' });
        expect(closeModal).toHaveBeenCalled();
    });

    it('a failed reassign keeps the dialog open with the text, ready to retry', async () => {
        api.updateIssue.mockRejectedValueOnce(new Error('nope'));
        openReassignInboxDialog('assign-1');
        document.getElementById('inbox-reassign-comment').value = 'why';
        submit();
        await flush();
        expect(closeModal).not.toHaveBeenCalled();
        expect(document.getElementById('inbox-reassign-comment').value).toBe('why');
        expect(document.getElementById('inbox-reassign-submit').disabled).toBe(false);
    });

    it('Ctrl/Cmd+Enter in the comment submits', async () => {
        openReassignInboxDialog('assign-1');
        const ta = document.getElementById('inbox-reassign-comment');
        ta.value = 'why';
        ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', metaKey: true, bubbles: true, cancelable: true }));
        await flush();
        expect(api.updateIssue).toHaveBeenCalledTimes(1);
    });

    it('does not close a modal that replaced the dialog mid-flight (review finding 1)', async () => {
        let resolve;
        api.updateIssue.mockImplementationOnce(() => new Promise(r => { resolve = r; }));
        openReassignInboxDialog('assign-1');
        document.getElementById('inbox-reassign-comment').value = 'why';
        submit();
        await flush();
        // Dismissed, and another modal opened in its place.
        document.getElementById('modal-content').innerHTML = '<form id="other"></form>';
        resolve({});
        await flush();
        expect(api.archiveInbox).toHaveBeenCalledWith('assign-1');
        expect(closeModal).not.toHaveBeenCalled();
    });

    it('does not close the dialog when the comment fails to post', async () => {
        api.createComment.mockRejectedValueOnce(new Error('nope'));
        openReassignInboxDialog('assign-1');
        document.getElementById('inbox-reassign-comment').value = 'why';
        submit();
        await flush();
        expect(closeModal).not.toHaveBeenCalled();
        expect(api.updateIssue).not.toHaveBeenCalled();
    });

    it('after a failed PATCH, reopening shows the posted comment and does not post it again (review finding 2)', async () => {
        api.updateIssue.mockRejectedValueOnce(new Error('nope'));
        openReassignInboxDialog('assign-1');
        document.getElementById('inbox-reassign-comment').value = 'why';
        submit();
        await flush();
        // Cancel, then reopen.
        openReassignInboxDialog('assign-1');
        expect(document.getElementById('inbox-reassign-comment').value).toBe('why');
        expect(document.getElementById('inbox-reassign-help').textContent).toContain('Already posted');
        submit();
        await flush();
        expect(api.createComment).toHaveBeenCalledTimes(1);
        expect(api.updateIssue).toHaveBeenCalledTimes(2);
        expect(closeModal).toHaveBeenCalled();
    });

    it('a second submit while in flight leaves the button disabled (review finding 3)', async () => {
        let resolve;
        api.updateIssue.mockImplementationOnce(() => new Promise(r => { resolve = r; }));
        openReassignInboxDialog('assign-1');
        document.getElementById('inbox-reassign-comment').value = 'why';
        submit();
        await flush();
        submit();
        await flush();
        expect(document.getElementById('inbox-reassign-submit').disabled).toBe(true);
        expect(api.updateIssue).toHaveBeenCalledTimes(1);
        resolve({});
        await flush();
    });

    it('says so and closes when the entry vanished while the dialog was open (review finding 4)', async () => {
        openReassignInboxDialog('assign-1');
        document.getElementById('inbox-reassign-comment').value = 'why';
        getInboxEntries.mockReturnValue([]);
        submit();
        await flush();
        expect(showToast).toHaveBeenCalledWith(expect.stringContaining('gone'), 'warning');
        expect(closeModal).toHaveBeenCalled();
        expect(api.createComment).not.toHaveBeenCalled();
    });

    it('does nothing for an entry it cannot reassign', () => {
        getInboxEntries.mockReturnValue([{ ...ASSIGN, issue_id: null }]);
        openReassignInboxDialog('assign-1');
        expect(showModal).not.toHaveBeenCalled();
    });
});

describe('Inbox triage list (CHT-1962)', () => {
    const NOW = new Date(2026, 10, 1, 15, 0, 0); // Nov 1, local time

    it('buckets entries by local calendar day', () => {
        expect(inboxDayGroup(new Date(2026, 10, 1, 0, 5).toISOString(), NOW)).toBe('Today');
        expect(inboxDayGroup(new Date(2026, 9, 31, 23, 59).toISOString(), NOW)).toBe('Yesterday');
        expect(inboxDayGroup(new Date(2026, 9, 27, 9, 0).toISOString(), NOW)).toBe('Last 7 days');
        expect(inboxDayGroup(new Date(2026, 9, 20, 9, 0).toISOString(), NOW)).toBe('Older');
        expect(inboxDayGroup('not a date', NOW)).toBe('Older');
        // A clock a little ahead of ours still reads as today.
        expect(inboxDayGroup(new Date(2026, 10, 1, 15, 1).toISOString(), NOW)).toBe('Today');
    });

    it('renders one header per contiguous day, keeping row order', () => {
        vi.useFakeTimers();
        vi.setSystemTime(NOW);
        try {
            getInboxEntries.mockReturnValue([
                { ...ENTRY, id: 'a', created_at: new Date(2026, 10, 1, 9).toISOString() },
                { ...ENTRY, id: 'b', created_at: new Date(2026, 10, 1, 8).toISOString() },
                { ...ENTRY, id: 'c', created_at: new Date(2026, 9, 31, 8).toISOString() },
                { ...ENTRY, id: 'd', created_at: new Date(2026, 8, 1, 8).toISOString() },
            ]);
            renderInbox();
        } finally {
            vi.useRealTimers();
        }
        const headers = [...document.querySelectorAll('.inbox-group-header')].map(h => h.textContent);
        expect(headers).toEqual(['Today', 'Yesterday', 'Older']);
        // Headers are not rows: the cursor's row index still equals the entry index.
        const ids = [...document.querySelectorAll('#inbox-list .inbox-row')].map(r => r.dataset.entryId);
        expect(ids).toEqual(['a', 'b', 'c', 'd']);
    });

    it('shows a mark-read action only on unread rows, and no nested buttons', () => {
        getInboxEntries.mockReturnValue([
            ENTRY,
            { ...ENTRY, id: 'read-1', read_at: '2026-07-06T13:00:00Z' },
        ]);
        renderInbox();
        const rows = document.querySelectorAll('.inbox-row');
        expect(rows[0].querySelector('[data-action="mark-inbox-read"]')).not.toBeNull();
        expect(rows[1].querySelector('[data-action="mark-inbox-read"]')).toBeNull();
        expect(document.querySelector('button button')).toBeNull();
    });

    it('mark-inbox-read marks the entry read and drops its dot', async () => {
        const entry = { ...ENTRY };
        getInboxEntries.mockReturnValue([entry]);
        getInboxUnreadCount.mockReturnValue(1);
        api.markInboxRead.mockResolvedValue({});
        renderInbox();
        const preventDefault = vi.fn();
        inboxActions['mark-inbox-read']({ preventDefault }, { entryId: 'entry-1' });
        expect(preventDefault).toHaveBeenCalled();
        expect(api.markInboxRead).toHaveBeenCalledWith('entry-1');
        expect(setInboxUnreadCount).toHaveBeenCalledWith(0);
        expect(document.querySelector('.inbox-row-unread-dot')).toBeNull();
    });

    it('set-inbox-filter reloads only when the filter changes', async () => {
        api.getInbox.mockResolvedValue([]);
        document.body.innerHTML += `
            <button data-action="set-inbox-filter" data-filter="all" class="active"></button>
            <button data-action="set-inbox-filter" data-filter="unread"></button>`;
        inboxActions['set-inbox-filter']({}, { filter: 'all' });
        expect(api.getInbox).not.toHaveBeenCalled();
        inboxActions['set-inbox-filter']({}, { filter: 'unread' });
        expect(api.getInbox).toHaveBeenCalledWith('team-1', expect.objectContaining({ unread: true }));
        inboxActions['set-inbox-filter']({}, { filter: 'all' }); // reset module state
    });

    it('mark read under the Unread filter takes the row out of the list now', async () => {
        api.getInbox.mockResolvedValue([]);
        await toggleInboxUnreadFilter(); // Unread on
        let list = [{ ...ENTRY, id: 'u1' }, { ...ENTRY, id: 'u2' }];
        getInboxEntries.mockImplementation(() => list);
        setInboxEntries.mockImplementation((next) => { list = next; });
        api.markInboxRead.mockResolvedValue({});
        renderInbox();
        inboxActions['mark-inbox-read']({ preventDefault: vi.fn() }, { entryId: 'u1' });
        const ids = [...document.querySelectorAll('.inbox-row')].map(r => r.dataset.entryId);
        expect(ids).toEqual(['u2']);
        expect(document.querySelector('.inbox-row.keyboard-selected').dataset.entryId).toBe('u2');
        await toggleInboxUnreadFilter(); // back to All
        getInboxEntries.mockReset();
        setInboxEntries.mockReset();
    });

    it('the header shows the unread count', () => {
        document.body.innerHTML += '<span id="inbox-header-count"></span>';
        getInboxUnreadCount.mockReturnValue(7);
        renderInboxBadge();
        expect(document.getElementById('inbox-header-count').textContent).toBe('7 unread');
        getInboxUnreadCount.mockReturnValue(0);
        renderInboxBadge();
        expect(document.getElementById('inbox-header-count').textContent).toBe('');
    });
});

describe('reassigning back from the issue page (CHT-2145)', () => {
    const TARGET = { issueId: 'issue-9', identifier: 'ENG-9', userId: 'a-wren', userName: 'Wren' };
    const flush = () => new Promise(r => setTimeout(r, 0));
    const open = () => inboxActions['reassign-issue-back']({ type: 'click' }, TARGET);
    const send = async (text) => {
        if (text !== undefined) document.getElementById('inbox-reassign-comment').value = text;
        document.getElementById('inbox-reassign-form').dispatchEvent(new Event('submit', { cancelable: true }));
        await flush();
        await flush();
    };

    beforeEach(() => {
        document.body.innerHTML = '<div id="modal-title"></div><div id="modal-content"></div><textarea id="new-comment"></textarea><button id="issue-state-assignee"></button>';
        localStorage.clear();
        getCurrentTeam.mockReturnValue({ id: 'team-1' });
        isModalOpen.mockReturnValue(true);
        viewIssue.mockResolvedValue('rendered');
        closeModal.mockImplementation(() => isModalOpen.mockReturnValue(false));
        api.getIssue.mockResolvedValue({ id: 'issue-9', assignee_id: 'u-me', status: 'in_progress' });
        getCurrentDetailIssue.mockReturnValue({ id: 'issue-9', assignee_id: 'u-me' });
        api.getInbox.mockResolvedValue([{ id: 'e-1', issue_id: 'issue-9' }, { id: 'e-2', issue_id: 'issue-3' }]);
    });
    afterEach(() => { closeModal.mockReset(); isModalOpen.mockReturnValue(false); localStorage.clear(); api.getInbox.mockResolvedValue([]); });

    it('comments, reassigns, clears that ticket from the inbox and refreshes the page', async () => {
        open();
        expect(document.getElementById('modal-title').textContent).toBe('Reassign ENG-9 back to Wren');
        await send('Go with option B');
        expect(api.createComment).toHaveBeenCalledWith('issue-9', 'Go with option B');
        expect(api.updateIssue).toHaveBeenCalledWith('issue-9', { assignee_id: 'a-wren' });
        expect(api.archiveInbox.mock.calls).toEqual([['e-1']]);
        expect(closeModal).toHaveBeenCalled();
        expect(viewIssue).toHaveBeenCalledWith('issue-9', false, { refresh: true });
        expect(document.activeElement.id).toBe('issue-state-assignee');
    });

    it('starts from the comment already begun on the page, and clears it once sent', async () => {
        setCommentDraft('issue-9', 'Half an answer');
        document.getElementById('new-comment').value = 'Half an answer';
        open();
        expect(document.getElementById('inbox-reassign-comment').value).toBe('Half an answer');
        await send();
        expect(getCommentDraft('issue-9')).toBeFalsy();
        expect(document.getElementById('new-comment').value).toBe('');
    });

    it('says it is reassigned at once, without waiting for the refresh', async () => {
        viewIssue.mockResolvedValue('deferred');
        open();
        await send('why');
        expect(updateDetailViewField).toHaveBeenCalledWith('assignee_id', { id: 'issue-9', assignee_id: 'a-wren' });
    });

    it('sends nothing if the ticket changed hands while you wrote', async () => {
        open();
        api.getIssue.mockResolvedValue({ id: 'issue-9', assignee_id: 'u-bob', status: 'in_progress' });
        await send('why');
        expect(api.createComment).not.toHaveBeenCalled();
        expect(api.updateIssue).not.toHaveBeenCalled();
        expect(showToast).toHaveBeenCalledWith(expect.stringContaining('no longer waiting on you'), 'warning');
        expect(closeModal).toHaveBeenCalled();
    });

    describe('keeps what you wrote when the ticket changed hands (CHT-2410)', () => {
        const box = () => document.getElementById('new-comment');
        const taken = () => api.getIssue.mockResolvedValue({ id: 'issue-9', assignee_id: 'u-bob', status: 'in_progress' });

        it('in the comment box on the page and its saved draft, and says so', async () => {
            open();
            taken();
            await send('Go with option B');
            expect(api.createComment).not.toHaveBeenCalled();
            expect(showToast).toHaveBeenCalledWith('ENG-9 is no longer waiting on you, so nothing was sent. What you wrote is in its comment box.', 'warning');
            expect(getCommentDraft('issue-9')).toBe('Go with option B');
            expect(box().value).toBe('Go with option B');
        });

        it('when it was closed, too', async () => {
            open();
            api.getIssue.mockResolvedValue({ id: 'issue-9', assignee_id: 'u-me', status: 'done' });
            await send('Go with option B');
            expect(box().value).toBe('Go with option B');
        });

        it('in place of the draft it grew from, not after it', async () => {
            setCommentDraft('issue-9', 'Half an answer');
            box().value = 'Half an answer';
            open();
            taken();
            await send('Half an answer, and the rest');
            expect(getCommentDraft('issue-9')).toBe('Half an answer, and the rest');
            expect(box().value).toBe('Half an answer, and the rest');
        });

        it('after anything newer in the box', async () => {
            open();
            setCommentDraft('issue-9', 'Something else');
            box().value = 'Something else';
            taken();
            await send('Go with option B');
            expect(box().value).toBe('Something else\n\nGo with option B');
        });

        it('as a draft only, when you have moved on to another ticket', async () => {
            open();
            getCurrentDetailIssue.mockReturnValue({ id: 'issue-3' });
            box().value = 'About issue 3';
            taken();
            await send('Go with option B');
            expect(box().value).toBe('About issue 3');
            expect(getCommentDraft('issue-9')).toBe('Go with option B');
        });

        it('once, when sent again from a dialog opened anew', async () => {
            taken();
            open();
            await send('Go with option B');
            open();
            await send('Go with option B');
            expect(box().value).toBe('Go with option B');
        });

        it('in the dialog, which stays open, when the browser will not store it', async () => {
            box().value = 'typed earlier';
            open();
            taken();
            const refuses = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
            try {
                await send('Go with option B');
            } finally {
                refuses.mockRestore();
            }
            expect(showToast).toHaveBeenCalledWith('ENG-9 is no longer waiting on you, so nothing was sent. This browser would not store what you wrote: copy it from here before you close this.', 'warning');
            expect(closeModal).not.toHaveBeenCalled();
            expect(viewIssue).not.toHaveBeenCalled();
            expect(box().value).toBe('typed earlier');
        });

        it('but not a comment an earlier try already posted', async () => {
            api.updateIssue.mockRejectedValueOnce(new Error('nope'));
            open();
            await send('Go with option B');
            taken();
            await send();
            expect(api.createComment).toHaveBeenCalledTimes(1);
            expect(showToast).toHaveBeenCalledWith('ENG-9 is no longer waiting on you, so it was not reassigned. Your comment is on it.', 'warning');
            expect(getCommentDraft('issue-9')).toBeFalsy();
            expect(box().value).toBe('');
        });
    });

    it('a retry after a reassign that worked but whose answer was lost sends nothing twice', async () => {
        api.updateIssue.mockRejectedValueOnce(new Error('connection lost'));
        open();
        await send('Go with option B');
        expect(closeModal).not.toHaveBeenCalled();
        api.getIssue.mockResolvedValue({ id: 'issue-9', assignee_id: 'a-wren', status: 'in_progress' });
        await send();
        expect(api.createComment).toHaveBeenCalledTimes(1);
        expect(api.updateIssue).toHaveBeenCalledTimes(1);
        expect(showToast).toHaveBeenCalledWith('ENG-9 is back with Wren', 'success');
        expect(api.archiveInbox.mock.calls).toEqual([['e-1']]);
        expect(closeModal).toHaveBeenCalled();
        expect(getCommentDraft('issue-9')).toBeFalsy();
    });

    it('sends once when dismissed and submitted again meanwhile', async () => {
        let posted;
        api.createComment.mockImplementationOnce(() => new Promise(r => { posted = r; }));
        open();
        await send('why');
        open();
        await send('why');
        expect(showToast).toHaveBeenCalledWith('ENG-9 is already being reassigned', 'warning');
        posted({ id: 'c-1' });
        await flush();
        expect(api.createComment).toHaveBeenCalledTimes(1);
        expect(api.updateIssue).toHaveBeenCalledTimes(1);
    });

    it('leaves the page alone when you have moved on to another ticket', async () => {
        setCommentDraft('issue-9', 'Half an answer');
        open();
        getCurrentDetailIssue.mockReturnValue({ id: 'issue-3' });
        document.getElementById('new-comment').value = 'About issue 3';
        await send();
        expect(document.getElementById('new-comment').value).toBe('About issue 3');
        expect(getCommentDraft('issue-9')).toBeFalsy();
        expect(viewIssue).not.toHaveBeenCalled();
    });

    it('shows newer words from the page over the comment a failed reassign posted', async () => {
        api.updateIssue.mockRejectedValueOnce(new Error('nope'));
        open();
        await send('First words');
        setCommentDraft('issue-9', 'A longer answer');
        open();
        expect(document.getElementById('inbox-reassign-comment').value).toBe('A longer answer');
        expect(document.getElementById('inbox-reassign-help').textContent).not.toContain('Already posted');
        await send();
        expect(api.createComment.mock.calls.map(c => c[1])).toEqual(['First words', 'A longer answer']);
    });

    it('forgets a posted comment once the ticket is given to you again', async () => {
        const at = (since) => inboxActions['reassign-issue-back']({ type: 'click' }, { ...TARGET, since });
        api.createComment.mockResolvedValueOnce({ id: 'c-1', created_at: '2026-01-02T00:00:00Z' });
        api.updateIssue.mockRejectedValueOnce(new Error('nope'));
        at('2026-01-01T00:00:00Z');
        await send('Round one');
        at('2026-01-01T00:00:00Z');
        expect(document.getElementById('inbox-reassign-comment').value).toBe('Round one');
        at('2026-01-03T00:00:00Z');
        expect(document.getElementById('inbox-reassign-comment').value).toBe('');
    });

    it('a failed reassign keeps the inbox entry, and a retry posts no second comment', async () => {
        setCommentDraft('issue-9', 'Half an answer');
        api.updateIssue.mockRejectedValueOnce(new Error('nope'));
        open();
        await send();
        // It is on the ticket: left in the box, Comment would post it again.
        expect(getCommentDraft('issue-9')).toBeFalsy();
        expect(api.archiveInbox).not.toHaveBeenCalled();
        await send();
        expect(api.createComment).toHaveBeenCalledTimes(1);
        expect(api.updateIssue).toHaveBeenCalledTimes(2);
    });

    it('is still done when the inbox cannot be tidied', async () => {
        api.getInbox.mockRejectedValue(new Error('down'));
        open();
        await send('why');
        expect(showApiError).not.toHaveBeenCalled();
        expect(closeModal).toHaveBeenCalled();
    });
});
