/**
 * Epic detail view module: the epic-wide picture (CHT-855, CHT-2097).
 */

import {
    getActivityIcon,
    formatActivityActor,
    formatActivityText,
    renderDescriptionSection,
    editDescription,
    clickIsForReading,
    viewIssue,
} from './issue-detail-view.js';
import { api } from './api.js';
import { getCurrentView, getCurrentTeam } from './state.js';
import { showApiError, showToast } from './ui.js';
import { navigateTo, saveScrollPosition } from './router.js';
import { getProjects, followDetailProject } from './projects.js';
import { formatTimeAgo, escapeHtml, escapeAttr } from './utils.js';
import { renderIssueRow } from './issue-list.js';
import { renderStateRows, renderLabelsRow, renderEstimateRow } from './issue-fields.js';
import { fieldShown } from './hidden-fields.js';
import { placeSidebar, shortenDescription } from './detail-sidebar.js';
import { setInlineEditHolder, isInlineDropdownOpen, withEditsInFlight } from './inline-dropdown.js';
import { renderEmptyState, EMPTY_ICONS } from './empty-states.js';
import { registerActions } from './event-delegation.js';
import { getCurrentEpics, renderSprintStrip } from './epics.js';
import { mountInboxSurface } from './inbox.js';
import { viewDocument } from './documents.js';

/**
 * View epic by path (identifier or ID)
 * @param {string} identifier - Epic identifier or ID
 */
export async function viewEpicByPath(identifier) {
    try {
        let issue;
        if (identifier.includes('-')) {
            issue = await api.getIssueByIdentifier(identifier);
        } else {
            issue = await api.getIssue(identifier);
        }
        if (issue) {
            if (issue.issue_type !== 'epic') {
                // Not an epic — redirect to issue detail view
                viewIssue(issue.id, false);
                return;
            }
            await viewEpic(issue.id, false, { pathRef: identifier });
        } else {
            navigateTo('epics', false);
        }
    } catch {
        navigateTo('epics', false);
    }
}

/**
 * View epic detail: the epic-wide picture (CHT-2097). What waits on you
 * (as Inbox rows), the docs across the tree, its tickets by status at
 * any depth, sub-epics, what closed in each sprint, and activity across
 * all of it. The epic's own fields and description are changed here
 * (CHT-1765); its comments, type and sprint are on the ticket page.
 * @param {string} epicId - Epic ID
 * @param {boolean} pushHistory - Whether to push to browser history
 * @param {{focus?: string|null, pathRef?: string|null}} [options] pathRef:
 *   the ref the address names the epic by, when opened from it (CHT-2158)
 */
export async function viewEpic(epicId, pushHistory = true, { focus = null, pathRef = null } = {}) {
    try {
        // Record the list's scroll position synchronously, before any await,
        // so a slow fetch can't capture a position the user has since
        // scrolled away from (CHT-1211 item 1; ordering standardized across
        // all four detail entry points per review #4).
        if (pushHistory) saveScrollPosition();

        const epic = await api.getIssue(epicId);
        // Validate this is actually an epic
        if (epic.issue_type !== 'epic') {
            viewIssue(epicId, pushHistory);
            return;
        }
        const { overview, progress, inbox } = await loadEpicPage(epic);

        // Update URL
        if (pushHistory) {
            history.pushState({ epicId, view: getCurrentView() }, '', `/epic/${epic.identifier}`);
        }

        document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
        const detailView = document.getElementById('epic-detail-view');
        detailView.classList.remove('hidden');
        // The switcher shows the epic's project (CHT-2158).
        followDetailProject(epic.project_id, { kind: 'epic', refs: [epic.identifier, epic.id, pathRef] });

        const state = { epic, overview, progress, inbox: inbox || [] };
        detailView._epicState = state;
        // An editor left open here before you went elsewhere: its text is a
        // draft now, and what it was opened on may be old.
        detailView.querySelector('.description-inline-editor')?.remove();
        drawEpicPage(detailView);
        holdSubIssues(detailView, state);
        wireEpicPage(detailView);
        if (focus) document.getElementById(focus)?.scrollIntoView({ block: 'start' });
    } catch (e) {
        showApiError('load epic', e);
    }
}

/** What the epic page shows besides the epic row itself. */
async function loadEpicPage(epic) {
    const teamId = getCurrentTeam()?.id;
    const [overview, progress, inbox] = await Promise.all([
        api.getEpicOverview(epic.id),
        api.getProjectEpicProgress(epic.project_id).catch(() => null),
        teamId
            ? api.getInbox(teamId, { kinds: TICKET_DECISION_KINDS, includeArchived: true, limit: 200 }).catch(() => [])
            : Promise.resolve([]),
    ]);
    return { overview, progress, inbox };
}

/**
 * The epic page on screen, or null (CHT-1490): its epic id, and the ids of
 * every issue and document it shows, so a websocket event about any of
 * them can refresh it. Checks what is visible, like openDetailIssueId()
 * in ws-handlers.js: the view is hidden, not torn down, when you leave.
 */
export function openEpicTree() {
    const view = document.getElementById('epic-detail-view');
    const state = view?._epicState;
    if (!view || view.classList.contains('hidden') || !state) return null;
    const ids = new Set([state.epic.id]);
    for (const t of state.overview.tickets || []) ids.add(t.id);
    for (const i of state.overview.issues || []) ids.add(i.id);
    const documentIds = new Set((state.overview.documents || []).map(d => d.id));
    return { epicId: state.epic.id, ids, documentIds };
}

/**
 * Something on the page a redraw would throw away: an open inline
 * dropdown (status, assignee...), or focus in a field.
 */
function epicRefreshBlocker(view) {
    if (isInlineDropdownOpen()) return true;
    // An approval row you opened would close (PR #588 review 2), and an
    // older-activity page in flight would land in a detached list (3).
    // Nor under an open description editor: its Save compares with the
    // server's text itself.
    if (view.querySelector('.inbox-row-expanded, [data-epic-more-activity]:disabled, .description-inline-editor')) return true;
    const active = document.activeElement;
    return !!active && view.contains(active) && active.matches('input, textarea, select, [contenteditable="true"]');
}

/**
 * Redraw the open epic page from the server after a remote change
 * (CHT-1490), keeping its scroll. Never navigates: a refresh for an epic
 * the user has since left, or that resolves after they left, draws
 * nothing. Errors are logged, not toasted: nobody asked for this load.
 * @returns {Promise<'rendered'|'dropped'|'retry'|'failed'>} 'retry' when
 *   a dropdown, open section or focused field held it off.
 */
export async function refreshEpic(epicId) {
    const view = document.getElementById('epic-detail-view');
    if (openEpicTree()?.epicId !== epicId) return 'dropped';
    if (epicRefreshBlocker(view)) return 'retry';
    const shownState = view._epicState;
    let epic, page;
    try {
        epic = await api.getIssue(epicId);
        if (epic.issue_type !== 'epic') return 'dropped';
        page = await loadEpicPage(epic);
    } catch (e) {
        console.error('Failed to refresh epic:', e);
        return 'failed';
    }
    // Left, switched epics, or a navigation drew it again meanwhile.
    if (openEpicTree()?.epicId !== epicId || view._epicState !== shownState) return 'dropped';
    if (epicRefreshBlocker(view)) return 'retry';
    const pageY = window.scrollY;
    // An edit still on its way keeps the value you picked.
    const state = { epic: withEditsInFlight(epic), ...page, inbox: page.inbox || [] };
    view._epicState = state;
    drawEpicPage(view);
    holdSubIssues(view, state);
    if (window.scrollY !== pageY) window.scrollTo(window.scrollX, pageY);
    return 'rendered';
}

/**
 * Replace everything in `root` with `fresh`'s, except `keep`, which takes the
 * place of `standIn` and never leaves the page: an open editor taken out and
 * put back loses the focus, and what you type next goes to the page's
 * shortcuts (PR #756 review I1).
 */
function drawAround(root, fresh, keep, standIn) {
    for (let old = keep, now = standIn; old !== root; old = old.parentElement, now = now.parentElement) {
        while (old.previousSibling) old.previousSibling.remove();
        while (old.nextSibling) old.nextSibling.remove();
        const siblings = [...now.parentElement.childNodes];
        const at = siblings.indexOf(now);
        old.before(...siblings.slice(0, at));
        old.after(...siblings.slice(at + 1));
    }
}

function drawEpicPage(detailView) {
    const state = detailView._epicState;
    const content = detailView.querySelector('#epic-detail-content');
    // A redraw of the same epic (live refresh, filter chip, inline edit)
    // keeps the sections you folded folded: the page's sections by id and
    // the Description, never the Inbox rows' own <details> (CHT-1490).
    const same = content.dataset.epicId === state.epic.id;
    const foldKey = (d) => d.id || (d.closest('.epic-page-goal') ? 'goal' : null);
    const folds = () => [...content.querySelectorAll('details.epic-page-section, .epic-page-goal details')];
    const folded = same ? new Map(folds().map(d => [foldKey(d), d.open])) : null;
    // The focus stays on the epic's field it was on, across a live refresh.
    const focused = same && content.contains(document.activeElement) ? document.activeElement : null;
    const focusedField = focused?.closest('.property-row')?.dataset.field;
    const focusedEdit = focused?.matches('.description-edit-btn');
    const editing = same && content.querySelector('.description-inline-editor')?.closest('.issue-detail-description');

    const fresh = document.createElement('div');
    fresh.innerHTML = renderEpicPage(state);
    const shorten = () => shortenDescription(detailView, state.epic.id);
    // Placed before it is shown, so that it has the shape of the page it replaces.
    placeSidebar(detailView, { under: '.epic-page-progress', fold: '.epic-page-properties', id: state.epic.id, placed: shorten }, fresh);
    if (editing) drawAround(content, fresh, editing, fresh.querySelector('.issue-detail-description'));
    else content.replaceChildren(...fresh.childNodes);
    content.dataset.epicId = state.epic.id;
    if (folded) {
        for (const d of folds()) {
            const key = foldKey(d);
            if (folded.has(key)) d.open = folded.get(key);
        }
    }
    shorten();
    const refocus = focusedField ? `.property-row[data-field="${focusedField}"] .property-value` : focusedEdit ? '.description-edit-btn' : focused?.id ? `[id="${focused.id}"]` : null;
    if (refocus) content.querySelector(refocus)?.focus({ preventScroll: true });
    mountNeedsYou(state);
}

/** The epic's own row changed (CHT-1765): draw it, focus on the changed field. */
function setEpic(detailView, state, epic) {
    const was = state.epic;
    // An answer computed before the row already shown (a slow change that
    // lands after a newer one) would put old values back.
    if (time(epic.updated_at) < time(was.updated_at)) return;
    state.epic = epic;
    // The menu had the focus and is gone: give it to the field it changed.
    const free = document.activeElement === document.body;
    const field = Object.keys(ROW_OF_FIELD).filter(f => was[f] !== epic[f]).map(f => ROW_OF_FIELD[f])[0];
    drawEpicPage(detailView);
    if (free && field) detailView.querySelector(`.property-row[data-field="${field}"] .property-value`)?.focus({ preventScroll: true });
}
const ROW_OF_FIELD = { status: 'status', assignee_id: 'assignee', priority: 'priority', estimate: 'estimate' };

/** Where the epic page's description editor lives (see editDescription). */
const epicPageHost = {
    viewId: 'epic-detail-view',
    action: 'edit-epic-description',
    issue: () => document.getElementById('epic-detail-view')?._epicState?.epic,
    // A refresh waits for the editor to close, then runs by itself.
    missedRemoteChange: () => false,
    remoteIssue: () => null,
    redraw: (_epicId, updated) => {
        const view = document.getElementById('epic-detail-view');
        view.querySelector('.description-inline-editor')?.remove();
        setEpic(view, view._epicState, withEditsInFlight(updated));
    },
};

/**
 * Let /issues' inline edits (status, priority, assignee, estimate, sprint)
 * work on this page's rows (CHT-2097) and on the epic itself (CHT-1765):
 * an edit lands in this page's copy of the issue, and the page draws again so the header and the chips
 * follow it.
 */
function holdSubIssues(detailView, state) {
    const shown = () => detailView._epicState === state && !detailView.classList.contains('hidden');
    setInlineEditHolder({
        get: (id) => {
            if (!shown()) return undefined;
            return id === state.epic.id ? state.epic : (state.overview.issues || []).find(i => i.id === id);
        },
        set: (issue) => {
            if (issue.id === state.epic.id) {
                setEpic(detailView, state, issue);
                return;
            }
            state.overview.issues = (state.overview.issues || []).map(i => (i.id === issue.id ? issue : i));
            state.overview.tickets = state.overview.tickets.map(t => (t.id === issue.id
                ? { ...t, status: issue.status, estimate: issue.estimate, updated_at: issue.updated_at || t.updated_at, completed_at: issue.completed_at ?? null }
                : t));
            drawEpicPage(detailView);
        },
    });
}

// Which sub-issues the list shows (CHT-2097): the statuses, as chips.
const SUB_FILTERS = {
    open: 'Open',
    in_progress: 'In progress',
    in_review: 'In review',
    todo: 'Todo',
    backlog: 'Backlog',
    done: 'Done',
    all: 'All',
};
let subFilter = 'open';
const subMatches = (k) => (k === 'all' ? () => true
    : k === 'open' ? (i) => !CLOSED.has(i.status)
        : (i) => i.status === k);

/** Every sub-issue at any depth as /issues draws it, with status chips. */
function subIssueList(issues) {
    const chips = Object.entries(SUB_FILTERS).map(([k, label]) => {
        const count = issues.filter(subMatches(k)).length;
        return `<button type="button" class="segmented-btn${k === subFilter ? ' active' : ''}" data-epic-sub-filter="${k}" aria-pressed="${k === subFilter}">${label} <span class="segmented-count">${count}</span></button>`;
    }).join('');
    const closedFirst = subFilter === 'done';
    const rows = issues.filter(subMatches(subFilter)).sort((a, b) => (closedFirst
        ? time(b.completed_at) - time(a.completed_at)
        : time(b.updated_at) - time(a.updated_at)));
    return `
        <div class="segmented epic-filter" role="group" aria-label="Show">${chips}</div>
        ${rows.length
            ? `<div class="issues-list epic-page-issues">${rows.map(renderIssueRow).join('')}</div>`
            : `<p class="epic-page-empty">No sub-issues in ${escapeHtml(SUB_FILTERS[subFilter])}.</p>`}`;
}

// The Inbox kinds that are a decision on a ticket.
const TICKET_DECISION_KINDS = ['review_requested', 'gate_pending'];
const CLOSED = new Set(['done', 'canceled']);


function time(raw) {
    const t = raw ? new Date(raw).getTime() : NaN;
    return Number.isNaN(t) ? 0 : t;
}

/** The tree's issues by id: the epic and every ticket under it. */
function treeIds(state) {
    return new Set([state.epic.id, ...state.overview.tickets.map(t => t.id)]);
}

/** Inbox decisions on this epic or a ticket under it, still waiting. */
function needsYouEntries(state) {
    const ids = treeIds(state);
    return state.inbox.filter(e => e.issue_id && ids.has(e.issue_id) && e.state !== 'resolved');
}

const NEEDS_YOU_EMPTY = '<p class="epic-page-empty">No approvals waiting.</p>';

function mountNeedsYou(state) {
    if (!needsYouEntries(state).length) return;
    const mount = () => mountInboxSurface('epic-needs-you-rows', needsYouEntries(state), {
        empty: NEEDS_YOU_EMPTY,
        // A live update refetches and draws again, keeping this reload
        // for the next one (CHT-2097 review).
        reload: () => {
            const teamId = getCurrentTeam()?.id;
            if (!teamId) return;
            api.getInbox(teamId, { kinds: TICKET_DECISION_KINDS, includeArchived: true, limit: 200 })
                .then(rows => {
                    state.inbox = rows || [];
                    if (document.getElementById('epic-needs-you-rows')) mount();
                })
                .catch(() => {});
        },
    });
    mount();
}

function section(id, title, count, body, { open = true, collapsible = false } = {}) {
    const heading = `${escapeHtml(title)}${count == null ? '' : ` <span class="section-count">${count}</span>`}`;
    if (collapsible) {
        return `
            <details class="issue-detail-section epic-page-section" id="${id}"${open ? ' open' : ''}>
                <summary><h3>${heading}</h3></summary>
                ${body}
            </details>`;
    }
    return `
        <section class="issue-detail-section epic-page-section" id="${id}">
            <h3>${heading}</h3>
            ${body}
        </section>`;
}

function docRows(docs) {
    return `<div class="epic-page-docs">${docs.map(d => `
        <div class="epic-page-doc" data-document-id="${escapeAttr(d.id)}" role="link" tabindex="0">
            <span class="epic-page-doc-icon" aria-hidden="true">${escapeHtml(d.icon || '📄')}</span>
            <span class="epic-page-doc-title">${escapeHtml(d.title)}</span>
            <span class="epic-page-doc-links">${(d.linked_to || []).map(id => `<span class="epic-page-tag">${escapeHtml(id)}</span>`).join('')}</span>
            ${d.updated_at ? `<span class="epic-page-when">${escapeHtml(formatTimeAgo(d.updated_at))}</span>` : ''}
        </div>`).join('')}</div>`;
}

function activityRows(activities, identifiers) {
    return activities.map(a => `
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${getActivityIcon(a.activity_type)}</div>
            <div class="activity-content">
                ${identifiers.get(a.issue_id) ? `<span class="epic-page-tag">${escapeHtml(identifiers.get(a.issue_id))}</span>` : ''}
                <span class="activity-text">${formatActivityText(a, { identifierOf: (id) => identifiers.get(id) })}</span>
                <span class="activity-actor">by ${escapeHtml(formatActivityActor(a))}</span>
                <span class="activity-time">${formatTimeAgo(a.created_at)}</span>
            </div>
        </div>`).join('');
}

export function renderEpicPage(state) { // exported for hidden-fields-lists.test.js
    const { epic, overview, progress } = state;
    const backView = getCurrentView() || 'epics';
    const project = getProjects().find(p => p.id === epic.project_id);

    const epicRows = progress?.epics || [];
    const epicsById = new Map(epicRows.map(e => [e.id, e]));
    const self = epicsById.get(epic.id);
    const tickets = overview.tickets.filter(t => t.issue_type !== 'epic');
    const done = tickets.filter(t => t.status === 'done');
    const counted = tickets.filter(t => t.status !== 'canceled');
    // No sum of estimates on a team that hides them (CHT-2791).
    const points = (list) => list.reduce((n, t) => n + (t.estimate ?? 1), 0);
    const pct = counted.length ? Math.round((done.length / counted.length) * 100) : 0;
    const lastTouched = Math.max(time(epic.updated_at), ...overview.tickets.map(t => time(t.updated_at)));

    // Prev/next navigation from the Epics list's last-loaded contents,
    // matching the Issue detail parity gap called out in CHT-1211 item 6.
    const epicList = getCurrentEpics();
    const currentIndex = epicList.findIndex(e => e.id === epic.id);
    const prevEpic = currentIndex > 0 ? epicList[currentIndex - 1] : null;
    const nextEpic = currentIndex >= 0 && currentIndex < epicList.length - 1 ? epicList[currentIndex + 1] : null;
    const inList = currentIndex >= 0;

    const identifiers = new Map([[epic.id, epic.identifier], ...overview.tickets.map(t => [t.id, t.identifier])]);
    const asks = needsYouEntries(state);

    return `
        <div class="detail-layout epic-page">
            <div class="detail-main">
                <div class="issue-detail-nav">
                    <button class="back-link" data-action="navigate-to" data-view="${escapeAttr(backView)}">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        Back
                    </button>
                    ${inList ? `
                    <div class="issue-nav-arrows">
                        <button class="issue-nav-btn" ${prevEpic ? `data-action="navigate-epic" data-epic-id="${escapeAttr(prevEpic.id)}"` : 'disabled'} title="Previous epic">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
                        </button>
                        <span class="issue-nav-counter">${currentIndex + 1} / ${epicList.length}</span>
                        <button class="issue-nav-btn" ${nextEpic ? `data-action="navigate-epic" data-epic-id="${escapeAttr(nextEpic.id)}"` : 'disabled'} title="Next epic">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                        </button>
                    </div>
                    ` : ''}
                    <span class="issue-detail-breadcrumb">${project ? escapeHtml(project.name) : 'Project'} › ${escapeHtml(epic.identifier)}</span>
                    <button class="btn btn-secondary btn-small epic-page-open-ticket" data-action="epic-open-as-ticket" data-epic-id="${escapeAttr(epic.id)}">Open as ticket</button>
                </div>

                <h1 class="issue-detail-title">${escapeHtml(epic.title)}</h1>
                <div class="issue-state" role="group" aria-label="Status, assignee and priority">
                    ${renderStateRows(epic, 'epic-state')}
                    ${lastTouched ? `<span class="epic-page-updated">Updated ${escapeHtml(formatTimeAgo(new Date(lastTouched).toISOString()))}</span>` : ''}
                </div>
                ${epic.status_pinned && !CLOSED.has(epic.status) ? `
                <div class="epic-page-pinned text-muted">Status set by hand, so it no longer follows its sub-issues.
                    <button class="btn btn-secondary btn-small" data-action="epic-follow-children" data-epic-id="${escapeAttr(epic.id)}">Follow sub-issues</button>
                </div>` : ''}

                <div class="epic-page-progress">
                    <div class="epic-detail-progress">
                        <div class="epic-detail-progress-bar">
                            <div class="epic-detail-progress-fill${pct === 100 ? ' epic-progress-complete' : ''}" style="width: ${pct}%"></div>
                        </div>
                        <div class="epic-detail-progress-label">
                            <span>${done.length} of ${counted.length} sub-issues done${fieldShown('estimate') ? `<span class="epic-points"> · ${points(done)} of ${points(counted)} points</span>` : ''}</span>
                            <span>${counted.length ? `${pct}%` : 'No sub-issues yet'}</span>
                        </div>
                    </div>
                </div>

                ${asks.length ? `
                <section class="issue-detail-section epic-page-section" id="epic-approvals" aria-label="Approvals">
                    <div id="epic-needs-you-rows" class="inbox-list epic-page-inbox"></div>
                </section>` : ''}

                ${overview.documents.length ? section('epic-documents', 'Documents', overview.documents.length, docRows(overview.documents)) : ''}

                ${overview.tickets.length ? section('epic-subissues', 'Sub-issues', overview.tickets.length, subIssueList(overview.issues || [])) : ''}

                ${!overview.tickets.length ? renderEmptyState({
                    icon: EMPTY_ICONS.issues,
                    heading: 'No sub-issues yet',
                    description: 'Break this epic down by creating sub-issues',
                }) : ''}

                ${section('epic-activity', 'Activity', null, `
                    <div class="activity-list" id="epic-activity-rows">
                        ${overview.activities.length ? activityRows(overview.activities, identifiers) : '<p class="epic-page-empty">No activity yet.</p>'}
                    </div>
                    ${overview.more_activity ? `<button class="btn btn-secondary btn-small" data-epic-more-activity data-epic-id="${escapeAttr(epic.id)}" data-skip="${overview.activities.length}">Show older activity</button>` : ''}`)}
            </div>

            <aside class="detail-sidebar">
                <div class="sidebar-section epic-page-goal">
                    <details open>
                        <summary><h4>Description</h4></summary>
                        ${renderDescriptionSection(epic, 'edit-epic-description')}
                    </details>
                </div>
                <div class="sidebar-section epic-page-properties">
                    <h4>Properties</h4>
                    ${renderEstimateRow(epic, 'epic-field')}
                    ${renderLabelsRow(epic, 'epic-field')}
                    ${project ? `
                    <div class="property-row">
                        <span class="property-label">Project</span>
                        <span class="property-value-static">${escapeHtml(project.name)}</span>
                    </div>` : ''}
                    ${self?.sprints?.length ? `
                    <div class="property-row">
                        <span class="property-label">Points per sprint</span>
                        <span class="property-value-static epic-page-sprints" title="Points closed toward this goal in each recent sprint, oldest first">${renderSprintStrip(self.sprints)}</span>
                    </div>` : ''}
                    <div class="property-row">
                        <span class="property-label">Created</span>
                        <span class="property-value-static">${new Date(epic.created_at).toLocaleDateString()}</span>
                    </div>
                </div>
            </aside>
        </div>
    `;
}

/** Row clicks and "Show older activity", attached once per view element. */
function wireEpicPage(detailView) {
    if (detailView._epicPageHandler) return;
    detailView._epicPageHandler = async (e) => {
        const state = detailView._epicState;
        const more = e.target.closest('[data-epic-more-activity]');
        if (more && state) {
            more.disabled = true;
            try {
                const page = await api.getEpicOverview(state.epic.id, { activitySkip: Number(more.dataset.skip) || 0 });
                const identifiers = new Map([[state.epic.id, state.epic.identifier], ...state.overview.tickets.map(t => [t.id, t.identifier])]);
                detailView.querySelector('#epic-activity-rows')?.insertAdjacentHTML('beforeend', activityRows(page.activities, identifiers));
                if (page.more_activity) {
                    more.dataset.skip = String((Number(more.dataset.skip) || 0) + page.activities.length);
                    more.disabled = false;
                } else more.remove();
            } catch (err) {
                more.disabled = false;
                showApiError('load activity', err);
            }
            return;
        }
        const chip = e.target.closest('[data-epic-sub-filter]');
        if (chip) {
            if (chip.dataset.epicSubFilter !== subFilter) {
                subFilter = chip.dataset.epicSubFilter;
                drawEpicPage(detailView);
            }
            return;
        }
        // A sub-epic's title opens its epic page, not the plain issue page.
        const epicTitle = e.target.closest('.issue-row[data-issue-type="epic"] .issue-title');
        if (epicTitle && !(e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) {
            e.preventDefault();
            e.stopPropagation();
            viewEpic(epicTitle.dataset.issueId);
            return;
        }
        // Inbox rows handle their own clicks.
        if (e.target.closest('#epic-needs-you-rows')) return;
        const doc = e.target.closest('.epic-page-doc');
        if (doc) {
            viewDocument(doc.dataset.documentId);
            return;
        }
    };
    detailView.addEventListener('click', detailView._epicPageHandler);
    detailView.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        const doc = e.target.closest?.('.epic-page-doc');
        if (doc) viewDocument(doc.dataset.documentId);
    });
}

// navigate-to action is registered centrally in app.js

// Prev/next epic nav arrows (CHT-1211 item 6)
registerActions({
    'navigate-epic': (_event, data) => {
        viewEpic(data.epicId);
    },
    'edit-epic-description': (event, data) => {
        if (clickIsForReading(event)) return;
        editDescription(data.issueId, epicPageHost);
    },
    // The plain ticket page, for comments and everything else (CHT-2097).
    'epic-open-as-ticket': (_event, data) => {
        viewIssue(data.epicId);
    },
    // Unpin a hand-set epic status so it is derived from its children
    // again (CHT-1901).
    'epic-follow-children': async (_event, data) => {
        try {
            const updated = await api.updateIssue(data.epicId, { status_follows_children: true });
            showToast('Status now follows its sub-issues');
            const view = document.getElementById('epic-detail-view');
            if (openEpicTree()?.epicId === data.epicId) setEpic(view, view._epicState, withEditsInFlight(updated));
        } catch (e) {
            showApiError('update epic', e);
        }
    },
});
