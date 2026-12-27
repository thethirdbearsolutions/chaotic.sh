/**
 * Projects module for Chaotic frontend
 * Handles project loading, creation, editing, and settings
 */

import { api } from './api.js';
import { escapeHtml, escapeAttr, sanitizeColor } from './utils.js';
import { showModal, closeModal, showToast, showApiError } from './ui.js';
import { getSavedProject, setSavedProject } from './storage.js';
import { getCurrentTeam, getCurrentProject, setCurrentProject, setCurrentProjectQuietly, getCurrentView, setCurrentView, subscribe } from './state.js';
import { updateUrlWithProject, canonicalizeProjectParam, keepEntryProject, ENTRY_PROJECT_KEY } from './url-helpers.js';
import { registerActions } from './event-delegation.js';
import { navigateTo, saveScrollPosition, syncAllNavHrefs } from './router.js';
import { renderMarkdown } from './gate-approvals.js';
import { renderEmptyState, EMPTY_ICONS } from './empty-states.js';
import { loadProjectAttachments } from './project-attachments.js';
import { renderConditionBuilder, collectConditions } from './rituals.js';
import { loadNeverReadyLabels, renderNeverReadyLabels } from './never-ready-labels.js';

// Module state
let projects = [];
// The team `projects` was loaded for, and the team whose load last failed
// (CHT-1976). A project filter is sent beside a team only when the list
// is that team's: mid team switch the list is still the old team's.
let projectsTeamId = null;
let projectsFailedTeamId = null;

// The one project scope picker, in the sidebar (CHT-2058). Every view
// follows currentProject; an empty value is "All projects".
export const PROJECT_SWITCHER_ID = 'project-switcher';

// What "All projects" is saved as, so the choice survives a reload. The
// saved value is otherwise a project id, and no id looks like this.
export const ALL_PROJECTS = 'all';

/**
 * How the address names a project: its key (`?project=CHT`), which a
 * person can read and type, not its 36-character id (CHT-2204). An id
 * this tab has no project for is written as is.
 * @param {string|null} projectId
 * @returns {string|null}
 */
export function projectUrlParam(projectId) {
  if (!projectId) return projectId;
  return projects.find(p => p.id === projectId)?.key || projectId;
}

/**
 * The project id an address's `?project=` names (CHT-2204): a key, in
 * any case, or an id (links written before keys were used, and saved
 * filters, still carry one). A value that matches no loaded project
 * comes back unchanged, for the caller's own "is it known?" check.
 * @param {string|null} value
 * @returns {string|null}
 */
/**
 * True for a value shaped like a project id (a UUID), as opposed to a
 * key: before the project list loads, only an id can be trusted as the
 * scope (CHT-2204).
 * @param {string|null} value
 */
export function looksLikeProjectId(value) {
  return typeof value === 'string' && PROJECT_ID_RE.test(value);
}
const PROJECT_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function projectIdFromUrlParam(value) {
  if (!value) return value || null;
  if (projects.some(p => p.id === value)) return value;
  const upper = value.toUpperCase();
  return projects.find(p => typeof p.key === 'string' && p.key.toUpperCase() === upper)?.id || value;
}

/** Show `projectId` (or All projects for null) in the switcher. */
export function syncProjectSwitcher(projectId = getCurrentProject()) {
  const el = document.getElementById(PROJECT_SWITCHER_ID);
  if (el) el.value = projectId || '';
}

/**
 * Take the project a Back/Forward entry names (CHT-1233): what the central
 * subscriber below does, minus the address rewrite (the entry already has
 * its address) and without waking the views' subscribers (the routed page
 * loads itself for this project).
 * @param {string} projectId
 */
export function adoptProjectFromHistory(projectId) {
  setCurrentProjectQuietly(projectId);
  // An entry left on "All projects" (CHT-2161) restores that choice, as
  // chooseAllProjects() would: links built from the saved project (Issues,
  // Board) must not bring the later-chosen one back.
  setSavedProject(projectId || ALL_PROJECTS);
  syncProjectSwitcher(projectId);
  // What app.js's project subscriber does, which a quiet set skips: the
  // sidebar links' hrefs name the new project before a hover (CHT-2158).
  syncAllNavHrefs();
}

/**
 * Make the project of the issue or epic on screen the current project
 * (CHT-2158), as choosing it in the switcher would: the switcher shows it,
 * it is remembered, and a new issue defaults to it. Its address carries no
 * ?project=, so Back to it after the switcher moved to another project
 * restored nothing, and the switcher (and a new issue's default project)
 * kept the other one. Quietly, like adoptProjectFromHistory(): the detail
 * page has loaded itself, and the lists' subscribers would reload for, and
 * rewrite the address of, a page that is not on screen. "All projects"
 * already includes the issue's project, so it is left as chosen; so is a
 * project the list does not have.
 *
 * Call it once the page has rendered, never before: a load that fails or
 * is overtaken must not move the user's project (PR #703 review I2).
 * @param {string|null|undefined} projectId the issue's project_id
 * @param {{kind?: 'issue'|'epic', refs?: Array<string|null|undefined>}} [page]
 *   the page shown: its kind and the refs its address may name it by
 *   (identifier, id, the ref it was opened with). Its address loses a
 *   stale ?project= only when it is this page's own.
 */
export function followDetailProject(projectId, { kind, refs = [] } = {}) {
  const current = getCurrentProject();
  if (!projectId || !current || current === projectId) return;
  if (!projects.some(p => p.id === projectId)) return;
  adoptProjectFromHistory(projectId);
  if (kind && isDetailPageAddress(kind, refs)) {
    dropDetailProjectParam(projectId);
  }
}

function isPlainState(state) {
  return state !== null && typeof state === 'object' && !Array.isArray(state);
}

/**
 * What an entry records for `projectId` (CHT-2161): the id, null for "All
 * projects" chosen on purpose (the saved choice is All), or undefined to
 * record nothing. A null that is not a choice (a team with no projects,
 * one whose projects are still loading) would otherwise read later as
 * All and win over the saved project (PR #706 review I1).
 * @param {string|null|undefined} projectId
 * @returns {string|null|undefined}
 */
function entryProjectToRecord(projectId) {
  if (projectId) return projectId;
  return getSavedProject() === ALL_PROJECTS ? null : undefined;
}

/**
 * `state` with the project it was made under (CHT-2161), unless it names
 * one already or there is none to record (entryProjectToRecord). Anything
 * but a plain object (or none) is left as it is.
 * @param {*} state
 * @param {string|null} [projectId]
 */
export function withEntryProject(state, projectId = getCurrentProject()) {
  const project = entryProjectToRecord(projectId);
  if (project === undefined) return state;
  if (state === null || state === undefined) return { [ENTRY_PROJECT_KEY]: project };
  if (!isPlainState(state) || ENTRY_PROJECT_KEY in state) return state;
  return { ...state, [ENTRY_PROJECT_KEY]: project };
}

/**
 * Record `projectId` (the current project by default) as the current
 * history entry's, in place, keeping the rest of its state (CHT-2161).
 * A null that is not "All projects" chosen on purpose is not recorded.
 * @param {string|null} [projectId]
 * @param {string} [url] the entry's address, rewritten in the same step
 */
export function recordEntryProject(projectId = getCurrentProject(), url = window.location.href) {
  const state = history.state;
  if (state !== null && state !== undefined && !isPlainState(state)) return;
  const project = entryProjectToRecord(projectId);
  if (project === undefined && url === window.location.href) return;
  try {
    history.replaceState(project === undefined ? state : { ...(state || {}), [ENTRY_PROJECT_KEY]: project }, '', url);
  } catch {
    // A state the browser cannot store again: leave the entry as it is.
  }
}

/**
 * The project a history entry recorded (CHT-2161): a project id, null for
 * "All projects", or undefined when it recorded none (an entry made before
 * entries recorded one) or one the team no longer has. Then the caller
 * falls back to the address's ?project=.
 * @param {*} state
 * @returns {string|null|undefined}
 */
export function recordedEntryProject(state) {
  if (!isPlainState(state) || !(ENTRY_PROJECT_KEY in state)) return undefined;
  const projectId = state[ENTRY_PROJECT_KEY];
  if (projectId === null) return null;
  return projects.some(p => p.id === projectId) ? projectId : undefined;
}

/**
 * Make every pushed history entry record the project it was made under
 * (CHT-2161). An address under "All projects" carries no ?project=, so on
 * Back to it the saved project, by then whatever was chosen later, came
 * back. Wrapping pushState covers every place that pushes (the router,
 * the detail pages, documents, people, sprints...) and any added later.
 * A push that names its own project keeps it. Idempotent.
 */
export function recordProjectsInHistory() {
  const push = history.pushState;
  if (push[RECORDS_PROJECT]) return;
  const recording = function pushState(state, ...rest) {
    return push.call(this, withEntryProject(state), ...rest);
  };
  recording[RECORDS_PROJECT] = true;
  history.pushState = recording;
}
const RECORDS_PROJECT = Symbol('recordsProject');

/** True when the address is the issue or epic page's own (or its chat). */
function isDetailPageAddress(kind, refs) {
  const parts = window.location.pathname.split('/');
  if (parts[1] !== kind || !parts[2] || parts.length > 4 || (parts.length === 4 && parts[3] !== 'chat')) return false;
  let ref;
  try { ref = decodeURIComponent(parts[2]).toUpperCase(); } catch { return false; }
  return refs.some(r => typeof r === 'string' && r.toUpperCase() === ref);
}

/**
 * Take `?project=` off the address of the issue or epic page on screen (or
 * its chat), in place. Their addresses are pushed without one, but on a
 * full load boot's project subscriber writes the saved project onto it.
 * Left there after followDetailProject() moved on, the stale project leaked
 * into the next link (Issues, Home), which keep the address's project.
 * Without it they take the saved project, which is now the issue's.
 * The caller checks first that the address is the page's own
 * (isDetailPageAddress: /kind/ref or /kind/ref/chat, ref one of `refs`,
 * case-insensitive), so another entry is never touched (PR #703 review M1).
 * The same rewrite records `projectId` as the entry's: it was pushed under
 * the previous project, and Back to it must bring back the issue's
 * (CHT-2161).
 * @param {string} projectId
 */
function dropDetailProjectParam(projectId) {
  const params = new URLSearchParams(window.location.search);
  params.delete('project');
  const query = params.toString();
  recordEntryProject(projectId, `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
}

// Central subscriber: sync the switcher + localStorage when currentProject changes
subscribe((key, newValue) => {
  if (key !== 'currentProject') return;

  // Persist to localStorage
  if (newValue) {
    setSavedProject(newValue);
  }

  syncProjectSwitcher(newValue);

  // Update URL
  updateUrlWithProject(newValue || '');
  // And the entry's record of it, which Back restores (CHT-2161). A null
  // is recorded only when it is "All projects" chosen on purpose.
  recordEntryProject(newValue);
});

/**
 * Choose "All projects" on purpose: unlike a null set while loading, it is
 * remembered across reloads.
 */
export function chooseAllProjects() {
  setSavedProject(ALL_PROJECTS);
  setCurrentProject(null);
}

// A zero-point estimate charges nothing on close (CHT-1397). It is offered on
// every scale, last, so the number-key shortcuts for the scale's own values
// keep their keys; pickers give it no shortcut (CHT-1421).
export const ZERO_ESTIMATE_OPTION = Object.freeze({ value: 0, label: '0 points' });

// Shown on the zero option in every picker: how it differs from "No
// estimate", which a close charges as 1 point (CHT-1421).
export const ZERO_ESTIMATE_HINT = 'Charges nothing when the issue closes. "No estimate" counts as 1 point.';

// Estimate scale definitions
const ESTIMATE_SCALES = {
  fibonacci: [
    { value: null, label: 'No estimate' },
    { value: 1, label: '1 point' },
    { value: 2, label: '2 points' },
    { value: 3, label: '3 points' },
    { value: 5, label: '5 points' },
    { value: 8, label: '8 points' },
    { value: 13, label: '13 points' },
    { value: 21, label: '21 points' },
  ],
  linear: [
    { value: null, label: 'No estimate' },
    { value: 1, label: '1 point' },
    { value: 2, label: '2 points' },
    { value: 3, label: '3 points' },
    { value: 4, label: '4 points' },
    { value: 5, label: '5 points' },
    { value: 6, label: '6 points' },
    { value: 7, label: '7 points' },
    { value: 8, label: '8 points' },
    { value: 9, label: '9 points' },
    { value: 10, label: '10 points' },
  ],
  powers_of_2: [
    { value: null, label: 'No estimate' },
    { value: 1, label: '1 point' },
    { value: 2, label: '2 points' },
    { value: 4, label: '4 points' },
    { value: 8, label: '8 points' },
    { value: 16, label: '16 points' },
    { value: 32, label: '32 points' },
    { value: 64, label: '64 points' },
  ],
  tshirt: [
    { value: null, label: 'No estimate' },
    { value: 1, label: 'XS' },
    { value: 2, label: 'S' },
    { value: 3, label: 'M' },
    { value: 5, label: 'L' },
    { value: 8, label: 'XL' },
  ],
};

/**
 * Get current projects list
 * @returns {Array} Current projects
 */
export function getProjects() {
  return projects;
}

/**
 * Set projects list (for external updates)
 * @param {Array} newProjects - New projects list
 */
export function setProjects(newProjects, teamId = getCurrentTeam()?.id ?? null) {
  projects = newProjects;
  projectsTeamId = teamId;
  projectsFailedTeamId = null;
}

/**
 * The project list and the team it belongs to (CHT-1976):
 * `{ projects, teamId, failedTeamId }`. `teamId` is the team the list was
 * loaded for (null before any load); `failedTeamId` the team whose last
 * load failed, which leaves the list empty.
 * @returns {{projects: Array, teamId: (string|null), failedTeamId: (string|null)}}
 */
export function projectListState() {
  return { projects, teamId: projectsTeamId, failedTeamId: projectsFailedTeamId };
}

/**
 * Get estimate options for a project
 * @param {string} projectId - Project ID
 * @returns {Array} Estimate options
 */
export function getEstimateOptions(projectId) {
  const project = projects.find((p) => p.id === projectId);
  const scale = project?.estimate_scale || 'fibonacci';
  return [...(ESTIMATE_SCALES[scale] || ESTIMATE_SCALES.fibonacci), ZERO_ESTIMATE_OPTION];
}

/**
 * Format an estimate value for display
 * @param {number|null} value - Estimate value
 * @param {string} projectId - Project ID
 * @returns {string} Formatted estimate
 */
export function formatEstimate(value, projectId) {
  // 0 is a real (zero-point) estimate, not "unset" (CHT-1397, CHT-1406).
  if (value === null || value === undefined) return 'No estimate';
  const options = getEstimateOptions(projectId);
  const option = options.find((o) => o.value === value);
  return option ? option.label : `${value} points`;
}

/**
 * Check if an estimate value is outside the project's current scale
 * @param {number|null} value - Estimate value
 * @param {string} projectId - Project ID
 * @returns {boolean} True if value is set but not in the scale
 */
export function isOutOfScale(value, projectId) {
  // 0 is a zero-point estimate, never off-scale (mirrors chaotic_mcp_tools/estimates.py).
  if (value === null || value === undefined || value === 0) return false;
  const options = getEstimateOptions(projectId);
  return !options.some((o) => o.value === value);
}

/**
 * Get a hint about the estimate scale for a project
 * @param {string} projectId - Project ID
 * @returns {string} Scale hint text
 */
export function getEstimateScaleHint(projectId) {
  const project = projects.find((p) => p.id === projectId);
  const scale = project?.estimate_scale || 'fibonacci';
  const options = (ESTIMATE_SCALES[scale] || ESTIMATE_SCALES.fibonacci).filter(
    (o) => o.value !== null
  );
  if (scale === 'tshirt') {
    const mapping = options.map((o) => `${o.label}=${o.value}pt`).join(', ');
    return `This project uses t-shirt estimates (${mapping}). Budget is in points.`;
  }
  const values = options.map((o) => o.value).join(', ');
  const scaleNames = {
    fibonacci: 'Fibonacci',
    linear: 'Linear',
    powers_of_2: 'Powers of 2',
  };
  return `${scaleNames[scale] || scale} scale: ${values}`;
}

/**
 * Load projects for the current team
 */
export async function loadProjects() {
  const teamId = getCurrentTeam()?.id;
  if (!teamId) return;
  try {
    const list = await api.getProjects(teamId);
    // A response for a team switched away from is dropped.
    if (getCurrentTeam()?.id !== teamId) return;
    projects = list;
    projectsTeamId = teamId;
    projectsFailedTeamId = null;
    updateProjectFilters();
    chooseCurrentProject();
  } catch (e) {
    // Not the list of a team switched away from: keeping it would show
    // the old team's projects under the new team's name, and its project
    // filter would be sent beside the new team (CHT-1976). The views
    // read the failure from projectListState() and offer a retry.
    if (getCurrentTeam()?.id === teamId && projectsTeamId !== teamId) {
      projects = [];
      projectsTeamId = null;
      projectsFailedTeamId = teamId;
      updateProjectFilters();
    }
    showApiError('load projects', e);
  }
}

// True until this document first chooses a project: only that choice
// may take the history entry's recorded project (CHT-2161).
let firstChoice = true;

/** Tests: let the next chooseCurrentProject() read the entry's record again. */
export function _resetFirstProjectChoiceForTest() {
  firstChoice = true;
}

/**
 * Initialize currentProject from the projects list: keep it if valid,
 * else the history entry's recorded project > URL > saved > first. A saved "All projects" keeps it empty. Also
 * used when the boot cache (CHT-1972) supplies the list.
 */
export function chooseCurrentProject() {
  // An address naming its project by id (an old link) is rewritten to
  // the key once the list can say which key that is (CHT-2204).
  canonicalizeProjectParam();
  const current = getCurrentProject();
  if (current && projects.some(p => p.id === current)) {
    firstChoice = false;
    return;
  }
  // A team with no projects (new, or its last one deleted): no project
  // filter, or the previous team's project would stay current (CHT-1976).
  if (projects.length === 0) {
    firstChoice = false;
    if (current) setCurrentProject(null);
    return;
  }
  // A full load of an entry that recorded its project (a reload, Back
  // across documents) restores that project, All included, instead of
  // recording the saved one over it (CHT-2161). Only on the document's
  // first choice: after a team switch the entry on screen is the other
  // team's page, and its record says nothing about this team (PR #706
  // review I1).
  const recorded = firstChoice ? recordedEntryProject(history.state) : undefined;
  firstChoice = false;
  if (recorded) {
    setCurrentProject(recorded);
    return;
  }
  if (recorded === null) {
    setSavedProject(ALL_PROJECTS);
    if (current) setCurrentProject(null);
    return;
  }
  const params = new URLSearchParams(window.location.search);
  const urlProject = projectIdFromUrlParam(params.get('project'));
  if (urlProject && projects.some(p => p.id === urlProject)) {
    setCurrentProject(urlProject);
    return;
  }
  const saved = getSavedProject();
  if (saved === ALL_PROJECTS) {
    if (current) setCurrentProject(null);
    return;
  }
  if (saved && projects.some(p => p.id === saved)) {
    setCurrentProject(saved);
    return;
  }
  if (projects.length > 0) {
    setCurrentProject(projects[0].id);
  }
}

/**
 * Fill the project switcher with the team's projects and show the
 * current one. Each option carries its key as a hint, which the picker
 * shows and matches when filtering.
 */
export function updateProjectFilters() {
  const el = document.getElementById(PROJECT_SWITCHER_ID);
  if (!el) return;
  el.innerHTML =
    '<option value="">All projects</option>' +
    projects
      .map((p) => `<option value="${escapeAttr(p.id)}" data-hint="${escapeAttr(p.key || '')}">${escapeHtml(p.name)}</option>`)
      .join('');
  syncProjectSwitcher();
}

/**
 * Get the saved project ID from storage
 * @returns {string|null} Saved project ID
 */
export function getSavedProjectId() {
  // A saved "All projects" is not a project id: callers that build a URL
  // or open a project from it must see nothing saved (PR #543 review C1).
  const saved = getSavedProject();
  return saved === ALL_PROJECTS ? null : saved;
}

/**
 * Render the projects grid
 */
export function renderProjects() {
  const list = document.getElementById('projects-list');
  if (projects.length === 0) {
    list.innerHTML = renderEmptyState({
      icon: EMPTY_ICONS.projects,
      heading: 'No projects yet',
      description: 'Create your first project to get started',
      cta: { label: 'Create project', action: 'showCreateProjectModal' },
    });
    return;
  }

  list.innerHTML = projects
    .map(
      (project) => `
        <div class="grid-item" data-action="view-project" data-project-id="${escapeAttr(project.id)}">
            <div class="grid-item-header">
                <div class="grid-item-icon" style="background: ${sanitizeColor(project.color)}20; color: ${sanitizeColor(project.color)}">
                    ${escapeHtml(project.icon || project.key.charAt(0))}
                </div>
                <div class="grid-item-title">${escapeHtml(project.name)}</div>
                <button class="grid-item-edit" data-action="view-project-settings" data-project-id="${escapeAttr(project.id)}" title="Project settings">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                </button>
            </div>
            <div class="grid-item-description">${escapeHtml(project.description || 'No description')}</div>
            <div class="grid-item-footer">
                <span>${project.key}</span>
                <span>•</span>
                <span>${project.issue_count} issues</span>
            </div>
        </div>
    `
    )
    .join('');
}

/**
 * View a project's issues
 * @param {string} projectId - Project ID
 */
export function viewProject(projectId) {
  setCurrentProject(projectId);
  navigateTo('issues');
}

/**
 * Show the create project modal
 */
export function showCreateProjectModal() {
  document.getElementById('modal-title').textContent = 'Create Project';
  document.getElementById('modal-content').innerHTML = `
        <form data-action="create-project">
            <div class="form-group">
                <label for="project-name">Name</label>
                <input type="text" id="project-name" required>
            </div>
            <div class="form-group">
                <label for="project-key">Key (2-10 uppercase letters/numbers)</label>
                <input type="text" id="project-key" pattern="[A-Z0-9]{2,10}" required
                    style="text-transform: uppercase">
            </div>
            <div class="form-group">
                <label for="project-description">Description</label>
                <textarea id="project-description"></textarea>
            </div>
            <div class="form-group">
                <label for="project-color">Color</label>
                <input type="color" id="project-color" value="#6366f1">
            </div>
            <div class="form-group">
                <label for="project-estimate-scale">Estimate Scale</label>
                <select id="project-estimate-scale">
                    <option value="fibonacci">Fibonacci (1, 2, 3, 5, 8, 13, 21)</option>
                    <option value="linear">Linear (1-10)</option>
                    <option value="powers_of_2">Powers of 2 (1, 2, 4, 8, 16, 32, 64)</option>
                    <option value="tshirt">T-Shirt (XS, S, M, L, XL)</option>
                </select>
            </div>
            <div class="form-group">
                <label class="checkbox-label">
                    <input type="checkbox" id="project-human-rituals-required">
                    Require humans to complete rituals
                </label>
                <small class="form-hint">When unchecked, humans can close tickets without completing rituals</small>
            </div>
            <button type="submit" class="btn btn-primary">Create Project</button>
        </form>
    `;
  showModal();
}

/**
 * Handle create project form submission
 * @param {Event} event - Form submit event
 */
export async function handleCreateProject(event) {
  event.preventDefault();
  // CHT-1176: after signup a user can reach this with no current team
  // (0 teams but onboarding marked complete). getCurrentTeam() is then
  // null and getCurrentTeam().id below would throw "Cannot read
  // properties of null". Guard with a helpful message instead of crashing.
  const team = getCurrentTeam();
  if (!team) {
    showToast('Create a team first before creating a project.', 'error');
    return;
  }
  const data = {
    name: document.getElementById('project-name').value,
    key: document.getElementById('project-key').value.toUpperCase(),
    description: document.getElementById('project-description').value,
    color: document.getElementById('project-color').value,
    estimate_scale: document.getElementById('project-estimate-scale').value,
    human_rituals_required: document.getElementById(
      'project-human-rituals-required'
    ).checked,
  };

  try {
    await api.createProject(team.id, data);
    await loadProjects();
    renderProjects();
    closeModal();
    showToast('Project created!', 'success');
  } catch (e) {
    showApiError('create project', e);
  }
  return false;
}

/**
 * Confirm and delete a project
 * @param {string} projectId - Project ID to delete
 */
export async function confirmDeleteProject(projectId) {
  const project = projects.find((p) => p.id === projectId);
  if (!project) return;

  if (
    confirm(
      `Are you sure you want to delete "${project.name}"? This will delete all issues in this project.`
    )
  ) {
    try {
      await api.deleteProject(projectId);
      await loadProjects();
      renderProjects();
      closeModal();
      showToast('Project deleted', 'success');
    } catch (e) {
      showApiError('delete project', e);
    }
  }
}

// ============================================================================
// Project Settings Page
// ============================================================================

// Current project being edited in the settings page
let currentSettingsProjectId = null;

// What each settings form showed when it loaded, read back through the same
// readers the saves use (CHT-1940). A save sends only the fields that differ,
// so a page left open does not write back old values over a setting someone
// else changed since it loaded.
let loadedGeneral = null;
let loadedRules = null;

function readGeneralSettings() {
  const color = document.getElementById('ps-color');
  return {
    // As typed: the save trims it, but a stored trailing space removed
    // must still count as a change (PR #669 review 8).
    name: document.getElementById('ps-name').value,
    description: document.getElementById('ps-description').value,
    // A color input shows any stored value it cannot show (not #rrggbb)
    // as #000000, so until the person picks a colour this reads the
    // stored value itself: then picking #000000 is a change, and leaving
    // the input alone is not (PR #669 review 8).
    color: color.dataset.touched ? color.value : (color.dataset.stored || color.value),
  };
}

function markColorTouched(event) {
  event.target.dataset.touched = '1';
}

function readRulesSettings() {
  const budgetInput = document.getElementById('ps-default-sprint-budget').value;
  const data = {
    estimate_scale: document.getElementById('ps-estimate-scale').value,
    // Empty means unlimited (null).
    default_sprint_budget: budgetInput ? parseInt(budgetInput, 10) : null,
    unestimated_handling: document.getElementById('ps-unestimated-handling').value,
    human_rituals_required: document.getElementById('ps-human-rituals-required').checked,
    require_estimate_on_claim: document.getElementById('ps-require-estimate-on-claim').checked,
  };
  // CHT-1900: absent from older templates of the page, so only read when
  // the controls exist.
  const requireAssignee = document.getElementById('ps-require-assignee-on-claim');
  if (requireAssignee) data.require_assignee_on_claim = requireAssignee.checked;
  const requireEpic = document.getElementById('ps-require-epic-on-close');
  if (requireEpic) data.require_epic_on_close = requireEpic.checked;
  const ready = document.getElementById('ps-ready-statuses');
  if (ready) data.ready_statuses = ready.value;
  // As the JSON text the input holds, which compares by value; the save
  // sends the list (CHT-2150).
  const neverReady = document.getElementById('ps-never-ready-labels');
  if (neverReady) data.never_ready_labels = neverReady.value;
  // Disabled until the epics load: then the setting is left alone.
  const defaultEpic = document.getElementById('ps-default-epic');
  if (defaultEpic && !defaultEpic.disabled) data.default_epic_id = defaultEpic.value || null;
  return data;
}

/**
 * The fields of `current` whose value differs from `loaded` (CHT-1940).
 * A field `loaded` lacks counts as changed. Values are the readers'
 * normalised forms, so a number compares with a number and null with null.
 */
export function changedSettings(current, loaded) {
  const changed = {};
  for (const [key, value] of Object.entries(current)) {
    if (!loaded || !(key in loaded) || loaded[key] !== value) changed[key] = value;
  }
  return changed;
}

// The control behind each setting the forms show, but the default epic.
const SETTINGS_CONTROLS = {
  name: 'ps-name',
  description: 'ps-description',
  color: 'ps-color',
  estimate_scale: 'ps-estimate-scale',
  default_sprint_budget: 'ps-default-sprint-budget',
  unestimated_handling: 'ps-unestimated-handling',
  human_rituals_required: 'ps-human-rituals-required',
  require_estimate_on_claim: 'ps-require-estimate-on-claim',
  require_assignee_on_claim: 'ps-require-assignee-on-claim',
  require_epic_on_close: 'ps-require-epic-on-close',
  ready_statuses: 'ps-ready-statuses',
  never_ready_labels: 'ps-never-ready-labels',
};

/**
 * Show `project` in both settings forms and the header, and take it as
 * what the forms loaded with (CHT-1940). With `keepEdits`, a field the
 * person has edited and not saved keeps the edit (it then still counts as
 * changed), unless it is among `sent`, which the server has just answered.
 */
function fillSettingsForms(project, { keepEdits = false, sent = {} } = {}) {
  const now = { ...readGeneralSettings(), ...readRulesSettings() };
  const unsaved = keepEdits
    ? { ...changedSettings(readGeneralSettings(), loadedGeneral), ...changedSettings(readRulesSettings(), loadedRules) }
    : {};
  // A sent field the server has answered takes its value, unless the
  // person edited it again while the save was in flight (PR #669 review 6).
  for (const [key, value] of Object.entries(sent)) {
    if (key in now && now[key] !== value && !(key === 'name' && now.name.trim() === value)) {
      unsaved[key] = now[key];
    } else {
      delete unsaved[key];
    }
  }
  const kept = {};
  for (const key of Object.keys(unsaved)) {
    const el = document.getElementById(SETTINGS_CONTROLS[key]);
    if (el) kept[key] = el.type === 'checkbox' ? el.checked : el.value;
  }
  const color = document.getElementById('ps-color');
  if (!('color' in kept)) delete color.dataset.touched;
  color.dataset.stored = project.color || '';
  if (!color.dataset.watched) {
    color.dataset.watched = '1';
    color.addEventListener('input', markColorTouched);
    color.addEventListener('change', markColorTouched);
  }

  document.getElementById('project-settings-title').textContent = `${project.name} Settings`;
  document.getElementById('ps-name').value = project.name || '';
  document.getElementById('ps-description').value = project.description || '';
  document.getElementById('ps-color').value = project.color || '#6366f1';
  document.getElementById('ps-estimate-scale').value = project.estimate_scale || 'fibonacci';
  document.getElementById('ps-default-sprint-budget').value = project.default_sprint_budget ?? '';
  document.getElementById('ps-unestimated-handling').value = project.unestimated_handling || 'default_one_point';
  document.getElementById('ps-human-rituals-required').checked = project.human_rituals_required === true;
  document.getElementById('ps-require-estimate-on-claim').checked = project.require_estimate_on_claim === true;
  setCheckedIfPresent('ps-require-assignee-on-claim', project.require_assignee_on_claim === true);
  setCheckedIfPresent('ps-require-epic-on-close', project.require_epic_on_close === true);
  const ready = document.getElementById('ps-ready-statuses');
  if (ready) ready.value = project.ready_statuses || 'backlog_and_todo';
  const neverReady = document.getElementById('ps-never-ready-labels');
  if (neverReady) neverReady.value = JSON.stringify(project.never_ready_labels || []);

  loadedGeneral = readGeneralSettings();
  loadedRules = readRulesSettings();
  // The epic select adds its value once its options load.
  delete loadedRules.default_epic_id;

  for (const [key, value] of Object.entries(kept)) {
    const el = document.getElementById(SETTINGS_CONTROLS[key]);
    if (el.type === 'checkbox') el.checked = value;
    else el.value = value;
  }
  renderNeverReadyLabels();
  populateDefaultEpicSelect(project, 'default_epic_id' in unsaved ? { keep: unsaved.default_epic_id } : {});
}

let epicSelectRequest = 0;

// The server read the settings page takes when it opens (PR #669 review 2).
let settingsFreshRead = null;

/**
 * Read the project from the server and show it (keeping unsaved edits).
 * Resolves true when that changed any value the forms show, false when it
 * did not or the read failed.
 */
async function refreshSettingsFromServer(projectId) {
  let fresh;
  try {
    fresh = await api.getProject(projectId);
  } catch {
    return false;
  }
  if (!fresh || fresh.id !== projectId || projectId !== currentSettingsProjectId) return false;
  const before = { ...readGeneralSettings(), ...readRulesSettings() };
  fillSettingsForms(fresh, { keepEdits: true });
  const after = { ...readGeneralSettings(), ...readRulesSettings() };
  delete before.default_epic_id;
  return Object.keys(changedSettings(after, before)).length > 0;
}

/**
 * Nothing to save: check the page against the server before saying so,
 * since it may show values that have changed since it loaded.
 */
async function reportNoChanges(projectId) {
  if (await refreshSettingsFromServer(projectId)) {
    showToast('These settings changed since the page loaded. It now shows them as they are: make your change again if you still want it.', 'info');
  } else {
    showToast('No changes to save', 'info');
  }
}

function setCheckedIfPresent(id, checked) {
  const el = document.getElementById(id);
  if (el) el.checked = checked;
}

/**
 * Fill the default-epic select (CHT-1900) with the project's open epics.
 * The select stays disabled until they load, so a save made before then
 * leaves the setting alone. The current default is kept as an option even
 * if it has since closed, so saving other rules does not clear it.
 * `keep` (an epic id, or null for None) is selected instead of the
 * project's default when the list still offers it.
 */
export async function populateDefaultEpicSelect(project, { keep } = {}) {
  const select = document.getElementById('ps-default-epic');
  if (!select) return;
  // Only the latest load fills the select (PR #669 review 7).
  const request = ++epicSelectRequest;
  select.disabled = true;
  select.innerHTML = '<option value="">None</option>';
  let epics;
  try {
    epics = await api.getIssues({ project_id: project.id, issue_type: 'epic', limit: 500 }) || [];
  } catch {
    // Leave it disabled: the save then sends no default_epic_id.
    return;
  }
  if (request !== epicSelectRequest || currentSettingsProjectId !== project.id) return;
  const options = epics.filter(e => e.id === project.default_epic_id
    || (e.status !== 'done' && e.status !== 'canceled'));
  // A current default the list did not return (no longer an epic, or past
  // the limit) stays selectable, so saving other rules does not clear it.
  const keepCurrent = project.default_epic_id && !options.some(e => e.id === project.default_epic_id)
    ? `<option value="${escapeAttr(project.default_epic_id)}">Current default (not an open epic)</option>`
    : '';
  select.innerHTML = '<option value="">None</option>' + keepCurrent + options.map(e =>
    `<option value="${escapeAttr(e.id)}">${escapeHtml(e.identifier)} ${escapeHtml(e.title)}</option>`,
  ).join('');
  select.value = project.default_epic_id || '';
  select.disabled = false;
  // The save compares against this (CHT-1940): it is only known now.
  if (loadedRules) loadedRules.default_epic_id = select.value || null;
  // An unsaved choice survives a refill, if it is still offered.
  if (keep !== undefined && [...select.options].some(o => o.value === (keep || ''))) {
    select.value = keep || '';
  }
}

/**
 * Navigate to and load the project settings page
 * @param {string} projectId - Project ID
 * @param {Object} [options]
 * @param {string} [options.tab='general'] - Tab to open (see switchProjectSettingsTab)
 * @param {boolean} [options.replace=false] - Replace the current history entry
 *   instead of pushing one: for a route that redirects here (/rituals,
 *   CHT-2076), so Back skips the redirect, and for Back/Forward onto a
 *   settings entry, which must not truncate the forward stack.
 * @param {string} [options.onlyIfView] - Give up if the current view has
 *   changed by the time the project list loads (PR #546 review M1), so a
 *   late redirect cannot replace the page the user went to instead.
 */
export async function viewProjectSettings(projectId, { tab = 'general', replace = false, onlyIfView } = {}) {
  // Remember where the page being left was scrolled, so Back returns
  // there, as every other page that opens over a list does (CHT-1425).
  // Now, before anything awaits or the view swaps under it. A replace
  // (reload, Back, a redirect) leaves no page behind to return to.
  if (!replace) saveScrollPosition();
  // Opened from the Projects list: "← Back to Projects" can then go back
  // to that entry, where it was scrolled, as browser Back does (CHT-2192).
  const startedOnList = !replace && window.location.pathname === '/projects';
  // Ensure projects are loaded
  if (projects.length === 0) {
    await loadProjects();
    if (onlyIfView && getCurrentView() !== onlyIfView) return;
  }

  if (projectId !== currentSettingsProjectId) projectRituals = [];
  currentSettingsProjectId = projectId;
  // Settings belongs to the Projects section, however it was reached
  // (Projects, /rituals, Back, a link). Leaving an earlier view current let
  // that view's project subscriber act behind this page on a switch.
  setCurrentView('projects');

  const project = projects.find(p => p.id === projectId);
  if (!project) {
    showToast('Project not found', 'error');
    navigateTo('projects');
    return;
  }

  document.getElementById('ps-key').value = project.key || '';
  // The project list may be old (CHT-1972 boot cache): show it now, then
  // take the server's copy as what the forms loaded with. A save waits for
  // that read, so it never measures edits against the list (PR #669 review 2).
  fillSettingsForms(project);
  settingsFreshRead = refreshSettingsFromServer(projectId);
  loadNeverReadyLabels(project.team_id);

  // Show the view
  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  document.getElementById('project-settings-view').classList.remove('hidden');

  // The entry carries the project and tab, so Back, Forward and reload
  // reopen this page as it was, whatever the switcher shows by then
  // (PR #546 review I1, I4).
  const state = settingsHistoryState(projectId, tab);
  // A replace (Back/Forward onto this entry, a reload) keeps the mark the
  // entry was pushed with: the list entry is still behind it.
  // Marked with this page load's id: after a reload the list's page is
  // gone, and back() would load the whole app again (PR #719 review 1).
  // Re-checked here, after the awaits above, so a navigation meanwhile
  // can't mark an entry with no list behind it (review 3).
  const fromList = startedOnList && window.location.pathname === '/projects';
  if (fromList || (replace && window.history.state?.backToList === PAGE_LOAD)) state.backToList = PAGE_LOAD;
  const url = settingsUrl(projectId, state.tab);
  // A replace keeps the project the entry recorded (CHT-2161).
  if (replace) window.history.replaceState(keepEntryProject(state), '', url);
  else window.history.pushState(state, '', url);

  switchProjectSettingsTab(tab);
}

export function backToProjects() {
  if (backPending) return; // a second click before the browser went back (review 4)
  if (window.history.state?.backToList === PAGE_LOAD && window.location.pathname.endsWith('/settings')) {
    backPending = true;
    const settingsPath = window.location.pathname;
    window.history.back();
    // If the browser no longer has the list entry, nothing happens: open it.
    setTimeout(() => {
      backPending = false;
      if (window.location.pathname === settingsPath) navigateTo('projects');
    }, 1000);
  } else {
    navigateTo('projects');
  }
}

// This page load's id, carried by a settings entry opened from the list.
const PAGE_LOAD = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
let backPending = false;

/** For tests: forget a pending Back. */
export function resetBackToProjects() {
  backPending = false;
}

const SETTINGS_TABS = ['general', 'rules', 'sprint-rituals', 'close-rituals', 'claim-rituals'];

function settingsHistoryState(projectId, tab) {
  return {
    view: 'project-settings',
    settingsProjectId: projectId,
    tab: SETTINGS_TABS.includes(tab) ? tab : 'general',
  };
}

function settingsUrl(projectId, tab) {
  const base = `/projects/${encodeURIComponent(projectId)}/settings`;
  return tab === 'general' ? base : `${base}?tab=${tab}`;
}

/**
 * Switch between project settings tabs
 * @param {string} tabName - Tab name ('general', 'rules', 'sprint-rituals', 'close-rituals', 'claim-rituals')
 */
export function switchProjectSettingsTab(tabName) {
  // Validate tab name, fallback to 'general'
  if (!SETTINGS_TABS.includes(tabName)) {
    tabName = 'general';
  }

  // Keep the open tab in the address (PR #546 review I4).
  const id = currentSettingsProjectId;
  if (id && window.location.pathname === `/projects/${encodeURIComponent(id)}/settings`) {
    const tabState = settingsHistoryState(id, tabName);
    if (window.history.state?.backToList) tabState.backToList = window.history.state.backToList;
    window.history.replaceState(keepEntryProject(tabState), '', settingsUrl(id, tabName));
  }

  // Update tab buttons
  document.querySelectorAll('.settings-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.tab === tabName);
  });

  // Update tab content
  document.querySelectorAll('.settings-tab-content').forEach(content => {
    content.classList.add('hidden');
  });
  const tabContent = document.getElementById(`project-settings-tab-${tabName}`);
  if (tabContent) {
    tabContent.classList.remove('hidden');
  }

  if (tabName === 'general' && id) loadProjectAttachments(id);

  // Load rituals when switching to a ritual tab
  if (tabName.endsWith('-rituals') && (!projectRituals || projectRituals.length === 0)) {
    loadProjectSettingsRituals();
  }
}

/**
 * Clear project settings state when navigating away
 */
export function clearProjectSettingsState() {
  currentSettingsProjectId = null;
  settingsFreshRead = null;
  loadedGeneral = null;
  loadedRules = null;
  projectRituals = [];
}

/**
 * Set the current settings project ID
 */
export function setCurrentSettingsProjectId(projectId) {
  currentSettingsProjectId = projectId;
}

/**
 * Save general settings (name, description, color). Sends only the fields
 * changed since the page loaded (CHT-1940).
 */
export async function saveProjectSettingsGeneral() {
  if (!currentSettingsProjectId) return;
  const projectId = currentSettingsProjectId;
  await settingsFreshRead;
  if (projectId !== currentSettingsProjectId) return;

  const current = readGeneralSettings();
  if (!current.name.trim()) {
    showToast('Project name is required', 'error');
    return;
  }

  const data = changedSettings(current, loadedGeneral);
  if ('name' in data) {
    data.name = data.name.trim();
    // Only surrounding spaces typed: nothing to change.
    if (data.name === loadedGeneral?.name) delete data.name;
  }
  if (Object.keys(data).length === 0) {
    await reportNoChanges(projectId);
    return;
  }

  let updated;
  try {
    updated = await api.updateProject(projectId, data);
  } catch (e) {
    showApiError('save project settings', e);
    return;
  }
  await afterSettingsSave(projectId, data, updated);
}

/**
 * Save rules settings (estimate scale, ritual requirements). Sends only the
 * fields changed since the page loaded (CHT-1940).
 */
export async function saveProjectSettingsRules() {
  if (!currentSettingsProjectId) return;
  const projectId = currentSettingsProjectId;
  await settingsFreshRead;
  if (projectId !== currentSettingsProjectId) return;

  const data = changedSettings(readRulesSettings(), loadedRules);
  if (Object.keys(data).length === 0) {
    await reportNoChanges(projectId);
    return;
  }

  const patch = { ...data };
  if ('never_ready_labels' in patch) patch.never_ready_labels = JSON.parse(patch.never_ready_labels);
  let updated;
  try {
    updated = await api.updateProject(projectId, patch);
  } catch (e) {
    showApiError('save settings', e);
    // A refused default epic has most likely closed since the list
    // loaded: list the epics again. The other edits stay as they are.
    // Any other failure (a 409, a 5xx, no network) keeps the choice.
    if ('default_epic_id' in data && isDefaultEpicRefusal(e)) await refreshDefaultEpicSelect(projectId);
    return;
  }
  await afterSettingsSave(projectId, data, updated);
}

/**
 * After a save, show the project as the server now has it (CHT-1940), so
 * the page never goes on showing values it loaded earlier. Unsaved edits
 * on the other tab stay.
 */
async function afterSettingsSave(projectId, sent, updated) {
  const current = projectId === currentSettingsProjectId;
  if (current && updated && updated.id === projectId) {
    fillSettingsForms(updated, { keepEdits: true, sent });
  } else if (current) {
    // No project in the answer: take what was sent as saved.
    for (const snapshot of [loadedGeneral, loadedRules]) {
      if (!snapshot) continue;
      for (const [key, value] of Object.entries(sent)) {
        if (key in snapshot || (snapshot === loadedRules && key === 'default_epic_id')) snapshot[key] = value;
      }
    }
  }
  await loadProjects(); // Refresh project list
  showToast('Settings saved', 'success');
}

function isDefaultEpicRefusal(error) {
  return error?.status === 400 && /default epic/i.test(error.message || '');
}

async function refreshDefaultEpicSelect(projectId) {
  if (projectId !== currentSettingsProjectId) return;
  let project;
  try {
    project = await api.getProject(projectId);
  } catch {
    // Not the cached list: it may be older than what the select shows.
    return;
  }
  if (project?.id === projectId && projectId === currentSettingsProjectId) {
    await populateDefaultEpicSelect(project);
  }
}

// ============================================================================
// Project Settings - Rituals
// ============================================================================

// Rituals for the current project settings page
let projectRituals = [];

/**
 * Load rituals for the current project settings page.
 *
 * @returns {Promise<boolean>} true on success — the catch below swallows
 *   API failures (toast only, no rethrow), so a caller that needs to
 *   render its own in-page error state must check the return value rather
 *   than try/catch (CHT-1226 PR #212 review).
 */
export async function loadProjectSettingsRituals() {
  const projectId = currentSettingsProjectId;
  if (!projectId) return false;

  try {
    const rituals = await api.getRituals(projectId);
    // A newer project's page has opened since: drop this answer rather
    // than paint one project's rituals on another's (PR #546 review I3,
    // the guard CHT-1226 gave the old rituals view).
    if (projectId !== currentSettingsProjectId) return false;
    projectRituals = rituals;
    renderProjectSettingsRituals();
    return true;
  } catch (e) {
    showApiError('load rituals', e);
    return false;
  }
}

/**
 * Render rituals in all three ritual tab containers
 */
function renderProjectSettingsRituals() {
  // Skip if project settings containers aren't in the DOM
  if (!document.getElementById('ps-sprint-rituals-list')) return;

  const sprintRituals = projectRituals.filter(r => !r.trigger || r.trigger === 'every_sprint');
  const closeRituals = projectRituals.filter(r => r.trigger === 'ticket_close');
  const claimRituals = projectRituals.filter(r => r.trigger === 'ticket_claim');

  renderRitualList('ps-sprint-rituals-list', sprintRituals, 'sprint');
  renderRitualList('ps-close-rituals-list', closeRituals, 'close');
  renderRitualList('ps-claim-rituals-list', claimRituals, 'claim');
}

/**
 * Render a list of rituals into a container
 * @param {string} containerId - Container element ID
 * @param {Array} rituals - Rituals to render
 * @param {string} type - Ritual type for empty message
 */
export function renderRitualList(containerId, rituals, type) {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (rituals.length === 0) {
    const typeLabels = {
      sprint: 'sprint close',
      close: 'ticket close',
      claim: 'ticket claim',
    };
    container.innerHTML = `<p class="empty-state">No ${typeLabels[type]} rituals configured.</p>`;
    return;
  }

  const approvalModeClass = (mode) => escapeAttr(mode || 'auto');
  container.innerHTML = rituals.map(ritual => {
    let groupBadge = '';
    if (ritual.group_name) {
      const extraInfo = ritual.weight != null && ritual.weight !== 1 ? ` w:${ritual.weight}` :
                        ritual.percentage != null ? ` ${ritual.percentage}%` : '';
      groupBadge = `<span class="badge badge-ritual-group">${escapeHtml(ritual.group_name)}${extraInfo}</span>`;
    }
    return `
    <div class="ritual-item mode-${approvalModeClass(ritual.approval_mode)}">
      <div class="ritual-item-info">
        <div class="ritual-item-name">${escapeHtml(ritual.name)}</div>
        <div class="ritual-item-prompt-fade">
          <div class="ritual-item-prompt markdown-body">${renderMarkdown(ritual.prompt)}</div>
        </div>
        <div class="ritual-item-mode">
          <span class="badge badge-ritual-${approvalModeClass(ritual.approval_mode)}">${escapeHtml(ritual.approval_mode || 'auto')}</span>
          ${groupBadge}
          ${!ritual.group_name && ritual.approval_mode === 'auto' ? 'Anyone on the team can answer' : ''}
          ${!ritual.group_name && ritual.approval_mode === 'review' ? 'Anyone on the team can answer, then it needs approval' : ''}
          ${!ritual.group_name && ritual.approval_mode === 'gate' ? 'Only a person can answer' : ''}
          ${ritual.claim_before_approval ? '<span class="badge badge-claim-before">work can start before a person approves</span>' : ''}
          ${ritual.owner_review ? `<span class="badge badge-claim-before">owners can approve${ritual.owner_review === 'pass' ? ', passes if nobody can' : ''}</span>` : ''}
          ${ritual.note_required === false ? '<span class="badge badge-no-note">no note</span>' : ''}
          ${ritual.artifact ? `<span class="badge badge-artifact">${escapeHtml(ritual.artifact)}</span>` : ''}
        </div>
      </div>
      <div class="ritual-item-actions">
        <button class="btn btn-secondary btn-small" data-action="edit-project-ritual" data-ritual-id="${escapeAttr(ritual.id)}">Edit</button>
        <button class="btn btn-danger btn-small" data-action="delete-project-ritual" data-ritual-id="${escapeAttr(ritual.id)}" data-ritual-name="${escapeAttr(ritual.name)}">Delete</button>
      </div>
    </div>
  `;
  }).join('');
}

/** The checkbox that lets a ticket start before its review (CHT-1379). */
function claimBeforeField(onClaim, mode, checked) {
  return `<div class="form-group${onClaim && mode === 'review' ? '' : ' hidden'}" id="ritual-claim-before-group">
        <label class="checkbox-label">
          <input type="checkbox" id="ritual-claim-before" aria-describedby="ritual-claim-before-help"${checked ? ' checked' : ''}>
          Let work start before a person approves
        </label>
        <p class="form-help" id="ritual-claim-before-help">Unchecked, an agent waits for the approval before it starts. Checked, it can start once it has answered the prompt above, unless another claim ritual is still holding the ticket. The ticket then can't be marked done until a person approves the answer. If they reject it, the work stops: the ticket goes back to todo with nobody assigned.</p>
      </div>`;
}

/** Whether whoever looks after the ticket's part may answer (CHT-2456). */
function ownerReviewField(trigger, mode, value) {
  const option = (v, label) => `<option value="${v}"${(value || '') === v ? ' selected' : ''}>${label}</option>`;
  return `<div class="form-group${trigger !== 'every_sprint' && mode === 'review' ? '' : ' hidden'}" id="ritual-owner-review-group">
        <label for="ritual-owner-review">Who can approve</label>
        <select id="ritual-owner-review" aria-describedby="ritual-owner-review-help">
          ${option('', 'Team admins only')}
          ${option('wait', 'The owner of that part too. If nobody can, wait for an admin')}
          ${option('pass', 'The owner of that part too. Goes through if there never was anybody to ask, including any ticket without an owner')}
        </select>
        <p class="form-help" id="ritual-owner-review-help">The owner of the ticket's part is asked first, and can be an agent. Whoever did the work never approves it: then it goes to someone else who reviews that part. Only owners a team admin has confirmed count. If it is let through, the ticket says that nobody else looked. Once a part or somebody's reviewing is cut back, the project's older tickets wait for an admin.</p>
      </div>`;
}

function ownerReview() {
  return document.getElementById('ritual-trigger').value !== 'every_sprint'
    && document.getElementById('ritual-mode').value === 'review'
    && document.getElementById('ritual-owner-review')?.value || null;
}

/**
 * Show modal to create a ritual with preset trigger
 * @param {string} triggerType - Trigger type to preset
 */
export async function showCreateProjectRitualModal(triggerType) {
  if (!currentSettingsProjectId) return;

  // Load ritual groups for the dropdown
  let groups = [];
  try {
    groups = await api.getRitualGroups(currentSettingsProjectId);
  } catch { /* ignore */ }

  document.getElementById('modal-title').textContent = 'Create Ritual';
  document.getElementById('modal-content').innerHTML = `
    <form data-action="create-project-ritual">
      <div class="form-group">
        <label for="ritual-name">Name</label>
        <input type="text" id="ritual-name" placeholder="e.g., run-tests, update-docs" required>
        <p class="form-help">Short identifier for the ritual.</p>
      </div>
      <div class="form-group">
        <label for="ritual-prompt">Prompt</label>
        <textarea id="ritual-prompt" placeholder="e.g., Did you run the test suite and verify all tests pass?" required></textarea>
        <p class="form-help">What the agent should consider/do.</p>
      </div>
      <div class="form-group">
        <label for="ritual-trigger">Trigger</label>
        <select id="ritual-trigger" data-action="toggle-ritual-conditions">
          <option value="every_sprint" ${triggerType === 'every_sprint' ? 'selected' : ''}>Every Sprint - Required when sprint closes</option>
          <option value="ticket_close" ${triggerType === 'ticket_close' ? 'selected' : ''}>Ticket Close - Required when closing a ticket</option>
          <option value="ticket_claim" ${triggerType === 'ticket_claim' ? 'selected' : ''}>Ticket Claim - Required when claiming a ticket, or closing a never-claimed one</option>
        </select>
        <p class="form-help">When this ritual is required.</p>
      </div>
      <div class="form-group">
        <label for="ritual-mode">Approval Mode</label>
        <select id="ritual-mode" data-action="toggle-ritual-conditions">
          <option value="auto">Auto - Anyone on the team can answer</option>
          <option value="review">Review - Anyone answers, then it needs approval</option>
          <option value="gate">Gate - Only a person can answer (agent cannot attest)</option>
        </select>
        <p class="form-help">How attestations are approved.</p>
      </div>
      <div class="form-group">
        <label class="checkbox-label">
          <input type="checkbox" id="ritual-note-required" checked>
          Require note on attestation
        </label>
        <p class="form-help">When checked, agents must provide a note when attesting.</p>
      </div>
      ${claimBeforeField(triggerType === 'ticket_claim', 'auto', false)}
      ${ownerReviewField(triggerType, 'auto', null)}
      <div class="form-group">
        <label for="ritual-artifact">Artifact</label>
        <select id="ritual-artifact">
          <option value="" selected>None - the note is the attestation</option>
          <option value="document" >Document - a Chaotic document the attester wrote for it</option>
          <option value="url" >Link - a URL to the artifact (a PR review, a report)</option>
        </select>
        <p class="form-help">What an attestation must point at. A document must be the attester's own and written for this sprint or ticket.</p>
      </div>
      <div class="form-group">
        <label for="ritual-group">Group</label>
        <select id="ritual-group" data-action="ritual-group-change">
          <option value="">None (always required)</option>
          ${groups.map(g => `<option value="${escapeAttr(g.id)}" data-mode="${escapeAttr(g.selection_mode)}">${escapeHtml(g.name)} (${escapeHtml(g.selection_mode)})</option>`).join('')}
          <option value="__create__">+ Create Group...</option>
        </select>
        <p class="form-help">Group rituals for random/round-robin/percentage selection.</p>
      </div>
      <div id="ritual-group-create-inline" class="form-group hidden">
        <div style="display: flex; gap: 8px; align-items: end;">
          <div style="flex: 1;">
            <label for="ritual-new-group-name">Group Name</label>
            <input type="text" id="ritual-new-group-name" placeholder="e.g., review-checks">
          </div>
          <div>
            <label for="ritual-new-group-mode">Mode</label>
            <select id="ritual-new-group-mode">
              <option value="random_one">Random One</option>
              <option value="round_robin">Round Robin</option>
              <option value="percentage">Percentage</option>
            </select>
          </div>
        </div>
      </div>
      <div id="ritual-weight-group" class="form-group hidden">
        <label for="ritual-weight">Weight</label>
        <input type="number" id="ritual-weight" value="1" min="0" step="0.1">
        <p class="form-help">Relative weight for random selection (higher = more likely).</p>
      </div>
      <div id="ritual-percentage-group" class="form-group hidden">
        <label for="ritual-percentage">Percentage (%)</label>
        <input type="number" id="ritual-percentage" value="" min="0" max="100" step="1" placeholder="e.g., 50">
        <p class="form-help">Independent chance this ritual is required each time (0-100).</p>
      </div>
      <div id="ritual-conditions-section"${triggerType === 'every_sprint' ? ' style="display: none;"' : ''}>
        ${renderConditionBuilder(null)}
      </div>
      <button type="submit" class="btn btn-primary">Create Ritual</button>
    </form>
  `;
  showModal();
}

/**
 * Handle group dropdown change in ritual create/edit modals.
 * Shows/hides the inline create form and weight/percentage fields.
 */
/**
 * Show each part of the form only where it applies: conditions on
 * ticket-level rituals (CHT-764), and starting before approval on a
 * claim ritual that a person reviews (CHT-2437).
 */
export function toggleRitualConditions() {
  const trigger = document.getElementById('ritual-trigger')?.value;
  const section = document.getElementById('ritual-conditions-section');
  if (section) {
    section.style.display = (trigger === 'every_sprint') ? 'none' : '';
  }
  const mode = document.getElementById('ritual-mode')?.value;
  document.getElementById('ritual-claim-before-group')
    ?.classList.toggle('hidden', !(trigger === 'ticket_claim' && mode === 'review'));
  document.getElementById('ritual-owner-review-group')
    ?.classList.toggle('hidden', !(trigger !== 'every_sprint' && mode === 'review'));
}

export function onRitualGroupChange() {
  const select = document.getElementById('ritual-group');
  const createInline = document.getElementById('ritual-group-create-inline');
  const weightGroup = document.getElementById('ritual-weight-group');
  const percentageGroup = document.getElementById('ritual-percentage-group');

  if (select.value === '__create__') {
    createInline.classList.remove('hidden');
    weightGroup.classList.add('hidden');
    percentageGroup.classList.add('hidden');
  } else {
    createInline.classList.add('hidden');
    if (select.value) {
      const selectedOption = select.options[select.selectedIndex];
      const mode = selectedOption.dataset.mode;
      weightGroup.classList.toggle('hidden', mode !== 'random_one');
      percentageGroup.classList.toggle('hidden', mode !== 'percentage');
    } else {
      weightGroup.classList.add('hidden');
      percentageGroup.classList.add('hidden');
    }
  }
}

/**
 * Resolve the group_id from the modal form, creating inline group if needed.
 * @returns {Promise<string|null>} group_id or null
 */
async function resolveRitualGroupId() {
  const select = document.getElementById('ritual-group');
  if (select.value === '__create__') {
    const name = document.getElementById('ritual-new-group-name').value.trim();
    if (!name) {
      showToast('Group name is required', 'error');
      throw new Error('Group name required');
    }
    const mode = document.getElementById('ritual-new-group-mode').value;
    const group = await api.createRitualGroup(currentSettingsProjectId, { name, selection_mode: mode });
    return group.id;
  }
  return select.value || null;
}

/**
 * Handle create ritual form submission from project settings
 * @param {Event} event - Form submit event
 */
export async function handleCreateProjectRitual(event) {
  event.preventDefault();

  let conditions;
  try {
    conditions = collectConditions();
  } catch {
    return false;
  }

  let groupId;
  try {
    groupId = await resolveRitualGroupId();
  } catch {
    return false;
  }

  const data = {
    name: document.getElementById('ritual-name').value,
    prompt: document.getElementById('ritual-prompt').value,
    trigger: document.getElementById('ritual-trigger').value,
    approval_mode: document.getElementById('ritual-mode').value,
    note_required: document.getElementById('ritual-note-required').checked,
    artifact: document.getElementById('ritual-artifact')?.value || null,
    conditions: conditions,
    claim_before_approval: claimBeforeApproval(),
    owner_review: ownerReview(),
  };

  if (groupId) {
    data.group_id = groupId;
    const weightEl = document.getElementById('ritual-weight');
    const percentageEl = document.getElementById('ritual-percentage');
    if (!document.getElementById('ritual-weight-group').classList.contains('hidden') && weightEl.value) {
      data.weight = parseFloat(weightEl.value);
    }
    if (!document.getElementById('ritual-percentage-group').classList.contains('hidden') && percentageEl.value) {
      data.percentage = parseFloat(percentageEl.value);
    }
  }

  try {
    await api.createRitual(currentSettingsProjectId, data);
    await loadProjectSettingsRituals();
    closeModal();
    showToast('Ritual created!', 'success');
  } catch (e) {
    showApiError('create ritual', e);
  }
  return false;
}

/**
 * Show modal to edit a ritual from project settings
 * @param {string} ritualId - Ritual ID to edit
 */
export async function showEditProjectRitualModal(ritualId) {
  const ritual = projectRituals.find(r => r.id === ritualId);
  if (!ritual) return;

  // Load ritual groups for the dropdown
  let groups = [];
  try {
    groups = await api.getRitualGroups(currentSettingsProjectId);
  } catch { /* ignore */ }

  const selectedGroup = groups.find(g => g.id === ritual.group_id);
  const showWeight = selectedGroup && selectedGroup.selection_mode === 'random_one';
  const showPercentage = selectedGroup && selectedGroup.selection_mode === 'percentage';

  document.getElementById('modal-title').textContent = 'Edit Ritual';
  document.getElementById('modal-content').innerHTML = `
    <form data-action="update-project-ritual" data-ritual-id="${escapeAttr(ritualId)}">
      <div class="form-group">
        <label for="ritual-name">Name</label>
        <input type="text" id="ritual-name" value="${escapeAttr(ritual.name)}" required>
      </div>
      <div class="form-group">
        <label for="ritual-prompt">Prompt</label>
        <textarea id="ritual-prompt" required>${escapeHtml(ritual.prompt)}</textarea>
      </div>
      <div class="form-group">
        <label for="ritual-trigger">Trigger</label>
        <select id="ritual-trigger" data-action="toggle-ritual-conditions">
          <option value="every_sprint" ${!ritual.trigger || ritual.trigger === 'every_sprint' ? 'selected' : ''}>Every Sprint - Required when sprint closes</option>
          <option value="ticket_close" ${ritual.trigger === 'ticket_close' ? 'selected' : ''}>Ticket Close - Required when closing a ticket</option>
          <option value="ticket_claim" ${ritual.trigger === 'ticket_claim' ? 'selected' : ''}>Ticket Claim - Required when claiming a ticket, or closing a never-claimed one</option>
        </select>
      </div>
      <div class="form-group">
        <label for="ritual-mode">Approval Mode</label>
        <select id="ritual-mode" data-action="toggle-ritual-conditions">
          <option value="auto" ${ritual.approval_mode === 'auto' ? 'selected' : ''}>Auto - Anyone on the team can answer</option>
          <option value="review" ${ritual.approval_mode === 'review' ? 'selected' : ''}>Review - Anyone answers, then it needs approval</option>
          <option value="gate" ${ritual.approval_mode === 'gate' ? 'selected' : ''}>Gate - Only a person can answer</option>
        </select>
      </div>
      <div class="form-group">
        <label class="checkbox-label">
          <input type="checkbox" id="ritual-note-required" ${ritual.note_required !== false ? 'checked' : ''}>
          Require note on attestation
        </label>
        <p class="form-help">When checked, agents must provide a note when attesting.</p>
      </div>
      ${claimBeforeField(ritual.trigger === 'ticket_claim', ritual.approval_mode, ritual.claim_before_approval)}
      ${ownerReviewField(ritual.trigger || 'every_sprint', ritual.approval_mode, ritual.owner_review)}
      <div class="form-group">
        <label for="ritual-artifact">Artifact</label>
        <select id="ritual-artifact">
          <option value="" ${!ritual.artifact ? 'selected' : ''}>None - the note is the attestation</option>
          <option value="document" ${ritual.artifact === 'document' ? 'selected' : ''}>Document - a Chaotic document the attester wrote for it</option>
          <option value="url" ${ritual.artifact === 'url' ? 'selected' : ''}>Link - a URL to the artifact (a PR review, a report)</option>
        </select>
        <p class="form-help">What an attestation must point at. A document must be the attester's own and written for this sprint or ticket.</p>
      </div>
      <div class="form-group">
        <label for="ritual-group">Group</label>
        <select id="ritual-group" data-action="ritual-group-change">
          <option value="">None (always required)</option>
          ${groups.map(g => `<option value="${escapeAttr(g.id)}" data-mode="${escapeAttr(g.selection_mode)}" ${ritual.group_id === g.id ? 'selected' : ''}>${escapeHtml(g.name)} (${escapeHtml(g.selection_mode)})</option>`).join('')}
          <option value="__create__">+ Create Group...</option>
        </select>
      </div>
      <div id="ritual-group-create-inline" class="form-group hidden">
        <div style="display: flex; gap: 8px; align-items: end;">
          <div style="flex: 1;">
            <label for="ritual-new-group-name">Group Name</label>
            <input type="text" id="ritual-new-group-name" placeholder="e.g., review-checks">
          </div>
          <div>
            <label for="ritual-new-group-mode">Mode</label>
            <select id="ritual-new-group-mode">
              <option value="random_one">Random One</option>
              <option value="round_robin">Round Robin</option>
              <option value="percentage">Percentage</option>
            </select>
          </div>
        </div>
      </div>
      <div id="ritual-weight-group" class="form-group ${showWeight ? '' : 'hidden'}">
        <label for="ritual-weight">Weight</label>
        <input type="number" id="ritual-weight" value="${ritual.weight || 1}" min="0" step="0.1">
        <p class="form-help">Relative weight for random selection (higher = more likely).</p>
      </div>
      <div id="ritual-percentage-group" class="form-group ${showPercentage ? '' : 'hidden'}">
        <label for="ritual-percentage">Percentage (%)</label>
        <input type="number" id="ritual-percentage" value="${ritual.percentage != null ? ritual.percentage : ''}" min="0" max="100" step="1" placeholder="e.g., 50">
        <p class="form-help">Independent chance this ritual is required each time (0-100).</p>
      </div>
      <div id="ritual-conditions-section"${!ritual.trigger || ritual.trigger === 'every_sprint' ? ' style="display: none;"' : ''}>
        ${renderConditionBuilder(ritual.conditions)}
      </div>
      <button type="submit" class="btn btn-primary">Save Changes</button>
    </form>
  `;
  showModal();
}

/**
 * Handle update ritual form submission from project settings
 * @param {Event} event - Form submit event
 * @param {string} ritualId - Ritual ID to update
 */
/** The option as the form stands: it means something only on a claim
 * ritual a person reviews, so anywhere else it is off (CHT-1379). */
function claimBeforeApproval() {
  return document.getElementById('ritual-trigger').value === 'ticket_claim'
    && document.getElementById('ritual-mode').value === 'review'
    && !!document.getElementById('ritual-claim-before')?.checked;
}

/** Two condition objects say the same thing, key order aside. */
export function sameConditions(a, b) {
  const norm = (c) => (c && Object.keys(c).length ? JSON.stringify(Object.keys(c).sort().map(k => [k, c[k]])) : '');
  return norm(a) === norm(b);
}

export async function handleUpdateProjectRitual(event, ritualId) {
  event.preventDefault();

  let conditions;
  try {
    conditions = collectConditions();
  } catch {
    return false;
  }

  let groupId;
  try {
    groupId = await resolveRitualGroupId();
  } catch {
    return false;
  }

  const data = {
    name: document.getElementById('ritual-name').value,
    prompt: document.getElementById('ritual-prompt').value,
    trigger: document.getElementById('ritual-trigger').value,
    approval_mode: document.getElementById('ritual-mode').value,
    note_required: document.getElementById('ritual-note-required').checked,
    artifact: document.getElementById('ritual-artifact')?.value || null,
    conditions: conditions,
    claim_before_approval: claimBeforeApproval(),
    owner_review: ownerReview(),
    group_id: groupId || '',  // empty string removes from group
  };
  // Unchanged conditions are not sent (PR #587 review): one stored before
  // the server checked values would otherwise block every edit of the
  // ritual's other fields.
  const stored = projectRituals.find(r => r.id === ritualId)?.conditions ?? null;
  if (sameConditions(stored, conditions)) delete data.conditions;

  if (groupId) {
    const weightEl = document.getElementById('ritual-weight');
    const percentageEl = document.getElementById('ritual-percentage');
    if (!document.getElementById('ritual-weight-group').classList.contains('hidden') && weightEl.value) {
      data.weight = parseFloat(weightEl.value);
    }
    if (!document.getElementById('ritual-percentage-group').classList.contains('hidden') && percentageEl.value) {
      data.percentage = parseFloat(percentageEl.value);
    }
  }

  try {
    await api.updateRitual(ritualId, data);
    await loadProjectSettingsRituals();
    closeModal();
    showToast('Ritual updated!', 'success');
  } catch (e) {
    showApiError('update ritual', e);
  }
  return false;
}

/**
 * Delete a ritual from project settings
 * @param {string} ritualId - Ritual ID to delete
 * @param {string} ritualName - Ritual name for confirmation
 */
export async function deleteProjectRitual(ritualId, ritualName) {
  if (!confirm(`Delete ritual "${ritualName}"? This cannot be undone.`)) return;

  try {
    await api.deleteRitual(ritualId);
    await loadProjectSettingsRituals();
    showToast('Ritual deleted', 'success');
  } catch (e) {
    showApiError('delete ritual', e);
  }
}

// ========================================
// Event Delegation Actions
// ========================================

registerActions({
  'view-project': (event, dataset) => {
    viewProject(dataset.projectId);
  },
  // "← Back to Projects" (CHT-2192): browser Back when this page was
  // opened from the list, so the list keeps its scroll and no entry is
  // added; otherwise (a link, a reload with no list behind it) open it.
  'back-to-projects': () => backToProjects(),
  'view-project-settings': (_event, dataset) => {
    viewProjectSettings(dataset.projectId);
  },
  'create-project': (event) => {
    handleCreateProject(event);
  },
  'confirm-delete-project': (event, dataset) => {
    confirmDeleteProject(dataset.projectId);
  },
  'edit-project-ritual': (event, dataset) => {
    showEditProjectRitualModal(dataset.ritualId);
  },
  'delete-project-ritual': (event, dataset) => {
    deleteProjectRitual(dataset.ritualId, dataset.ritualName);
  },
  'create-project-ritual': (event) => {
    handleCreateProjectRitual(event);
  },
  'update-project-ritual': (event, dataset) => {
    handleUpdateProjectRitual(event, dataset.ritualId);
  },
  'toggle-ritual-conditions': () => {
    toggleRitualConditions();
  },
  'ritual-group-change': () => {
    onRitualGroupChange();
  },
});

