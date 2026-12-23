import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setCurrentTeam, setCurrentProject, getCurrentProject } from './state.js';
import {
  getProjects,
  setProjects,
  getEstimateOptions,
  formatEstimate,
  getEstimateScaleHint,
  loadProjects,
  updateProjectFilters,
  getSavedProjectId,
  renderProjects,
  viewProject,
  showCreateProjectModal,
  handleCreateProject,
  confirmDeleteProject,
  viewProjectSettings,
  backToProjects,
  resetBackToProjects,
  switchProjectSettingsTab,
  saveProjectSettingsGeneral,
  clearProjectSettingsState,
  showCreateProjectRitualModal,
  toggleRitualConditions,
  handleCreateProjectRitual,
  showEditProjectRitualModal,
  handleUpdateProjectRitual,
  deleteProjectRitual,
  loadProjectSettingsRituals,
  setCurrentSettingsProjectId,
  saveProjectSettingsRules,
  chooseCurrentProject,
  chooseAllProjects,
  adoptProjectFromHistory,
  followDetailProject,
  withEntryProject,
  recordEntryProject,
  recordedEntryProject,
  recordProjectsInHistory,
  _resetFirstProjectChoiceForTest,
  ALL_PROJECTS,
  projectUrlParam,
  projectIdFromUrlParam,
  looksLikeProjectId,
  projectListState,
} from './projects.js';
import { api } from './api.js';
import { showToast, showApiError } from './ui.js';
import { getProjectFromUrl } from './url-helpers.js';

// Mock the api module
vi.mock('./api.js', () => ({
  api: {
    getProjects: vi.fn(),
    getProject: vi.fn(),
    createProject: vi.fn(),
    updateProject: vi.fn(),
    deleteProject: vi.fn(),
    getRituals: vi.fn(),
    getIssues: vi.fn(),
    getLabels: vi.fn().mockResolvedValue([]),
    createRitual: vi.fn(),
    updateRitual: vi.fn(),
    deleteRitual: vi.fn(),
  },
}));

vi.mock('./project-attachments.js', () => ({ loadProjectAttachments: vi.fn() }));

// Mock ui module
vi.mock('./ui.js', () => ({
    showApiError: vi.fn(),
  showModal: vi.fn(),
  closeModal: vi.fn(),
  showToast: vi.fn(),
}));

vi.mock('./event-delegation.js', () => ({
  registerActions: vi.fn(),
}));

const mockNavigateTo = vi.fn();
const mockSaveScrollPosition = vi.fn();
const mockSyncAllNavHrefs = vi.fn();
vi.mock('./router.js', () => ({
  navigateTo: (...args) => mockNavigateTo(...args),
  saveScrollPosition: (...args) => mockSaveScrollPosition(...args),
  syncAllNavHrefs: (...args) => mockSyncAllNavHrefs(...args),
}));

vi.mock('./gate-approvals.js', () => ({
  renderMarkdown: vi.fn(s => {
    if (!s) return '';
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }),
}));

vi.mock('./rituals.js', () => ({
  renderConditionBuilder: vi.fn(() => ''),
  collectConditions: vi.fn(() => null),
}));

describe('getProjects / setProjects', () => {
  afterEach(() => {
    setProjects([]);
  });

  it('returns empty array initially', () => {
    expect(getProjects()).toEqual([]);
  });

  it('allows setting projects externally', () => {
    const newProjects = [{ id: 'proj-1', name: 'Test' }];
    setProjects(newProjects);
    expect(getProjects()).toEqual(newProjects);
  });
});

describe('project keys in the address (CHT-2204)', () => {
  beforeEach(() => {
    setProjects([{ id: 'id-eng', key: 'ENG' }, { id: 'id-ops', key: 'OPS' }]);
  });
  afterEach(() => {
    setProjects([]);
    window.history.replaceState(null, '', '/');
  });

  it('projectUrlParam names a loaded project by key and passes an unknown id through', () => {
    expect(projectUrlParam('id-ops')).toBe('OPS');
    expect(projectUrlParam('id-gone')).toBe('id-gone');
    expect(projectUrlParam(null)).toBe(null);
  });

  it('looksLikeProjectId tells an id from a key', () => {
    expect(looksLikeProjectId('0f8fad5b-d9cb-469f-a165-70867728950e')).toBe(true);
    expect(looksLikeProjectId('ENG')).toBe(false);
    expect(looksLikeProjectId(null)).toBe(false);
  });

  it('projectIdFromUrlParam takes a key in any case, or an id', () => {
    expect(projectIdFromUrlParam('ops')).toBe('id-ops');
    expect(projectIdFromUrlParam('ENG')).toBe('id-eng');
    expect(projectIdFromUrlParam('id-eng')).toBe('id-eng');
    expect(projectIdFromUrlParam('nope')).toBe('nope');
    expect(projectIdFromUrlParam('')).toBe(null);
  });

  it('chooseCurrentProject picks the key\'s project and rewrites an old id link to the key', () => {
    setCurrentProject(null);
    window.history.replaceState(null, '', '/issues?project=ops');
    chooseCurrentProject();
    expect(getCurrentProject()).toBe('id-ops');
    expect(window.location.search).toBe('?project=OPS');

    window.history.replaceState(null, '', '/issues?project=id-eng&status=todo');
    chooseCurrentProject();
    expect(window.location.search).toBe('?project=ENG&status=todo');
  });
});

describe('getEstimateOptions', () => {
  afterEach(() => {
    setProjects([]);
  });

  it('returns fibonacci scale by default', () => {
    setProjects([{ id: 'proj-1', name: 'Test' }]);
    const options = getEstimateOptions('proj-1');
    expect(options.some((o) => o.value === 5)).toBe(true);
    expect(options.some((o) => o.value === 8)).toBe(true);
  });

  it('returns configured scale for project', () => {
    setProjects([{ id: 'proj-1', name: 'Test', estimate_scale: 'linear' }]);
    const options = getEstimateOptions('proj-1');
    expect(options.some((o) => o.value === 10)).toBe(true);
  });

  it('returns tshirt scale when configured', () => {
    setProjects([{ id: 'proj-1', name: 'Test', estimate_scale: 'tshirt' }]);
    const options = getEstimateOptions('proj-1');
    expect(options.some((o) => o.label === 'XS')).toBe(true);
    expect(options.some((o) => o.label === 'XL')).toBe(true);
  });

  it('returns powers_of_2 scale when configured', () => {
    setProjects([{ id: 'proj-1', name: 'Test', estimate_scale: 'powers_of_2' }]);
    const options = getEstimateOptions('proj-1');
    expect(options.some((o) => o.value === 16)).toBe(true);
    expect(options.some((o) => o.value === 32)).toBe(true);
  });

  it('falls back to fibonacci for unknown project', () => {
    const options = getEstimateOptions('unknown');
    expect(options.some((o) => o.value === 5)).toBe(true);
  });

  it.each(['fibonacci', 'linear', 'powers_of_2', 'tshirt'])(
    'offers a zero-point option last on the %s scale (CHT-1421)',
    (scale) => {
      setProjects([{ id: 'proj-1', name: 'Test', estimate_scale: scale }]);
      const options = getEstimateOptions('proj-1');
      expect(options[0].value).toBe(null);
      expect(options.at(-1)).toEqual({ value: 0, label: '0 points' });
      expect(options.filter((o) => o.value === 0)).toHaveLength(1);
    }
  );

  it('formats 0 from the option on the tshirt scale too (CHT-1421)', () => {
    setProjects([{ id: 'proj-1', name: 'Test', estimate_scale: 'tshirt' }]);
    expect(formatEstimate(0, 'proj-1')).toBe('0 points');
  });
});

describe('formatEstimate', () => {
  afterEach(() => {
    setProjects([]);
  });

  it('returns "No estimate" for null value', () => {
    expect(formatEstimate(null, 'proj-1')).toBe('No estimate');
  });

  it('formats 0 as a zero-point estimate, not as unestimated (CHT-1406)', () => {
    expect(formatEstimate(0, 'proj-1')).toBe('0 points');
  });

  it('formats fibonacci estimate correctly', () => {
    setProjects([{ id: 'proj-1', name: 'Test', estimate_scale: 'fibonacci' }]);
    expect(formatEstimate(5, 'proj-1')).toBe('5 points');
  });

  it('formats tshirt estimate correctly', () => {
    setProjects([{ id: 'proj-1', name: 'Test', estimate_scale: 'tshirt' }]);
    expect(formatEstimate(1, 'proj-1')).toBe('XS');
    expect(formatEstimate(5, 'proj-1')).toBe('L');
  });

  it('falls back to generic format for unknown values', () => {
    setProjects([{ id: 'proj-1', name: 'Test' }]);
    expect(formatEstimate(100, 'proj-1')).toBe('100 points');
  });
});

describe('getEstimateScaleHint', () => {
  afterEach(() => {
    setProjects([]);
  });

  it('returns fibonacci hint', () => {
    setProjects([{ id: 'proj-1', name: 'Test', estimate_scale: 'fibonacci' }]);
    const hint = getEstimateScaleHint('proj-1');
    expect(hint).toContain('Fibonacci');
    expect(hint).toContain('1, 2, 3, 5, 8, 13, 21');
  });

  it('returns tshirt hint with mappings', () => {
    setProjects([{ id: 'proj-1', name: 'Test', estimate_scale: 'tshirt' }]);
    const hint = getEstimateScaleHint('proj-1');
    expect(hint).toContain('t-shirt');
    expect(hint).toContain('XS=1pt');
  });

  it('returns linear hint', () => {
    setProjects([{ id: 'proj-1', name: 'Test', estimate_scale: 'linear' }]);
    const hint = getEstimateScaleHint('proj-1');
    expect(hint).toContain('Linear');
  });
});

describe('loadProjects', () => {
  beforeEach(() => {
    document.body.innerHTML = '<select id="project-switcher"></select>';
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
  });

  afterEach(() => {
    setCurrentTeam(null);
    setProjects([]);
  });

  it('returns early if no currentTeam', async () => {
    setCurrentTeam(null);
    await loadProjects();
    expect(api.getProjects).not.toHaveBeenCalled();
  });

  // PR #517 review I3.
  it('drops an answer for a team switched away from', async () => {
    let answer;
    api.getProjects.mockReturnValue(new Promise((r) => { answer = r; }));
    const loading = loadProjects();
    setCurrentTeam({ id: 'team-2' });
    answer([{ id: 'old', name: 'Old' }]);
    await loading;
    expect(getProjects()).toEqual([]);
  });

  it('fetches projects and updates filters', async () => {
    const projects = [{ id: 'proj-1', name: 'Test Project' }];
    api.getProjects.mockResolvedValue(projects);
    await loadProjects();
    expect(api.getProjects).toHaveBeenCalledWith('team-1');
    const filter = document.getElementById('project-switcher');
    expect(filter.innerHTML).toContain('Test Project');
    expect(projectListState()).toEqual({ projects, teamId: 'team-1', failedTeamId: null });
  });

  // CHT-1976 review finding 1: a team with no projects kept the previous
  // team's project current, which the document list now answers with 404.
  describe('switching teams (CHT-1976)', () => {
    beforeEach(() => {
      vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(null);
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {});
    });

    afterEach(() => {
      setCurrentProject(null);
      vi.restoreAllMocks();
    });

    it("to a team with no projects clears the previous team's project", async () => {
      api.getProjects.mockResolvedValue([{ id: 'eng', name: 'Engineering', team_id: 'team-1' }]);
      await loadProjects();
      expect(getCurrentProject()).toBe('eng');

      setCurrentTeam({ id: 'team-2' });
      api.getProjects.mockResolvedValue([]);
      await loadProjects();

      expect(getCurrentProject()).toBe(null);
      expect(projectListState()).toEqual({ projects: [], teamId: 'team-2', failedTeamId: null });
    });

    it("when the team's last project is deleted, clears it", async () => {
      api.getProjects.mockResolvedValue([{ id: 'eng', name: 'Engineering', team_id: 'team-1' }]);
      await loadProjects();
      api.getProjects.mockResolvedValue([]);
      await loadProjects();
      expect(getCurrentProject()).toBe(null);
    });

    // CHT-1976 review finding 2: a failed load kept the old team's list,
    // shown under the new team's name.
    it("a failed load for the new team drops the old team's list and says so", async () => {
      api.getProjects.mockResolvedValue([{ id: 'eng', name: 'Engineering', team_id: 'team-1' }]);
      await loadProjects();

      setCurrentTeam({ id: 'team-2' });
      api.getProjects.mockRejectedValue(new Error('offline'));
      await loadProjects();

      expect(getProjects()).toEqual([]);
      expect(projectListState()).toEqual({ projects: [], teamId: null, failedTeamId: 'team-2' });
      expect(document.getElementById('project-switcher').innerHTML).not.toContain('Engineering');
    });

    it("a failed refresh of the same team keeps its list", async () => {
      const list = [{ id: 'eng', name: 'Engineering', team_id: 'team-1' }];
      api.getProjects.mockResolvedValue(list);
      await loadProjects();
      api.getProjects.mockRejectedValue(new Error('offline'));
      await loadProjects();
      expect(projectListState()).toEqual({ projects: list, teamId: 'team-1', failedTeamId: null });
    });
  });
});

describe('handleCreateProject (CHT-1176: null-team guard)', () => {
  const ev = () => ({ preventDefault: vi.fn() });

  function setupForm() {
    document.body.innerHTML = `
      <input id="project-name" value="My Project" />
      <input id="project-key" value="mp" />
      <input id="project-description" value="" />
      <input id="project-color" value="#6366f1" />
      <select id="project-estimate-scale"><option value="fibonacci" selected>fib</option></select>
      <input id="project-human-rituals-required" type="checkbox" />
      <select id="project-switcher"></select>
    `;
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    setCurrentTeam(null);
    document.body.innerHTML = '';
  });

  it('does not crash and warns when there is no current team', async () => {
    setCurrentTeam(null);
    // No DOM form on purpose: the guard must return before any field read.
    await handleCreateProject(ev());
    expect(api.createProject).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith(
      'Create a team first before creating a project.',
      'error',
    );
  });

  it('creates the project with the team id when a team is selected', async () => {
    setCurrentTeam({ id: 'team-1' });
    setupForm();
    api.createProject.mockResolvedValue({ id: 'proj-1' });
    api.getProjects.mockResolvedValue([]);
    await handleCreateProject(ev());
    expect(api.createProject).toHaveBeenCalledTimes(1);
    expect(api.createProject.mock.calls[0][0]).toBe('team-1');
  });
});

describe('updateProjectFilters', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <select id="project-switcher"></select>
    `;
    // Mock localStorage
    const store = {};
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key) => store[key] || null);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key, value) => {
      store[key] = value;
    });
  });

  afterEach(() => {
    setProjects([]);
    vi.restoreAllMocks();
  });

  it('fills the sidebar switcher (CHT-2058)', () => {
    setProjects([{ id: 'proj-1', name: 'Project 1', key: 'PA' }, { id: 'proj-2', name: 'Project 2', key: 'PB' }]);
    updateProjectFilters();
    const filter = document.getElementById('project-switcher');
    expect(filter.innerHTML).toContain('Project 1');
    expect(filter.innerHTML).toContain('Project 2');
    expect(filter.options[0].value).toBe('');
    expect(filter.options[0].textContent).toBe('All projects');
    // Each project carries its key, which the picker shows and matches.
    expect(filter.options[1].dataset.hint).toBe('PA');
  });

  it('escapes project names for XSS prevention', () => {
    setProjects([{ id: 'proj-1', name: '<script>xss</script>' }]);
    updateProjectFilters();
    const filter = document.getElementById('project-switcher');
    expect(filter.innerHTML).not.toContain('<script>xss</script>');
    expect(filter.innerHTML).toContain('&lt;script&gt;');
  });

  it('selects first project by default', () => {
    setProjects([{ id: 'proj-1', name: 'First' }, { id: 'proj-2', name: 'Second' }]);
    // It used to pass on a current project leaked from earlier tests.
    setCurrentProject(null);
    chooseCurrentProject();
    updateProjectFilters();
    expect(document.getElementById('project-switcher').value).toBe('proj-1');
  });
});

// One scope for every view (CHT-2058): "All projects" is a choice that
// survives a reload, and a link's ?project= still wins over it.
describe('All projects in the switcher', () => {
  let store;
  beforeEach(() => {
    document.body.innerHTML = '<select id="project-switcher"></select>';
    store = {};
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key) => store[key] ?? null);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key, value) => { store[key] = value; });
    setProjects([{ id: 'proj-1', name: 'One', key: 'ONE' }, { id: 'proj-2', name: 'Two', key: 'TWO' }]);
    updateProjectFilters();
    window.history.replaceState(null, '', '/issues');
  });

  afterEach(() => {
    setCurrentProject(null);
    setProjects([]);
    vi.restoreAllMocks();
  });

  it('chooseAllProjects clears the scope and remembers the choice', () => {
    setCurrentProject('proj-2');
    chooseAllProjects();
    expect(getCurrentProject()).toBe(null);
    expect(Object.values(store)).toContain(ALL_PROJECTS);
    expect(document.getElementById('project-switcher').value).toBe('');
  });

  it('a saved All projects stays All projects on the next load', () => {
    chooseAllProjects();
    chooseCurrentProject();
    expect(getCurrentProject()).toBe(null);
  });

  it('a project in the link wins over a saved All projects', () => {
    chooseAllProjects();
    window.history.replaceState(null, '', '/issues?project=proj-2');
    chooseCurrentProject();
    expect(getCurrentProject()).toBe('proj-2');
    expect(document.getElementById('project-switcher').value).toBe('proj-2');
  });

  // PR #543 review C1: the saved marker never reaches URLs or modals.
  it('getSavedProjectId reports nothing saved for All projects', () => {
    chooseAllProjects();
    expect(getSavedProjectId()).toBe(null);
    setCurrentProject('proj-2');
    expect(getSavedProjectId()).toBe('proj-2');
  });

  it('with nothing saved, the first project is picked', () => {
    chooseCurrentProject();
    expect(getCurrentProject()).toBe('proj-1');
  });
});

describe('getSavedProjectId', () => {
  beforeEach(() => {
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue('saved-proj-id');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns saved project ID from localStorage', () => {
    expect(getSavedProjectId()).toBe('saved-proj-id');
  });
});


describe('renderProjects', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="projects-list"></div>';
  });

  afterEach(() => {
    setProjects([]);
  });

  it('shows empty state when no projects', () => {
    setProjects([]);
    renderProjects();
    const list = document.getElementById('projects-list');
    expect(list.innerHTML).toContain('No projects yet');
  });

  it('renders project cards', () => {
    setProjects([{ id: 'proj-1', name: 'Test Project', key: 'TP', color: '#6366f1', description: 'A test', issue_count: 5 }]);
    renderProjects();
    const list = document.getElementById('projects-list');
    expect(list.innerHTML).toContain('Test Project');
    expect(list.innerHTML).toContain('TP');
    expect(list.innerHTML).toContain('5 issues');
  });

  it('escapes project name and description for XSS prevention', () => {
    setProjects([{ id: 'proj-1', name: '<script>xss</script>', key: 'TP', color: '#6366f1', description: '<img onerror=alert(1)>', issue_count: 0 }]);
    renderProjects();
    const list = document.getElementById('projects-list');
    // Verify escaped versions are present
    expect(list.innerHTML).toContain('&lt;script&gt;xss&lt;/script&gt;');
    expect(list.innerHTML).toContain('&lt;img onerror=alert(1)&gt;');
    // Verify no actual script or img elements were created
    expect(list.querySelector('script')).toBeNull();
    // Only check that no img with onerror was created (there may be SVG icons)
    const imgs = list.querySelectorAll('img');
    imgs.forEach(img => {
      expect(img.getAttribute('onerror')).toBeNull();
    });
  });
});

describe('viewProject', () => {
  beforeEach(() => {
    document.body.innerHTML = '<select id="project-switcher"><option value="proj-1">P1</option></select>';
    mockNavigateTo.mockClear();
  });

  it('sets project filter and navigates to issues', () => {
    viewProject('proj-1');
    expect(document.getElementById('project-switcher').value).toBe('proj-1');
    expect(mockNavigateTo).toHaveBeenCalledWith('issues');
  });
});

describe('showCreateProjectModal', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="modal-title"></div>
      <div id="modal-content"></div>
    `;
  });

  it('sets modal title', () => {
    showCreateProjectModal();
    expect(document.getElementById('modal-title').textContent).toBe('Create Project');
  });

  it('renders form with required fields', () => {
    showCreateProjectModal();
    const content = document.getElementById('modal-content');
    expect(content.innerHTML).toContain('project-name');
    expect(content.innerHTML).toContain('project-key');
    expect(content.innerHTML).toContain('project-description');
    expect(content.innerHTML).toContain('project-color');
    expect(content.innerHTML).toContain('project-estimate-scale');
    expect(content.innerHTML).toContain('project-human-rituals-required');
  });
});

describe('handleCreateProject', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <input id="project-name" value="New Project">
      <input id="project-key" value="np">
      <textarea id="project-description">Desc</textarea>
      <input type="color" id="project-color" value="#6366f1">
      <select id="project-estimate-scale"><option value="fibonacci">F</option></select>
      <input type="checkbox" id="project-human-rituals-required">
      <div id="projects-list"></div>
      <select id="project-switcher"></select>
    `;
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
  });

  afterEach(() => {
    setCurrentTeam(null);
    setProjects([]);
  });

  it('prevents default form submission', async () => {
    const event = { preventDefault: vi.fn() };
    api.createProject.mockResolvedValue({});
    api.getProjects.mockResolvedValue([]);
    await handleCreateProject(event);
    expect(event.preventDefault).toHaveBeenCalled();
  });

  it('sends correct data with uppercase key', async () => {
    const event = { preventDefault: vi.fn() };
    api.createProject.mockResolvedValue({});
    api.getProjects.mockResolvedValue([]);
    await handleCreateProject(event);
    expect(api.createProject).toHaveBeenCalledWith('team-1', {
      name: 'New Project',
      key: 'NP',
      description: 'Desc',
      color: '#6366f1',
      estimate_scale: 'fibonacci',
      human_rituals_required: false,
    });
  });
});

describe('confirmDeleteProject', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="projects-list"></div>
      <select id="project-switcher"></select>
    `;
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    setCurrentTeam({ id: 'team-1' });
    setProjects([{ id: 'proj-1', name: 'Test Project' }]);
  });

  afterEach(() => {
    setCurrentTeam(null);
    setProjects([]);
    vi.restoreAllMocks();
  });

  it('returns early if project not found', async () => {
    await confirmDeleteProject('unknown');
    expect(window.confirm).not.toHaveBeenCalled();
  });

  it('prompts for confirmation with project name', async () => {
    api.deleteProject.mockResolvedValue({});
    api.getProjects.mockResolvedValue([]);
    await confirmDeleteProject('proj-1');
    expect(window.confirm).toHaveBeenCalledWith(
      'Are you sure you want to delete "Test Project"? This will delete all issues in this project.'
    );
  });

  it('does nothing if user cancels', async () => {
    window.confirm.mockReturnValue(false);
    await confirmDeleteProject('proj-1');
    expect(api.deleteProject).not.toHaveBeenCalled();
  });

  it('deletes project on confirmation', async () => {
    api.deleteProject.mockResolvedValue({});
    api.getProjects.mockResolvedValue([]);
    await confirmDeleteProject('proj-1');
    expect(api.deleteProject).toHaveBeenCalledWith('proj-1');
  });
});

// ============================================================================
// Project Settings Page Tests
// ============================================================================

describe('viewProjectSettings', () => {
  beforeEach(() => {
    mockSaveScrollPosition.mockReset();
    document.body.innerHTML = `
      <div class="view" id="projects-view"></div>
      <div class="view hidden" id="project-settings-view">
        <h2 id="project-settings-title">Project Settings</h2>
        <input id="ps-name">
        <input id="ps-key">
        <textarea id="ps-description"></textarea>
        <input type="color" id="ps-color">
        <select id="ps-estimate-scale"></select>
        <input type="number" id="ps-default-sprint-budget">
        <select id="ps-unestimated-handling"></select>
        <input type="checkbox" id="ps-human-rituals-required">
        <input type="checkbox" id="ps-require-estimate-on-claim">
        <button class="settings-tab active" data-tab="general"></button>
        <button class="settings-tab" data-tab="rules"></button>
        <div id="project-settings-tab-general" class="settings-tab-content"></div>
        <div id="project-settings-tab-rules" class="settings-tab-content hidden"></div>
      </div>
    `;
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
    mockNavigateTo.mockClear();
    window.history.pushState = vi.fn();
    setProjects([{
      id: 'proj-1',
      name: 'Test Project',
      key: 'TST',
      description: 'A test project',
      color: '#ff0000',
      estimate_scale: 'fibonacci',
      human_rituals_required: true,
      require_estimate_on_claim: false,
    }]);
  });

  afterEach(() => {
    setCurrentTeam(null);
    setProjects([]);
  });

  it('populates form fields with project data', async () => {
    await viewProjectSettings('proj-1');
    expect(document.getElementById('ps-name').value).toBe('Test Project');
    expect(document.getElementById('ps-key').value).toBe('TST');
    expect(document.getElementById('ps-description').value).toBe('A test project');
  });

  it('updates page title with project name', async () => {
    await viewProjectSettings('proj-1');
    expect(document.getElementById('project-settings-title').textContent).toBe('Test Project Settings');
  });

  it('shows project settings view', async () => {
    await viewProjectSettings('proj-1');
    expect(document.getElementById('project-settings-view').classList.contains('hidden')).toBe(false);
  });

  it('navigates away for unknown project', async () => {
    await viewProjectSettings('unknown');
    expect(mockNavigateTo).toHaveBeenCalledWith('projects');
  });

  it('makes Projects the current view, however it was reached', async () => {
    const { setCurrentView, getCurrentView } = await import('./state.js');
    setCurrentView('issues');
    await viewProjectSettings('proj-1');
    expect(getCurrentView()).toBe('projects');
    setCurrentView(null);
  });

  it('opens on the general tab and pushes a history entry by default', async () => {
    await viewProjectSettings('proj-1');
    expect(document.querySelector('[data-tab="general"]').classList.contains('active')).toBe(true);
    expect(window.history.pushState).toHaveBeenCalledWith(
      { view: 'project-settings', settingsProjectId: 'proj-1', tab: 'general' }, '', '/projects/proj-1/settings');
  });

  // CHT-1425: Back from settings returns to where the list was scrolled.
  it('saves the scroll position of the page it leaves before pushing', async () => {
    let pushedBeforeSave = null;
    mockSaveScrollPosition.mockImplementation(() => {
      pushedBeforeSave = window.history.pushState.mock.calls.length;
    });
    await viewProjectSettings('proj-1');
    expect(mockSaveScrollPosition).toHaveBeenCalledTimes(1);
    expect(pushedBeforeSave).toBe(0);
    expect(window.history.pushState).toHaveBeenCalledTimes(1);
  });

  it('saves no scroll position when it replaces the entry', async () => {
    window.history.replaceState = vi.fn();
    await viewProjectSettings('proj-1', { replace: true });
    expect(mockSaveScrollPosition).not.toHaveBeenCalled();
  });

  // CHT-2076: the rituals route redirects here.
  it('opens the asked-for tab and replaces the entry when told to', async () => {
    // The entry's recorded project is kept (PR #706 review M1).
    delete window.history.replaceState;
    history.replaceState({ view: 'projects', project: 'p-x' }, '', '/projects');
    window.history.replaceState = vi.fn();
    document.getElementById('project-settings-view').insertAdjacentHTML('beforeend', `
      <button class="settings-tab" data-tab="sprint-rituals"></button>
      <div id="project-settings-tab-sprint-rituals" class="settings-tab-content hidden"></div>
    `);
    api.getRituals.mockResolvedValue([]);
    await viewProjectSettings('proj-1', { tab: 'sprint-rituals', replace: true });
    expect(document.querySelector('[data-tab="sprint-rituals"]').classList.contains('active')).toBe(true);
    expect(document.getElementById('project-settings-tab-sprint-rituals').classList.contains('hidden')).toBe(false);
    expect(window.history.replaceState).toHaveBeenCalledWith(
      { view: 'project-settings', settingsProjectId: 'proj-1', tab: 'sprint-rituals', project: 'p-x' }, '', '/projects/proj-1/settings?tab=sprint-rituals');
    expect(window.history.pushState).not.toHaveBeenCalled();
  });

  // PR #546 review M1: a late redirect must not replace where the user went.
  it('gives up after loading projects if the view moved on', async () => {
    setProjects([]);
    const { setCurrentView } = await import('./state.js');
    setCurrentView('projects');
    api.getProjects.mockImplementation(async () => {
      setCurrentView('issues');
      return [{ id: 'proj-1', name: 'One', key: 'ONE' }];
    });
    await viewProjectSettings('proj-1', { replace: true, onlyIfView: 'projects' });
    expect(document.getElementById('project-settings-view').classList.contains('hidden')).toBe(true);
    expect(window.history.pushState).not.toHaveBeenCalled();
    setCurrentView(null);
  });

  // PR #546 review I3: out-of-order answers when switching projects fast.
  it('drops a ritual list that answers after a newer project opened', async () => {
    setProjects([
      { id: 'proj-1', name: 'One', key: 'ONE' },
      { id: 'proj-2', name: 'Two', key: 'TWO' },
    ]);
    document.getElementById('project-settings-view').insertAdjacentHTML('beforeend', `
      <button class="settings-tab" data-tab="sprint-rituals"></button>
      <div id="project-settings-tab-sprint-rituals" class="settings-tab-content hidden"></div>
      <div id="ps-sprint-rituals-list"></div><div id="ps-close-rituals-list"></div><div id="ps-claim-rituals-list"></div>
    `);
    let answerOne;
    api.getRituals.mockImplementation((id) => id === 'proj-1'
      ? new Promise(r => { answerOne = r; })
      : Promise.resolve([{ id: 'r2', name: 'two-ritual', trigger: 'every_sprint' }]));
    await viewProjectSettings('proj-1', { tab: 'sprint-rituals' });
    await viewProjectSettings('proj-2', { tab: 'sprint-rituals' });
    await Promise.resolve(); await Promise.resolve();
    answerOne([{ id: 'r1', name: 'one-ritual', trigger: 'every_sprint' }]);
    await Promise.resolve(); await Promise.resolve();
    const html = document.getElementById('ps-sprint-rituals-list').innerHTML;
    expect(html).toContain('two-ritual');
    expect(html).not.toContain('one-ritual');
  });

  it('reloads rituals when it opens a different project', async () => {
    setProjects([
      { id: 'proj-1', name: 'One', key: 'ONE' },
      { id: 'proj-2', name: 'Two', key: 'TWO' },
    ]);
    document.getElementById('project-settings-view').insertAdjacentHTML('beforeend', `
      <button class="settings-tab" data-tab="sprint-rituals"></button>
      <div id="project-settings-tab-sprint-rituals" class="settings-tab-content hidden"></div>
    `);
    api.getRituals.mockResolvedValue([{ id: 'r1', name: 'one' }]);
    await viewProjectSettings('proj-1', { tab: 'sprint-rituals' });
    await Promise.resolve();
    api.getRituals.mockClear();
    await viewProjectSettings('proj-2', { tab: 'sprint-rituals' });
    expect(api.getRituals).toHaveBeenCalledWith('proj-2');
  });
});

describe('switchProjectSettingsTab', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <button class="settings-tab active" data-tab="general"></button>
      <button class="settings-tab" data-tab="rules"></button>
      <button class="settings-tab" data-tab="sprint-rituals"></button>
      <button class="settings-tab" data-tab="close-rituals"></button>
      <button class="settings-tab" data-tab="claim-rituals"></button>
      <div id="project-settings-tab-general" class="settings-tab-content"></div>
      <div id="project-settings-tab-rules" class="settings-tab-content hidden"></div>
      <div id="project-settings-tab-sprint-rituals" class="settings-tab-content hidden"></div>
      <div id="project-settings-tab-close-rituals" class="settings-tab-content hidden"></div>
      <div id="project-settings-tab-claim-rituals" class="settings-tab-content hidden"></div>
      <div id="ps-sprint-rituals-list"></div>
      <div id="ps-close-rituals-list"></div>
      <div id="ps-claim-rituals-list"></div>
    `;
  });

  it('keeps the entry\'s recorded project when it rewrites the address (PR #706 review M1)', () => {
    delete window.history.replaceState;
    setCurrentSettingsProjectId('proj-1');
    history.replaceState({ view: 'project-settings', settingsProjectId: 'proj-1', tab: 'general', project: null }, '', '/projects/proj-1/settings');
    switchProjectSettingsTab('rules');
    expect(history.state).toEqual({ view: 'project-settings', settingsProjectId: 'proj-1', tab: 'rules', project: null });
    expect(window.location.search).toBe('?tab=rules');
    setCurrentSettingsProjectId(null);
    history.replaceState(null, '', '/');
  });

  it('activates the selected tab', () => {
    switchProjectSettingsTab('rules');
    expect(document.querySelector('[data-tab="rules"]').classList.contains('active')).toBe(true);
    expect(document.querySelector('[data-tab="general"]').classList.contains('active')).toBe(false);
  });

  it('shows the selected tab content', () => {
    switchProjectSettingsTab('rules');
    expect(document.getElementById('project-settings-tab-rules').classList.contains('hidden')).toBe(false);
    expect(document.getElementById('project-settings-tab-general').classList.contains('hidden')).toBe(true);
  });

  it('defaults to general tab for invalid tab name', () => {
    switchProjectSettingsTab('invalid');
    expect(document.querySelector('[data-tab="general"]').classList.contains('active')).toBe(true);
    expect(document.getElementById('project-settings-tab-general').classList.contains('hidden')).toBe(false);
  });

  it('activates sprint rituals tab', () => {
    switchProjectSettingsTab('sprint-rituals');
    expect(document.querySelector('[data-tab="sprint-rituals"]').classList.contains('active')).toBe(true);
    expect(document.getElementById('project-settings-tab-sprint-rituals').classList.contains('hidden')).toBe(false);
  });

  it('activates close rituals tab', () => {
    switchProjectSettingsTab('close-rituals');
    expect(document.querySelector('[data-tab="close-rituals"]').classList.contains('active')).toBe(true);
    expect(document.getElementById('project-settings-tab-close-rituals').classList.contains('hidden')).toBe(false);
  });

  it('activates claim rituals tab', () => {
    switchProjectSettingsTab('claim-rituals');
    expect(document.querySelector('[data-tab="claim-rituals"]').classList.contains('active')).toBe(true);
    expect(document.getElementById('project-settings-tab-claim-rituals').classList.contains('hidden')).toBe(false);
  });
});

describe('saveProjectSettingsGeneral', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="view hidden" id="project-settings-view">
        <h2 id="project-settings-title">Old Settings</h2>
        <input id="ps-name" value="New Name">
        <input id="ps-key" disabled>
        <textarea id="ps-description">New desc</textarea>
        <input type="color" id="ps-color" value="#00ff00">
        <select id="ps-estimate-scale"></select>
        <input type="number" id="ps-default-sprint-budget">
        <select id="ps-unestimated-handling"></select>
        <input type="checkbox" id="ps-human-rituals-required">
        <input type="checkbox" id="ps-require-estimate-on-claim">
        <button class="settings-tab active" data-tab="general"></button>
        <button class="settings-tab" data-tab="rules"></button>
        <div id="project-settings-tab-general" class="settings-tab-content"></div>
        <div id="project-settings-tab-rules" class="settings-tab-content hidden"></div>
      </div>
      <div id="projects-list"></div>
      <select id="project-switcher"></select>
    `;
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
    window.history.pushState = vi.fn();
    setProjects([{ id: 'proj-1', name: 'Old', key: 'OLD' }]);
  });

  afterEach(() => {
    setCurrentTeam(null);
    setProjects([]);
  });

  it('validates that name is required', async () => {
    await viewProjectSettings('proj-1');
    document.getElementById('ps-name').value = '   ';
    await saveProjectSettingsGeneral();
    expect(api.updateProject).not.toHaveBeenCalled();
  });

  it('sends correct data to API', async () => {
    api.updateProject.mockResolvedValue({});
    api.getProjects.mockResolvedValue([{ id: 'proj-1', name: 'New Name', key: 'OLD' }]);
    await viewProjectSettings('proj-1');
    document.getElementById('ps-name').value = 'New Name';
    document.getElementById('ps-description').value = 'New desc';
    document.getElementById('ps-color').value = '#00ff00';
    await saveProjectSettingsGeneral();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', {
      name: 'New Name',
      description: 'New desc',
      color: '#00ff00',
    });
  });
});

describe('clearProjectSettingsState', () => {
  it('clears state without error', () => {
    expect(() => clearProjectSettingsState()).not.toThrow();
  });
});

// CHT-1226 PR #212 review: rituals-view.js detects failure via the return
// value (this function swallows API errors internally — toast, no rethrow),
// so the boolean contract is load-bearing.
describe('loadProjectSettingsRituals return contract', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="rituals-sprint-list"></div>
      <div id="rituals-close-list"></div>
      <div id="rituals-claim-list"></div>
    `;
  });

  afterEach(() => {
    clearProjectSettingsState();
  });

  it('returns true on success', async () => {
    setCurrentSettingsProjectId('p1');
    api.getRituals.mockResolvedValue([]);
    await expect(loadProjectSettingsRituals()).resolves.toBe(true);
  });

  it('returns false on API failure (error is swallowed into a toast)', async () => {
    setCurrentSettingsProjectId('p1');
    api.getRituals.mockRejectedValue(new Error('boom'));
    await expect(loadProjectSettingsRituals()).resolves.toBe(false);
  });

  it('returns false when no settings project is set', async () => {
    await expect(loadProjectSettingsRituals()).resolves.toBe(false);
  });
});

describe('showCreateProjectRitualModal', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="view hidden" id="project-settings-view">
        <h2 id="project-settings-title">Settings</h2>
        <input id="ps-name" value="">
        <input id="ps-key" disabled>
        <textarea id="ps-description"></textarea>
        <input type="color" id="ps-color" value="#6366f1">
        <select id="ps-estimate-scale"></select>
        <input type="number" id="ps-default-sprint-budget">
        <select id="ps-unestimated-handling"></select>
        <input type="checkbox" id="ps-human-rituals-required">
        <input type="checkbox" id="ps-require-estimate-on-claim">
        <button class="settings-tab active" data-tab="general"></button>
        <button class="settings-tab" data-tab="rules"></button>
        <div id="project-settings-tab-general" class="settings-tab-content"></div>
        <div id="project-settings-tab-rules" class="settings-tab-content hidden"></div>
      </div>
      <div id="projects-list"></div>
      <select id="project-switcher"></select>
      <h3 id="modal-title"></h3>
      <div id="modal-content"></div>
    `;
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
    window.history.pushState = vi.fn();
    setProjects([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
  });

  afterEach(() => {
    setCurrentTeam(null);
    setProjects([]);
  });

  it('does nothing if no project is selected', () => {
    showCreateProjectRitualModal('every_sprint');
    expect(document.getElementById('modal-title').textContent).toBe('');
  });

  it('shows modal with preset trigger for sprint', async () => {
    api.getProjects.mockResolvedValue([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
    await viewProjectSettings('proj-1');
    showCreateProjectRitualModal('every_sprint');
    expect(document.getElementById('modal-title').textContent).toBe('Create Ritual');
    const content = document.getElementById('modal-content').innerHTML;
    expect(content).toContain('value="every_sprint" selected');
  });

  it('shows modal with preset trigger for ticket_close', async () => {
    api.getProjects.mockResolvedValue([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
    await viewProjectSettings('proj-1');
    showCreateProjectRitualModal('ticket_close');
    const content = document.getElementById('modal-content').innerHTML;
    expect(content).toContain('value="ticket_close" selected');
  });

  it('shows modal with preset trigger for ticket_claim', async () => {
    api.getProjects.mockResolvedValue([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
    await viewProjectSettings('proj-1');
    showCreateProjectRitualModal('ticket_claim');
    const content = document.getElementById('modal-content').innerHTML;
    expect(content).toContain('value="ticket_claim" selected');
  });
});

describe('handleCreateProjectRitual', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="view hidden" id="project-settings-view">
        <h2 id="project-settings-title">Settings</h2>
        <input id="ps-name" value="">
        <input id="ps-key" disabled>
        <textarea id="ps-description"></textarea>
        <input type="color" id="ps-color" value="#6366f1">
        <select id="ps-estimate-scale"></select>
        <input type="number" id="ps-default-sprint-budget">
        <select id="ps-unestimated-handling"></select>
        <input type="checkbox" id="ps-human-rituals-required">
        <input type="checkbox" id="ps-require-estimate-on-claim">
        <button class="settings-tab active" data-tab="general"></button>
        <div id="project-settings-tab-general" class="settings-tab-content"></div>
      </div>
      <div id="projects-list"></div>
      <select id="project-switcher"></select>
      <h3 id="modal-title"></h3>
      <div id="modal-content"></div>
      <div id="ps-sprint-rituals-list"></div>
      <div id="ps-close-rituals-list"></div>
      <div id="ps-claim-rituals-list"></div>
    `;
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
    window.history.pushState = vi.fn();
    setProjects([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
  });

  afterEach(() => {
    setCurrentTeam(null);
    setProjects([]);
  });

  it('creates ritual and reloads list', async () => {
    api.getProjects.mockResolvedValue([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
    api.createRitual.mockResolvedValue({ id: 'ritual-1' });
    api.getRituals.mockResolvedValue([]);
    api.getRitualGroups = vi.fn().mockResolvedValue([]);

    await viewProjectSettings('proj-1');
    await showCreateProjectRitualModal('every_sprint');

    document.getElementById('ritual-name').value = 'test-ritual';
    document.getElementById('ritual-prompt').value = 'Did you test?';
    document.getElementById('ritual-trigger').value = 'every_sprint';
    document.getElementById('ritual-mode').value = 'auto';

    const event = { preventDefault: vi.fn() };
    await handleCreateProjectRitual(event);

    expect(event.preventDefault).toHaveBeenCalled();
    expect(api.createRitual).toHaveBeenCalledWith('proj-1', {
      name: 'test-ritual',
      prompt: 'Did you test?',
      trigger: 'every_sprint',
      approval_mode: 'auto',
      note_required: true,
      claim_before_approval: false,
      owner_review: null,
      artifact: null,
      conditions: null,
    });
  });
});

describe('showEditProjectRitualModal', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="view hidden" id="project-settings-view">
        <h2 id="project-settings-title">Settings</h2>
        <input id="ps-name" value="">
        <input id="ps-key" disabled>
        <textarea id="ps-description"></textarea>
        <input type="color" id="ps-color" value="#6366f1">
        <select id="ps-estimate-scale"></select>
        <input type="number" id="ps-default-sprint-budget">
        <select id="ps-unestimated-handling"></select>
        <input type="checkbox" id="ps-human-rituals-required">
        <input type="checkbox" id="ps-require-estimate-on-claim">
        <button class="settings-tab active" data-tab="general"></button>
        <div id="project-settings-tab-general" class="settings-tab-content"></div>
      </div>
      <div id="projects-list"></div>
      <select id="project-switcher"></select>
      <h3 id="modal-title"></h3>
      <div id="modal-content"></div>
      <div id="ps-sprint-rituals-list"></div>
      <div id="ps-close-rituals-list"></div>
      <div id="ps-claim-rituals-list"></div>
    `;
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
    window.history.pushState = vi.fn();
    setProjects([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
  });

  afterEach(() => {
    setCurrentTeam(null);
    setProjects([]);
  });

  it('does nothing if ritual not found', async () => {
    api.getProjects.mockResolvedValue([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
    api.getRituals.mockResolvedValue([]);

    await viewProjectSettings('proj-1');
    switchProjectSettingsTab('sprint-rituals');
    await new Promise((r) => setTimeout(r, 0)); // Wait for ritual load

    showEditProjectRitualModal('unknown');
    expect(document.getElementById('modal-title').textContent).toBe('');
  });

  it('shows modal with ritual data', async () => {
    api.getProjects.mockResolvedValue([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
    api.getRituals.mockResolvedValue([
      { id: 'ritual-1', name: 'test-ritual', prompt: 'Did you test?', trigger: 'every_sprint', approval_mode: 'auto' },
    ]);
    api.getRitualGroups = vi.fn().mockResolvedValue([]);

    await viewProjectSettings('proj-1');
    switchProjectSettingsTab('sprint-rituals');
    await new Promise((r) => setTimeout(r, 0)); // Wait for ritual load

    await showEditProjectRitualModal('ritual-1');
    expect(document.getElementById('modal-title').textContent).toBe('Edit Ritual');
    const content = document.getElementById('modal-content').innerHTML;
    expect(content).toContain('test-ritual');
    expect(content).toContain('Did you test?');
  });

  it('sends "let work start before a person approves" only where it means something', async () => {
    api.getProjects.mockResolvedValue([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
    api.getRituals.mockResolvedValue([
      { id: 'r-1', name: 'design', prompt: 'Written?', trigger: 'ticket_claim', approval_mode: 'review', claim_before_approval: true },
    ]);
    api.getRitualGroups = vi.fn().mockResolvedValue([]);
    api.updateRitual = vi.fn().mockResolvedValue({});

    await viewProjectSettings('proj-1');
    await loadProjectSettingsRituals();
    expect(document.getElementById('ps-claim-rituals-list').textContent).toContain('work can start before a person approves');

    const save = async () => {
      await handleUpdateProjectRitual({ preventDefault() {} }, 'r-1');
      return api.updateRitual.mock.lastCall[1].claim_before_approval;
    };
    await showEditProjectRitualModal('r-1');
    expect(document.getElementById('ritual-claim-before').checked).toBe(true);
    expect(await save()).toBe(true);
    await showEditProjectRitualModal('r-1');
    document.getElementById('ritual-mode').value = 'gate';
    expect(await save()).toBe(false);
    await showEditProjectRitualModal('r-1');
    document.getElementById('ritual-claim-before').checked = false;
    expect(await save()).toBe(false);
  });

  it('lets an owner approve only on a ticket ritual in review mode (CHT-2456)', async () => {
    api.getProjects.mockResolvedValue([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
    api.getRituals.mockResolvedValue([
      { id: 'r-1', name: 'seen', prompt: 'Seen?', trigger: 'ticket_close', approval_mode: 'review', owner_review: 'pass' },
    ]);
    api.getRitualGroups = vi.fn().mockResolvedValue([]);
    api.updateRitual = vi.fn().mockResolvedValue({});

    await viewProjectSettings('proj-1');
    await loadProjectSettingsRituals();
    expect(document.getElementById('ps-close-rituals-list').textContent).toContain('owners can approve, passes if nobody can');

    const save = async () => {
      await handleUpdateProjectRitual({ preventDefault() {} }, 'r-1');
      return api.updateRitual.mock.lastCall[1].owner_review;
    };
    await showEditProjectRitualModal('r-1');
    expect(document.getElementById('ritual-owner-review-group').classList.contains('hidden')).toBe(false);
    expect(await save()).toBe('pass');
    await showEditProjectRitualModal('r-1');
    document.getElementById('ritual-owner-review').value = '';
    expect(await save()).toBe(null);
    await showEditProjectRitualModal('r-1');
    document.getElementById('ritual-mode').value = 'gate';
    toggleRitualConditions();
    expect(document.getElementById('ritual-owner-review-group').classList.contains('hidden')).toBe(true);
    expect(await save()).toBe(null);
  });

  it('shows that option only on a claim ritual a person reviews (CHT-2437)', async () => {
    api.getProjects.mockResolvedValue([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
    api.getRituals.mockResolvedValue([
      { id: 'r-1', name: 'design', prompt: 'Written?', trigger: 'ticket_claim', approval_mode: 'review' },
      { id: 'r-2', name: 'tests', prompt: 'Run?', trigger: 'ticket_close', approval_mode: 'review' },
    ]);
    api.getRitualGroups = vi.fn().mockResolvedValue([]);
    await viewProjectSettings('proj-1');
    await loadProjectSettingsRituals();
    const shown = () => !document.getElementById('ritual-claim-before-group').classList.contains('hidden');
    const choose = (id, value) => {
      const select = document.getElementById(id);
      select.value = value;
      expect(select.dataset.action).toBe('toggle-ritual-conditions');
      toggleRitualConditions();
    };

    await showEditProjectRitualModal('r-2');
    expect(shown()).toBe(false);
    await showEditProjectRitualModal('r-1');
    expect(shown()).toBe(true);
    choose('ritual-mode', 'auto');
    expect(shown()).toBe(false);
    choose('ritual-mode', 'review');
    expect(shown()).toBe(true);
    choose('ritual-trigger', 'ticket_close');
    expect(shown()).toBe(false);

    await showCreateProjectRitualModal('ticket_claim');
    expect(shown()).toBe(false);
    choose('ritual-mode', 'review');
    expect(shown()).toBe(true);
    document.getElementById('ritual-claim-before').checked = true;
    choose('ritual-trigger', 'ticket_close');
    expect(shown()).toBe(false);
    choose('ritual-trigger', 'ticket_claim');
    expect(shown()).toBe(true);
    expect(document.getElementById('ritual-claim-before').checked).toBe(true);
  });
});

describe('deleteProjectRitual', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="view hidden" id="project-settings-view">
        <h2 id="project-settings-title">Settings</h2>
        <input id="ps-name" value="">
        <input id="ps-key" disabled>
        <textarea id="ps-description"></textarea>
        <input type="color" id="ps-color" value="#6366f1">
        <select id="ps-estimate-scale"></select>
        <input type="number" id="ps-default-sprint-budget">
        <select id="ps-unestimated-handling"></select>
        <input type="checkbox" id="ps-human-rituals-required">
        <input type="checkbox" id="ps-require-estimate-on-claim">
        <button class="settings-tab active" data-tab="general"></button>
        <div id="project-settings-tab-general" class="settings-tab-content"></div>
      </div>
      <div id="projects-list"></div>
      <select id="project-switcher"></select>
      <div id="ps-sprint-rituals-list"></div>
      <div id="ps-close-rituals-list"></div>
      <div id="ps-claim-rituals-list"></div>
    `;
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
    window.history.pushState = vi.fn();
    window.confirm = vi.fn(() => true);
    setProjects([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
  });

  afterEach(() => {
    setCurrentTeam(null);
    delete window.confirm;
    setProjects([]);
  });

  it('does nothing if user cancels', async () => {
    window.confirm = vi.fn(() => false);
    await deleteProjectRitual('ritual-1', 'test-ritual');
    expect(api.deleteRitual).not.toHaveBeenCalled();
  });

  it('deletes ritual and reloads list', async () => {
    api.getProjects.mockResolvedValue([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
    api.deleteRitual.mockResolvedValue({});
    api.getRituals.mockResolvedValue([]);

    await viewProjectSettings('proj-1');
    await deleteProjectRitual('ritual-1', 'test-ritual');

    expect(api.deleteRitual).toHaveBeenCalledWith('ritual-1');
  });
});

describe('ritual XSS prevention', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="view hidden" id="project-settings-view">
        <h2 id="project-settings-title">Settings</h2>
        <input id="ps-name" value="">
        <input id="ps-key" disabled>
        <textarea id="ps-description"></textarea>
        <input type="color" id="ps-color" value="#6366f1">
        <select id="ps-estimate-scale"></select>
        <input type="number" id="ps-default-sprint-budget">
        <select id="ps-unestimated-handling"></select>
        <input type="checkbox" id="ps-human-rituals-required">
        <input type="checkbox" id="ps-require-estimate-on-claim">
        <button class="settings-tab active" data-tab="general"></button>
        <button class="settings-tab" data-tab="sprint-rituals"></button>
        <div id="project-settings-tab-general" class="settings-tab-content"></div>
        <div id="project-settings-tab-sprint-rituals" class="settings-tab-content hidden"></div>
      </div>
      <div id="projects-list"></div>
      <select id="project-switcher"></select>
      <div id="ps-sprint-rituals-list"></div>
      <div id="ps-close-rituals-list"></div>
      <div id="ps-claim-rituals-list"></div>
    `;
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
    window.history.pushState = vi.fn();
    setProjects([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
    clearProjectSettingsState(); // Reset module state
  });

  afterEach(() => {
    setCurrentTeam(null);
    setProjects([]);
    clearProjectSettingsState();
  });

  it('escapes ritual name for XSS prevention', async () => {
    api.getProjects.mockResolvedValue([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
    api.getRituals.mockResolvedValue([{
      id: 'r1',
      name: '<script>alert("xss")</script>',
      prompt: 'Test prompt',
      trigger: 'every_sprint',
      approval_mode: 'auto',
    }]);

    await viewProjectSettings('proj-1');
    switchProjectSettingsTab('sprint-rituals');
    await new Promise((r) => setTimeout(r, 10)); // Wait for async ritual load

    const nameEl = document.querySelector('.ritual-item-name');
    expect(nameEl).not.toBeNull();
    // The textContent should be the raw script text (not executed)
    expect(nameEl.textContent).toBe('<script>alert("xss")</script>');
    // The innerHTML should have the entity-encoded version
    expect(nameEl.innerHTML).toBe('&lt;script&gt;alert("xss")&lt;/script&gt;');
  });

  it('escapes ritual prompt for XSS prevention', async () => {
    api.getProjects.mockResolvedValue([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
    api.getRituals.mockResolvedValue([{
      id: 'r1',
      name: 'test',
      prompt: '<img onerror="alert(1)" src="x">',
      trigger: 'every_sprint',
      approval_mode: 'auto',
    }]);

    await viewProjectSettings('proj-1');
    switchProjectSettingsTab('sprint-rituals');
    await new Promise((r) => setTimeout(r, 10));

    const promptEl = document.querySelector('.ritual-item-prompt');
    expect(promptEl).not.toBeNull();
    // The textContent should be the raw XSS attempt (not executed)
    expect(promptEl.textContent).toBe('<img onerror="alert(1)" src="x">');
    // innerHTML should have entity-encoded angle brackets
    expect(promptEl.innerHTML).toContain('&lt;img');
    expect(promptEl.innerHTML).not.toContain('<img');
  });

  it('ritual buttons are rendered with data attributes', async () => {
    api.getProjects.mockResolvedValue([{ id: 'proj-1', name: 'Test', key: 'TEST' }]);
    api.getRituals.mockResolvedValue([{
      id: 'r1',
      name: 'test-ritual',
      prompt: 'Test prompt',
      trigger: 'every_sprint',
      approval_mode: 'auto',
    }]);

    await viewProjectSettings('proj-1');
    switchProjectSettingsTab('sprint-rituals');
    await new Promise((r) => setTimeout(r, 10));

    const editBtn = document.querySelector('.ritual-item-actions button');
    expect(editBtn).not.toBeNull();
    expect(editBtn.dataset.action).toBe('edit-project-ritual');

    const deleteBtn = document.querySelector('.ritual-item-actions button.btn-danger');
    expect(deleteBtn).not.toBeNull();
    expect(deleteBtn.dataset.ritualId).toBe('r1');
    expect(deleteBtn.dataset.ritualName).toBe('test-ritual');
  });
});


describe('isOutOfScale', () => {
  it('never flags a zero-point estimate or an unset one (CHT-1406)', async () => {
    const { isOutOfScale } = await import('./projects.js');
    expect(isOutOfScale(0, 'proj-1')).toBe(false);
    expect(isOutOfScale(null, 'proj-1')).toBe(false);
    expect(isOutOfScale(undefined, 'proj-1')).toBe(false);
  });
});

// CHT-1900: assignee/epic requirements and the default epic.
describe('project rules: epic and assignee knobs', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="view hidden" id="project-settings-view">
        <h2 id="project-settings-title"></h2>
        <input id="ps-name"><input id="ps-key"><textarea id="ps-description"></textarea>
        <input type="color" id="ps-color">
        <select id="ps-estimate-scale"><option value="fibonacci">f</option></select>
        <input type="number" id="ps-default-sprint-budget">
        <select id="ps-unestimated-handling"><option value="default_one_point">d</option></select>
        <input type="checkbox" id="ps-human-rituals-required">
        <input type="checkbox" id="ps-require-estimate-on-claim">
        <input type="checkbox" id="ps-require-assignee-on-claim">
        <input type="checkbox" id="ps-require-epic-on-close">
        <select id="ps-default-epic" disabled><option value="">None</option></select>
        <button class="settings-tab active" data-tab="general"></button>
        <div id="project-settings-tab-general" class="settings-tab-content"></div>
      </div>
      <div id="projects-list"></div>
      <select id="project-switcher"></select>
    `;
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
    window.history.pushState = vi.fn();
  });

  afterEach(() => {
    setCurrentTeam(null);
    setProjects([]);
    clearProjectSettingsState();
  });

  it('loads the knobs and offers open epics plus the current default', async () => {
    setProjects([{
      id: 'proj-1', name: 'P', key: 'P', require_epic_on_close: true,
      require_assignee_on_claim: false, default_epic_id: 'e-closed',
    }]);
    api.getIssues.mockResolvedValue([
      { id: 'e-open', identifier: 'P-1', title: 'Open goal', status: 'in_progress' },
      { id: 'e-done', identifier: 'P-2', title: 'Old goal', status: 'done' },
      { id: 'e-closed', identifier: 'P-3', title: 'Current <b>', status: 'canceled' },
    ]);
    await viewProjectSettings('proj-1');
    await vi.waitFor(() => expect(document.getElementById('ps-default-epic').disabled).toBe(false));

    expect(document.getElementById('ps-require-epic-on-close').checked).toBe(true);
    expect(document.getElementById('ps-require-assignee-on-claim').checked).toBe(false);
    const select = document.getElementById('ps-default-epic');
    expect([...select.options].map(o => o.value)).toEqual(['', 'e-open', 'e-closed']);
    expect(select.value).toBe('e-closed');
    expect(select.innerHTML).not.toContain('<b>');
    expect(api.getIssues).toHaveBeenCalledWith(expect.objectContaining({ project_id: 'proj-1', issue_type: 'epic' }));
  });

  it('saves the knobs and the chosen default epic', async () => {
    setProjects([{ id: 'proj-1', name: 'P', key: 'P' }]);
    api.getIssues.mockResolvedValue([{ id: 'e-open', identifier: 'P-1', title: 'Goal', status: 'todo' }]);
    api.updateProject.mockResolvedValue({});
    api.getProjects.mockResolvedValue([]);
    await viewProjectSettings('proj-1');
    await vi.waitFor(() => expect(document.getElementById('ps-default-epic').disabled).toBe(false));

    document.getElementById('ps-require-epic-on-close').checked = true;
    document.getElementById('ps-require-assignee-on-claim').checked = true;
    document.getElementById('ps-default-epic').value = 'e-open';
    await saveProjectSettingsRules();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', expect.objectContaining({
      require_epic_on_close: true,
      require_assignee_on_claim: true,
      default_epic_id: 'e-open',
    }));
  });

  it('keeps a current default the epic list did not return', async () => {
    setProjects([{ id: 'proj-1', name: 'P', key: 'P', default_epic_id: 'gone' }]);
    api.getIssues.mockResolvedValue([]);
    await viewProjectSettings('proj-1');
    await vi.waitFor(() => expect(document.getElementById('ps-default-epic').disabled).toBe(false));
    expect(document.getElementById('ps-default-epic').value).toBe('gone');
  });

  it('leaves the default epic alone when the epics failed to load', async () => {
    setProjects([{ id: 'proj-1', name: 'P', key: 'P', default_epic_id: 'e-1' }]);
    api.getIssues.mockRejectedValue(new Error('boom'));
    api.updateProject.mockResolvedValue({});
    api.getProjects.mockResolvedValue([]);
    await viewProjectSettings('proj-1');
    document.getElementById('ps-require-epic-on-close').checked = true;
    await saveProjectSettingsRules();
    expect(api.updateProject.mock.calls[0][1]).not.toHaveProperty('default_epic_id');
  });
});

// CHT-1940: a save sends only what the person changed since the form loaded.
describe('project settings send only changed fields (CHT-1940)', () => {
  const loadedProject = {
    id: 'proj-1', name: 'Alpha', key: 'ENG', description: 'Desc', color: '#112233',
    estimate_scale: 'fibonacci', default_sprint_budget: 20, unestimated_handling: 'default_one_point',
    human_rituals_required: true, require_estimate_on_claim: false,
    require_assignee_on_claim: false, require_epic_on_close: true, default_epic_id: 'e-1',
  };

  beforeEach(() => {
    document.body.innerHTML = `
      <div class="view hidden" id="project-settings-view">
        <h2 id="project-settings-title"></h2>
        <input id="ps-name"><input id="ps-key"><textarea id="ps-description"></textarea>
        <input type="color" id="ps-color">
        <select id="ps-estimate-scale"><option value="fibonacci">f</option><option value="linear">l</option></select>
        <input type="number" id="ps-default-sprint-budget">
        <select id="ps-unestimated-handling"><option value="default_one_point">d</option></select>
        <select id="ps-ready-statuses"><option value="backlog_and_todo">b</option><option value="todo">t</option></select>
        <input type="hidden" id="ps-never-ready-labels" value="[]"><div id="ps-never-ready-labels-list"></div><select id="ps-never-ready-labels-add"></select>
        <input type="checkbox" id="ps-human-rituals-required">
        <input type="checkbox" id="ps-require-estimate-on-claim">
        <input type="checkbox" id="ps-require-assignee-on-claim">
        <input type="checkbox" id="ps-require-epic-on-close">
        <select id="ps-default-epic" disabled><option value="">None</option></select>
        <button class="settings-tab active" data-tab="general"></button>
        <div id="project-settings-tab-general" class="settings-tab-content"></div>
      </div>
      <div id="projects-list"></div>
      <select id="project-switcher"></select>
    `;
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
    window.history.pushState = vi.fn();
    setProjects([{ ...loadedProject }]);
    api.getIssues.mockResolvedValue([
      { id: 'e-1', identifier: 'ENG-1', title: 'Goal', status: 'todo' },
      { id: 'e-2', identifier: 'ENG-2', title: 'Other', status: 'todo' },
    ]);
    api.updateProject.mockResolvedValue({});
    api.getProject.mockReset();
    api.getProject.mockResolvedValue({ ...loadedProject });
  });

  afterEach(() => {
    setCurrentTeam(null);
    setProjects([]);
    clearProjectSettingsState();
  });

  async function openSettings() {
    await viewProjectSettings('proj-1');
    await vi.waitFor(() => expect(document.getElementById('ps-default-epic').disabled).toBe(false));
  }

  it('an untouched rules form sends nothing', async () => {
    await openSettings();
    await saveProjectSettingsRules();
    expect(api.updateProject).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith('No changes to save', 'info');
  });

  it('loads and saves what counts as ready (CHT-2357)', async () => {
    const chosen = { ...loadedProject, ready_statuses: 'todo' };
    await openSettings();
    // A project from a server without the setting shows the default.
    expect(document.getElementById('ps-ready-statuses').value).toBe('backlog_and_todo');
    api.updateProject.mockResolvedValue(chosen);
    api.getProjects.mockResolvedValue([chosen]);
    document.getElementById('ps-ready-statuses').value = 'todo';
    await saveProjectSettingsRules();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', { ready_statuses: 'todo' });
    expect(document.getElementById('ps-ready-statuses').value).toBe('todo');
  });

  it('loads and saves the labels never ready as a list (CHT-2150)', async () => {
    const chosen = { ...loadedProject, never_ready_labels: ['ideas'] };
    await openSettings();
    const field = document.getElementById('ps-never-ready-labels');
    expect(field.value).toBe('[]');
    api.updateProject.mockResolvedValue(chosen);
    api.getProjects.mockResolvedValue([chosen]);
    field.value = '["ideas"]';
    await saveProjectSettingsRules();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', { never_ready_labels: ['ideas'] });
    expect(field.value).toBe('["ideas"]');
    api.updateProject.mockClear();
    await saveProjectSettingsRules();
    expect(api.updateProject).not.toHaveBeenCalled();
  });

  it('an untouched general form sends nothing', async () => {
    await openSettings();
    await saveProjectSettingsGeneral();
    expect(api.updateProject).not.toHaveBeenCalled();
  });

  it('the rules PATCH carries only the changed fields', async () => {
    api.getProjects.mockResolvedValue([{ ...loadedProject }]);
    await openSettings();
    document.getElementById('ps-require-estimate-on-claim').checked = true;
    document.getElementById('ps-default-sprint-budget').value = '30';
    await saveProjectSettingsRules();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', {
      require_estimate_on_claim: true,
      default_sprint_budget: 30,
    });
  });

  it('clearing the budget sends null (unlimited), and an unchanged budget is not sent', async () => {
    api.getProjects.mockResolvedValue([{ ...loadedProject }]);
    await openSettings();
    document.getElementById('ps-default-sprint-budget').value = '';
    await saveProjectSettingsRules();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', { default_sprint_budget: null });
    // Saved: a second save has nothing left to send.
    api.updateProject.mockClear();
    await saveProjectSettingsRules();
    expect(api.updateProject).not.toHaveBeenCalled();
  });

  it('a stale form does not revert a field changed elsewhere', async () => {
    await openSettings();
    // Someone else turns off require_epic_on_close and changes the default
    // epic meanwhile; this page still shows the old values.
    api.getProjects.mockResolvedValue([{
      ...loadedProject, require_epic_on_close: false, default_epic_id: 'e-2',
    }]);
    document.getElementById('ps-estimate-scale').value = 'linear';
    await saveProjectSettingsRules();
    const body = api.updateProject.mock.calls[0][1];
    expect(body).toEqual({ estimate_scale: 'linear' });
    expect(body).not.toHaveProperty('require_epic_on_close');
    expect(body).not.toHaveProperty('default_epic_id');
  });

  it('the general PATCH carries only the changed fields', async () => {
    api.getProjects.mockResolvedValue([{ ...loadedProject, name: 'Beta' }]);
    await openSettings();
    document.getElementById('ps-name').value = 'Beta';
    await saveProjectSettingsGeneral();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', { name: 'Beta' });
  });

  it('after a save the page shows the server state and takes it as loaded', async () => {
    await openSettings();
    // Meanwhile someone renamed the project and turned require_epic_on_close off.
    const server = { ...loadedProject, name: 'Engineering', require_epic_on_close: false, require_estimate_on_claim: true };
    api.updateProject.mockResolvedValue(server);
    api.getProjects.mockResolvedValue([server]);
    document.getElementById('ps-require-estimate-on-claim').checked = true;
    await saveProjectSettingsRules();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', { require_estimate_on_claim: true });

    expect(document.getElementById('project-settings-title').textContent).toBe('Engineering Settings');
    expect(document.getElementById('ps-name').value).toBe('Engineering');
    expect(document.getElementById('ps-require-epic-on-close').checked).toBe(false);
    expect(document.getElementById('ps-require-estimate-on-claim').checked).toBe(true);
    await vi.waitFor(() => expect(document.getElementById('ps-default-epic').disabled).toBe(false));
    expect(document.getElementById('ps-default-epic').value).toBe('e-1');

    // The server state is now what the forms loaded with.
    api.updateProject.mockClear();
    await saveProjectSettingsRules();
    await saveProjectSettingsGeneral();
    expect(api.updateProject).not.toHaveBeenCalled();
  });

  it('an unsaved edit on the other tab survives a save', async () => {
    await openSettings();
    const server = { ...loadedProject, description: 'Changed elsewhere', estimate_scale: 'linear' };
    api.updateProject.mockResolvedValue(server);
    api.getProjects.mockResolvedValue([server]);
    document.getElementById('ps-description').value = 'My unsaved text';
    document.getElementById('ps-estimate-scale').value = 'linear';
    await saveProjectSettingsRules();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', { estimate_scale: 'linear' });
    expect(document.getElementById('ps-description').value).toBe('My unsaved text');

    // It is still an edit, measured against the server's value.
    api.updateProject.mockClear();
    api.updateProject.mockResolvedValue({ ...server, description: 'My unsaved text' });
    await saveProjectSettingsGeneral();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', { description: 'My unsaved text' });
  });

  it('a refused default epic lists the epics again and keeps the other edits', async () => {
    await openSettings();
    document.getElementById('ps-default-epic').value = 'e-2';
    document.getElementById('ps-require-assignee-on-claim').checked = true;
    const refused = Object.assign(new Error('Default epic must be an open epic in this project'), { status: 400 });
    api.updateProject.mockRejectedValue(refused);
    // e-2 closed meanwhile.
    api.getIssues.mockResolvedValue([
      { id: 'e-1', identifier: 'ENG-1', title: 'Goal', status: 'todo' },
      { id: 'e-2', identifier: 'ENG-2', title: 'Other', status: 'done' },
    ]);
    api.getProject.mockResolvedValue({ ...loadedProject });
    await saveProjectSettingsRules();

    expect(showApiError).toHaveBeenCalledWith('save settings', refused);
    const select = document.getElementById('ps-default-epic');
    expect(select.disabled).toBe(false);
    expect([...select.options].map(o => o.value)).toEqual(['', 'e-1']);
    expect(select.value).toBe('e-1');
    expect(document.getElementById('ps-require-assignee-on-claim').checked).toBe(true);

    // Saving again sends the remaining edit, not the epic.
    api.updateProject.mockReset();
    api.updateProject.mockResolvedValue({ ...loadedProject, require_assignee_on_claim: true });
    await saveProjectSettingsRules();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', { require_assignee_on_claim: true });
  });

  it('measures edits against the server, not the cached project list (review 2)', async () => {
    // The cached list says require_epic_on_close is on; the server says off.
    api.getProject.mockResolvedValue({ ...loadedProject, require_epic_on_close: false, name: 'Engineering' });
    await openSettings();
    await vi.waitFor(() => expect(document.getElementById('ps-require-epic-on-close').checked).toBe(false));
    expect(document.getElementById('project-settings-title').textContent).toBe('Engineering Settings');
    document.getElementById('ps-require-epic-on-close').checked = true;
    await saveProjectSettingsRules();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', { require_epic_on_close: true });
  });

  it('a save made before the server read lands waits for it', async () => {
    let answer;
    api.getProject.mockReturnValue(new Promise((r) => { answer = r; }));
    await openSettings();
    document.getElementById('ps-require-epic-on-close').checked = false;
    const saving = saveProjectSettingsRules();
    expect(api.updateProject).not.toHaveBeenCalled();
    answer({ ...loadedProject, require_epic_on_close: false });
    await saving;
    // The server already has it off: nothing to send.
    expect(api.updateProject).not.toHaveBeenCalled();
  });

  it('"No changes" first checks the page against the server (review 2)', async () => {
    await openSettings();
    // Changed on the server after the page loaded.
    api.getProject.mockResolvedValue({ ...loadedProject, require_epic_on_close: false });
    await saveProjectSettingsRules();
    expect(api.updateProject).not.toHaveBeenCalled();
    expect(document.getElementById('ps-require-epic-on-close').checked).toBe(false);
    expect(showToast).toHaveBeenCalledWith(expect.stringContaining('changed since the page loaded'), 'info');

    showToast.mockClear();
    await saveProjectSettingsRules();
    expect(showToast).toHaveBeenCalledWith('No changes to save', 'info');
  });

  it('keeps the epic choice when a save fails for another reason (review 5)', async () => {
    await openSettings();
    document.getElementById('ps-default-epic').value = 'e-2';
    api.updateProject.mockRejectedValue(Object.assign(new Error('Settings changed'), { status: 409 }));
    api.getIssues.mockClear();
    await saveProjectSettingsRules();
    expect(api.getIssues).not.toHaveBeenCalled();
    expect(document.getElementById('ps-default-epic').value).toBe('e-2');
  });

  it('does not refill the epic list from the cached project when the re-read fails (review 5)', async () => {
    await openSettings();
    document.getElementById('ps-default-epic').value = 'e-2';
    api.updateProject.mockRejectedValue(Object.assign(
      new Error('Default epic must be an open epic in this project'), { status: 400 },
    ));
    api.getProject.mockRejectedValue(new Error('offline'));
    api.getIssues.mockClear();
    await saveProjectSettingsRules();
    expect(api.getIssues).not.toHaveBeenCalled();
    expect(document.getElementById('ps-default-epic').value).toBe('e-2');
  });

  it('keeps typing made while the save was in flight (review 6)', async () => {
    await openSettings();
    let answer;
    api.updateProject.mockReturnValue(new Promise((r) => { answer = r; }));
    document.getElementById('ps-description').value = 'First';
    const saving = saveProjectSettingsGeneral();
    await vi.waitFor(() => expect(api.updateProject).toHaveBeenCalled());
    document.getElementById('ps-description').value = 'First, then more';
    answer({ ...loadedProject, description: 'First' });
    await saving;
    expect(document.getElementById('ps-description').value).toBe('First, then more');

    api.updateProject.mockReset();
    api.updateProject.mockResolvedValue({ ...loadedProject, description: 'First, then more' });
    await saveProjectSettingsGeneral();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', { description: 'First, then more' });
  });

  it('only the latest epic-list load fills the select (review 7)', async () => {
    const select = () => document.getElementById('ps-default-epic');
    let older;
    api.getIssues.mockReturnValueOnce(new Promise((r) => { older = r; }));
    api.getProject.mockResolvedValue({ ...loadedProject, default_epic_id: 'e-2' });
    await viewProjectSettings('proj-1');
    // The server read's load resolves first.
    await vi.waitFor(() => expect(select().disabled).toBe(false));
    expect(select().value).toBe('e-2');
    // The older (cached-list) load answers last, and is dropped.
    older([{ id: 'e-1', identifier: 'ENG-1', title: 'Goal', status: 'todo' }]);
    await new Promise((r) => setTimeout(r, 0));
    expect(select().value).toBe('e-2');
    expect([...select().options].map(o => o.value)).toContain('e-2');
  });

  it('removing a stored trailing space from the name is a change (review 8)', async () => {
    setProjects([{ ...loadedProject, name: 'Alpha ' }]);
    api.getProject.mockResolvedValue({ ...loadedProject, name: 'Alpha ' });
    await openSettings();
    document.getElementById('ps-name').value = 'Alpha';
    await saveProjectSettingsGeneral();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', { name: 'Alpha' });
  });

  it('a stored colour the input cannot show is neither sent untouched nor hides #000000 (review 8)', async () => {
    setProjects([{ ...loadedProject, color: 'red' }]);
    api.getProject.mockResolvedValue({ ...loadedProject, color: 'red' });
    await openSettings();
    await saveProjectSettingsGeneral();
    expect(api.updateProject).not.toHaveBeenCalled();

    const color = document.getElementById('ps-color');
    color.value = '#000000';
    color.dispatchEvent(new Event('input'));
    await saveProjectSettingsGeneral();
    expect(api.updateProject).toHaveBeenCalledWith('proj-1', { color: '#000000' });
  });

  it('changedSettings compares normalised values', async () => {
    const { changedSettings } = await import('./projects.js');
    expect(changedSettings({ a: 1, b: null, c: true }, { a: 1, b: null, c: false })).toEqual({ c: true });
    expect(changedSettings({ a: 1 }, {})).toEqual({ a: 1 });
    expect(changedSettings({ a: 1 }, null)).toEqual({ a: 1 });
  });
});

describe('adoptProjectFromHistory (CHT-1233)', () => {
  it('sets the project, switcher and saved project without rewriting the address or waking subscribers', async () => {
    const { subscribe } = await import('./state.js');
    document.body.innerHTML = '<select id="project-switcher"><option value="p-a">A</option><option value="p-b">B</option></select>';
    setCurrentProject('p-b');
    const seen = [];
    const unsubscribe = subscribe((key) => seen.push(key));
    const replace = vi.spyOn(history, 'replaceState');

    adoptProjectFromHistory('p-a');

    expect(getCurrentProject()).toBe('p-a');
    expect(document.getElementById('project-switcher').value).toBe('p-a');
    expect(getSavedProjectId()).toBe('p-a');
    expect(seen).not.toContain('currentProject');
    expect(replace).not.toHaveBeenCalled();
    expect(mockSyncAllNavHrefs).toHaveBeenCalled();
    replace.mockRestore();
    if (typeof unsubscribe === 'function') unsubscribe();
    document.body.innerHTML = '';
  });
});


describe('followDetailProject (CHT-2158)', () => {
  const switcher = () => document.getElementById('project-switcher');
  let seen;
  let unsubscribe;
  let replace;
  beforeEach(async () => {
    const { subscribe } = await import('./state.js');
    document.body.innerHTML = '<select id="project-switcher"><option value="">All</option><option value="p-a">A</option><option value="p-b">B</option></select>';
    setProjects([{ id: 'p-a', key: 'APP' }, { id: 'p-b', key: 'ENG' }]);
    // Earlier tests stub these as own properties: use the real ones.
    delete window.history.replaceState;
    delete window.history.pushState;
    seen = [];
    unsubscribe = subscribe((key) => seen.push(key));
    replace = vi.spyOn(history, 'replaceState');
  });
  afterEach(() => {
    replace.mockRestore();
    if (typeof unsubscribe === 'function') unsubscribe();
    setProjects([]);
    document.body.innerHTML = '';
  });

  it('moves the switcher from another project to the issue\'s, quietly', () => {
    setCurrentProject('p-b');
    seen.length = 0;
    replace.mockClear();
    mockSyncAllNavHrefs.mockClear();

    followDetailProject('p-a');

    expect(getCurrentProject()).toBe('p-a');
    expect(switcher().value).toBe('p-a');
    expect(getSavedProjectId()).toBe('p-a');
    // No list reload, and the issue's address gets no ?project=.
    expect(seen).not.toContain('currentProject');
    expect(replace).not.toHaveBeenCalled();
    // The sidebar links name the issue's project before any hover.
    expect(mockSyncAllNavHrefs).toHaveBeenCalled();
  });

  it('takes ?project= off a ticket\'s chat address too', () => {
    setCurrentProject('p-a');
    history.replaceState(null, '', '/issue/ENG-2/chat?project=APP');
    followDetailProject('p-b', { kind: 'issue', refs: ['ENG-2'] });
    expect(window.location.pathname + window.location.search).toBe('/issue/ENG-2/chat');
    history.replaceState(null, '', '/');
  });

  // A full load of /issue/ENG-2 with APP saved: boot wrote ?project=APP
  // onto the issue's address, which Issues and Home then kept.
  it('on a full load, takes the saved project off the issue\'s address', () => {
    setCurrentProject('p-a');
    history.replaceState({ keep: 1 }, '', '/issue/ENG-2?project=APP&comment=c1#c1');
    replace.mockClear();

    // As typed in the address: refs match case-insensitively.
    followDetailProject('p-b', { kind: 'issue', refs: ['eng-2', 'issue-uuid'] });

    expect(getCurrentProject()).toBe('p-b');
    expect(window.location.pathname + window.location.search + window.location.hash).toBe('/issue/ENG-2?comment=c1#c1');
    // The entry now records the issue's project, in the same rewrite (CHT-2161).
    expect(history.state).toEqual({ keep: 1, project: 'p-b' });
    expect(replace).toHaveBeenCalledTimes(1);
    // What Issues and Home build their links from now names the issue's project.
    expect(getProjectFromUrl()).toBe('p-b');
    expect(getSavedProjectId()).toBe('p-b');
  });

  it('does the same on an epic page', () => {
    setCurrentProject('p-b');
    history.replaceState(null, '', '/epic/APP-4?project=ENG');
    followDetailProject('p-a', { kind: 'epic', refs: ['APP-4'] });
    expect(window.location.pathname + window.location.search).toBe('/epic/APP-4');
    history.replaceState(null, '', '/');
  });

  // PR #703 review M1: only the shown page's own address is rewritten.
  it('never touches an address that is not the shown page\'s own', () => {
    const cases = [
      ['/issues?project=APP', { kind: 'issue', refs: ['ENG-2'] }],
      // j/k from APP-1: the previous issue's entry.
      ['/issue/APP-1?project=APP', { kind: 'issue', refs: ['ENG-2'] }],
      ['/epic/ENG-2?project=APP', { kind: 'issue', refs: ['ENG-2'] }],
      ['/issue/ENG-2/other?project=APP', { kind: 'issue', refs: ['ENG-2'] }],
      ['/issue/ENG-2?project=APP', {}],
    ];
    for (const [url, page] of cases) {
      setCurrentProject('p-a');
      history.replaceState(null, '', url);
      followDetailProject('p-b', page);
      expect(getCurrentProject()).toBe('p-b');
      expect(window.location.pathname + window.location.search).toBe(url);
    }
    history.replaceState(null, '', '/');
  });

  it('leaves All projects, the same project, and an unknown project alone', () => {
    chooseAllProjects();
    followDetailProject('p-a');
    expect(getCurrentProject()).toBeNull();

    setCurrentProject('p-b');
    seen.length = 0;
    followDetailProject('p-b');
    followDetailProject('p-gone');
    followDetailProject(null);
    expect(getCurrentProject()).toBe('p-b');
    expect(seen).toEqual([]);
  });
});

describe('each history entry records its project (CHT-2161)', () => {
  beforeEach(() => {
    // Earlier tests stub these as own properties: use the real ones.
    delete window.history.replaceState;
    delete window.history.pushState;
    document.body.innerHTML = '<select id="project-switcher"><option value="">All</option><option value="p-a">A</option><option value="p-b">B</option></select>';
    setProjects([{ id: 'p-a', key: 'APP' }, { id: 'p-b', key: 'ENG' }]);
    history.replaceState(null, '', '/');
  });
  afterEach(() => {
    delete window.history.pushState;
    setProjects([]);
    document.body.innerHTML = '';
    history.replaceState(null, '', '/');
  });

  it('a full load of an entry that recorded its project chooses it over the address and the saved one', () => {
    setCurrentProject('p-b'); // saves it
    setCurrentProject(null);
    history.replaceState({ view: 'board', project: 'p-a' }, '', '/board?project=ENG');
    _resetFirstProjectChoiceForTest();
    chooseCurrentProject();
    expect(getCurrentProject()).toBe('p-a');

    // All projects, too: and it is remembered.
    setCurrentProject(null);
    history.replaceState({ view: 'board', project: null }, '', '/board');
    _resetFirstProjectChoiceForTest();
    chooseCurrentProject();
    expect(getCurrentProject()).toBeNull();
    expect(getSavedProjectId()).toBeNull();

    // A project the team no longer has: the address, as before.
    setCurrentProject(null);
    history.replaceState({ view: 'board', project: 'p-gone' }, '', '/board?project=ENG');
    _resetFirstProjectChoiceForTest();
    chooseCurrentProject();
    expect(getCurrentProject()).toBe('p-b');
  });

  it('only the document\'s first choice takes the entry\'s record, not one after a team switch (PR #706 review I1)', () => {
    setCurrentProject('p-b');
    _resetFirstProjectChoiceForTest();
    chooseCurrentProject(); // boot: p-b is valid
    setCurrentProject(null);
    // An entry that says All (deliberately, elsewhere), then a team load.
    history.replaceState({ view: 'board', project: null }, '', '/board');
    chooseCurrentProject();
    expect(getCurrentProject()).toBe('p-b');
  });

  // The reviewer's repro: team A (p-a saved) -> team B, no projects ->
  // back to A. B's pages used to record null, read back as a chosen All.
  it('a team with no projects records no All, so going back keeps the saved project (PR #706 review I1)', () => {
    recordProjectsInHistory();
    setCurrentProject('p-a');
    history.replaceState({ view: 'board', project: 'p-a' }, '', '/board?project=APP');
    setProjects([]);
    chooseCurrentProject();
    expect(getCurrentProject()).toBeNull();
    history.pushState({ view: 'board' }, '', '/board');
    expect(history.state).toEqual({ view: 'board' });

    setProjects([{ id: 'p-a', key: 'APP' }, { id: 'p-b', key: 'ENG' }]);
    _resetFirstProjectChoiceForTest(); // even as a first choice
    chooseCurrentProject();
    expect(getCurrentProject()).toBe('p-a');
    expect(getSavedProjectId()).toBe('p-a');
  });

  it('a null set while projects load is not recorded as All projects', () => {
    setCurrentProject('p-a');
    history.replaceState({ view: 'board', project: 'p-a' }, '', '/board');
    setCurrentProject(null);
    expect(history.state).toEqual({ view: 'board', project: 'p-a' });
  });

  it('withEntryProject adds the project, null for All, and keeps the rest of the state', () => {
    expect(withEntryProject({ view: 'board', scrollKey: 's1' }, 'p-a')).toEqual({ view: 'board', scrollKey: 's1', project: 'p-a' });
    // A null is recorded only for All chosen on purpose (PR #706 review I1).
    setCurrentProject('p-a');
    expect(withEntryProject({ view: 'board' }, null)).toEqual({ view: 'board' });
    expect(withEntryProject(null, null)).toBeNull();
    chooseAllProjects();
    expect(withEntryProject({ view: 'board' }, null)).toEqual({ view: 'board', project: null });
    expect(withEntryProject(null, 'p-b')).toEqual({ project: 'p-b' });
    expect(withEntryProject(undefined, undefined)).toEqual({ project: null });
    // A push that names its own project keeps it; non-objects pass through.
    expect(withEntryProject({ project: 'p-b' }, 'p-a')).toEqual({ project: 'p-b' });
    expect(withEntryProject('raw', 'p-a')).toBe('raw');
  });

  it('recordProjectsInHistory makes every push record the current project, once', () => {
    chooseAllProjects();
    recordProjectsInHistory();
    recordProjectsInHistory();
    history.pushState({ view: 'board' }, '', '/board');
    expect(history.state).toEqual({ view: 'board', project: null });

    setCurrentProject('p-a');
    history.pushState({ issueId: 'i-1', view: 'board' }, '', '/issue/APP-1');
    expect(history.state).toEqual({ issueId: 'i-1', view: 'board', project: 'p-a' });
    expect(window.location.pathname).toBe('/issue/APP-1');
  });

  it('a project change records itself on the entry on screen, keeping its state', () => {
    setCurrentProject('p-a');
    history.replaceState({ view: 'board', scrollKey: 's9' }, '', '/board?project=APP');
    setCurrentProject('p-b');
    expect(history.state).toEqual({ view: 'board', scrollKey: 's9', project: 'p-b' });
    expect(window.location.search).toBe('?project=ENG');
    chooseAllProjects();
    expect(history.state).toEqual({ view: 'board', scrollKey: 's9', project: null });
    expect(window.location.search).toBe('');
  });

  it('recordEntryProject records in place and leaves a non-object state alone', () => {
    history.replaceState({ view: 'issues' }, '', '/issues?x=1#h');
    recordEntryProject('p-b');
    expect(history.state).toEqual({ view: 'issues', project: 'p-b' });
    expect(window.location.pathname + window.location.search + window.location.hash).toBe('/issues?x=1#h');
    history.replaceState('raw', '', '/issues');
    recordEntryProject('p-a');
    expect(history.state).toBe('raw');
  });

  it('recordedEntryProject reads a project, All, or nothing for an older or stale entry', () => {
    expect(recordedEntryProject({ view: 'board', project: 'p-a' })).toBe('p-a');
    expect(recordedEntryProject({ view: 'board', project: null })).toBeNull();
    expect(recordedEntryProject({ view: 'board' })).toBeUndefined();
    expect(recordedEntryProject(null)).toBeUndefined();
    expect(recordedEntryProject({ project: 'p-gone' })).toBeUndefined();
  });

  it('adopting All from an entry saves All, so links built from the saved project stop naming the old one', () => {
    setCurrentProject('p-b');
    // Back to an entry left on All: its address has no ?project=.
    history.replaceState({ view: 'board', project: null }, '', '/board');
    adoptProjectFromHistory(null);
    expect(getCurrentProject()).toBeNull();
    expect(document.getElementById('project-switcher').value).toBe('');
    expect(getSavedProjectId()).toBeNull();
    expect(getProjectFromUrl()).toBeNull();
  });

  it('a detail page that follows its issue\'s project records it on its own entry', () => {
    setCurrentProject('p-b');
    history.replaceState({ issueId: 'i-1', view: 'board', project: 'p-b' }, '', '/issue/APP-1');
    followDetailProject('p-a', { kind: 'issue', refs: ['APP-1'] });
    expect(history.state).toEqual({ issueId: 'i-1', view: 'board', project: 'p-a' });

    // Never on an address that is not the page's own.
    setCurrentProject('p-b');
    history.replaceState({ view: 'issues', project: 'p-b' }, '', '/issues');
    followDetailProject('p-a', { kind: 'issue', refs: ['APP-1'] });
    expect(history.state).toEqual({ view: 'issues', project: 'p-b' });
  });
});

describe('sameConditions (CHT-1459, PR #587 review)', () => {
    it('treats key order, null and {} as the same', async () => {
        const { sameConditions } = await import('./projects.js');
        expect(sameConditions({ a__eq: 'x', b__in: ['y'] }, { b__in: ['y'], a__eq: 'x' })).toBe(true);
        expect(sameConditions(null, {})).toBe(true);
        expect(sameConditions(null, null)).toBe(true);
        expect(sameConditions({ a__eq: 'x' }, { a__eq: 'y' })).toBe(false);
        expect(sameConditions({ a__eq: 'x' }, null)).toBe(false);
    });
});


// CHT-2192: "← Back to Projects" goes back like browser Back when the
// settings page was opened from the Projects list.
describe('backToProjects', () => {
  const realPush = History.prototype.pushState;
  const realReplace = History.prototype.replaceState;
  let back;

  beforeEach(() => {
    document.body.innerHTML = `
      <div class="view" id="projects-view"></div>
      <div class="view hidden" id="project-settings-view">
        <h2 id="project-settings-title"></h2>
        <input id="ps-name"><input id="ps-key"><textarea id="ps-description"></textarea>
        <input type="color" id="ps-color"><select id="ps-estimate-scale"></select>
        <input type="number" id="ps-default-sprint-budget"><select id="ps-unestimated-handling"></select>
        <input type="checkbox" id="ps-human-rituals-required"><input type="checkbox" id="ps-require-estimate-on-claim">
        <button class="settings-tab active" data-tab="general"></button>
        <button class="settings-tab" data-tab="rules"></button>
        <div id="project-settings-tab-general" class="settings-tab-content"></div>
        <div id="project-settings-tab-rules" class="settings-tab-content hidden"></div>
      </div>`;
    vi.clearAllMocks();
    window.history.pushState = realPush;
    window.history.replaceState = realReplace;
    setCurrentTeam({ id: 'team-1' });
    setProjects([{ id: 'proj-1', name: 'P', key: 'TST' }]);
    back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    resetBackToProjects();
  });

  afterEach(() => {
    back.mockRestore();
    setCurrentTeam(null);
    setProjects([]);
    realReplace.call(window.history, null, '', '/');
  });

  it('goes back to the list it was opened from, adding no entry', async () => {
    realReplace.call(window.history, { view: 'projects' }, '', '/projects');
    await viewProjectSettings('proj-1');
    expect(typeof window.history.state.backToList).toBe('string');
    const length = window.history.length;
    backToProjects();
    expect(back).toHaveBeenCalledTimes(1);
    expect(mockNavigateTo).not.toHaveBeenCalled();
    expect(window.history.length).toBe(length);
  });

  it('still goes back after switching tabs', async () => {
    realReplace.call(window.history, { view: 'projects' }, '', '/projects');
    await viewProjectSettings('proj-1');
    switchProjectSettingsTab('rules');
    expect(window.history.state.tab).toBe('rules');
    backToProjects();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('opens the list when settings was reached some other way', async () => {
    realReplace.call(window.history, { view: 'issues' }, '', '/issues');
    await viewProjectSettings('proj-1');
    expect(window.history.state.backToList).toBeUndefined();
    backToProjects();
    expect(back).not.toHaveBeenCalled();
    expect(mockNavigateTo).toHaveBeenCalledWith('projects');
  });

  it('still goes back after Back/Forward or a reload re-opens the entry', async () => {
    realReplace.call(window.history, { view: 'projects' }, '', '/projects');
    await viewProjectSettings('proj-1');
    await viewProjectSettings('proj-1', { replace: true });
    backToProjects();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('a mark from an earlier page load (a reload) opens the list instead of back()', async () => {
    realReplace.call(window.history, { view: 'project-settings', backToList: 'p-older-load' }, '', '/projects/proj-1/settings');
    await viewProjectSettings('proj-1', { replace: true });
    expect(window.history.state.backToList).toBeUndefined();
    backToProjects();
    expect(back).not.toHaveBeenCalled();
    expect(mockNavigateTo).toHaveBeenCalledWith('projects');
  });

  it('a second click before the browser goes back does nothing', async () => {
    realReplace.call(window.history, { view: 'projects' }, '', '/projects');
    await viewProjectSettings('proj-1');
    backToProjects();
    backToProjects();
    expect(back).toHaveBeenCalledTimes(1);
    expect(mockNavigateTo).not.toHaveBeenCalled();
  });

  it('opens the list when back() did not leave settings', async () => {
    vi.useFakeTimers();
    try {
      realReplace.call(window.history, { view: 'projects' }, '', '/projects');
      await viewProjectSettings('proj-1');
      backToProjects();
      vi.advanceTimersByTime(1000);
      expect(mockNavigateTo).toHaveBeenCalledWith('projects');
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the entry project (CHT-2161) beside the mark', async () => {
    realReplace.call(window.history, { view: 'projects' }, '', '/projects');
    await viewProjectSettings('proj-1');
    realReplace.call(window.history, { ...window.history.state, project: 'proj-1' }, '', window.location.href);
    switchProjectSettingsTab('rules');
    const state = window.history.state;
    expect(typeof state.backToList).toBe('string');
    expect(state.project).toBe('proj-1');
  });

  it('opens the list after a reload of a settings page not opened from it', async () => {
    realReplace.call(window.history, null, '', '/projects/proj-1/settings');
    await viewProjectSettings('proj-1', { replace: true });
    backToProjects();
    expect(back).not.toHaveBeenCalled();
    expect(mockNavigateTo).toHaveBeenCalledWith('projects');
  });
});
