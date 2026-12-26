/**
 * Tests for issue-detail-view.js module (CHT-668)
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock dependencies
// Small pages, so crossing one is cheap to render (CHT-2514).
vi.mock('./page-sizes.js', async (importOriginal) => ({ ...await importOriginal(), COMMENT_PAGE: 10, EARLIER_PAGE: 40, COMMENT_SLACK: 5 }));
vi.mock('./api.js', () => ({
    api: {
        getIssue: vi.fn(),
        getIssueByIdentifier: vi.fn(),
        // No neighbours by number unless a test says so (CHT-2206).
        queryIssues: vi.fn().mockResolvedValue({ issues: [] }),
        getComments: vi.fn().mockResolvedValue([]),
        getActivities: vi.fn().mockResolvedValue([]),
        getSubIssues: vi.fn().mockResolvedValue([]),
        getRelations: vi.fn().mockResolvedValue([]),
        getTicketRitualsStatus: vi.fn().mockResolvedValue({ pending_rituals: [], completed_rituals: [] }),
        getAttachments: vi.fn().mockResolvedValue([]),
        getIssueDocuments: vi.fn().mockResolvedValue([]),
        getSprints: vi.fn().mockResolvedValue([]),
        createComment: vi.fn().mockResolvedValue({}),
        updateIssue: vi.fn().mockResolvedValue({}),
        searchIssues: vi.fn().mockResolvedValue([]),
        createRelation: vi.fn().mockResolvedValue({}),
        deleteRelation: vi.fn().mockResolvedValue({}),
    },
}));

vi.mock('./ui.js', () => ({
    showApiError: vi.fn(),
    showToast: vi.fn(),
    showMentionWarnings: vi.fn(),
    isModalOpen: vi.fn(() => false),
    showModal: vi.fn(),
    closeModal: vi.fn(),
}));

vi.mock('./router.js', () => ({
    navigateTo: vi.fn(),
    saveScrollPosition: vi.fn(),
}));

vi.mock('./projects.js', () => ({
    getProjects: vi.fn(() => []),
    formatEstimate: vi.fn((e) => e ? `${e}pt` : 'None'),
    isOutOfScale: vi.fn(() => false),
    followDetailProject: vi.fn(),
}));

vi.mock('./teams.js', () => ({
    getMembers: vi.fn(() => []),
}));

vi.mock('./assignees.js', () => ({
    getAssigneeById: vi.fn(() => null),
    canBeAssigned: vi.fn(() => true),
    formatAssigneeName: vi.fn((a) => a?.name || ''),
    onAssigneesChanged: vi.fn(),
}));

vi.mock('./utils.js', () => ({
    formatStatus: vi.fn((s) => s),
    avatarInitial: vi.fn((n) => (n || 'U').charAt(0).toUpperCase()),
    formatPriority: vi.fn((p) => p),
    formatIssueType: vi.fn((t) => t || 'task'),
    formatTimeAgo: vi.fn(() => '1h ago'),
    escapeHtml: vi.fn((text) => text || ''),
    escapeAttr: vi.fn((text) => text || ''),
    sanitizeColor: vi.fn((c) => c || '#888'),
    renderAvatar: vi.fn(() => '<span class="avatar"></span>'),
    renderAgentBadge: vi.fn((isAgent) =>
        isAgent ? '<span class="badge badge-agent" title="AI agent">agent</span>' : ''
    ),
    renderPrincipalBadge: vi.fn((p) =>
        p?.is_agent ? `<span class="badge badge-agent" title="AI agent of ${p.owner_name}">agent</span>` : ''
    ),
}));

vi.mock('./issue-list.js', () => ({
    getStatusIcon: vi.fn(() => '<svg></svg>'),
    getPriorityIcon: vi.fn(() => '<svg></svg>'),
}));

vi.mock('./gate-approvals.js', () => ({
    renderMarkdown: vi.fn((content) => content),
}));

vi.mock('./inline-dropdown.js', () => ({
    showDetailDropdown: vi.fn(),
    isInlineDropdownOpen: vi.fn(() => false),
}));

vi.mock('./event-delegation.js', () => ({
    registerActions: vi.fn(),
}));

vi.mock('./issue-creation.js', () => ({
    showCreateSubIssueModal: vi.fn(),
}));

vi.mock('./mention-autocomplete.js', () => ({
    setupMentionAutocomplete: vi.fn(),
}));

vi.mock('./documents.js', () => ({
    viewDocument: vi.fn(),
}));

vi.mock('./state.js', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        getCurrentView: vi.fn(() => 'my-issues'),
        getDetailNavContext: vi.fn(() => []),
    };
});

import { setCurrentUser, setCurrentTeam, setCurrentDetailIssue, getCurrentDetailIssue, getCurrentView, getDetailNavContext, setDetailNavContext } from './state.js';
import { api } from './api.js';
import { writeQuery, dropQuery } from './issue-store.js';
import { showToast, showModal, closeModal, showApiError, showMentionWarnings } from './ui.js';
import { navigateTo, saveScrollPosition } from './router.js';
import { getProjects, formatEstimate } from './projects.js';
import { getAssigneeById, formatAssigneeName, canBeAssigned } from './assignees.js';
import { formatStatus, formatPriority, formatIssueType, formatTimeAgo, escapeHtml, escapeAttr, sanitizeColor, renderAvatar } from './utils.js';
import { getStatusIcon, getPriorityIcon } from './issue-list.js';
import { renderMarkdown } from './gate-approvals.js';
import { showDetailDropdown, isInlineDropdownOpen } from './inline-dropdown.js';
import { setupMentionAutocomplete } from './mention-autocomplete.js';
import { viewDocument } from './documents.js';
import { getMembers } from './teams.js';
import { registerActions } from './event-delegation.js';
import {
    getActivityIcon,
    formatActivityActor,
    formatActivityText,
    renderCommentContent,
    renderDescriptionContent,
    viewIssue,
    viewIssueByPath,
    handleAddComment,
    editDescription,
    setDescriptionEditorMode,
    showAddRelationModal,
    searchIssuesToRelate,
    selectIssueForRelation,
    clearSelectedRelation,
    handleAddRelation,
    deleteRelation,
    loadTicketRituals,
    noteSkippedDetailRefresh,
    DESCRIPTION_SAVE_READ_TIMEOUT_MS,
    abandonIssueLoad,
    ritualsAwaitingApproval,
    syncDescriptionDraftBadge,
    refreshNumberNeighbors,
} from './issue-detail-view.js';
import { setDescriptionDraft as storeDescriptionDraft, getDescriptionDraft, getDescriptionDraftBase } from './storage.js';

// Combine every registerActions({...}) call this module made at import time
// into one lookup, so tests can invoke a delegated handler directly (CHT-1214)
// — mirrors the pattern already used in issues-view.test.js.
const detailActions = Object.assign({}, ...registerActions.mock.calls.map(c => c[0]));

describe('issue-detail-view', () => {
    beforeEach(() => {
        // Reset mocks to defaults
        api.getIssue.mockReset();
        api.getIssueByIdentifier.mockReset();
        api.getComments.mockReset().mockResolvedValue([]);
        api.getActivities.mockReset().mockResolvedValue([]);
        api.getSubIssues.mockReset().mockResolvedValue([]);
        api.getRelations.mockReset().mockResolvedValue([]);
        api.getTicketRitualsStatus.mockReset().mockResolvedValue({ pending_rituals: [], completed_rituals: [] });
        api.getSprints.mockReset().mockResolvedValue([]);
        api.createComment.mockReset().mockResolvedValue({});
        api.updateIssue.mockReset().mockResolvedValue({});
        api.searchIssues.mockReset().mockResolvedValue([]);
        api.createRelation.mockReset().mockResolvedValue({});
        api.deleteRelation.mockReset().mockResolvedValue({});

        showToast.mockClear();
        showModal.mockClear();
        closeModal.mockClear();
        navigateTo.mockClear();
        getProjects.mockReset().mockReturnValue([]);
        formatEstimate.mockReset().mockImplementation((e) => e ? `${e}pt` : 'None');
        getAssigneeById.mockReset().mockReturnValue(null);
        formatAssigneeName.mockReset().mockImplementation((a) => a?.name || '');
        formatStatus.mockReset().mockImplementation((s) => s);
        formatPriority.mockReset().mockImplementation((p) => p);
        formatIssueType.mockReset().mockImplementation((t) => t || 'task');
        formatTimeAgo.mockReset().mockReturnValue('1h ago');
        escapeHtml.mockReset().mockImplementation((text) => text || '');
        escapeAttr.mockReset().mockImplementation((text) => text || '');

        sanitizeColor.mockReset().mockImplementation((c) => c || '#888');
        renderAvatar.mockReset().mockReturnValue('<span class="avatar"></span>');
        getStatusIcon.mockReset().mockReturnValue('<svg></svg>');
        getPriorityIcon.mockReset().mockReturnValue('<svg></svg>');
        renderMarkdown.mockReset().mockImplementation((content) => content);
        showDetailDropdown.mockClear();
        setupMentionAutocomplete.mockClear();
        viewDocument.mockReset();
        getCurrentView.mockReset().mockReturnValue('my-issues');
        getDetailNavContext.mockReset().mockReturnValue([]);

        // Defaults to "confirm the discard" (CHT-1214) — tests that need to
        // verify the block-on-decline path override this per-test.
        global.confirm = vi.fn(() => true);
        // jsdom doesn't implement scrollTo; the Save handler calls it
        // unconditionally to restore scroll position (CHT-1214).
        window.scrollTo = vi.fn();

        // Setup minimal DOM
        document.body.innerHTML = `
            <div class="view" id="my-issues-view"></div>
            <div class="view hidden" id="issue-detail-view">
                <div id="issue-detail-content"></div>
            </div>
            <div id="modal-title"></div>
            <div id="modal-content"></div>
            <textarea id="new-comment"></textarea>
        `;
        setCurrentTeam({ id: 'team-1' });
    });

    afterEach(() => {
        setCurrentTeam(null);
        setCurrentDetailIssue(null);
    });

    describe('getActivityIcon', () => {
        it('returns emoji for known activity types', () => {
            expect(getActivityIcon('created')).toBe('✨');
            expect(getActivityIcon('commented')).toBe('💬');
            expect(getActivityIcon('status_changed')).toBe('🔄');
            expect(getActivityIcon('priority_changed')).toBe('⚡');
            expect(getActivityIcon('assigned')).toBe('👤');
        });

        it('has an icon for every limbo, lease, email and move activity (CHT-1484)', () => {
            const icons = {
                intent_opened: '🚦', intent_cleared: '🔓', intent_canceled: '✖️',
                lease_expired: '⌛', email_delivery_failed: '⚠️', moved: '📦',
            };
            for (const [type, icon] of Object.entries(icons)) expect(getActivityIcon(type)).toBe(icon);
            // Distinct, and none is the Dashboard's loading hourglass (PR #594 review).
            expect(new Set(Object.values(icons)).size).toBe(6);
            expect(Object.values(icons)).not.toContain('⏳');
        });

        it('returns bullet for unknown activity types', () => {
            expect(getActivityIcon('unknown')).toBe('•');
        });

        it('returns correct icons for document activities', () => {
            expect(getActivityIcon('doc_created')).toBe('📄');
            expect(getActivityIcon('doc_updated')).toBe('📝');
            expect(getActivityIcon('doc_deleted')).toBe('🗑️');
        });
    });

    describe('formatActivityActor', () => {
        it('returns user_name if available', () => {
            const activity = { user_name: 'John Doe', user_email: 'john@example.com' };
            expect(formatActivityActor(activity)).toBe('John Doe');
        });

        it('falls back to user_email if no name', () => {
            const activity = { user_email: 'john@example.com' };
            expect(formatActivityActor(activity)).toBe('john@example.com');
        });

        it('returns Unknown if no user info', () => {
            const activity = {};
            expect(formatActivityActor(activity)).toBe('Unknown');
        });
    });

    describe('formatActivityText', () => {
        it('names approvals, limbo, lease expiry and failed emails (PR #527 review I3)', () => {
            expect(formatActivityText({ activity_type: 'ritual_approved', new_value: 'tests-pass' })).toBe('Approved <strong>tests-pass</strong>');
            const unseen = { activity_type: 'ritual_approved', user_id: null, new_value: 'seen', field_name: 'Nobody else looked at this: the ticket has no owner.' };
            expect(formatActivityText(unseen)).toBe('Let through <strong>seen</strong>');
            expect(formatActivityActor({ ...unseen, user_name: 'Nobody' })).toBe('Nobody');
            expect(formatActivityText({ activity_type: 'intent_opened', new_value: 'close' })).toBe('Tried to close it; waiting on rituals');
            expect(formatActivityText({ activity_type: 'intent_cleared', new_value: 'CLAIM' })).toBe('No longer waiting on rituals to start');
            expect(formatActivityText({ activity_type: 'intent_cleared', new_value: 'claim', field_name: 'started, not closed' }))
                .toBe('No longer waiting on rituals to start (started, not closed)');
            expect(formatActivityText({ activity_type: 'intent_canceled', new_value: 'claim' })).toBe('Canceled the pending start');
            // CHT-2193: the reason, when recorded, follows in brackets.
            expect(formatActivityText({ activity_type: 'intent_canceled', new_value: 'close', field_name: 'ticket canceled' }))
                .toBe('Canceled the pending close (ticket canceled)');
            // Rows written before kept a ritual deletion's reason in new_value.
            expect(formatActivityText({ activity_type: 'intent_canceled', new_value: "ritual 'r' deleted" }))
                .toBe("Canceled the pending close (ritual 'r' deleted)");
            formatActivityText({ activity_type: 'intent_canceled', new_value: 'close', field_name: '<b>x</b>' });
            expect(escapeHtml).toHaveBeenCalledWith('<b>x</b>');
            expect(formatActivityText({ activity_type: 'lease_expired' })).toContain('Claim expired');
            expect(formatActivityText({ activity_type: 'email_delivery_failed', new_value: 'Failed to deliver' })).toBe('Failed to deliver');
            expect(escapeHtml).toHaveBeenCalledWith('Failed to deliver');
        });

        it('formats created activity', () => {
            const activity = { activity_type: 'created' };
            expect(formatActivityText(activity)).toBe('Created issue');
        });

        it('formats commented activity', () => {
            const activity = { activity_type: 'commented' };
            expect(formatActivityText(activity)).toBe('Added a comment');
        });

        it('formats a type change with its old and new type (CHT-1347)', () => {
            expect(formatActivityText({ activity_type: 'updated', field_name: 'issue_type', old_value: 'task', new_value: 'tech_debt' }))
                .toBe('Changed type from <strong>task</strong> to <strong>tech_debt</strong>');  // formatIssueType is mocked
            expect(formatActivityText({ activity_type: 'updated', field_name: 'issue_type', old_value: null, new_value: 'bug' }))
                .toBe('Changed type to <strong>bug</strong>');
        });

        it('names an unknown activity type instead of claiming an update (CHT-1484)', () => {
            expect(formatActivityText({ activity_type: 'something_new', field_name: 'title' })).toBe('Something new');
            expect(formatActivityText({ activity_type: '' })).toBe('Activity');
            expect(formatActivityText({ activity_type: 'SOMETHING_NEW' })).toBe('Something new');
        });

        it('formats status_changed activity with values', () => {
            const activity = { activity_type: 'status_changed', old_value: 'todo', new_value: 'done' };
            const result = formatActivityText(activity);
            expect(result).toContain('Changed status');
            expect(result).toContain('todo');
            expect(result).toContain('done');
        });

        it('formats moved_to_sprint with sprint name', () => {
            const activity = { activity_type: 'moved_to_sprint', sprint_name: 'Sprint 1' };
            const result = formatActivityText(activity);
            expect(result).toContain('Moved to sprint');
            expect(result).toContain('Sprint 1');
        });

        it('formats a move to another project with both identifiers (CHT-2106)', () => {
            const activity = { activity_type: 'moved', old_value: 'ENG-4', new_value: 'OPS-9' };
            const result = formatActivityText(activity);
            expect(result).toContain('Moved from');
            expect(result).toContain('ENG-4');
            expect(result).toContain('OPS-9');
        });

        it('escapes identifiers in a project move (XSS)', () => {
            const xss = '<img src=x onerror=alert(1)>';
            escapeHtml.mockImplementation((text) => text === xss ? '&lt;img&gt;' : (text || ''));
            const result = formatActivityText({ activity_type: 'moved', old_value: xss, new_value: 'OPS-1' });
            expect(result).not.toContain(xss);
        });

        it('says a rename in words (CHT-1754)', () => {
            expect(formatActivityText({ activity_type: 'updated', field_name: 'title', new_value: 'New name' }))
                .toBe('Renamed to <strong>New name</strong>');
            expect(formatActivityText({ activity_type: 'updated', field_name: 'title' })).toBe('Renamed');
        });

        it('says a re-parenting in words, never "parent_id" (CHT-1754)', () => {
            writeQuery('cht-1754', [{ id: 'epic-1', identifier: 'ENG-19', updated_at: '2026-12-10T00:00:00Z' }]);
            try {
                expect(formatActivityText({ activity_type: 'updated', field_name: 'parent_id', new_value: 'epic-1' }))
                    .toBe('Moved under <strong>ENG-19</strong>');
                expect(formatActivityText({ activity_type: 'updated', field_name: 'parent_id', new_value: 'unknown' }))
                    .toBe('Moved under another issue');
                expect(formatActivityText({ activity_type: 'updated', field_name: 'parent_id', old_value: 'epic-1', new_value: null }))
                    .toBe('Removed from its parent issue');
            } finally {
                dropQuery('cht-1754');
            }
        });

        it('names the parent from what the caller knows, with a cold store (PR #627 review)', () => {
            const identifierOf = (id) => (id === 'epic-9' ? 'ENG-9' : undefined);
            expect(formatActivityText({ activity_type: 'updated', field_name: 'parent_id', new_value: 'epic-9' }, { identifierOf }))
                .toBe('Moved under <strong>ENG-9</strong>');
        });

        it('says estimate, description and due date changes in words (CHT-1754)', () => {
            formatEstimate.mockImplementation((e) => (e === 1 ? '1 point' : `${e} points`));
            const say = (field_name, old_value, new_value) =>
                formatActivityText({ activity_type: 'updated', field_name, old_value, new_value });
            expect(say('estimate', null, '3')).toBe('Estimated at <strong>3 points</strong>');
            expect(say('estimate', '1', '2')).toBe('Changed the estimate from <strong>1 point</strong> to <strong>2 points</strong>');
            expect(say('estimate', '2', null)).toBe('Removed the estimate');
            expect(say('description', null, 'x')).toBe('Added a description');
            expect(say('description', 'x', 'y')).toBe('Edited the description');
            expect(say('description', 'x', '')).toBe('Removed the description');
            // As the backend stores it (str(datetime)); the day, whatever the viewer's zone.
            expect(say('due_date', null, '2026-12-24 00:00:00+00:00'))
                .toBe(`Set the due date to <strong>${new Date(Date.UTC(2026, 11, 24)).toLocaleDateString(undefined, { timeZone: 'UTC' })}</strong>`);
            expect(say('due_date', '2026-12-24 00:00:00+00:00', null)).toBe('Removed the due date');
            expect(say('some_new_field_id', null, 'x')).toBe('Updated some new field');
        });

        it('says an estimate the way the project names it (PR #627 review)', () => {
            formatEstimate.mockImplementation((e) => ({ 1: 'XS', 3: 'M' })[e] || `${e} points`);
            expect(formatActivityText({ activity_type: 'updated', field_name: 'estimate', old_value: '1', new_value: '3' }))
                .toBe('Changed the estimate from <strong>XS</strong> to <strong>M</strong>');
        });

        it('escapes sprint_name in moved_to_sprint (XSS)', () => {
            const xss = '<img src=x onerror=alert(1)>';
            escapeHtml.mockImplementation((text) => text === xss ? '&lt;img&gt;' : (text || ''));
            const activity = { activity_type: 'moved_to_sprint', sprint_name: xss };
            const result = formatActivityText(activity);
            expect(result).toContain('&lt;img&gt;');
            expect(result).not.toContain(xss);
        });

        it('escapes sprint_name in removed_from_sprint (XSS)', () => {
            const xss = '<script>alert(1)</script>';
            escapeHtml.mockImplementation((text) => text === xss ? '&lt;script&gt;' : (text || ''));
            const activity = { activity_type: 'removed_from_sprint', sprint_name: xss };
            const result = formatActivityText(activity);
            expect(result).toContain('&lt;script&gt;');
            expect(result).not.toContain(xss);
        });

        it('formats ritual_rejected with the ritual and the reason (CHT-1606)', () => {
            const text = formatActivityText({ activity_type: 'ritual_rejected', field_name: 'code-review', new_value: 'No tests' });
            expect(text).toContain('Rejected <strong>code-review</strong>');
            expect(text).toContain('title="No tests"');
            expect(getActivityIcon('ritual_rejected')).toBe('⛔');
        });

        it('escapes field_name in ritual_attested (XSS)', () => {
            const xss = '<img src=x onerror=alert(1)>';
            escapeHtml.mockImplementation((text) => {
                if (text === xss) return '&lt;img&gt;';
                return text || '';
            });
            const activity = { activity_type: 'ritual_attested', field_name: xss };
            const result = formatActivityText(activity);
            expect(result).toContain('&lt;img&gt;');
            expect(result).not.toContain(xss);
        });

        it('escapes unknown field_name in updated activity (XSS)', () => {
            const xss = '<script>evil()</script>';
            escapeHtml.mockImplementation((text) => text === xss ? '&lt;script&gt;' : (text || ''));
            const activity = { activity_type: 'updated', field_name: xss };
            const result = formatActivityText(activity);
            expect(result).toContain('&lt;script&gt;');
            expect(result).not.toContain(xss);
        });

        it('does not escape known field_name in updated activity', () => {
            const activity = { activity_type: 'updated', field_name: 'status' };
            const result = formatActivityText(activity);
            expect(result).toBe('Updated status');
            // escapeHtml should not have been called with 'status' since it's in fieldLabels
        });

        it('escapes an unknown activity type it names (XSS)', () => {
            const xss = '"><script>alert(1)</script>';
            escapeHtml.mockImplementation((text) => text.includes('<script>') ? '&quot;&gt;&lt;script&gt;' : (text || ''));
            const activity = { activity_type: xss, field_name: xss };
            const result = formatActivityText(activity);
            expect(result).toContain('&quot;&gt;&lt;script&gt;');
            expect(result).not.toContain(xss);
        });

        it('uses escapeAttr for comment preview title attribute (CHT-894)', () => {
            const xss = '" onmouseover="alert(1)';
            escapeAttr.mockImplementation((text) => text.startsWith(xss) ? '&quot; onmouseover=&quot;alert(1)' : (text || ''));
            const activity = { activity_type: 'commented', new_value: xss };
            const result = formatActivityText(activity);
            expect(result).toContain('title="&quot; onmouseover=&quot;alert(1)');
            expect(escapeAttr).toHaveBeenCalled();
        });

        it('uses escapeAttr for ritual_attested note preview title (CHT-894)', () => {
            const xss = '" onclick="alert(1)';
            escapeAttr.mockImplementation((text) => text.startsWith(xss) ? '&quot; onclick=&quot;alert(1)' : (text || ''));
            escapeHtml.mockImplementation((text) => text || '');
            const activity = { activity_type: 'ritual_attested', field_name: 'test-ritual', new_value: xss };
            const result = formatActivityText(activity);
            expect(result).toContain('title="&quot; onclick=&quot;alert(1)');
            expect(escapeAttr).toHaveBeenCalled();
        });

        it('escapes formatStatus output in status_changed (CHT-895)', () => {
            formatStatus.mockImplementation(() => '<img src=x>');
            escapeHtml.mockImplementation((text) => text === '<img src=x>' ? '&lt;img src=x&gt;' : (text || ''));
            const activity = { activity_type: 'status_changed', old_value: 'todo', new_value: 'done' };
            const result = formatActivityText(activity);
            expect(result).toContain('&lt;img src=x&gt;');
            expect(result).not.toContain('<img src=x>');
        });

        it('escapes formatPriority output in priority_changed (CHT-895)', () => {
            formatPriority.mockImplementation(() => '<script>x</script>');
            escapeHtml.mockImplementation((text) => text === '<script>x</script>' ? '&lt;script&gt;' : (text || ''));
            const activity = { activity_type: 'priority_changed', old_value: 'low', new_value: 'high' };
            const result = formatActivityText(activity);
            expect(result).toContain('&lt;script&gt;');
            expect(result).not.toContain('<script>x</script>');
        });
    });

    describe('renderCommentContent', () => {
        it('returns empty string for empty content', () => {
            expect(renderCommentContent('')).toBe('');
            expect(renderCommentContent(null)).toBe('');
        });

        it('renders markdown content', () => {
            renderMarkdown.mockReturnValue('<p>Hello world</p>');
            const _result = renderCommentContent('Hello world');
            expect(renderMarkdown).toHaveBeenCalledWith('Hello world');
        });
    });

    describe('renderDescriptionContent', () => {
        it('returns empty string for empty content', () => {
            expect(renderDescriptionContent('')).toBe('');
            expect(renderDescriptionContent(null)).toBe('');
        });

        it('renders markdown for description', () => {
            renderMarkdown.mockReturnValue('<p>Description</p>');
            const _result = renderDescriptionContent('Description');
            expect(renderMarkdown).toHaveBeenCalledWith('Description');
        });
    });

    describe('viewIssue', () => {
        const mockIssue = {
            id: 'issue-1',
            identifier: 'TEST-1',
            title: 'Test Issue',
            description: 'Test description',
            status: 'todo',
            priority: 'medium',
            issue_type: 'task',
            project_id: 'project-1',
            created_at: '2024-01-15T10:00:00Z',
        };

        beforeEach(() => {
            api.getIssue.mockResolvedValue(mockIssue);
            getProjects.mockReturnValue([{ id: 'project-1', name: 'Test Project' }]);
        });

        // CHT-2145
        it('shows whose part of the project it is, only when it is somebody\'s (CHT-2457)', async () => {
            api.getIssue.mockResolvedValue({ ...mockIssue, owner_id: 'u-bob', owner_name: 'Bob' });
            await viewIssue('issue-1');
            const row = [...document.querySelectorAll('.property-row')].find(r => r.querySelector('.property-label')?.textContent === 'Owner');
            expect(row.textContent).toContain('Bob');
            api.getIssue.mockResolvedValue({ ...mockIssue, owner_id: null });
            await viewIssue('issue-1');
            expect([...document.querySelectorAll('.property-label')].map(l => l.textContent)).not.toContain('Owner');
        });

        it('offers to hand it back to whoever assigned it to you, if they can take it', async () => {
            const giver = { activity_type: 'assigned', user_id: 'a-wren', user_name: 'Wren', new_value: 'u-me', created_at: '2024-02-01T00:00:00Z' };
            const { getCurrentUser } = await import('./state.js');
            const saved = getCurrentUser();
            setCurrentUser({ id: 'u-me' });
            api.getIssue.mockResolvedValue({ ...mockIssue, assignee_id: 'u-me' });
            api.getActivities.mockResolvedValue([giver]);
            await viewIssue('issue-1');
            const button = document.querySelector('.reassign-back-btn');
            expect(button.dataset).toMatchObject({ issueId: 'issue-1', identifier: 'TEST-1', userId: 'a-wren', userName: 'Wren', since: '2024-02-01T00:00:00Z' });
            expect(document.querySelector('.ticket-ask')).toBeNull();
            // With a question, one button: under the question, not both.
            api.getComments.mockResolvedValueOnce([{ id: 'c-1', author_id: 'a-wren', author_name: 'Wren', content: 'A or B?', created_at: '2024-02-01T00:00:01Z' }]);
            await viewIssue('issue-1');
            expect(document.querySelector('.ticket-ask .ticket-gate-note').textContent).toContain('A or B?');
            expect(document.querySelectorAll('.reassign-back-btn')).toHaveLength(1);
            // On a long ticket the question can be older than the comments
            // shown, so those around the assignment are asked for.
            api.getComments.mockResolvedValueOnce(Array.from({ length: 101 }, (_, i) => ({ id: `o-${i}`, author_id: 'u-bob', content: 'later', created_at: '2024-03-01T00:00:00Z' })));
            api.getCommentsPage = vi.fn().mockResolvedValueOnce([{ id: 'c-2', author_id: 'a-wren', content: 'C or D?', created_at: '2024-02-01T00:00:01Z' }]);
            await viewIssue('issue-1');
            expect(api.getCommentsPage).toHaveBeenCalledWith('issue-1', { since: '2024-01-31T23:50:00.000Z', limit: 1000 });
            expect(document.querySelector('.ticket-ask .ticket-gate-note').textContent).toContain('C or D?');
            canBeAssigned.mockReturnValueOnce(false);
            await viewIssue('issue-1');
            expect(document.querySelector('.reassign-back-btn')).toBeNull();
            setCurrentUser(saved);
        });

        // CHT-2388: a long ticket shows its newest comments
        describe('a ticket with many comments', () => {
            const all = Array.from({ length: 70 }, (_, i) => ({
                id: `c-${i}`, author_id: 'u-bob', author_name: 'Bob', content: `comment ${i}`,
                created_at: new Date(Date.UTC(2024, 0, 1, 0, i)).toISOString(),
            }));
            const shown = () => [...document.querySelectorAll('.timeline-comment .comment-content')].map(e => e.textContent.trim());
            const earlier = () => document.querySelector('.timeline-earlier');
            const press = async () => {
                actions['show-earlier-comments']({ type: 'click' }, { issueId: 'issue-1' }, earlier());
                await vi.waitFor(() => expect(earlier()?.getAttribute('aria-busy') || null).toBeNull());
            };
            let actions;
            beforeEach(async () => {
                const { registerActions } = await import('./event-delegation.js');
                actions = Object.assign({}, ...registerActions.mock.calls.map(c => c[0]), actions);
                window.scrollTo = vi.fn();
                api.getComments.mockImplementation(async (_id, limit) => all.slice(-limit));
            });
            afterEach(() => api.getComments.mockResolvedValue([]));

            it('shows the newest, and the earlier ones when asked, also after a redraw', async () => {
                await viewIssue('issue-1');
                expect(shown()).toHaveLength(10);
                expect([shown()[0], shown().at(-1)]).toEqual(['comment 60', 'comment 69']);
                expect(document.querySelector('#comments-section h3').textContent).toContain('newest 10 comments');
                await press();
                expect(shown()).toHaveLength(50);
                await viewIssue('issue-1', false, { refresh: true });
                expect(shown()).toHaveLength(50);
                await press();
                expect(shown()[0]).toBe('comment 0');
                expect(earlier()).toBeNull();
                expect(document.querySelector('#comments-section h3').textContent).toContain('· 70 comments');
            });

            it('offers the button again when they could not be loaded', async () => {
                await viewIssue('issue-1');
                api.getComments.mockRejectedValueOnce(new Error('down'));
                await press();
                expect(shown()).toHaveLength(10);
                expect(earlier().hasAttribute('aria-busy')).toBe(false);
            });

            /** Hold the next comments request until the returned function is called. */
            const hold = () => {
                let go;
                api.getComments.mockImplementationOnce((_id, limit) => new Promise(r => { go = () => r(all.slice(-limit)); }));
                return () => go();
            };
            const click = () => actions['show-earlier-comments']({ type: 'click' }, { issueId: 'issue-1' }, earlier());

            it('keeps them when a redraw that began before lands after', async () => {
                await viewIssue('issue-1');
                const answer = hold();
                const redraw = viewIssue('issue-1', false, { refresh: true });
                await press();
                expect(shown()).toHaveLength(50);
                answer();
                await redraw;
                expect(shown()).toHaveLength(50);
            });

            it('adds them when the page was drawn again while they loaded', async () => {
                await viewIssue('issue-1');
                const answer = hold();
                earlier().focus();
                click();
                await viewIssue('issue-1', false, { refresh: true });
                expect(shown()).toHaveLength(10);
                answer();
                await vi.waitFor(() => expect(shown()).toHaveLength(50));
                expect(document.activeElement.textContent).toContain('comment 60');
            });

            it('starts at the same comment when new ones arrive', async () => {
                await viewIssue('issue-1');
                const newer = Array.from({ length: 5 }, (_, i) => ({ ...all.at(-1), id: `n-${i}`, content: `new ${i}`, created_at: `2024-06-01T00:00:0${i}Z` }));
                api.getComments.mockImplementation(async (_id, limit) => [...all, ...newer].slice(-limit));
                await viewIssue('issue-1', false, { refresh: true });
                expect([shown()[0], shown().at(-1), shown().length]).toEqual(['comment 60', 'new 4', 15]);
            });

            it('leaves the focus in the comment box, and moves its own to where you were', async () => {
                await viewIssue('issue-1');
                const box = document.getElementById('new-comment');
                const answer = hold();
                click();
                box.focus();
                answer();
                await vi.waitFor(() => expect(shown()).toHaveLength(50));
                expect(document.activeElement).toBe(box);
                expect(document.getElementById('timeline-live').textContent).toBe('40 earlier comments loaded above');
                earlier().focus();
                await press();
                expect(document.activeElement.textContent).toContain('comment 20');
            });

            it('says nothing on another page when they could not be loaded', async () => {
                await viewIssue('issue-1');
                showApiError.mockClear();
                let fail;
                api.getComments.mockImplementationOnce(() => new Promise((_, no) => { fail = no; }));
                click();
                document.getElementById('issue-detail-view').classList.add('hidden');
                fail(new Error('down'));
                await new Promise(r => setTimeout(r, 0));
                expect(showApiError).not.toHaveBeenCalled();
            });
        });

        // CHT-2158: Back to /issue/APP-5 (no ?project=) after switching projects
        describe('the switcher follows the issue\'s project', () => {
            afterEach(() => getDetailNavContext.mockReturnValue([]));

            it('on a full render, as on Back', async () => {
                const { followDetailProject } = await import('./projects.js');
                followDetailProject.mockClear();
                await viewIssue('issue-1', false);
                expect(followDetailProject).toHaveBeenCalledWith('project-1', { kind: 'issue', refs: ['TEST-1', 'issue-1', null] });
            });

            it('opened by its address, names the ref as typed as its own', async () => {
                const { followDetailProject } = await import('./projects.js');
                followDetailProject.mockClear();
                api.getIssueByIdentifier.mockResolvedValueOnce(mockIssue);
                await viewIssueByPath('test-1');
                expect(followDetailProject).toHaveBeenCalledWith('project-1', { kind: 'issue', refs: ['TEST-1', 'issue-1', 'test-1'] });
            });

            // PR #703 review I2: not before the load is known to stand.
            it('not on the row paint, nor for a load that fails or is overtaken', async () => {
                const { followDetailProject } = await import('./projects.js');
                followDetailProject.mockClear();
                getDetailNavContext.mockReturnValue([{ ...mockIssue, project_id: 'project-2' }]);
                let resolve;
                api.getIssue.mockReturnValueOnce(new Promise(r => { resolve = r; }));
                const pending = viewIssue('issue-1');
                await Promise.resolve();
                expect(document.querySelector('.detail-from-row')).not.toBeNull();
                expect(followDetailProject).not.toHaveBeenCalled();
                // Overtaken: the user left for another page.
                abandonIssueLoad();
                resolve({ ...mockIssue, project_id: 'project-2' });
                await pending;
                expect(followDetailProject).not.toHaveBeenCalled();
                // Failed.
                api.getIssue.mockRejectedValueOnce(new Error('404'));
                await viewIssue('issue-1');
                expect(followDetailProject).not.toHaveBeenCalled();
            });

            // PR #703 review M2: an issue moved to another project while open.
            it('on a live refresh, after the issue moved to another project', async () => {
                const { followDetailProject } = await import('./projects.js');
                await viewIssue('issue-1');
                followDetailProject.mockClear();
                api.getIssue.mockResolvedValueOnce({ ...mockIssue, identifier: 'OTH-7', project_id: 'project-2' });
                const outcome = await viewIssue('issue-1', false, { refresh: true });
                expect(outcome).toBe('rendered');
                expect(followDetailProject).toHaveBeenCalledWith('project-2', { kind: 'issue', refs: ['OTH-7', 'issue-1', null] });
            });
        });

        // CHT-1899: paint from the row a list already loaded, then fill in
        describe('painting from a loaded row', () => {
            const row = { ...mockIssue, description: null, title: 'From the list' };
            afterEach(() => getDetailNavContext.mockReturnValue([]));

            it('shows the row before the API answers, then the full detail', async () => {
                getDetailNavContext.mockReturnValue([row]);
                let resolve;
                api.getIssue.mockReturnValueOnce(new Promise(r => { resolve = r; }));
                const pushStateSpy = vi.spyOn(history, 'pushState');
                const pending = viewIssue('issue-1');
                await Promise.resolve();
                const content = document.getElementById('issue-detail-content');
                expect(content.querySelector('.detail-from-row')).not.toBeNull();
                expect(content.querySelector('.issue-detail-title').textContent).toBe('From the list');
                expect(document.getElementById('issue-detail-view').classList.contains('hidden')).toBe(false);
                // inert: no editor or dropdown entry points on a partial row
                expect(content.querySelector('[data-action="edit-description"], [data-action="show-detail-dropdown"]')).toBeNull();
                expect(getCurrentDetailIssue().id).toBe('issue-1');
                resolve(mockIssue);
                await pending;
                expect(content.querySelector('.detail-from-row')).toBeNull();
                expect(content.querySelector('.issue-detail-title').textContent).toBe('Test Issue');
                expect(pushStateSpy).toHaveBeenCalledTimes(1);
                pushStateSpy.mockRestore();
            });

            it('replaces the loading row with a retry when the load fails', async () => {
                getDetailNavContext.mockReturnValue([row]);
                api.getIssue.mockRejectedValueOnce(new Error('offline'));
                await viewIssue('issue-1');
                const content = document.getElementById('issue-detail-content');
                expect(content.innerHTML).toContain('Failed to load issue');
                expect(content.querySelector('[data-action="retry-issue-comments"]')?.dataset.issueId).toBe('issue-1');
            });

            // CHT-1899 review I3: Back is pressable while the detail loads
            it('drops a load the user left before it finished', async () => {
                getDetailNavContext.mockReturnValue([row]);
                let resolve;
                api.getIssue.mockReturnValueOnce(new Promise(r => { resolve = r; }));
                const pending = viewIssue('issue-1');
                await Promise.resolve();
                abandonIssueLoad();
                resolve(mockIssue);
                expect(await pending).toBe('dropped');
                expect(document.querySelector('.issue-detail-title').textContent).toBe('From the list');
            });

            // review M4
            it('says nothing about a failed load the user already left', async () => {
                getDetailNavContext.mockReturnValue([row]);
                let reject;
                api.getIssue.mockReturnValueOnce(new Promise((_, r) => { reject = r; }));
                showApiError.mockClear();
                const pending = viewIssue('issue-1');
                await Promise.resolve();
                abandonIssueLoad();
                reject(new Error('offline'));
                expect(await pending).toBe('dropped');
                expect(showApiError).not.toHaveBeenCalled();
            });

            it('offers no retry for an issue that is gone', async () => {
                getDetailNavContext.mockReturnValue([row]);
                api.getIssue.mockRejectedValueOnce(Object.assign(new Error('Not found'), { status: 404 }));
                await viewIssue('issue-1');
                const content = document.getElementById('issue-detail-content');
                expect(content.innerHTML).toContain('Issue not found');
                expect(content.querySelector('[data-action="retry-issue-comments"]')).toBeNull();
            });

            // CHT-2205: the first paint has the full page's shape, so the
            // full render fills it in rather than rearranging it.
            it('paints the row in the full page\'s layout', async () => {
                getDetailNavContext.mockReturnValue([{ ...row, labels: [{ name: 'bug', color: '#ff0000' }] }]);
                let resolve;
                api.getIssue.mockReturnValueOnce(new Promise(r => { resolve = r; }));
                const pending = viewIssue('issue-1');
                await Promise.resolve();
                const content = document.getElementById('issue-detail-content');
                const partialState = content.querySelector('.issue-state');
                expect(partialState).not.toBeNull();
                expect(partialState.textContent.toLowerCase()).toContain('todo');
                expect(content.querySelector('.detail-sidebar h4').textContent).toBe('Details');
                expect(content.querySelectorAll('.issue-detail-description .skeleton-line').length).toBe(3);
                expect(content.querySelector('.detail-sidebar').textContent).toContain('bug');
                const partialLabels = [...content.querySelectorAll('.detail-sidebar .property-label')].map(e => e.textContent.trim());
                resolve(mockIssue);
                await pending;
                expect(content.querySelector('.issue-state')).not.toBeNull();
                expect(content.querySelector('.detail-sidebar h4').textContent).toBe('Details');
                const fullLabels = [...content.querySelectorAll('.detail-sidebar .property-label')].map(e => e.textContent.trim());
                // The full sidebar starts with the partial one's rows, in order.
                expect(fullLabels.filter(l => partialLabels.includes(l))).toEqual(partialLabels);
            });

            // PR #612 review C1: the page being left keeps its own saved
            // scroll: nothing scrolls until the new issue's entry exists.
            it('from another page, scrolls only after the issue\'s history entry is pushed', async () => {
                document.getElementById('issue-detail-view').classList.add('hidden');
                const order = [];
                const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => order.push('scroll'));
                const pushSpy = vi.spyOn(history, 'pushState').mockImplementation(() => order.push('push'));
                let resolve;
                api.getIssue.mockReturnValueOnce(new Promise(r => { resolve = r; }));
                const pending = viewIssue('issue-1');
                await Promise.resolve();
                expect(order).toEqual([]);
                expect(document.getElementById('issue-detail-content').classList.contains('detail-loading')).toBe(false);
                resolve(mockIssue);
                await pending;
                expect(order.slice(0, 2)).toEqual(['push', 'scroll']);
                scrollSpy.mockRestore();
                pushSpy.mockRestore();
            });

            // PR #612 review I1: re-rendering the issue on screen (after a
            // comment, say) neither scrolls nor dims.
            it('re-rendering the issue on screen neither scrolls nor dims', async () => {
                await viewIssue('issue-1');
                const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
                let resolve;
                api.getIssue.mockReturnValueOnce(new Promise(r => { resolve = r; }));
                const pending = viewIssue('issue-1');
                await Promise.resolve();
                expect(document.getElementById('issue-detail-content').classList.contains('detail-loading')).toBe(false);
                resolve(mockIssue);
                await pending;
                expect(scrollSpy).not.toHaveBeenCalledWith(0, 0);
                scrollSpy.mockRestore();
            });

            // PR #612 review I2: the first paint and an abandoned load clear the dim.
            it('a row paint clears a dim, and so does leaving a load', async () => {
                await viewIssue('issue-1');
                const content = document.getElementById('issue-detail-content');
                api.getIssue.mockReturnValueOnce(new Promise(() => {}));
                viewIssue('issue-2');
                await Promise.resolve();
                expect(content.classList.contains('detail-loading')).toBe(true);
                abandonIssueLoad();
                expect(content.classList.contains('detail-loading')).toBe(false);
                expect(content.hasAttribute('aria-busy')).toBe(false);

                api.getIssue.mockReturnValueOnce(new Promise(() => {}));
                viewIssue('issue-3');
                await Promise.resolve();
                expect(content.classList.contains('detail-loading')).toBe(true);
                getDetailNavContext.mockReturnValue([{ ...row, id: 'issue-4', identifier: 'TEST-4' }]);
                api.getIssue.mockReturnValueOnce(new Promise(() => {}));
                viewIssue('issue-4');
                await Promise.resolve();
                expect(content.classList.contains('detail-loading')).toBe(false);
            });

            it('keeps a line for the parent link on a sub-issue', async () => {
                getDetailNavContext.mockReturnValue([{ ...row, parent_id: 'parent-1' }]);
                api.getIssue.mockReturnValueOnce(new Promise(() => {}));
                viewIssue('issue-1');
                await Promise.resolve();
                const content = document.getElementById('issue-detail-content');
                expect(content.querySelector('.detail-from-row .parent-issue-link .skeleton-line')).not.toBeNull();
            });

            it('opens a new issue at the top, and leaves Back/Forward\'s scroll to the router', async () => {
                getDetailNavContext.mockReturnValue([row]);
                const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
                await viewIssue('issue-1');
                expect(scrollSpy).toHaveBeenCalledWith(0, 0);
                scrollSpy.mockClear();
                await viewIssue('issue-1', false);
                expect(scrollSpy).not.toHaveBeenCalledWith(0, 0);
                scrollSpy.mockRestore();
            });

            it('dims the issue on screen while one no list has loads, then undims', async () => {
                await viewIssue('issue-1');
                const content = document.getElementById('issue-detail-content');
                let resolve;
                api.getIssue.mockReturnValueOnce(new Promise(r => { resolve = r; }));
                const pending = viewIssue('issue-2');
                await Promise.resolve();
                expect(content.classList.contains('detail-loading')).toBe(true);
                expect(content.getAttribute('aria-busy')).toBe('true');
                resolve({ ...mockIssue, id: 'issue-2', identifier: 'TEST-2', title: 'Two' });
                await pending;
                expect(content.classList.contains('detail-loading')).toBe(false);
                expect(content.hasAttribute('aria-busy')).toBe(false);
            });

            it('undims when that load fails', async () => {
                await viewIssue('issue-1');
                const content = document.getElementById('issue-detail-content');
                api.getIssue.mockRejectedValueOnce(new Error('offline'));
                await viewIssue('issue-2');
                expect(content.classList.contains('detail-loading')).toBe(false);
            });

            it('waits for the API when no list has the issue', async () => {
                let resolve;
                api.getIssue.mockReturnValueOnce(new Promise(r => { resolve = r; }));
                document.getElementById('issue-detail-content').innerHTML = '';
                const pending = viewIssue('issue-1');
                await Promise.resolve();
                expect(document.querySelector('.detail-from-row')).toBeNull();
                resolve(mockIssue);
                await pending;
            });
        });

        // The epic page stays in the document, hidden, with the same rows.
        it('sends a field shortcut to this ticket only, never to a hidden epic', async () => {
            await viewIssue('issue-1');
            document.querySelector('#issue-detail-view [data-field="status"]').remove();
            const epicRow = document.createElement('div');
            epicRow.innerHTML = '<div class="view hidden" id="epic-detail-view"><div class="property-row" data-field="status"></div></div>';
            document.body.append(epicRow);
            const clicked = vi.fn();
            epicRow.addEventListener('click', clicked);
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true }));
            expect(clicked).not.toHaveBeenCalled();
        });

        it('fetches issue data from API', async () => {
            await viewIssue('issue-1');

            expect(api.getIssue).toHaveBeenCalledWith('issue-1');
            expect(api.getComments).toHaveBeenCalledWith('issue-1', 11);
            expect(api.getActivities).toHaveBeenCalledWith('issue-1', 0, 500);
        });

        it('shows detail view and hides other views', async () => {
            await viewIssue('issue-1');

            const detailView = document.getElementById('issue-detail-view');
            expect(detailView.classList.contains('hidden')).toBe(false);
        });

        it('shows the Attachments strip, and a notice when its list fails (CHT-1996)', async () => {
            api.getAttachments.mockResolvedValueOnce([{
                id: '0f8fad5b-d9cb-469f-a165-70867728950e', issue_id: 'issue-1', uploader_id: null,
                uploader_name: 'Sam', filename: 'shot.pdf', content_type: 'application/pdf', size: 10, created_at: new Date().toISOString(),
            }]);
            await viewIssue('issue-1');
            const strip = document.getElementById('issue-attachments');
            expect(strip.querySelector('.attachment-name').textContent).toBe('shot.pdf');
            expect(api.getAttachments).toHaveBeenCalledWith('issue-1');

            api.getAttachments.mockRejectedValueOnce(new Error('down'));
            expect(await viewIssue('issue-1', false)).toBe('rendered');
            expect(document.querySelector('#issue-attachments .attachments-hint').textContent).toMatch(/could not be loaded/);
        });

        it('lists linked documents under Related work, and leaves them out when the list fails (CHT-2121)', async () => {
            api.getIssueDocuments.mockResolvedValueOnce([{ id: 'doc-9', title: 'Design spec' }]);
            await viewIssue('issue-1');
            expect(api.getIssueDocuments).toHaveBeenCalledWith('issue-1');
            const link = document.querySelector('.related-work [data-action="open-linked-document"]');
            expect(link.textContent).toBe('Design spec');
            expect(link.getAttribute('href')).toBe('/document/doc-9');

            api.getIssueDocuments.mockRejectedValueOnce(new Error('down'));
            expect(await viewIssue('issue-1', false)).toBe('rendered');
            expect(document.querySelector('.related-work [data-action="open-linked-document"]')).toBeNull();
            expect(document.querySelector('.related-work .related-note').textContent).toMatch(/could not be loaded/);
        });

        it('reads admin from the issue\'s own team, and says unknown for another team (CHT-1996)', async () => {
            const { attachmentViewer } = await import('./issue-detail-view.js');
            const { getProjects } = await import('./projects.js');
            const { getMembers } = await import('./teams.js');
            const { getCurrentUser, getCurrentTeam } = await import('./state.js');
            const [savedUser, savedTeam] = [getCurrentUser(), getCurrentTeam()];
            setCurrentUser({ id: 'u1', name: 'Sam' });
            setCurrentTeam({ id: 't1', name: 'Team' });
            getProjects.mockReturnValue([{ id: 'p1', team_id: 't1' }, { id: 'p2', team_id: 't2' }]);
            getMembers.mockReturnValue([{ user_id: 'u1', role: 'admin' }]);
            expect(attachmentViewer({ project_id: 'p1' })).toEqual({ userId: 'u1', isAdmin: true });
            getMembers.mockReturnValue([{ user_id: 'u1', role: 'member' }]);
            expect(attachmentViewer({ project_id: 'p1' })).toEqual({ userId: 'u1', isAdmin: false });
            // Another team's issue, or one whose project is not loaded: the
            // current team's roles say nothing about it.
            expect(attachmentViewer({ project_id: 'p2' }).isAdmin).toBeNull();
            expect(attachmentViewer({ project_id: 'p9' }).isAdmin).toBeNull();
            getProjects.mockReturnValue([]);
            getMembers.mockReturnValue([]);
            setCurrentUser(savedUser);
            setCurrentTeam(savedTeam);
        });

        it('updates browser history by default', async () => {
            const pushStateSpy = vi.spyOn(history, 'pushState');

            await viewIssue('issue-1');

            expect(pushStateSpy).toHaveBeenCalled();
        });

        it('does not update history when pushHistory=false', async () => {
            const pushStateSpy = vi.spyOn(history, 'pushState');

            await viewIssue('issue-1', false);

            expect(pushStateSpy).not.toHaveBeenCalled();
        });

        // Remote refreshes (ws-handlers.js) only became live with CHT-1237;
        // these guard what that exposed (PR #318 review findings 1 and 2).
        describe('background refresh ({ refresh: true })', () => {
            const issue2 = { ...mockIssue, id: 'issue-2', identifier: 'TEST-2', title: 'Second' };

            function deferred() {
                let resolve;
                const promise = new Promise(r => { resolve = r; });
                return { promise, resolve };
            }

            it('drops a refresh that resolves after a newer navigation', async () => {
                await viewIssue('issue-1');
                const slow = deferred();
                api.getIssue.mockImplementationOnce(() => slow.promise);
                const refresh = viewIssue('issue-1', false, { refresh: true });

                api.getIssue.mockResolvedValueOnce(issue2);
                await viewIssue('issue-2');
                slow.resolve(mockIssue);
                await refresh;

                expect(getCurrentDetailIssue().id).toBe('issue-2');
            });

            it('never cancels a navigation the user started before it', async () => {
                await viewIssue('issue-1');
                const slowNav = deferred();
                api.getIssue.mockImplementationOnce(() => slowNav.promise);
                const nav = viewIssue('issue-2');

                await viewIssue('issue-1', false, { refresh: true });
                slowNav.resolve(issue2);
                await nav;

                expect(getCurrentDetailIssue().id).toBe('issue-2');
            });

            it('does not re-show the detail after the user navigated away', async () => {
                await viewIssue('issue-1');
                const slow = deferred();
                api.getIssue.mockImplementationOnce(() => slow.promise);
                const refresh = viewIssue('issue-1', false, { refresh: true });

                // navigateTo() back to a list hides the detail view.
                document.getElementById('issue-detail-view').classList.add('hidden');
                document.getElementById('my-issues-view').classList.remove('hidden');
                slow.resolve(mockIssue);
                await refresh;

                expect(document.getElementById('issue-detail-view').classList.contains('hidden')).toBe(true);
                expect(document.getElementById('my-issues-view').classList.contains('hidden')).toBe(false);
            });

            it('does not tear down a description editor opened while it was in flight', async () => {
                await viewIssue('issue-1');
                const slow = deferred();
                api.getIssue.mockImplementationOnce(() => slow.promise);
                const refresh = viewIssue('issue-1', false, { refresh: true });

                const editor = document.createElement('div');
                editor.className = 'description-inline-editor';
                document.getElementById('issue-detail-content').appendChild(editor);
                slow.resolve(mockIssue);
                await refresh;

                expect(editor.isConnected).toBe(true);
            });

            // CHT-2157 review I2: the typed-text fallback must not put a
            // comment that is being posted back in the box.
            it('a refresh during an in-flight comment post does not refill the box', async () => {
                document.querySelector('body > #new-comment')?.remove();
                await viewIssue('issue-1');
                const box = document.getElementById('new-comment');
                box.value = 'on its way';
                box.dispatchEvent(new Event('input'));
                box.focus();
                const post = deferred();
                api.createComment.mockImplementationOnce(() => post.promise);

                const posting = handleAddComment({ preventDefault: vi.fn() }, 'issue-1');
                expect(await viewIssue('issue-1', false, { refresh: true })).toBe('rendered');
                expect(document.getElementById('new-comment').value).toBe('');

                post.resolve({});
                await posting;
                expect(document.getElementById('new-comment').value).toBe('');
                expect(localStorage.getItem('chaotic_comment_draft_issue-1')).toBeNull();
            });

            it('a failed post after an in-flight refresh puts the text back', async () => {
                document.querySelector('body > #new-comment')?.remove();
                await viewIssue('issue-1');
                const box = document.getElementById('new-comment');
                box.value = 'try again';
                box.focus();
                let fail;
                api.createComment.mockImplementationOnce(() => new Promise((_, rej) => { fail = rej; }));

                const posting = handleAddComment({ preventDefault: vi.fn() }, 'issue-1');
                await viewIssue('issue-1', false, { refresh: true });
                fail(new Error('down'));
                await posting;

                expect(document.getElementById('new-comment').value).toBe('try again');
                expect(localStorage.getItem('chaotic_comment_draft_issue-1')).toBe('try again');
                localStorage.removeItem('chaotic_comment_draft_issue-1');
            });

            it('a failed post leaves newer text typed during it, in the box and the draft', async () => {
                document.querySelector('body > #new-comment')?.remove();
                await viewIssue('issue-1');
                document.getElementById('new-comment').value = 'comment A';
                let fail;
                api.createComment.mockImplementationOnce(() => new Promise((_, rej) => { fail = rej; }));

                const posting = handleAddComment({ preventDefault: vi.fn() }, 'issue-1');
                const box = document.getElementById('new-comment');
                box.value = 'comment B';
                box.dispatchEvent(new Event('input'));
                fail(new Error('down'));
                await posting;

                expect(document.getElementById('new-comment').value).toBe('comment B');
                expect(localStorage.getItem('chaotic_comment_draft_issue-1')).toBe('comment B');
                localStorage.removeItem('chaotic_comment_draft_issue-1');
            });

            it('keeps focus and selection in the comment box across the re-render', async () => {
                // The base fixture has a stray #new-comment outside the
                // detail view; drop it so the id resolves to the rendered one.
                document.querySelector('body > #new-comment')?.remove();
                await viewIssue('issue-1');
                const before = document.getElementById('new-comment');
                expect(before).not.toBeNull();
                before.value = 'hello world';
                // The CHT-1041 draft listener saves on input; the re-render
                // restores the text from it.
                before.dispatchEvent(new Event('input'));
                before.focus();
                before.setSelectionRange(2, 7);
                const focusSpy = vi.spyOn(HTMLTextAreaElement.prototype, 'focus');

                try {
                    expect(await viewIssue('issue-1', false, { refresh: true })).toBe('rendered');

                    const after = document.getElementById('new-comment');
                    expect(after).not.toBe(before);
                    expect(document.activeElement).toBe(after);
                    expect(after.value).toBe('hello world');
                    expect(after.selectionStart).toBe(2);
                    expect(after.selectionEnd).toBe(7);
                    // PR #318 review 5: focusing must not scroll the page.
                    expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
                } finally {
                    focusSpy.mockRestore();
                    // Clear the saved draft so it can't leak into later tests.
                    const el = document.getElementById('new-comment');
                    el.value = '';
                    el.dispatchEvent(new Event('input'));
                }
            });

            it('puts the page scroll position back after the re-render', async () => {
                await viewIssue('issue-1');
                const scrollYSpy = vi.spyOn(window, 'scrollY', 'get').mockReturnValue(640);
                window.scrollTo.mockClear();
                try {
                    await viewIssue('issue-1', false, { refresh: true });
                    expect(window.scrollTo).toHaveBeenCalledWith(0, 640);
                } finally {
                    scrollYSpy.mockRestore();
                }
            });

            // PR #318 review 1: two refreshes overlapping (one comment fires
            // both 'comment' and 'activity') must not land oldest-last.
            it('drops an older refresh that resolves after a newer one', async () => {
                await viewIssue('issue-1');
                const slow = deferred();
                api.getIssue.mockImplementationOnce(() => slow.promise);
                const older = viewIssue('issue-1', false, { refresh: true });

                api.getIssue.mockResolvedValueOnce({ ...mockIssue, title: 'Newer' });
                expect(await viewIssue('issue-1', false, { refresh: true })).toBe('rendered');
                slow.resolve({ ...mockIssue, title: 'Older' });

                expect(await older).toBe('dropped');
                expect(getCurrentDetailIssue().title).toBe('Newer');
            });

            // CHT-1492: re-opening the open issue, then a live refresh
            // that resolves first, must not be overwritten by the reopen.
            it('drops a reopen of the open issue that resolves after a newer refresh', async () => {
                await viewIssue('issue-1');
                const slowNav = deferred();
                api.getIssue.mockImplementationOnce(() => slowNav.promise);
                const nav = viewIssue('issue-1');

                api.getIssue.mockResolvedValueOnce({ ...mockIssue, title: 'Newer' });
                expect(await viewIssue('issue-1', false, { refresh: true })).toBe('rendered');
                slowNav.resolve({ ...mockIssue, title: 'Older' });

                expect(await nav).toBe('dropped');
                expect(getCurrentDetailIssue().title).toBe('Newer');
            });

            it('still renders a reopen that started after the refresh rendered', async () => {
                await viewIssue('issue-1');
                api.getIssue.mockResolvedValueOnce({ ...mockIssue, title: 'Refreshed' });
                await viewIssue('issue-1', false, { refresh: true });
                api.getIssue.mockResolvedValueOnce({ ...mockIssue, title: 'Reopened' });
                expect(await viewIssue('issue-1')).toBe('rendered');
                expect(getCurrentDetailIssue().title).toBe('Reopened');
            });

            it('a dropped reopen still takes its history entry, with the identifier on screen', async () => {
                await viewIssue('issue-1');
                window.history.pushState = vi.fn();
                const slowNav = deferred();
                api.getIssue.mockImplementationOnce(() => slowNav.promise);
                const nav = viewIssue('issue-1', true);

                api.getIssue.mockResolvedValueOnce({ ...mockIssue, identifier: 'OPS-9', title: 'Moved' });
                await viewIssue('issue-1', false, { refresh: true });
                slowNav.resolve({ ...mockIssue, title: 'Older' });

                expect(await nav).toBe('dropped');
                const urls = window.history.pushState.mock.calls.map(c => c[2]);
                expect(urls[urls.length - 1]).toBe('/issue/OPS-9');
            });

            it('a dropped reopen painted from a list row pushes its entry once (PR #596 re-review)', async () => {
                await viewIssue('issue-1');
                getDetailNavContext.mockReturnValue([{ ...mockIssue, title: 'Row' }]);
                try {
                    window.history.pushState = vi.fn();
                    const slowNav = deferred();
                    api.getIssue.mockImplementationOnce(() => slowNav.promise);
                    const nav = viewIssue('issue-1', true);
                    expect(window.history.pushState).toHaveBeenCalledTimes(1);

                    api.getIssue.mockResolvedValueOnce({ ...mockIssue, title: 'Newer' });
                    expect(await viewIssue('issue-1', false, { refresh: true })).toBe('rendered');
                    slowNav.resolve({ ...mockIssue, title: 'Older' });

                    expect(await nav).toBe('dropped');
                    expect(getCurrentDetailIssue().title).toBe('Newer');
                    expect(window.history.pushState).toHaveBeenCalledTimes(1);
                } finally {
                    getDetailNavContext.mockReturnValue([]);
                }
            });

            it('a refresh whose render throws does not drop a pending reopen (PR #596 review M1)', async () => {
                await viewIssue('issue-1');
                const slowNav = deferred();
                api.getIssue.mockImplementationOnce(() => slowNav.promise);
                const nav = viewIssue('issue-1');

                // The refresh fetches, then fails while rendering.
                api.getIssue.mockResolvedValueOnce({ ...mockIssue, title: 'Broken' });
                api.getSprints.mockRejectedValueOnce(new Error('ignored')); // caught inside
                const realGetElementById = document.getElementById.bind(document);
                const spy = vi.spyOn(document, 'getElementById').mockImplementation((id) => {
                    if (id === 'issue-detail-content') throw new Error('render failed');
                    return realGetElementById(id);
                });
                let refreshResult;
                try {
                    refreshResult = await viewIssue('issue-1', false, { refresh: true });
                } finally {
                    spy.mockRestore();
                }
                expect(refreshResult).not.toBe('rendered');

                slowNav.resolve({ ...mockIssue, title: 'Reopened' });
                expect(await nav).toBe('rendered');
                expect(getCurrentDetailIssue().title).toBe('Reopened');
            });

            it('a refresh of another issue does not drop a navigation to this one', async () => {
                await viewIssue('issue-1');
                const slowNav = deferred();
                api.getIssue.mockImplementationOnce(() => slowNav.promise);
                const nav = viewIssue('issue-2');
                // issue-1 is still on screen while issue-2 loads.
                await viewIssue('issue-1', false, { refresh: true });
                slowNav.resolve(issue2);
                expect(await nav).toBe('rendered');
                expect(getCurrentDetailIssue().id).toBe('issue-2');
            });


            // PR #318 review 4/5: transient UI that a re-render would
            // orphan or wipe. Held off before fetching, and reported as
            // 'retry' so ws-handlers.js tries again.
            describe('transient UI', () => {
                beforeEach(() => {
                    // Production has one #new-comment, inside the detail;
                    // the base fixture's stray copy would take the id.
                    document.querySelector('body > #new-comment')?.remove();
                });

                const cases = {
                    'an inline field dropdown': () => {
                        isInlineDropdownOpen.mockReturnValue(true);
                        return () => isInlineDropdownOpen.mockReturnValue(false);
                    },
                    'the @mention list': () => {
                        document.getElementById('mention-suggestions').classList.remove('hidden');
                        return () => document.getElementById('mention-suggestions').classList.add('hidden');
                    },
                    'an IME composition in the comment box': () => {
                        const ta = document.querySelector('#issue-detail-view #new-comment');
                        ta.dispatchEvent(new Event('compositionstart'));
                        return () => ta.dispatchEvent(new Event('compositionend'));
                    },
                };

                for (const [name, open] of Object.entries(cases)) {
                    it(`holds off while ${name} is open, then renders once it closes`, async () => {
                        await viewIssue('issue-1');
                        const marker = document.querySelector('#issue-detail-content > *');
                        const close = open();
                        api.getIssue.mockClear();

                        expect(await viewIssue('issue-1', false, { refresh: true })).toBe('retry');
                        expect(api.getIssue).not.toHaveBeenCalled();
                        expect(marker.isConnected).toBe(true);

                        close();
                        expect(await viewIssue('issue-1', false, { refresh: true })).toBe('rendered');
                        expect(marker.isConnected).toBe(false);
                    });
                }

                it('also holds off if one opens while the refresh is fetching', async () => {
                    await viewIssue('issue-1');
                    const marker = document.querySelector('#issue-detail-content > *');
                    const slow = deferred();
                    api.getIssue.mockImplementationOnce(() => slow.promise);
                    const refresh = viewIssue('issue-1', false, { refresh: true });

                    isInlineDropdownOpen.mockReturnValue(true);
                    try {
                        slow.resolve(mockIssue);
                        expect(await refresh).toBe('retry');
                        expect(marker.isConnected).toBe(true);
                    } finally {
                        isInlineDropdownOpen.mockReturnValue(false);
                    }
                });

                it('does not hold off a user navigation', async () => {
                    await viewIssue('issue-1');
                    isInlineDropdownOpen.mockReturnValue(true);
                    try {
                        expect(await viewIssue('issue-1')).toBe('rendered');
                    } finally {
                        isInlineDropdownOpen.mockReturnValue(false);
                    }
                });
            });

            it('logs instead of showing an error toast when the refresh fails', async () => {
                await viewIssue('issue-1');
                showApiError.mockClear();
                const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
                api.getIssue.mockRejectedValueOnce(new Error('boom'));

                await viewIssue('issue-1', false, { refresh: true });

                expect(showApiError).not.toHaveBeenCalled();
                expect(errSpy).toHaveBeenCalled();
                errSpy.mockRestore();
            });
        });

        // CHT-1211 item 1: detail views never saved the originating list's
        // scroll position, so Back always landed at the top of the list.
        describe('scroll position (CHT-1211)', () => {
            beforeEach(() => {
                saveScrollPosition.mockClear();
            });

            it('saves scroll position when pushHistory is true (default)', async () => {
                await viewIssue('issue-1');
                expect(saveScrollPosition).toHaveBeenCalled();
            });

            it('does not save scroll position when pushHistory=false', async () => {
                await viewIssue('issue-1', false);
                expect(saveScrollPosition).not.toHaveBeenCalled();
            });
        });

        it('sets currentDetailIssue in state', async () => {
            await viewIssue('issue-1');

            expect(getCurrentDetailIssue()).toEqual(mockIssue);
        });

        // CHT-1214: the click-to-edit affordance only ever worked on an empty
        // description, and had no visible cursor/hover cue there either.
        describe('click-to-edit affordance (CHT-1214)', () => {
            it('wires data-action=edit-description on a populated description too', async () => {
                await viewIssue('issue-1');

                const content = document.querySelector('.description-content');
                expect(content.classList.contains('empty')).toBe(false);
                expect(content.getAttribute('data-action')).toBe('edit-description');
                expect(content.getAttribute('data-issue-id')).toBe('issue-1');
            });

            it('still wires the empty-state affordance', async () => {
                api.getIssue.mockResolvedValue({ ...mockIssue, description: '' });
                await viewIssue('issue-1');

                const content = document.querySelector('.description-content');
                expect(content.classList.contains('empty')).toBe(true);
                expect(content.getAttribute('data-action')).toBe('edit-description');
            });

            it('opens the editor on a plain click on populated description content', async () => {
                await viewIssue('issue-1');
                const target = document.querySelector('.description-content');

                detailActions['edit-description']({ target, }, { issueId: 'issue-1' });

                expect(document.getElementById('edit-description')).toBeTruthy();
            });

            it('does not open the editor when the click lands on an issue-ref link inside the content', async () => {
                await viewIssue('issue-1');
                const content = document.querySelector('.description-content');
                content.innerHTML = '<a class="issue-link" href="/issue/CHT-1">CHT-1</a>';
                const link = content.querySelector('a');

                detailActions['edit-description']({ target: link }, { issueId: 'issue-1' });

                expect(document.getElementById('edit-description')).toBeFalsy();
            });

            it('does not open the editor when the click ends an active text selection', async () => {
                await viewIssue('issue-1');
                const content = document.querySelector('.description-content');
                const getSelectionSpy = vi.spyOn(window, 'getSelection').mockReturnValue({
                    isCollapsed: false,
                    toString: () => 'some selected text',
                });

                detailActions['edit-description']({ target: content }, { issueId: 'issue-1' });

                expect(document.getElementById('edit-description')).toBeFalsy();
                getSelectionSpy.mockRestore();
            });
        });

        // CHT-1214: no way to tell an abandoned description draft existed
        // before clicking Edit — it silently loaded (and could clobber the
        // textarea) only once the user was already inside the editor.
        describe('unsaved-draft cue on Edit button (CHT-1214)', () => {
            it('shows a draft indicator when a draft exists', async () => {
                localStorage.setItem('chaotic_description_draft_issue-1', JSON.stringify({ draft: 'wip', basedOn: 'Test description' }));

                await viewIssue('issue-1');

                expect(document.querySelector('.draft-indicator')).toBeTruthy();
                localStorage.removeItem('chaotic_description_draft_issue-1');
            });

            it('shows no draft indicator when there is no draft', async () => {
                await viewIssue('issue-1');

                expect(document.querySelector('.draft-indicator')).toBeFalsy();
            });
        });

        it('shows related work as a heading and one Add, not an empty state (CHT-2021)', async () => {
            await viewIssue('issue-1');

            const related = document.querySelector('#issue-detail-content .related-work');
            expect(related.querySelector('h3').textContent).toBe('Related work');
            expect(related.querySelector('.related-list')).toBeNull();
            expect(related.querySelector('[data-action="show-create-sub-issue-modal"]')).not.toBeNull();
            expect(related.querySelector('[data-action="show-add-relation-modal"]')).not.toBeNull();
            expect(document.getElementById('issue-detail-content').innerHTML).not.toContain('No sub-issues');
        });

        it('shows one stream with no empty activity box (CHT-2021)', async () => {
            await viewIssue('issue-1');

            const content = document.getElementById('issue-detail-content');
            expect(content.querySelector('#activity-section')).toBeNull();
            expect(content.querySelector('#comments-section .comments-empty').textContent).toBe('No comments yet');
        });

        it('has no Description header, and the description still opens the editor (CHT-2021)', async () => {
            await viewIssue('issue-1');

            const section = document.querySelector('.issue-detail-description');
            expect(section.querySelector('h3')).toBeNull();
            expect(section.querySelector('.description-edit-btn').dataset.action).toBe('edit-description');
            expect(section.querySelector('.description-content').dataset.action).toBe('edit-description');
        });

        it('the + Add menu closes on Escape without leaving the ticket, on a choice, and on an outside click', async () => {
            await viewIssue('issue-1');
            const menu = () => document.querySelector('details.related-add');
            const listener = vi.fn();
            document.addEventListener('keydown', listener);

            menu().open = true;
            document.querySelector('.related-add summary').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            expect(menu().open).toBe(false);
            expect(listener).not.toHaveBeenCalled();
            document.removeEventListener('keydown', listener);

            menu().open = true;
            detailActions['show-add-relation-modal']({}, { issueId: 'issue-1' });
            expect(menu().open).toBe(false);

            menu().open = true;
            document.body.click();
            expect(menu().open).toBe(false);
        });

        it('puts status, assignee and priority under the title, each opening its picker (CHT-2093)', async () => {
            await viewIssue('issue-1');

            const state = document.querySelector('.issue-detail-title + .issue-state');
            expect(state).not.toBeNull();
            expect([...state.querySelectorAll('.property-row')].map(r => r.dataset.field)).toEqual(['status', 'assignee', 'priority']);
            state.querySelectorAll('.property-row').forEach(r => expect(r.dataset.action).toBe('show-detail-dropdown'));
            expect(state.textContent).toContain('Unassigned');
            // Not repeated in the sidebar.
            expect(document.querySelector('.detail-sidebar [data-field="status"]')).toBeNull();
        });

        it('offers attach, edit, history and delete as labelled icons (CHT-2093)', async () => {
            await viewIssue('issue-1');

            const labels = [...document.querySelectorAll('.sidebar-actions button.icon-btn')].map(b => b.getAttribute('aria-label'));
            expect(labels).toEqual(['Edit all fields', 'Description history', 'Delete issue']);
            expect(document.querySelector('.sidebar-actions label.icon-btn input[type=file][data-action="pick-attachments"]')).not.toBeNull();
            expect(document.querySelector('.overflow-menu-dropdown')).toBeNull();
        });

        it('shows error toast on API failure', async () => {
            api.getIssue.mockRejectedValue(new Error('API Error'));

            await viewIssue('issue-1');

            expect(showApiError).toHaveBeenCalledWith('load issue', expect.objectContaining({ message: 'API Error' }));
        });

        it('renders attestation info for pending rituals (CHT-901)', async () => {
            api.getTicketRitualsStatus.mockResolvedValue({
                pending_rituals: [{
                    id: 'r1',
                    name: 'Code Review',
                    prompt: 'Review the code',
                    trigger: 'ticket_close',
                    approval_mode: 'review',
                    attestation: {
                        id: 'att-1',
                        attested_by_name: 'Alice',
                        attested_at: '2026-02-15T10:00:00Z',
                        note: 'All files reviewed',
                    },
                }],
                completed_rituals: [],
            });

            await viewIssue('issue-1');
            // loadTicketRituals is fire-and-forget in viewIssue, call directly
            await loadTicketRituals('issue-1');

            // CHT-2020: rituals render into the gate panel under the title.
            const ritualsHtml = document.getElementById('ticket-gate').innerHTML;
            expect(document.getElementById('ticket-gate').textContent).toContain('Alice attested');
            expect(ritualsHtml).toContain('All files reviewed');
            // No signed-in admin here, so it waits on one.
            expect(ritualsHtml).toContain('Waiting on an admin');
        });

        it('renders pending rituals without attestation (CHT-901)', async () => {
            api.getTicketRitualsStatus.mockResolvedValue({
                pending_rituals: [{
                    id: 'r1',
                    name: 'Run Tests',
                    prompt: 'Run the test suite',
                    trigger: 'ticket_close',
                    approval_mode: 'gate',
                }],
                completed_rituals: [],
            });

            await viewIssue('issue-1');
            await loadTicketRituals('issue-1');

            const ritualsHtml = document.getElementById('ticket-gate').innerHTML;
            expect(ritualsHtml).toContain('Run Tests');
            expect(ritualsHtml).not.toContain('attested');
            // An open gate waits on a person.
            expect(ritualsHtml).toContain('Waiting on a person');
        });

        describe('prev/next navigation (CHT-553)', () => {
            const issueList = [
                { id: 'issue-a', identifier: 'TEST-1', title: 'First' },
                { id: 'issue-1', identifier: 'TEST-2', title: 'Middle' },
                { id: 'issue-c', identifier: 'TEST-3', title: 'Last' },
            ];

            it('renders prev/next buttons when issue is in list', async () => {
                getDetailNavContext.mockReturnValue(issueList);

                await viewIssue('issue-1');

                const html = document.getElementById('issue-detail-content').innerHTML;
                expect(html).toContain('issue-nav-arrows');
                expect(html).toContain('2 / 3');
            });

            it('prev button links to previous issue', async () => {
                getDetailNavContext.mockReturnValue(issueList);

                await viewIssue('issue-1');

                const html = document.getElementById('issue-detail-content').innerHTML;
                expect(html).toContain('Previous issue');
                expect(html).toContain('issue-a');
            });

            it('next button links to next issue', async () => {
                getDetailNavContext.mockReturnValue(issueList);

                await viewIssue('issue-1');

                const html = document.getElementById('issue-detail-content').innerHTML;
                expect(html).toContain('Next issue');
                expect(html).toContain('issue-c');
            });

            it('disables prev button on first issue', async () => {
                getDetailNavContext.mockReturnValue(issueList);
                api.getIssue.mockResolvedValue({
                    ...mockIssue,
                    id: 'issue-a',
                });

                await viewIssue('issue-a');

                const html = document.getElementById('issue-detail-content').innerHTML;
                const prevMatch = html.match(/<button[^>]*title="Previous issue"[^>]*>/);
                expect(prevMatch[0]).toContain('disabled');
            });

            it('disables next button on last issue', async () => {
                getDetailNavContext.mockReturnValue(issueList);
                api.getIssue.mockResolvedValue({
                    ...mockIssue,
                    id: 'issue-c',
                });

                await viewIssue('issue-c');

                const html = document.getElementById('issue-detail-content').innerHTML;
                const nextMatch = html.match(/<button[^>]*title="Next issue"[^>]*>/);
                expect(nextMatch[0]).toContain('disabled');
            });

            // CHT-2206: an issue in no list gets a by-number strip, shown
            // at once with both arrows disabled so nothing moves when its
            // neighbours arrive.
            it('shows a disabled by-number strip when issue not in list', async () => {
                getDetailNavContext.mockReturnValue([]);

                await viewIssue('issue-1');

                const buttons = document.querySelectorAll('.issue-nav-arrows .issue-nav-btn');
                expect(buttons.length).toBe(2);
                buttons.forEach(b => expect(b.hasAttribute('disabled')).toBe(true));
                expect(document.querySelector('.issue-nav-counter').textContent).toBe('by number');
            });

            // CHT-2206: opened from a link, so in no list: the arrows and
            // the keys step through the project by issue number.
            describe('neighbours by number when opened from a link', () => {
                const flush = () => new Promise(r => setTimeout(r, 0));
                const numbered = (id, n) => ({ ...mockIssue, id, identifier: `TEST-${n}`, number: n });

                beforeEach(() => {
                    getDetailNavContext.mockReturnValue([]);
                    api.queryIssues.mockClear();
                    api.queryIssues.mockImplementation(({ order }) => Promise.resolve({
                        issues: order === '-identifier'
                            ? [{ id: 'issue-3', identifier: 'TEST-3', title: 'Three' }]
                            : [{ id: 'issue-7', identifier: 'TEST-7', title: 'Seven' }],
                    }));
                });

                afterEach(() => {
                    api.queryIssues.mockReset();
                    api.queryIssues.mockResolvedValue({ issues: [] });
                });

                it('asks for the nearest lower and higher number in the project', async () => {
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    await flush();
                    expect(api.queryIssues).toHaveBeenCalledWith({ projectId: 'project-1', where: 'identifier=TEST-4,TEST-3,TEST-2,TEST-1', order: '-identifier', limit: 1 });
                    const up = api.queryIssues.mock.calls.find(([q]) => q.order === 'identifier')[0];
                    const ids = up.where.slice('identifier='.length).split(',');
                    expect(ids.length).toBe(50);
                    expect(ids[0]).toBe('TEST-6');
                    expect(ids[49]).toBe('TEST-55');
                });

                it('shows arrows to them, skipping gaps, labelled with their identifiers', async () => {
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    await flush();
                    const prev = document.querySelector('[title="Previous issue (TEST-3)"]');
                    const next = document.querySelector('[title="Next issue (TEST-7)"]');
                    expect(prev.dataset.issueId).toBe('issue-3');
                    expect(next.dataset.issueId).toBe('issue-7');
                    expect(document.querySelector('.issue-nav-counter').textContent).toBe('by number');
                });

                it('ArrowRight and k step by number', async () => {
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    await flush();
                    api.getIssue.mockClear();
                    api.getIssue.mockResolvedValue(numbered('issue-7', 7));
                    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
                    await flush();
                    expect(api.getIssue).toHaveBeenCalledWith('issue-7');

                    api.getIssue.mockClear();
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    await flush();
                    api.getIssue.mockClear();
                    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k' }));
                    await flush();
                    expect(api.getIssue).toHaveBeenCalledWith('issue-3');
                });

                it('issue 1 does not ask for a lower one, and shows no prev arrow target', async () => {
                    api.queryIssues.mockResolvedValue({ issues: [{ id: 'issue-2', identifier: 'TEST-2', title: 'Two' }] });
                    api.getIssue.mockResolvedValue(numbered('issue-1', 1));
                    await viewIssue('issue-1');
                    await flush();
                    expect(api.queryIssues).toHaveBeenCalledTimes(1);
                    const prev = document.querySelector('.issue-nav-btn');
                    expect(prev.hasAttribute('disabled')).toBe(true);
                    expect(document.querySelector('[title="Next issue (TEST-2)"]')).not.toBeNull();
                });

                it('keeps both arrows disabled when the project has no other issue', async () => {
                    api.queryIssues.mockResolvedValue({ issues: [] });
                    api.getIssue.mockResolvedValue(numbered('issue-9', 9));
                    await viewIssue('issue-9');
                    await flush();
                    document.querySelectorAll('.issue-nav-arrows .issue-nav-btn')
                        .forEach(b => expect(b.hasAttribute('disabled')).toBe(true));
                });

                it('the strip is on screen before the neighbours arrive, so nothing jumps', async () => {
                    const answers = [];
                    api.queryIssues.mockImplementation(() => new Promise(r => { answers.push(r); }));
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    const strip = document.querySelector('.issue-nav-arrows');
                    expect(strip).not.toBeNull();
                    answers.forEach(r => r({ issues: [{ id: 'issue-7', identifier: 'TEST-7', title: 'Seven' }] }));
                    await flush();
                    expect(document.querySelector('[title="Next issue (TEST-7)"]')).not.toBeNull();
                });

                it('stepping by number stays by number even onto an issue in the list', async () => {
                    // The list holds issue-7 (first) and issue-2; issue-5 is not in it.
                    getDetailNavContext.mockReturnValue([numbered('issue-7', 7), numbered('issue-2', 2)]);
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    await flush();
                    api.getIssue.mockResolvedValue(numbered('issue-7', 7));
                    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
                    await flush();
                    await flush();
                    expect(document.querySelector('.issue-nav-counter').textContent).toBe('by number');
                    expect(document.querySelector('[data-action="navigate-issue-by-number"]')).not.toBeNull();
                });

                it('Back to an issue stepped to by number keeps by-number mode', async () => {
                    const row = numbered('issue-7', 7);
                    getDetailNavContext.mockReturnValue([row, numbered('issue-2', 2)]);
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    await flush();
                    api.getIssue.mockResolvedValue(row);
                    const push = vi.spyOn(history, 'pushState');
                    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
                    await flush();
                    await flush();
                    const state = push.mock.calls.at(-1)[0];
                    expect(state).toMatchObject({ issueId: 'issue-7', byNumber: true });
                    push.mockRestore();

                    // Popstate re-opens it with pushHistory=false and that state.
                    history.replaceState(state, '', '/issue/TEST-7');
                    await viewIssue('issue-7', false);
                    expect(document.querySelector('.issue-nav-counter').textContent).toBe('by number');
                });

                it('opening an issue from the list leaves by-number mode', async () => {
                    const row = numbered('issue-7', 7);
                    getDetailNavContext.mockReturnValue([row, numbered('issue-2', 2)]);
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    await flush();
                    api.getIssue.mockResolvedValue(row);
                    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
                    await flush();
                    await viewIssue('issue-7');
                    expect(document.querySelector('.issue-nav-counter').textContent.trim()).toBe('1 / 2');
                });

                it('does not query when the issue is in the list the user came from', async () => {
                    const row = numbered('issue-5', 5);
                    getDetailNavContext.mockReturnValue([row, numbered('issue-8', 8)]);
                    api.getIssue.mockResolvedValue(row);
                    await viewIssue('issue-5');
                    await flush();
                    expect(api.queryIssues).not.toHaveBeenCalled();
                    expect(document.querySelector('.issue-nav-counter').textContent.trim()).toBe('1 / 2');
                });

                it('a failed lookup leaves both arrows disabled, saying none were found', async () => {
                    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
                    api.queryIssues.mockRejectedValue(new Error('down'));
                    api.getIssue.mockResolvedValue(numbered('issue-11', 11));
                    await viewIssue('issue-11');
                    await flush();
                    document.querySelectorAll('.issue-nav-arrows .issue-nav-btn')
                        .forEach(b => expect(b.hasAttribute('disabled')).toBe(true));
                    expect(document.querySelector('.issue-nav-arrows').hasAttribute('aria-busy')).toBe(false);
                    expect(document.querySelector('.issue-nav-btn').getAttribute('aria-label')).toBe('Previous issue (none within 50 numbers)');
                    err.mockRestore();
                });

                // PR #611 review M2
                it('j steps to the next issue by number', async () => {
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    await flush();
                    api.getIssue.mockClear();
                    api.getIssue.mockResolvedValue(numbered('issue-7', 7));
                    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' }));
                    await flush();
                    expect(api.getIssue).toHaveBeenCalledWith('issue-7');
                });

                it('clicking a by-number arrow opens it; a modified click does nothing', async () => {
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    await flush();
                    const next = document.querySelector('[title="Next issue (TEST-7)"]');
                    expect(next.dataset.action).toBe('navigate-issue-by-number');
                    const act = detailActions['navigate-issue-by-number'];
                    api.getIssue.mockClear();
                    act({ metaKey: true, preventDefault: vi.fn() }, { ...next.dataset });
                    await flush();
                    expect(api.getIssue).not.toHaveBeenCalled();
                    api.getIssue.mockResolvedValue(numbered('issue-7', 7));
                    act({ preventDefault: vi.fn() }, { ...next.dataset });
                    await flush();
                    expect(api.getIssue).toHaveBeenCalledWith('issue-7');
                });

                it('drops an answer for an issue the user already left', async () => {
                    const answers = [];
                    api.queryIssues.mockImplementation(() => new Promise(r => { answers.push(r); }));
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    api.getIssue.mockResolvedValue(numbered('issue-9', 9));
                    await viewIssue('issue-9');
                    answers.slice(0, 2).forEach(r => r({ issues: [{ id: 'issue-3', identifier: 'TEST-3', title: 'Three' }] }));
                    await flush();
                    expect(document.querySelector('[title="Previous issue (TEST-3)"]')).toBeNull();
                });

                // PR #611 review I1
                it('looks the neighbours up again on a later visit, not from the first one', async () => {
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    await flush();
                    api.getIssue.mockResolvedValue(numbered('issue-9', 9));
                    await viewIssue('issue-9');
                    await flush();
                    api.queryIssues.mockClear();
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    await flush();
                    expect(api.queryIssues).toHaveBeenCalledTimes(2);
                });

                it('a create or delete in the project looks them up again; one elsewhere does not', async () => {
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    await flush();
                    api.queryIssues.mockClear();
                    refreshNumberNeighbors({ id: 'x', project_id: 'project-2' });
                    await flush();
                    expect(api.queryIssues).not.toHaveBeenCalled();
                    api.queryIssues.mockResolvedValue({ issues: [{ id: 'issue-6', identifier: 'TEST-6', title: 'Six' }] });
                    refreshNumberNeighbors({ id: 'issue-6', project_id: 'project-1' });
                    await flush();
                    expect(api.queryIssues).toHaveBeenCalledTimes(2);
                    expect(document.querySelector('[title="Next issue (TEST-6)"]')).not.toBeNull();
                });

                it('marks the strip busy while it loads (PR #611 review M3)', async () => {
                    api.queryIssues.mockImplementation(() => new Promise(() => {}));
                    api.getIssue.mockResolvedValue(numbered('issue-5', 5));
                    await viewIssue('issue-5');
                    expect(document.querySelector('.issue-nav-arrows').getAttribute('aria-busy')).toBe('true');
                });
            });

            // CHT-1211 review #1: ws-handlers patches the context on remote
            // issue events; the rendered arrows are a snapshot and must
            // re-sync when that happens while the detail view is open.
            describe('live refresh on remote context changes', () => {
                it('delete-while-detail-open: removes the deleted next sibling from the arrows', async () => {
                    getDetailNavContext.mockReturnValue(issueList);
                    await viewIssue('issue-1');
                    expect(document.querySelector('[title="Next issue"]').dataset.issueId).toBe('issue-c');

                    // Remote issue:deleted for issue-c — ws-handlers filters
                    // it out of the context, firing the state subscription
                    const patched = issueList.filter(i => i.id !== 'issue-c');
                    getDetailNavContext.mockReturnValue(patched);
                    setDetailNavContext(patched);

                    const nextBtn = document.querySelector('[title="Next issue"]');
                    expect(nextBtn.hasAttribute('disabled')).toBe(true);
                    expect(nextBtn.dataset.issueId).toBeUndefined();
                    expect(document.querySelector('.issue-nav-counter').textContent.trim()).toBe('2 / 2');
                });

                it('delete-while-detail-open: keyboard j no longer reaches the deleted sibling', async () => {
                    getDetailNavContext.mockReturnValue(issueList);
                    await viewIssue('issue-1');

                    const patched = issueList.filter(i => i.id !== 'issue-c');
                    getDetailNavContext.mockReturnValue(patched);
                    setDetailNavContext(patched);

                    api.getIssue.mockClear();
                    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' }));
                    await new Promise(r => setTimeout(r, 10));

                    expect(api.getIssue).not.toHaveBeenCalled();
                });

                it('remote update: arrows re-render with the patched sibling data', async () => {
                    getDetailNavContext.mockReturnValue(issueList);
                    await viewIssue('issue-1');
                    expect(document.querySelector('[title="Next issue"]').dataset.identifier).toBe('TEST-3');

                    // Remote issue:updated retitles/re-identifies issue-c —
                    // ws-handlers maps it into the context
                    const patched = issueList.map(i => i.id === 'issue-c'
                        ? { ...i, identifier: 'TEST-99', title: 'Renamed' }
                        : i);
                    getDetailNavContext.mockReturnValue(patched);
                    setDetailNavContext(patched);

                    expect(document.querySelector('[title="Next issue"]').dataset.identifier).toBe('TEST-99');
                });

                it('does nothing when the detail view is hidden', async () => {
                    getDetailNavContext.mockReturnValue(issueList);
                    await viewIssue('issue-1');
                    document.getElementById('issue-detail-view').classList.add('hidden');
                    const before = document.getElementById('issue-detail-content').innerHTML;

                    const patched = issueList.filter(i => i.id !== 'issue-c');
                    getDetailNavContext.mockReturnValue(patched);
                    setDetailNavContext(patched);

                    expect(document.getElementById('issue-detail-content').innerHTML).toBe(before);
                });
            });

            it('handles keyboard ArrowRight to navigate next', async () => {
                getDetailNavContext.mockReturnValue(issueList);

                await viewIssue('issue-1');
                api.getIssue.mockClear();
                api.getIssue.mockResolvedValue({
                    ...mockIssue,
                    id: 'issue-c',
                });

                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
                await new Promise(r => setTimeout(r, 10));

                expect(api.getIssue).toHaveBeenCalledWith('issue-c');
            });

            it('handles keyboard ArrowLeft to navigate prev', async () => {
                getDetailNavContext.mockReturnValue(issueList);

                await viewIssue('issue-1');
                api.getIssue.mockClear();
                api.getIssue.mockResolvedValue({
                    ...mockIssue,
                    id: 'issue-a',
                });

                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
                await new Promise(r => setTimeout(r, 10));

                expect(api.getIssue).toHaveBeenCalledWith('issue-a');
            });

            it('ignores keyboard nav when detail view is hidden', async () => {
                getDetailNavContext.mockReturnValue(issueList);

                await viewIssue('issue-1');
                api.getIssue.mockClear();

                // Simulate navigating away from detail view
                document.getElementById('issue-detail-view').classList.add('hidden');

                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
                await new Promise(r => setTimeout(r, 10));

                expect(api.getIssue).not.toHaveBeenCalled();
            });

            it('ignores keyboard nav while an inline dropdown is open (CHT-1290 review finding 1)', async () => {
                getDetailNavContext.mockReturnValue(issueList);

                await viewIssue('issue-1');
                api.getIssue.mockClear();

                // An open inline field dropdown owns the keyboard; prev/next must
                // not fire underneath it and strand the dropdown over a different
                // issue (whose baked-in id a later Enter would wrongly update).
                isInlineDropdownOpen.mockReturnValue(true);
                try {
                    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
                    await new Promise(r => setTimeout(r, 10));
                    expect(api.getIssue).not.toHaveBeenCalled();
                } finally {
                    isInlineDropdownOpen.mockReturnValue(false);
                }
            });

            it('handles keyboard j to navigate to next issue', async () => {
                getDetailNavContext.mockReturnValue(issueList);

                await viewIssue('issue-1');
                api.getIssue.mockClear();
                api.getIssue.mockResolvedValue({
                    ...mockIssue,
                    id: 'issue-c',
                });

                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' }));
                await new Promise(r => setTimeout(r, 10));

                expect(api.getIssue).toHaveBeenCalledWith('issue-c');
            });

            it('handles keyboard k to navigate to prev issue', async () => {
                getDetailNavContext.mockReturnValue(issueList);

                await viewIssue('issue-1');
                api.getIssue.mockClear();
                api.getIssue.mockResolvedValue({
                    ...mockIssue,
                    id: 'issue-a',
                });

                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k' }));
                await new Promise(r => setTimeout(r, 10));

                expect(api.getIssue).toHaveBeenCalledWith('issue-a');
            });

            it('handles keyboard c to focus comment textarea', async () => {
                getDetailNavContext.mockReturnValue(issueList);

                await viewIssue('issue-1');

                const textarea = document.getElementById('new-comment');
                textarea.scrollIntoView = vi.fn();
                const focusSpy = vi.spyOn(textarea, 'focus');

                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'c' }));
                await new Promise(r => setTimeout(r, 10));

                expect(focusSpy).toHaveBeenCalled();
            });

            // CHT-1214: no keyboard path into description editing existed on
            // the detail view. 'e' is deliberately left as Estimate (parked
            // as a product decision in CHT-1215) — this adds a distinct 'd'
            // key that clicks through the existing edit-description wiring.
            it('handles keyboard d to open the description editor', async () => {
                getDetailNavContext.mockReturnValue(issueList);

                await viewIssue('issue-1');
                // event-delegation.js is mocked in this test file (no real
                // click listener attached), so assert the keyboard handler
                // reaches for the right element rather than the full
                // click-through — the click wiring itself is covered by the
                // 'opens the editor on a plain click' test above.
                const editBtn = document.querySelector('[data-action="edit-description"]');
                const clickSpy = vi.spyOn(editBtn, 'click');

                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }));
                await new Promise(r => setTimeout(r, 10));

                expect(clickSpy).toHaveBeenCalled();
            });

            it('ignores hotkeys when typing in textarea', async () => {
                getDetailNavContext.mockReturnValue(issueList);

                await viewIssue('issue-1');
                api.getIssue.mockClear();

                const textarea = document.getElementById('new-comment');
                textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true }));
                await new Promise(r => setTimeout(r, 10));

                expect(api.getIssue).not.toHaveBeenCalled();
            });

            it('ignores hotkeys when modifier key is pressed', async () => {
                getDetailNavContext.mockReturnValue(issueList);

                await viewIssue('issue-1');
                api.getIssue.mockClear();

                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', metaKey: true }));
                await new Promise(r => setTimeout(r, 10));

                expect(api.getIssue).not.toHaveBeenCalled();
            });

            it('j does nothing on last issue in list', async () => {
                getDetailNavContext.mockReturnValue(issueList);
                api.getIssue.mockResolvedValue({
                    ...mockIssue,
                    id: 'issue-c',
                });

                await viewIssue('issue-c');
                api.getIssue.mockClear();

                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' }));
                await new Promise(r => setTimeout(r, 10));

                expect(api.getIssue).not.toHaveBeenCalled();
            });

            it('k does nothing on first issue in list', async () => {
                getDetailNavContext.mockReturnValue(issueList);
                api.getIssue.mockResolvedValue({
                    ...mockIssue,
                    id: 'issue-a',
                });

                await viewIssue('issue-a');
                api.getIssue.mockClear();

                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k' }));
                await new Promise(r => setTimeout(r, 10));

                expect(api.getIssue).not.toHaveBeenCalled();
            });
        });

        // CHT-1224: api.getComments(issueId) was the one fetch in the
        // Promise.all with no per-call .catch (unlike ritual status/sprints on
        // adjacent lines), so a comments-endpoint failure discarded 4
        // successful fetches and failed the whole detail view.
        describe('comments-fetch failure', () => {
            it('still renders the issue detail view when only comments fail', async () => {
                api.getComments.mockRejectedValue(new Error('comments down'));

                await viewIssue('issue-1');

                const detailView = document.getElementById('issue-detail-view');
                expect(detailView.classList.contains('hidden')).toBe(false);
                expect(detailView.innerHTML).toContain('Test Issue');
            });

            it('logs and shows an inline notice + Retry in the comments section instead of "No comments yet"', async () => {
                const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
                api.getComments.mockRejectedValue(new Error('comments down'));

                await viewIssue('issue-1');

                expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to load comments:', expect.any(Error));
                const detailView = document.getElementById('issue-detail-view');
                expect(detailView.innerHTML).toContain('Comments failed to load');
                expect(detailView.innerHTML).toContain('data-action="retry-issue-comments"');
                expect(detailView.innerHTML).not.toContain('No comments yet');
                consoleErrorSpy.mockRestore();
            });

            it('wires retry-issue-comments to re-run viewIssue for the same issue', async () => {
                api.getComments.mockRejectedValue(new Error('comments down'));
                await viewIssue('issue-1');

                api.getComments.mockResolvedValue([]);
                // The action handler fires viewIssue() without awaiting it
                // (mirrors every other delegated action in this app), so wait
                // for its effect rather than the handler call itself.
                detailActions['retry-issue-comments']({}, { issueId: 'issue-1' });
                await vi.waitFor(() => {
                    expect(api.getIssue).toHaveBeenCalledTimes(2);
                    expect(document.getElementById('issue-detail-view').innerHTML).toContain('No comments yet');
                });
            });

            it('still renders normally when comments succeed', async () => {
                api.getComments.mockResolvedValue([]);

                await viewIssue('issue-1');

                const detailView = document.getElementById('issue-detail-view');
                expect(detailView.innerHTML).not.toContain('Comments failed to load');
            });
        });

        it('shows no agent chip on timeline comments (CHT-2026; replaces the CHT-1304 badge here)', async () => {
            api.getComments.mockResolvedValue([
                {
                    id: 'c3', author_id: 'agent-9', author_name: 'Builder', content: 'hi',
                    created_at: '2024-01-16T10:00:00Z',
                    author: { id: 'agent-9', name: 'Builder', is_agent: true, owner_id: 'u1', owner_name: 'Ada' },
                },
            ]);

            await viewIssue('issue-1');

            const timeline = document.getElementById('comments-section');
            expect(timeline.textContent).toContain('Builder');
            expect(timeline.innerHTML).not.toContain('badge-agent');
        });
    });

    // CHT-2205: a link from one issue to another dims the one on screen
    // and goes to the top before the identifier is even looked up.
    describe('viewIssueByPath from a link (CHT-2205)', () => {
        it('dims and scrolls to the top at once, then undims on render', async () => {
            const issue = { id: 'issue-1', identifier: 'TEST-1', title: 'One', status: 'todo', priority: 'medium', project_id: 'project-1' };
            api.getIssue.mockResolvedValue(issue);
            await viewIssue('issue-1');
            const content = document.getElementById('issue-detail-content');
            let answer;
            api.getIssueByIdentifier.mockReturnValueOnce(new Promise(r => { answer = r; }));
            const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
            const pending = viewIssueByPath('TEST-2', { scrollToTop: true });
            expect(content.classList.contains('detail-loading')).toBe(true);
            expect(scrollSpy).toHaveBeenCalledWith(0, 0);
            api.getIssue.mockResolvedValue({ ...issue, id: 'issue-2', identifier: 'TEST-2' });
            answer({ id: 'issue-2' });
            await pending;
            expect(content.classList.contains('detail-loading')).toBe(false);
            scrollSpy.mockRestore();
        });

        it('undims when the identifier is not found', async () => {
            const issue = { id: 'issue-1', identifier: 'TEST-1', title: 'One', status: 'todo', priority: 'medium', project_id: 'project-1' };
            api.getIssue.mockResolvedValue(issue);
            await viewIssue('issue-1');
            api.getIssueByIdentifier.mockRejectedValueOnce(new Error('404'));
            await viewIssueByPath('TEST-404', { scrollToTop: true });
            expect(document.getElementById('issue-detail-content').classList.contains('detail-loading')).toBe(false);
        });
    });

    describe('viewIssueByPath', () => {
        it('fetches issue by identifier when path contains hyphen', async () => {
            const mockIssue = { id: 'issue-1' };
            api.getIssueByIdentifier.mockResolvedValue(mockIssue);
            api.getIssue.mockResolvedValue(mockIssue);
            api.getComments.mockResolvedValue([]);
            api.getActivities.mockResolvedValue([]);
            api.getSubIssues.mockResolvedValue([]);
            api.getRelations.mockResolvedValue([]);
            getProjects.mockReturnValue([]);

            await viewIssueByPath('TEST-1');

            expect(api.getIssueByIdentifier).toHaveBeenCalledWith('TEST-1');
        });

        // CHT-2210: it used to show the Dashboard and say nothing.
        const shown = () => document.getElementById('issue-detail-content');

        it('says a missing issue was not found, by name', async () => {
            api.getIssueByIdentifier.mockRejectedValueOnce(Object.assign(new Error('Issue not found'), { status: 404 }));
            expect(await viewIssueByPath('TEST-999')).toBe(false);
            expect(shown().querySelector('h3').textContent).toBe('Issue TEST-999 not found');
            expect(document.getElementById('issue-detail-view').classList.contains('hidden')).toBe(false);
            expect(shown().querySelector('[data-action="navigate-to"]').dataset.view).toBe('issues');
            expect(navigateTo).not.toHaveBeenCalled();
        });

        it.each(['found', 'missing'])('a late answer (%s) paints nothing over a page opened since', async (answer) => {
            const before = window.location.pathname;
            let reply;
            api.getIssueByIdentifier.mockReturnValueOnce(new Promise((yes, no) => {
                reply = () => (answer === 'found' ? yes({ id: 'issue-1' }) : no(Object.assign(new Error('no'), { status: 404 })));
            }));
            api.getIssue.mockClear();
            const pending = viewIssueByPath('TEST-1');
            shown().innerHTML = 'the document';
            History.prototype.pushState.call(history, null, '', '/document/d-1');
            reply();
            expect(await pending).toBe(false);
            expect(api.getIssue).not.toHaveBeenCalled();
            expect(shown().textContent).toBe('the document');
            History.prototype.replaceState.call(history, null, '', before);
        });

        it('does not repeat an odd address back as a name', async () => {
            api.getIssueByIdentifier.mockRejectedValueOnce(Object.assign(new Error('no'), { status: 404 }));
            await viewIssueByPath('%3Cb%3E-x');
            expect(shown().querySelector('h3').textContent).toBe('Issue not found');
        });

        it('offers Retry when it could not be loaded', async () => {
            api.getIssueByIdentifier.mockRejectedValueOnce(new Error('offline'));
            expect(await viewIssueByPath('TEST-9')).toBe(false);
            expect(shown().querySelector('h3').textContent).toBe('Failed to load TEST-9');
            expect(shown().querySelector('[data-action="retry-issue-path"]').dataset.ref).toBe('TEST-9');
        });

        it('offers Retry when the issue is found but its page then fails to load', async () => {
            api.getIssueByIdentifier.mockResolvedValueOnce({ id: 'issue-9' });
            api.getIssue.mockRejectedValueOnce(new Error('offline'));
            expect(await viewIssueByPath('TEST-9')).toBe(false);
            expect(shown().querySelector('[data-action="retry-issue-path"]')).not.toBeNull();
        });

        it('says not found when the issue went between the two requests', async () => {
            api.getIssueByIdentifier.mockResolvedValueOnce({ id: 'issue-9' });
            api.getIssue.mockRejectedValueOnce(Object.assign(new Error('gone'), { status: 404 }));
            expect(await viewIssueByPath('TEST-9')).toBe(false);
            expect(shown().querySelector('h3').textContent).toBe('Issue TEST-9 not found');
        });

        it('says so on Back to an issue deleted since, which the history names by id', async () => {
            const { pathname } = window.location;
            history.replaceState({}, '', '/issue/TEST-9');
            api.getIssue.mockRejectedValueOnce(Object.assign(new Error('gone'), { status: 404 }));
            await viewIssue('issue-9', false);
            expect(shown().querySelector('h3').textContent).toBe('Issue TEST-9 not found');
            expect(document.activeElement).toBe(shown().querySelector('.empty-state-cta'));
            history.replaceState({}, '', pathname);
        });

        it.each([['fails', false], ['answers', true]])('a lookup the reader has left paints nothing when it %s late', async (_how, ok) => {
            let settle;
            api.getIssueByIdentifier.mockReturnValueOnce(new Promise((resolve, reject) => {
                settle = () => (ok ? resolve({ id: 'issue-9' }) : reject(new Error('offline')));
            }));
            const loading = viewIssueByPath('TEST-9');
            abandonIssueLoad();
            shown().innerHTML = 'another page';
            api.getIssue.mockClear();
            settle();
            expect(await loading).toBe(false);
            expect(shown().innerHTML).toBe('another page');
            expect(api.getIssue).not.toHaveBeenCalled();
        });
    });

    // CHT-2018/CHT-2020: an attestation awaiting a human's approval was
    // buried in a collapsed section below the fold. The gate panel under the
    // title is always open and puts what needs the viewer first, with its
    // Approve button; a sticky bar keeps it in reach once scrolled away.
    describe('ticket gate: rituals awaiting a human (CHT-2018, CHT-2020)', () => {
        const issue = {
            id: 'issue-1', identifier: 'TEST-1', title: 'Blocked ticket',
            description: 'desc', status: 'in_progress', priority: 'medium',
            issue_type: 'task', project_id: 'project-1', created_at: '2024-01-15T10:00:00Z',
        };
        const awaiting = {
            id: 'rit-review', name: 'code-review', prompt: 'Was it reviewed?',
            trigger: 'ticket_close', approval_mode: 'review', note_required: true,
            attestation: {
                id: 'att-1', attested_by_name: 'Agent Smith',
                attested_at: '2024-01-15T10:00:00Z', note: 'Reviewed in PR 12', approved_at: null,
            },
        };
        const unattested = {
            id: 'rit-auto', name: 'tests-pass', prompt: 'Tests pass?',
            trigger: 'ticket_close', approval_mode: 'review', note_required: false, attestation: null,
        };

        const gate = () => document.getElementById('ticket-gate');
        // The step waiting on the viewer, if any (one at a time).
        const needsYou = () => gate().querySelectorAll('.ticket-gate.you');
        const bar = () => document.getElementById('ticket-gate-sticky');

        beforeEach(() => {
            api.getIssue.mockResolvedValue(issue);
            getProjects.mockReturnValue([{ id: 'project-1', name: 'Test Project' }]);
            setCurrentUser({ id: 'human-1', name: 'Third', is_agent: false });
        });

        afterEach(() => {
            setCurrentUser(null);
            delete global.IntersectionObserver;
        });

        it('selects only attested, unapproved rituals', () => {
            const approved = { ...awaiting, id: 'rit-done', attestation: { ...awaiting.attestation, approved_at: '2024-01-16T00:00:00Z' } };
            expect(ritualsAwaitingApproval([awaiting, unattested, approved]).map(r => r.id)).toEqual(['rit-review']);
            expect(ritualsAwaitingApproval(undefined)).toEqual([]);
        });

        it('puts the attestation and its Approve button first, above the description', async () => {
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting, unattested], completed_rituals: [] });

            await viewIssue('issue-1');

            expect(gate().classList.contains('hidden')).toBe(false);
            expect(needsYou().length).toBe(1);
            const card = needsYou()[0];
            expect(card.textContent).toContain('code-review');
            expect(card.textContent).toContain('Agent Smith');
            expect(card.textContent).toContain('Reviewed in PR 12');
            expect(card.querySelector('.ticket-gate-step').textContent).toBe('Review code-review');
            const approve = card.querySelector('[data-action="approve-ticket-ritual"]');
            expect(approve).not.toBeNull();
            expect(approve.dataset.ritualId).toBe('rit-review');
            // The unattested ritual comes after it, as one line, and in the list.
            expect(card.querySelector('.ticket-gate-then').textContent).toContain('attest tests-pass');
            expect(card.querySelector('.ticket-gate-list').textContent).toContain('0 of 2 rituals done');

            const description = document.querySelector('#issue-detail-content .issue-detail-description');
            expect(gate().compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        });

        it('is always open: there is no collapsed rituals section any more', async () => {
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [unattested], completed_rituals: [] });

            await viewIssue('issue-1');

            expect(document.getElementById('ticket-rituals-section')).toBeNull();
            expect(gate().classList.contains('hidden')).toBe(false);
            expect(gate().querySelector('.collapsed')).toBeNull();
            expect(gate().textContent).toContain('tests-pass');
        });

        it('is hidden on a ticket with no ticket rituals', async () => {
            await viewIssue('issue-1');

            expect(gate().classList.contains('hidden')).toBe(true);
        });

        it('asks nothing of you when nothing awaits approval', async () => {
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [unattested], completed_rituals: [] });

            await viewIssue('issue-1');

            expect(needsYou().length).toBe(0);
            expect(bar().innerHTML.trim()).toBe('');
            expect(bar().classList.contains('hidden')).toBe(true);
        });

        it('does not ask an agent, who cannot approve', async () => {
            setCurrentUser({ id: 'agent-1', name: 'Bot', is_agent: true });
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting], completed_rituals: [] });

            await viewIssue('issue-1');

            expect(needsYou().length).toBe(0);
            expect(gate().querySelector('.ticket-gate-kicker').textContent).toBe('Waiting on an admin · needed to close');
            expect(gate().querySelector('[data-action="approve-ticket-ritual"]')).toBeNull();
            expect(bar().innerHTML.trim()).toBe('');
        });

        it('does not ask a human who is not a team admin, once members are known', async () => {
            getMembers.mockReturnValue([{ user_id: 'human-1', role: 'member' }]);
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting], completed_rituals: [] });

            await viewIssue('issue-1');

            expect(needsYou().length).toBe(0);
            getMembers.mockReturnValue([]);
        });

        it('asks an admin, and asks while members are not loaded yet', async () => {
            getMembers.mockReturnValue([{ user_id: 'human-1', role: 'admin' }]);
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting], completed_rituals: [] });
            await viewIssue('issue-1');
            expect(needsYou().length).toBe(1);

            getMembers.mockReturnValue([]);
            await viewIssue('issue-1');
            expect(needsYou().length).toBe(1);

            // Members loaded, and the viewer is not among them: not an admin here.
            getMembers.mockReturnValue([{ user_id: 'someone-else', role: 'admin' }]);
            await viewIssue('issue-1');
            expect(needsYou().length).toBe(0);
            getMembers.mockReturnValue([]);
        });

        it('repaints when members load and the viewer is not an admin (CHT-2024)', async () => {
            getMembers.mockReturnValue([]);
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting], completed_rituals: [] });
            await viewIssue('issue-1');
            expect(needsYou().length).toBe(1);
            expect(gate().querySelector('[data-action="approve-ticket-ritual"]')).not.toBeNull();

            getMembers.mockReturnValue([{ user_id: 'human-1', role: 'member' }]);
            window.dispatchEvent(new CustomEvent('chaotic:members-loaded'));

            expect(needsYou().length).toBe(0);
            expect(gate().querySelector('[data-action="approve-ticket-ritual"]')).toBeNull();
            // Quiet: the viewer did nothing, so focus and the live region stay put.
            expect(gate().contains(document.activeElement)).toBe(false);
            expect(document.getElementById('ticket-gate-live')?.textContent || '').toBe('');
            getMembers.mockReturnValue([]);
        });

        it('keeps focus on the gate and announces when the button focused is removed (PR #686 review)', async () => {
            getMembers.mockReturnValue([]);
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting], completed_rituals: [] });
            await viewIssue('issue-1');
            gate().querySelector('[data-action="approve-ticket-ritual"]').focus();

            getMembers.mockReturnValue([{ user_id: 'human-1', role: 'member' }]);
            window.dispatchEvent(new CustomEvent('chaotic:members-loaded'));

            expect(gate().querySelector('[data-action="approve-ticket-ritual"]')).toBeNull();
            expect(document.activeElement).not.toBe(document.body);
            expect(gate().contains(document.activeElement)).toBe(true);
            expect(document.getElementById('ticket-gate-live')?.textContent || '').not.toBe('');
            getMembers.mockReturnValue([]);
        });

        it('leaves the gate alone when members load and the answer is the same (CHT-2024)', async () => {
            getMembers.mockReturnValue([]);
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting], completed_rituals: [] });
            await viewIssue('issue-1');
            const approve = gate().querySelector('[data-action="approve-ticket-ritual"]');

            getMembers.mockReturnValue([{ user_id: 'human-1', role: 'admin' }]);
            window.dispatchEvent(new CustomEvent('chaotic:members-loaded'));

            expect(gate().querySelector('[data-action="approve-ticket-ritual"]')).toBe(approve);
            expect(document.activeElement).not.toBe(approve);
            getMembers.mockReturnValue([]);
        });

        it('offers one step at a time, with the next one named after it', async () => {
            const second = { ...awaiting, id: 'rit-2', name: 'docs-review' };
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting, second], completed_rituals: [] });

            await viewIssue('issue-1');

            expect(gate().querySelectorAll('[data-action="approve-ticket-ritual"]').length).toBe(1);
            expect(gate().querySelector('.ticket-gate-then').textContent).toContain('review docs-review');
            expect(bar().textContent).toContain('and 1 more');
        });

        it('shows the sticky bar only once the panel has scrolled away', async () => {
            let callback;
            global.IntersectionObserver = class {
                constructor(cb) { callback = cb; }
                observe() {}
                disconnect() {}
            };
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting], completed_rituals: [] });

            await viewIssue('issue-1');
            expect(bar().classList.contains('hidden')).toBe(true);
            // It links back up; approving happens with the attestation in view.
            expect(bar().querySelector('[data-action="approve-ticket-ritual"]')).toBeNull();
            expect(bar().querySelector('[data-action="scroll-to-ticket-gate"]')).not.toBeNull();

            callback([{ isIntersecting: false }]);
            expect(bar().classList.contains('hidden')).toBe(false);
            expect(bar().textContent).toContain('Waiting on you: review code-review');

            callback([{ isIntersecting: true }]);
            expect(bar().classList.contains('hidden')).toBe(true);
        });

        it('a newly opened ticket does not inherit the last one\'s scrolled-away bar', async () => {
            const observers = [];
            global.IntersectionObserver = class {
                constructor(cb) { this.cb = cb; this.disconnect = vi.fn(); observers.push(this); }
                observe() {}
            };
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting], completed_rituals: [] });
            await viewIssue('issue-1');
            observers[0].cb([{ isIntersecting: false }]);
            expect(bar().classList.contains('hidden')).toBe(false);
            expect(document.getElementById('issue-detail-view').style.getPropertyValue('--gate-bar-h')).toMatch(/px$/);

            api.getIssue.mockResolvedValue({ ...issue, id: 'issue-2', identifier: 'TEST-2' });
            await viewIssue('issue-2');

            expect(observers[0].disconnect).toHaveBeenCalled();
            expect(observers.length).toBe(2);
            // Its own panel has not reported yet: assume it is in view.
            expect(bar().classList.contains('hidden')).toBe(true);
            expect(document.getElementById('issue-detail-view').style.getPropertyValue('--gate-bar-h')).toBe('0px');
        });

        it('after the viewer acts, says what is next and keeps focus on the block', async () => {
            const second = { ...awaiting, id: 'rit-2', name: 'docs-review' };
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting, second], completed_rituals: [] });
            await viewIssue('issue-1');
            gate().querySelector('[data-action="approve-ticket-ritual"]').focus();

            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [second], completed_rituals: [] });
            await loadTicketRituals('issue-1');

            expect(document.getElementById('ticket-gate-live').textContent).toBe('Waiting on you: review docs-review.');
            const approve = gate().querySelector('[data-action="approve-ticket-ritual"]');
            expect(approve.dataset.ritualId).toBe('rit-2');
            expect(document.activeElement).toBe(approve);
        });

        it('a first paint announces nothing', async () => {
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting], completed_rituals: [] });
            await viewIssue('issue-1');
            expect(document.getElementById('ticket-gate-live').textContent).toBe('');
        });

        it('opens a linked document in the app, or in a new tab on a modified click', () => {
            const plain = { preventDefault: vi.fn(), metaKey: false, ctrlKey: false, shiftKey: false, button: 0 };
            detailActions['open-gate-document'](plain, { documentId: 'doc-1' });
            expect(plain.preventDefault).toHaveBeenCalled();
            expect(viewDocument).toHaveBeenCalledWith('doc-1');

            viewDocument.mockReset();
            const modified = { ...plain, preventDefault: vi.fn(), metaKey: true };
            detailActions['open-gate-document'](modified, { documentId: 'doc-1' });
            expect(modified.preventDefault).not.toHaveBeenCalled();
            expect(viewDocument).not.toHaveBeenCalled();
        });

        it('opens a document from Related work the same way (CHT-2121)', () => {
            const plain = { preventDefault: vi.fn(), metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, button: 0 };
            detailActions['open-linked-document'](plain, { documentId: 'doc-2' });
            expect(plain.preventDefault).toHaveBeenCalled();
            expect(viewDocument).toHaveBeenCalledWith('doc-2');

            viewDocument.mockReset();
            const modified = { ...plain, preventDefault: vi.fn(), ctrlKey: true };
            detailActions['open-linked-document'](modified, { documentId: 'doc-2' });
            expect(modified.preventDefault).not.toHaveBeenCalled();
            expect(viewDocument).not.toHaveBeenCalled();
        });

        it('opens a linked document on Enter, which carries no mouse button (CHT-2121)', () => {
            const enter = { type: 'keydown', key: 'Enter', preventDefault: vi.fn() };
            detailActions['open-linked-document'](enter, { documentId: 'doc-3' });
            expect(enter.preventDefault).toHaveBeenCalled();
            expect(viewDocument).toHaveBeenCalledWith('doc-3');
        });

        it('a reload that lands after another ticket opened does not repaint it', async () => {
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [], completed_rituals: [] });
            await viewIssue('issue-1');
            setCurrentDetailIssue({ ...issue, id: 'issue-2' });

            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting], completed_rituals: [] });
            await loadTicketRituals('issue-1');

            expect(gate().classList.contains('hidden')).toBe(true);
            expect(needsYou().length).toBe(0);
        });

        it('clears the panel when a reload fails', async () => {
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting], completed_rituals: [] });
            await viewIssue('issue-1');
            expect(needsYou().length).toBe(1);

            const err = vi.spyOn(console, 'error').mockImplementation(() => {});
            api.getTicketRitualsStatus.mockRejectedValue(new Error('offline'));
            await loadTicketRituals('issue-1');
            err.mockRestore();

            expect(gate().classList.contains('hidden')).toBe(true);
            expect(bar().innerHTML.trim()).toBe('');
        });

        it('moves it to done once approved and rituals reload', async () => {
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting], completed_rituals: [] });
            await viewIssue('issue-1');
            expect(needsYou().length).toBe(1);

            api.getTicketRitualsStatus.mockResolvedValue({
                pending_rituals: [],
                completed_rituals: [{ ...awaiting, attestation: { ...awaiting.attestation, approved_at: '2024-01-16T00:00:00Z', approved_by_name: 'Third' } }],
            });
            await loadTicketRituals('issue-1');

            expect(needsYou().length).toBe(0);
            expect(gate().querySelector('.ticket-gate.clear').textContent).toContain('All 1 ritual done');
            expect(gate().querySelector('.ticket-gate-list').textContent).toContain('code-review');
            expect(bar().innerHTML.trim()).toBe('');
        });

        it('scroll-to-ticket-gate brings the panel into view', async () => {
            api.getTicketRitualsStatus.mockResolvedValue({ pending_rituals: [awaiting], completed_rituals: [] });
            await viewIssue('issue-1');
            gate().scrollIntoView = vi.fn();

            detailActions['scroll-to-ticket-gate']();

            expect(gate().scrollIntoView).toHaveBeenCalled();
            expect(document.activeElement).toBe(gate().querySelector('[data-action="approve-ticket-ritual"]'));
        });
    });

    // ========================================================================
    // Extracted functions (CHT-666)
    // ========================================================================

    describe('handleAddComment', () => {
        it('creates comment and refreshes issue', async () => {
            const mockIssue = { id: 'i1', title: 'Test', project_id: 'p1', status: 'todo', priority: 'medium' };
            api.getIssue.mockResolvedValue(mockIssue);
            api.createComment.mockResolvedValue({});
            document.getElementById('new-comment').value = 'Hello world';

            await handleAddComment({ preventDefault: vi.fn() }, 'i1');

            expect(api.createComment).toHaveBeenCalledWith('i1', 'Hello world');
            expect(showToast).toHaveBeenCalledWith('Comment added!', 'success');
        });

        it('passes the create response to showMentionWarnings (CHT-1743)', async () => {
            api.getIssue.mockResolvedValue({ id: 'i1', title: 'Test', project_id: 'p1', status: 'todo', priority: 'medium' });
            const created = { id: 'c1', content: 'cc @nobody', warnings: ['@nobody matches nobody who can be mentioned here; nobody was notified.'] };
            api.createComment.mockResolvedValue(created);
            document.getElementById('new-comment').value = 'cc @nobody';

            await handleAddComment({ preventDefault: vi.fn() }, 'i1');

            expect(showMentionWarnings).toHaveBeenCalledWith(created);
        });

        it('does not show mention warnings when the submit fails (CHT-1743)', async () => {
            showMentionWarnings.mockClear();
            api.createComment.mockRejectedValue(new Error('forbidden'));

            await handleAddComment({ preventDefault: vi.fn() }, 'i1');

            expect(showMentionWarnings).not.toHaveBeenCalled();
        });

        it('shows error toast on failure', async () => {
            api.createComment.mockRejectedValue(new Error('forbidden'));

            await handleAddComment({ preventDefault: vi.fn() }, 'i1');

            expect(showApiError).toHaveBeenCalledWith('add comment', expect.objectContaining({ message: 'forbidden' }));
        });

        it('clears comment draft on successful submit (CHT-1041)', async () => {
            api.createComment.mockResolvedValue({});
            api.getIssue.mockResolvedValue({ id: 'i1', title: 'Test', project_id: 'p1', status: 'todo', priority: 'medium' });
            localStorage.setItem('chaotic_comment_draft_i1', 'draft text');
            document.getElementById('new-comment').value = 'Hello';

            await handleAddComment({ preventDefault: vi.fn() }, 'i1');

            expect(localStorage.getItem('chaotic_comment_draft_i1')).toBeNull();
        });

        it('restores comment draft on failure (CHT-1041)', async () => {
            api.createComment.mockRejectedValue(new Error('fail'));
            document.getElementById('new-comment').value = 'My comment';

            await handleAddComment({ preventDefault: vi.fn() }, 'i1');

            expect(localStorage.getItem('chaotic_comment_draft_i1')).toBe('My comment');
            localStorage.removeItem('chaotic_comment_draft_i1');
        });
    });

    describe('editDescription', () => {
        beforeEach(() => {
            // Matches production markup closely enough to be focusable
            // (real <button data-action="edit-description">), unlike a bare
            // div — needed for the focus-restoration assertions (CHT-1214).
            document.getElementById('issue-detail-view').innerHTML += `
                <div class="issue-detail-description">
                    <div class="section-header">
                        <h3>Description</h3>
                        <button class="btn btn-secondary btn-sm" data-action="edit-description" data-issue-id="i1">Edit</button>
                    </div>
                    <div class="description-content markdown-body">Current desc</div>
                </div>
            `;
            // The issue detail is the view on screen, as when its Edit is
            // clicked (Save re-renders only then, PR #710 review I3).
            document.getElementById('issue-detail-view')?.classList.remove('hidden');
        });

        it('opens inline description editor', async () => {
            setCurrentDetailIssue({ id: 'i1', description: 'Current desc' });

            await editDescription('i1');

            const textarea = document.getElementById('edit-description');
            expect(textarea).toBeTruthy();
            expect(textarea.value).toBe('Current desc');
        });

        it('falls back to API when no cached issue', async () => {
            setCurrentDetailIssue(null);
            api.getIssue.mockResolvedValue({ id: 'i1', description: 'API desc' });

            await editDescription('i1');

            expect(api.getIssue).toHaveBeenCalledWith('i1');
            expect(document.getElementById('edit-description').value).toBe('API desc');
        });

        it('restores description draft from localStorage (CHT-1041)', async () => {
            setCurrentDetailIssue({ id: 'i1', description: 'Original' });
            localStorage.setItem('chaotic_description_draft_i1', 'Draft content');

            await editDescription('i1');

            expect(document.getElementById('edit-description').value).toBe('Draft content');
            localStorage.removeItem('chaotic_description_draft_i1');
        });

        it('cancel turns a "Draft" button back into "Edit" (CHT-1235)', async () => {
            setCurrentDetailIssue({ id: 'i1', description: 'Original' });
            localStorage.setItem('chaotic_description_draft_i1', 'Draft');
            document.querySelector('.section-header')?.insertAdjacentHTML('beforeend',
                '<button class="description-edit-btn has-draft" data-issue-id="i1"><span class="draft-indicator">Draft</span></button>');

            await editDescription('i1');
            document.getElementById('cancel-description-edit').click();

            const btn = document.querySelector('.description-edit-btn[data-issue-id="i1"]');
            expect(btn.classList.contains('has-draft')).toBe(false);
            expect(btn.textContent).toContain('Edit');
        });

        it('clears description draft on cancel (CHT-1041)', async () => {
            setCurrentDetailIssue({ id: 'i1', description: 'Original' });
            localStorage.setItem('chaotic_description_draft_i1', 'Draft');

            await editDescription('i1');
            document.getElementById('cancel-description-edit').click();

            expect(global.confirm).toHaveBeenCalled();
            expect(localStorage.getItem('chaotic_description_draft_i1')).toBeNull();
        });

        // CHT-1214: Escape/Cancel used to wipe both the edit and its recovery
        // draft with zero confirmation. Only auto-discard-without-asking when
        // there's nothing to lose; otherwise confirm() first (mirroring
        // deleteIssue's existing destructive-action pattern).
        describe('confirm-before-discard (CHT-1214)', () => {
            it('does not prompt when the textarea is unchanged from the saved description', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'Current desc' });

                await editDescription('i1');
                document.getElementById('cancel-description-edit').click();

                expect(global.confirm).not.toHaveBeenCalled();
                expect(document.getElementById('edit-description')).toBeFalsy();
            });

            it('prompts before discarding when the textarea has unsaved changes', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'Current desc' });

                await editDescription('i1');
                document.getElementById('edit-description').value = 'edited text';
                document.getElementById('cancel-description-edit').click();

                expect(global.confirm).toHaveBeenCalledWith('Discard your unsaved description changes?');
                expect(document.getElementById('edit-description')).toBeFalsy();
            });

            it('keeps the editor and draft intact when the user declines the confirm', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'Current desc' });
                global.confirm = vi.fn(() => false);

                await editDescription('i1');
                document.getElementById('edit-description').value = 'edited text';
                document.getElementById('edit-description').dispatchEvent(new Event('input'));
                document.getElementById('cancel-description-edit').click();

                expect(document.getElementById('edit-description')).toBeTruthy();
                expect(document.getElementById('edit-description').value).toBe('edited text');
                expect(localStorage.getItem('chaotic_description_draft_i1')).not.toBeNull();
                localStorage.removeItem('chaotic_description_draft_i1');
            });
        });

        // CHT-1214: no equivalent of the comment form's commentSubmitting guard
        // existed for description Save — a fast double-click fired two
        // api.updateIssue() calls.
        it('says which @handles reached nobody (CHT-2270)', async () => {
            setCurrentDetailIssue({ id: 'i1', description: 'Current desc' });
            const saved = { id: 'i1', description: '@nobody', warnings: ['@nobody matches nobody'] };
            api.updateIssue.mockResolvedValue(saved);
            await editDescription('i1');
            document.getElementById('edit-description').value = '@nobody';
            document.getElementById('save-description-edit').click();
            await vi.waitFor(() => expect(showMentionWarnings).toHaveBeenCalledWith(saved));
        });

        describe('double-submit guard on Save (CHT-1214)', () => {
            it('ignores a second click while the first save is in flight', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'Current desc' });
                let resolveUpdate;
                api.updateIssue.mockReturnValue(new Promise(r => { resolveUpdate = r; }));

                await editDescription('i1');
                const saveBtn = document.getElementById('save-description-edit');
                saveBtn.click();
                saveBtn.click();
                saveBtn.click();
                await new Promise(r => setTimeout(r, 0)); // the save-time read (CHT-2179)

                expect(api.updateIssue).toHaveBeenCalledTimes(1);
                resolveUpdate({});
                await new Promise(r => setTimeout(r, 0));
            });

            it('disables the Save button while the request is in flight', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'Current desc' });
                let resolveUpdate;
                api.updateIssue.mockReturnValue(new Promise(r => { resolveUpdate = r; }));

                await editDescription('i1');
                const saveBtn = document.getElementById('save-description-edit');
                saveBtn.click();

                expect(saveBtn.disabled).toBe(true);
                resolveUpdate({});
                await new Promise(r => setTimeout(r, 0));
            });

            it('releases the guard after the first save completes, allowing another', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'Current desc' });
                api.updateIssue.mockResolvedValue({});

                await editDescription('i1');
                const saveBtn = document.getElementById('save-description-edit');
                saveBtn.click();
                await new Promise(r => setTimeout(r, 0));

                expect(saveBtn.disabled).toBe(false);
                saveBtn.click();
                await new Promise(r => setTimeout(r, 0));

                expect(api.updateIssue).toHaveBeenCalledTimes(2);
            });

            it('re-enables Save and clears the flag after a failed save', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'Current desc' });
                api.updateIssue.mockRejectedValue(new Error('boom'));

                await editDescription('i1');
                const saveBtn = document.getElementById('save-description-edit');
                saveBtn.click();
                await new Promise(r => setTimeout(r, 0));

                expect(saveBtn.disabled).toBe(false);
                expect(showApiError).toHaveBeenCalledWith('update description', expect.any(Error));

                // A retry now goes through
                api.updateIssue.mockResolvedValue({});
                saveBtn.click();
                await new Promise(r => setTimeout(r, 0));
                expect(api.updateIssue).toHaveBeenCalledTimes(2);
            });
        });

        // CHT-1214: Save/Cancel fully re-rendered the pane with no scroll or
        // focus restoration.
        describe('scroll/focus restoration (CHT-1214)', () => {
            it('restores scroll position after Save', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'Current desc' });
                api.updateIssue.mockResolvedValue({});
                window.scrollTo = vi.fn();
                Object.defineProperty(window, 'scrollY', { value: 250, configurable: true });

                await editDescription('i1');
                document.getElementById('save-description-edit').click();
                await new Promise(r => setTimeout(r, 0));

                expect(window.scrollTo).toHaveBeenCalledWith(0, 250);
            });

            it('focuses the Edit button after Save re-renders the pane', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'Current desc' });
                api.updateIssue.mockResolvedValue({});
                api.getIssue.mockResolvedValue({
                    id: 'i1', identifier: 'TEST-1', title: 'T', description: 'Current desc',
                    status: 'todo', priority: 'medium', issue_type: 'task', project_id: 'p1',
                    created_at: '2024-01-01T00:00:00Z',
                });
                window.scrollTo = vi.fn();

                await editDescription('i1');
                document.getElementById('save-description-edit').click();
                await new Promise(r => setTimeout(r, 0));

                const focused = document.activeElement;
                expect(focused.getAttribute('data-action')).toBe('edit-description');
                expect(focused.closest('#issue-detail-content')).toBeTruthy();
            });

            it('focuses the Edit button after Cancel restores the read-only view', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'Current desc' });

                await editDescription('i1');
                document.getElementById('edit-description').value = 'changed';
                document.getElementById('cancel-description-edit').click();

                expect(document.activeElement.getAttribute('data-action')).toBe('edit-description');
            });
        });

        // CHT-1214: @mention autocomplete only ever fired in the comment box.
        describe('mention autocomplete wiring (CHT-1214)', () => {
            it('wires up the description editor textarea/container, not the comment box', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'Current desc', project_id: 'p1' });
                setupMentionAutocomplete.mockClear();

                await editDescription('i1');

                // With the issue's project, which limits the agents offered (CHT-1731).
                expect(setupMentionAutocomplete).toHaveBeenCalledWith(
                    'edit-description', 'edit-description-mention-suggestions', { projectId: 'p1' },
                );
                expect(document.getElementById('edit-description-mention-suggestions')).toBeTruthy();
            });
        });

        // CHT-1214: a stale localStorage draft used to silently replace the
        // current server description with no way to tell they'd diverged.
        describe('stale draft conflict warning (CHT-1214)', () => {
            it('warns when the draft was captured against a different description', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'New server desc' });
                localStorage.setItem('chaotic_description_draft_i1', JSON.stringify({ draft: 'my draft', basedOn: 'Old desc' }));

                await editDescription('i1');

                const warning = document.getElementById('description-draft-warning');
                expect(warning.classList.contains('hidden')).toBe(false);
                expect(warning.textContent).toContain('changed since your draft');
                localStorage.removeItem('chaotic_description_draft_i1');
            });

            it('does not warn when the draft matches the current description', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'Same desc' });
                localStorage.setItem('chaotic_description_draft_i1', JSON.stringify({ draft: 'my draft', basedOn: 'Same desc' }));

                await editDescription('i1');

                const warning = document.getElementById('description-draft-warning');
                expect(warning.classList.contains('hidden')).toBe(true);
                localStorage.removeItem('chaotic_description_draft_i1');
            });

            it('warns for a legacy plain-string draft with no recorded snapshot', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'Server desc' });
                localStorage.setItem('chaotic_description_draft_i1', 'legacy plain draft');

                await editDescription('i1');

                const warning = document.getElementById('description-draft-warning');
                expect(warning.classList.contains('hidden')).toBe(false);
                localStorage.removeItem('chaotic_description_draft_i1');
            });

            it('does not warn when there is no draft at all', async () => {
                setCurrentDetailIssue({ id: 'i1', description: 'Server desc' });

                await editDescription('i1');

                const warning = document.getElementById('description-draft-warning');
                expect(warning.classList.contains('hidden')).toBe(true);
            });
        });
    });

    // PR #209 review finding 3: ws-handlers.js suppresses viewIssue() while
    // the description editor is open — but the suppressed activity must be
    // deferred, not dropped: Cancel resyncs the view, and Save detects a
    // remote description change instead of silently last-write-winning.
    describe('remote activity during description edit (CHT-1214, PR #209 finding 3)', () => {
        const mockIssue = {
            id: 'issue-1',
            identifier: 'TEST-1',
            title: 'Test Issue',
            description: 'Test description',
            status: 'todo',
            priority: 'medium',
            issue_type: 'task',
            project_id: 'project-1',
            created_at: '2024-01-15T10:00:00Z',
        };

        beforeEach(() => {
            api.getIssue.mockResolvedValue(mockIssue);
            getProjects.mockReturnValue([{ id: 'project-1', name: 'Test Project' }]);
        });

        it('a comment that arrived mid-edit appears after Cancel (view resyncs from the server)', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');
            expect(document.getElementById('edit-description')).toBeTruthy();

            // Simulate ws-handlers deferring a comment event while editing
            noteSkippedDetailRefresh();
            api.getComments.mockResolvedValue([
                { id: 'c1', author_name: 'Bob', content: 'a fresh remote comment', created_at: '2024-01-16T10:00:00Z' },
            ]);

            // Textarea unchanged → no confirm gate; Cancel triggers the resync
            document.getElementById('cancel-description-edit').click();
            await vi.waitFor(() => {
                expect(document.getElementById('issue-detail-content').innerHTML).toContain('a fresh remote comment');
            });
        });

        it('Cancel without any deferred remote activity does NOT re-fetch (fast local restore)', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');
            api.getIssue.mockClear();

            document.getElementById('cancel-description-edit').click();
            await new Promise(r => setTimeout(r, 10));

            expect(api.getIssue).not.toHaveBeenCalled();
            expect(document.getElementById('edit-description')).toBeFalsy();
        });

        it('a declined discard-confirm keeps the editor AND the pending resync for later', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');
            noteSkippedDetailRefresh();
            global.confirm = vi.fn(() => false);
            api.getIssue.mockClear();

            const textarea = document.getElementById('edit-description');
            textarea.value = 'dirty text';
            document.getElementById('cancel-description-edit').click();
            await new Promise(r => setTimeout(r, 10));

            // Editor intact, no re-render happened
            expect(document.getElementById('edit-description')).toBeTruthy();
            expect(api.getIssue).not.toHaveBeenCalled();

            // A later accepted Cancel still resyncs
            global.confirm = vi.fn(() => true);
            document.getElementById('cancel-description-edit').click();
            await vi.waitFor(() => expect(api.getIssue).toHaveBeenCalled());
        });

        it('a remote description change mid-edit blocks the first Save with a conflict warning', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');

            noteSkippedDetailRefresh({ ...mockIssue, description: 'their new description' });
            api.getIssue.mockResolvedValue({ ...mockIssue, description: 'their new description' });
            document.getElementById('edit-description').value = 'my version';
            document.getElementById('save-description-edit').click();
            await new Promise(r => setTimeout(r, 0));

            expect(api.updateIssue).not.toHaveBeenCalled();
            const warning = document.getElementById('description-draft-warning');
            expect(warning.classList.contains('hidden')).toBe(false);
            expect(warning.textContent).toContain('changed by someone else');
            // Editor still open with the user's text
            expect(document.getElementById('edit-description').value).toBe('my version');
        });

        it('Save again after the conflict warning proceeds as an explicit overwrite', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');

            noteSkippedDetailRefresh({ ...mockIssue, description: 'their new description' });
            api.getIssue.mockResolvedValue({ ...mockIssue, description: 'their new description' });
            document.getElementById('edit-description').value = 'my version';
            const saveBtn = document.getElementById('save-description-edit');
            saveBtn.click(); // blocked, warns
            await new Promise(r => setTimeout(r, 0));
            saveBtn.click(); // explicit overwrite
            await new Promise(r => setTimeout(r, 0));

            expect(api.updateIssue).toHaveBeenCalledTimes(1);
            expect(api.updateIssue).toHaveBeenCalledWith('issue-1', { description: 'my version' });
        });

        it('a second remote change after the warning warns again (CHT-1268)', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');

            noteSkippedDetailRefresh({ ...mockIssue, description: 'their new description' });
            api.getIssue.mockResolvedValue({ ...mockIssue, description: 'their new description' });
            document.getElementById('edit-description').value = 'my version';
            const saveBtn = document.getElementById('save-description-edit');
            saveBtn.click(); // blocked, warns
            await new Promise(r => setTimeout(r, 0));

            noteSkippedDetailRefresh({ ...mockIssue, description: 'a third version' });
            api.getIssue.mockResolvedValue({ ...mockIssue, description: 'a third version' });
            saveBtn.click(); // the remote moved again: blocked again
            await new Promise(r => setTimeout(r, 0));
            expect(api.updateIssue).not.toHaveBeenCalled();
            expect(document.getElementById('description-draft-warning').textContent).toContain('changed AGAIN');

            saveBtn.click(); // nothing new since the second warning: overwrite
            await new Promise(r => setTimeout(r, 0));
            expect(api.updateIssue).toHaveBeenCalledTimes(1);
            expect(api.updateIssue).toHaveBeenCalledWith('issue-1', { description: 'my version' });
        });

        it('no warning when the remote already holds exactly my text (PR #580 review I2)', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');

            noteSkippedDetailRefresh({ ...mockIssue, description: 'my version' });
            api.getIssue.mockResolvedValue({ ...mockIssue, description: 'my version' });
            document.getElementById('edit-description').value = 'my version';
            document.getElementById('save-description-edit').click();
            await new Promise(r => setTimeout(r, 0));
            expect(api.updateIssue).toHaveBeenCalledWith('issue-1', { description: 'my version' });
        });

        it('a change saved while the socket was down is caught by the save-time read (CHT-2179)', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');

            // A reconnect: refreshOpenDetail notes a skipped refresh with no payload.
            noteSkippedDetailRefresh();
            api.getIssue.mockResolvedValue({ ...mockIssue, description: 'saved while we were offline' });
            document.getElementById('edit-description').value = 'my version';
            document.getElementById('save-description-edit').click();
            await new Promise(r => setTimeout(r, 0));

            expect(api.updateIssue).not.toHaveBeenCalled();
            expect(document.getElementById('description-draft-warning').textContent).toContain('changed by someone else');
            expect(document.getElementById('save-description-edit').disabled).toBe(false);
        });

        it('with no live updates at all, the save-time read still warns (CHT-2179)', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');

            api.getIssue.mockResolvedValue({ ...mockIssue, description: 'their version' });
            document.getElementById('edit-description').value = 'my version';
            document.getElementById('save-description-edit').click();
            await new Promise(r => setTimeout(r, 0));

            expect(api.updateIssue).not.toHaveBeenCalled();
            expect(document.getElementById('description-draft-warning').textContent).toContain('changed by someone else');
            document.getElementById('save-description-edit').click(); // explicit overwrite
            await new Promise(r => setTimeout(r, 0));
            expect(api.updateIssue).toHaveBeenCalledWith('issue-1', { description: 'my version' });
        });

        it('text typed while the save-time read is out is what gets saved (PR #710 review I4)', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');

            let resolveRead;
            api.getIssue.mockReturnValueOnce(new Promise(r => { resolveRead = r; }));
            const textarea = document.getElementById('edit-description');
            textarea.value = 'my version';
            document.getElementById('save-description-edit').click();
            textarea.value = 'my version, and a last word';
            resolveRead(mockIssue);
            await new Promise(r => setTimeout(r, 0));
            expect(api.updateIssue).toHaveBeenCalledWith('issue-1', { description: 'my version, and a last word' });
        });

        it('an editor closed while the save-time read is out saves nothing, and frees Save (PR #710 review I2/I3)', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');

            let resolveRead;
            api.getIssue.mockReturnValueOnce(new Promise(r => { resolveRead = r; }));
            document.getElementById('edit-description').value = 'discarded';
            document.getElementById('save-description-edit').click();
            // Cancel (or navigation) replaced the editor meanwhile.
            document.getElementById('edit-description').remove();
            resolveRead(mockIssue);
            await new Promise(r => setTimeout(r, 0));
            expect(api.updateIssue).not.toHaveBeenCalled();

            // A new editor's Save is not blocked by the abandoned one.
            await viewIssue('issue-1');
            await editDescription('issue-1');
            document.getElementById('edit-description').value = 'fresh';
            document.getElementById('save-description-edit').click();
            await new Promise(r => setTimeout(r, 0));
            expect(api.updateIssue).toHaveBeenCalledWith('issue-1', { description: 'fresh' });
        });

        it('leaving for a list while the read is out saves but does not pull the user back (PR #710 re-review I3)', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');
            let resolveRead;
            api.getIssue.mockReturnValueOnce(new Promise(r => { resolveRead = r; }));
            document.getElementById('edit-description').value = 'my version';
            document.getElementById('save-description-edit').click();
            // The router hides every view; the detail DOM stays in place.
            document.getElementById('issue-detail-view').classList.add('hidden');
            api.getIssue.mockClear();
            resolveRead(mockIssue);
            await new Promise(r => setTimeout(r, 0));
            expect(api.updateIssue).toHaveBeenCalledWith('issue-1', { description: 'my version' });
            expect(api.getIssue).not.toHaveBeenCalled(); // no viewIssue re-render
            expect(document.getElementById('issue-detail-view').classList.contains('hidden')).toBe(true);
        });

        it('text typed during the update request stays a draft based on the saved text (PR #710 re-review N1/N2)', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');
            let resolveUpdate;
            api.updateIssue.mockReturnValueOnce(new Promise(r => { resolveUpdate = r; }));
            document.getElementById('edit-description').value = 'my version';
            document.getElementById('save-description-edit').click();
            await new Promise(r => setTimeout(r, 0));
            storeDescriptionDraft('issue-1', 'my version, more');
            resolveUpdate({});
            await new Promise(r => setTimeout(r, 0));
            expect(getDescriptionDraft('issue-1')).toBe('my version, more');
            expect(getDescriptionDraftBase('issue-1')).toBe('my version');
        });

        it('another editor can save while one save-time read is still out (PR #710 review I3)', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');
            api.getIssue.mockReturnValueOnce(new Promise(() => {}));
            document.getElementById('edit-description').value = 'stuck';
            document.getElementById('save-description-edit').click();

            // The user moved on to a new editor before the read came back.
            await viewIssue('issue-1');
            await editDescription('issue-1');
            document.getElementById('edit-description').value = 'second editor';
            document.getElementById('save-description-edit').click();
            await new Promise(r => setTimeout(r, 0));
            expect(api.updateIssue).toHaveBeenCalledWith('issue-1', { description: 'second editor' });
        });

        it('a failed save-time read falls back to the last live update (CHT-2179)', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');

            noteSkippedDetailRefresh({ ...mockIssue, description: 'their new description' });
            api.getIssue.mockRejectedValue(new Error('offline'));
            document.getElementById('edit-description').value = 'my version';
            document.getElementById('save-description-edit').click();
            await new Promise(r => setTimeout(r, 0));
            expect(api.updateIssue).not.toHaveBeenCalled();

            api.getIssue.mockRejectedValue(new Error('offline'));
            noteSkippedDetailRefresh({ ...mockIssue, description: 'my version' });
            document.getElementById('save-description-edit').click();
            await new Promise(r => setTimeout(r, 0));
            expect(api.updateIssue).toHaveBeenCalledWith('issue-1', { description: 'my version' });
        });

        it('a save-time read that hangs does not hold Save forever (CHT-2179)', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');

            vi.useFakeTimers();
            try {
                api.getIssue.mockReturnValueOnce(new Promise(() => {}));
                document.getElementById('edit-description').value = 'my version';
                document.getElementById('save-description-edit').click();
                await vi.advanceTimersByTimeAsync(DESCRIPTION_SAVE_READ_TIMEOUT_MS - 1);
                expect(api.updateIssue).not.toHaveBeenCalled();
                await vi.advanceTimersByTimeAsync(2);
                expect(api.updateIssue).toHaveBeenCalledWith('issue-1', { description: 'my version' });
                await vi.runAllTimersAsync();
            } finally {
                vi.useRealTimers();
            }
            await new Promise(r => setTimeout(r, 0));
        });

        it('a remote update that did NOT touch the description does not block Save', async () => {
            await viewIssue('issue-1');
            await editDescription('issue-1');

            noteSkippedDetailRefresh({ ...mockIssue, title: 'Retitled remotely' });
            document.getElementById('edit-description').value = 'my version';
            document.getElementById('save-description-edit').click();
            await new Promise(r => setTimeout(r, 0));

            expect(api.updateIssue).toHaveBeenCalledWith('issue-1', { description: 'my version' });
        });
    });

    // PR #209 review finding 4: the textarea's Escape handler must stop the
    // event from reaching keyboard.js's document-level handler, whose
    // input-field branch blurs any focused textarea on Escape — after a
    // declined discard-confirm that blur left an open editor with no focus.
    describe('Escape propagation from the description editor (CHT-1214, PR #209 finding 4)', () => {
        let globalEscapeBlur;

        beforeEach(() => {
            document.getElementById('issue-detail-view').innerHTML += `
                <div class="issue-detail-description">
                    <div class="section-header">
                        <h3>Description</h3>
                        <button class="btn btn-secondary btn-sm" data-action="edit-description" data-issue-id="i1">Edit</button>
                    </div>
                    <div class="description-content markdown-body">Current desc</div>
                </div>
            `;
            // Stand-in for keyboard.js's global handler: blurs any focused
            // textarea on Escape (keyboard.js:31-42's input-bypass branch).
            globalEscapeBlur = vi.fn((e) => {
                if (e.key === 'Escape' && e.target.tagName === 'TEXTAREA') e.target.blur();
            });
            document.addEventListener('keydown', globalEscapeBlur);
        });

        afterEach(() => {
            document.removeEventListener('keydown', globalEscapeBlur);
        });

        it('keep-editing after Escape leaves focus in the textarea (event never reaches the global blur)', async () => {
            setCurrentDetailIssue({ id: 'i1', description: 'Current desc' });
            global.confirm = vi.fn(() => false); // decline the discard

            await editDescription('i1');
            const textarea = document.getElementById('edit-description');
            textarea.value = 'dirty text';
            textarea.focus();

            textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

            expect(global.confirm).toHaveBeenCalled();
            expect(globalEscapeBlur).not.toHaveBeenCalled();
            expect(document.getElementById('edit-description')).toBeTruthy();
            expect(document.activeElement).toBe(textarea);
        });

        it('accepted Escape still closes the editor and moves focus to the Edit affordance', async () => {
            setCurrentDetailIssue({ id: 'i1', description: 'Current desc' });
            global.confirm = vi.fn(() => true);

            await editDescription('i1');
            const textarea = document.getElementById('edit-description');
            textarea.value = 'dirty text';
            textarea.focus();

            textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

            expect(document.getElementById('edit-description')).toBeFalsy();
            expect(document.activeElement.getAttribute('data-action')).toBe('edit-description');
        });
    });

    describe('setDescriptionEditorMode', () => {
        beforeEach(async () => {
            document.getElementById('issue-detail-view').innerHTML += `
                <div class="issue-detail-description">
                    <div class="section-header"><h3>Description</h3></div>
                    <div class="description-content markdown-body">Test</div>
                </div>
            `;
            setCurrentDetailIssue({ id: 'i1', description: 'Test' });
            await editDescription('i1');
        });

        it('switches to preview mode', () => {
            setDescriptionEditorMode('preview');

            const textarea = document.getElementById('edit-description');
            const preview = document.getElementById('edit-description-preview');
            expect(textarea.style.display).toBe('none');
            expect(preview.style.display).toBe('block');
        });

        it('switches back to write mode', () => {
            setDescriptionEditorMode('preview');
            setDescriptionEditorMode('write');

            const textarea = document.getElementById('edit-description');
            const preview = document.getElementById('edit-description-preview');
            expect(textarea.style.display).toBe('block');
            expect(preview.style.display).toBe('none');
        });
    });

    describe('editDescription inline', () => {
        it('replaces description content with inline editor', async () => {
            setCurrentDetailIssue({ id: 'i1', description: 'Old desc' });
            // Set up the description section in DOM
            document.getElementById('issue-detail-view').innerHTML += `
                <div class="issue-detail-description">
                    <div class="section-header"><h3>Description</h3></div>
                    <div class="description-content markdown-body">Old desc</div>
                </div>
            `;

            await editDescription('i1');

            expect(document.getElementById('edit-description')).toBeTruthy();
            expect(document.getElementById('edit-description').value).toBe('Old desc');
            expect(document.getElementById('save-description-edit')).toBeTruthy();
            expect(document.getElementById('cancel-description-edit')).toBeTruthy();
            // Section header should be hidden
            expect(document.querySelector('.issue-detail-description .section-header').style.display).toBe('none');
        });

        it('cancel restores original content', async () => {
            setCurrentDetailIssue({ id: 'i1', description: 'Original' });
            document.getElementById('issue-detail-view').innerHTML += `
                <div class="issue-detail-description">
                    <div class="section-header"><h3>Description</h3></div>
                    <div class="description-content markdown-body">Original</div>
                </div>
            `;

            await editDescription('i1');
            document.getElementById('cancel-description-edit').click();

            expect(document.getElementById('edit-description')).toBeFalsy();
            expect(document.querySelector('.issue-detail-description .section-header').style.display).toBe('');
        });

        it('save calls updateIssue and shows toast', async () => {
            setCurrentDetailIssue({ id: 'i1', description: 'Old' });
            document.getElementById('issue-detail-view').innerHTML += `
                <div class="issue-detail-description">
                    <div class="section-header"><h3>Description</h3></div>
                    <div class="description-content markdown-body">Old</div>
                </div>
            `;
            api.getIssue.mockResolvedValue({ id: 'i1', title: 'Test', project_id: 'p1', status: 'todo', priority: 'medium', description: 'New' });

            await editDescription('i1');
            document.getElementById('edit-description').value = 'New';
            document.getElementById('save-description-edit').click();

            // Wait for async save
            await new Promise(r => setTimeout(r, 0));

            expect(api.updateIssue).toHaveBeenCalledWith('i1', { description: 'New' });
            expect(showToast).toHaveBeenCalledWith('Description updated', 'success');
        });
    });

    describe('showAddRelationModal', () => {
        it('opens relation modal with search', () => {
            showAddRelationModal('i1');

            expect(showModal).toHaveBeenCalled();
            expect(document.getElementById('modal-title').textContent).toBe('Add Relation');
            expect(document.getElementById('relation-type')).toBeTruthy();
            expect(document.getElementById('relation-issue-search')).toBeTruthy();
        });
    });

    describe('searchIssuesToRelate', () => {
        it('searches and renders results', async () => {
            api.searchIssues.mockResolvedValue([
                { id: 'i2', identifier: 'CHT-2', title: 'Other Issue' },
            ]);
            showAddRelationModal('i1');

            await searchIssuesToRelate('other', 'i1');

            const results = document.getElementById('relation-search-results');
            expect(results.innerHTML).toContain('CHT-2');
            expect(results.innerHTML).toContain('Other Issue');
        });

        it('filters out current issue from results', async () => {
            api.searchIssues.mockResolvedValue([
                { id: 'i1', identifier: 'CHT-1', title: 'Self' },
                { id: 'i2', identifier: 'CHT-2', title: 'Other' },
            ]);
            showAddRelationModal('i1');

            await searchIssuesToRelate('test', 'i1');

            const results = document.getElementById('relation-search-results');
            expect(results.innerHTML).not.toContain('CHT-1');
            expect(results.innerHTML).toContain('CHT-2');
        });

        it('shows empty state for short queries', async () => {
            showAddRelationModal('i1');

            await searchIssuesToRelate('a', 'i1');

            const results = document.getElementById('relation-search-results');
            expect(results.innerHTML).toContain('Enter a search term');
        });
    });

    describe('selectIssueForRelation / clearSelectedRelation', () => {
        beforeEach(() => {
            showAddRelationModal('i1');
        });

        it('selects an issue and enables submit', () => {
            selectIssueForRelation('i2', 'CHT-2', 'Selected Issue');

            expect(document.getElementById('selected-related-issue-id').value).toBe('i2');
            expect(document.getElementById('add-relation-btn').disabled).toBe(false);
        });

        it('clears selection and disables submit', () => {
            selectIssueForRelation('i2', 'CHT-2', 'Selected Issue');
            clearSelectedRelation();

            expect(document.getElementById('selected-related-issue-id').value).toBe('');
            expect(document.getElementById('add-relation-btn').disabled).toBe(true);
        });
    });

    describe('handleAddRelation', () => {
        it('creates relation and shows success', async () => {
            showAddRelationModal('i1');
            selectIssueForRelation('i2', 'CHT-2', 'Other');
            api.getIssue.mockResolvedValue({ id: 'i1', title: 'Test', project_id: 'p1', status: 'todo', priority: 'medium' });

            await handleAddRelation({ preventDefault: vi.fn() }, 'i1');

            expect(api.createRelation).toHaveBeenCalledWith('i1', 'i2', 'blocks');
            expect(closeModal).toHaveBeenCalled();
            expect(showToast).toHaveBeenCalledWith('Relation added', 'success');
        });

        it('reverses direction for blocked_by', async () => {
            showAddRelationModal('i1');
            document.getElementById('relation-type').value = 'blocked_by';
            selectIssueForRelation('i2', 'CHT-2', 'Other');
            api.getIssue.mockResolvedValue({ id: 'i1', title: 'Test', project_id: 'p1', status: 'todo', priority: 'medium' });

            await handleAddRelation({ preventDefault: vi.fn() }, 'i1');

            expect(api.createRelation).toHaveBeenCalledWith('i2', 'i1', 'blocks');
        });

        it('shows error when no issue selected', async () => {
            showAddRelationModal('i1');

            await handleAddRelation({ preventDefault: vi.fn() }, 'i1');

            expect(showToast).toHaveBeenCalledWith('Please select an issue', 'error');
        });
    });

    describe('deleteRelation', () => {
        it('deletes relation and refreshes', async () => {
            api.getIssue.mockResolvedValue({ id: 'i1', title: 'Test', project_id: 'p1', status: 'todo', priority: 'medium' });

            await deleteRelation('i1', 'r1');

            expect(api.deleteRelation).toHaveBeenCalledWith('i1', 'r1');
            expect(showToast).toHaveBeenCalledWith('Relation removed', 'success');
        });

        it('shows error on failure', async () => {
            api.deleteRelation.mockRejectedValue(new Error('not found'));

            await deleteRelation('i1', 'r1');

            expect(showApiError).toHaveBeenCalledWith('remove relation', expect.objectContaining({ message: 'not found' }));
        });
    });
});

describe('syncDescriptionDraftBadge (CHT-1235)', () => {
    it('flips the Edit button to Draft and back with the stored draft, for that issue only', () => {
        document.body.innerHTML = `
            <button class="description-edit-btn" data-issue-id="i1">Edit<span class="sr-only"> description</span></button>
            <button class="description-edit-btn" data-issue-id="i2">Edit<span class="sr-only"> description</span></button>`;
        const [one, two] = document.querySelectorAll('.description-edit-btn');

        storeDescriptionDraft('i1', 'half-written', 'old');
        syncDescriptionDraftBadge('i1');
        expect(one.classList.contains('has-draft')).toBe(true);
        expect(one.querySelector('.draft-indicator').textContent).toBe('Draft');
        expect(two.classList.contains('has-draft')).toBe(false);

        storeDescriptionDraft('i1', null);
        syncDescriptionDraftBadge('i1');
        expect(one.classList.contains('has-draft')).toBe(false);
        expect(one.textContent).toContain('Edit');
        document.body.innerHTML = '';
    });
});
