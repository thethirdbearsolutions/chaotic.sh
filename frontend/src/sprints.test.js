/**
 * Tests for sprints.js module
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { served } from './sprint.fixture.js';

vi.mock('./api.js', () => ({
    api: {
        getCurrentSprint: vi.fn(),
        getSprints: vi.fn(),
        getSprint: vi.fn(),
        getIssues: vi.fn(),
        getSprintTransactions: vi.fn(),
        closeSprint: vi.fn(),
        updateSprint: vi.fn(),
        updateProject: vi.fn(),
        getLimboStatus: vi.fn(),
        getRituals: vi.fn(),
        getDocuments: vi.fn(),
    },
}));

vi.mock('./ui.js', () => ({
    showApiError: vi.fn(),
    showModal: vi.fn(),
    closeModal: vi.fn(),
    isModalOpen: vi.fn(() => true),
    showToast: vi.fn(),
}));

vi.mock('./projects.js', () => ({
    getProjects: vi.fn(() => []),
    getEstimateScaleHint: vi.fn(() => ''),
}));

vi.mock('./url-helpers.js', () => ({
    keepEntryProject: (s) => s,
    getProjectFromUrl: vi.fn(() => null),
    updateUrlWithProject: vi.fn(),
}));

vi.mock('./event-delegation.js', () => ({
    registerActions: vi.fn(),
}));

const mockNavigateTo = vi.fn();
const mockSaveScrollPosition = vi.fn();
vi.mock('./router.js', () => ({
    navigateTo: (...args) => mockNavigateTo(...args),
    saveScrollPosition: (...args) => mockSaveScrollPosition(...args),
}));

vi.mock('./gate-approvals.js', () => ({
    renderMarkdown: vi.fn(s => s || ''),
}));

vi.mock('./rituals-view.js', () => ({
    approveRitual: vi.fn(),
    completeGateRitual: vi.fn(),
}));

vi.mock('./issue-detail-view.js', () => ({
    viewIssue: vi.fn(),
}));

vi.mock('./documents.js', () => ({
    viewDocument: vi.fn(),
}));

vi.mock('./utils.js', () => ({
    formatTimeAgo: vi.fn(s => s || ''),
    escapeHtml: vi.fn(s => s || ''),
    escapeAttr: vi.fn(s => s || ''),
}));

import { setCurrentTeam, setState, getDetailNavContext, getSelectedSprintIndex } from './state.js';
import { api } from './api.js';
import { showModal, closeModal, isModalOpen, showToast, showApiError } from './ui.js';
import { registerActions } from './event-delegation.js';
import { getProjects } from './projects.js';
import {
    getSprints,
    setSprints,
    getSprintCache,
    getCurrentSprintDetail,
    getLimboStatus,
    loadSprints,
    renderSprints,
    viewSprint,
    viewSprintByPath,
    heldNote,
    showEditBudgetModal,
    handleUpdateBudget,
    followDefaultBudget,
    UNLIMITED_DEFAULT_WARNING,
    completeSprint,
    loadLimboStatus,
    showLimboDetailsModal,
    refreshOpenLimbo,
    ensureSprintCacheForIssues,
    invalidateSprintCache,
    updateSprintCacheForProject,
    getCachedCurrentSprintId,
    setCachedCurrentSprintId,
    clearCachedCurrentSprintIds,
} from './sprints.js';
import { forgetResults } from './last-result.js';

// Each test starts with no remembered view results (CHT-1973).
beforeEach(() => forgetResults());

// Actions registered at module import time — capture before vi.clearAllMocks wipes them
const sprintsActions = Object.assign({}, ...registerActions.mock.calls.map(c => c[0]));

beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = `
        <div id="modal-title"></div>
        <div id="modal-content"></div>
        <div id="sprints-list"></div>
        <div class="main-content"></div>
    `;
    window.navigateTo = vi.fn();
    window.viewIssue = vi.fn();
    window.viewDocument = vi.fn();
    window.renderMarkdown = vi.fn(s => s);
    setCurrentTeam({ id: 'team-1', name: 'Test Team' });
    // Reset module state
    setSprints([]);
    invalidateSprintCache();
});

describe('state getters/setters', () => {
    it('getSprints returns current sprints', () => {
        expect(getSprints()).toEqual([]);
        setSprints([{ id: 's1', name: 'Sprint 1' }]);
        expect(getSprints()).toEqual([{ id: 's1', name: 'Sprint 1' }]);
    });

    it('getSprintCache returns empty after invalidation', () => {
        invalidateSprintCache();
        expect(getSprintCache()).toEqual({});
    });

    it('getLimboStatus returns null initially', () => {
        expect(getLimboStatus()).toBeNull();
    });
});

describe('sprint cache', () => {
    it('updateSprintCacheForProject populates cache', () => {
        updateSprintCacheForProject('p1', [
            { id: 's1', name: 'Sprint 1' },
            { id: 's2', name: 'Sprint 2' },
        ]);
        const cache = getSprintCache();
        expect(cache['s1'].name).toBe('Sprint 1');
        expect(cache['s2'].name).toBe('Sprint 2');
    });

    it('ensureSprintCacheForIssues loads sprints for uncached projects', async () => {
        api.getSprints.mockResolvedValue([
            { id: 's1', name: 'Sprint 1' },
        ]);

        await ensureSprintCacheForIssues(['p1']);

        expect(api.getSprints).toHaveBeenCalledWith('p1');
        expect(getSprintCache()['s1'].name).toBe('Sprint 1');
    });

    it('ensureSprintCacheForIssues skips already loaded projects', async () => {
        updateSprintCacheForProject('p1', [{ id: 's1', name: 'Sprint 1' }]);

        await ensureSprintCacheForIssues(['p1']);

        expect(api.getSprints).not.toHaveBeenCalled();
    });

    it('invalidateSprintCache clears all cached data', () => {
        updateSprintCacheForProject('p1', [{ id: 's1' }]);
        invalidateSprintCache();
        expect(getSprintCache()).toEqual({});
    });
});

// CHT-1212: cached current (active) sprint id per project, so loadIssues()
// doesn't re-resolve "current" -> a sprint id on every call.
describe('current-sprint-id cache', () => {
    it('is undefined (not yet cached) before anything sets it', () => {
        expect(getCachedCurrentSprintId('p1')).toBeUndefined();
    });

    it('caches a resolved sprint id per project', () => {
        setCachedCurrentSprintId('p1', 's1');
        expect(getCachedCurrentSprintId('p1')).toBe('s1');
    });

    it('caches null (not undefined) when there is no active sprint, distinguishing "checked, none active" from "not yet checked"', () => {
        setCachedCurrentSprintId('p1', undefined);
        expect(getCachedCurrentSprintId('p1')).toBeNull();
    });

    it('keys the cache independently per project', () => {
        setCachedCurrentSprintId('p1', 's1');
        setCachedCurrentSprintId('p2', 's2');
        expect(getCachedCurrentSprintId('p1')).toBe('s1');
        expect(getCachedCurrentSprintId('p2')).toBe('s2');
    });

    it('invalidateSprintCache clears the current-sprint-id cache too', () => {
        setCachedCurrentSprintId('p1', 's1');
        invalidateSprintCache();
        expect(getCachedCurrentSprintId('p1')).toBeUndefined();
    });

    // CHT-1212 review: called from ws-handlers' handleSprint so remote
    // sprint changes invalidate this client's cache regardless of view
    it('clearCachedCurrentSprintIds drops all cached ids', () => {
        setCachedCurrentSprintId('p1', 's1');
        setCachedCurrentSprintId('p2', 's2');
        clearCachedCurrentSprintIds();
        expect(getCachedCurrentSprintId('p1')).toBeUndefined();
        expect(getCachedCurrentSprintId('p2')).toBeUndefined();
    });
});

describe('loadSprints', () => {
    it('loads sprints from API and renders', async () => {
        api.getCurrentSprint.mockResolvedValue({ id: 's1' });
        api.getSprints.mockResolvedValue([
            { id: 's1', name: 'Sprint 1', status: 'active' },
        ]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });

        setState('currentProject', 'p1');
        await loadSprints();

        expect(api.getCurrentSprint).toHaveBeenCalledWith('p1');
        expect(api.getSprints).toHaveBeenCalledWith('p1');
        expect(getSprints()).toHaveLength(1);
    });

    // CHT-1973: /current and the list went out in series on every visit.
    it('asks for /current and the list at once', async () => {
        api.getCurrentSprint.mockReturnValue(new Promise(() => {}));
        api.getSprints.mockReturnValue(new Promise(() => {}));
        setState('currentProject', 'p1');
        loadSprints();
        await Promise.resolve();
        expect(api.getCurrentSprint).toHaveBeenCalledWith('p1');
        expect(api.getSprints).toHaveBeenCalledWith('p1');
    });

    it('asks for the list again when the first had no active sprint', async () => {
        api.getCurrentSprint.mockResolvedValue({ id: 's1' });
        api.getSprints
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([{ id: 's1', name: 'Sprint 1', status: 'active' }]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });
        setState('currentProject', 'p1');
        await loadSprints();
        expect(api.getSprints).toHaveBeenCalledTimes(2);
        expect(getSprints()).toHaveLength(1);
    });

    it('paints the last sprints at once on entry, and only then', async () => {
        api.getCurrentSprint.mockResolvedValue({ id: 's1' });
        api.getSprints.mockResolvedValue([{ id: 's1', name: 'Cached sprint', status: 'active' }]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });
        setState('currentProject', 'p1');
        await loadSprints();

        api.getCurrentSprint.mockReturnValue(new Promise(() => {}));
        loadSprints({ fromMemory: true });
        const list = document.getElementById('sprints-list');
        expect(list.textContent).toContain('Cached sprint');
        expect(list.innerHTML).not.toContain('skeleton');

        // A reload after a change (sprint close) shows the skeleton, not
        // the sprints before the change.
        loadSprints();
        expect(list.textContent).not.toContain('Cached sprint');
    });

    it('resets the keyboard cursor on (re)load (CHT-1291 review)', async () => {
        setState('selectedSprintIndex', 7);
        setState('currentProject', null);
        await loadSprints();
        expect(getSelectedSprintIndex()).toBe(-1);
    });

    it('does nothing without project ID', async () => {
        setState('currentProject', null);
        await loadSprints();
        expect(api.getSprints).not.toHaveBeenCalled();
    });

    it('shows error toast on failure', async () => {
        api.getCurrentSprint.mockRejectedValue(new Error('network'));

        setState('currentProject', 'p1');
        await loadSprints();

        expect(showApiError).toHaveBeenCalledWith('load sprints', expect.objectContaining({ message: 'network' }));
    });

    // CHT-1224: the error copy said "try again" but shipped no button.
    it('renders a Retry cta on failure and wires it to reload sprints', async () => {
        api.getCurrentSprint.mockRejectedValue(new Error('network'));
        setState('currentProject', 'p1');

        await loadSprints();

        const html = document.getElementById('sprints-list').innerHTML;
        expect(html).toContain('data-action="retry-load-sprints"');
        // CHT-1224: error state visually distinguishable from empty state
        expect(html).toContain('empty-state-error');

        api.getCurrentSprint.mockResolvedValue({ id: 's1' });
        api.getSprints.mockResolvedValue([]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });
        await sprintsActions['retry-load-sprints']();
        expect(api.getSprints).toHaveBeenCalledWith('p1');
    });

    // CHT-1224 PR #211 review finding 2: loadSprints() now has a Retry button
    // AND an ambient project-switch subscriber — a Retry racing a project
    // switch must not paint the wrong project's sprints.
    describe('request sequencing (out-of-order responses)', () => {
        it('drops a slow response from a superseded loadSprints()', async () => {
            let resolveFirst;
            const firstRequest = new Promise((resolve) => { resolveFirst = resolve; });
            api.getCurrentSprint.mockResolvedValue({ id: 's-active' });
            api.getLimboStatus.mockResolvedValue({ in_limbo: false });

            setState('currentProject', 'p1');
            api.getSprints.mockImplementationOnce(() => firstRequest);
            const firstLoad = loadSprints(); // in flight, slow (e.g. a clicked Retry)

            setState('currentProject', 'p2');
            api.getSprints.mockImplementationOnce(() => Promise.resolve([
                { id: 's2', name: 'P2 Sprint', status: 'active', project_id: 'p2' },
            ]));
            await loadSprints(); // newer request resolves first

            expect(getSprints().map(s => s.id)).toEqual(['s2']);

            // The slow first request now resolves — must be dropped
            resolveFirst([{ id: 's1', name: 'P1 Sprint', status: 'active', project_id: 'p1' }]);
            await firstLoad;

            expect(getSprints().map(s => s.id)).toEqual(['s2']);
            expect(document.getElementById('sprints-list').innerHTML).toContain('P2 Sprint');
            expect(document.getElementById('sprints-list').innerHTML).not.toContain('P1 Sprint');
        });

        it('a stale failure does not paint the error card over fresher data', async () => {
            let rejectFirst;
            const firstRequest = new Promise((_resolve, reject) => { rejectFirst = reject; });
            api.getCurrentSprint.mockResolvedValue({ id: 's-active' });
            api.getLimboStatus.mockResolvedValue({ in_limbo: false });

            setState('currentProject', 'p1');
            api.getSprints.mockImplementationOnce(() => firstRequest);
            const firstLoad = loadSprints(); // in flight, will fail late

            setState('currentProject', 'p2');
            api.getSprints.mockImplementationOnce(() => Promise.resolve([
                { id: 's2', name: 'P2 Sprint', status: 'active', project_id: 'p2' },
            ]));
            await loadSprints();

            rejectFirst(new Error('slow network died'));
            await firstLoad;

            const html = document.getElementById('sprints-list').innerHTML;
            expect(html).toContain('P2 Sprint');
            expect(html).not.toContain('Failed to load sprints');
            expect(showApiError).not.toHaveBeenCalled();
        });
    });
});

describe('renderSprints', () => {
    it('renders active sprint with NOW label', () => {
        setSprints([
            served({ id: 's1', name: 'Current Sprint', status: 'active', budget: 20, points_spent: 10, project_id: 'p1' }),
        ]);
        renderSprints();

        const html = document.getElementById('sprints-list').innerHTML;
        expect(html).toContain('NOW');
        expect(html).toContain('Current Sprint');
        expect(html).toContain('10 / 20 points');
    });

    it('treats a budget of 0 as a real budget, in arrears once anything is spent (CHT-2035)', () => {
        setSprints([
            served({ id: 's1', name: 'Zero', status: 'active', budget: 0, points_spent: 1, project_id: 'p1' }),
            { id: 's2', name: 'Zero next', status: 'planned', budget: 0, project_id: 'p1' },
        ]);
        renderSprints();

        const html = document.getElementById('sprints-list').innerHTML;
        expect(html).toContain('1 / 0 points');
        expect(html).toContain('budget-arrears');
        expect(html).toContain('0 point budget');
        expect(html).not.toContain('No budget set');
    });

    it('still says No budget set for a null budget', () => {
        setSprints([
            served({ id: 's1', name: 'Open', status: 'active', budget: null, points_spent: 3, project_id: 'p1' }),
        ]);
        renderSprints();

        const html = document.getElementById('sprints-list').innerHTML;
        expect(html).toContain('No budget set');
        expect(html).not.toContain('budget-arrears');
    });

    it('renders planned sprint with NEXT label', () => {
        setSprints([
            { id: 's2', name: 'Next Sprint', status: 'planned', budget: 15, project_id: 'p1' },
        ]);
        renderSprints();

        const html = document.getElementById('sprints-list').innerHTML;
        expect(html).toContain('NEXT');
        expect(html).toContain('Next Sprint');
    });

    it('says whether the planned budget follows the project default (CHT-1701)', () => {
        setSprints([
            { id: 's2', name: 'Next Sprint', status: 'planned', budget: 15, budget_explicit: false, project_id: 'p1' },
        ]);
        renderSprints();
        expect(document.getElementById('sprints-list').innerHTML).toContain('follows project default');

        setSprints([
            { id: 's2', name: 'Next Sprint', status: 'planned', budget: 15, budget_explicit: true, project_id: 'p1' },
        ]);
        renderSprints();
        const html = document.getElementById('sprints-list').innerHTML;
        expect(html).toContain('set by hand');
        expect(html).not.toContain('follows project default');
    });

    it('omits the budget source when the server does not report it', () => {
        setSprints([
            { id: 's2', name: 'Next Sprint', status: 'planned', budget: 15, project_id: 'p1' },
        ]);
        renderSprints();
        const html = document.getElementById('sprints-list').innerHTML;
        expect(html).not.toContain('set by hand');
        expect(html).not.toContain('follows project default');
    });

    it('renders completed sprints in collapsed section', () => {
        setSprints([
            { id: 's3', name: 'Old Sprint', status: 'completed', points_spent: 18, budget: 20 },
        ]);
        renderSprints();

        const html = document.getElementById('sprints-list').innerHTML;
        expect(html).toContain('Completed Sprints (1)');
        expect(html).toContain('Old Sprint');
    });

    it('shows limbo badge when sprint is in limbo', () => {
        setSprints([
            served({ id: 's1', name: 'Limbo Sprint', status: 'active', limbo: true, budget: 20, points_spent: 5, project_id: 'p1' }),
        ]);
        renderSprints();

        const html = document.getElementById('sprints-list').innerHTML;
        expect(html).toContain('IN LIMBO');
        expect(html).toContain('sprint-limbo');
    });

    it('shows arrears badge when budget exceeded', () => {
        setSprints([
            served({ id: 's1', name: 'Over Budget', status: 'active', budget: 10, points_spent: 15, project_id: 'p1' }),
        ]);
        renderSprints();

        const html = document.getElementById('sprints-list').innerHTML;
        expect(html).toContain('IN ARREARS');
        expect(html).toContain('sprint-arrears');
    });

    it('shows empty state when no sprints', () => {
        setSprints([]);
        renderSprints();

        const html = document.getElementById('sprints-list').innerHTML;
        expect(html).toContain('No sprints yet');
    });
});


describe('viewSprint', () => {
    // CHT-2256: a claimed ticket shows its lease; an agent's ticket in
    // progress with none says so; the heading counts the held ones.
    it('shows each open ticket\'s claim lease', async () => {
        const soon = new Date(Date.now() + 45 * 60000 + 30000).toISOString();
        const agent = { id: 'a1', is_agent: true };
        api.getSprint.mockResolvedValue(served({ id: 's1', name: 'Sprint 1', status: 'active', budget: 20, points_spent: 0, project_id: 'p1' }));
        api.getIssues.mockResolvedValue([
            { id: 'i1', identifier: 'CHT-1', title: 'Held', status: 'in_progress', lease_expires_at: soon, assignee: agent },
            { id: 'i2', identifier: 'CHT-2', title: 'Unheld', status: 'in_progress', lease_expires_at: null, assignee: agent },
            { id: 'i3', identifier: 'CHT-3', title: 'Waiting', status: 'todo' },
            { id: 'i4', identifier: 'CHT-4', title: 'Early', status: 'in_review', claim_pending_review: true },
        ]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockResolvedValue([]);

        await viewSprint('s1');

        const rows = [...document.querySelectorAll('#sprint-detail-view .sprint-issue-row')];
        expect(rows[0].querySelector('.lease-held').textContent).toBe('45m left');
        expect(rows[1].querySelector('.lease-unheld')).not.toBeNull();
        expect(rows[2].querySelector('.lease-chip')).toBeNull();
        expect(rows.map(r => !!r.querySelector('.review-chip'))).toEqual([false, false, false, true]);
        expect(document.querySelector('#sprint-detail-view h3').textContent).toBe('Open Issues (4), 1 held');
    });

    it('says nothing about held tickets when none are', () => {
        expect(heldNote([])).toBe('');
        expect(heldNote([{ status: 'todo' }])).toBe('');
    });

    it('loads sprint details and renders detail view', async () => {
        api.getSprint.mockResolvedValue(served({
            id: 's1', name: 'Sprint 1', status: 'active',
            budget: 20, points_spent: 5, project_id: 'p1',
        }));
        api.getIssues.mockResolvedValue([
            { id: 'i1', identifier: 'CHT-1', title: 'Issue 1', status: 'todo', estimate: 3 },
        ]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockResolvedValue([]);

        await viewSprint('s1');

        const detailView = document.getElementById('sprint-detail-view');
        expect(detailView).toBeTruthy();
        expect(detailView.innerHTML).toContain('Sprint 1');
        expect(detailView.innerHTML).toContain('CHT-1');
    });

    // CHT-1762: a canceled issue is out of scope, so it leaves the
    // "points done" denominator, and it gets its own list instead of
    // vanishing from both the open and the completed one.
    it('leaves canceled issues out of the points scope and lists them separately', async () => {
        api.getSprint.mockResolvedValue(served({
            id: 's1', name: 'Sprint 1', status: 'active',
            budget: 20, points_spent: 13, project_id: 'p1',
        }));
        api.getIssues.mockResolvedValue([
            { id: 'i1', identifier: 'CHT-1', title: 'Open one', status: 'todo', estimate: 17 },
            { id: 'i2', identifier: 'CHT-2', title: 'Done one', status: 'done', estimate: 13 },
            { id: 'i3', identifier: 'CHT-3', title: 'Dropped one', status: 'canceled', estimate: 8 },
        ]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockResolvedValue([]);

        await viewSprint('s1');

        const view = document.getElementById('sprint-detail-view');
        const tiles = [...view.querySelectorAll('.stat-card')].map(t => t.textContent.replace(/\s+/g, ' ').trim());
        expect(tiles).toContain('13 / 30 Points done of scope 1 canceled not counted');
        expect(tiles.some(t => t.includes('13 / 38'))).toBe(false);
        expect(view.innerHTML).toContain('Canceled Issues (1)');
        expect(view.querySelector('.status-dot-canceled')).toBeTruthy();
    });

    it('omits the canceled list and note when nothing is canceled', async () => {
        api.getSprint.mockResolvedValue(served({ id: 's1', name: 'Sprint 1', status: 'active', budget: 20, points_spent: 0, project_id: 'p1' }));
        api.getIssues.mockResolvedValue([{ id: 'i1', identifier: 'CHT-1', title: 'Open one', status: 'todo', estimate: 3 }]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockResolvedValue([]);

        await viewSprint('s1');

        const view = document.getElementById('sprint-detail-view');
        expect(view.innerHTML).not.toContain('Canceled Issues');
        expect(view.innerHTML).not.toContain('canceled not counted');
    });

    it('the budget tile scrolls to the budget ledger (CHT-1762)', async () => {
        api.getSprint.mockResolvedValue(served({ id: 's1', name: 'Sprint 1', status: 'active', budget: 20, points_spent: 5, project_id: 'p1' }));
        api.getIssues.mockResolvedValue([]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockResolvedValue([]);

        await viewSprint('s1');

        const tile = document.querySelector('[data-action="scroll-to-budget-ledger"]');
        expect(tile.textContent).toContain('5 / 20 points');
        const ledger = document.getElementById('sprint-budget-ledger');
        ledger.scrollIntoView = vi.fn();
        sprintsActions['scroll-to-budget-ledger']();
        expect(ledger.scrollIntoView).toHaveBeenCalled();
    });

    it('shows error on sprint not found', async () => {
        api.getSprint.mockResolvedValue(null);

        await viewSprint('bad-id');

        expect(showToast).toHaveBeenCalledWith('Sprint not found', 'error');
        expect(mockNavigateTo).toHaveBeenCalledWith('sprints');
    });

    it('handles API error gracefully', async () => {
        api.getSprint.mockRejectedValue(new Error('fail'));

        await viewSprint('s1');

        expect(showToast).toHaveBeenCalledWith('Failed to load sprint', 'error');
    });

    // CHT-1224: sprints.js:271-272 — these used to be bare `.catch(() => [])`
    // with zero logging, so a failed fetch silently looked like "sprint has
    // no transactions/documents" instead of a real failure.
    it('logs (but still renders) when the sprint transactions fetch fails', async () => {
        const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        api.getSprint.mockResolvedValue({ id: 's1', name: 'Sprint 1', status: 'active', project_id: 'p1' });
        api.getIssues.mockResolvedValue([]);
        api.getSprintTransactions.mockRejectedValue(new Error('boom'));
        api.getDocuments.mockResolvedValue([]);

        await viewSprint('s1');

        expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to load sprint transactions:', expect.any(Error));
        expect(document.getElementById('sprint-detail-view').innerHTML).toContain('Sprint 1');
        consoleErrorSpy.mockRestore();
    });

    it('logs (but still renders) when the sprint documents fetch fails', async () => {
        const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        api.getSprint.mockResolvedValue({ id: 's1', name: 'Sprint 1', status: 'active', project_id: 'p1' });
        api.getIssues.mockResolvedValue([]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockRejectedValue(new Error('boom'));

        await viewSprint('s1');

        expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to load sprint documents:', expect.any(Error));
        expect(document.getElementById('sprint-detail-view').innerHTML).toContain('Sprint 1');
        consoleErrorSpy.mockRestore();
    });

    it('renders documents section when documents exist', async () => {
        api.getSprint.mockResolvedValue(served({
            id: 's1', name: 'Sprint 1', status: 'active',
            budget: 20, points_spent: 5, project_id: 'p1',
        }));
        api.getIssues.mockResolvedValue([]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockResolvedValue([
            { id: 'doc-1', title: 'Sprint Report', icon: '📝', created_at: '2026-01-01' },
            { id: 'doc-2', title: 'Retrospective', icon: '📄', created_at: '2026-01-02' },
        ]);

        await viewSprint('s1');

        const detailView = document.getElementById('sprint-detail-view');
        expect(detailView.innerHTML).toContain('Documents (2)');
        expect(detailView.innerHTML).toContain('Sprint Report');
        expect(detailView.innerHTML).toContain('Retrospective');
    });

    it('shows documents section with empty state when no documents', async () => {
        api.getSprint.mockResolvedValue(served({
            id: 's1', name: 'Sprint 1', status: 'active',
            budget: 20, points_spent: 5, project_id: 'p1',
        }));
        api.getIssues.mockResolvedValue([]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockResolvedValue([]);

        await viewSprint('s1');

        const detailView = document.getElementById('sprint-detail-view');
        expect(detailView.innerHTML).toContain('Documents (0)');
        expect(detailView.innerHTML).toContain('No documents yet');
        expect(detailView.innerHTML).toContain('Create a sprint document to get started');
        expect(detailView.innerHTML).toContain('empty-state');
        expect(detailView.innerHTML).toContain('+ New Document');
    });

    it('shows empty states for open and completed issues', async () => {
        api.getSprint.mockResolvedValue(served({
            id: 's1', name: 'Sprint 1', status: 'active',
            budget: 20, points_spent: 5, project_id: 'p1',
        }));
        api.getIssues.mockResolvedValue([]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockResolvedValue([]);

        await viewSprint('s1');

        const detailView = document.getElementById('sprint-detail-view');
        expect(detailView.innerHTML).toContain('No open issues');
        expect(detailView.innerHTML).toContain('All issues in this sprint are completed');
        expect(detailView.innerHTML).toContain('No completed issues');
        expect(detailView.innerHTML).toContain('Issues will appear here once marked done');
        expect(detailView.innerHTML).toContain('empty-state');
    });

    it('fetches documents with team and project context', async () => {
        api.getSprint.mockResolvedValue(served({
            id: 's1', name: 'Sprint 1', status: 'active',
            budget: 20, points_spent: 5, project_id: 'p1',
        }));
        api.getIssues.mockResolvedValue([]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockResolvedValue([]);

        await viewSprint('s1');

        expect(api.getDocuments).toHaveBeenCalledWith('team-1', 'p1', null, 's1');
    });

    it('handles document fetch failure gracefully', async () => {
        api.getSprint.mockResolvedValue(served({
            id: 's1', name: 'Sprint 1', status: 'active',
            budget: 20, points_spent: 5, project_id: 'p1',
        }));
        api.getIssues.mockResolvedValue([]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockRejectedValue(new Error('forbidden'));

        await viewSprint('s1');

        // Should still render with empty documents section
        const detailView = document.getElementById('sprint-detail-view');
        expect(detailView).toBeTruthy();
        expect(detailView.innerHTML).toContain('Sprint 1');
        expect(detailView.innerHTML).toContain('Documents (0)');
    });

    it('renders document icon from document data', async () => {
        api.getSprint.mockResolvedValue(served({
            id: 's1', name: 'Sprint 1', status: 'active',
            budget: 20, points_spent: 5, project_id: 'p1',
        }));
        api.getIssues.mockResolvedValue([]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockResolvedValue([
            { id: 'doc-1', title: 'My Doc', icon: '🎯', created_at: '2026-01-01' },
        ]);

        await viewSprint('s1');

        const detailView = document.getElementById('sprint-detail-view');
        expect(detailView.innerHTML).toContain('🎯');
    });

    it('uses default icon when document has no icon', async () => {
        api.getSprint.mockResolvedValue(served({
            id: 's1', name: 'Sprint 1', status: 'active',
            budget: 20, points_spent: 5, project_id: 'p1',
        }));
        api.getIssues.mockResolvedValue([]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockResolvedValue([
            { id: 'doc-1', title: 'No Icon Doc', created_at: '2026-01-01' },
        ]);

        await viewSprint('s1');

        const detailView = document.getElementById('sprint-detail-view');
        expect(detailView.innerHTML).toContain('📄');
    });

    it('skips document fetch when currentTeam is null', async () => {
        setCurrentTeam(null);
        api.getSprint.mockResolvedValue(served({
            id: 's1', name: 'Sprint 1', status: 'active',
            budget: 20, points_spent: 5, project_id: 'p1',
        }));
        api.getIssues.mockResolvedValue([]);
        api.getSprintTransactions.mockResolvedValue([]);

        await viewSprint('s1');

        expect(api.getDocuments).not.toHaveBeenCalled();
        const detailView = document.getElementById('sprint-detail-view');
        expect(detailView).toBeTruthy();
    });

    // CHT-1211 item 1: scroll position must be saved before pushState
    describe('scroll position', () => {
        beforeEach(() => {
            api.getSprint.mockResolvedValue(served({
                id: 's1', name: 'Sprint 1', status: 'active',
                budget: 20, points_spent: 5, project_id: 'p1',
            }));
            api.getIssues.mockResolvedValue([]);
            api.getSprintTransactions.mockResolvedValue([]);
            api.getDocuments.mockResolvedValue([]);
            mockSaveScrollPosition.mockClear();
        });

        it('saves scroll position when pushHistory is true (default)', async () => {
            await viewSprint('s1');
            expect(mockSaveScrollPosition).toHaveBeenCalled();
        });

        it('does not save scroll position when pushHistory=false', async () => {
            await viewSprint('s1', false);
            expect(mockSaveScrollPosition).not.toHaveBeenCalled();
        });
    });

    // CHT-1211 item 2: prev/next issue-detail nav context should reflect the
    // sprint's own issue list, not the Issues-view-only global array.
    describe('detail nav context', () => {
        it('sets the detail nav context to the sprint issue list', async () => {
            api.getSprint.mockResolvedValue(served({
                id: 's1', name: 'Sprint 1', status: 'active',
                budget: 20, points_spent: 5, project_id: 'p1',
            }));
            const sprintIssues = [
                { id: 'i1', identifier: 'CHT-1', title: 'One', status: 'todo' },
                { id: 'i2', identifier: 'CHT-2', title: 'Two', status: 'done' },
            ];
            api.getIssues.mockResolvedValue(sprintIssues);
            api.getSprintTransactions.mockResolvedValue([]);
            api.getDocuments.mockResolvedValue([]);

            await viewSprint('s1');

            expect(getDetailNavContext()).toEqual(sprintIssues);
        });

        // CHT-1211 review #2: a slow viewSprint() response landing after the
        // user navigated to a different view must not clobber that view's
        // fresher context.
        it('does not write the context when the user navigated to another view mid-fetch', async () => {
            setState('currentView', 'sprints');
            setState('detailNavContext', []);
            let resolveSprint;
            api.getSprint.mockImplementationOnce(() => new Promise((resolve) => { resolveSprint = resolve; }));
            const sprintIssues = [{ id: 'i1', identifier: 'CHT-1', title: 'One', status: 'todo' }];
            api.getIssues.mockResolvedValue(sprintIssues);
            api.getSprintTransactions.mockResolvedValue([]);
            api.getDocuments.mockResolvedValue([]);

            const load = viewSprint('s1'); // in flight, slow

            // User navigates to Issues; its loader writes the correct context
            const issuesList = [{ id: 'x1', identifier: 'CHT-9' }];
            setState('currentView', 'issues');
            setState('detailNavContext', issuesList);

            resolveSprint(served({ id: 's1', name: 'Sprint 1', status: 'active', budget: 20, points_spent: 5, project_id: 'p1' }));
            await load;

            expect(getDetailNavContext()).toEqual(issuesList);
        });
    });

    // CHT-1211 review #3: same monotonic-request-id protection as
    // loadIssues()/loadBoard() — rapid navigation between two sprints must
    // not let the slower, earlier response win.
    describe('request sequencing (out-of-order responses)', () => {
        it('drops a slow response from an earlier sprint navigation', async () => {
            let resolveFirst;
            const sprint1 = served({ id: 's1', name: 'Sprint 1', status: 'active', budget: 20, points_spent: 5, project_id: 'p1' });
            const sprint2 = served({ id: 's2', name: 'Sprint 2', status: 'planned', budget: 10, points_spent: 0, project_id: 'p1' });
            api.getIssues.mockResolvedValue([]);
            api.getSprintTransactions.mockResolvedValue([]);
            api.getDocuments.mockResolvedValue([]);

            api.getSprint.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }));
            const firstLoad = viewSprint('s1'); // in flight, slow

            api.getSprint.mockImplementationOnce(() => Promise.resolve(sprint2));
            await viewSprint('s2'); // resolves first (faster)

            expect(getCurrentSprintDetail()).toEqual(sprint2);

            // The slow first request now resolves — must be dropped, not
            // replace the sprint the user is now looking at.
            resolveFirst(sprint1);
            await firstLoad;

            expect(getCurrentSprintDetail()).toEqual(sprint2);
            expect(document.getElementById('sprint-detail-view').innerHTML).toContain('Sprint 2');
        });
    });
});

// CHT-1211 item 3/4: sprint detail 'Back' was hardcoded to 'sprints' instead
// of computing backView from getCurrentView(), like issue/epic detail do.
describe('sprint detail Back button', () => {
    beforeEach(() => {
        api.getSprint.mockResolvedValue(served({
            id: 's1', name: 'Sprint 1', status: 'active',
            budget: 20, points_spent: 5, project_id: 'p1',
        }));
        api.getIssues.mockResolvedValue([]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockResolvedValue([]);
    });

    afterEach(() => {
        setState('currentView', 'my-issues');
    });

    it('defaults to sprints when there is no current view', async () => {
        setState('currentView', null);
        await viewSprint('s1');

        const backBtn = document.querySelector('#sprint-detail-view [data-action="navigate-to"]');
        expect(backBtn.dataset.view).toBe('sprints');
    });

    it('returns to the view the sprint was opened from', async () => {
        setState('currentView', 'my-issues');
        await viewSprint('s1');

        const backBtn = document.querySelector('#sprint-detail-view [data-action="navigate-to"]');
        expect(backBtn.dataset.view).toBe('my-issues');
    });
});

describe('viewSprintByPath', () => {
    it('rejects invalid UUID format', async () => {
        await viewSprintByPath('not-a-uuid');

        expect(showToast).toHaveBeenCalledWith('Invalid sprint ID', 'error');
        expect(mockNavigateTo).toHaveBeenCalledWith('sprints', false);
    });

    it('accepts valid UUID', async () => {
        api.getSprint.mockResolvedValue(served({
            id: '12345678-1234-1234-1234-123456789abc', name: 'Sprint',
            status: 'active', budget: 20, points_spent: 0, project_id: 'p1',
        }));
        api.getIssues.mockResolvedValue([]);
        api.getSprintTransactions.mockResolvedValue([]);
        api.getDocuments.mockResolvedValue([]);

        await viewSprintByPath('12345678-1234-1234-1234-123456789abc');

        expect(api.getSprint).toHaveBeenCalledWith('12345678-1234-1234-1234-123456789abc');
    });
});

describe('showEditBudgetModal', () => {
    it('shows budget edit form', () => {
        showEditBudgetModal('s1', 'Sprint 1', 20, 'p1');

        expect(document.getElementById('modal-title').textContent).toBe('Edit Sprint: Sprint 1');
        expect(document.getElementById('sprint-budget')).toBeTruthy();
        expect(document.getElementById('sprint-budget').value).toBe('20');
        expect(showModal).toHaveBeenCalled();
    });

    it('handles null budget', () => {
        showEditBudgetModal('s1', 'Sprint 1', null, 'p1');

        expect(document.getElementById('sprint-budget').value).toBe('');
    });
});

describe('handleUpdateBudget', () => {
    beforeEach(() => {
        showEditBudgetModal('s1', 'Sprint 1', 20, 'p1');
    });

    it('updates budget for this sprint only', async () => {
        api.updateSprint.mockResolvedValue({});
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockResolvedValue([]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });

        document.getElementById('sprint-budget').value = '25';
        setState('currentProject', 'p1');

        const event = { preventDefault: vi.fn() };
        await handleUpdateBudget(event, 's1', 'p1');

        expect(api.updateSprint).toHaveBeenCalledWith('s1', { budget: 25, name: 'Sprint 1' });
        expect(closeModal).toHaveBeenCalled();
        expect(showToast).toHaveBeenCalledWith('Budget updated!', 'success');
    });

    it('passes null when budget is empty', async () => {
        api.updateSprint.mockResolvedValue({});
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockResolvedValue([]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });

        document.getElementById('sprint-budget').value = '';
        setState('currentProject', 'p1');

        const event = { preventDefault: vi.fn() };
        await handleUpdateBudget(event, 's1', 'p1');

        expect(api.updateSprint).toHaveBeenCalledWith('s1', { budget: null, name: 'Sprint 1' });
    });

    // CHT-1495: sending `budget` marks it set by hand, which stops a
    // planned sprint from following the project default.
    it('rename-only save does not send budget', async () => {
        api.updateSprint.mockResolvedValue({});
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockResolvedValue([]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });

        document.getElementById('sprint-name').value = 'Renamed';
        setState('currentProject', 'p1');

        await handleUpdateBudget({ preventDefault: vi.fn() }, 's1', 'p1');

        expect(api.updateSprint).toHaveBeenCalledTimes(1);
        expect(api.updateSprint).toHaveBeenCalledWith('s1', { name: 'Renamed' });
    });

    it('a budget of 0 opens as 0 and an unchanged save with the planned scope writes nothing (CHT-2035)', async () => {
        showEditBudgetModal('s1', 'Sprint 1', 0, 'p1');
        expect(document.getElementById('sprint-budget').value).toBe('0');
        api.updateSprint.mockClear();
        api.updateSprint.mockResolvedValue({});
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockResolvedValue([]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });
        setSprints([
            { id: 's1', name: 'Sprint 1', status: 'active', budget: 0, project_id: 'p1' },
            { id: 's2', name: 'Sprint 2', status: 'planned', budget: 0, project_id: 'p1' },
        ]);
        document.querySelector('input[name="budget-scope"][value="planned"]').checked = true;

        await handleUpdateBudget({ preventDefault: vi.fn() }, 's1', 'p1');

        // Copying 0 to planned sprints would be refused by the server: nothing is written.
        expect(api.updateSprint).not.toHaveBeenCalled();
        expect(showToast).toHaveBeenCalledWith(expect.stringContaining('budget of 0'), 'error');
    });

    it('planned scope still gives other planned sprints an unchanged budget, skipping those that have it (CHT-2035)', async () => {
        showEditBudgetModal('s1', 'Sprint 1', 20, 'p1');
        api.updateSprint.mockClear();
        api.updateSprint.mockResolvedValue({});
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockResolvedValue([]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });
        setSprints([
            { id: 's1', name: 'Sprint 1', status: 'active', budget: 20, project_id: 'p1' },
            { id: 's2', name: 'Sprint 2', status: 'planned', budget: 15, project_id: 'p1' },
            { id: 's3', name: 'Sprint 3', status: 'planned', budget: 20, project_id: 'p1' },
        ]);
        document.querySelector('input[name="budget-scope"][value="planned"]').checked = true;

        await handleUpdateBudget({ preventDefault: vi.fn() }, 's1', 'p1');

        expect(api.updateSprint).toHaveBeenCalledWith('s2', { budget: 20 });
        expect(api.updateSprint).not.toHaveBeenCalledWith('s3', expect.anything());
    });

    it('refuses to copy a budget of 0 to the project default, before saving anything (CHT-2035)', async () => {
        showEditBudgetModal('s1', 'Sprint 1', 0, 'p1');
        api.updateSprint.mockClear();
        api.updateProject.mockClear();
        document.getElementById('sprint-name').value = 'Renamed';
        document.querySelector('input[name="budget-scope"][value="default"]').checked = true;

        await handleUpdateBudget({ preventDefault: vi.fn() }, 's1', 'p1');

        expect(api.updateSprint).not.toHaveBeenCalled();
        expect(api.updateProject).not.toHaveBeenCalled();
        expect(showToast).toHaveBeenCalledWith(expect.stringContaining('budget of 0'), 'error');
    });

    it('unchanged unlimited budget is not sent', async () => {
        showEditBudgetModal('s1', 'Sprint 1', null, 'p1');
        api.updateSprint.mockResolvedValue({});
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockResolvedValue([]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });

        await handleUpdateBudget({ preventDefault: vi.fn() }, 's1', 'p1');

        expect(api.updateSprint).toHaveBeenCalledWith('s1', { name: 'Sprint 1' });
    });

    it('project default option does not patch planned sprints', async () => {
        setSprints([
            { id: 's1', status: 'active', name: 'Sprint 1' },
            { id: 's2', status: 'planned', name: 'Sprint 2' },
            { id: 's3', status: 'planned', name: 'Sprint 3' },
        ]);
        api.updateSprint.mockResolvedValue({});
        api.updateProject.mockResolvedValue({});
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockResolvedValue([]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });

        document.getElementById('sprint-budget').value = '32';
        document.querySelector('input[name="budget-scope"][value="default"]').checked = true;
        setState('currentProject', 'p1');

        await handleUpdateBudget({ preventDefault: vi.fn() }, 's1', 'p1');

        // The active sprint's own budget changed, so it is sent; the
        // planned sprints are left to follow the new default.
        expect(api.updateSprint).toHaveBeenCalledTimes(1);
        expect(api.updateSprint).toHaveBeenCalledWith('s1', { budget: 32, name: 'Sprint 1' });
        expect(api.updateProject).toHaveBeenCalledWith('p1', { default_sprint_budget: 32 });
    });

    it('project default option on a planned sprint does not pin it', async () => {
        showEditBudgetModal('s2', 'Sprint 2', 20, 'p1');
        setSprints([{ id: 's2', status: 'planned', name: 'Sprint 2', budget_explicit: false }]);
        api.updateSprint.mockResolvedValue({});
        api.updateProject.mockResolvedValue({});
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockResolvedValue([]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });

        document.getElementById('sprint-budget').value = '32';
        document.querySelector('input[name="budget-scope"][value="default"]').checked = true;
        setState('currentProject', 'p1');

        await handleUpdateBudget({ preventDefault: vi.fn() }, 's2', 'p1');

        expect(api.updateSprint).toHaveBeenCalledWith('s2', { name: 'Sprint 2' });
        expect(api.updateProject).toHaveBeenCalledWith('p1', { default_sprint_budget: 32 });
    });

    it('project default option still sends budget to a hand-set planned sprint', async () => {
        // Default 20, Next pinned at 13 by hand: setting 30 as the default
        // must not leave it at 13 (re-review R2).
        showEditBudgetModal('s2', 'Sprint 2', 13, 'p1');
        setSprints([{ id: 's2', status: 'planned', name: 'Sprint 2', budget_explicit: true }]);
        api.updateSprint.mockResolvedValue({});
        api.updateProject.mockResolvedValue({});
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockResolvedValue([]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });

        document.getElementById('sprint-budget').value = '30';
        document.querySelector('input[name="budget-scope"][value="default"]').checked = true;
        setState('currentProject', 'p1');

        await handleUpdateBudget({ preventDefault: vi.fn() }, 's2', 'p1');

        expect(api.updateSprint).toHaveBeenCalledWith('s2', { budget: 30, name: 'Sprint 2' });
        expect(api.updateProject).toHaveBeenCalledWith('p1', { default_sprint_budget: 30 });
    });

    it('planned option sets other planned sprints by hand', async () => {
        setSprints([
            { id: 's1', status: 'active', name: 'Sprint 1' },
            { id: 's2', status: 'planned', name: 'Sprint 2' },
        ]);
        api.updateSprint.mockResolvedValue({});
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockResolvedValue([]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });

        document.getElementById('sprint-budget').value = '30';
        document.querySelector('input[name="budget-scope"][value="planned"]').checked = true;

        await handleUpdateBudget({ preventDefault: vi.fn() }, 's1', 'p1');

        expect(api.updateSprint).toHaveBeenCalledWith('s1', { budget: 30, name: 'Sprint 1' });
        expect(api.updateSprint).toHaveBeenCalledWith('s2', { budget: 30 });
        expect(api.updateProject).not.toHaveBeenCalled();
    });

    it('shows error toast on failure', async () => {
        api.updateSprint.mockRejectedValue(new Error('forbidden'));

        document.getElementById('sprint-budget').value = '10';

        const event = { preventDefault: vi.fn() };
        await handleUpdateBudget(event, 's1', 'p1');

        expect(showApiError).toHaveBeenCalledWith('update budget', expect.objectContaining({ message: 'forbidden' }));
    });
});

describe('follow project default budget (CHT-1708)', () => {
    const planned = (extra) => ({ id: 's2', name: 'Next Sprint', status: 'planned', budget: 15, project_id: 'p1', ...extra });

    function mockReload(fetched) {
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockResolvedValue(fetched);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });
        setState('currentProject', 'p1');
    }

    let confirmSpy;
    beforeEach(() => {
        confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
        getProjects.mockReturnValue([{ id: 'p1', default_sprint_budget: 12 }]);
    });
    afterEach(() => {
        confirmSpy.mockRestore();
        getProjects.mockReturnValue([]);
    });

    it('shows the button on a planned sprint whose budget was set by hand', () => {
        setSprints([planned({ budget_explicit: true })]);
        renderSprints();
        const button = document.querySelector('[data-action="follow-default-budget"]');
        expect(button).not.toBeNull();
        expect(button.dataset.sprintId).toBe('s2');
        expect(button.textContent).toContain('Follow project default');
    });

    it('hides it when the budget already follows the default, or the server does not say', () => {
        for (const extra of [{ budget_explicit: false }, {}]) {
            setSprints([planned(extra)]);
            renderSprints();
            expect(document.querySelector('[data-action="follow-default-budget"]')).toBeNull();
        }
    });

    it('never shows it on the active sprint, even one set by hand', () => {
        setSprints([served({ id: 's1', name: 'Now', status: 'active', budget: 20, points_spent: 3, budget_explicit: true, project_id: 'p1' })]);
        renderSprints();
        expect(document.querySelector('[data-action="follow-default-budget"]')).toBeNull();
    });

    it('sends budget_follows_default, reloads, and names the old value', async () => {
        setSprints([planned({ budget_explicit: true })]);
        api.updateSprint.mockResolvedValue({ id: 's2', name: 'Next Sprint', budget: 12, budget_explicit: false });
        mockReload([planned({ budget: 12, budget_explicit: false })]);

        await followDefaultBudget('s2');

        expect(confirmSpy).not.toHaveBeenCalled();
        expect(api.updateSprint).toHaveBeenCalledWith('s2', { budget_follows_default: true });
        expect(api.getSprints).toHaveBeenCalled();
        expect(showToast).toHaveBeenCalledWith(
            "'Next Sprint' follows the project default budget again: 12 points (was 15 points).", 'success',
        );
        expect(showToast).not.toHaveBeenCalledWith(UNLIMITED_DEFAULT_WARNING, 'warning');
        expect(document.querySelector('[data-action="follow-default-budget"]')).toBeNull();
    });

    it('confirms first when the project default is unlimited, and warns after', async () => {
        getProjects.mockReturnValue([{ id: 'p1', default_sprint_budget: null }]);
        setSprints([planned({ budget_explicit: true })]);
        api.updateSprint.mockResolvedValue({ id: 's2', name: 'Next Sprint', budget: null, budget_explicit: false });
        mockReload([planned({ budget: null, budget_explicit: false })]);

        await followDefaultBudget('s2');

        expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining(UNLIMITED_DEFAULT_WARNING));
        expect(UNLIMITED_DEFAULT_WARNING).toContain('arrears will not apply');
        expect(showToast).toHaveBeenCalledWith(
            "'Next Sprint' follows the project default budget again: unlimited (was 15 points).", 'success',
        );
        expect(showToast).toHaveBeenCalledWith(UNLIMITED_DEFAULT_WARNING, 'warning');
    });

    it('sends nothing when the unlimited confirmation is declined', async () => {
        getProjects.mockReturnValue([{ id: 'p1', default_sprint_budget: null }]);
        confirmSpy.mockReturnValue(false);
        setSprints([planned({ budget_explicit: true })]);

        await followDefaultBudget('s2');

        expect(api.updateSprint).not.toHaveBeenCalled();
        expect(showToast).not.toHaveBeenCalled();
    });

    it('does not confirm when the project is not known on the client', async () => {
        getProjects.mockReturnValue([]);
        setSprints([planned({ budget_explicit: true })]);
        api.updateSprint.mockResolvedValue({ id: 's2', name: 'Next Sprint', budget: null });
        mockReload([]);

        await followDefaultBudget('s2');

        expect(confirmSpy).not.toHaveBeenCalled();
        expect(api.updateSprint).toHaveBeenCalled();
        // The after-the-fact warning still covers this case.
        expect(showToast).toHaveBeenCalledWith(UNLIMITED_DEFAULT_WARNING, 'warning');
    });

    it('reports an API error, re-enables the button, and reloads the stale card', async () => {
        setSprints([planned({ budget_explicit: true })]);
        const error = new Error('Only a planned sprint can follow the project default budget');
        api.updateSprint.mockRejectedValue(error);
        // Meanwhile the sprint was activated: the reload drops the NEXT card.
        mockReload([planned({ status: 'active', budget_explicit: true, points_spent: 0 })]);
        const button = document.createElement('button');

        await followDefaultBudget('s2', button);

        expect(showApiError).toHaveBeenCalledWith('reset budget to project default', error);
        expect(showToast).not.toHaveBeenCalled();
        expect(button.disabled).toBe(false);
        expect(api.getSprints).toHaveBeenCalled();
        expect(document.querySelector('[data-action="follow-default-budget"]')).toBeNull();
    });

    it('reports success with a refresh note when only the reload fails', async () => {
        setSprints([planned({ budget_explicit: true })]);
        api.updateSprint.mockResolvedValue({ id: 's2', name: 'Next Sprint', budget: 12 });
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockRejectedValue(new Error('network'));
        setState('currentProject', 'p1');

        await followDefaultBudget('s2');

        expect(showApiError).not.toHaveBeenCalledWith('reset budget to project default', expect.anything());
        expect(showToast).toHaveBeenCalledWith(
            "'Next Sprint' follows the project default budget again: 12 points (was 15 points). Refresh to see it.",
            'success',
        );
    });

    it('is wired to the follow-default-budget action', async () => {
        api.updateSprint.mockResolvedValue({ id: 's2', name: 'Next Sprint', budget: 12 });
        mockReload([]);
        const button = document.createElement('button');

        sprintsActions['follow-default-budget']({}, { sprintId: 's2' }, button);
        await vi.waitFor(() => expect(showToast).toHaveBeenCalled());

        expect(api.updateSprint).toHaveBeenCalledWith('s2', { budget_follows_default: true });
    });
});

describe('completeSprint', () => {
    beforeEach(() => {
        setState('currentProject', 'p1');
    });

    it('closes sprint and reloads', async () => {
        api.closeSprint.mockResolvedValue({ limbo: false });
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockResolvedValue([]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });

        await completeSprint('s1');

        expect(api.closeSprint).toHaveBeenCalledWith('s1');
        expect(showToast).toHaveBeenCalledWith('Sprint completed!', 'success');
    });

    it('shows limbo modal when sprint enters limbo', async () => {
        api.closeSprint.mockResolvedValue({ limbo: true, name: 'Sprint 1' });
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockResolvedValue([]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: true, pending_rituals: [] });

        await completeSprint('s1');

        expect(showModal).toHaveBeenCalled();
        expect(document.getElementById('modal-title').textContent).toBe('Sprint In Limbo');
    });

    it('shows error toast on failure', async () => {
        api.closeSprint.mockRejectedValue(new Error('cannot close'));

        await completeSprint('s1');

        expect(showApiError).toHaveBeenCalledWith('complete sprint', expect.objectContaining({ message: 'cannot close' }));
    });

    // CHT-1212: completing a sprint can change which sprint is "current"
    it('clears the cached current-sprint id so the next lookup re-resolves', async () => {
        setCachedCurrentSprintId('p1', 's1');
        api.closeSprint.mockResolvedValue({ limbo: false });
        api.getCurrentSprint.mockResolvedValue({});
        api.getSprints.mockResolvedValue([]);
        api.getLimboStatus.mockResolvedValue({ in_limbo: false });

        await completeSprint('s1');

        expect(getCachedCurrentSprintId('p1')).toBeUndefined();
    });
});

describe('loadLimboStatus', () => {
    it('loads limbo status and renders banner', async () => {
        setState('currentProject', 'p1');
        api.getLimboStatus.mockResolvedValue({
            in_limbo: true,
            pending_rituals: [{ id: 'r1', name: 'test' }],
        });

        await loadLimboStatus();

        expect(api.getLimboStatus).toHaveBeenCalledWith('p1');
        expect(getLimboStatus()).toBeTruthy();
        expect(getLimboStatus().in_limbo).toBe(true);
    });

    it('does nothing without project filter', async () => {
        setState('currentProject', null);

        await loadLimboStatus();

        expect(api.getLimboStatus).not.toHaveBeenCalled();
    });
});

describe('showLimboDetailsModal', () => {
    it('does nothing when no limbo status', async () => {
        // Reset limbo state by loading null status
        setState('currentProject', 'p1');
        api.getLimboStatus.mockResolvedValue(null);
        await loadLimboStatus();
        vi.clearAllMocks();

        showLimboDetailsModal();
        expect(showModal).not.toHaveBeenCalled();
    });

    it('shows modal when limbo status exists', async () => {
        setState('currentProject', 'p1');
        api.getLimboStatus.mockResolvedValue({
            in_limbo: true,
            pending_rituals: [
                { id: 'r1', name: 'run-tests', prompt: 'Run tests', approval_mode: 'auto' },
            ],
            completed_rituals: [],
        });

        await loadLimboStatus();
        showLimboDetailsModal();

        expect(showModal).toHaveBeenCalled();
        expect(document.getElementById('modal-title').textContent).toBe('Limbo Status');
        expect(document.getElementById('modal-content').innerHTML).toContain('run-tests');
    });

    it('says who is answering each ritual (CHT-2631)', async () => {
        setState('currentProject', 'p1');
        const ritual = { prompt: 'Well?', approval_mode: 'auto' };
        api.getLimboStatus.mockResolvedValue({
            in_limbo: true,
            pending_rituals: [
                { ...ritual, id: 'r1', name: 'retro', who_may_answer: 'anyone can', claim: { user_id: 'u1', user: { id: 'u1', name: 'Wren', is_agent: true } } },
                { ...ritual, id: 'r2', name: 'budget', claim: null },
                { ...ritual, id: 'r3', name: 'sign-off', claim: null, attestation: { note: 'Done.' } },
            ],
            completed_rituals: [],
        });
        await loadLimboStatus();
        showLimboDetailsModal();
        const [retro, budget, signOff] = document.querySelectorAll('.limbo-ritual-detail-item');
        expect(retro.textContent).toContain('Wren (agent) has it');
        expect(retro.querySelector('.badge').textContent).toBe('anyone');
        expect(retro.textContent).toContain('Anyone can');
        expect(budget.textContent).toContain('Nobody has it yet');
        expect(signOff.textContent).not.toContain('has it');
    });

    // PR #617 review I1: the limbo dialog's Complete says whether a note is required.
    it('marks a gate Complete with whether it needs a note', async () => {
        setState('currentProject', 'p1');
        api.getLimboStatus.mockResolvedValue({
            in_limbo: true,
            pending_rituals: [
                { id: 'g1', name: 'demo', prompt: 'Demo?', approval_mode: 'gate', note_required: true },
                { id: 'g2', name: 'quick', prompt: 'Quick?', approval_mode: 'gate', note_required: false },
            ],
            completed_rituals: [],
        });
        await loadLimboStatus();
        showLimboDetailsModal();
        const buttons = [...document.querySelectorAll('[data-action="complete-gate-ritual"]')];
        expect(buttons.map(b => b.dataset.ritualNoteRequired)).toEqual(['1', '']);
    });

    it('offers Complete, not Approve, on an answer to what is a gate now (CHT-2670)', async () => {
        setState('currentProject', 'p1');
        const answered = { prompt: 'Well?', attestation: { note: 'Done.', approved_at: null } };
        api.getLimboStatus.mockResolvedValue({
            in_limbo: true,
            pending_rituals: [
                { ...answered, id: 'g1', name: 'gate', approval_mode: 'gate' },
                { ...answered, id: 'r1', name: 'review', approval_mode: 'review' },
            ],
            completed_rituals: [],
        });
        await loadLimboStatus();
        showLimboDetailsModal();
        const offered = [...document.querySelectorAll('.limbo-ritual-detail-item')]
            .map(row => [...row.querySelectorAll('[data-action]')].map(b => b.dataset.action));
        expect(offered).toEqual([['complete-gate-ritual'], ['approve-ritual', 'approve-ritual-note']]);
    });
});

describe('refreshOpenLimbo (CHT-2668)', () => {
    const limbo = (claim, more = {}) => ({
        in_limbo: true, completed_rituals: [],
        pending_rituals: [{ id: 'r1', name: 'retro', prompt: 'Well?', approval_mode: 'gate', claim }], ...more,
    });
    const wren = { user_id: 'u1', user: { id: 'u1', name: 'Wren', is_agent: true } };

    beforeEach(async () => {
        setState('currentProject', 'p1');
        api.getLimboStatus.mockResolvedValue(limbo(null));
        await loadLimboStatus();
        showLimboDetailsModal();
        vi.clearAllMocks();
    });

    it('draws the open dialog again, without opening it again or moving the focus', async () => {
        document.querySelector('[data-action="complete-gate-ritual"]').focus();
        api.getLimboStatus.mockResolvedValue(limbo(wren));
        await refreshOpenLimbo();
        expect(document.querySelector('.limbo-details').textContent).toContain('Wren (agent) has it');
        expect(showModal).not.toHaveBeenCalled();
        expect(document.activeElement.dataset.action).toBe('complete-gate-ritual');
    });

    it('keeps the newest answer, whichever comes last', async () => {
        let first;
        api.getLimboStatus.mockReturnValueOnce(new Promise(resolve => { first = resolve; }));
        const older = refreshOpenLimbo();
        api.getLimboStatus.mockResolvedValue(limbo(wren));
        await refreshOpenLimbo();
        first(limbo(null));
        await older;
        expect(document.querySelector('.limbo-details').textContent).toContain('Wren (agent) has it');
    });

    it('keeps an answer it has when the next load fails', async () => {
        let first;
        api.getLimboStatus.mockReturnValueOnce(new Promise(resolve => { first = resolve; }));
        const older = refreshOpenLimbo();
        api.getLimboStatus.mockRejectedValueOnce(new Error('down'));
        await refreshOpenLimbo();
        first(limbo(wren));
        await older;
        expect(document.querySelector('.limbo-details').textContent).toContain('Wren (agent) has it');
    });

    it('waits for the newest load when an older one fails', async () => {
        api.getLimboStatus.mockRejectedValueOnce(new Error('down'));
        const older = loadLimboStatus();
        api.getLimboStatus.mockResolvedValue(limbo(null, { in_limbo: false, pending_rituals: [] }));
        loadLimboStatus();
        expect(await older).toBe(true);
        expect(getLimboStatus().in_limbo).toBe(false);
    });

    it('draws the "Sprint In Limbo" list from the newest answer, with one request each', async () => {
        document.getElementById('modal-content').innerHTML = '<div id="limbo-rituals-list"></div>';
        let first;
        api.getLimboStatus.mockReturnValueOnce(new Promise(resolve => { first = resolve; }));
        const older = refreshOpenLimbo();
        api.getLimboStatus.mockResolvedValue(limbo(wren));
        await refreshOpenLimbo();
        first(limbo(null));
        await older;
        expect(document.getElementById('limbo-rituals-list').textContent).toContain('Wren (agent) has it');
        expect(api.getLimboStatus).toHaveBeenCalledTimes(2);
    });

    it('asks for no second link when the answer has one', async () => {
        api.getLimboStatus.mockResolvedValue(limbo(null, { pending_rituals: [{ id: 'r1', name: 'retro', prompt: '', approval_mode: 'gate', artifact: 'url',
            attestation: { attested_by_name: 'Ada', artifact_ref: 'https://example.com/theirs', approved_at: null } }] }));
        await refreshOpenLimbo();
        expect(document.querySelector('[data-action="complete-gate-ritual"]').dataset.ritualArtifact).toBe('');
    });

    it('shows nothing of a project the page has left', async () => {
        document.getElementById('limbo-banner').remove();
        api.getLimboStatus.mockImplementationOnce(async () => {
            setState('currentProject', 'p2');
            return limbo(wren);
        });
        await refreshOpenLimbo();
        expect(document.getElementById('limbo-banner')).toBeNull();
        expect(document.querySelector('.limbo-details').textContent).not.toContain('Wren');
    });

    it('keeps the banner and its button, where a closed dialog gives the focus back', async () => {
        const button = document.querySelector('#limbo-banner button');
        api.getLimboStatus.mockResolvedValue(limbo(null, { pending_rituals: [] }));
        await refreshOpenLimbo();
        expect(document.querySelector('#limbo-banner button')).toBe(button);
        expect(document.getElementById('limbo-banner').textContent).toContain('0 ritual(s) pending');
    });

    it('asks nothing for a dialog that is closed', async () => {
        document.getElementById('limbo-banner').remove();
        isModalOpen.mockReturnValueOnce(false);
        await refreshOpenLimbo();
        expect(api.getLimboStatus).not.toHaveBeenCalled();
    });

    it('says when the limbo is over', async () => {
        api.getLimboStatus.mockResolvedValue(limbo(null, { in_limbo: false, pending_rituals: [] }));
        await refreshOpenLimbo();
        expect(document.querySelector('.limbo-details').textContent).toContain('the next sprint is open');
    });

    it('leaves another dialog alone, and reads nothing when no limbo is shown', async () => {
        document.getElementById('limbo-banner')?.remove();
        document.getElementById('modal-content').innerHTML = '<form>Half a note</form>';
        await refreshOpenLimbo();
        expect(api.getLimboStatus).not.toHaveBeenCalled();
        expect(document.getElementById('modal-content').textContent).toBe('Half a note');
    });
});


describe('describeSprintSpan / renderSprintBurndown (CHT-1366)', () => {
    let describeSprintSpan, renderSprintBurndown;
    beforeEach(async () => {
        ({ describeSprintSpan, renderSprintBurndown } = await import('./sprints.js'));
    });

    it('says nothing for a sprint that was never activated', () => {
        expect(describeSprintSpan({ activated_at: null, closed_at: null })).toBe('');
    });

    it('describes a closed sprint by the span it turned out to run', () => {
        const text = describeSprintSpan({ activated_at: '2026-09-01T10:00:00Z', closed_at: '2026-09-06T04:00:00Z' });
        expect(text).toMatch(/^activated .*, closed .* \(5 days\)$/);
    });

    it('describes an open sprint as days so far, never fewer than one', () => {
        const justNow = new Date(Date.now() - 60_000).toISOString();
        expect(describeSprintSpan({ activated_at: justNow, closed_at: null })).toMatch(/1 day so far$/);
    });

    it('renders a budget of 0 without NaN: full bar, in arrears once spent (CHT-2035)', () => {
        const spent = renderSprintBurndown(served({ budget: 0, points_spent: 1, limbo: false, activated_at: null }));
        expect(spent).not.toContain('NaN');
        expect(spent).toContain('width: 100%');
        expect(spent).toContain('in arrears by 1 pt');
        const empty = renderSprintBurndown(served({ budget: 0, points_spent: 0, limbo: false, activated_at: null }));
        expect(empty).not.toContain('NaN');
        expect(empty).toContain('width: 0%');
    });

    it('renders points against budget as a progress bar, not a chart', () => {
        const html = renderSprintBurndown(served({ budget: 13, points_spent: 12, limbo: false, activated_at: null }));
        expect(html).not.toContain('<svg');
        expect(html).toContain('role="progressbar"');
        expect(html).toContain('aria-valuenow="12"');
        expect(html).toContain('width: 92%');
        expect(html).toContain('1 of 13 pts remaining');
        expect(html).toContain('not yet activated');
    });

    it('caps the bar at 100% and names arrears', () => {
        const html = renderSprintBurndown(served({ budget: 10, points_spent: 12, limbo: false }));
        expect(html).toContain('width: 100%');
        expect(html).toContain('sprint-progress-fill arrears');
        expect(html).toContain('in arrears by 2 pts');
    });

    it('shows limbo as closed-and-waiting', () => {
        const html = renderSprintBurndown(served({ budget: 10, points_spent: 10, limbo: true }));
        expect(html).toContain('sprint-progress-fill limbo');
        expect(html).toContain('waiting on sprint rituals');
    });

    it('asks for a budget when there is none', () => {
        const html = renderSprintBurndown(served({ budget: null, points_spent: 0 }));
        expect(html).toContain('Set a sprint budget');
        expect(html).not.toContain('progressbar');
    });
});

// CHT-2027: the Dashboard's sprint rows are <button>s, which turn Enter into
// their own click; acting on the keydown too would open the sprint twice.
describe('view-sprint on a button', () => {
    it('acts on the click, not the keydown that precedes it', () => {
        const button = document.createElement('button');
        api.getSprint.mockReset();
        api.getSprint.mockReturnValue(new Promise(() => {}));
        sprintsActions['view-sprint']({ type: 'keydown', key: 'Enter' }, { sprintId: 's1', sprintUrl: '/sprint/s1' }, button);
        expect(api.getSprint).not.toHaveBeenCalled();
        sprintsActions['view-sprint']({ type: 'click' }, { sprintId: 's1', sprintUrl: '/sprint/s1' }, button);
        expect(api.getSprint).toHaveBeenCalledWith('s1');
    });
});
