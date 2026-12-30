/**
 * Tests for inline-dropdown.js module (CHT-667)
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock all dependencies before importing the module under test
vi.mock('./epic-prompt.js', () => ({ handleCloseFollowups: vi.fn() }));

vi.mock('./api.js', () => ({
    api: {
        updateIssue: vi.fn(),
        getLabels: vi.fn().mockResolvedValue([]),
        createLabel: vi.fn(),
        getSprints: vi.fn().mockResolvedValue([]),
    },
}));

vi.mock('./state.js', () => ({
    getCurrentUser: vi.fn(() => ({ id: 'u-me' })),
    getIssues: vi.fn(() => []),
    setIssues: vi.fn(),
    getLabels: vi.fn(() => []),
    setLabels: vi.fn(),
    getCurrentTeam: vi.fn(() => ({ id: 'team-1' })),
    getCurrentDetailIssue: vi.fn(() => null),
    setCurrentDetailIssue: vi.fn(),
    getCurrentDetailSprints: vi.fn(() => []),
}));

vi.mock('./dashboard.js', () => ({
    getMyIssues: vi.fn(() => []),
    setMyIssues: vi.fn(),
    renderMyIssues: vi.fn(),
}));

vi.mock('./ui.js', () => ({
    showApiError: vi.fn(),
    closeAllDropdowns: vi.fn(),
    registerDropdownClickOutside: vi.fn(),
    setDropdownKeyHandler: vi.fn(),
    showToast: vi.fn(),
    markModalDirty: vi.fn(),
}));

vi.mock('./issue-list.js', () => ({
    getStatusIcon: vi.fn(() => '<svg></svg>'),
    getPriorityIcon: vi.fn(() => '<svg></svg>'),
    renderIssueRow: vi.fn(() => '<div class="issue-row"></div>'),
    renderIssues: vi.fn(),
}));

vi.mock('./issue-store.js', () => ({
    upsertIssue: vi.fn(),
    getStoredIssue: vi.fn(),
}));

vi.mock('./utils.js', () => ({
    formatStatus: vi.fn((s) => s),
    formatPriority: vi.fn((p) => p),
    formatIssueType: vi.fn((t) => t || 'task'),
    escapeHtml: vi.fn((text) => text || ''),
    escapeAttr: vi.fn((text) => text || ''),
    escapeJsString: vi.fn((text) => text || ''),
    sanitizeColor: vi.fn((c) => c || '#888'),
    renderAvatar: vi.fn(() => '<span class="avatar"></span>'),
}));

vi.mock('./projects.js', () => ({
    ZERO_ESTIMATE_HINT: 'zero hint',
    formatEstimate: vi.fn((e) => e ? `${e}pt` : 'None'),
    getEstimateOptions: vi.fn(() => [{ value: null, label: 'None' }, { value: 1, label: '1' }]),
}));

vi.mock('./assignees.js', () => ({
    formatAssigneeName: vi.fn((a) => a?.name || ''),
    formatAssigneeOptionLabel: vi.fn((a) => a?.name || ''),
    getAssigneeOptionList: vi.fn(() => []),
    getAssigneeById: vi.fn(() => null),
}));

vi.mock('./sprints.js', () => ({
    updateSprintCacheForProject: vi.fn(),
}));

vi.mock('./issues-view.js', () => ({
    updateSprintBudgetBar: vi.fn(),
}));

// Import mocked modules to get references to mock functions
import { api } from './api.js';
import { initEventDelegation } from './event-delegation.js';
import { renderIssueRow, renderIssues } from './issue-list.js';
import { upsertIssue, getStoredIssue } from './issue-store.js';
import { getIssues, setIssues, getCurrentTeam, getCurrentDetailIssue, setCurrentDetailIssue, getLabels } from './state.js';
import { getMyIssues, setMyIssues, renderMyIssues } from './dashboard.js';
import { closeAllDropdowns, showToast, showApiError } from './ui.js';
import { getAssigneeOptionList } from './assignees.js';
import { getEstimateOptions } from './projects.js';
import { registerDropdownClickOutside, setDropdownKeyHandler } from './ui.js';

import {
    STATUS_OPTIONS,
    PRIORITY_OPTIONS,
    ISSUE_TYPE_OPTIONS,
    showInlineDropdown,
    isInlineDropdownOpen,
    showDetailDropdown,
    updateIssueField,
    setInlineEditHolder,
    withEditsInFlight,
    updateDetailViewField,
    toggleIssueLabel,
    createLabelFromDropdown,
    createLabelForCreateIssue,
    toggleCreateIssueLabelSelection,
    getCreateIssueLabelIds,
    setCreateIssueLabelIds,
    renderCreateIssueLabelDropdown,
    positionDropdown,
    placeDropdown,
    openAsyncDropdown,
    filterDropdownOptions,
} from './inline-dropdown.js';

describe('inline-dropdown', () => {
    beforeEach(() => {
        // Reset label ids
        setCreateIssueLabelIds([]);

        // Reset all mocks
        vi.clearAllMocks();

        // Restore default return values after clearAllMocks
        api.updateIssue.mockReset();
        api.getLabels.mockResolvedValue([]);
        api.createLabel.mockReset();
        api.getSprints.mockResolvedValue([]);

        getIssues.mockReturnValue([]);
        getCurrentTeam.mockReturnValue({ id: 'team-1' });
        getCurrentDetailIssue.mockReturnValue(null);

        getMyIssues.mockReturnValue([]);

        getEstimateOptions.mockReturnValue([{ value: null, label: 'None' }, { value: 1, label: '1' }]);
        getAssigneeOptionList.mockReturnValue([]);

        // Setup minimal DOM
        document.body.innerHTML = `
            <div id="issues-list"></div>
            <div id="issue-detail-view" class="hidden">
                <div class="detail-sidebar"></div>
            </div>
        `;
    });

    describe('constants', () => {
        it('STATUS_OPTIONS contains expected statuses', () => {
            expect(STATUS_OPTIONS).toEqual([
                'backlog', 'todo', 'in_progress', 'in_review', 'done', 'canceled'
            ]);
        });

        it('PRIORITY_OPTIONS contains expected priorities', () => {
            expect(PRIORITY_OPTIONS).toEqual([
                'no_priority', 'urgent', 'high', 'medium', 'low'
            ]);
        });

        it('ISSUE_TYPE_OPTIONS contains expected types', () => {
            expect(ISSUE_TYPE_OPTIONS).toEqual([
                'task', 'bug', 'feature', 'chore', 'docs', 'tech_debt', 'refactor', 'epic'
            ]);
        });
    });

    describe('showInlineDropdown', () => {
        it('creates dropdown element in DOM', async () => {
            const mockEvent = {
                preventDefault: vi.fn(),
                currentTarget: {
                    getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }),
                },
            };

            await showInlineDropdown(mockEvent, 'status', 'issue-1');

            const dropdown = document.querySelector('.inline-dropdown');
            expect(dropdown).not.toBeNull();
        });

        it('calls closeAllDropdowns before showing new dropdown', async () => {
            const mockEvent = {
                preventDefault: vi.fn(),
                currentTarget: {
                    getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }),
                },
            };

            await showInlineDropdown(mockEvent, 'status', 'issue-1');

            expect(closeAllDropdowns).toHaveBeenCalled();
        });

        it('renders status options for status type', async () => {
            const mockEvent = {
                preventDefault: vi.fn(),
                currentTarget: {
                    getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }),
                },
            };

            await showInlineDropdown(mockEvent, 'status', 'issue-1');

            const dropdown = document.querySelector('.inline-dropdown');
            expect(dropdown.innerHTML).toContain('Change status');
            expect(dropdown.querySelectorAll('.dropdown-option')).toHaveLength(6);
        });

        it('renders priority options for priority type', async () => {
            const mockEvent = {
                preventDefault: vi.fn(),
                currentTarget: {
                    getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }),
                },
            };

            await showInlineDropdown(mockEvent, 'priority', 'issue-1');

            const dropdown = document.querySelector('.inline-dropdown');
            expect(dropdown.innerHTML).toContain('Change priority');
            expect(dropdown.querySelectorAll('.dropdown-option')).toHaveLength(5);
        });

        it('renders issue type options for type dropdown', async () => {
            const mockEvent = {
                preventDefault: vi.fn(),
                currentTarget: {
                    getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }),
                },
            };

            await showInlineDropdown(mockEvent, 'type', 'issue-1');

            const dropdown = document.querySelector('.inline-dropdown');
            expect(dropdown.innerHTML).toContain('Change type');
            expect(dropdown.querySelectorAll('.dropdown-option')).toHaveLength(8);
        });

        it('renders assignee options including unassigned', async () => {
            getAssigneeOptionList.mockReturnValue([
                { assignee: { id: 'user-1', name: 'John' }, indent: false },
            ]);

            const mockEvent = {
                preventDefault: vi.fn(),
                currentTarget: {
                    getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }),
                },
            };

            await showInlineDropdown(mockEvent, 'assignee', 'issue-1');

            const dropdown = document.querySelector('.inline-dropdown');
            expect(dropdown.innerHTML).toContain('Assign to');
            expect(dropdown.innerHTML).toContain('Unassigned');
        });

        it('keeps the current assignee listed even when idle (CHT-1501)', async () => {
            getIssues.mockReturnValue([{ id: 'issue-1', assignee_id: 'idle-1' }]);
            getAssigneeOptionList.mockReturnValue([]);
            const mockEvent = {
                preventDefault: vi.fn(),
                currentTarget: { getBoundingClientRect: () => ({ left: 0, right: 0, top: 0, bottom: 0 }) },
            };

            await showInlineDropdown(mockEvent, 'assignee', 'issue-1');

            expect(getAssigneeOptionList).toHaveBeenCalledWith({ keepId: 'idle-1', toAssign: true });
        });

        it('renders estimate options', async () => {
            getEstimateOptions.mockReturnValue([
                { value: null, label: 'None' },
                { value: 1, label: '1' },
                { value: 2, label: '2' },
            ]);

            const mockEvent = {
                preventDefault: vi.fn(),
                currentTarget: {
                    getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }),
                },
            };

            await showInlineDropdown(mockEvent, 'estimate', 'issue-1');

            const dropdown = document.querySelector('.inline-dropdown');
            expect(dropdown.innerHTML).toContain('Set estimate');
        });

        // CHT-1421: the zero-point option is offered but has no number key,
        // so the scale's own values keep theirs.
        it('offers a zero-point option with no number-key shortcut', async () => {
            getEstimateOptions.mockReturnValue([
                { value: null, label: 'No estimate' },
                { value: 1, label: '1 point' },
                { value: 0, label: '0 points' },
            ]);
            const mockEvent = {
                preventDefault: vi.fn(),
                currentTarget: {
                    getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }),
                },
            };

            await showInlineDropdown(mockEvent, 'estimate', 'issue-1');

            const options = [...document.querySelectorAll('.inline-dropdown [data-field="estimate"]')];
            const zero = options.find((b) => b.dataset.value === '0');
            expect(zero).toBeTruthy();
            expect(zero.textContent).toContain('0 points');
            expect(zero.querySelector('.dropdown-shortcut')).toBeNull();
            expect(zero.classList.contains('dropdown-option-zero-estimate')).toBe(true);
            expect(zero.getAttribute('title')).toBe('zero hint');
            const one = options.find((b) => b.dataset.value === '1');
            expect(one.querySelector('.dropdown-shortcut').textContent).toBe('1');
        });

        it('maps number keys on a list row to that row\'s scale, not the open issue\'s (CHT-1421 review)', async () => {
            document.body.insertAdjacentHTML('beforeend',
                '<div class="issue-row" data-issue-id="row-1" data-project-id="linear-proj"></div>');
            getCurrentDetailIssue.mockReturnValue(null);
            getEstimateOptions.mockImplementation((projectId) => projectId === 'linear-proj'
                ? [{ value: null, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' },
                    { value: 3, label: '3' }, { value: 4, label: '4' }]
                : [{ value: null, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' },
                    { value: 3, label: '3' }, { value: 5, label: '5' }]);
            const mockEvent = {
                preventDefault: vi.fn(),
                currentTarget: { getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }) },
            };

            await showInlineDropdown(mockEvent, 'estimate', 'row-1');
            api.updateIssue.mockClear();
            api.updateIssue.mockResolvedValue({ id: 'row-1', estimate: 4 });
            document.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));

            // Stray handlers from earlier tests answer for their own issues.
            const sent = api.updateIssue.mock.calls
                .filter(([id, body]) => id === 'row-1' && 'estimate' in body).map(([, body]) => body.estimate);
            expect(sent).toEqual([4]);
            getEstimateOptions.mockReset();
        });

        it('does not pick the zero-point option from a number key (CHT-1421)', async () => {
            getEstimateOptions.mockReturnValue([
                { value: null, label: 'No estimate' },
                { value: 1, label: '1 point' },
                { value: 0, label: '0 points' },
            ]);
            getCurrentDetailIssue.mockReturnValue({ id: 'issue-1', project_id: 'proj-1' });
            const mockEvent = {
                preventDefault: vi.fn(),
                currentTarget: {
                    getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }),
                },
            };

            await showInlineDropdown(mockEvent, 'estimate', 'issue-1');
            api.updateIssue.mockClear();
            api.updateIssue.mockResolvedValue({ id: 'issue-1', estimate: 1 });
            document.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }));

            // Stray listeners from earlier tests may fire for other fields
            // (see the Tab tests below); none may set the estimate.
            const estimateCalls = () => api.updateIssue.mock.calls.filter(([, body]) => 'estimate' in body);
            expect(estimateCalls()).toEqual([]);

            // The handler is live: key 1 still sets 1 point.
            document.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));
            expect(estimateCalls().map(([, body]) => body.estimate)).toEqual([1]);
        });
    });

    // CHT-1215: keyHandler/sprintKeyHandler closed on Escape and number-key
    // selection, but had no Tab handling at all — Tab moved focus onward
    // while the popup stayed visually open until a stray click elsewhere.
    describe('Tab closes the popup, mirroring Escape (CHT-1215)', () => {
        function mockEvent() {
            return {
                preventDefault: vi.fn(),
                currentTarget: {
                    getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }),
                },
            };
        }

        // Note: other tests in this file leave stray document-level keydown
        // listeners registered (showInlineDropdown attaches keyHandler/
        // sprintKeyHandler directly, independent of the mocked ui.js helpers),
        // so these assert "was called" / "fires no more after the popup's own
        // handler tore itself down" rather than an exact call count.
        it('closes a status/priority/estimate-style dropdown (keyHandler) on Tab', async () => {
            await showInlineDropdown(mockEvent(), 'status', 'issue-1');
            expect(document.querySelector('.inline-dropdown')).not.toBeNull();
            closeAllDropdowns.mockClear();

            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));

            expect(closeAllDropdowns).toHaveBeenCalled();
        });

        it('closes the sprint dropdown (sprintKeyHandler) on Tab', async () => {
            await showInlineDropdown(mockEvent(), 'sprint', 'issue-1');
            expect(document.querySelector('.inline-dropdown')).not.toBeNull();
            closeAllDropdowns.mockClear();

            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));

            expect(closeAllDropdowns).toHaveBeenCalled();
        });

        it('a sprint dropdown closed while its sprints load wires up no keys (CHT-454 review)', async () => {
            setDropdownKeyHandler.mockClear();
            getIssues.mockReturnValueOnce([{ id: 'issue-1', project_id: 'p1', labels: [] }]);
            api.getSprints.mockImplementationOnce(async () => {
                document.querySelector('.inline-dropdown')?.remove();
                return [];
            });
            const listener = vi.spyOn(document, 'addEventListener');
            await showInlineDropdown(mockEvent(), 'sprint', 'issue-1');
            expect(api.getSprints).toHaveBeenCalled();
            expect(setDropdownKeyHandler).not.toHaveBeenCalledWith(expect.any(Function));
            expect(listener.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(0);
            listener.mockRestore();
        });

        it('tears down its own keydown listener after Tab (no further calls from this handler)', async () => {
            await showInlineDropdown(mockEvent(), 'status', 'issue-1');
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
            const callsAfterFirstTab = closeAllDropdowns.mock.calls.length;

            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));

            // This test's own handler already removed itself; a second Tab
            // shouldn't add another call attributable to it.
            expect(closeAllDropdowns.mock.calls.length).toBe(callsAfterFirstTab);
        });
    });

    // CHT-1290: options are real <button>s; Arrow/Home/End move native focus
    // across them (Enter/Space activate natively via event delegation), and the
    // first option is focused on open so the keyboard works immediately.
    describe('Arrow-key option navigation + auto-focus (CHT-1290)', () => {
        function mockEvent() {
            return {
                preventDefault: vi.fn(),
                currentTarget: {
                    getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }),
                },
            };
        }

        function options() {
            return document.querySelectorAll('.inline-dropdown .dropdown-option[data-action]');
        }

        it('isInlineDropdownOpen reflects whether a dropdown is in the DOM', async () => {
            expect(isInlineDropdownOpen()).toBe(false);
            await showInlineDropdown(mockEvent(), 'status', 'issue-1');
            expect(isInlineDropdownOpen()).toBe(true);
        });

        it('focuses the first option when the dropdown opens', async () => {
            await showInlineDropdown(mockEvent(), 'status', 'issue-1');
            expect(document.activeElement).toBe(options()[0]);
        });

        it('does NOT auto-focus an option for the labels dropdown (would steal the create-label input)', async () => {
            await showInlineDropdown(mockEvent(), 'labels', 'issue-1');
            // The labels branch returns before the auto-focus path — nothing
            // inside the dropdown should have grabbed focus, or the "type a new
            // label" input would be stolen out from under the user.
            const focusedOption = document.activeElement?.closest?.('.dropdown-option');
            expect(focusedOption).toBeFalsy();
        });

        it('ArrowDown moves focus to the next option', async () => {
            await showInlineDropdown(mockEvent(), 'status', 'issue-1');
            const opts = options();
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
            expect(document.activeElement).toBe(opts[1]);
        });

        it('ArrowUp moves focus to the previous option', async () => {
            await showInlineDropdown(mockEvent(), 'status', 'issue-1');
            const opts = options();
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
            expect(document.activeElement).toBe(opts[2]);
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
            expect(document.activeElement).toBe(opts[1]);
        });

        it('ArrowUp clamps at the first option', async () => {
            await showInlineDropdown(mockEvent(), 'status', 'issue-1');
            const opts = options();
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
            expect(document.activeElement).toBe(opts[0]);
        });

        it('End jumps to the last option, Home back to the first', async () => {
            await showInlineDropdown(mockEvent(), 'status', 'issue-1');
            const opts = options();
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
            expect(document.activeElement).toBe(opts[opts.length - 1]);
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
            expect(document.activeElement).toBe(opts[0]);
        });

        it('drives the sprint dropdown options too (sprintKeyHandler)', async () => {
            await showInlineDropdown(mockEvent(), 'sprint', 'issue-1');
            const opts = options();
            expect(opts.length).toBeGreaterThan(0);
            // Auto-focus + arrow routing go through the same shared helper as the
            // status dropdown (multi-option movement covered above); with the
            // single "No sprint" option here, ArrowDown clamps on it.
            expect(document.activeElement).toBe(opts[0]);
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
            expect(document.activeElement).toBe(opts[opts.length - 1]);
        });
    });

    describe('showDetailDropdown', () => {
        it('delegates to showInlineDropdown', async () => {
            const mockEvent = {
                preventDefault: vi.fn(),
                currentTarget: {
                    getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }),
                },
            };

            await showDetailDropdown(mockEvent, 'status', 'issue-1');

            // Dropdown should be created in the DOM
            expect(document.querySelector('.inline-dropdown')).not.toBeNull();
        });
    });

    describe('keyboard choice of an option (CHT-1993)', () => {
        it('Enter on an option runs once and cancels the native click that would re-open the menu', () => {
            initEventDelegation();
            api.updateIssue.mockResolvedValue({ id: 'issue-1', status: 'todo' });
            document.body.innerHTML = '<button class="dropdown-option" data-action="update-issue-field" data-issue-id="issue-1" data-field="status" data-value="todo">Todo</button>';
            const ev = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
            document.querySelector('button').dispatchEvent(ev);
            expect(ev.defaultPrevented).toBe(true);
            expect(api.updateIssue).toHaveBeenCalledTimes(1);
        });
    });

    describe('updateIssueField', () => {
        it('reports a field edit while it is in flight, and not after (CHT-1921)', async () => {
            let resolve;
            api.updateIssue.mockReturnValue(new Promise(r => { resolve = r; }));
            const row = { id: 'issue-1', status: 'todo', priority: 'low' };
            const pending = updateIssueField('issue-1', 'status', 'done');
            expect(withEditsInFlight(row)).toEqual({ ...row, status: 'done' });
            expect(withEditsInFlight({ id: 'other' })).toEqual({ id: 'other' });
            resolve({ id: 'issue-1', status: 'done' });
            await pending;
            expect(withEditsInFlight(row)).toBe(row);
        });

        it('edits a row another page holds, and rolls it back on failure (CHT-2097)', async () => {
            let copy = { id: 'issue-9', status: 'todo', priority: 'low' };
            const seen = [];
            setInlineEditHolder({ get: (id) => (id === copy.id ? copy : undefined), set: (i) => { copy = i; seen.push(i.status); } });
            try {
                api.updateIssue.mockResolvedValue({ id: 'issue-9', status: 'done', priority: 'low' });
                await updateIssueField('issue-9', 'status', 'done');
                expect(seen).toEqual(['done', 'done']);
                api.updateIssue.mockRejectedValue(new Error('nope'));
                await updateIssueField('issue-9', 'priority', 'high');
                expect(copy.priority).toBe('low');
            } finally {
                setInlineEditHolder(null);
            }
        });

        it('calls API to update issue', async () => {
            api.updateIssue.mockResolvedValue({ id: 'issue-1', status: 'done' });
            getIssues.mockReturnValue([{ id: 'issue-1', status: 'todo' }]);

            await updateIssueField('issue-1', 'status', 'done');

            expect(api.updateIssue).toHaveBeenCalledWith('issue-1', { status: 'done' });
        });

        // CHT-1895: optimistic edits with rollback
        it('shows the new value before the server answers', async () => {
            let resolve;
            api.updateIssue.mockReturnValue(new Promise(r => { resolve = r; }));
            getIssues.mockReturnValue([{ id: 'issue-1', status: 'todo', title: 'T' }]);
            setIssues.mockClear();
            const pending = updateIssueField('issue-1', 'status', 'done');
            expect(setIssues).toHaveBeenCalledWith([{ id: 'issue-1', status: 'done', title: 'T' }]);
            resolve({ id: 'issue-1', status: 'done', title: 'T', completed_at: 'now' });
            await pending;
            expect(setIssues).toHaveBeenLastCalledWith([{ id: 'issue-1', status: 'done', title: 'T', completed_at: 'now' }]);
        });

        it('puts the old value back when the update fails', async () => {
            const before = { id: 'issue-1', status: 'todo', title: 'T' };
            api.updateIssue.mockRejectedValue(new Error('nope'));
            getIssues.mockReturnValue([before]);
            setIssues.mockClear();
            await updateIssueField('issue-1', 'status', 'done');
            expect(setIssues.mock.calls[0][0][0].status).toBe('done');
            expect(setIssues).toHaveBeenLastCalledWith([before]);
            expect(showApiError).toHaveBeenCalledWith('update issue', expect.any(Error));
        });

        describe('overlapping edits (CHT-1895 review I4, I5)', () => {
            let live;
            let detail;
            const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
            beforeEach(() => {
                live = [{ id: 'issue-1', status: 'todo', priority: 'low', title: 'T' }];
                detail = null;
                getIssues.mockImplementation(() => live);
                setIssues.mockImplementation((v) => { live = v; });
                getCurrentDetailIssue.mockImplementation(() => detail);
                setCurrentDetailIssue.mockImplementation((v) => { detail = v; });
            });
            afterEach(() => {
                setIssues.mockImplementation(() => {});
                setCurrentDetailIssue.mockImplementation(() => {});
            });

            it('a failed edit rolls back only its own field', async () => {
                const priority = deferred();
                const status = deferred();
                api.updateIssue.mockImplementation((_id, data) => ('priority' in data ? priority.promise : status.promise));
                const p1 = updateIssueField('issue-1', 'priority', 'high');
                const p2 = updateIssueField('issue-1', 'status', 'done');
                status.resolve({ id: 'issue-1', status: 'done', priority: 'low', title: 'T' });
                await p2;
                // the in-flight priority guess survives the status answer
                expect(live[0].priority).toBe('high');
                priority.reject(new Error('gate'));
                await p1;
                expect(live[0]).toMatchObject({ status: 'done', priority: 'low' });
            });

            it('an older request on the same field neither rolls back nor overwrites a newer one', async () => {
                const first = deferred();
                const second = deferred();
                api.updateIssue.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
                const p1 = updateIssueField('issue-1', 'status', 'in_progress');
                const p2 = updateIssueField('issue-1', 'status', 'done');
                second.resolve({ id: 'issue-1', status: 'done', priority: 'low', title: 'T' });
                await p2;
                first.reject(new Error('timeout'));
                await p1;
                expect(live[0].status).toBe('done');
            });

            it('keeps a remote change that landed during the flight', async () => {
                const req = deferred();
                api.updateIssue.mockReturnValue(req.promise);
                const pending = updateIssueField('issue-1', 'status', 'done');
                live = [{ ...live[0], title: 'Renamed by a teammate' }];
                req.reject(new Error('nope'));
                await pending;
                expect(live[0]).toMatchObject({ status: 'todo', title: 'Renamed by a teammate' });
            });

            it('patches the open detail from its own copy, not the list row', async () => {
                detail = { id: 'issue-1', status: 'todo', priority: 'low', title: 'T', description: 'fresh from the detail' };
                live = [{ id: 'issue-1', status: 'todo', priority: 'low', title: 'T', description: null }];
                const req = deferred();
                api.updateIssue.mockReturnValue(req.promise);
                const pending = updateIssueField('issue-1', 'status', 'done');
                expect(detail).toMatchObject({ status: 'done', description: 'fresh from the detail' });
                req.reject(new Error('nope'));
                await pending;
                expect(detail).toMatchObject({ status: 'todo', description: 'fresh from the detail' });
            });
        });

        // CHT-1915: counts, group points and grouping follow the edit at once
        it('re-renders the whole Issues list when the edit moves the row to another group', async () => {
            api.updateIssue.mockResolvedValue({ id: 'issue-1', status: 'done' });
            getIssues.mockReturnValue([{ id: 'issue-1', status: 'todo' }]);
            document.body.innerHTML = '<select id="group-by-select"><option value="status" selected>Status</option></select>'
                + '<div id="issues-list"><div class="issue-row" data-issue-id="issue-1"></div></div>';
            renderIssues.mockClear();
            renderIssueRow.mockClear();
            await updateIssueField('issue-1', 'status', 'done');
            expect(renderIssues).toHaveBeenCalledTimes(2); // the guess, then the server's row
            expect(renderIssueRow).not.toHaveBeenCalled();
        });

        it('re-renders the whole Issues list for an estimate, which the summary totals', async () => {
            api.updateIssue.mockResolvedValue({ id: 'issue-1', estimate: 3 });
            getIssues.mockReturnValue([{ id: 'issue-1', estimate: 1 }]);
            document.body.innerHTML = '<div id="issues-list"><div class="issue-row" data-issue-id="issue-1"></div></div>';
            renderIssues.mockClear();
            await updateIssueField('issue-1', 'estimate', 3);
            expect(renderIssues).toHaveBeenCalledTimes(2);
        });

        it('swaps just the row when the edit leaves the list layout alone', async () => {
            api.updateIssue.mockResolvedValue({ id: 'issue-1', status: 'done' });
            getIssues.mockReturnValue([{ id: 'issue-1', status: 'todo', priority: 'low' }]);
            document.body.innerHTML = '<select id="group-by-select"><option value="priority" selected>Priority</option></select>'
                + '<div id="issues-list"><div class="issue-row" data-issue-id="issue-1"></div></div>';
            renderIssues.mockClear();
            renderIssueRow.mockClear();
            const rowHtml = '<div class="issue-row" data-issue-id="issue-1"></div>';
            renderIssueRow.mockReturnValueOnce(rowHtml).mockReturnValueOnce(rowHtml);
            await updateIssueField('issue-1', 'status', 'done');
            expect(renderIssues).not.toHaveBeenCalled();
            expect(renderIssueRow).toHaveBeenCalledTimes(2);
        });

        it('re-renders just the row elsewhere (My Issues)', async () => {
            api.updateIssue.mockResolvedValue({ id: 'issue-1', status: 'done' });
            getIssues.mockReturnValue([{ id: 'issue-1', status: 'todo' }]);
            getMyIssues.mockReturnValue([{ id: 'issue-1', status: 'todo' }]);
            document.body.innerHTML = '<select id="group-by-select"><option value="status" selected>Status</option></select>'
                + '<div id="my-issues-view" class="view"><div id="my-issues-list"><div class="issue-row" data-issue-id="issue-1"></div></div></div>'
                + '<div id="issues-view" class="view hidden"><div id="issues-list"><div class="issue-row" data-issue-id="issue-1"></div></div></div>';
            renderIssues.mockClear();
            await updateIssueField('issue-1', 'status', 'done');
            expect(renderIssues).not.toHaveBeenCalled();
            // The Dashboard groups by status: the row moves group at once (CHT-1963).
            expect(renderMyIssues).toHaveBeenCalled();
        });

        it('swaps just the Dashboard row for a field that does not change its group', async () => {
            api.updateIssue.mockResolvedValue({ id: 'issue-1', priority: 'high' });
            getMyIssues.mockReturnValue([{ id: 'issue-1', status: 'todo' }]);
            document.body.innerHTML = '<div id="my-issues-view" class="view"><div id="my-issues-list"><div class="issue-row" data-issue-id="issue-1"></div></div></div>';
            renderMyIssues.mockClear();
            await updateIssueField('issue-1', 'priority', 'high');
            expect(renderMyIssues).not.toHaveBeenCalled();
            expect(renderIssueRow).toHaveBeenCalled();
        });

        it('edits the row on screen, not a hidden My Issues copy earlier in the page (review I1)', async () => {
            api.updateIssue.mockResolvedValue({ id: 'issue-1', status: 'done' });
            getIssues.mockReturnValue([{ id: 'issue-1', status: 'todo' }]);
            getMyIssues.mockReturnValue([{ id: 'issue-1', status: 'todo' }]);
            const rowHtml = '<div class="issue-row fresh" data-issue-id="issue-1">'
                + '<button data-dropdown-type="status">S</button></div>';
            renderIssueRow.mockReturnValue(rowHtml);
            document.body.innerHTML =
                '<div id="my-issues-view" class="view hidden"><div id="my-issues-list">'
                + '<div class="issue-row stale" data-issue-id="issue-1"><button data-dropdown-type="status">S</button></div></div></div>'
                + '<div id="issues-view" class="view"><div id="issues-list">'
                + '<div class="issue-row stale" data-issue-id="issue-1"><button data-dropdown-type="status">S</button></div></div></div>';
            try {
                await updateIssueField('issue-1', 'status', 'done');
                const shown = document.querySelector('#issues-list .issue-row');
                expect(shown.classList.contains('fresh')).toBe(true);
                expect(document.querySelector('#my-issues-list .issue-row').classList.contains('stale')).toBe(true);
                expect(shown.contains(document.activeElement)).toBe(true);
            } finally {
                renderIssueRow.mockReset();
                renderIssueRow.mockImplementation(() => '<div class="issue-row"></div>');
            }
        });

        it('saves the guess and the rollback in the issue store', async () => {
            api.updateIssue.mockRejectedValue(new Error('nope'));
            let live = [{ id: 'issue-1', status: 'todo', updated_at: 't1' }];
            getIssues.mockImplementation(() => live);
            setIssues.mockImplementation((v) => { live = v; });
            upsertIssue.mockClear();
            try {
                await updateIssueField('issue-1', 'status', 'done');
                expect(upsertIssue.mock.calls.map(c => c[0].status)).toEqual(['done', 'todo']);
            } finally {
                setIssues.mockImplementation(() => {});
            }
        });

        it('rolls the store back even when the row has left every list (review M3)', async () => {
            let rejectUpdate;
            api.updateIssue.mockReturnValue(new Promise((_, reject) => { rejectUpdate = reject; }));
            let live = [{ id: 'issue-1', status: 'todo', updated_at: 't1' }];
            let stored = { ...live[0] };
            getIssues.mockImplementation(() => live);
            setIssues.mockImplementation((v) => { live = v; });
            getStoredIssue.mockImplementation(() => stored);
            upsertIssue.mockImplementation((row) => { stored = row; });
            try {
                const pending = updateIssueField('issue-1', 'status', 'done');
                expect(stored.status).toBe('done');
                live = []; // a filter switch: the issue isn't in the list any more
                rejectUpdate(new Error('nope'));
                await pending;
                expect(stored.status).toBe('todo');
            } finally {
                setIssues.mockImplementation(() => {});
                getStoredIssue.mockReset();
                upsertIssue.mockReset();
            }
        });

        it('keeps the keyboard cursor on the re-rendered row', async () => {
            api.updateIssue.mockResolvedValue({ id: 'issue-1', status: 'done' });
            getIssues.mockReturnValue([{ id: 'issue-1', status: 'todo' }]);
            const rowHtml = '<div class="issue-row" data-issue-id="issue-1"></div>';
            renderIssueRow.mockReturnValueOnce(rowHtml).mockReturnValueOnce(rowHtml);
            document.body.innerHTML = '<div id="issues-list"><div class="issue-row keyboard-selected" data-issue-id="issue-1"></div></div>';
            await updateIssueField('issue-1', 'status', 'done');
            expect(document.querySelector('.issue-row').classList.contains('keyboard-selected')).toBe(true);
        });

        it('returns focus to the field trigger button on the re-rendered row (CHT-1293)', async () => {
            api.updateIssue.mockResolvedValue({ id: 'issue-1', status: 'done' });
            getIssues.mockReturnValue([{ id: 'issue-1', status: 'todo' }]);
            const rowHtml =
                '<div class="issue-row" data-issue-id="issue-1">' +
                '<button class="status-btn" data-dropdown-type="status">S</button></div>';
            renderIssueRow.mockReturnValueOnce(rowHtml).mockReturnValueOnce(rowHtml);
            document.body.innerHTML =
                '<div id="issues-list"><div class="issue-row" data-issue-id="issue-1">' +
                '<button data-dropdown-type="status">S</button></div></div>';

            await updateIssueField('issue-1', 'status', 'done');

            const trigger = document.querySelector('.issue-row[data-issue-id="issue-1"] [data-dropdown-type="status"]');
            expect(trigger).not.toBeNull();
            expect(document.activeElement).toBe(trigger);
        });

        it('maps the non-identity field name to the trigger type (assignee_id -> assignee) (CHT-1293)', async () => {
            api.updateIssue.mockResolvedValue({ id: 'issue-1', assignee_id: 'u-2' });
            getIssues.mockReturnValue([{ id: 'issue-1' }]);
            const rowHtml =
                '<div class="issue-row" data-issue-id="issue-1">' +
                '<button class="assignee-btn" data-dropdown-type="assignee">A</button></div>';
            renderIssueRow.mockReturnValueOnce(rowHtml).mockReturnValueOnce(rowHtml);
            document.body.innerHTML =
                '<div id="issues-list"><div class="issue-row" data-issue-id="issue-1">' +
                '<button data-dropdown-type="assignee">A</button></div></div>';

            await updateIssueField('issue-1', 'assignee_id', 'u-2');

            const trigger = document.querySelector('.issue-row[data-issue-id="issue-1"] [data-dropdown-type="assignee"]');
            expect(document.activeElement).toBe(trigger);
        });

        it('returns focus to the type chip, through the title when the chip only shows with focus (CHT-492)', async () => {
            api.updateIssue.mockResolvedValue({ id: 'issue-1', issue_type: 'task' });
            getIssues.mockReturnValue([{ id: 'issue-1', issue_type: 'bug' }]);
            const rowHtml =
                '<div class="issue-row" data-issue-id="issue-1"><a class="issue-title" href="#">T</a>' +
                '<button class="type-btn" data-dropdown-type="type">Task</button></div>';
            renderIssueRow.mockReturnValue(rowHtml);
            document.body.innerHTML =
                '<div id="issues-list"><div class="issue-row" data-issue-id="issue-1">' +
                '<button data-dropdown-type="type">Bug</button></div></div>';
            // As in a browser: the chip can't take focus until the row has it.
            const realFocus = HTMLElement.prototype.focus;
            const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (opts) {
                if (this.classList.contains('type-btn') && !this.closest('.issue-row')?.contains(document.activeElement)) return;
                return realFocus.call(this, opts);
            });
            try {
                await updateIssueField('issue-1', 'issue_type', 'task');
                expect(document.activeElement.classList.contains('type-btn')).toBe(true);
            } finally {
                focusSpy.mockRestore();
                renderIssueRow.mockReset();
            }
        });

        it('no-ops focus restoration when the row has no type trigger (types hidden)', async () => {
            api.updateIssue.mockResolvedValue({ id: 'issue-1', issue_type: 'bug' });
            getIssues.mockReturnValue([{ id: 'issue-1' }]);
            renderIssueRow.mockReturnValueOnce('<div class="issue-row" data-issue-id="issue-1">no triggers</div>');
            document.body.innerHTML =
                '<div id="issues-list"><div class="issue-row" data-issue-id="issue-1">x</div></div>';

            // Must not throw even though issue_type maps to no trigger
            await updateIssueField('issue-1', 'issue_type', 'bug');
            expect(document.querySelector('[data-dropdown-type]')).toBeNull();
        });

        it('updates local issues state on success', async () => {
            const updatedIssue = { id: 'issue-1', status: 'done' };
            api.updateIssue.mockResolvedValue(updatedIssue);
            const issues = [{ id: 'issue-1', status: 'todo' }];
            getIssues.mockReturnValue(issues);

            await updateIssueField('issue-1', 'status', 'done');

            expect(setIssues).toHaveBeenCalled();
            expect(showToast).toHaveBeenCalledWith('Issue updated', 'success');
        });

        it('shows error toast on API failure', async () => {
            api.updateIssue.mockRejectedValue(new Error('Update failed'));
            getIssues.mockReturnValue([{ id: 'issue-1', status: 'todo' }]);

            await updateIssueField('issue-1', 'status', 'done');

            expect(showApiError).toHaveBeenCalledWith('update issue', expect.objectContaining({ message: 'Update failed' }));
        });

        it('updates myIssues state if issue exists there', async () => {
            const updatedIssue = { id: 'issue-1', status: 'done' };
            api.updateIssue.mockResolvedValue(updatedIssue);
            getIssues.mockReturnValue([]);
            getMyIssues.mockReturnValue([{ id: 'issue-1', status: 'todo' }]);

            await updateIssueField('issue-1', 'status', 'done');

            expect(setMyIssues).toHaveBeenCalled();
        });

        it('updates currentDetailIssue if viewing that issue', async () => {
            const updatedIssue = { id: 'issue-1', status: 'done' };
            api.updateIssue.mockResolvedValue(updatedIssue);
            getIssues.mockReturnValue([{ id: 'issue-1', status: 'todo' }]);
            getCurrentDetailIssue.mockReturnValue({ id: 'issue-1', status: 'todo' });

            await updateIssueField('issue-1', 'status', 'done');

            expect(setCurrentDetailIssue).toHaveBeenCalledWith(updatedIssue);
        });
    });

    describe('updateDetailViewField', () => {
        beforeEach(() => {
            // Mirrors the real markup in issue-detail-view.js: data-field lives
            // on the .property-row, the focusable trigger is the nested
            // .property-value button.
            document.body.innerHTML = `
                <div id="issue-detail-view">
                    <div class="detail-sidebar">
                        <div class="property-row" data-field="status">
                            <span class="property-label">Status</span>
                            <button class="property-value"></button>
                        </div>
                        <div class="property-row" data-field="priority">
                            <span class="property-label">Priority</span>
                            <button class="property-value"></button>
                        </div>
                        <div class="property-row" data-field="assignee">
                            <span class="property-label">Assignee</span>
                            <button class="property-value"></button>
                        </div>
                    </div>
                </div>
            `;
        });

        it('hides Reassign back once it is not yours or is closed, and shows it on a rollback (CHT-2145)', () => {
            document.getElementById('issue-detail-view').insertAdjacentHTML('beforeend', '<button class="reassign-back-btn"></button>');
            const hidden = () => document.querySelector('.reassign-back-btn').classList.contains('hidden');
            updateDetailViewField('assignee_id', { assignee_id: 'u-bob', status: 'todo' });
            expect(hidden()).toBe(true);
            updateDetailViewField('assignee_id', { assignee_id: 'u-me', status: 'todo' });
            expect(hidden()).toBe(false);
            updateDetailViewField('status', { assignee_id: 'u-me', status: 'done' });
            expect(hidden()).toBe(true);
        });

        it('hides the question with its button, and shows both on a rollback (CHT-2146)', () => {
            document.getElementById('issue-detail-view').insertAdjacentHTML('beforeend', '<section class="ticket-ask"><button class="reassign-back-btn"></button></section>');
            const hidden = () => document.querySelector('.ticket-ask').classList.contains('hidden');
            updateDetailViewField('assignee_id', { assignee_id: 'u-bob', status: 'todo' });
            expect(hidden()).toBe(true);
            updateDetailViewField('assignee_id', { assignee_id: 'u-me', status: 'todo' });
            expect(hidden()).toBe(false);
            expect(document.querySelector('.reassign-back-btn').classList.contains('hidden')).toBe(false);
        });

        it('updates a row under the title, outside the sidebar (CHT-2093)', () => {
            document.getElementById('issue-detail-view').insertAdjacentHTML('afterbegin', `
                <div class="issue-state">
                    <div class="property-row" data-field="priority"><span class="property-label sr-only">Priority</span><button class="property-value" id="hp">old</button></div>
                </div>`);
            document.querySelector('.detail-sidebar [data-field="priority"]').remove();
            updateDetailViewField('priority', { priority: 'high' });
            expect(document.getElementById('hp').innerHTML).toContain('igh');
            expect(document.getElementById('hp').innerHTML).not.toContain('old');
        });

        it('updates status field in detail view', () => {
            updateDetailViewField('status', { status: 'done' });

            const valueButton = document.querySelector('.property-row:first-child .property-value');
            expect(valueButton.innerHTML).toContain('done');
        });

        it('updates priority field in detail view', () => {
            updateDetailViewField('priority', { priority: 'high' });

            const rows = document.querySelectorAll('.property-row');
            const priorityRow = Array.from(rows).find(r =>
                r.querySelector('.property-label').textContent === 'Priority'
            );
            expect(priorityRow.querySelector('.property-value').innerHTML).toContain('high');
        });

        it('does nothing if detail view is hidden', () => {
            document.getElementById('issue-detail-view').classList.add('hidden');

            updateDetailViewField('status', { status: 'done' });

            // Should not throw, just return early
        });

        it('returns focus to the field trigger button on the property row (CHT-1297)', () => {
            updateDetailViewField('status', { status: 'done' });

            const trigger = document.querySelector('.property-row[data-field="status"] .property-value');
            expect(trigger).not.toBeNull();
            expect(document.activeElement).toBe(trigger);
        });

        it('maps the non-identity field name to its trigger (assignee_id -> assignee) (CHT-1297)', () => {
            updateDetailViewField('assignee_id', { assignee_id: null });

            const trigger = document.querySelector('.property-row[data-field="assignee"] .property-value');
            expect(trigger).not.toBeNull();
            expect(document.activeElement).toBe(trigger);
        });

        it('does not throw when the property row has no trigger button', () => {
            document.body.innerHTML = `
                <div id="issue-detail-view">
                    <div class="detail-sidebar">
                        <div class="property-row" data-field="status">
                            <span class="property-label">Status</span>
                        </div>
                    </div>
                </div>
            `;

            expect(() => updateDetailViewField('status', { status: 'done' })).not.toThrow();
        });
    });

    describe('toggleIssueLabel', () => {
        it('adds label if not currently on issue', async () => {
            const issue = { id: 'issue-1', labels: [] };
            getIssues.mockReturnValue([issue]);
            api.updateIssue.mockResolvedValue({ id: 'issue-1', labels: [{ id: 'label-1' }] });

            await toggleIssueLabel('issue-1', 'label-1', null);

            expect(api.updateIssue).toHaveBeenCalledWith('issue-1', { label_ids: ['label-1'] });
        });

        it('removes label if currently on issue', async () => {
            const issue = { id: 'issue-1', labels: [{ id: 'label-1' }] };
            getIssues.mockReturnValue([issue]);
            api.updateIssue.mockResolvedValue({ id: 'issue-1', labels: [] });

            await toggleIssueLabel('issue-1', 'label-1', null);

            expect(api.updateIssue).toHaveBeenCalledWith('issue-1', { label_ids: [] });
        });

        // CHT-1921 review I2
        it('writes into the list as it is after the request, as a newer row', async () => {
            let live = [{ id: 'issue-1', labels: [], updated_at: '2026-01-01T00:00:00Z' }];
            getIssues.mockImplementation(() => live);
            setIssues.mockImplementation((v) => { live = v; });
            let resolve;
            api.updateIssue.mockReturnValue(new Promise(r => { resolve = r; }));
            try {
                const original = live[0];
                toggleIssueLabel('issue-1', 'label-1', null);
                await vi.waitFor(() => expect(api.updateIssue).toHaveBeenCalled());
                live = [...live, { id: 'issue-2', labels: [] }]; // a list response landed
                resolve({ id: 'issue-1', labels: [{ id: 'label-1' }], updated_at: '2026-01-01T00:00:05Z' });
                await vi.waitFor(() => expect(live[0].labels).toEqual([{ id: 'label-1' }]));
                expect(live.map(i => i.id)).toEqual(['issue-1', 'issue-2']);
                expect(live[0].updated_at).toBe('2026-01-01T00:00:05Z');
                expect(original.labels).toEqual([]); // not changed in place
            } finally {
                setIssues.mockImplementation(() => {});
            }
        });
    });

    describe('createLabelFromDropdown', () => {
        beforeEach(() => {
            document.body.innerHTML = `
                <div class="inline-dropdown" data-dropdown-type="labels" data-issue-id="issue-1">
                    <input class="label-create-input" value="New Label">
                </div>
            `;
        });

        it('creates label via API', async () => {
            api.createLabel.mockResolvedValue({ id: 'new-label', name: 'New Label' });
            api.getLabels.mockResolvedValue([{ id: 'new-label', name: 'New Label' }]);
            getIssues.mockReturnValue([{ id: 'issue-1', labels: [] }]);
            api.updateIssue.mockResolvedValue({ id: 'issue-1', labels: [{ id: 'new-label' }] });

            await createLabelFromDropdown('issue-1');

            expect(api.createLabel).toHaveBeenCalledWith('team-1', { name: 'New Label' });
        });

        it('does nothing if no team', async () => {
            getCurrentTeam.mockReturnValue(null);

            await createLabelFromDropdown('issue-1');

            expect(api.createLabel).not.toHaveBeenCalled();
        });
    });

    describe('createIssueLabelIds state', () => {
        it('getCreateIssueLabelIds returns current state', () => {
            setCreateIssueLabelIds(['label-1', 'label-2']);
            expect(getCreateIssueLabelIds()).toEqual(['label-1', 'label-2']);
        });

        it('toggleCreateIssueLabelSelection adds label if not present', () => {
            setCreateIssueLabelIds([]);
            toggleCreateIssueLabelSelection('label-1');
            expect(getCreateIssueLabelIds()).toContain('label-1');
        });

        it('toggleCreateIssueLabelSelection marks the modal dirty (CHT-1231)', async () => {
            const { markModalDirty } = await import('./ui.js');
            markModalDirty.mockClear();
            setCreateIssueLabelIds([]);
            toggleCreateIssueLabelSelection('label-1');
            expect(markModalDirty).toHaveBeenCalled();
        });

        it('toggleCreateIssueLabelSelection removes label if present', () => {
            setCreateIssueLabelIds(['label-1']);
            toggleCreateIssueLabelSelection('label-1');
            expect(getCreateIssueLabelIds()).not.toContain('label-1');
        });
    });

    describe('createLabelForCreateIssue', () => {
        beforeEach(() => {
            document.body.innerHTML = `
                <div class="inline-dropdown" data-dropdown-type="create-labels">
                    <input class="label-create-input" value="Feature">
                </div>
                <span id="create-issue-labels-label">Labels</span>
            `;
        });

        it('creates label and adds to selection', async () => {
            api.createLabel.mockResolvedValue({ id: 'new-label', name: 'Feature' });
            api.getLabels.mockResolvedValue([{ id: 'new-label', name: 'Feature' }]);
            setCreateIssueLabelIds([]);

            await createLabelForCreateIssue();

            expect(api.createLabel).toHaveBeenCalledWith('team-1', { name: 'Feature' });
            expect(getCreateIssueLabelIds()).toContain('new-label');
        });
    });

    // CHT-1224: a fetch failure in toggleCreateIssueDropdown's labels branch
    // used to render this same "No labels available" markup, indistinguishable
    // from a team that has genuinely never created a label.
    describe('renderCreateIssueLabelDropdown', () => {
        let dropdown;

        beforeEach(() => {
            document.body.innerHTML = '<div class="inline-dropdown"></div>';
            dropdown = document.querySelector('.inline-dropdown');
        });

        it('shows "No labels available" for a genuinely empty, non-failed load', () => {
            getLabels.mockReturnValue([]);
            renderCreateIssueLabelDropdown(dropdown);
            expect(dropdown.innerHTML).toContain('No labels available');
            expect(dropdown.innerHTML).not.toContain("Couldn't load labels");
        });

        it('shows a distinct "Couldn\'t load labels" message when failed is true', () => {
            getLabels.mockReturnValue([]);
            renderCreateIssueLabelDropdown(dropdown, { failed: true });
            expect(dropdown.innerHTML).toContain("Couldn't load labels");
            expect(dropdown.innerHTML).not.toContain('No labels available');
            // PR #211 review finding 3: error-tinted, not just reworded
            expect(dropdown.innerHTML).toContain('dropdown-option-error');
        });

        it('does not error-tint the genuinely-empty case', () => {
            getLabels.mockReturnValue([]);
            renderCreateIssueLabelDropdown(dropdown);
            expect(dropdown.innerHTML).not.toContain('dropdown-option-error');
        });

        it('renders the labels list normally when labels exist, even if failed is true', () => {
            getLabels.mockReturnValue([{ id: 'l1', name: 'Bug', color: '#f00' }]);
            renderCreateIssueLabelDropdown(dropdown, { failed: true });
            expect(dropdown.innerHTML).toContain('Bug');
            expect(dropdown.innerHTML).not.toContain("Couldn't load labels");
        });
    });
});


describe('CHT-2149: dropdowns stay on screen, and the assignee picker can be searched', () => {
    const sized = (height, width = 220) => {
        const el = document.createElement('div');
        el.getBoundingClientRect = () => ({ width, height: el.style.maxHeight ? parseFloat(el.style.maxHeight) : height });
        return el;
    };

    beforeEach(() => {
        document.querySelectorAll('.inline-dropdown').forEach(d => d.remove());
        document.body.innerHTML = '';
        Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
        Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
    });

    it('opens below the anchor when it fits', () => {
        const el = sized(300);
        positionDropdown(el, { left: 100, right: 200, top: 50, bottom: 70 });
        expect(el.style.top).toBe('74px');
        expect(el.style.maxHeight).toBe('');
    });

    it('opens above only when it fits above', () => {
        const el = sized(300);
        positionDropdown(el, { left: 100, right: 200, top: 700, bottom: 720 });
        expect(el.style.top).toBe('396px');
        expect(el.style.maxHeight).toBe('');
    });

    it('a list too tall for either side goes on the roomier side, capped to scroll, never off-screen', () => {
        // Near the top: the old code flipped it above, to a negative top.
        const el = sized(1000);
        positionDropdown(el, { left: 100, right: 200, top: 120, bottom: 140 });
        expect(el.style.top).toBe('144px');
        expect(el.style.maxHeight).toBe(`${800 - 8 - 144}px`);

        const low = sized(1000);
        positionDropdown(low, { left: 100, right: 200, top: 600, bottom: 620 });
        expect(low.style.top).toBe('8px');
        expect(low.style.maxHeight).toBe(`${600 - 4 - 8}px`);
    });

    it('keeps to the right edge', () => {
        const el = sized(100, 300);
        positionDropdown(el, { left: 1200, right: 1260, top: 50, bottom: 70 });
        expect(el.style.left).toBe('960px');
    });

    async function openAssignee() {
        getAssigneeOptionList.mockReturnValue([
            { assignee: { id: 'u-1', name: 'Grove', email: 'grove@example.com' }, indent: false },
            { assignee: { id: 'u-2', name: 'Ada Lovelace', email: 'ada@example.com' }, indent: false },
        ]);
        await showInlineDropdown({
            preventDefault: vi.fn(),
            currentTarget: { getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }) },
        }, 'assignee', 'issue-1');
        return document.querySelector('.inline-dropdown');
    }

    it('focuses a search box, so typed letters never reach the page shortcuts', async () => {
        const dropdown = await openAssignee();
        const search = dropdown.querySelector('[data-dropdown-search]');
        expect(document.activeElement).toBe(search);
        expect(search.tagName).toBe('INPUT');
        // No number hints: no number key picks an assignee.
        expect(dropdown.querySelector('.dropdown-shortcut')).toBeNull();
    });

    it('typing filters by name or email, and says when nothing matches', async () => {
        const dropdown = await openAssignee();
        const visible = () => [...dropdown.querySelectorAll('.dropdown-option:not([hidden])')].map(o => o.dataset.value);
        filterDropdownOptions(dropdown, 'gro');
        expect(visible()).toEqual(['u-1']);
        filterDropdownOptions(dropdown, 'ada@');
        expect(visible()).toEqual(['u-2']);
        filterDropdownOptions(dropdown, 'unass');
        expect(visible()).toEqual(['__null__']);
        expect(dropdown.querySelector('[data-dropdown-no-match]').hidden).toBe(true);
        filterDropdownOptions(dropdown, 'zzz');
        expect(visible()).toEqual([]);
        expect(dropdown.querySelector('[data-dropdown-no-match]').hidden).toBe(false);
        filterDropdownOptions(dropdown, '');
        expect(visible()).toEqual(['__null__', 'u-1', 'u-2']);
    });

    it('Enter in the search box picks the first match; arrows move into the list', async () => {
        const dropdown = await openAssignee();
        const search = dropdown.querySelector('[data-dropdown-search]');
        search.value = 'ada';
        search.dispatchEvent(new Event('input'));
        const ada = dropdown.querySelector('.dropdown-option[data-value="u-2"]');
        const clicked = vi.fn();
        ada.addEventListener('click', clicked);
        search.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        expect(document.activeElement).toBe(ada);
        search.focus();
        search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        expect(clicked).toHaveBeenCalledTimes(1);
    });

    it('a letter typed on an option goes to the search box, not to the page shortcuts', async () => {
        const dropdown = await openAssignee();
        const search = dropdown.querySelector('[data-dropdown-search]');
        const pageShortcut = vi.fn();
        document.addEventListener('keydown', pageShortcut);
        try {
            const grove = dropdown.querySelector('.dropdown-option[data-value="u-1"]');
            grove.focus();
            const ev = new KeyboardEvent('keydown', { key: 'g', bubbles: true, cancelable: true });
            grove.dispatchEvent(ev);
            expect(pageShortcut).not.toHaveBeenCalled();
            expect(ev.defaultPrevented).toBe(true);
            expect(document.activeElement).toBe(search);
            expect(search.value).toBe('g');
            expect(dropdown.querySelector('.dropdown-option[data-value="u-2"]').hidden).toBe(true);
            // Space on an option still reaches it (activates the button).
            grove.focus();
            grove.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
            expect(document.activeElement).toBe(grove);
        } finally {
            document.removeEventListener('keydown', pageShortcut);
        }
    });

    it('a filtered-out option is really hidden: the CSS lets [hidden] win over display: flex', () => {
        // jsdom loads no CSS, so check the rule itself (PR #694 review: in
        // a browser, .dropdown-option's display: flex kept every row shown).
        const css = readFileSync(resolve(__dirname, '../static/css/style.css'), 'utf8');
        expect(css).toMatch(/\.inline-dropdown \[hidden\]\s*\{\s*display:\s*none !important;/);
    });

    it('matches handles, owners and accents, and "none" finds Unassigned', async () => {
        getAssigneeOptionList.mockReturnValue([
            { assignee: { id: 'u-3', name: 'Zoë Quinn', email: null, mention_handle: 'zq' }, indent: false },
            { assignee: { id: 'a-1', name: 'Scout', is_agent: true, parent_user_name: 'Ada Lovelace' }, indent: true },
        ]);
        await showInlineDropdown({
            preventDefault: vi.fn(),
            currentTarget: { getBoundingClientRect: () => ({ left: 100, right: 200, top: 50, bottom: 70 }) },
        }, 'assignee', 'issue-1');
        const dropdown = document.querySelector('.inline-dropdown');
        const visible = () => [...dropdown.querySelectorAll('.dropdown-option:not([hidden])')].map(o => o.dataset.value);
        filterDropdownOptions(dropdown, 'zoe');
        expect(visible()).toEqual(['u-3']);
        filterDropdownOptions(dropdown, 'zq');
        expect(visible()).toEqual(['u-3']);
        filterDropdownOptions(dropdown, '@zq');
        expect(visible()).toEqual(['u-3']);
        filterDropdownOptions(dropdown, 'lovelace');
        expect(visible()).toEqual(['a-1']);
        filterDropdownOptions(dropdown, 'none');
        expect(visible()).toEqual(['__null__']);
    });

    it('Enter picks nothing with an empty box, with a modifier, or while an IME composes', async () => {
        const dropdown = await openAssignee();
        const search = dropdown.querySelector('[data-dropdown-search]');
        const clicked = vi.fn();
        dropdown.querySelectorAll('.dropdown-option').forEach(o => o.addEventListener('click', clicked));
        const enter = (init) => search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, ...init }));
        enter({});
        search.value = 'ada';
        search.dispatchEvent(new Event('input'));
        enter({ isComposing: true });
        enter({ shiftKey: true });
        expect(clicked).not.toHaveBeenCalled();
        enter({});
        expect(clicked).toHaveBeenCalledTimes(1);
    });

    it('an AltGr character typed on an option still goes to the search box', async () => {
        const dropdown = await openAssignee();
        const search = dropdown.querySelector('[data-dropdown-search]');
        const grove = dropdown.querySelector('.dropdown-option[data-value="u-1"]');
        grove.focus();
        grove.dispatchEvent(new KeyboardEvent('keydown', { key: '@', ctrlKey: true, altKey: true, bubbles: true, cancelable: true }));
        expect(search.value).toBe('@');
        // Ctrl alone is a shortcut, not a character.
        grove.focus();
        grove.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', ctrlKey: true, bubbles: true, cancelable: true }));
        expect(search.value).toBe('@');
    });

    it('ArrowUp from the first option returns to the search box', async () => {
        const dropdown = await openAssignee();
        const search = dropdown.querySelector('[data-dropdown-search]');
        const first = dropdown.querySelector('.dropdown-option[data-action]');
        first.focus();
        first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
        expect(document.activeElement).toBe(search);
    });
});

describe('openAsyncDropdown (CHT-454)', () => {
    const rect = { left: 10, right: 60, top: 10, bottom: 30 };
    beforeEach(() => {
        vi.clearAllMocks();
        document.body.innerHTML = '';
    });

    it('opens at once with its loading text, then renders what load() gives and shows it', async () => {
        const dropdown = document.createElement('div');
        let resolve;
        const pending = openAsyncDropdown(dropdown, rect, {
            loadingText: 'Loading things...',
            load: () => new Promise(r => { resolve = r; }),
            render: (items) => { dropdown.innerHTML = items.map(i => `<button>${i}</button>`).join(''); },
        });
        expect(dropdown.isConnected).toBe(true);
        expect(dropdown.querySelector('.dropdown-header').textContent).toBe('Loading things...');
        expect(dropdown.classList.contains('dropdown-positioning')).toBe(true);
        expect(registerDropdownClickOutside).toHaveBeenCalledWith(dropdown, { multiSelect: false });

        resolve(['a', 'b']);
        expect(await pending).toBe(true);
        expect(dropdown.querySelectorAll('button')).toHaveLength(2);
        expect(dropdown.classList.contains('dropdown-positioning')).toBe(false);
    });

    it('passes multiSelect on to the click-outside handler', async () => {
        const dropdown = document.createElement('div');
        await openAsyncDropdown(dropdown, rect, { loadingText: 'x', multiSelect: true, load: async () => [], render: () => {} });
        expect(registerDropdownClickOutside).toHaveBeenCalledWith(dropdown, { multiSelect: true });
    });

    it('takes the dropdown off the page when load throws, and passes the error on', async () => {
        const dropdown = document.createElement('div');
        await expect(openAsyncDropdown(dropdown, rect, {
            loadingText: 'x', load: async () => { throw new Error('boom'); }, render: () => {},
        })).rejects.toThrow('boom');
        expect(dropdown.isConnected).toBe(false);
    });

    it('renders nothing and says so when the dropdown was closed during the fetch', async () => {
        const dropdown = document.createElement('div');
        const render = vi.fn();
        const shown = await openAsyncDropdown(dropdown, rect, {
            loadingText: 'x',
            load: async () => { dropdown.remove(); return ['a']; },
            render,
        });
        expect(shown).toBe(false);
        expect(render).not.toHaveBeenCalled();
    });
});

describe('placeDropdown (CHT-454)', () => {
    it('is hidden while it is measured, so it does not jump', () => {
        document.body.innerHTML = '';
        const dropdown = document.createElement('div');
        const hiddenWhenMeasured = [];
        dropdown.getBoundingClientRect = () => {
            hiddenWhenMeasured.push(dropdown.classList.contains('dropdown-positioning'));
            return { width: 100, height: 50 };
        };
        placeDropdown(dropdown, { left: 10, right: 60, top: 10, bottom: 30 });
        expect(hiddenWhenMeasured).toEqual([true]);
        expect(dropdown.classList.contains('dropdown-positioning')).toBe(false);
    });

    it('puts the dropdown on the page, placed and visible', () => {
        document.body.innerHTML = '';
        const dropdown = document.createElement('div');
        placeDropdown(dropdown, { left: 10, right: 60, top: 10, bottom: 30 });
        expect(dropdown.isConnected).toBe(true);
        expect(dropdown.style.top).not.toBe('');
        expect(dropdown.classList.contains('dropdown-positioning')).toBe(false);
    });
});

