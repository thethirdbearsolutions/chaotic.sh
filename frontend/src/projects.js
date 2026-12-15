/**
 * Projects module for Chaotic frontend
 * Handles project loading, creation, editing, and settings
 */

import { api } from './api.js';
import { escapeHtml, escapeAttr, sanitizeColor } from './utils.js';
import { showModal, closeModal, showToast, showApiError } from './ui.js';
import { getSavedProject, setSavedProject } from './storage.js';
import { getCurrentTeam, getCurrentProject, setCurrentProject, setCurrentProjectQuietly, getCurrentView, setCurrentView, subscribe } from './state.js';
import { updateUrlWithProject, canonicalizeProjectParam } from './url-helpers.js';
import { registerActions } from './event-delegation.js';
import { navigateTo, saveScrollPosition } from './router.js';
import { renderMarkdown } from './gate-approvals.js';
import { renderEmptyState, EMPTY_ICONS } from './empty-states.js';
import { renderConditionBuilder, collectConditions } from './rituals.js';

// Module state
let projects = [];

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
  if (projectId) setSavedProject(projectId);
  syncProjectSwitcher(projectId);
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
export function setProjects(newProjects) {
  projects = newProjects;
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
    updateProjectFilters();
    chooseCurrentProject();
  } catch (e) {
    showApiError('load projects', e);
  }
}

/**
 * Initialize currentProject from the projects list: keep it if valid,
 * else URL > saved > first. A saved "All projects" keeps it empty. Also
 * used when the boot cache (CHT-1972) supplies the list.
 */
export function chooseCurrentProject() {
  // An address naming its project by id (an old link) is rewritten to
  // the key once the list can say which key that is (CHT-2204).
  canonicalizeProjectParam();
  const current = getCurrentProject();
  if (current && projects.some(p => p.id === current)) return;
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
 * Show the edit project modal
 * @param {string} projectId - Project ID to edit
 */
export function showEditProjectModal(projectId) {
  const project = projects.find((p) => p.id === projectId);
  if (!project) return;

  const scaleOptions = [
    { value: 'fibonacci', label: 'Fibonacci (1, 2, 3, 5, 8, 13, 21)' },
    { value: 'linear', label: 'Linear (1-10)' },
    { value: 'powers_of_2', label: 'Powers of 2 (1, 2, 4, 8, 16, 32, 64)' },
    { value: 'tshirt', label: 'T-Shirt (XS, S, M, L, XL)' },
  ];

  document.getElementById('modal-title').textContent = 'Edit Project';
  document.getElementById('modal-content').innerHTML = `
        <form data-action="update-project" data-project-id="${escapeAttr(project.id)}">
            <div class="form-group">
                <label for="project-name">Name</label>
                <input type="text" id="project-name" value="${escapeAttr(project.name)}" required>
            </div>
            <div class="form-group">
                <label for="project-key">Key</label>
                <input type="text" id="project-key" value="${project.key}" disabled class="input-disabled">
                <small class="form-hint">Project key cannot be changed</small>
            </div>
            <div class="form-group">
                <label for="project-description">Description</label>
                <textarea id="project-description">${escapeHtml(project.description || '')}</textarea>
            </div>
            <div class="form-group">
                <label for="project-color">Color</label>
                <input type="color" id="project-color" value="${sanitizeColor(project.color)}">
            </div>
            <div class="form-group">
                <label for="project-estimate-scale">Estimate Scale</label>
                <select id="project-estimate-scale">
                    ${scaleOptions
                      .map(
                        (opt) => `
                        <option value="${opt.value}" ${project.estimate_scale === opt.value ? 'selected' : ''}>${opt.label}</option>
                    `
                      )
                      .join('')}
                </select>
            </div>
            <div class="form-group">
                <label class="checkbox-label">
                    <input type="checkbox" id="project-human-rituals-required" ${project.human_rituals_required ? 'checked' : ''}>
                    Require humans to complete rituals
                </label>
                <small class="form-hint">When unchecked, humans can close tickets without completing rituals (agents must still complete rituals)</small>
            </div>
            <div class="form-actions">
                <button type="submit" class="btn btn-primary">Save Changes</button>
                <button type="button" class="btn btn-danger-outline" data-action="confirm-delete-project" data-project-id="${escapeAttr(project.id)}">Delete Project</button>
            </div>
        </form>
    `;
  showModal();
  editModalLoaded = { projectId: project.id, values: readEditProjectModal() };
}

// What the edit modal showed when it opened (CHT-1940), as on the settings page.
let editModalLoaded = null;

function readEditProjectModal() {
  return {
    name: document.getElementById('project-name').value,
    description: document.getElementById('project-description').value,
    color: document.getElementById('project-color').value,
    estimate_scale: document.getElementById('project-estimate-scale').value,
    human_rituals_required: document.getElementById('project-human-rituals-required').checked,
  };
}

/**
 * Handle update project form submission
 * @param {Event} event - Form submit event
 * @param {string} projectId - Project ID to update
 */
export async function handleUpdateProject(event, projectId) {
  event.preventDefault();
  // Only what was edited (CHT-1940), so an old modal does not undo others' changes.
  const loaded = editModalLoaded?.projectId === projectId ? editModalLoaded.values : null;
  const data = changedSettings(readEditProjectModal(), loaded);
  if (Object.keys(data).length === 0) {
    closeModal();
    showToast('No changes to save', 'info');
    return false;
  }

  try {
    await api.updateProject(projectId, data);
    await loadProjects();
    renderProjects();
    closeModal();
    showToast('Project updated!', 'success');
  } catch (e) {
    showApiError('update project', e);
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
  return {
    name: document.getElementById('ps-name').value.trim(),
    description: document.getElementById('ps-description').value,
    color: document.getElementById('ps-color').value,
  };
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

function setCheckedIfPresent(id, checked) {
  const el = document.getElementById(id);
  if (el) el.checked = checked;
}

/**
 * Fill the default-epic select (CHT-1900) with the project's open epics.
 * The select stays disabled until they load, so a save made before then
 * leaves the setting alone. The current default is kept as an option even
 * if it has since closed, so saving other rules does not clear it.
 */
export async function populateDefaultEpicSelect(project) {
  const select = document.getElementById('ps-default-epic');
  if (!select) return;
  select.disabled = true;
  select.innerHTML = '<option value="">None</option>';
  let epics;
  try {
    epics = await api.getIssues({ project_id: project.id, issue_type: 'epic', limit: 500 }) || [];
  } catch {
    // Leave it disabled: the save then sends no default_epic_id.
    return;
  }
  if (currentSettingsProjectId !== project.id) return;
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

  // Update page title
  document.getElementById('project-settings-title').textContent = `${project.name} Settings`;

  // Populate General tab
  document.getElementById('ps-name').value = project.name || '';
  document.getElementById('ps-key').value = project.key || '';
  document.getElementById('ps-description').value = project.description || '';
  document.getElementById('ps-color').value = project.color || '#6366f1';

  // Populate Rules tab
  document.getElementById('ps-estimate-scale').value = project.estimate_scale || 'fibonacci';
  document.getElementById('ps-default-sprint-budget').value = project.default_sprint_budget || '';
  document.getElementById('ps-unestimated-handling').value = project.unestimated_handling || 'default_one_point';
  document.getElementById('ps-human-rituals-required').checked = project.human_rituals_required === true;
  document.getElementById('ps-require-estimate-on-claim').checked = project.require_estimate_on_claim === true;
  setCheckedIfPresent('ps-require-assignee-on-claim', project.require_assignee_on_claim === true);
  setCheckedIfPresent('ps-require-epic-on-close', project.require_epic_on_close === true);
  // Before the epic select fills, which adds its value to loadedRules.
  loadedGeneral = readGeneralSettings();
  loadedRules = readRulesSettings();
  populateDefaultEpicSelect(project);

  // Show the view
  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  document.getElementById('project-settings-view').classList.remove('hidden');

  // The entry carries the project and tab, so Back, Forward and reload
  // reopen this page as it was, whatever the switcher shows by then
  // (PR #546 review I1, I4).
  const state = settingsHistoryState(projectId, tab);
  const url = settingsUrl(projectId, state.tab);
  if (replace) window.history.replaceState(state, '', url);
  else window.history.pushState(state, '', url);

  switchProjectSettingsTab(tab);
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
    window.history.replaceState(settingsHistoryState(id, tabName), '', settingsUrl(id, tabName));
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

  const current = readGeneralSettings();
  if (!current.name) {
    showToast('Project name is required', 'error');
    return;
  }

  const data = changedSettings(current, loadedGeneral);
  if (Object.keys(data).length === 0) {
    showToast('No changes to save', 'info');
    return;
  }

  try {
    await api.updateProject(projectId, data);
    if (projectId === currentSettingsProjectId && loadedGeneral) Object.assign(loadedGeneral, data);
    await loadProjects(); // Refresh project list
    showToast('Settings saved', 'success');

    // Update page title with new name
    const project = projects.find(p => p.id === currentSettingsProjectId);
    if (project) {
      document.getElementById('project-settings-title').textContent = `${project.name} Settings`;
    }
  } catch (e) {
    showApiError('save project settings', e);
  }
}

/**
 * Save rules settings (estimate scale, ritual requirements). Sends only the
 * fields changed since the page loaded (CHT-1940).
 */
export async function saveProjectSettingsRules() {
  if (!currentSettingsProjectId) return;
  const projectId = currentSettingsProjectId;

  const data = changedSettings(readRulesSettings(), loadedRules);
  if (Object.keys(data).length === 0) {
    showToast('No changes to save', 'info');
    return;
  }

  try {
    await api.updateProject(projectId, data);
    if (projectId === currentSettingsProjectId && loadedRules) Object.assign(loadedRules, data);
    await loadProjects(); // Refresh project list
    showToast('Settings saved', 'success');
  } catch (e) {
    showApiError('save settings', e);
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
          ${!ritual.group_name && ritual.approval_mode === 'auto' ? 'Agent clears immediately' : ''}
          ${!ritual.group_name && ritual.approval_mode === 'review' ? 'Requires human approval' : ''}
          ${!ritual.group_name && ritual.approval_mode === 'gate' ? 'Human only' : ''}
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
        <select id="ritual-mode">
          <option value="auto">Auto - Agent clears immediately</option>
          <option value="review">Review - Requires human approval</option>
          <option value="gate">Gate - Human only (agent cannot attest)</option>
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
 * Show/hide the condition builder based on trigger type (CHT-764).
 * Conditions only apply to ticket-level rituals, not sprint rituals.
 */
export function toggleRitualConditions() {
  const trigger = document.getElementById('ritual-trigger')?.value;
  const section = document.getElementById('ritual-conditions-section');
  if (section) {
    section.style.display = (trigger === 'every_sprint') ? 'none' : '';
  }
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
        <select id="ritual-mode">
          <option value="auto" ${ritual.approval_mode === 'auto' ? 'selected' : ''}>Auto - Agent clears immediately</option>
          <option value="review" ${ritual.approval_mode === 'review' ? 'selected' : ''}>Review - Requires human approval</option>
          <option value="gate" ${ritual.approval_mode === 'gate' ? 'selected' : ''}>Gate - Human only</option>
        </select>
      </div>
      <div class="form-group">
        <label class="checkbox-label">
          <input type="checkbox" id="ritual-note-required" ${ritual.note_required !== false ? 'checked' : ''}>
          Require note on attestation
        </label>
        <p class="form-help">When checked, agents must provide a note when attesting.</p>
      </div>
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
  'view-project-settings': (_event, dataset) => {
    viewProjectSettings(dataset.projectId);
  },
  'create-project': (event) => {
    handleCreateProject(event);
  },
  'update-project': (event, dataset) => {
    handleUpdateProject(event, dataset.projectId);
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

