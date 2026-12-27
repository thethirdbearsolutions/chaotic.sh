/**
 * Board module - Kanban board view functionality (CHT-665)
 * Extracted from app.js for testability
 */

import { principalAvatar, principalLabel } from './principal.js';
import { reviewChip } from './review-chip.js';
import { handleCloseFollowups } from './epic-prompt.js';
import { api } from './api.js';
import { showToast, showApiError } from './ui.js';
import { escapeHtml, escapeAttr, formatPriority, debounce, sanitizeColor } from './utils.js';
import { getPriorityIcon } from './issue-list.js';
import { getAssigneeById, onAssigneesChanged } from './assignees.js';
import { registerActions } from './event-delegation.js';
import { viewIssue } from './issue-detail-view.js';
import { getCurrentProject, getCurrentView, subscribe, getSelectedBoardIndex, setSelectedBoardIndex, setDetailNavContext } from './state.js';
import { renderEmptyState, EMPTY_ICONS } from './empty-states.js';
import { getProjects, formatEstimate, isOutOfScale } from './projects.js';
import { lastResult, rememberResult, resultKey, sameResult } from './last-result.js';
import { syncAllNavHrefs } from './router.js';

// Board status configuration
export const BOARD_STATUSES = [
    { key: 'backlog', label: 'Backlog' },
    { key: 'todo', label: 'Todo' },
    { key: 'in_progress', label: 'In Progress' },
    { key: 'in_review', label: 'In Review' },
    { key: 'done', label: 'Done' },
];

// Module state
let boardIssues = [];
// The team|project key boardIssues were loaded for (CHT-1973), so a
// re-render remembers them under their own key, not a newer project's.
let boardKey = null;
let draggingIssueId = null;
// Monotonic request id — lets loadBoard() drop a response from a superseded
// request (rapid project switches) instead of overwriting newer data with
// stale data (CHT-1211 item 7).
let loadBoardRequestId = 0;

// Which sprint the board shows (CHT-467): '' for every sprint, 'current' for
// the project's active one, or a sprint's id. Kept in the address as
// ?sprint=, the same parameter the Issues list uses, so a link opens the
// same board and switching to the List keeps it.
const SPRINT_PARAM = 'sprint';

/** The board's sprint choice, from the address. */
export function boardSprintChoice() {
    return new URLSearchParams(window.location.search).get(SPRINT_PARAM) || '';
}

function setBoardSprintChoice(value) {
    const url = new URL(window.location.href);
    if (value) url.searchParams.set(SPRINT_PARAM, value);
    else url.searchParams.delete(SPRINT_PARAM);
    if (url.href !== window.location.href) history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    syncAllNavHrefs(); // the List and sidebar links carry the choice
}

/**
 * Fill the sprint picker with the choices the Issues list's Sprint filter
 * offers, in its words: every sprint, none, the current one, then each
 * sprint. A choice the list doesn't hold (another project's sprint, or one
 * deleted) falls back to every sprint and leaves the address. Returns what
 * to show: { sprintId } for one sprint, { noSprint: true }, { none: true }
 * for the current sprint when none is active, or {} for every sprint.
 */
export function fillSprintPicker(select, sprints, choice) {
    const active = sprints.find(s => s.status === 'active');
    const option = (value, text) => `<option value="${escapeAttr(value)}">${escapeHtml(text)}</option>`;
    const label = (s) => s.status === 'active' ? ' (Active)' : s.status === 'completed' ? ' (Done)' : '';
    select.innerHTML = [
        option('', 'All Sprints'),
        option('no_sprint', 'No Sprint'),
        option('current', active ? `Current Sprint (${active.name})` : 'Current Sprint (none running)'),
        ...sprints.map(s => option(s.id, `${s.name}${label(s)}`)),
    ].join('');
    const known = ['', 'no_sprint', 'current'].includes(choice) || sprints.some(s => s.id === choice);
    const value = known ? choice : '';
    if (!known && window.location.pathname === '/board') setBoardSprintChoice('');
    select.value = value;
    select.hidden = false;
    if (value === 'current') return active ? { sprintId: active.id } : { none: true };
    if (value === 'no_sprint') return { noSprint: true };
    return value ? { sprintId: value } : {};
}

/**
 * Get current board issues
 * @returns {Array} Current board issues
 */
export function getBoardIssues() {
    return boardIssues;
}

/**
 * Set board issues
 * @param {Array} issues - Issues to set
 */
export function setBoardIssues(issues) {
    boardIssues = issues;
}

/**
 * Get currently dragging issue ID
 * @returns {string|null} Dragging issue ID or null
 */
export function getDraggingIssueId() {
    return draggingIssueId;
}

// React to project changes when board is active (CHT-1083)
subscribe((key) => {
    if (key !== 'currentProject') return;
    if (getCurrentView() !== 'board') return;
    loadBoard();
});

// Members or agents that load late or change live (CHT-2002): repaint the
// cards already shown, so their assignees appear. Not over a skeleton, an
// error or an empty state: the load in flight paints those.
onAssigneesChanged(() => {
    if (getCurrentView() !== 'board') return;
    const board = document.getElementById('kanban-board');
    if (!board?.querySelector('.kanban-card, .kanban-column-empty')) return;
    // Not mid-drag: replacing the dragged card's node can lose its
    // dragend (PR #680 review M4). The drop reloads the board anyway.
    if (draggingIssueId) return;
    renderBoard();
});

/**
 * Load board issues for the current project
 * @param {Object} [options]
 * @param {boolean} [options.fromMemory] - entering the view: paint what it
 *   showed last time for this team and project at once (CHT-1973). Off for
 *   a reload after a change, which would repaint the state before it.
 */
export async function loadBoard({ fromMemory = false } = {}) {
    // CHT-1215 (review finding 3): loadBoard() runs on view entry and
    // project switch, and its skeleton wipe below destroys the
    // .keyboard-selected card before renderBoard() can re-find it by id —
    // the stale index would then positionally clamp into the NEW project's
    // cards and Enter could open the wrong issue. Reset the cursor up
    // front, mirroring loadIssues()'s setSelectedIssueIndex(-1).
    setSelectedBoardIndex(-1);

    // Request-sequencing guard (CHT-1211 item 7): capture this call's id so
    // a response from an earlier, superseded loadBoard() (rapid project
    // switching) can be detected and dropped below.
    const requestId = ++loadBoardRequestId;

    const projectId = getCurrentProject();
    if (!projectId) {
        document.getElementById('board-sprint-filter')?.setAttribute('hidden', '');
        const board = document.getElementById('kanban-board');
        if (board) {
            // CHT-1226: distinguish "no project selected" from "zero
            // projects exist" the way issues-view.js already does — a
            // brand-new team otherwise gets the same generic copy as a team
            // that just hasn't picked a project yet, with no hint that
            // creating a project is the actual next step.
            board.innerHTML = getProjects().length === 0
                ? renderEmptyState({
                    icon: EMPTY_ICONS.projects,
                    heading: 'No projects yet',
                    description: 'Create a project first to add a board',
                    cta: { label: 'Create project', action: 'showCreateProjectModal' },
                })
                : renderEmptyState({
                    icon: EMPTY_ICONS.board,
                    heading: 'Select a project',
                    description: 'Board shows one project at a time. Pick one in the sidebar switcher, or press P.',
                });
        }
        return;
    }

    const board = document.getElementById('kanban-board');
    // A revisit paints the board it showed last time for this project at
    // once, and the request below refreshes it (CHT-1973).
    const key = `${resultKey()}|${boardSprintChoice()}`;
    const shown = fromMemory ? lastResult('board', key) : undefined;
    if (shown) {
        boardIssues = shown;
        boardKey = key;
        if (getCurrentView() === 'board') setDetailNavContext(boardIssues);
        renderBoard();
    } else if (board) {
        board.innerHTML = Array(4).fill(0).map(() => `
            <div class="kanban-column" style="opacity: 0.5;">
                <div class="kanban-column-header">
                    <div class="skeleton skeleton-title" style="width: 80px;"></div>
                </div>
                <div class="skeleton" style="height: 60px; border-radius: 6px; margin-bottom: 8px;"></div>
                <div class="skeleton" style="height: 60px; border-radius: 6px;"></div>
            </div>
        `).join('');
    }

    try {
        const choice = boardSprintChoice();
        const picker = document.getElementById('board-sprint-filter');
        // Which issues to ask for (CHT-467). Only "current" needs the sprint
        // list first; otherwise both requests go out together (CHT-1212's
        // reason: a live refresh shouldn't wait on two round trips).
        const ask = (sprintParam) => api.getIssues({ project_id: projectId, ...(sprintParam ? { sprint_id: sprintParam } : {}) });
        const sprintsLoaded = picker
            ? api.getSprints(projectId).catch((e) => { console.error('Failed to load sprints:', e); return null; })
            : Promise.resolve(null);
        const early = choice === 'current' ? null : ask(choice || null);
        early?.catch(() => {}); // awaited below when used; a dropped one mustn't warn
        const sprints = await sprintsLoaded;
        if (requestId !== loadBoardRequestId) return;
        let pick = {};
        if (picker && sprints) {
            pick = fillSprintPicker(picker, sprints, choice);
        } else if (picker) {
            // No sprint list: the board still shows, without the picker.
            picker.setAttribute('hidden', '');
            pick = choice && choice !== 'current' ? { sprintId: choice } : {};
        } else if (choice) {
            pick = choice === 'current' ? {} : { sprintId: choice };
        }
        if (pick.noSprint) pick = { sprintId: 'no_sprint' }; // the server reads it as "in no sprint"
        // The current sprint with none running shows nothing rather
        // than every sprint, and says why.
        if (pick.none) {
            boardIssues = [];
            boardKey = key;
            if (getCurrentView() === 'board') setDetailNavContext(boardIssues);
            if (board) board.innerHTML = renderEmptyState({
                icon: EMPTY_ICONS.board,
                heading: 'No sprint is running',
                description: 'This project has no active sprint. Pick another sprint above, or All Sprints.',
            });
            return;
        }
        // The early request asked for what the address said; if that turned
        // out unknown (fell back to every sprint), ask again.
        const issues = await (early && (pick.sprintId || null) === (choice || null) ? early : ask(pick.sprintId || null));
        if (requestId !== loadBoardRequestId) return; // a newer loadBoard() has since started — drop this stale response

        // Unchanged since the paint above: skip a second render.
        const unchanged = shown && sameResult(boardIssues, issues);
        boardIssues = issues;
        boardKey = key;
        rememberResult('board', key, issues);
        // Prev/next issue-detail nav context (CHT-1211 item 2) — issues
        // opened from the Board should page through the board's own list,
        // not the Issues-view-only global issues array. The request id only
        // orders loadBoard() against itself — also require that Board is
        // still the current view at response time, or a slow response
        // landing after the user navigated to another view would clobber
        // that view's fresher context (CHT-1211 review #2).
        if (getCurrentView() === 'board') {
            setDetailNavContext(boardIssues);
        }
        if (!unchanged) renderBoard();
    } catch (e) {
        if (requestId !== loadBoardRequestId) return;
        // CHT-1224: the copy said "try again" but shipped no button — add the
        // cta the helper already supports, wired to re-run loadBoard().
        if (board) board.innerHTML = renderEmptyState({ icon: EMPTY_ICONS.issues, heading: 'Failed to load board', description: 'Check your connection and try again', cta: { label: 'Retry', action: 'retry-load-board' }, variant: 'error' });
        showApiError('load board', e);
    }
}

/**
 * Debounced loadBoard() for WS-triggered refreshes (CHT-1225). ws-handlers.js
 * calls this instead of loadBoard() directly for issue created/updated/
 * deleted events -- a batch mutation (e.g. batch_update_issues) broadcasts
 * one 'issue' event per issue, and without coalescing, N events in quick
 * succession would fire N concurrent fetches. loadBoard()'s own request-id
 * guard only discards stale RESPONSES; this coalesces the CALLS themselves.
 */
export const scheduleBoardRefresh = debounce(() => loadBoard(), 200);

/**
 * Render the kanban board
 */
export function renderBoard() {
    const board = document.getElementById('kanban-board');
    if (!board) return;

    // CHT-1215: capture the currently keyboard-selected card's id before the
    // rebuild below replaces the DOM — same fix as issue-list.js's
    // renderIssues(). Covers in-place re-renders (drag/drop reorders and
    // remote-event re-render calls); full reloads go through loadBoard(),
    // which resets the cursor instead (review finding 3).
    const selectedCardId = board.querySelector('.kanban-card.keyboard-selected')?.dataset.id;
    // A drag or a live update re-renders in place: what shows now is what
    // a revisit should paint (CHT-1973).
    if (boardKey) rememberResult('board', boardKey, boardIssues);

    board.innerHTML = BOARD_STATUSES.map(status => {
        const columnIssues = boardIssues.filter(i => i.status === status.key);
        return `
            <div class="kanban-column" data-action="board-column" data-status="${status.key}">
                <div class="kanban-column-header">
                    <div class="kanban-column-title">
                        <span class="status-dot status-dot-${status.key}"></span>
                        ${status.label}
                    </div>
                    <span class="kanban-column-count">${columnIssues.length}</span>
                </div>
                <div class="kanban-column-content">
                    ${columnIssues.length === 0 ? `
                        <div class="kanban-column-empty">No issues</div>
                    ` : columnIssues.map(renderBoardCard).join('')}
                </div>
            </div>
        `;
    }).join('');

    reapplyKeyboardSelection(selectedCardId);
}

/**
 * One board card, carrying the same data as an issue-list row (CHT-1766):
 * identifier and assignee on top, the title, then the list's priority
 * icon, the estimate and up to two labels.
 * @param {Object} issue
 * @returns {string} HTML string
 */
export function renderBoardCard(issue) {
    const assignee = issue.assignee_id ? getAssigneeById(issue.assignee_id) : null;
    const assigneeName = assignee ? principalLabel(assignee, { fallback: 'User' }) : null;
    const estimate = issue.estimate != null ? formatEstimate(issue.estimate, issue.project_id) : '';
    const outOfScale = isOutOfScale(issue.estimate, issue.project_id);
    const labels = (issue.labels || []).slice(0, 2);
    return `
        <div class="kanban-card" draggable="true" data-action="board-card" data-id="${escapeAttr(issue.id)}" data-identifier="${escapeAttr(issue.identifier)}">
            <div class="kanban-card-top">
                <span class="kanban-card-identifier">${escapeHtml(issue.identifier)}</span>
                ${assigneeName ? `<span class="kanban-card-assignee" title="${escapeAttr(assigneeName)}">${principalAvatar(assignee)}</span>` : ''}
            </div>
            <div class="kanban-card-title">${escapeHtml(issue.title)}</div>
            <div class="kanban-card-meta">
                <span class="kanban-card-priority" title="Priority: ${escapeAttr(formatPriority(issue.priority))}">${getPriorityIcon(issue.priority)}</span>
                ${estimate ? `<span class="estimate-badge${outOfScale ? ' out-of-scale' : ''}"${outOfScale ? ' title="Estimate outside current scale"' : ''}>${escapeHtml(estimate)}</span>` : ''}
                ${labels.map(label => `<span class="issue-label" title="${escapeAttr(label.name)}" style="background: ${sanitizeColor(label.color)}20; color: ${sanitizeColor(label.color)}">${escapeHtml(label.name)}</span>`).join('')}
                ${reviewChip(issue)}
            </div>
        </div>
    `;
}

/**
 * Re-apply the j/k keyboard-selection highlight after renderBoard() rebuilds
 * the board's innerHTML from scratch (CHT-1215) — see issue-list.js's
 * reapplyKeyboardSelection() for the same fix on the Issues list.
 * @param {string|undefined} selectedCardId - id of the card that had
 *   .keyboard-selected before the rebuild, if any
 */
function reapplyKeyboardSelection(selectedCardId) {
    const prevIndex = getSelectedBoardIndex();
    if (prevIndex < 0) return;

    const cards = document.querySelectorAll('#kanban-board .kanban-card');
    if (cards.length === 0) {
        setSelectedBoardIndex(-1);
        return;
    }

    let newIndex = selectedCardId
        ? Array.prototype.findIndex.call(cards, (card) => card.dataset.id === selectedCardId)
        : -1;
    if (newIndex < 0) {
        newIndex = Math.min(prevIndex, cards.length - 1);
    }

    setSelectedBoardIndex(newIndex);
    cards[newIndex].classList.add('keyboard-selected');
}

// Drag and drop handlers for Kanban
export function handleDragStart(e, target) {
    e.dataTransfer.setData('text/plain', target.dataset.id);
    draggingIssueId = target.dataset.id;
    target.classList.add('dragging');
}

export function handleDragEnd(e, target) {
    target.classList.remove('dragging');
    draggingIssueId = null;
}

// CHT-1226: intra-column drag-to-reorder was cosmetic only -- Issue has no
// persisted order/position field (no `order`-like column on
// backend/app/oxyde_models/issue.py), so a same-column drop reordered the
// in-memory boardIssues array and re-rendered (looked like it worked), but
// nothing was ever sent to the API; any reload/project-switch discarded the
// manual arrangement. Adding real persistence would mean a new model field
// + migration + service/API plumbing + a default backend sort order for
// board fetches -- disproportionate to this item next to the rest of this
// pass. Per the ticket's own escape hatch, same-column drag targets are
// disabled instead (below) so the UI stops promising an ordering it can't
// keep; cross-column drags (the persisted, real feature: status) are
// unaffected.

/**
 * True if dropping `draggingIssueId` onto something with `targetStatus`
 * would be a same-column, no-op drop (CHT-1226 — see note above).
 */
function isSameColumnDrag(targetStatus) {
    const dragged = boardIssues.find(i => i.id === draggingIssueId);
    return !!dragged && dragged.status === targetStatus;
}

export function handleDragOver(e, target) {
    e.preventDefault();
    if (isSameColumnDrag(target.dataset.status)) return;
    target.classList.add('drag-over');
}

export function handleDragLeave(e, target) {
    target.classList.remove('drag-over');
}

export function handleCardDragOver(e, target) {
    e.preventDefault();
    const targetIssue = boardIssues.find(i => i.id === target.dataset.id);
    if (targetIssue && isSameColumnDrag(targetIssue.status)) return;
    target.classList.add('drag-over');
}

export function handleCardDragLeave(e, target) {
    target.classList.remove('drag-over');
}

export async function handleDrop(e, target) {
    e.preventDefault();
    target.classList.remove('drag-over');

    const issueId = e.dataTransfer.getData('text/plain');
    const newStatus = target.dataset.status;

    // Find the issue
    const issue = boardIssues.find(i => i.id === issueId);
    if (!issue) return;

    const oldStatus = issue.status;
    // Same-column drop is a no-op (CHT-1226 — see note above): there is no
    // persisted order to write, so don't pretend to reorder.
    if (oldStatus === newStatus) return;

    issue.status = newStatus;
    renderBoard();

    // Optimistic update
    try {
        const updated = await api.updateIssue(issueId, { status: newStatus });
        showToast('Status updated', 'success');
        handleCloseFollowups(updated);
    } catch (e) {
        // Revert on error
        issue.status = oldStatus;
        renderBoard();
        showApiError('update status', e);
    }
}

export async function handleCardDrop(e, target) {
    e.preventDefault();
    target.classList.remove('drag-over');

    const issueId = draggingIssueId || e.dataTransfer.getData('text/plain');
    const targetId = target.dataset.id;
    if (!issueId || !targetId || issueId === targetId) return;

    const column = target.closest('.kanban-column');
    const newStatus = column?.dataset.status;
    if (!newStatus) return;

    const issue = boardIssues.find(i => i.id === issueId);
    if (!issue) return;

    const oldStatus = issue.status;
    // Same-column drop-on-card is a no-op — see handleDrop above.
    if (oldStatus === newStatus) return;

    issue.status = newStatus;
    renderBoard();

    try {
        const updated = await api.updateIssue(issueId, { status: newStatus });
        showToast('Status updated', 'success');
        handleCloseFollowups(updated);
    } catch (e) {
        issue.status = oldStatus;
        renderBoard();
        showApiError('update status', e);
    }
}

// Register delegated event handlers for board actions
registerActions({
    'board-sprint-change': (event, data, target) => {
        if (event.type !== 'change') return;
        setBoardSprintChoice(target.value);
        loadBoard();
    },
    'board-card': (event, data, target) => {
        if (event.type === 'click') {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1) {
                window.open(`/issue/${encodeURIComponent(data.identifier)}`, '_blank');
            } else {
                event.preventDefault();
                viewIssue(data.id);
            }
        } else if (event.type === 'dragstart') {
            handleDragStart(event, target);
        } else if (event.type === 'dragend') {
            handleDragEnd(event, target);
        } else if (event.type === 'dragover') {
            handleCardDragOver(event, target);
        } else if (event.type === 'dragleave') {
            handleCardDragLeave(event, target);
        } else if (event.type === 'drop') {
            handleCardDrop(event, target);
        }
    },
    'board-column': (event, data, target) => {
        if (event.type === 'dragover') {
            handleDragOver(event, target);
        } else if (event.type === 'dragleave') {
            handleDragLeave(event, target);
        } else if (event.type === 'drop') {
            handleDrop(event, target);
        }
    },
    'retry-load-board': () => loadBoard(),
});
