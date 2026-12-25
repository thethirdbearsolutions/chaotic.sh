/**
 * Documents module for Chaotic frontend
 * Handles document list, view, create, edit, delete
 */

import { renderPrincipal, principalInitial } from './principal.js';
import { api } from './api.js';
import { escapeHtml, escapeAttr, sanitizeColor, formatTimeAgo } from './utils.js';
import { showModal, closeModal, showToast, showApiError, showMentionWarnings, setModalDraftKeeps } from './ui.js';
import {
    getDocViewMode, setDocViewMode as persistDocViewMode,
    getCommentDraft, setCommentDraft,
    getDocumentDraft, getDocumentDraftBase, setDocumentDraft,
} from './storage.js';
import { getCurrentTeam, getCurrentProject, getCurrentView, setSelectedDocIndex, subscribe } from './state.js';
import { registerActions } from './event-delegation.js';
import { getProjects, getSavedProjectId, projectListState, loadProjects } from './projects.js';
import { projectFilterState } from './project-team.js';
import { renderCommentContent, renderDescriptionContent } from './rich-text.js';
import { marked } from 'marked';
import { renderEmptyState, EMPTY_ICONS } from './empty-states.js';
import { lastResult, rememberResult, sameResult } from './last-result.js';
import { navigateTo, saveScrollPosition } from './router.js';
import { setupMentionAutocomplete } from './mention-autocomplete.js';
import { setupQuoteComment, quoteSelectionIntoComment } from './quote-comment.js';
import { stripMarkdown } from './plain-text.js';
import { captureFieldFocus, restoreFieldFocus, commentBoxBusy, trackComposition, restoreUnsentComment } from './focus-keep.js';

// Module state
let documents = [];  // Raw documents from API
let filteredDocs = [];  // After search/filter/sort
let selectedDocIds = new Set();
let currentViewMode = 'list';  // 'list' or 'grid'
let isSelectionMode = false;  // Selection mode for bulk operations
let searchDebounceTimer = null;  // Debounce timer for search
let docDetailAbortController = null;  // Cleanup for document detail listeners (CHT-1102)
let detailNavPrevId = null;  // Prev document id for keyboard nav (CHT-1213)
let detailNavNextId = null;  // Next document id for keyboard nav (CHT-1213)

// Sprint names by id, so a sprint document's badge and its group header
// show the sprint's name, not a bare "Sprint": the document list response
// carries only sprint_id (CHT-2171). Filled from every sprint list this
// module fetches and from sprint websocket events; sprintIdsLooked records
// the ids being looked up or known to be gone, so such an id is not
// fetched again on every render.
const sprintNames = new Map();
const sprintIdsLooked = new Set();

function rememberSprintNames(sprints) {
  if (!Array.isArray(sprints)) return;
  for (const s of sprints) {
    if (s?.id && s.name) sprintNames.set(s.id, s.name);
  }
}

function sprintLabel(sprintId) {
  return sprintNames.get(sprintId) || 'Sprint';
}

function paintSprintNames() {
  document.querySelectorAll('#documents-list [data-sprint-id]').forEach(el => {
    const name = sprintNames.get(el.dataset.sprintId);
    if (name) el.textContent = name;
  });
}

/**
 * A sprint was created, renamed or closed elsewhere (the sprint websocket
 * event, whose payload is the sprint): keep its name current, and rename
 * it in the Documents list if shown (CHT-2171).
 * @param {{id?: string, name?: string}} sprint
 */

export function noteSprintChanged(sprint) {
  if (!sprint?.id || !sprint.name) return;
  sprintNames.set(sprint.id, sprint.name);
  sprintIdsLooked.delete(sprint.id);
  paintSprintNames();
}

/** Test-only: forget every sprint name and lookup (CHT-2171). */
export function _resetSprintNamesForTest() {
  sprintNames.clear();
  sprintIdsLooked.clear();
}

/**
 * Name the sprints of the shown sprint documents that have no known name,
 * then write the names into the rendered badges and group headers in place
 * (no re-render, so a selection made meanwhile is kept) (CHT-2171).
 * One sprint list per project first; the list holds only a project's
 * newest sprints, so an id it does not name is fetched by itself, and only
 * a 404 for it marks it as gone. Any other failure is retried on the next
 * render.
 */
async function resolveSprintNames(docs) {
  const wanted = new Map(); // project_id ('' if none) -> sprint ids to name
  for (const doc of docs) {
    const sid = doc.sprint_id;
    if (!sid || sprintNames.has(sid) || sprintIdsLooked.has(sid)) continue;
    const pid = doc.project_id || '';
    if (!wanted.has(pid)) wanted.set(pid, new Set());
    wanted.get(pid).add(sid);
    sprintIdsLooked.add(sid);
  }
  if (wanted.size === 0) return;
  await Promise.all([...wanted.entries()].map(async ([projectId, ids]) => {
    if (projectId) {
      try {
        rememberSprintNames(await api.getSprints(projectId));
      } catch {
        // Fall through: each id is fetched by itself below.
      }
    }
    await Promise.all([...ids].filter(id => !sprintNames.has(id)).map(async id => {
      try {
        rememberSprintNames([await api.getSprint(id)]);
      } catch (e) {
        if (e?.status !== 404) sprintIdsLooked.delete(id); // try again next render
      }
    }));
  }));
  paintSprintNames();
}

// Which document is currently open in the detail view, if any (CHT-1213).
// Used by ws-handlers.js to decide whether to live-refresh the open detail
// on a remote change, WITHOUT the getCurrentView() === '<x>-detail' dead-code
// trap the rest of the app has (getCurrentView() is only ever set by
// navigateTo()'s standard view switch — detail routes bypass it entirely, so
// that check is never true in production; see CHT-1213 doc-edit audit).
let currentDetailDocumentId = null;
// Bumped by every viewDocument() that is not a refresh (CHT-1240), so a
// refresh that resolves after the user opened another document drops.
let viewDocumentNavigationId = 0;
// Bumped by every viewDocument(), so of two overlapping refreshes only the
// later one renders.
let viewDocumentRefreshSeq = 0;
// How long a refresh held off by a busy comment box waits before trying
// again (the issue page's DETAIL_REFRESH_RETRY_MS), and its one timer.
export const DOCUMENT_REFRESH_RETRY_MS = 1000;
let documentRefreshRetry = { documentId: null, timer: null };

/**
 * True while a refresh must wait: the comment box's @mention list is open
 * or an IME composition is in progress in it (CHT-2157, as the issue page).
 */
function documentRefreshBlocked() {
  return commentBoxBusy('new-doc-comment', 'doc-mention-suggestions');
}

/** Try a held-off refresh again shortly; one pending retry at a time. */
function retryDocumentRefresh(documentId) {
  if (documentRefreshRetry.timer && documentRefreshRetry.documentId === documentId) return;
  if (documentRefreshRetry.timer) clearTimeout(documentRefreshRetry.timer);
  documentRefreshRetry = {
    documentId,
    timer: setTimeout(() => {
      documentRefreshRetry = { documentId: null, timer: null };
      refreshDocumentDetailIfViewing(documentId);
    }, DOCUMENT_REFRESH_RETRY_MS),
  };
}

/** Test hook: cancel a pending held-off refresh. */
export function resetDocumentRefreshRetry() {
  if (documentRefreshRetry.timer) clearTimeout(documentRefreshRetry.timer);
  documentRefreshRetry = { documentId: null, timer: null };
}

function isViewingDocumentDetail(documentId) {
    if (currentDetailDocumentId !== documentId) return false;
    const el = document.getElementById('document-detail-view');
    return !!el && !el.classList.contains('hidden');
}

// Initialize view mode from storage
const savedViewMode = getDocViewMode();
if (savedViewMode === 'list' || savedViewMode === 'grid') {
  currentViewMode = savedViewMode;
}

/**
 * Set document view mode (list or grid)
 * @param {string} mode - 'list' or 'grid'
 */
export function setDocViewMode(mode) {
  if (mode !== 'list' && mode !== 'grid') return;
  currentViewMode = mode;

  // Exit selection mode when switching to grid
  if (mode === 'grid' && isSelectionMode) {
    exitSelectionMode();
  }

  // Persist preference
  persistDocViewMode(mode);

  // Update toggle button states
  const listBtn = document.getElementById('doc-view-list');
  const gridBtn = document.getElementById('doc-view-grid');
  if (listBtn && gridBtn) {
    listBtn.classList.toggle('active', mode === 'list');
    gridBtn.classList.toggle('active', mode === 'grid');
  }

  // Update select button visibility (only in list mode)
  const selectBtn = document.getElementById('doc-select-btn');
  if (selectBtn) {
    selectBtn.classList.toggle('hidden', mode === 'grid');
  }

  // Re-render with new mode
  filterDocuments();
}

/**
 * Enter selection mode for bulk operations
 */
export function enterSelectionMode() {
  if (currentViewMode !== 'list') return;
  isSelectionMode = true;
  selectedDocIds.clear();

  // Update UI
  const selectBtn = document.getElementById('doc-select-btn');
  if (selectBtn) {
    selectBtn.textContent = 'Cancel';
    selectBtn.dataset.action = 'exit-selection-mode';
  }

  // Re-render to show checkboxes
  filterDocuments();
  updateBulkActionsBar();
}

/**
 * Exit selection mode
 */
export function exitSelectionMode() {
  isSelectionMode = false;
  selectedDocIds.clear();

  // Update UI
  const selectBtn = document.getElementById('doc-select-btn');
  if (selectBtn) {
    selectBtn.textContent = 'Select';
    selectBtn.dataset.action = 'enter-selection-mode';
  }

  // Re-render to hide checkboxes
  filterDocuments();
  updateBulkActionsBar();
}

/**
 * Debounce search input (300ms delay)
 */
export function debounceDocSearch() {
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer);
  }
  searchDebounceTimer = setTimeout(() => {
    filterDocuments();
  }, 300);
}

/**
 * Clear document search
 */
export function clearDocSearch() {
  const searchInput = document.getElementById('doc-search');
  if (searchInput) {
    searchInput.value = '';
  }
  filterDocuments();
}

/**
 * Clear all document filters. The project is not one: it is the sidebar
 * switcher's scope, which every view shares (CHT-2058).
 */
export async function clearAllDocFilters() {
  clearDocSearch();
}

/**
 * Update filter chips row based on current filters
 */
function updateDocFilterChips() {
  const chipsRow = document.getElementById('doc-filter-chips');
  if (!chipsRow) return;

  const searchTerm = document.getElementById('doc-search')?.value || '';
  const chips = [];

  if (searchTerm) {
    chips.push(`<span class="filter-chip">Search: "${escapeHtml(searchTerm)}" <button type="button" class="chip-clear" data-action="clear-doc-search" aria-label="Clear search" title="Clear search">×</button></span>`);
  }

  if (chips.length > 0) {
    let html = chips.join(' ');
    if (chips.length > 1) {
      html += ` <button class="btn btn-secondary btn-tiny" data-action="clear-all-doc-filters">Clear all</button>`;
    }
    chipsRow.innerHTML = html;
    chipsRow.classList.remove('hidden');
  } else {
    chipsRow.innerHTML = '';
    chipsRow.classList.add('hidden');
  }
}

/**
 * Get current documents list
 * @returns {Array} Current documents
 */
export function getDocuments() {
  return documents;
}

/**
 * Filter, sort, and re-render documents based on current UI state.
 * Operates client-side on the already-loaded `documents` array.
 */
export function filterDocuments() {
  const searchTerm = document.getElementById('doc-search')?.value?.toLowerCase() || '';
  const sortBy = document.getElementById('doc-sort')?.value || 'updated_desc';

  // Update filter chips
  updateDocFilterChips();

  // Filter (client-side search for responsiveness)
  filteredDocs = documents.filter(doc => {
    if (searchTerm) {
      const titleMatch = doc.title?.toLowerCase().includes(searchTerm);
      const contentMatch = doc.content?.toLowerCase().includes(searchTerm);
      if (!titleMatch && !contentMatch) return false;
    }
    return true;
  });

  // Sort
  filteredDocs.sort((a, b) => {
    switch (sortBy) {
      case 'title_asc':
        return (a.title || '').localeCompare(b.title || '');
      case 'title_desc':
        return (b.title || '').localeCompare(a.title || '');
      case 'updated_asc':
        return new Date(a.updated_at) - new Date(b.updated_at);
      case 'updated_desc':
      default:
        return new Date(b.updated_at) - new Date(a.updated_at);
    }
  });

  renderDocuments('', currentViewMode);
}

// Monotonic request id shared by loadDocuments() and
// fetchDocumentsForCurrentProject() — both paint the same #documents-list,
// so they must order against each other: a Retry racing the ambient
// project-switch subscriber below could otherwise paint the wrong project's
// documents (CHT-1224 PR #211 review finding 2; CHT-1211 item 7 pattern).
let loadDocumentsRequestId = 0;

/**
 * Re-fetch documents from server with current project filter, then re-render.
 */
export async function fetchDocumentsForCurrentProject() {
  // The current team, never the one the last loadDocuments() used: during
  // a team switch the project subscriber fires before the view reloads,
  // and pairing the old team with the new project answers 404 (CHT-1976).
  const teamId = getCurrentTeam()?.id;
  if (!teamId) return;

  // Bumped before the check below, so a skipped load still supersedes
  // one in flight for the team being left.
  const requestId = ++loadDocumentsRequestId;

  const projectFilter = getCurrentProject() || null;
  if (!projectFilterSendable(projectFilter, teamId)) return;
  try {
    const fetched = await api.getDocuments(teamId, projectFilter);
    if (requestId !== loadDocumentsRequestId) return; // a newer documents load has since started — drop this stale response
    if (teamSwitchedFrom(teamId)) return; // the team changed under it (CHT-1976)
    rememberResult('documents', `${teamId}|${projectFilter ?? ''}`, fetched);
    documents = fetched;
    filterDocuments();
  } catch (e) {
    if (requestId !== loadDocumentsRequestId) return;
    if (teamSwitchedFrom(teamId)) return;
    // CHT-1224: was showApiError-only — the stale skeleton/list stayed on
    // screen with no indication the refresh failed. Render a persistent
    // error + Retry cta like loadDocuments() does.
    const errEl = document.getElementById('documents-list');
    if (errEl) {
      errEl.innerHTML = renderEmptyState({
        icon: EMPTY_ICONS.documents,
        heading: 'Failed to load documents',
        description: 'Check your connection and try again',
        cta: { label: 'Retry', action: 'retry-load-documents' },
        variant: 'error',
      });
    }
    showApiError('load documents', e);
  }
}

/** True when `teamId` is no longer the current team (CHT-1976). */
function teamSwitchedFrom(teamId) {
  return getCurrentTeam()?.id !== teamId;
}

const DOCUMENTS_SKELETON = Array(4).fill(0).map(() => `
        <div class="skeleton-list-item">
            <div style="width: 24px"><div class="skeleton" style="width: 24px; height: 24px; border-radius: 4px;"></div></div>
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
            </div>
        </div>
    `).join('');

/**
 * Whether the document list may be asked for `projectId` beside `teamId`
 * (CHT-1976): the server answers a project of another team with 404.
 * When it may not, the list is emptied, so neither the rows nor keyboard
 * selection are the previous team's, and the list says why:
 * - the team's project list is still loading (mid team switch): the
 *   skeleton, since the load that follows it paints;
 * - the list is the team's and the project is not in it: an empty state;
 * - the team's project list failed to load: the error state, whose Retry
 *   reloads the projects first. loadProjects() already showed the toast.
 */
function projectFilterSendable(projectId, teamId) {
  const state = projectFilterState(projectId, teamId, projectId ? projectListState() : null);
  if (state === 'ok') return true;
  documents = [];
  filteredDocs = [];
  const listEl = document.getElementById('documents-list');
  if (!listEl) return false;
  if (state === 'wait') {
    listEl.innerHTML = DOCUMENTS_SKELETON;
  } else if (state === 'missing') {
    listEl.innerHTML = renderEmptyState({
      icon: EMPTY_ICONS.documents,
      heading: 'Project not found in this team',
      description: 'Pick a project in the sidebar, or All projects',
    });
  } else {
    listEl.innerHTML = renderEmptyState({
      icon: EMPTY_ICONS.documents,
      heading: 'Failed to load documents',
      description: "This team's projects could not be loaded. Check your connection and try again",
      cta: { label: 'Retry', action: 'retry-load-documents' },
      variant: 'error',
    });
  }
  return false;
}

// React to project changes when documents view is active (CHT-1083)
subscribe((key) => {
  if (key !== 'currentProject') return;
  if (getCurrentView() !== 'documents') return;
  fetchDocumentsForCurrentProject();
});

/**
 * Load documents for the current team/project
 * @param {string} teamId - Team ID
 * @param {string} projectId - Project ID (optional, filters by project)
 * @param {Object} [options]
 * @param {boolean} [options.fromMemory] - entering the view: paint what it
 *   showed last time for this team and project at once (CHT-1973). Off for
 *   a reload after a change, which would repaint the state before it.
 */
export async function loadDocuments(teamId, projectId = null, { fromMemory = false } = {}) {
  if (!teamId) {
    // Fall back to getCurrentTeam() for backward compat
    teamId = getCurrentTeam()?.id;
  }
  if (!teamId) return;

  setSelectedDocIndex(-1);

  const requestId = ++loadDocumentsRequestId;

  // Use current project from state if not explicitly specified
  if (projectId === null) {
    projectId = getCurrentProject() || null;
  }
  // A project of another team answers 404 (CHT-1976).
  if (!projectFilterSendable(projectId, teamId)) return;

  // A revisit paints the documents shown last time for this team and
  // project at once, and the request below refreshes them (CHT-1973).
  // Else the loading skeleton (CHT-1047).
  const key = `${teamId}|${projectId ?? ''}`;
  const shown = fromMemory ? lastResult('documents', key) : undefined;
  const listEl = document.getElementById('documents-list');
  if (shown) {
    documents = shown;
    filterDocuments();
  } else if (listEl) {
    listEl.innerHTML = DOCUMENTS_SKELETON;
  }

  try {
    const fetched = await api.getDocuments(teamId, projectId);
    if (requestId !== loadDocumentsRequestId) return; // a newer documents load has since started — drop this stale response
    if (teamSwitchedFrom(teamId)) return;
    rememberResult('documents', key, fetched);
    // Unchanged since the paint above: skip a second render.
    const unchanged = shown && sameResult(documents, fetched);
    documents = fetched;

    // Initialize view toggle button states
    const listBtn = document.getElementById('doc-view-list');
    const gridBtn = document.getElementById('doc-view-grid');
    if (listBtn && gridBtn) {
      listBtn.classList.toggle('active', currentViewMode === 'list');
      gridBtn.classList.toggle('active', currentViewMode === 'grid');
    }

    if (!unchanged) filterDocuments();  // Apply search/sort and render
  } catch (e) {
    if (requestId !== loadDocumentsRequestId) return;
    if (teamSwitchedFrom(teamId)) return;
    // CHT-1224: was clearing the skeleton to '' (CHT-1047) — worse than the
    // skeleton, since it left no message at all once the 3s toast passed,
    // indistinguishable from a team with zero documents. Render a persistent
    // error + Retry cta instead.
    const errEl = document.getElementById('documents-list');
    if (errEl) {
      errEl.innerHTML = renderEmptyState({
        icon: EMPTY_ICONS.documents,
        heading: 'Failed to load documents',
        description: 'Check your connection and try again',
        cta: { label: 'Retry', action: 'retry-load-documents' },
        variant: 'error',
      });
    }
    showApiError('load documents', e);
  }
}

/**
 * Re-fetch the documents list if it's the currently-active view (CHT-1213).
 * Called by ws-handlers.js on a remote document create/update/delete —
 * documents previously broadcast nothing at all, so another tab's changes
 * went stale until a manual reload.
 */
export function refreshDocumentsListIfActive() {
  if (getCurrentView() !== 'documents') return;
  // Opening a document from the list calls viewDocument() directly rather
  // than navigateTo(), so getCurrentView() stays 'documents' for as long as
  // the detail view covers the (now-hidden) list — skip the refetch then,
  // or every document/comment event while any detail is open would re-fetch
  // and rebuild the hidden list for nothing.
  if (!document.getElementById('document-detail-view')?.classList.contains('hidden')) return;
  const teamId = getCurrentTeam()?.id;
  if (!teamId) return;
  loadDocuments(teamId).catch(e => console.error('Failed to refresh documents list:', e));
}

/**
 * The id of the document the detail view is showing, or null when it is
 * not showing one (CHT-1240).
 * @returns {string|null}
 */
export function openDetailDocumentId() {
  return currentDetailDocumentId && isViewingDocumentDetail(currentDetailDocumentId)
    ? currentDetailDocumentId : null;
}

/**
 * Re-render the open document detail view if it's currently showing the
 * given document (CHT-1213). Called by ws-handlers.js for both document and
 * document-comment events.
 *
 * Deliberately does NOT reuse the `getCurrentView() === '<x>-detail'` pattern
 * the rest of the app has for this check — that state is only ever set by
 * navigateTo()'s standard view switch, and detail routes bypass it entirely
 * (router.test.js asserts this), so the equivalent check would silently never
 * fire in production. isViewingDocumentDetail() instead compares against the
 * document id actually loaded into this view and its DOM visibility.
 * @param {string} documentId
 */
export function refreshDocumentDetailIfViewing(documentId) {
  if (!isViewingDocumentDetail(documentId)) return;
  viewDocument(documentId, false, { refresh: true });
}

/**
 * Handle a remote deletion of the currently-open document (CHT-1213).
 * refreshDocumentDetailIfViewing() would otherwise try to re-fetch a
 * document that no longer exists, which 404s and just shows a generic
 * "couldn't load document" toast while leaving the stale deleted content on
 * screen — mirrors ws-handlers.js's handleIssueDeleted, which navigates away
 * with a "was deleted" toast instead.
 * @param {string} documentId
 * @param {string} [title]
 */
export function handleRemoteDocumentDeleted(documentId, title) {
  if (!isViewingDocumentDetail(documentId)) return;
  showToast(title ? `Document "${title}" was deleted` : 'This document was deleted, or you can no longer see it', 'warning');
  navigateTo('documents');
}

/**
 * Render labels as colored badges
 */
function renderLabelBadges(labels) {
  if (!labels || labels.length === 0) return '';
  return labels.slice(0, 2).map(label =>
    `<span class="issue-label" style="background: ${sanitizeColor(label.color)}20; color: ${sanitizeColor(label.color)}">${escapeHtml(label.name)}</span>`
  ).join(' ') + (labels.length > 2 ? ` <span class="text-muted">+${labels.length - 2}</span>` : '');
}

/**
 * Render a single document card (grid view)
 */
function renderDocumentCard(doc) {
  const labelsHtml = doc.labels && doc.labels.length > 0
    ? `<div class="grid-item-labels">${renderLabelBadges(doc.labels)}</div>`
    : '';
  return `
    <div class="grid-item" data-doc-id="${escapeAttr(doc.id)}" data-action="view-document" data-document-id="${escapeAttr(doc.id)}">
      <div class="grid-item-header">
        <div class="grid-item-icon" style="background: var(--bg-tertiary)">
          ${escapeHtml(doc.icon) || '\u{1F4C4}'}
        </div>
        <div class="grid-item-title">${escapeHtml(doc.title)}</div>
      </div>
      ${labelsHtml}
      <div class="grid-item-description">${doc.content ? escapeHtml(stripMarkdown(doc.content).substring(0, 100)) + '...' : 'No content'}</div>
      <div class="grid-item-footer">
        <span>${doc.project_id ? '' : '<span class="badge badge-secondary" title="Team-wide document">Global</span> '}${doc.sprint_id ? `<span class="badge badge-info" title="Sprint document" data-sprint-id="${escapeAttr(doc.sprint_id)}">${escapeHtml(sprintLabel(doc.sprint_id))}</span> ` : ''}${doc.author_name ? `By ${renderPrincipal(doc.author, { name: doc.author_name, nameClass: '' })} \u00B7 ` : ''}Updated ${new Date(doc.updated_at).toLocaleDateString()}</span>
      </div>
    </div>
  `;
}

/**
 * Render a single document as a list row
 */
function renderDocumentListItem(doc) {
  const labelsHtml = doc.labels && doc.labels.length > 0
    ? doc.labels.slice(0, 2).map(label =>
        `<span class="issue-label" style="background: ${sanitizeColor(label.color)}20; color: ${sanitizeColor(label.color)}">${escapeHtml(label.name)}</span>`
      ).join(' ') + (doc.labels.length > 2 ? ` <span class="text-muted">+${doc.labels.length - 2}</span>` : '')
    : '';

  const scopeBadges = [];
  if (!doc.project_id) {
    scopeBadges.push('<span class="badge badge-secondary badge-small">Global</span>');
  }
  if (doc.sprint_id) {
    scopeBadges.push(`<span class="badge badge-info badge-small" title="Sprint document" data-sprint-id="${escapeAttr(doc.sprint_id)}">${escapeHtml(sprintLabel(doc.sprint_id))}</span>`);
  }

  const snippet = doc.content ? stripMarkdown(doc.content).substring(0, 80) : 'No content';

  // Checkbox for selection mode
  const checkboxHtml = isSelectionMode
    ? `<div class="document-list-checkbox" data-action="toggle-doc-selection" data-doc-id="${escapeAttr(doc.id)}">
         <input type="checkbox" id="doc-check-${doc.id}" ${selectedDocIds.has(doc.id) ? 'checked' : ''}>
       </div>`
    : '';

  const selectedClass = isSelectionMode && selectedDocIds.has(doc.id) ? ' selected' : '';
  const actionName = isSelectionMode ? 'toggle-doc-selection' : 'view-document';

  return `
    <div class="list-item document-list-item${selectedClass}" data-action="${actionName}" data-document-id="${escapeAttr(doc.id)}" data-doc-id="${escapeAttr(doc.id)}">
      ${checkboxHtml}
      <div class="document-list-icon">${escapeHtml(doc.icon) || '\u{1F4C4}'}</div>
      <div class="document-list-main">
        <div class="document-list-title">${escapeHtml(doc.title)}</div>
        <div class="document-list-snippet text-muted">${escapeHtml(snippet)}${doc.content && doc.content.length > 80 ? '...' : ''}</div>
      </div>
      <div class="document-list-meta">
        ${labelsHtml ? `<div class="document-list-labels">${labelsHtml}</div>` : ''}
        <div class="document-list-badges">${scopeBadges.join(' ')}</div>
      </div>
      <div class="document-list-info">
        <span class="text-muted">${doc.author || doc.author_name ? renderPrincipal(doc.author, { name: doc.author_name, nameClass: '' }) : ''}</span>
        <span class="text-muted">${new Date(doc.updated_at).toLocaleDateString()}</span>
      </div>
    </div>
  `;
}

/**
 * Render the documents list
 * @param {string} groupBy - Group by field (project, sprint, or empty)
 * @param {string} viewMode - View mode: 'list' or 'grid'
 */
export function renderDocuments(groupBy = '', viewMode = 'list') {
  const list = document.getElementById('documents-list');
  if (!list) return;

  // Clear selection when re-rendering
  selectedDocIds.clear();
  updateBulkActionsBar();

  // Always use filteredDocs — it's the canonical set after filter/sort (CHT-971)
  const docsToRender = filteredDocs;

  if (docsToRender.length === 0) {
    const searchTerm = document.getElementById('doc-search')?.value;
    const projectFilter = getCurrentProject();
    const hasFilters = searchTerm || projectFilter;
    list.innerHTML = renderEmptyState({
      icon: hasFilters ? EMPTY_ICONS.search : EMPTY_ICONS.documents,
      heading: hasFilters ? 'No documents match your filters' : 'No documents yet',
      description: hasFilters ? 'Try different search terms or filters' : 'Create your first document to get started',
      ...(!hasFilters && { cta: { label: 'Create document', action: 'showCreateDocumentModal' } }),
    });
    return;
  }

  // Choose render function based on view mode
  const renderItem = viewMode === 'grid' ? renderDocumentCard : renderDocumentListItem;
  const containerClass = viewMode === 'grid' ? 'documents-grid' : 'documents-list-view';

  if (!groupBy) {
    // No grouping - render flat list or grid
    list.innerHTML = `<div class="${containerClass}">${docsToRender.map(renderItem).join('')}</div>`;
    void resolveSprintNames(docsToRender);
    return;
  }

  // Group documents
  const groups = {};
  const projects = getProjects();

  docsToRender.forEach(doc => {
    let groupKey, groupLabel, groupSprintId = null;
    if (groupBy === 'project') {
      groupKey = doc.project_id || '__global__';
      if (groupKey === '__global__') {
        groupLabel = 'Global (Team-wide)';
      } else {
        const project = projects.find(p => p.id === doc.project_id);
        groupLabel = project ? project.name : 'Unknown Project';
      }
    } else if (groupBy === 'sprint') {
      groupKey = doc.sprint_id || '__no_sprint__';
      groupLabel = doc.sprint_id ? sprintLabel(doc.sprint_id) : 'No Sprint';
      groupSprintId = doc.sprint_id || null;
    }
    if (!groups[groupKey]) {
      groups[groupKey] = { label: groupLabel, sprintId: groupSprintId, docs: [] };
    }
    groups[groupKey].docs.push(doc);
  });

  // Render groups
  let html = '';
  for (const [_key, group] of Object.entries(groups)) {
    const groupContentClass = viewMode === 'grid' ? 'doc-group-content grid' : 'doc-group-content';
    html += `
      <div class="doc-group">
        <div class="doc-group-header">
          <span class="doc-group-title"${group.sprintId ? ` data-sprint-id="${escapeAttr(group.sprintId)}"` : ''}>${escapeHtml(group.label)}</span>
          <span class="doc-group-count">${group.docs.length}</span>
        </div>
        <div class="${groupContentClass}">
          ${group.docs.map(renderItem).join('')}
        </div>
      </div>
    `;
  }
  list.innerHTML = html;
  void resolveSprintNames(docsToRender);
}

/**
 * Toggle document selection
 * @param {string} docId - Document ID to toggle
 */
export function toggleDocSelection(docId) {
  if (selectedDocIds.has(docId)) {
    selectedDocIds.delete(docId);
  } else {
    selectedDocIds.add(docId);
  }
  // Update checkbox state
  const checkbox = document.getElementById(`doc-check-${docId}`);
  if (checkbox) {
    checkbox.checked = selectedDocIds.has(docId);
  }
  // Update grid item selected state
  const gridItem = document.querySelector(`.grid-item[data-doc-id="${docId}"]`);
  if (gridItem) {
    gridItem.classList.toggle('selected', selectedDocIds.has(docId));
  }
  updateBulkActionsBar();
}

/**
 * Select all documents
 */
export function selectAllDocs() {
  // Only select visible (filtered) documents (CHT-972)
  filteredDocs.forEach(doc => selectedDocIds.add(doc.id));
  filteredDocs.forEach(doc => {
    const checkbox = document.getElementById(`doc-check-${doc.id}`);
    if (checkbox) checkbox.checked = true;
    const gridItem = document.querySelector(`.grid-item[data-doc-id="${doc.id}"]`);
    if (gridItem) gridItem.classList.add('selected');
  });
  updateBulkActionsBar();
}

/**
 * Clear document selection
 */
export function clearDocSelection() {
  // Clear checkboxes for all previously selected docs
  selectedDocIds.forEach(docId => {
    const checkbox = document.getElementById(`doc-check-${docId}`);
    if (checkbox) checkbox.checked = false;
    const gridItem = document.querySelector(`.grid-item[data-doc-id="${docId}"]`);
    if (gridItem) gridItem.classList.remove('selected');
  });
  selectedDocIds.clear();
  updateBulkActionsBar();
}

/**
 * Update the bulk actions bar visibility and content
 */
function updateBulkActionsBar() {
  const bar = document.getElementById('doc-bulk-actions');
  if (!bar) return;

  if (isSelectionMode) {
    bar.classList.remove('hidden');
    if (selectedDocIds.size > 0) {
      bar.innerHTML = `
        <span class="bulk-count">${selectedDocIds.size} selected</span>
        <button class="btn btn-secondary btn-small" data-action="show-bulk-move-modal">Move to Project</button>
        <button class="btn btn-danger btn-small" data-action="bulk-delete-documents">Delete</button>
        <button class="btn btn-secondary btn-small" data-action="select-all-docs">Select All</button>
        <button class="btn btn-secondary btn-small" data-action="clear-doc-selection">Clear</button>
        <button class="btn btn-secondary btn-small" data-action="exit-selection-mode">Done</button>
      `;
    } else {
      bar.innerHTML = `
        <span class="bulk-count">Select documents</span>
        <button class="btn btn-secondary btn-small" data-action="select-all-docs">Select All</button>
        <button class="btn btn-secondary btn-small" data-action="exit-selection-mode">Done</button>
      `;
    }
  } else {
    bar.classList.add('hidden');
    bar.innerHTML = '';
  }
}

/**
 * Show modal to bulk move documents to a project
 */
export async function showBulkMoveModal() {
  if (selectedDocIds.size === 0) {
    showToast('No documents selected', 'error');
    return;
  }

  const projects = getProjects();
  const projectOptions = projects.map(p =>
    `<option value="${p.id}">${escapeHtml(p.name)}</option>`
  ).join('');

  document.getElementById('modal-title').textContent = `Move ${selectedDocIds.size} Document${selectedDocIds.size > 1 ? 's' : ''}`;
  document.getElementById('modal-content').innerHTML = `
    <form data-action="handle-bulk-move">
      <div class="form-group">
        <label for="bulk-move-project">Move to Project</label>
        <select id="bulk-move-project" required>
          <option value="">Global (Team-wide)</option>
          ${projectOptions}
        </select>
      </div>
      <p class="text-muted">This will move ${selectedDocIds.size} selected document${selectedDocIds.size > 1 ? 's' : ''} to the chosen project.</p>
      <button type="submit" class="btn btn-primary">Move Documents</button>
    </form>
  `;
  showModal();
}

/**
 * Handle bulk move form submission
 * @param {Event} event - Form submit event
 */
export async function handleBulkMove(event) {
  event.preventDefault();

  const projectId = document.getElementById('bulk-move-project').value || null;
  const docIds = Array.from(selectedDocIds);

  let successCount = 0;
  // CHT-1224: track which documents failed (by title) so the summary toast
  // identifies them instead of just a bare count — on a large multi-select
  // the user otherwise has to manually diff the resulting list to find them.
  const failedTitles = [];

  for (const docId of docIds) {
    try {
      await api.updateDocument(docId, { project_id: projectId });
      successCount++;
    } catch (e) {
      console.error(`Failed to move document ${docId}:`, e);
      failedTitles.push(documents.find(d => d.id === docId)?.title || docId);
    }
  }

  closeModal();
  clearDocSelection();

  if (failedTitles.length === 0) {
    showToast(`Moved ${successCount} document${successCount > 1 ? 's' : ''}!`, 'success');
  } else {
    showToast(`Moved ${successCount}, failed to move: ${failedTitles.join(', ')}`, 'warning');
  }

  // Reload documents
  const teamId = getCurrentTeam()?.id;
  await loadDocuments(teamId);

  return false;
}

/**
 * Bulk delete selected documents
 */
export async function bulkDeleteDocuments() {
  if (selectedDocIds.size === 0) {
    showToast('No documents selected', 'error');
    return;
  }

  const count = selectedDocIds.size;
  if (!confirm(`Are you sure you want to delete ${count} document${count > 1 ? 's' : ''}? This cannot be undone.`)) {
    return;
  }

  const docIds = Array.from(selectedDocIds);
  let successCount = 0;
  // CHT-1224: same identify-the-failures fix as handleBulkMove above.
  const failedTitles = [];

  for (const docId of docIds) {
    try {
      await api.deleteDocument(docId);
      successCount++;
    } catch (e) {
      console.error(`Failed to delete document ${docId}:`, e);
      failedTitles.push(documents.find(d => d.id === docId)?.title || docId);
    }
  }

  exitSelectionMode();

  if (failedTitles.length === 0) {
    showToast(`Deleted ${successCount} document${successCount > 1 ? 's' : ''}!`, 'success');
  } else {
    showToast(`Deleted ${successCount}, failed to delete: ${failedTitles.join(', ')}`, 'warning');
  }

  // Reload documents
  const teamId = getCurrentTeam()?.id;
  await loadDocuments(teamId);
}

// A comment's avatar: the initial in its round box, square for an agent (CHT-1429).
function commentAvatar(comment) {
  const face = principalInitial(comment.author, { name: comment.author_name });
  return `<div class="comment-avatar${face.cls}"${face.title}>${face.initial}</div>`;
}

/**
 * Render the comments section of a document detail view: the comment list
 * plus the add-comment form. On a fetch failure, renders an inline error
 * with a Retry action instead of silently omitting the whole section (CHT-1213)
 * — previously a comments-fetch error left no comment list AND no way to
 * comment at all, with zero user-visible indication anything had gone wrong.
 * @param {object} doc - The document being viewed
 * @returns {Promise<string>} HTML for the comments section
 */
async function renderDocumentCommentsSection(doc) {
  const platformHint = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl';
  try {
    const comments = await api.getDocumentComments(doc.id);
    const commentsListHtml = comments.length === 0
      ? '<div class="comments-empty">No comments yet</div>'
      : comments.map(comment => `
          <div class="comment" data-comment-id="${escapeAttr(comment.id)}">
            ${commentAvatar(comment)}
            <div class="comment-body">
              <div class="comment-header">
                ${renderPrincipal(comment.author, { name: comment.author_name, nameClass: 'comment-author' })}
                <span class="comment-date">${formatTimeAgo(comment.created_at)}</span>
              </div>
              <div class="comment-content markdown-body">${renderCommentContent(comment.content)}</div>
            </div>
          </div>
        `).join('');

    return `
      <div class="comments-section" id="doc-comments-section">
        <h3>Comments</h3>
        <div class="comments-list">${commentsListHtml}</div>
        <form class="comment-form comment-form-sticky" data-action="add-document-comment" data-document-id="${escapeAttr(doc.id)}">
          <textarea id="new-doc-comment" placeholder="Write a comment…" aria-label="Write a comment" rows="1"></textarea>
          <div id="doc-mention-suggestions" class="mention-suggestions hidden"></div>
          <button type="submit" class="btn btn-primary btn-sm comment-submit-btn" title="Comment (${platformHint}+Enter)">Comment</button>
        </form>
      </div>
    `;
  } catch (e) {
    console.error('Failed to load comments:', e);
    return `
      <div class="comments-section" id="doc-comments-section">
        <h3>Comments</h3>
        <div class="comments-error">
          Couldn't load comments.
          <button type="button" class="btn btn-secondary btn-sm" data-action="retry-document-comments" data-document-id="${escapeAttr(doc.id)}">Retry</button>
        </div>
      </div>
    `;
  }
}

/**
 * Wire up the document comment form: Cmd/Ctrl+Enter submit, localStorage
 * draft persistence, @mention autocomplete, and quote-into-comment target
 * (CHT-1213 — all four already exist for the issue comment box; documents
 * had none of them). No-ops if the comments section failed to load and the
 * form isn't in the DOM.
 * @param {string} documentId
 * @param {AbortSignal} signal - detail-view lifecycle signal (CHT-1102)
 * @param {string|null} [projectId] - the document's project (null: team-wide),
 *   which limits the agents @mention autocomplete offers (CHT-1731)
 */
function wireDocumentCommentForm(documentId, signal, projectId = null) {
  const commentTextarea = document.getElementById('new-doc-comment');
  if (!commentTextarea) return;

  // Restore draft comment if available (CHT-1213; mirrors CHT-1041 for issues)
  const savedDraft = getCommentDraft(documentId);
  if (savedDraft) {
    commentTextarea.value = savedDraft;
  }
  commentTextarea.addEventListener('input', () => {
    setCommentDraft(documentId, commentTextarea.value);
  }, { signal });
  trackComposition(commentTextarea, signal);
  commentTextarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      commentTextarea.closest('form')?.requestSubmit();
    }
  }, { signal });

  setupMentionAutocomplete('new-doc-comment', 'doc-mention-suggestions', { projectId });
}

/**
 * View a single document
 * @param {string} documentId - Document ID
 * @param {boolean} pushHistory - Whether to update browser history
 */
/**
 * @param {string} documentId
 * @param {boolean} [pushHistory=true]
 * @param {{refresh?: boolean}} [options] refresh: a background re-render of
 *   the document already on screen (a live event or a reconnect, CHT-1240).
 *   It renders nothing if the user has since opened another document or
 *   left the page, never switches the view itself, and treats a 404 as the
 *   document having been deleted (or hidden) rather than as a load error.
 */
export async function viewDocument(documentId, pushHistory = true, { refresh = false } = {}) {
  // A refresh never interrupts the @mention list or an IME composition:
  // it waits and tries again (CHT-2157).
  if (refresh && documentRefreshBlocked()) {
    retryDocumentRefresh(documentId);
    return;
  }
  const navigationId = refresh ? viewDocumentNavigationId : ++viewDocumentNavigationId;
  const refreshSeq = ++viewDocumentRefreshSeq;
  // A newer navigation always wins; a refresh also yields to a newer
  // refresh and to the user having left the page.
  const stale = () => navigationId !== viewDocumentNavigationId
    || (refresh && (refreshSeq !== viewDocumentRefreshSeq || !isViewingDocumentDetail(documentId)));
  try {
    // Record the list's scroll position synchronously, before any await, so
    // a slow fetch can't capture a position the user has since scrolled away
    // from (CHT-1211 item 1; ordering standardized across all four detail
    // entry points per review #4).
    if (pushHistory) saveScrollPosition();

    const doc = await api.getDocument(documentId);
    if (stale()) return;
    currentDetailDocumentId = doc.id;

    // Update URL
    if (pushHistory) {
      history.pushState({ documentId }, '', `/document/${documentId}`);
    }

    const detailView = document.getElementById('document-detail-view');
    if (!refresh) {
      document.querySelectorAll('.view').forEach((v) => v.classList.add('hidden'));
      detailView.classList.remove('hidden');
    }

    // Fetch comments (renders an inline error + Retry on failure, CHT-1213 —
    // previously this silently omitted the whole section)
    const commentsHtml = await renderDocumentCommentsSection(doc);

    // Look up project and sprint names
    let projectName = null;
    let sprintName = null;
    // CHT-1224: distinguishes "sprint lookup failed" from "no sprint set" —
    // both used to render as the sprint row simply being omitted.
    let sprintLoadFailed = false;
    if (doc.project_id) {
      const projects = getProjects();
      const project = projects.find(p => p.id === doc.project_id);
      projectName = project ? project.name : null;

      if (doc.sprint_id) {
        try {
          const sprint = await api.getSprint(doc.sprint_id);
          sprintName = sprint ? sprint.name : null;
        } catch (e) {
          console.error('Failed to load sprint name:', e);
          sprintLoadFailed = true;
        }
      }
    }

    // Strip leading H1 from markdown if it matches the document title (avoid duplicate)
    let contentToRender = doc.content || '';
    const tokens = marked.lexer(contentToRender);
    if (doc.title && tokens.length > 0 && tokens[0].type === 'heading' && tokens[0].depth === 1
        && tokens[0].text.trim() === doc.title.trim()) {
      contentToRender = contentToRender.slice(tokens[0].raw.length).trimStart();
    }

    // Prev/next navigation (CHT-1095)
    const docList = getDocuments();
    const currentIndex = docList.findIndex(d => d.id === doc.id);
    const prevDoc = currentIndex > 0 ? docList[currentIndex - 1] : null;
    const nextDoc = currentIndex >= 0 && currentIndex < docList.length - 1 ? docList[currentIndex + 1] : null;
    const inList = currentIndex >= 0;

    // Compute where Back should return to, the same way issue/epic detail do
    // (CHT-1211 item 3/4) — was hardcoded to 'documents', a dead end when a
    // document is opened from inside a Sprint's Documents tab.
    const backView = getCurrentView() || 'documents';

    // Build sidebar labels
    const sidebarLabelsHtml = doc.labels && doc.labels.length > 0
      ? doc.labels.map(label => `
          <span class="issue-label" style="background: ${sanitizeColor(label.color)}20; color: ${sanitizeColor(label.color)}">
            ${escapeHtml(label.name)}
            <button type="button" class="btn-remove-label" data-action="remove-label-from-doc" data-document-id="${escapeAttr(doc.id)}" data-label-id="${escapeAttr(label.id)}" title="Remove label ${escapeAttr(label.name)}" aria-label="Remove label ${escapeAttr(label.name)}">&times;</button>
          </span>
        `).join('')
      : '<span class="text-muted">No Labels</span>';

    // Build sidebar linked issues
    let sidebarLinkedHtml = '<span class="text-muted">None</span>';
    try {
      const linkedIssues = await api.getDocumentIssues(doc.id);
      if (linkedIssues.length > 0) {
        sidebarLinkedHtml = linkedIssues.map(issue => `
          <div class="linked-item">
            <span class="linked-item-id">${escapeHtml(issue.identifier)}</span>
            <span class="linked-item-title">${escapeHtml(issue.title)}</span>
            <button type="button" class="btn btn-danger btn-tiny" data-action="unlink-document-issue" data-document-id="${escapeAttr(doc.id)}" data-issue-id="${escapeAttr(issue.id)}" title="Unlink ${escapeAttr(issue.identifier)}" aria-label="Unlink ${escapeAttr(issue.identifier)}">&times;</button>
          </div>
        `).join('');
      }
    } catch (e) {
      // CHT-1224: was silently ignored — indistinguishable from a document
      // with genuinely no linked issues. Log it and render a distinct
      // "couldn't load" marker in the sidebar slot instead.
      console.error('Failed to load linked issues:', e);
      // sidebar-load-error (CHT-1224 PR #211 review finding 3): error-tinted,
      // not the same text-muted styling as the genuinely-empty "None" case.
      sidebarLinkedHtml = '<span class="sidebar-load-error">Couldn\'t load linked issues</span>';
    }

    // Last await above: a refresh the user has moved on from renders nothing.
    if (stale()) return;
    // The comment box may have got busy while this refresh was fetching.
    if (refresh && documentRefreshBlocked()) {
      retryDocumentRefresh(documentId);
      return;
    }
    // A refresh replaces the comment box under the viewer's fingers: note
    // where focus, the caret and the page were, to put them back once the
    // box is rebuilt and its draft restored (CHT-2157).
    const keepFocus = refresh ? captureFieldFocus(detailView) : null;
    const keepScrollY = refresh ? window.scrollY : null;
    detailView.querySelector('#document-detail-content').innerHTML = `
      <div class="detail-layout">
        <div class="detail-main">
          <div class="issue-detail-nav">
            <button class="back-link" data-action="navigate-to" data-view="${escapeAttr(backView)}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
              Back
            </button>
            ${inList ? `
            <div class="issue-nav-arrows">
              <button class="issue-nav-btn" ${prevDoc ? `data-action="view-document" data-document-id="${escapeAttr(prevDoc.id)}"` : 'disabled'} title="Previous document">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
              </button>
              <span class="issue-nav-counter">${currentIndex + 1} / ${docList.length}</span>
              <button class="issue-nav-btn" ${nextDoc ? `data-action="view-document" data-document-id="${escapeAttr(nextDoc.id)}"` : 'disabled'} title="Next document">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
              </button>
            </div>
            ` : ''}
            <span class="issue-detail-breadcrumb">${projectName ? escapeHtml(projectName) + ' ›' : ''} ${escapeHtml(doc.title)}</span>
          </div>

          <h1 class="issue-detail-title">${doc.icon ? escapeHtml(doc.icon) + ' ' : ''}${escapeHtml(doc.title)}</h1>

          <div class="document-content markdown-body">${contentToRender ? renderDescriptionContent(contentToRender) : '<p class="text-muted">No content</p>'}</div>

          ${commentsHtml}
        </div>

        <aside class="detail-sidebar">
          <div class="sidebar-section">
            <h4>Properties</h4>

            <div class="property-row">
              <span class="property-label">Project</span>
              <span class="property-value-static">${projectName ? escapeHtml(projectName) : '<span class="text-muted">Global</span>'}</span>
            </div>

            ${sprintName || sprintLoadFailed ? `
            <div class="property-row">
              <span class="property-label">Sprint</span>
              <span class="property-value-static">${sprintLoadFailed ? '<span class="sidebar-load-error">Couldn\'t load</span>' : escapeHtml(sprintName)}</span>
            </div>
            ` : ''}

            <div class="property-row">
              <span class="property-label">Labels</span>
              <div class="property-value-static property-labels-btn">
                ${sidebarLabelsHtml}
                <button class="btn btn-secondary btn-tiny" data-action="show-add-label-to-doc-modal" data-document-id="${escapeAttr(doc.id)}" title="Add label">+</button>
              </div>
            </div>

            <div class="property-row">
              <span class="property-label">Author</span>
              <span class="property-value-static">${renderPrincipal(doc.author, { name: doc.author_name, nameClass: '' })}</span>
            </div>

            <div class="property-row">
              <span class="property-label">Created</span>
              <span class="property-value-static">${new Date(doc.created_at).toLocaleDateString()}</span>
            </div>

            <div class="property-row">
              <span class="property-label">Updated</span>
              <span class="property-value-static">${new Date(doc.updated_at).toLocaleDateString()}</span>
            </div>
          </div>

          <div class="sidebar-section">
            <h4>Linked Issues</h4>
            <div class="sidebar-linked-issues">
              ${sidebarLinkedHtml}
            </div>
            <button class="btn btn-secondary btn-small sidebar-link-btn" data-action="show-link-issue-modal" data-document-id="${escapeAttr(doc.id)}">+ Link Issue</button>
          </div>

          <div class="sidebar-section sidebar-actions">
            <div class="sidebar-overflow-menu">
              <button class="btn btn-secondary btn-sm sidebar-overflow-trigger" aria-label="More actions" aria-haspopup="true" aria-expanded="false">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>
              </button>
              <div class="overflow-menu-dropdown hidden">
                <button class="overflow-menu-item" data-action="show-edit-document-modal" data-document-id="${escapeAttr(doc.id)}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  Edit document
                </button>
                <button class="overflow-menu-item" data-action="open-channel" data-kind="document" data-ref="${escapeAttr(doc.id)}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                  Comments as chat
                </button>
                <button class="overflow-menu-item" data-action="show-document-revisions" data-document-id="${escapeAttr(doc.id)}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                  View history
                </button>
                <button class="overflow-menu-item overflow-menu-danger" data-action="delete-document" data-document-id="${escapeAttr(doc.id)}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  Delete document
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    `;

    // Clean up previous detail view listeners (CHT-1102)
    if (docDetailAbortController) docDetailAbortController.abort();
    docDetailAbortController = new AbortController();
    const { signal: docDetailSignal } = docDetailAbortController;

    // Set up overflow menu (matches issue-detail-view pattern)
    const overflowTrigger = detailView.querySelector('.sidebar-overflow-trigger');
    const overflowDropdown = detailView.querySelector('.overflow-menu-dropdown');
    if (overflowTrigger && overflowDropdown) {
      const closeOverflow = () => {
        overflowDropdown.classList.add('hidden');
        overflowTrigger.setAttribute('aria-expanded', 'false');
      };
      const toggleOverflow = () => {
        const isHidden = overflowDropdown.classList.toggle('hidden');
        overflowTrigger.setAttribute('aria-expanded', String(!isHidden));
      };
      overflowTrigger.addEventListener('click', toggleOverflow, { signal: docDetailSignal });
      document.addEventListener('click', (e) => {
        if (!overflowTrigger.contains(e.target) && !overflowDropdown.contains(e.target)) {
          closeOverflow();
        }
      }, { signal: docDetailSignal });
      overflowDropdown.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          closeOverflow();
          overflowTrigger.focus();
        }
      }, { signal: docDetailSignal });
    }

    // Comment form: Cmd/Ctrl+Enter submit, draft persistence, @mention
    // autocomplete (CHT-1213 — all already exist on the issue comment box)
    wireDocumentCommentForm(doc.id, docDetailSignal, doc.project_id || null);

    // Quote-and-comment (CHT-1173 was scoped to "issue detail view" only;
    // CHT-1213 generalizes it to also cover the document body/comments)
    setupQuoteComment({ containerId: 'document-detail-content', textareaId: 'new-doc-comment', signal: docDetailSignal });

    // Keyboard prev/next nav (CHT-1095 shipped the buttons but never the
    // hotkey — mirrors issue-detail-view.js's ArrowLeft/ArrowRight handler)
    // and the quote-selection hotkey (CHT-1213).
    detailNavPrevId = prevDoc ? prevDoc.id : null;
    detailNavNextId = nextDoc ? nextDoc.id : null;
    const detailKeyHandler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === '>' || e.key === '.' || e.code === 'Period')) {
        if (quoteSelectionIntoComment('new-doc-comment')) {
          e.preventDefault();
          return;
        }
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.getElementById('document-detail-view').classList.contains('hidden')) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT' || e.target.isContentEditable) return;
      if (document.querySelector('.modal-overlay:not(.hidden)')) return;
      if (e.key === 'ArrowLeft' && detailNavPrevId) {
        e.preventDefault();
        viewDocument(detailNavPrevId);
      } else if (e.key === 'ArrowRight' && detailNavNextId) {
        e.preventDefault();
        viewDocument(detailNavNextId);
      }
    };
    document.addEventListener('keydown', detailKeyHandler, { signal: docDetailSignal });

    restoreFieldFocus(keepFocus);
    if (keepScrollY !== null) window.scrollTo(0, keepScrollY);
  } catch (e) {
    if (stale()) {
      // The user has moved on: no toast, no navigation.
    } else if (!refresh) {
      showApiError('load document', e);
    } else if (e?.status === 404) {
      handleRemoteDocumentDeleted(documentId);
    } else {
      console.error('Failed to refresh document detail:', e);
    }
  }
}

/**
 * Update sprint dropdown based on selected project
 * @param {string} selectId - The ID of the sprint select element
 * @param {string} projectId - The selected project ID
 * @param {string} selectedSprintId - Optional: pre-select this sprint
 */
async function updateSprintDropdown(selectId, projectId, selectedSprintId = null) {
  const sprintSelect = document.getElementById(selectId);
  if (!sprintSelect) return;

  if (!projectId) {
    sprintSelect.innerHTML = '<option value="">Select project first</option>';
    sprintSelect.disabled = true;
    return;
  }

  try {
    const sprints = await api.getSprints(projectId);
    rememberSprintNames(sprints);
    // Only an explicitly passed sprint is preselected: the field is
    // optional, so the plain Create Document dialog starts at None rather
    // than the active sprint (CHT-2171).
    const sprintToSelect = selectedSprintId;
    const sprintOptions = sprints.map(s =>
      `<option value="${s.id}" ${s.id === sprintToSelect ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
    ).join('');
    sprintSelect.innerHTML = `<option value="">None</option>${sprintOptions}`;
    sprintSelect.disabled = false;
  } catch {
    sprintSelect.innerHTML = '<option value="">Error loading sprints</option>';
    sprintSelect.disabled = true;
  }
}

/**
 * Markup for the create/edit document modal's Content field: a Write/Preview
 * toggle plus live preview pane, mirroring the issue description inline
 * editor's editor-tabs pattern (CHT-1213 — the modal previously had a bare
 * textarea with no way to check markdown rendering before saving).
 * @param {string} textareaId - 'doc-content' (create) or 'edit-doc-content' (edit)
 * @param {string} [initialValue] - pre-filled content (edit modal only)
 */
function docContentEditorHtml(textareaId, initialValue = '') {
  return `
    <div class="form-group">
      <label for="${textareaId}">Content</label>
      <div class="editor-tabs">
        <button type="button" class="editor-tab active" id="${textareaId}-tab-write" data-action="set-doc-editor-mode" data-target="${textareaId}" data-mode="write">Write</button>
        <button type="button" class="editor-tab" id="${textareaId}-tab-preview" data-action="set-doc-editor-mode" data-target="${textareaId}" data-mode="preview">Preview</button>
      </div>
      <textarea id="${textareaId}" style="min-height: 200px">${escapeHtml(initialValue)}</textarea>
      <div id="${textareaId}-preview" class="markdown-body editor-preview" style="display: none;"></div>
    </div>
  `;
}

/**
 * Switch a document modal's content editor between write and preview modes.
 * @param {string} textareaId - which editor (create vs. edit modal)
 * @param {string} mode - 'write' or 'preview'
 */
function setDocEditorMode(textareaId, mode) {
  const writeTab = document.getElementById(`${textareaId}-tab-write`);
  const previewTab = document.getElementById(`${textareaId}-tab-preview`);
  const textarea = document.getElementById(textareaId);
  const preview = document.getElementById(`${textareaId}-preview`);
  if (!writeTab || !previewTab || !textarea || !preview) return;

  const isPreview = mode === 'preview';
  writeTab.classList.toggle('active', !isPreview);
  previewTab.classList.toggle('active', isPreview);
  textarea.style.display = isPreview ? 'none' : 'block';
  preview.style.display = isPreview ? 'block' : 'none';

  if (isPreview) {
    const value = textarea.value.trim();
    // renderDescriptionContent (not raw renderMarkdown) so a previewed
    // "see CHT-123" auto-links the same way it will once saved and viewed
    // on the document detail page (matches issue-detail-view.js's own
    // description preview, which has the same parity requirement).
    preview.innerHTML = value ? renderDescriptionContent(value) : '<span class="text-muted">Nothing to preview.</span>';
  }
}

/**
 * Wire draft persistence for a document modal's title/content/icon fields —
 * restore an abandoned draft on open, save on every input (CHT-1213; CHT-1041
 * explicitly didn't cover documents).
 *
 * Restore policy follows storage.js's DRAFT POLICY block (PR #210 review
 * finding 1), mirroring issue-edit.js's edit-modal behavior:
 * - CREATE modal (no serverContent): no server content to clobber, so any
 *   draft prefills freely.
 * - EDIT modal (serverContent given): only prefill when the draft's basedOn
 *   snapshot matches the live server fields, with a visible "restored"
 *   notice — never silently. On mismatch (someone else edited the document
 *   since the draft was abandoned) the server content stays, a warning
 *   explains why, and the stored draft is left untouched: a user opening
 *   this modal to change an unrelated field (project, sprint) must not
 *   silently commit a forgotten stale draft.
 * @param {string} key - 'new' for the create modal, documentId for edit
 * @param {object} [ids] - field ids; defaults to the create modal's ids
 * @param {object|null} [serverContent] - the live `{title, content, icon}`
 *   loaded into the edit modal, or null for the create modal
 */
function wireDocumentModalDraft(key, ids = { title: 'doc-title', content: 'doc-content', icon: 'doc-icon' }, serverContent = null) {
  setModalDraftKeeps('the title, content and icon');
  const titleInput = document.getElementById(ids.title);
  const contentInput = document.getElementById(ids.content);
  const iconInput = document.getElementById(ids.icon);

  const draft = getDocumentDraft(key);
  if (draft) {
    const base = getDocumentDraftBase(key);
    const baseMatchesServer = serverContent !== null && base !== null
      && base.title === serverContent.title
      && base.content === serverContent.content
      && base.icon === serverContent.icon;
    const warnEl = document.getElementById(`${ids.content}-draft-warning`);
    if (serverContent === null) {
      // Create modal — prefill freely
      if (draft.title && titleInput) titleInput.value = draft.title;
      if (draft.content && contentInput) contentInput.value = draft.content;
      if (draft.icon && iconInput) iconInput.value = draft.icon;
    } else if (baseMatchesServer) {
      if (titleInput) titleInput.value = draft.title || '';
      if (contentInput) contentInput.value = draft.content || '';
      if (iconInput) iconInput.value = draft.icon || '';
      if (warnEl) {
        warnEl.textContent = 'Restored your unsaved draft.';
        warnEl.classList.remove('hidden');
      }
    } else if (warnEl) {
      warnEl.textContent = 'You have an unsaved draft from an older version of this document — it was not loaded here, to avoid overwriting newer changes.';
      warnEl.classList.remove('hidden');
    }
  }

  const saveDraft = () => {
    const current = {
      title: titleInput?.value || '',
      content: contentInput?.value || '',
      icon: iconInput?.value || '',
    };
    // Nothing actually diverges from the server content → no draft to keep
    // (mirrors issue-edit.js clearing the slot when the value returns to
    // the saved description)
    if (serverContent !== null
        && current.title === serverContent.title
        && current.content === serverContent.content
        && current.icon === serverContent.icon) {
      setDocumentDraft(key, null);
      return;
    }
    setDocumentDraft(key, current, serverContent);
  };
  [titleInput, contentInput, iconInput].forEach(el => el?.addEventListener('input', saveDraft));
}

/**
 * Show the create document modal
 */
export async function showCreateDocumentModal() {
  _onDocumentCreated = null; // Clear any sprint-context callback
  // Get projects for dropdown
  const projects = getProjects();
  // Get current project from localStorage if available
  const currentProjectId = getSavedProjectId() || '';

  const projectOptions = projects.map(p =>
    `<option value="${p.id}" ${p.id === currentProjectId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`
  ).join('');

  document.getElementById('modal-title').textContent = 'Create Document';
  document.getElementById('modal-content').innerHTML = `
    <form data-action="create-document">
      <div class="form-group">
        <label for="doc-title">Title</label>
        <input type="text" id="doc-title" required>
      </div>
      <div class="form-group">
        <label for="doc-project">Project</label>
        <select id="doc-project" data-action="update-doc-sprint-dropdown" data-sprint-select="doc-sprint">
          <option value="">Global (Team-wide)</option>
          ${projectOptions}
        </select>
      </div>
      <div class="form-group">
        <label for="doc-sprint">Sprint (optional)</label>
        <select id="doc-sprint" disabled>
          <option value="">Select project first</option>
        </select>
      </div>
      ${docContentEditorHtml('doc-content')}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="\u{1F4C4}" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `;
  showModal();
  wireDocumentModalDraft('new');

  // If a project is pre-selected, load its sprints; none is selected, since
  // the field is optional (CHT-2171). The sprint page's Create Sprint
  // Document dialog is the one that preselects a sprint.
  if (currentProjectId) {
    await updateSprintDropdown('doc-sprint', currentProjectId);
  }
}

// Callback invoked after a document is created (CHT-1126).
// Set by showCreateSprintDocumentModal to refresh the sprint detail view.
let _onDocumentCreated = null;

/**
 * Show the create document modal pre-configured for a specific sprint (CHT-1126).
 * Used from the sprint detail view to author a doc attached to that sprint.
 * @param {string} sprintId - Sprint ID to pre-select
 * @param {string} projectId - Project ID the sprint belongs to
 * @param {Function} [onCreated] - Optional callback after successful creation
 */
export async function showCreateSprintDocumentModal(sprintId, projectId, onCreated) {
  _onDocumentCreated = onCreated || null;
  const projects = getProjects();

  const projectOptions = projects.map(p =>
    `<option value="${escapeAttr(p.id)}" ${p.id === projectId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`
  ).join('');

  document.getElementById('modal-title').textContent = 'Create Sprint Document';
  document.getElementById('modal-content').innerHTML = `
    <form data-action="create-document">
      <div class="form-group">
        <label for="doc-title">Title</label>
        <input type="text" id="doc-title" required>
      </div>
      <div class="form-group">
        <label for="doc-project">Project</label>
        <select id="doc-project" data-action="update-doc-sprint-dropdown" data-sprint-select="doc-sprint">
          <option value="">Global (Team-wide)</option>
          ${projectOptions}
        </select>
      </div>
      <div class="form-group">
        <label for="doc-sprint">Sprint</label>
        <select id="doc-sprint" disabled>
          <option value="">Loading sprints...</option>
        </select>
      </div>
      ${docContentEditorHtml('doc-content')}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="\u{1F4C4}" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `;
  showModal();
  wireDocumentModalDraft('new');

  // Pre-select the sprint
  if (projectId) {
    await updateSprintDropdown('doc-sprint', projectId, sprintId);
  }
}

/**
 * Handle create document form submission
 * @param {Event} event - Form submit event
 */
export async function handleCreateDocument(event) {
  event.preventDefault();

  const teamId = getCurrentTeam()?.id;
  if (!teamId) {
    showToast('No team selected', 'error');
    return false;
  }

  const projectId = document.getElementById('doc-project').value || null;
  const sprintId = document.getElementById('doc-sprint').value || null;
  const data = {
    title: document.getElementById('doc-title').value,
    content: document.getElementById('doc-content').value,
    icon: document.getElementById('doc-icon').value || null,
    project_id: projectId,
    sprint_id: sprintId,
  };

  try {
    await api.createDocument(teamId, data);
    setDocumentDraft('new', null);
    await loadDocuments(teamId);
    closeModal();
    showToast('Document created!', 'success');
    if (_onDocumentCreated) {
      const cb = _onDocumentCreated;
      _onDocumentCreated = null;
      cb();
    }
  } catch (e) {
    showApiError('create document', e);
  }
  return false;
}

// Snapshot of the server {title, content} the edit modal opened with, so
// handleUpdateDocument can detect a concurrent edit before overwriting it
// (CHT-1243; resolves the CHT-1213 doc-edit audit item 10 gap). Only one
// edit modal exists at a time, so module-level state suffices.
let editDocBaselineId = null;
let editDocBaseline = null;
// Which of icon, project and sprint the user changed in the open Edit
// Document dialog: only those are sent (CHT-2179, PR #710 review I5).
let editDocTouched = new Set();
// The server {title, content} the conflict warning was shown for; a save
// proceeds as an overwrite only while the server still matches it, so a
// third writer after the warning warns again (CHT-1268).
let editDocConflictWarnedFor = null;
let editDocSaving = false;

/**
 * Show the edit document modal
 * @param {string} documentId - Document ID to edit
 */
export async function showEditDocumentModal(documentId) {
  try {
    const doc = await api.getDocument(documentId);
    editDocBaselineId = documentId;
    editDocBaseline = {
      title: doc.title || '', content: doc.content || '',
      // What the dialog opened with: a control changed and then changed
      // back sends nothing (PR #710 re-review N3).
      icon: doc.icon || null, project_id: doc.project_id || null, sprint_id: doc.sprint_id || null,
    };
    editDocConflictWarnedFor = null;

    // Get projects for dropdown
    const projects = getProjects();
    const projectOptions = projects.map(p =>
      `<option value="${p.id}" ${p.id === doc.project_id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`
    ).join('');

    document.getElementById('modal-title').textContent = 'Edit Document';
    document.getElementById('modal-content').innerHTML = `
      <form data-action="update-document" data-document-id="${escapeAttr(documentId)}">
        <div class="form-group">
          <label for="edit-doc-title">Title</label>
          <input type="text" id="edit-doc-title" value="${escapeAttr(doc.title)}" required>
        </div>
        <div class="form-group">
          <label for="edit-doc-project">Project</label>
          <select id="edit-doc-project" data-action="update-doc-sprint-dropdown" data-sprint-select="edit-doc-sprint">
            <option value="" ${!doc.project_id ? 'selected' : ''}>Global (Team-wide)</option>
            ${projectOptions}
          </select>
        </div>
        <div class="form-group">
          <label for="edit-doc-sprint">Sprint (optional)</label>
          <select id="edit-doc-sprint" ${!doc.project_id ? 'disabled' : ''}>
            <option value="">${!doc.project_id ? 'Select project first' : 'None'}</option>
          </select>
        </div>
        <div id="edit-doc-content-draft-warning" class="description-draft-warning hidden"></div>
        ${docContentEditorHtml('edit-doc-content', doc.content || '')}
        <div class="form-group">
          <label for="edit-doc-icon">Icon (emoji)</label>
          <input type="text" id="edit-doc-icon" value="${escapeAttr(doc.icon || '')}" maxlength="2">
        </div>
        <button type="submit" class="btn btn-primary">Update Document</button>
      </form>
    `;
    showModal();
    wireDocumentModalDraft(
      documentId,
      { title: 'edit-doc-title', content: 'edit-doc-content', icon: 'edit-doc-icon' },
      { title: doc.title || '', content: doc.content || '', icon: doc.icon || '' }
    );

    editDocTouched = new Set();
    const touchedBy = { 'edit-doc-icon': ['icon'], 'edit-doc-project': ['project_id'], 'edit-doc-sprint': ['sprint_id'] };
    for (const [id, fields] of Object.entries(touchedBy)) {
      const el = document.getElementById(id);
      const mark = () => { if (editDocBaselineId === documentId) fields.forEach(f => editDocTouched.add(f)); };
      el?.addEventListener('input', mark);
      el?.addEventListener('change', mark);
    }
    // A restored draft's icon is the user's change too.
    if ((document.getElementById('edit-doc-icon')?.value || '') !== (doc.icon || '')) editDocTouched.add('icon');

    // Load sprints for current project if document has one
    if (doc.project_id) {
      await updateSprintDropdown('edit-doc-sprint', doc.project_id, doc.sprint_id);
    }
  } catch (e) {
    showApiError('load document', e);
  }
}

/**
 * Handle update document form submission
 *
 * Concurrent edits no longer silently last-write-win (the CHT-1213
 * doc-edit audit item 10 gap): before saving, we re-fetch the document
 * and compare its title/content against the snapshot this edit modal
 * opened with. On a mismatch the first save is intercepted with a
 * warning — mirroring issue-detail-view.js's remote-conflict-on-save
 * flow — and saving again proceeds as an explicit overwrite. The
 * overwrite is safe because every body edit is snapshotted into the
 * document's revision history (CHT-1243), so the other writer's
 * version stays recoverable via "View history".
 *
 * @param {Event} event - Form submit event
 * @param {string} documentId - Document ID to update
 */
export async function handleUpdateDocument(event, documentId) {
  event.preventDefault();

  const projectId = document.getElementById('edit-doc-project').value || null;
  const sprintId = document.getElementById('edit-doc-sprint').value || null;
  const data = {
    title: document.getElementById('edit-doc-title').value,
    content: document.getElementById('edit-doc-content').value,
    icon: document.getElementById('edit-doc-icon').value || null,
    project_id: projectId,
    sprint_id: sprintId,
  };

  // Icon, project and sprint go only when the user changed them in this
  // dialog: the staleness check below compares title and content, so
  // sending an untouched one would silently revert someone else's change
  // (CHT-2179), and a sprint list that failed to load or had not loaded
  // yet would clear the sprint (PR #710 review I5). Whether the user
  // touched the control is what counts, not whether its value differs:
  // a select whose options did not load differs without a change.
  // A field goes when the user touched it and it ends up different from
  // what the dialog opened with; a new project always takes its sprint
  // with it, since the sprint options change with the project.
  const formIcon = data.icon;
  if (editDocBaselineId === documentId && editDocBaseline) {
    const opened = editDocBaseline;
    const changed = f => editDocTouched.has(f) && data[f] !== opened[f];
    const send = { icon: changed('icon'), project_id: changed('project_id') };
    send.sprint_id = send.project_id || changed('sprint_id');
    for (const field of ['icon', 'project_id', 'sprint_id']) {
      if (!send[field]) delete data[field];
    }
  }

  // One save at a time (PR #580 review C1): a second submit racing the
  // first's GET would find the version the first just warned about and
  // overwrite it. The button says so while a save is in flight (review N1).
  if (editDocSaving) return false;
  editDocSaving = true;
  const submitBtn = event?.target?.querySelector?.('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;
  try {
    return await saveDocumentEdit(documentId, data, formIcon);
  } finally {
    editDocSaving = false;
    if (submitBtn) submitBtn.disabled = false;
  }
}

async function saveDocumentEdit(documentId, data, formIcon = data.icon) {
  // Only run the staleness pre-check when the modal's warning element is
  // present — an intercept with nowhere to explain itself would just be a
  // save that silently does nothing.
  const conflictWarnEl = document.getElementById('edit-doc-content-draft-warning');
  // This save's own baseline, read before any await: another document's
  // dialog opened meanwhile must not be compared against (review N2).
  const baseline = editDocBaselineId === documentId ? editDocBaseline : null;
  const warnedFor = editDocConflictWarnedFor;
  if (conflictWarnEl && baseline) {
    let server = null;
    try {
      server = await api.getDocument(documentId);
    } catch {
      // The staleness pre-check is advisory: if this GET fails, the PATCH
      // below will almost certainly fail too and surface its own error —
      // don't block the save on a failed advisory read.
    }
    const now = server && { title: server.title || '', content: server.content || '' };
    const changed = (a, b) => a.title !== b.title || a.content !== b.content;
    // The server already holding exactly what is being saved (a retried
    // save whose first try committed, or the same text saved from another
    // tab) is no conflict (PR #580 review I2).
    const mine = { title: data.title || '', content: data.content || '' };
    if (editDocBaselineId !== documentId) {
      // The dialog moved on to another document while this one was being
      // checked: this save is abandoned rather than written blind.
      return false;
    }
    if (now && changed(now, baseline) && changed(now, mine)
        && (!warnedFor || changed(now, warnedFor))) {
      const again = warnedFor !== null;
      editDocConflictWarnedFor = now;
      conflictWarnEl.textContent = again
        ? 'This document was changed AGAIN by someone else since the last warning, so nothing was saved. Review your title and text, then save again to overwrite their newer version. It will stay recoverable via "View history".'
        : 'This document was changed by someone else while you were editing, so nothing was saved. Review your title and text, then save again to overwrite their version. It will stay recoverable via "View history".';
      conflictWarnEl.scrollIntoView?.({ block: 'nearest' });
      conflictWarnEl.classList.remove('hidden');
      return false;
    }
  }

  try {
    await api.updateDocument(documentId, data);
    editDocBaselineId = null;
    editDocBaseline = null;
    // Clear the draft only when this save actually committed it — a save
    // from the no-prefill path (stale draft, warning shown, server content
    // kept) must not delete the draft the warning just told the user about
    // (mirrors issue-edit.js's handleUpdateIssue).
    const storedDraft = getDocumentDraft(documentId);
    if (storedDraft
        && storedDraft.title === data.title
        && storedDraft.content === data.content
        && (storedDraft.icon || '') === (formIcon || '')) {
      setDocumentDraft(documentId, null);
    }
    closeModal();
    await viewDocument(documentId);
    showToast('Document updated!', 'success');
  } catch (e) {
    showApiError('update document', e);
  }
  return false;
}

/**
 * Delete a document
 * @param {string} documentId - Document ID to delete
 */
export async function deleteDocument(documentId) {
  if (!confirm('Are you sure you want to delete this document?')) return;

  try {
    await api.deleteDocument(documentId);
    const teamId = getCurrentTeam()?.id;
    await loadDocuments(teamId);
    navigateTo('documents');
    showToast('Document deleted!', 'success');
  } catch (e) {
    showApiError('delete document', e);
  }
}

// Window-exposed wrapper for sprint dropdown update
function updateDocSprintDropdown(selectId, projectId) {
  updateSprintDropdown(selectId, projectId);
}

/**
 * Show modal to link a document to an issue
 * @param {string} documentId - Document ID to link
 */
export async function showLinkIssueModal(documentId) {
  document.getElementById('modal-title').textContent = 'Link Issue';
  document.getElementById('modal-content').innerHTML = `
    <form>
      <div class="form-group">
        <label for="link-issue-search">Search Issues</label>
        <input type="text" id="link-issue-search" placeholder="Search by title or ID..." data-action="search-issues-to-link" data-document-id="${escapeAttr(documentId)}">
      </div>
      <div id="link-issue-results" class="link-results">
        <p class="empty-state-small">Enter a search term to find issues</p>
      </div>
    </form>
  `;
  showModal();
}

/**
 * Search issues for linking
 * @param {string} query - Search query
 * @param {string} documentId - Document ID to link to
 */
async function searchIssuesToLink(query, documentId) {
  const resultsDiv = document.getElementById('link-issue-results');
  if (!query || query.length < 2) {
    resultsDiv.innerHTML = '<p class="empty-state-small">Enter a search term to find issues</p>';
    return;
  }

  try {
    const teamId = getCurrentTeam()?.id;
    const issues = await api.searchIssues(teamId, query);
    if (issues.length === 0) {
      resultsDiv.innerHTML = '<p class="empty-state-small">No issues found</p>';
      return;
    }

    resultsDiv.innerHTML = issues.map(issue => `
      <div class="link-result-item" data-action="link-to-issue" data-document-id="${escapeAttr(documentId)}" data-issue-id="${escapeAttr(issue.id)}">
        <span class="link-result-id">${escapeHtml(issue.identifier)}</span>
        <span class="link-result-title">${escapeHtml(issue.title)}</span>
      </div>
    `).join('');
  } catch {
    resultsDiv.innerHTML = '<p class="empty-state-small error">Error searching issues</p>';
  }
}

/**
 * Link a document to an issue
 * @param {string} documentId - Document ID
 * @param {string} issueId - Issue ID
 */
async function linkToIssue(documentId, issueId) {
  try {
    await api.linkDocumentToIssue(documentId, issueId);
    closeModal();
    showToast('Issue linked!', 'success');
    await viewDocument(documentId, false);
  } catch (e) {
    showApiError('link issue', e);
  }
}

/**
 * Unlink a document from an issue
 * @param {string} documentId - Document ID
 * @param {string} issueId - Issue ID
 */
export async function unlinkDocumentFromIssue(documentId, issueId) {
  if (!confirm('Unlink this issue from the document?')) return;

  try {
    await api.unlinkDocumentFromIssue(documentId, issueId);
    showToast('Issue unlinked!', 'success');
    await viewDocument(documentId, false);
  } catch (e) {
    showApiError('unlink issue', e);
  }
}

/**
 * Handle adding a comment to a document
 * @param {Event} event - Form submit event
 * @param {string} documentId - Document ID
 */
let docCommentSubmitting = false;

export async function handleAddDocumentComment(event, documentId) {
  event.preventDefault();
  if (docCommentSubmitting) return false;

  const textarea = document.getElementById('new-doc-comment');
  const content = textarea.value.trim();

  if (!content) {
    showToast('Please enter a comment', 'error');
    return false;
  }

  // Empty the box and drop the saved draft before posting, so no re-render
  // (the one below, or a live refresh while the post is in flight) puts the
  // comment being sent back in the box (CHT-2157). A failure restores both.
  const typed = textarea.value;
  textarea.value = '';
  setCommentDraft(documentId, null);
  docCommentSubmitting = true;
  try {
    const created = await api.createDocumentComment(documentId, content);
    showToast('Comment added!', 'success');
    // @handles that reached nobody (CHT-1743)
    showMentionWarnings(created);
    await viewDocument(documentId, false);
  } catch (e) {
    // Unless the viewer has typed something newer meanwhile (CHT-2157).
    if (restoreUnsentComment('new-doc-comment', typed)) setCommentDraft(documentId, typed);
    showApiError('add comment', e);
  } finally {
    docCommentSubmitting = false;
  }

  return false;
}

/**
 * Show modal to add a label to a document
 * @param {string} documentId - Document ID
 */
export async function showAddLabelToDocModal(documentId) {
  const teamId = getCurrentTeam()?.id;
  if (!teamId) {
    showToast('No team selected', 'error');
    return;
  }

  try {
    const labels = await api.getLabels(teamId);
    if (labels.length === 0) {
      document.getElementById('modal-title').textContent = 'Add Label';
      document.getElementById('modal-content').innerHTML = `
        <p class="empty-state-small">No labels available. Create labels in Settings.</p>
      `;
      showModal();
      return;
    }

    const labelItems = labels.map(label => `
      <div class="label-select-item" data-action="add-label-to-doc" data-document-id="${escapeAttr(documentId)}" data-label-id="${escapeAttr(label.id)}" style="cursor: pointer; padding: 0.5rem; border-radius: 4px; margin-bottom: 0.5rem; display: flex; align-items: center; gap: 0.5rem;">
        <span class="badge" style="background-color: ${sanitizeColor(label.color)}; color: white;">${escapeHtml(label.name)}</span>
        ${label.description ? `<span class="text-muted">${escapeHtml(label.description)}</span>` : ''}
      </div>
    `).join('');

    document.getElementById('modal-title').textContent = 'Add Label';
    document.getElementById('modal-content').innerHTML = `
      <div class="label-select-list">${labelItems}</div>
    `;
    showModal();
  } catch (e) {
    showApiError('load labels', e);
  }
}

/**
 * Add a label to a document
 * @param {string} documentId - Document ID
 * @param {string} labelId - Label ID
 */
async function addLabelToDoc(documentId, labelId) {
  try {
    await api.addLabelToDocument(documentId, labelId);
    closeModal();
    showToast('Label added!', 'success');
    await viewDocument(documentId, false);
  } catch (e) {
    showApiError('add label', e);
  }
}

/**
 * Remove a label from a document
 * @param {string} documentId - Document ID
 * @param {string} labelId - Label ID
 */
async function removeLabelFromDoc(documentId, labelId) {
  try {
    await api.removeLabelFromDocument(documentId, labelId);
    showToast('Label removed!', 'success');
    await viewDocument(documentId, false);
  } catch (e) {
    showApiError('remove label', e);
  }
}

// ============================================================================
// Event delegation actions
// ============================================================================

registerActions({
    'view-document': (event, data) => {
        event.preventDefault();
        viewDocument(data.documentId);
    },
    'set-doc-editor-mode': (_event, data) => {
        setDocEditorMode(data.target, data.mode);
    },
    'retry-load-documents': async () => {
        // A failed project list is what stopped the load (CHT-1976):
        // reload it first, or the retry stops at the same place.
        const teamId = getCurrentTeam()?.id;
        if (teamId && projectListState().failedTeamId === teamId) await loadProjects();
        loadDocuments(getCurrentTeam()?.id);
    },
    'retry-document-comments': (_event, data) => {
        // Simplest correct fix for the comments-fetch failure: re-run the
        // whole detail-view load (CHT-1213). A surgical "just re-fetch
        // comments and patch the DOM" version would also need to re-wire the
        // form's Cmd+Enter/draft/mention listeners it just replaced — full
        // reload gets that for free via the same path every other load takes.
        viewDocument(data.documentId, false);
    },
    'toggle-doc-selection': (_event, data) => {
        toggleDocSelection(data.docId);
    },
    'clear-doc-search': () => {
        clearDocSearch();
    },
    'clear-all-doc-filters': () => {
        clearAllDocFilters();
    },
    'show-bulk-move-modal': () => {
        showBulkMoveModal();
    },
    'bulk-delete-documents': () => {
        bulkDeleteDocuments();
    },
    'select-all-docs': () => {
        selectAllDocs();
    },
    'clear-doc-selection': () => {
        clearDocSelection();
    },
    'exit-selection-mode': () => {
        exitSelectionMode();
    },
    'enter-selection-mode': () => {
        enterSelectionMode();
    },
    'handle-bulk-move': (event) => {
        handleBulkMove(event);
    },
    'unlink-document-issue': (_event, data) => {
        unlinkDocumentFromIssue(data.documentId, data.issueId);
    },
    'show-link-issue-modal': (_event, data) => {
        showLinkIssueModal(data.documentId);
    },
    'add-document-comment': (event, data) => {
        handleAddDocumentComment(event, data.documentId);
    },
    'remove-label-from-doc': (_event, data) => {
        removeLabelFromDoc(data.documentId, data.labelId);
    },
    'show-add-label-to-doc-modal': (_event, data) => {
        showAddLabelToDocModal(data.documentId);
    },
    'show-edit-document-modal': (_event, data) => {
        showEditDocumentModal(data.documentId);
    },
    'delete-document': (_event, data) => {
        deleteDocument(data.documentId);
    },
    'create-document': (event) => {
        handleCreateDocument(event);
    },
    'update-doc-sprint-dropdown': (_event, data, target) => {
        updateDocSprintDropdown(data.sprintSelect, target.value);
    },
    'update-document': (event, data) => {
        handleUpdateDocument(event, data.documentId);
    },
    'search-issues-to-link': (_event, data, target) => {
        searchIssuesToLink(target.value, data.documentId);
    },
    'link-to-issue': (_event, data) => {
        linkToIssue(data.documentId, data.issueId);
    },
    'add-label-to-doc': (_event, data) => {
        addLabelToDoc(data.documentId, data.labelId);
    },
});

