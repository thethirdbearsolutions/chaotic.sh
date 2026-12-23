import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setCurrentTeam, setState, setCurrentView, setCurrentProjectQuietly, getCurrentTeam, getCurrentProject } from './state.js';
import {
  getDocuments,
  loadDocuments,
  fetchDocumentsForCurrentProject,
  renderDocuments,
  viewDocument,
  showCreateDocumentModal,
  showCreateSprintDocumentModal,
  handleCreateDocument,
  showEditDocumentModal,
  handleUpdateDocument,
  deleteDocument,
  refreshDocumentsListIfActive,
  refreshDocumentDetailIfViewing,
  openDetailDocumentId,
  handleRemoteDocumentDeleted,
  handleBulkMove,
  bulkDeleteDocuments,
  enterSelectionMode,
  toggleDocSelection,
  handleAddDocumentComment,
  noteSprintChanged,
  _resetSprintNamesForTest,
  resetDocumentRefreshRetry,
  DOCUMENT_REFRESH_RETRY_MS,
} from './documents.js';
import { api } from './api.js';
import { showToast, showMentionWarnings, showApiError } from './ui.js';
import { projectListState, loadProjects, getProjects, getSavedProjectId } from './projects.js';
import { getDocumentDraft, getDocumentDraftBase, setDocumentDraft, getCommentDraft, setCommentDraft } from './storage.js';
import { registerActions } from './event-delegation.js';
import { forgetResults } from './last-result.js';

// Each test starts with no remembered view results (CHT-1973).
beforeEach(() => forgetResults());

// Unless a test says otherwise, the project list is the current team's
// and holds the current project, so a project filter is sent (CHT-1976).
const currentTeamsList = () => ({
  projects: getCurrentProject() ? [{ id: getCurrentProject() }] : [],
  teamId: getCurrentTeam()?.id ?? null,
  failedTeamId: null,
});
beforeEach(() => projectListState.mockImplementation(currentTeamsList));

// Mock the api module
vi.mock('./api.js', () => ({
  api: {
    getDocuments: vi.fn(),
    getDocument: vi.fn(),
    getDocumentComments: vi.fn().mockResolvedValue([]),
    getDocumentIssues: vi.fn().mockResolvedValue([]),
    getSprint: vi.fn(),
    getSprints: vi.fn().mockResolvedValue([]),
    createDocument: vi.fn(),
    updateDocument: vi.fn(),
    deleteDocument: vi.fn(),
    createDocumentComment: vi.fn(),
  },
}));

// Mock ui module
vi.mock('./ui.js', () => ({
    setModalDraftKeeps: vi.fn(),
    modalCloseQuestion: vi.fn(() => 'Close this dialog?'),
    showApiError: vi.fn(),
  showModal: vi.fn(),
  closeModal: vi.fn(),
  showToast: vi.fn(),
  showMentionWarnings: vi.fn(),
}));

// Mock event-delegation.js
vi.mock('./event-delegation.js', () => ({
  registerActions: vi.fn(),
}));

// Mock router.js
const mockNavigateTo = vi.fn();
const mockSaveScrollPosition = vi.fn();
vi.mock('./router.js', () => ({
  navigateTo: (...args) => mockNavigateTo(...args),
  saveScrollPosition: (...args) => mockSaveScrollPosition(...args),
}));

// Mock projects.js
vi.mock('./projects.js', () => ({
  getProjects: vi.fn(() => []),
  getSavedProjectId: vi.fn(() => ''),
  projectListState: vi.fn(),
  loadProjects: vi.fn(async () => {}),
}));

// Mock gate-approvals.js
vi.mock('./gate-approvals.js', () => ({
  renderMarkdown: vi.fn((c) => c),
}));

// Mock mention-autocomplete.js and quote-comment.js (CHT-1213) — documents.js
// now wires both onto its comment box, but the wiring itself (not these
// modules' own logic, which has its own test files) is what's under test here.
const mockSetupMentionAutocomplete = vi.fn();
vi.mock('./mention-autocomplete.js', () => ({
  setupMentionAutocomplete: (...args) => mockSetupMentionAutocomplete(...args),
}));
const mockSetupQuoteComment = vi.fn();
const mockQuoteSelectionIntoComment = vi.fn(() => false);
vi.mock('./quote-comment.js', () => ({
  setupQuoteComment: (...args) => mockSetupQuoteComment(...args),
  quoteSelectionIntoComment: (...args) => mockQuoteSelectionIntoComment(...args),
}));

// Combine every registerActions({...}) call documents.js made at import time
// into one lookup, so tests can invoke a delegated handler directly (CHT-1213
// — mirrors the pattern already used in issue-detail-view.test.js).
const documentActions = Object.assign({}, ...registerActions.mock.calls.map(c => c[0]));

describe('getDocuments', () => {
  it('returns empty array initially', () => {
    expect(getDocuments()).toEqual([]);
  });
});

describe('loadDocuments', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="documents-list"></div>';
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
  });

  afterEach(() => {
    setCurrentTeam(null);
  });

  it('returns early if no teamId provided and no currentTeam', async () => {
    setCurrentTeam(null);
    await loadDocuments();
    expect(api.getDocuments).not.toHaveBeenCalled();
  });

  // CHT-1973: a revisit painted a skeleton for a round trip.
  it('paints the last documents at once on entry, and only then', async () => {
    api.getDocuments.mockResolvedValue([{ id: 'd1', title: 'Cached doc', updated_at: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z' }]);
    await loadDocuments('team-1');
    api.getDocuments.mockReturnValue(new Promise(() => {}));
    loadDocuments('team-1', null, { fromMemory: true });
    const el = document.getElementById('documents-list');
    expect(el.textContent).toContain('Cached doc');
    expect(el.innerHTML).not.toContain('skeleton');
    // A reload after a delete or create must not show the list before it.
    loadDocuments('team-1');
    expect(el.textContent).not.toContain('Cached doc');
  });

  it('does not paint another team\'s documents', async () => {
    api.getDocuments.mockResolvedValue([{ id: 'd1', title: 'Team one doc', updated_at: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z' }]);
    await loadDocuments('team-1');
    api.getDocuments.mockReturnValue(new Promise(() => {}));
    loadDocuments('team-2', null, { fromMemory: true });
    expect(document.getElementById('documents-list').textContent).not.toContain('Team one doc');
  });

  it('uses provided teamId', async () => {
    api.getDocuments.mockResolvedValue([]);
    await loadDocuments('team-2');
    expect(api.getDocuments).toHaveBeenCalledWith('team-2', null);
  });

  it('falls back to window.currentTeam.id', async () => {
    api.getDocuments.mockResolvedValue([]);
    await loadDocuments();
    expect(api.getDocuments).toHaveBeenCalledWith('team-1', null);
  });

  it('uses currentProject from state if available', async () => {
    setState('currentProject', 'proj-1');
    api.getDocuments.mockResolvedValue([]);
    await loadDocuments();
    expect(api.getDocuments).toHaveBeenCalledWith('team-1', 'proj-1');
    setState('currentProject', null);
  });

  it('renders documents after loading', async () => {
    const docs = [
      { id: 'doc-1', title: 'Test Doc', content: 'Content here', updated_at: '2024-01-01' },
    ];
    api.getDocuments.mockResolvedValue(docs);
    await loadDocuments('team-1');
    expect(document.getElementById('documents-list').innerHTML).toContain('Test Doc');
  });

  // CHT-1224: was `errEl.innerHTML = ''` on failure — worse than the
  // skeleton it replaced, since the list area just went blank with no
  // message, indistinguishable from a team with zero documents.
  it('renders a persistent error + Retry cta instead of blanking the list on failure', async () => {
    api.getDocuments.mockRejectedValue(new Error('boom'));
    await loadDocuments('team-1');
    const list = document.getElementById('documents-list');
    expect(list.innerHTML).toContain('Failed to load documents');
    expect(list.innerHTML).toContain('data-action="retry-load-documents"');
    // CHT-1224: error state visually distinguishable from empty state
    expect(list.innerHTML).toContain('empty-state-error');
  });

  it('wires the retry-load-documents action to re-run loadDocuments() for the last-loaded team', async () => {
    api.getDocuments.mockRejectedValue(new Error('boom'));
    await loadDocuments('team-1');

    api.getDocuments.mockResolvedValue([]);
    await documentActions['retry-load-documents']();

    expect(api.getDocuments).toHaveBeenLastCalledWith('team-1', null);
  });
});

// CHT-1224: documents.js:281-327 — fetchDocumentsForCurrentProject() (used
// on project-filter change) didn't even clear the skeleton on failure, and
// only fired a self-dismissing toast.
describe('fetchDocumentsForCurrentProject', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="documents-list"></div>';
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
  });

  afterEach(() => {
    setCurrentTeam(null);
  });

  it('renders a persistent error + Retry cta on failure', async () => {
    api.getDocuments.mockResolvedValue([]);
    await loadDocuments('team-1'); // establishes currentTeamId

    api.getDocuments.mockRejectedValue(new Error('boom'));
    await fetchDocumentsForCurrentProject();

    const list = document.getElementById('documents-list');
    expect(list.innerHTML).toContain('Failed to load documents');
    expect(list.innerHTML).toContain('data-action="retry-load-documents"');
    // CHT-1224: error state visually distinguishable from empty state
    expect(list.innerHTML).toContain('empty-state-error');
  });

  // CHT-1224 PR #211 review finding 2: loadDocuments() and
  // fetchDocumentsForCurrentProject() both paint #documents-list and share a
  // Retry button plus an ambient project-switch subscriber — a Retry racing
  // a project switch must not paint the wrong project's documents. They share
  // one request-id so they order against each other.
  describe('request sequencing (out-of-order responses)', () => {
    it('drops a slow loadDocuments() response superseded by a fresher fetch', async () => {
      let resolveFirst;
      api.getDocuments.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }));
      const firstLoad = loadDocuments('team-1'); // in flight, slow (e.g. a clicked Retry)

      api.getDocuments.mockResolvedValue([
        { id: 'doc-2', title: 'Fresh Doc', updated_at: '2024-01-02' },
      ]);
      await fetchDocumentsForCurrentProject(); // newer request resolves first

      expect(document.getElementById('documents-list').innerHTML).toContain('Fresh Doc');

      // The slow first request now resolves — must be dropped
      resolveFirst([{ id: 'doc-1', title: 'Stale Doc', updated_at: '2024-01-01' }]);
      await firstLoad;

      expect(getDocuments().map(d => d.title)).toEqual(['Fresh Doc']);
      expect(document.getElementById('documents-list').innerHTML).toContain('Fresh Doc');
      expect(document.getElementById('documents-list').innerHTML).not.toContain('Stale Doc');
    });

    it('a stale failure does not paint the error card over fresher data', async () => {
      let rejectFirst;
      api.getDocuments.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectFirst = reject; }));
      const firstLoad = loadDocuments('team-1'); // in flight, will fail late

      api.getDocuments.mockResolvedValue([
        { id: 'doc-2', title: 'Fresh Doc', updated_at: '2024-01-02' },
      ]);
      await fetchDocumentsForCurrentProject();

      rejectFirst(new Error('slow network died'));
      await firstLoad;

      const list = document.getElementById('documents-list');
      expect(list.innerHTML).toContain('Fresh Doc');
      expect(list.innerHTML).not.toContain('Failed to load documents');
    });
  });
});

// CHT-1976: the document list answers a project of another team with 404.
// Switching teams on the Documents page used to send one request with the
// old team (the last loadDocuments()'s) and the new team's project, which
// painted "Failed to load documents" and left a toast.
describe('team switch on the Documents page (CHT-1976)', () => {
  const list = (teamId, ids, failedTeamId = null) => ({
    projects: ids.map(id => ({ id })), teamId, failedTeamId,
  });
  const listHtml = () => document.getElementById('documents-list').innerHTML;
  const ACME_DOC = { id: 'd1', title: 'Acme doc', updated_at: '2026-01-01', created_at: '2026-01-01' };

  beforeEach(() => {
    document.body.innerHTML = '<div id="documents-list"></div>';
    vi.clearAllMocks();
    setCurrentView('documents');
  });

  afterEach(() => {
    setCurrentProjectQuietly(null);
    setCurrentView('my-issues');
    setCurrentTeam(null);
  });

  it('the project subscriber fetches with the new team, not the last loaded one', async () => {
    setCurrentTeam({ id: 'acme' });
    projectListState.mockReturnValue(list('acme', ['eng']));
    setCurrentProjectQuietly('eng');
    api.getDocuments.mockResolvedValue([]);
    await loadDocuments('acme');

    // selectTeam(): the team changes, then loadProjects() replaces the list
    // and chooseCurrentProject() sets the new team's project, which fires
    // the subscriber before the view reloads.
    api.getDocuments.mockClear();
    setCurrentTeam({ id: 'other' });
    projectListState.mockReturnValue(list('other', ['ops']));
    setState('currentProject', 'ops');
    await Promise.resolve();

    expect(api.getDocuments).toHaveBeenCalledTimes(1);
    expect(api.getDocuments).toHaveBeenCalledWith('other', 'ops');
  });

  it("sends nothing while the project list is still the old team's, and shows no old rows", async () => {
    setCurrentTeam({ id: 'acme' });
    api.getDocuments.mockResolvedValue([ACME_DOC]);
    await loadDocuments('acme');
    expect(listHtml()).toContain('Acme doc');

    setCurrentTeam({ id: 'other' });
    projectListState.mockReturnValue(list('acme', ['eng'])); // not yet replaced
    setCurrentProjectQuietly('eng');
    api.getDocuments.mockClear();

    await fetchDocumentsForCurrentProject();
    await loadDocuments('other');

    expect(api.getDocuments).not.toHaveBeenCalled();
    expect(showApiError).not.toHaveBeenCalled();
    expect(getDocuments()).toEqual([]);
    expect(listHtml()).not.toContain('Acme doc');
    expect(listHtml()).toContain('skeleton');
  });

  // Review finding 1: an empty list was read as "not loaded", so a team
  // with no projects got the previous team's project and a 404.
  it("a team with no projects is not asked for the previous team's project", async () => {
    setCurrentTeam({ id: 'empty' });
    projectListState.mockReturnValue(list('empty', []));
    setCurrentProjectQuietly('eng');

    await loadDocuments('empty');

    expect(api.getDocuments).not.toHaveBeenCalled();
    expect(showApiError).not.toHaveBeenCalled();
    expect(listHtml()).not.toContain('Failed to load documents');
    expect(listHtml()).toContain('Project not found in this team');
  });

  // Review finding 2: a failed project load during the switch kept the
  // old team's list, every load skipped, and the old documents stayed.
  it("a failed project list empties the page, offers Retry, and Retry reloads projects first", async () => {
    setCurrentTeam({ id: 'acme' });
    api.getDocuments.mockResolvedValue([ACME_DOC]);
    await loadDocuments('acme');

    setCurrentTeam({ id: 'other' });
    projectListState.mockReturnValue(list(null, [], 'other'));
    setCurrentProjectQuietly('eng');
    api.getDocuments.mockClear();
    await loadDocuments('other');

    expect(api.getDocuments).not.toHaveBeenCalled();
    expect(getDocuments()).toEqual([]);
    expect(listHtml()).not.toContain('Acme doc');
    expect(listHtml()).toContain('Failed to load documents');
    expect(listHtml()).toContain('data-action="retry-load-documents"');

    // Retry: the project list loads this time and the project follows it.
    loadProjects.mockImplementationOnce(async () => {
      projectListState.mockReturnValue(list('other', ['ops']));
      setCurrentProjectQuietly('ops');
    });
    api.getDocuments.mockResolvedValue([]);
    await documentActions['retry-load-documents']();
    await Promise.resolve();

    expect(loadProjects).toHaveBeenCalledTimes(1);
    expect(api.getDocuments).toHaveBeenCalledWith('other', 'ops');
  });

  it("a superseded 404 for the team being left paints no error and no toast", async () => {
    setCurrentTeam({ id: 'acme' });
    projectListState.mockReturnValue(list('acme', ['eng']));
    setCurrentProjectQuietly('eng');
    let rejectOld;
    api.getDocuments.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectOld = reject; }));
    const oldLoad = loadDocuments('acme');

    // The switch starts: a skipped load still supersedes the one in flight.
    setCurrentTeam({ id: 'other' });
    await fetchDocumentsForCurrentProject();

    rejectOld(Object.assign(new Error('Project not found'), { status: 404 }));
    await oldLoad;

    expect(showApiError).not.toHaveBeenCalled();
    expect(listHtml()).not.toContain('Failed to load documents');
  });

  it('drops a response that lands after the team changed', async () => {
    setCurrentTeam({ id: 'acme' });
    let resolveOld;
    api.getDocuments.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }));
    const oldLoad = fetchDocumentsForCurrentProject();

    setCurrentTeam({ id: 'other' });
    resolveOld([ACME_DOC]);
    await oldLoad;

    expect(listHtml()).not.toContain('Acme doc');
  });

  // Review finding 3: loadDocuments() still painted when no team was current.
  it('drops a failure that lands after the team was cleared', async () => {
    setCurrentTeam({ id: 'acme' });
    let rejectOld;
    api.getDocuments.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectOld = reject; }));
    const oldLoad = loadDocuments('acme');

    setCurrentTeam(null);
    rejectOld(new Error('signed out'));
    await oldLoad;

    expect(showApiError).not.toHaveBeenCalled();
    expect(listHtml()).not.toContain('Failed to load documents');
  });

  it('Retry reloads the current team', async () => {
    setCurrentTeam({ id: 'acme' });
    api.getDocuments.mockResolvedValue([]);
    await loadDocuments('acme');
    setCurrentTeam({ id: 'other' });
    api.getDocuments.mockClear();

    await documentActions['retry-load-documents']();

    expect(loadProjects).not.toHaveBeenCalled();
    expect(api.getDocuments).toHaveBeenCalledWith('other', null);
  });
});

describe('renderDocuments', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="documents-list"></div>';
  });

  it('returns early if documents-list element not found', () => {
    document.body.innerHTML = '';
    // Should not throw
    renderDocuments();
  });

  it('renders empty state when no documents', async () => {
    api.getDocuments.mockResolvedValue([]);
    setCurrentTeam({ id: 'team-1' });
    await loadDocuments();
    const list = document.getElementById('documents-list');
    expect(list.innerHTML).toContain('No documents yet');
    setCurrentTeam(null);
  });

  it('renders documents with escaped HTML', async () => {
    const docs = [
      { id: 'doc-1', title: '<script>xss</script>', content: 'Test', updated_at: '2024-01-01' },
    ];
    api.getDocuments.mockResolvedValue(docs);
    setCurrentTeam({ id: 'team-1' });
    await loadDocuments();
    const list = document.getElementById('documents-list');
    expect(list.innerHTML).not.toContain('<script>');
    expect(list.innerHTML).toContain('&lt;script&gt;');
    setCurrentTeam(null);
  });

  it('uses default icon when none provided', async () => {
    const docs = [{ id: 'doc-1', title: 'Test', content: null, updated_at: '2024-01-01' }];
    api.getDocuments.mockResolvedValue(docs);
    setCurrentTeam({ id: 'team-1' });
    await loadDocuments();
    const list = document.getElementById('documents-list');
    expect(list.innerHTML).toContain('📄');
    setCurrentTeam(null);
  });

  it('truncates long content in preview', async () => {
    const longContent = 'A'.repeat(150);
    const docs = [{ id: 'doc-1', title: 'Test', content: longContent, updated_at: '2024-01-01' }];
    api.getDocuments.mockResolvedValue(docs);
    setCurrentTeam({ id: 'team-1' });
    await loadDocuments();
    const list = document.getElementById('documents-list');
    expect(list.innerHTML).toContain('...');
    setCurrentTeam(null);
  });
});

describe('viewDocument', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="view"></div>
      <div id="document-detail-view" class="hidden">
        <div id="document-detail-content"></div>
      </div>
    `;
    vi.clearAllMocks();
    // Mock history.pushState
    vi.spyOn(history, 'pushState').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches and displays document', async () => {
    const doc = { id: 'doc-1', title: 'Test Doc', content: '# Hello', updated_at: '2024-01-01' };
    api.getDocument.mockResolvedValue(doc);
    window.renderMarkdown = (c) => `<p>${c}</p>`;

    await viewDocument('doc-1');

    expect(api.getDocument).toHaveBeenCalledWith('doc-1');
    const content = document.getElementById('document-detail-content');
    expect(content.innerHTML).toContain('Test Doc');
    delete window.renderMarkdown;
  });

  it('updates browser history by default', async () => {
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
    await viewDocument('doc-1');
    expect(history.pushState).toHaveBeenCalledWith({ documentId: 'doc-1' }, '', '/document/doc-1');
  });

  it('does not update history when pushHistory=false', async () => {
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
    await viewDocument('doc-1', false);
    expect(history.pushState).not.toHaveBeenCalled();
  });

  it('escapes document title for XSS prevention', async () => {
    const doc = { id: 'doc-1', title: '<img onerror=alert(1)>', content: null, updated_at: '2024-01-01' };
    api.getDocument.mockResolvedValue(doc);
    await viewDocument('doc-1');
    const content = document.getElementById('document-detail-content');
    // Check that the title is rendered as text, not as HTML elements
    const titleEl = content.querySelector('.issue-detail-title');
    expect(titleEl.textContent).toBe('<img onerror=alert(1)>');
    // Verify no img element was created
    expect(content.querySelector('img')).toBeNull();
  });

  // CHT-1224: documents.js:750-757 (sprint lookup), 786-800 (linked issues) —
  // both used to silently ignore failures, rendering the same markup as the
  // genuinely-empty case.
  describe('sidebar lookup failures', () => {
    it('logs and renders a distinct marker when the linked-issues lookup fails, instead of "None"', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentIssues.mockRejectedValue(new Error('boom'));

      await viewDocument('doc-1');

      expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to load linked issues:', expect.any(Error));
      const content = document.getElementById('document-detail-content');
      expect(content.innerHTML).toContain("Couldn't load linked issues");
      // PR #211 review finding 3: error-tinted, not the same text-muted
      // styling as the genuinely-empty "None" case.
      expect(content.innerHTML).toContain('sidebar-load-error');
      consoleErrorSpy.mockRestore();
    });

    it('logs and renders a distinct marker when the sprint-name lookup fails, instead of omitting the row', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      api.getDocument.mockResolvedValue({
        id: 'doc-1', title: 'Test', updated_at: '2024-01-01',
        project_id: 'proj-1', sprint_id: 'sprint-1',
      });
      api.getSprint.mockRejectedValue(new Error('boom'));

      await viewDocument('doc-1');

      expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to load sprint name:', expect.any(Error));
      const content = document.getElementById('document-detail-content');
      expect(content.innerHTML).toContain('Sprint');
      expect(content.innerHTML).toContain("Couldn't load");
      // PR #211 review finding 3: error-tinted marker
      expect(content.innerHTML).toContain('sidebar-load-error');
      consoleErrorSpy.mockRestore();
    });
  });

  // CHT-1211 item 1: scroll position must be saved before pushState
  describe('scroll position', () => {
    beforeEach(() => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      mockSaveScrollPosition.mockClear();
    });

    it('saves scroll position when pushHistory is true (default)', async () => {
      await viewDocument('doc-1');
      expect(mockSaveScrollPosition).toHaveBeenCalled();
    });

    it('does not save scroll position when pushHistory=false', async () => {
      await viewDocument('doc-1', false);
      expect(mockSaveScrollPosition).not.toHaveBeenCalled();
    });

    // CHT-1211 review #4: must run synchronously before the first await —
    // proven by it firing even when the fetch rejects.
    it('saves scroll position before the fetch (still saved on fetch failure)', async () => {
      api.getDocument.mockRejectedValue(new Error('slow network died'));
      try {
        await viewDocument('doc-1');
      } catch {
        // viewDocument may rethrow; the assertion below is what matters
      }
      expect(mockSaveScrollPosition).toHaveBeenCalled();
    });
  });

  // CHT-1211 item 3/4: document detail 'Back' was hardcoded to 'documents'
  // instead of computing backView from getCurrentView() — a dead end when a
  // document is opened from inside a Sprint's Documents tab.
  describe('Back button target', () => {
    beforeEach(() => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
    });

    afterEach(() => {
      setState('currentView', 'my-issues');
    });

    it('defaults to documents when there is no current view', async () => {
      setState('currentView', null);
      await viewDocument('doc-1');

      const backBtn = document.querySelector('#document-detail-content [data-action="navigate-to"]');
      expect(backBtn.dataset.view).toBe('documents');
    });

    it('returns to the view the document was opened from (e.g. a sprint)', async () => {
      setState('currentView', 'sprint');
      await viewDocument('doc-1');

      const backBtn = document.querySelector('#document-detail-content [data-action="navigate-to"]');
      expect(backBtn.dataset.view).toBe('sprint');
    });
  });
});

describe('showCreateDocumentModal', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="modal-title"></div>
      <div id="modal-content"></div>
    `;
  });

  it('sets modal title', () => {
    showCreateDocumentModal();
    expect(document.getElementById('modal-title').textContent).toBe('Create Document');
  });

  it('renders form with required fields', () => {
    showCreateDocumentModal();
    const content = document.getElementById('modal-content');
    expect(content.innerHTML).toContain('doc-title');
    expect(content.innerHTML).toContain('doc-content');
    expect(content.innerHTML).toContain('doc-icon');
  });
});

describe('Create Document dialog sprint field (CHT-2171)', () => {
  const sprints = [
    { id: 'sprint-old', name: 'Sprint 1', status: 'closed' },
    { id: 'sprint-act', name: 'Sprint 2', status: 'active' },
    { id: 'sprint-next', name: 'Sprint 3', status: 'planned' },
  ];

  beforeEach(() => {
    _resetSprintNamesForTest();
    document.body.innerHTML = '<div id="modal-title"></div><div id="modal-content"></div>';
    getProjects.mockReturnValue([{ id: 'proj-1', name: 'ENG' }]);
    getSavedProjectId.mockReturnValue('proj-1');
    api.getSprints.mockResolvedValue(sprints);
  });

  afterEach(() => {
    getProjects.mockReturnValue([]);
    getSavedProjectId.mockReturnValue('');
    api.getSprints.mockResolvedValue([]);
  });

  it('starts at None, not the active sprint', async () => {
    await showCreateDocumentModal();
    const select = document.getElementById('doc-sprint');
    expect(api.getSprints).toHaveBeenCalledWith('proj-1');
    expect(select.disabled).toBe(false);
    expect(select.value).toBe('');
    expect(select.options[select.selectedIndex].textContent).toBe('None');
    expect([...select.options].map(o => o.value)).toContain('sprint-act');
  });

  it('the sprint page dialog still preselects its sprint', async () => {
    await showCreateSprintDocumentModal('sprint-old', 'proj-1');
    expect(document.getElementById('doc-sprint').value).toBe('sprint-old');
  });
});

describe('sprint document badges name the sprint (CHT-2171)', () => {
  beforeEach(() => {
    _resetSprintNamesForTest();
    document.body.innerHTML = '<div id="documents-list"></div>';
    setCurrentTeam({ id: 'team-1' });
    api.getSprints.mockReset().mockResolvedValue([]);
    api.getSprint.mockReset();
  });

  afterEach(() => {
    setCurrentTeam(null);
    api.getSprints.mockReset().mockResolvedValue([]);
    api.getSprint.mockReset();
    _resetSprintNamesForTest();
  });

  const flush = () => new Promise(r => setTimeout(r, 0));
  const notFound = () => Object.assign(new Error('Sprint not found'), { status: 404 });
  const sprintDoc = (sprintId, projectId = 'proj-9') =>
    ({ id: `d-${sprintId}`, title: 'Plan', content: '', project_id: projectId, sprint_id: sprintId, updated_at: '2024-01-01' });

  it('shows the sprint name on the list row and in the sprint group header', async () => {
    api.getSprints.mockResolvedValue([{ id: 'sp-1', name: 'Sprint 7', status: 'active' }]);
    api.getDocuments.mockResolvedValue([
      sprintDoc('sp-1'),
      { id: 'd2', title: 'Notes', content: '', project_id: 'proj-9', sprint_id: null, updated_at: '2024-01-01' },
    ]);
    await loadDocuments('team-1');
    await flush();
    const badge = document.querySelector('.document-list-badges [data-sprint-id="sp-1"]');
    expect(badge.textContent).toBe('Sprint 7');
    expect(api.getSprints).toHaveBeenCalledWith('proj-9');
    expect(api.getSprint).not.toHaveBeenCalled();

    renderDocuments('sprint', 'grid');
    expect(document.querySelector('.doc-group-title[data-sprint-id="sp-1"]').textContent).toBe('Sprint 7');
    expect(document.querySelector('.grid-item-footer [data-sprint-id="sp-1"]').textContent).toBe('Sprint 7');
    expect(document.body.textContent).toContain('No Sprint');
  });

  it('fetches a sprint the project list does not hold (an older one) by its id', async () => {
    api.getSprints.mockResolvedValue([{ id: 'sp-new', name: 'Sprint 120', status: 'active' }]);
    api.getSprint.mockResolvedValue({ id: 'sp-old', name: 'Sprint 3', status: 'closed' });
    api.getDocuments.mockResolvedValue([sprintDoc('sp-old')]);
    await loadDocuments('team-1');
    await flush();
    expect(api.getSprint).toHaveBeenCalledWith('sp-old');
    expect(document.querySelector('[data-sprint-id="sp-old"]').textContent).toBe('Sprint 3');
  });

  it('falls back to "Sprint" for a sprint that is gone (404), and does not look it up again', async () => {
    api.getSprint.mockRejectedValue(notFound());
    api.getDocuments.mockResolvedValue([sprintDoc('sp-gone', 'proj-8')]);
    await loadDocuments('team-1');
    await flush();
    expect(document.querySelector('[data-sprint-id="sp-gone"]').textContent).toBe('Sprint');
    renderDocuments();
    await flush();
    expect(api.getSprints).toHaveBeenCalledTimes(1);
    expect(api.getSprint).toHaveBeenCalledTimes(1);
  });

  it('retries on the next render when the lookups failed for another reason', async () => {
    api.getSprints.mockRejectedValueOnce(new Error('network down'));
    api.getSprint.mockRejectedValueOnce(Object.assign(new Error('boom'), { status: 500 }));
    api.getDocuments.mockResolvedValue([sprintDoc('sp-2', 'proj-6')]);
    await loadDocuments('team-1');
    await flush();
    expect(document.querySelector('[data-sprint-id="sp-2"]').textContent).toBe('Sprint');

    api.getSprints.mockResolvedValue([{ id: 'sp-2', name: 'Sprint 4', status: 'active' }]);
    renderDocuments();
    await flush();
    expect(api.getSprints).toHaveBeenCalledTimes(2);
    expect(document.querySelector('[data-sprint-id="sp-2"]').textContent).toBe('Sprint 4');
  });

  it('a sprint event renames the shown badge in place', async () => {
    api.getSprints.mockResolvedValue([{ id: 'sp-5', name: 'Sprint 5', status: 'active' }]);
    api.getDocuments.mockResolvedValue([sprintDoc('sp-5')]);
    await loadDocuments('team-1');
    await flush();
    noteSprintChanged({ id: 'sp-5', name: 'Launch' });
    expect(document.querySelector('[data-sprint-id="sp-5"]').textContent).toBe('Launch');
    renderDocuments('sprint');
    expect(document.querySelector('.doc-group-title[data-sprint-id="sp-5"]').textContent).toBe('Launch');
  });

  it('escapes a sprint name', async () => {
    api.getSprints.mockResolvedValue([{ id: 'sp-xss', name: '<img src=x>', status: 'active' }]);
    api.getDocuments.mockResolvedValue([sprintDoc('sp-xss', 'proj-7')]);
    await loadDocuments('team-1');
    await flush();
    renderDocuments('', 'grid');
    expect(document.querySelector('#documents-list img')).toBeNull();
    expect(document.querySelector('[data-sprint-id="sp-xss"]').textContent).toBe('<img src=x>');
  });
});

describe('handleCreateDocument', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <input id="doc-title" value="New Doc">
      <select id="doc-project"><option value="">Global</option><option value="proj-1" selected>Project 1</option></select>
      <select id="doc-sprint"><option value="">None</option><option value="sprint-1" selected>Sprint 1</option></select>
      <textarea id="doc-content">Content here</textarea>
      <input id="doc-icon" value="📝">
      <div id="documents-list"></div>
    `;
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
  });

  afterEach(() => {
    setCurrentTeam(null);
  });

  it('prevents default form submission', async () => {
    const event = { preventDefault: vi.fn() };
    api.createDocument.mockResolvedValue({});
    api.getDocuments.mockResolvedValue([]);
    await handleCreateDocument(event);
    expect(event.preventDefault).toHaveBeenCalled();
  });

  it('sends correct data to API', async () => {
    const event = { preventDefault: vi.fn() };
    api.createDocument.mockResolvedValue({});
    api.getDocuments.mockResolvedValue([]);
    await handleCreateDocument(event);
    expect(api.createDocument).toHaveBeenCalledWith('team-1', {
      title: 'New Doc',
      content: 'Content here',
      icon: '📝',
      project_id: 'proj-1',
      sprint_id: 'sprint-1',
    });
  });

  it('sends null icon when empty', async () => {
    document.getElementById('doc-icon').value = '';
    const event = { preventDefault: vi.fn() };
    api.createDocument.mockResolvedValue({});
    api.getDocuments.mockResolvedValue([]);
    await handleCreateDocument(event);
    expect(api.createDocument).toHaveBeenCalledWith('team-1', {
      title: 'New Doc',
      content: 'Content here',
      icon: null,
      project_id: 'proj-1',
      sprint_id: 'sprint-1',
    });
  });
});

describe('showEditDocumentModal', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="modal-title"></div>
      <div id="modal-content"></div>
    `;
    vi.clearAllMocks();
  });

  it('fetches document and populates form', async () => {
    const doc = { id: 'doc-1', title: 'Existing Doc', content: 'Old content', icon: '📄' };
    api.getDocument.mockResolvedValue(doc);
    await showEditDocumentModal('doc-1');
    expect(document.getElementById('modal-title').textContent).toBe('Edit Document');
    const content = document.getElementById('modal-content');
    expect(content.innerHTML).toContain('Existing Doc');
    expect(content.innerHTML).toContain('Old content');
  });

  it('escapes document values in form', async () => {
    const doc = { id: 'doc-1', title: '<script>xss</script>', content: '<img onerror=alert(1)>', icon: '' };
    api.getDocument.mockResolvedValue(doc);
    await showEditDocumentModal('doc-1');
    // Values should be properly set in form fields as text
    const titleInput = document.getElementById('edit-doc-title');
    const contentTextarea = document.getElementById('edit-doc-content');
    expect(titleInput.value).toBe('<script>xss</script>');
    expect(contentTextarea.value).toBe('<img onerror=alert(1)>');
    // Verify no script or img elements were created in the modal
    const content = document.getElementById('modal-content');
    expect(content.querySelector('script')).toBeNull();
  });
});

describe('handleUpdateDocument', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <input id="edit-doc-title" value="Updated Title">
      <select id="edit-doc-project"><option value="">Global</option><option value="proj-1" selected>Project 1</option></select>
      <select id="edit-doc-sprint"><option value="">None</option><option value="sprint-2" selected>Sprint 2</option></select>
      <textarea id="edit-doc-content">Updated content</textarea>
      <input id="edit-doc-icon" value="📝">
      <div class="view"></div>
      <div id="document-detail-view" class="hidden">
        <div id="document-detail-content"></div>
      </div>
    `;
    vi.clearAllMocks();
    vi.spyOn(history, 'pushState').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('prevents default form submission', async () => {
    const event = { preventDefault: vi.fn() };
    api.updateDocument.mockResolvedValue({});
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Updated', updated_at: '2024-01-01' });
    await handleUpdateDocument(event, 'doc-1');
    expect(event.preventDefault).toHaveBeenCalled();
  });

  it('sends correct data to API', async () => {
    const event = { preventDefault: vi.fn() };
    api.updateDocument.mockResolvedValue({});
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Updated', updated_at: '2024-01-01' });
    await handleUpdateDocument(event, 'doc-1');
    expect(api.updateDocument).toHaveBeenCalledWith('doc-1', {
      title: 'Updated Title',
      content: 'Updated content',
      icon: '📝',
      project_id: 'proj-1',
      sprint_id: 'sprint-2',
    });
  });
});

describe('handleUpdateDocument concurrent-edit staleness check (CHT-1243)', () => {
  // The edit modal snapshots the server title/content it opened with;
  // handleUpdateDocument re-fetches before saving and intercepts the first
  // save when someone else changed the document meanwhile. Second save
  // proceeds as an explicit overwrite — the overwritten version stays
  // recoverable via the revision history.
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="modal-title"></div>
      <div id="modal-content"></div>
    `;
    vi.clearAllMocks();
    vi.spyOn(history, 'pushState').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function openEditModal(serverDoc) {
    api.getDocument.mockResolvedValue(serverDoc);
    await showEditDocumentModal('doc-1');
  }

  it('intercepts the first save when the server document changed since the modal opened', async () => {
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '' });
    document.getElementById('edit-doc-content').value = 'My edit';

    // Someone else saved meanwhile.
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Original', content: 'Their edit', icon: '' });
    api.updateDocument.mockResolvedValue({});

    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');

    expect(api.updateDocument).not.toHaveBeenCalled();
    const warnEl = document.getElementById('edit-doc-content-draft-warning');
    expect(warnEl.classList.contains('hidden')).toBe(false);
    expect(warnEl.textContent).toContain('changed by someone else');
    expect(warnEl.textContent).toContain('View history');
  });

  it('does not revert an icon someone else changed while the dialog was open (CHT-2179)', async () => {
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '📝' });
    document.getElementById('edit-doc-content').value = 'My edit';

    // Someone else changed only the icon meanwhile: title and content
    // match the baseline, so the staleness check passes.
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '🚀' });
    api.updateDocument.mockResolvedValue({});
    api.getDocumentComments.mockResolvedValue([]);

    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(api.updateDocument).toHaveBeenCalledTimes(1);
    const sent = api.updateDocument.mock.calls[0][1];
    expect(sent.content).toBe('My edit');
    expect(sent).not.toHaveProperty('icon');
    expect(sent).not.toHaveProperty('project_id');
    expect(sent).not.toHaveProperty('sprint_id');
  });

  it('sends the icon when the user changed it in the dialog (CHT-2179)', async () => {
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '📝' });
    const iconEl = document.getElementById('edit-doc-icon');
    iconEl.value = '🎯';
    iconEl.dispatchEvent(new Event('input'));
    api.updateDocument.mockResolvedValue({});
    api.getDocumentComments.mockResolvedValue([]);

    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(api.updateDocument).toHaveBeenCalledWith('doc-1', expect.objectContaining({ icon: '🎯' }));
  });

  it('a sprint list that never loaded does not clear the sprint (PR #710 review I5)', async () => {
    api.getSprints?.mockRejectedValue?.(new Error('down'));
    await openEditModal({
      id: 'doc-1', title: 'Original', content: 'Original body', icon: '', project_id: 'proj-1', sprint_id: 'sprint-9',
    });
    document.getElementById('edit-doc-content').value = 'My edit';
    api.updateDocument.mockResolvedValue({});
    api.getDocumentComments.mockResolvedValue([]);

    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    const sent = api.updateDocument.mock.calls[0][1];
    expect(sent).not.toHaveProperty('sprint_id');
    expect(sent).not.toHaveProperty('project_id');
  });

  it('changing the project sends the project and the sprint (PR #710 review I5)', async () => {
    getProjects.mockReturnValue?.([{ id: 'proj-1', name: 'Project 1' }]);
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '', project_id: null });
    const projectEl = document.getElementById('edit-doc-project');
    if (![...projectEl.options].some(o => o.value === 'proj-1')) projectEl.add(new Option('Project 1', 'proj-1'));
    projectEl.value = 'proj-1';
    projectEl.dispatchEvent(new Event('change'));
    api.updateDocument.mockResolvedValue({});
    api.getDocumentComments.mockResolvedValue([]);

    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    const sent = api.updateDocument.mock.calls[0][1];
    expect(sent).toHaveProperty('project_id');
    expect(sent).toHaveProperty('sprint_id');
  });

  it('an icon changed and then changed back is not sent (PR #710 re-review N3)', async () => {
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '📝' });
    const iconEl = document.getElementById('edit-doc-icon');
    iconEl.value = '🎯';
    iconEl.dispatchEvent(new Event('input'));
    iconEl.value = '📝';
    iconEl.dispatchEvent(new Event('input'));
    api.updateDocument.mockResolvedValue({});
    api.getDocumentComments.mockResolvedValue([]);

    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(api.updateDocument.mock.calls[0][1]).not.toHaveProperty('icon');
  });

  it('a successful save clears the draft of a document with an icon (PR #710 review I1)', async () => {
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '📄' });
    const content = document.getElementById('edit-doc-content');
    content.value = 'My edit';
    content.dispatchEvent(new Event('input'));
    setDocumentDraft('doc-1', { title: 'Original', content: 'My edit', icon: '📄' });
    api.updateDocument.mockResolvedValue({});
    api.getDocumentComments.mockResolvedValue([]);

    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(api.updateDocument.mock.calls[0][1]).not.toHaveProperty('icon');
    expect(getDocumentDraft('doc-1')).toBeFalsy();
  });

  it('second save proceeds as an explicit overwrite', async () => {
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '' });
    document.getElementById('edit-doc-content').value = 'My edit';

    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Original', content: 'Their edit', icon: '' });
    api.updateDocument.mockResolvedValue({});
    api.getDocumentComments.mockResolvedValue([]);

    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(api.updateDocument).not.toHaveBeenCalled();

    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(api.updateDocument).toHaveBeenCalledWith('doc-1',
      expect.objectContaining({ content: 'My edit' }));
  });

  it('warns again when the document changes a second time after the warning (CHT-1268)', async () => {
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '' });
    document.getElementById('edit-doc-content').value = 'My edit';
    api.updateDocument.mockResolvedValue({});
    api.getDocumentComments.mockResolvedValue([]);

    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Original', content: 'Their edit', icon: '' });
    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(api.updateDocument).not.toHaveBeenCalled();

    // A third writer saves between the warning and the second save.
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Original', content: 'A third edit', icon: '' });
    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(api.updateDocument).not.toHaveBeenCalled();
    expect(document.getElementById('edit-doc-content-draft-warning').classList.contains('hidden')).toBe(false);
    expect(document.getElementById('edit-doc-content-draft-warning').textContent).toContain('changed AGAIN');

    // Saving again with nothing new overwrites.
    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(api.updateDocument).toHaveBeenCalledWith('doc-1', expect.objectContaining({ content: 'My edit' }));
  });

  it('a double submit while the first save is checking cannot overwrite (PR #580 review C1)', async () => {
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '' });
    document.getElementById('edit-doc-content').value = 'My edit';
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Original', content: 'Their edit', icon: '' });
    api.updateDocument.mockResolvedValue({});

    await Promise.all([
      handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1'),
      handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1'),
    ]);
    expect(api.updateDocument).not.toHaveBeenCalled();
  });

  it('no warning when the server already holds exactly what is being saved (PR #580 review I2)', async () => {
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '' });
    document.getElementById('edit-doc-content').value = 'My edit';
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Original', content: 'My edit', icon: '' });
    api.updateDocument.mockResolvedValue({});
    api.getDocumentComments.mockResolvedValue([]);

    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(api.updateDocument).toHaveBeenCalledTimes(1);
  });

  it('a title-only remote change warns and names the title', async () => {
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '' });
    document.getElementById('edit-doc-content').value = 'My edit';
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Renamed', content: 'Original body', icon: '' });
    api.updateDocument.mockResolvedValue({});

    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(api.updateDocument).not.toHaveBeenCalled();
    expect(document.getElementById('edit-doc-content-draft-warning').textContent).toContain('title');
  });

  it('a save still checking when another document is opened is dropped, not compared with it (PR #580 re-review N2)', async () => {
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '' });
    document.getElementById('edit-doc-content').value = 'My edit';
    let release;
    api.getDocument.mockImplementation(() => new Promise(r => { release = r; }));
    api.updateDocument.mockResolvedValue({});
    const pending = handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');

    api.getDocument.mockResolvedValue({ id: 'doc-2', title: 'Other', content: 'Other body', icon: '' });
    await showEditDocumentModal('doc-2');
    release({ id: 'doc-1', title: 'Original', content: 'Their edit', icon: '' });
    await pending;
    expect(api.updateDocument).not.toHaveBeenCalled();
    expect(document.getElementById('edit-doc-content-draft-warning').classList.contains('hidden')).toBe(true);
  });

  it('saves straight through when the server document is unchanged', async () => {
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '' });
    document.getElementById('edit-doc-content').value = 'My edit';

    // Server still matches the snapshot the modal opened with.
    api.updateDocument.mockResolvedValue({});
    api.getDocumentComments.mockResolvedValue([]);

    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(api.updateDocument).toHaveBeenCalledWith('doc-1',
      expect.objectContaining({ content: 'My edit' }));
    const warnEl = document.getElementById('edit-doc-content-draft-warning');
    expect(warnEl.classList.contains('hidden')).toBe(true);
  });

  it('does not block the save when the advisory pre-check GET fails', async () => {
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '' });
    document.getElementById('edit-doc-content').value = 'My edit';

    api.getDocument.mockRejectedValue(new Error('network down'));
    api.updateDocument.mockResolvedValue({});
    api.getDocumentComments.mockResolvedValue([]);
    // viewDocument's re-fetch after save also uses getDocument; let the
    // second call succeed so the post-save render doesn't reject.
    api.getDocument
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValue({ id: 'doc-1', title: 'Original', content: 'My edit', icon: '' });

    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(api.updateDocument).toHaveBeenCalled();
  });

  it('a metadata-only remote change (icon/project) does not intercept', async () => {
    await openEditModal({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '' });
    document.getElementById('edit-doc-content').value = 'My edit';

    // Only icon changed remotely — title/content (the versioned body) match.
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Original', content: 'Original body', icon: '📘' });
    api.updateDocument.mockResolvedValue({});
    api.getDocumentComments.mockResolvedValue([]);

    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(api.updateDocument).toHaveBeenCalled();
  });
});

describe('deleteDocument', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="documents-list"></div>';
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
    // Mock confirm
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  afterEach(() => {
    setCurrentTeam(null);
    vi.restoreAllMocks();
  });

  it('prompts for confirmation', async () => {
    api.deleteDocument.mockResolvedValue({});
    api.getDocuments.mockResolvedValue([]);
    await deleteDocument('doc-1');
    expect(window.confirm).toHaveBeenCalled();
  });

  it('does nothing if user cancels', async () => {
    window.confirm.mockReturnValue(false);
    await deleteDocument('doc-1');
    expect(api.deleteDocument).not.toHaveBeenCalled();
  });

  it('deletes document and navigates to list', async () => {
    api.deleteDocument.mockResolvedValue({});
    api.getDocuments.mockResolvedValue([]);
    await deleteDocument('doc-1');
    expect(api.deleteDocument).toHaveBeenCalledWith('doc-1');
    expect(mockNavigateTo).toHaveBeenCalledWith('documents');
  });
});

// CHT-1213: doc-edit polish — comment box Cmd/Ctrl+Enter, draft persistence,
// @mention autocomplete, quote-and-comment, keyboard prev/next, auto-linked
// issue IDs, and a visible+retryable comments-fetch failure. All of these
// already existed on the issue detail view; documents had none of them.
describe('viewDocument (CHT-1213 polish)', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="view"></div>
      <div id="document-detail-view" class="hidden">
        <div id="document-detail-content"></div>
      </div>
    `;
    vi.clearAllMocks();
    localStorage.clear();
    vi.spyOn(history, 'pushState').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  describe('comment form', () => {
    it('names the Cmd/Ctrl+Enter shortcut on the button, not in the box, where a phone cut it off (CHT-2100)', async () => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentComments.mockResolvedValue([]);
      await viewDocument('doc-1');
      const textarea = document.getElementById('new-doc-comment');
      expect(textarea.placeholder).toBe('Write a comment…');
      expect(textarea.closest('form').querySelector('[type="submit"]').title).toMatch(/^Comment \((⌘|Ctrl)\+Enter\)$/);
    });

    it('submits the form on Cmd/Ctrl+Enter', async () => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentComments.mockResolvedValue([]);
      await viewDocument('doc-1');
      const textarea = document.getElementById('new-doc-comment');
      const form = textarea.closest('form');
      const requestSubmitSpy = vi.spyOn(form, 'requestSubmit').mockImplementation(() => {});
      textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }));
      expect(requestSubmitSpy).toHaveBeenCalled();
    });

    it('restores a saved comment draft on open', async () => {
      setCommentDraft('doc-1', 'an abandoned comment');
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentComments.mockResolvedValue([]);
      await viewDocument('doc-1');
      expect(document.getElementById('new-doc-comment').value).toBe('an abandoned comment');
    });

    it('saves the comment draft on input', async () => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentComments.mockResolvedValue([]);
      await viewDocument('doc-1');
      const textarea = document.getElementById('new-doc-comment');
      textarea.value = 'typing a comment';
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      expect(getCommentDraft('doc-1')).toBe('typing a comment');
    });

    it('wires up @mention autocomplete on the comment textarea', async () => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentComments.mockResolvedValue([]);
      await viewDocument('doc-1');
      // A team-wide document: no project-scoped agent is offered (CHT-1731).
      expect(mockSetupMentionAutocomplete).toHaveBeenCalledWith('new-doc-comment', 'doc-mention-suggestions', { projectId: null });
    });
  });

  describe('quote-and-comment', () => {
    it('wires up setupQuoteComment against the document container/textarea', async () => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentComments.mockResolvedValue([]);
      await viewDocument('doc-1');
      expect(mockSetupQuoteComment).toHaveBeenCalledWith(expect.objectContaining({
        containerId: 'document-detail-content',
        textareaId: 'new-doc-comment',
      }));
    });

    it('Cmd/Ctrl+Shift+. triggers quoteSelectionIntoComment targeting the doc comment box', async () => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentComments.mockResolvedValue([]);
      await viewDocument('doc-1');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: '.', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }));
      expect(mockQuoteSelectionIntoComment).toHaveBeenCalledWith('new-doc-comment');
    });
  });

  describe('keyboard prev/next', () => {
    beforeEach(async () => {
      api.getDocument.mockImplementation((id) => Promise.resolve({ id, title: `Doc ${id}`, updated_at: '2024-01-01' }));
      api.getDocumentComments.mockResolvedValue([]);
      // Populate the module's documents list so prev/next resolve (CHT-1095's
      // existing computation, keyed off getDocuments()).
      setCurrentTeam({ id: 'team-1' });
      api.getDocuments.mockResolvedValue([
        { id: 'doc-1', title: 'Doc 1', updated_at: '2024-01-01' },
        { id: 'doc-2', title: 'Doc 2', updated_at: '2024-01-01' },
        { id: 'doc-3', title: 'Doc 3', updated_at: '2024-01-01' },
      ]);
      await loadDocuments('team-1');
    });

    afterEach(() => {
      setCurrentTeam(null);
    });

    it('ArrowRight navigates to the next document', async () => {
      await viewDocument('doc-2');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
      // Let the resulting viewDocument('doc-3') promise settle
      await Promise.resolve();
      await Promise.resolve();
      expect(api.getDocument).toHaveBeenCalledWith('doc-3');
    });

    it('ArrowLeft navigates to the previous document', async () => {
      await viewDocument('doc-2');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
      await Promise.resolve();
      await Promise.resolve();
      expect(api.getDocument).toHaveBeenCalledWith('doc-1');
    });

    it('does not navigate when focus is in a text input', async () => {
      await viewDocument('doc-2');
      api.getDocument.mockClear();
      const textarea = document.getElementById('new-doc-comment');
      textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
      await Promise.resolve();
      expect(api.getDocument).not.toHaveBeenCalled();
    });
  });

  describe('comments-fetch failure', () => {
    it('shows an inline error with a Retry action instead of silently omitting the section', async () => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentComments.mockRejectedValue(new Error('network down'));
      await viewDocument('doc-1');
      const content = document.getElementById('document-detail-content');
      expect(content.querySelector('.comments-error')).toBeTruthy();
      const retryBtn = content.querySelector('[data-action="retry-document-comments"]');
      expect(retryBtn).toBeTruthy();
      expect(retryBtn.dataset.documentId).toBe('doc-1');
    });

    it('retry re-loads the document detail view', async () => {
      const retryAction = documentActions['retry-document-comments'];
      expect(retryAction).toBeTypeOf('function');
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentComments.mockResolvedValue([]);
      api.getDocument.mockClear();
      await retryAction(null, { documentId: 'doc-1' });
      expect(api.getDocument).toHaveBeenCalledWith('doc-1');
    });

    it('still renders the comment list normally when the fetch succeeds', async () => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentComments.mockResolvedValue([{ id: 'c1', author_name: 'Alice', content: 'Hi', created_at: '2024-01-01' }]);
      await viewDocument('doc-1');
      const content = document.getElementById('document-detail-content');
      expect(content.querySelector('.comments-error')).toBeNull();
      expect(content.textContent).toContain('Alice');
    });
  });

  describe('auto-linked issue IDs', () => {
    it('links a bare issue ID in the document body', async () => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', content: 'see CHT-402 for context', updated_at: '2024-01-01' });
      api.getDocumentComments.mockResolvedValue([]);
      await viewDocument('doc-1');
      const body = document.querySelector('.document-content');
      const link = body.querySelector('a.issue-link');
      expect(link).toBeTruthy();
      expect(link.textContent).toBe('CHT-402');
    });

    it('links a bare issue ID in a document comment', async () => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentComments.mockResolvedValue([{ id: 'c1', author_name: 'Alice', content: 'blocked by CHT-11', created_at: '2024-01-01' }]);
      await viewDocument('doc-1');
      const commentBody = document.querySelector('.comment-content');
      const link = commentBody.querySelector('a.issue-link');
      expect(link).toBeTruthy();
      expect(link.textContent).toBe('CHT-11');
    });
  });
});

describe('document draft persistence (CHT-1213)', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="modal-title"></div>
      <div id="modal-content"></div>
    `;
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('restores a create-modal draft on open', () => {
    setDocumentDraft('new', { title: 'Draft title', content: 'Draft content', icon: '📝' });
    showCreateDocumentModal();
    expect(document.getElementById('doc-title').value).toBe('Draft title');
    expect(document.getElementById('doc-content').value).toBe('Draft content');
    expect(document.getElementById('doc-icon').value).toBe('📝');
  });

  it('saves a create-modal draft on input', () => {
    showCreateDocumentModal();
    document.getElementById('doc-title').value = 'New title';
    document.getElementById('doc-title').dispatchEvent(new Event('input', { bubbles: true }));
    expect(getDocumentDraft('new')).toEqual(expect.objectContaining({ title: 'New title' }));
  });

  it('clears the create-modal draft after a successful create', async () => {
    setDocumentDraft('new', { title: 'Draft title' });
    document.body.innerHTML = `
      <input id="doc-title" value="Draft title">
      <select id="doc-project"><option value="" selected>Global</option></select>
      <select id="doc-sprint" disabled><option value="">Select project first</option></select>
      <textarea id="doc-content"></textarea>
      <input id="doc-icon" value="">
      <div id="documents-list"></div>
    `;
    setCurrentTeam({ id: 'team-1' });
    api.createDocument.mockResolvedValue({});
    api.getDocuments.mockResolvedValue([]);
    await handleCreateDocument({ preventDefault: vi.fn() });
    expect(getDocumentDraft('new')).toBeNull();
    setCurrentTeam(null);
  });

  // PR #210 review finding 1: the edit modal follows storage.js's DRAFT
  // POLICY — prefill only when the draft's basedOn snapshot matches the live
  // server fields, never silently; on mismatch warn and keep server content.
  describe('edit-modal restore policy', () => {
    const serverDoc = { id: 'doc-1', title: 'Existing', content: 'Server content', icon: '📄' };
    const serverBase = { title: 'Existing', content: 'Server content', icon: '📄' };

    it('prefills a draft whose basedOn matches the server content, with a visible notice', async () => {
      setDocumentDraft('doc-1', { title: 'Existing', content: 'Recovered edit', icon: '📄' }, serverBase);
      api.getDocument.mockResolvedValue(serverDoc);
      await showEditDocumentModal('doc-1');
      expect(document.getElementById('edit-doc-content').value).toBe('Recovered edit');
      const warnEl = document.getElementById('edit-doc-content-draft-warning');
      expect(warnEl.classList.contains('hidden')).toBe(false);
      expect(warnEl.textContent).toContain('Restored');
    });

    it('does NOT prefill a draft whose basedOn mismatches; warns and keeps server content', async () => {
      setDocumentDraft('doc-1', { title: 'Existing', content: 'Stale edit', icon: '📄' },
        { title: 'Existing', content: 'An older version of the content', icon: '📄' });
      api.getDocument.mockResolvedValue(serverDoc);
      await showEditDocumentModal('doc-1');
      expect(document.getElementById('edit-doc-content').value).toBe('Server content');
      const warnEl = document.getElementById('edit-doc-content-draft-warning');
      expect(warnEl.classList.contains('hidden')).toBe(false);
      expect(warnEl.textContent).toContain('not loaded');
      // The stored draft survives untouched — not silently deleted
      expect(getDocumentDraft('doc-1')).toEqual(expect.objectContaining({ content: 'Stale edit' }));
    });

    it('does NOT prefill a draft with no basedOn snapshot (treated as stale)', async () => {
      setDocumentDraft('doc-1', { content: 'Recovered edit' }); // basedOn defaults to null
      api.getDocument.mockResolvedValue(serverDoc);
      await showEditDocumentModal('doc-1');
      expect(document.getElementById('edit-doc-content').value).toBe('Server content');
      expect(document.getElementById('edit-doc-content-draft-warning').classList.contains('hidden')).toBe(false);
    });

    it('shows no warning when there is no draft at all', async () => {
      api.getDocument.mockResolvedValue(serverDoc);
      await showEditDocumentModal('doc-1');
      expect(document.getElementById('edit-doc-content').value).toBe('Server content');
      expect(document.getElementById('edit-doc-content-draft-warning').classList.contains('hidden')).toBe(true);
    });

    it('saves edit-modal drafts with the server snapshot as basedOn on input', async () => {
      api.getDocument.mockResolvedValue(serverDoc);
      await showEditDocumentModal('doc-1');
      const contentEl = document.getElementById('edit-doc-content');
      contentEl.value = 'Fresh edit';
      contentEl.dispatchEvent(new Event('input', { bubbles: true }));
      expect(getDocumentDraft('doc-1')).toEqual(expect.objectContaining({ content: 'Fresh edit' }));
      expect(getDocumentDraftBase('doc-1')).toEqual(serverBase);
    });

    it('clears the draft when the fields return to the server content', async () => {
      api.getDocument.mockResolvedValue(serverDoc);
      await showEditDocumentModal('doc-1');
      const contentEl = document.getElementById('edit-doc-content');
      contentEl.value = 'Fresh edit';
      contentEl.dispatchEvent(new Event('input', { bubbles: true }));
      expect(getDocumentDraft('doc-1')).not.toBeNull();
      contentEl.value = 'Server content';
      contentEl.dispatchEvent(new Event('input', { bubbles: true }));
      expect(getDocumentDraft('doc-1')).toBeNull();
    });
  });

  it('clears the edit-modal draft after a save that committed it', async () => {
    setDocumentDraft('doc-1', { title: 'Updated Title', content: 'Updated content', icon: '' },
      { title: 'Old', content: 'Old content', icon: '' });
    document.body.innerHTML = `
      <input id="edit-doc-title" value="Updated Title">
      <select id="edit-doc-project"><option value="" selected>Global</option></select>
      <select id="edit-doc-sprint" disabled><option value="">None</option></select>
      <textarea id="edit-doc-content">Updated content</textarea>
      <input id="edit-doc-icon" value="">
      <div class="view"></div>
      <div id="document-detail-view" class="hidden"><div id="document-detail-content"></div></div>
    `;
    vi.spyOn(history, 'pushState').mockImplementation(() => {});
    api.updateDocument.mockResolvedValue({});
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Updated', updated_at: '2024-01-01' });
    api.getDocumentComments.mockResolvedValue([]);
    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(getDocumentDraft('doc-1')).toBeNull();
    vi.restoreAllMocks();
  });

  it('a save from the no-prefill path leaves the stale draft untouched', async () => {
    // The stale draft was never loaded into the form; saving unrelated
    // changes must not delete the draft the warning just pointed at
    // (mirrors issue-edit.js's conditional clear).
    setDocumentDraft('doc-1', { title: 'Stale Title', content: 'Stale content', icon: '' },
      { title: 'Even Older', content: 'Even older content', icon: '' });
    document.body.innerHTML = `
      <input id="edit-doc-title" value="Updated Title">
      <select id="edit-doc-project"><option value="" selected>Global</option></select>
      <select id="edit-doc-sprint" disabled><option value="">None</option></select>
      <textarea id="edit-doc-content">Server content</textarea>
      <input id="edit-doc-icon" value="">
      <div class="view"></div>
      <div id="document-detail-view" class="hidden"><div id="document-detail-content"></div></div>
    `;
    vi.spyOn(history, 'pushState').mockImplementation(() => {});
    api.updateDocument.mockResolvedValue({});
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Updated', updated_at: '2024-01-01' });
    api.getDocumentComments.mockResolvedValue([]);
    await handleUpdateDocument({ preventDefault: vi.fn() }, 'doc-1');
    expect(getDocumentDraft('doc-1')).toEqual(expect.objectContaining({ content: 'Stale content' }));
    vi.restoreAllMocks();
  });
});

describe('document create/edit modal Write/Preview toggle (CHT-1213)', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="modal-title"></div>
      <div id="modal-content"></div>
    `;
    vi.clearAllMocks();
  });

  it('renders Write/Preview tabs and a preview pane', () => {
    showCreateDocumentModal();
    expect(document.getElementById('doc-content-tab-write')).toBeTruthy();
    expect(document.getElementById('doc-content-tab-preview')).toBeTruthy();
    expect(document.getElementById('doc-content-preview')).toBeTruthy();
  });

  it('switching to preview renders the markdown and hides the textarea', () => {
    showCreateDocumentModal();
    document.getElementById('doc-content').value = 'Some **markdown**';
    const setModeAction = documentActions['set-doc-editor-mode'];
    expect(setModeAction).toBeTypeOf('function');
    setModeAction(null, { target: 'doc-content', mode: 'preview' });

    const textarea = document.getElementById('doc-content');
    const preview = document.getElementById('doc-content-preview');
    expect(textarea.style.display).toBe('none');
    expect(preview.style.display).toBe('block');
    expect(preview.innerHTML).toContain('Some **markdown**');
  });

  it('switching back to write restores the textarea', () => {
    showCreateDocumentModal();
    const setModeAction = documentActions['set-doc-editor-mode'];
    setModeAction(null, { target: 'doc-content', mode: 'preview' });
    setModeAction(null, { target: 'doc-content', mode: 'write' });

    const textarea = document.getElementById('doc-content');
    const preview = document.getElementById('doc-content-preview');
    expect(textarea.style.display).toBe('block');
    expect(preview.style.display).toBe('none');
  });

  it('works for the edit modal with its own textarea id', async () => {
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Existing', content: 'Body text' });
    await showEditDocumentModal('doc-1');
    expect(document.getElementById('edit-doc-content-tab-write')).toBeTruthy();
    expect(document.getElementById('edit-doc-content-preview')).toBeTruthy();
  });
});

describe('refreshDocumentsListIfActive / refreshDocumentDetailIfViewing (CHT-1213)', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="view"></div>
      <div id="documents-list"></div>
      <div id="document-detail-view" class="hidden">
        <div id="document-detail-content"></div>
      </div>
    `;
    vi.clearAllMocks();
    vi.spyOn(history, 'pushState').mockImplementation(() => {});
    // jsdom doesn't implement scrollTo; a refresh calls it (CHT-2157).
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    resetDocumentRefreshRetry();
    vi.useRealTimers();
    vi.restoreAllMocks();
    setCurrentView('my-issues');
    setCurrentTeam(null);
  });

  it('refreshDocumentsListIfActive re-fetches when the documents view is active', () => {
    setCurrentTeam({ id: 'team-1' });
    setCurrentView('documents');
    api.getDocuments.mockResolvedValue([]);
    refreshDocumentsListIfActive();
    expect(api.getDocuments).toHaveBeenCalled();
  });

  it('refreshDocumentsListIfActive does nothing on a different view', () => {
    setCurrentTeam({ id: 'team-1' });
    setCurrentView('issues');
    api.getDocuments.mockClear();
    refreshDocumentsListIfActive();
    expect(api.getDocuments).not.toHaveBeenCalled();
  });

  // Opening a document from the list calls viewDocument() directly rather
  // than navigateTo(), so getCurrentView() stays 'documents' the whole time
  // a detail view covers the (hidden) list — without a visibility check,
  // every document/comment websocket event would needlessly re-fetch and
  // rebuild the hidden list underneath the open detail view.
  it('refreshDocumentsListIfActive does nothing while a document detail view is open', async () => {
    setCurrentTeam({ id: 'team-1' });
    setCurrentView('documents');
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
    api.getDocumentComments.mockResolvedValue([]);
    await viewDocument('doc-1');

    api.getDocuments.mockClear();
    refreshDocumentsListIfActive();
    expect(api.getDocuments).not.toHaveBeenCalled();
  });

  it('refreshDocumentDetailIfViewing refreshes only the currently-open document', async () => {
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
    api.getDocumentComments.mockResolvedValue([]);
    await viewDocument('doc-1');
    api.getDocument.mockClear();

    refreshDocumentDetailIfViewing('doc-2'); // a different document
    await Promise.resolve();
    expect(api.getDocument).not.toHaveBeenCalled();

    refreshDocumentDetailIfViewing('doc-1'); // the one that's open
    await Promise.resolve();
    expect(api.getDocument).toHaveBeenCalledWith('doc-1');
  });

  describe('refresh mode (CHT-1240)', () => {
    const open = async () => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentComments.mockResolvedValue([]);
      await viewDocument('doc-1');
    };

    it('a document gone during the outage leaves the page with a toast, not a load error', async () => {
      await open();
      showToast.mockClear();
      mockNavigateTo.mockClear();
      api.getDocument.mockRejectedValue(Object.assign(new Error('Not found'), { status: 404 }));

      await viewDocument('doc-1', false, { refresh: true });

      expect(showToast).toHaveBeenCalledWith(expect.stringContaining('deleted'), 'warning');
      expect(showToast).not.toHaveBeenCalledWith(expect.stringContaining('Failed'), expect.anything());
      expect(mockNavigateTo).toHaveBeenCalledWith('documents');
    });

    it('a refresh that resolves after the user opened another document renders nothing', async () => {
      await open();
      let release;
      api.getDocument.mockImplementationOnce(() => new Promise(r => { release = r; }));
      const refresh = viewDocument('doc-1', false, { refresh: true });
      api.getDocument.mockResolvedValue({ id: 'doc-2', title: 'Other', updated_at: '2024-01-02' });
      await viewDocument('doc-2');
      release({ id: 'doc-1', title: 'Stale', updated_at: '2024-01-01' });
      await refresh;

      expect(document.getElementById('document-detail-content').innerHTML).not.toContain('Stale');
      expect(document.getElementById('document-detail-content').innerHTML).toContain('Other');
    });

    it('a 404 on a refresh the user has moved on from says nothing', async () => {
      await open();
      showToast.mockClear();
      mockNavigateTo.mockClear();
      let fail;
      api.getDocument.mockImplementationOnce(() => new Promise((_, rej) => { fail = rej; }));
      const refresh = viewDocument('doc-1', false, { refresh: true });
      api.getDocument.mockResolvedValue({ id: 'doc-2', title: 'Other', updated_at: '2024-01-02' });
      await viewDocument('doc-2');
      fail(Object.assign(new Error('Not found'), { status: 404 }));
      await refresh;

      expect(showToast).not.toHaveBeenCalledWith(expect.stringContaining('deleted'), 'warning');
      expect(mockNavigateTo).not.toHaveBeenCalled();
    });

    it('of two overlapping refreshes, only the later one renders', async () => {
      await open();
      let releaseFirst;
      api.getDocument.mockImplementationOnce(() => new Promise(r => { releaseFirst = r; }));
      const first = viewDocument('doc-1', false, { refresh: true });
      api.getDocument.mockResolvedValueOnce({ id: 'doc-1', title: 'Newer', updated_at: '2024-01-03' });
      await viewDocument('doc-1', false, { refresh: true });
      releaseFirst({ id: 'doc-1', title: 'Older', updated_at: '2024-01-02' });
      await first;

      const html = document.getElementById('document-detail-content').innerHTML;
      expect(html).toContain('Newer');
      expect(html).not.toContain('Older');
    });

    it('a slow click does not render over a newer one', async () => {
      await open();
      let releaseA;
      api.getDocument.mockImplementationOnce(() => new Promise(r => { releaseA = r; }));
      const a = viewDocument('doc-a');
      api.getDocument.mockResolvedValueOnce({ id: 'doc-b', title: 'Bee', updated_at: '2024-01-03' });
      await viewDocument('doc-b');
      releaseA({ id: 'doc-a', title: 'Aye', updated_at: '2024-01-02' });
      await a;

      const html = document.getElementById('document-detail-content').innerHTML;
      expect(html).toContain('Bee');
      expect(html).not.toContain('Aye');
    });

    it('a refresh does not bring back a page the user left', async () => {
      await open();
      let release;
      api.getDocument.mockImplementationOnce(() => new Promise(r => { release = r; }));
      const refresh = viewDocument('doc-1', false, { refresh: true });
      document.getElementById('document-detail-view').classList.add('hidden');  // left
      release({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      await refresh;

      expect(document.getElementById('document-detail-view').classList.contains('hidden')).toBe(true);
    });

    it('openDetailDocumentId is the shown document, and null once the page is left', async () => {
      await open();
      expect(openDetailDocumentId()).toBe('doc-1');
      document.getElementById('document-detail-view').classList.add('hidden');
      expect(openDetailDocumentId()).toBeNull();
    });

    // CHT-2157: a live refresh rebuilt the comment box and dropped focus to
    // <body>, so whatever the viewer kept typing went nowhere.
    describe('keeps the viewer in the comment box (CHT-2157)', () => {
      afterEach(() => {
        localStorage.clear();
      });

      const typeInto = (text, start, end) => {
        const box = document.getElementById('new-doc-comment');
        box.value = text;
        box.dispatchEvent(new Event('input'));  // saves the draft
        box.focus();
        box.setSelectionRange(start, end);
        return box;
      };

      it('keeps focus, text and caret across a live refresh', async () => {
        await open();
        const before = typeInto('half a thought', 5, 9);
        const focusSpy = vi.spyOn(HTMLTextAreaElement.prototype, 'focus');

        api.getDocumentComments.mockResolvedValueOnce([
          { id: 'c-1', content: 'Someone else commented', author_name: 'Bob', created_at: '2024-01-02' },
        ]);
        refreshDocumentDetailIfViewing('doc-1');
        await vi.waitFor(() => {
          expect(document.getElementById('document-detail-content').innerHTML).toContain('Someone else commented');
        });

        const after = document.getElementById('new-doc-comment');
        expect(after).not.toBe(before);
        expect(document.activeElement).toBe(after);
        expect(after.value).toBe('half a thought');
        expect(after.selectionStart).toBe(5);
        expect(after.selectionEnd).toBe(9);
        // Focusing must not scroll the page to the box.
        expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
      });

      it('puts the reader back where they were on the page', async () => {
        await open();
        const scrollY = Object.getOwnPropertyDescriptor(window, 'scrollY');
        Object.defineProperty(window, 'scrollY', { value: 320, configurable: true });
        try {
          window.scrollTo.mockClear();
          await viewDocument('doc-1', false, { refresh: true });
          expect(window.scrollTo).toHaveBeenCalledWith(0, 320);
        } finally {
          if (scrollY) Object.defineProperty(window, 'scrollY', scrollY);
          else delete window.scrollY;
        }
      });

      it('keeps the typed text when the draft could not be saved (storage blocked)', async () => {
        await open();
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
        typeInto('not in storage', 3, 3);
        expect(getCommentDraft('doc-1')).toBeNull();

        await viewDocument('doc-1', false, { refresh: true });

        const after = document.getElementById('new-doc-comment');
        expect(after.value).toBe('not in storage');
        expect(document.activeElement).toBe(after);
        expect(after.selectionStart).toBe(3);
      });

      describe('waits while the comment box is busy, then refreshes', () => {
        const flush = async () => {
          for (let i = 0; i < 20; i++) await Promise.resolve();
        };

        beforeEach(() => {
          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        });

        const expectRetryRenders = async () => {
          api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Fresh title', updated_at: '2024-01-03' });
          await vi.advanceTimersByTimeAsync(DOCUMENT_REFRESH_RETRY_MS);
          await flush();
          expect(document.getElementById('document-detail-content').innerHTML).toContain('Fresh title');
        };

        it('while the @mention list is open', async () => {
          await open();
          const box = typeInto('hi @al', 6, 6);
          document.getElementById('doc-mention-suggestions').classList.remove('hidden');
          api.getDocument.mockClear();

          refreshDocumentDetailIfViewing('doc-1');
          await flush();

          expect(api.getDocument).not.toHaveBeenCalled();
          expect(document.getElementById('new-doc-comment')).toBe(box);

          // Still open when the retry comes round: it waits again.
          await vi.advanceTimersByTimeAsync(DOCUMENT_REFRESH_RETRY_MS);
          await flush();
          expect(api.getDocument).not.toHaveBeenCalled();

          document.getElementById('doc-mention-suggestions').classList.add('hidden');
          await expectRetryRenders();
          expect(document.activeElement).toBe(document.getElementById('new-doc-comment'));
        });

        it('during an IME composition', async () => {
          await open();
          const box = typeInto('kan', 3, 3);
          box.dispatchEvent(new Event('compositionstart'));
          api.getDocument.mockClear();

          refreshDocumentDetailIfViewing('doc-1');
          await flush();

          expect(api.getDocument).not.toHaveBeenCalled();
          expect(document.getElementById('new-doc-comment')).toBe(box);

          box.dispatchEvent(new Event('compositionend'));
          await expectRetryRenders();
        });

        it('when the box gets busy while the refresh is fetching', async () => {
          await open();
          const box = typeInto('hi @al', 6, 6);
          let release;
          api.getDocument.mockImplementationOnce(() => new Promise(r => { release = r; }));
          const refresh = viewDocument('doc-1', false, { refresh: true });
          document.getElementById('doc-mention-suggestions').classList.remove('hidden');
          release({ id: 'doc-1', title: 'Stale title', updated_at: '2024-01-02' });
          await refresh;

          expect(document.getElementById('new-doc-comment')).toBe(box);
          expect(document.getElementById('document-detail-content').innerHTML).not.toContain('Stale title');

          document.getElementById('doc-mention-suggestions').classList.add('hidden');
          await expectRetryRenders();
        });
      });

      it('a refresh does not focus the box when the viewer was not in it', async () => {
        await open();
        document.activeElement?.blur?.();

        await viewDocument('doc-1', false, { refresh: true });

        expect(document.activeElement).toBe(document.body);
      });

      it('opening a document does not carry focus over from the previous one', async () => {
        await open();
        typeInto('draft for one', 0, 0);
        api.getDocument.mockResolvedValue({ id: 'doc-2', title: 'Other', updated_at: '2024-01-02' });

        await viewDocument('doc-2');

        expect(document.activeElement).not.toBe(document.getElementById('new-doc-comment'));
      });
    });
  });

  it('refreshDocumentDetailIfViewing does nothing when no document detail is open', () => {
    api.getDocument.mockClear();
    refreshDocumentDetailIfViewing('doc-1');
    expect(api.getDocument).not.toHaveBeenCalled();
  });

  // CHT-1213 review finding: refreshDocumentDetailIfViewing() would 404
  // trying to re-fetch a just-deleted document — navigate away instead,
  // mirroring ws-handlers.js's handleIssueDeleted.
  describe('handleRemoteDocumentDeleted', () => {
    it('navigates away with a toast when the deleted document is the one open', async () => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentComments.mockResolvedValue([]);
      await viewDocument('doc-1');

      handleRemoteDocumentDeleted('doc-1', 'Test');

      expect(showToast).toHaveBeenCalledWith(expect.stringContaining('Test'), 'warning');
      expect(mockNavigateTo).toHaveBeenCalledWith('documents');
    });

    it('does nothing when the deleted document is not the one open', async () => {
      api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
      api.getDocumentComments.mockResolvedValue([]);
      await viewDocument('doc-1');
      mockNavigateTo.mockClear();

      handleRemoteDocumentDeleted('doc-2', 'Some Other Doc');

      expect(mockNavigateTo).not.toHaveBeenCalled();
    });

    it('does nothing when no document detail is open', () => {
      handleRemoteDocumentDeleted('doc-1', 'Test');
      expect(mockNavigateTo).not.toHaveBeenCalled();
    });
  });
});

// CHT-1224: documents.js:615-648 (handleBulkMove), 653-689 (bulkDeleteDocuments)
// — per-document errors were only console.error'd, and the summary toast was
// just "Moved N, failed M" / "Deleted N, failed M" with no indication which
// documents failed.
describe('bulk actions identify failed documents (CHT-1224)', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="documents-list"></div>
      <div id="doc-select-btn"></div>
      <div id="doc-bulk-actions" class="hidden"></div>
      <select id="bulk-move-project"><option value="proj-2">Project 2</option></select>
    `;
    vi.clearAllMocks();
    setCurrentTeam({ id: 'team-1' });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  afterEach(() => {
    setCurrentTeam(null);
    vi.restoreAllMocks();
  });

  async function selectDocs(docs) {
    api.getDocuments.mockResolvedValue(docs);
    await loadDocuments('team-1');
    enterSelectionMode();
    docs.forEach(d => toggleDocSelection(d.id));
  }

  it('handleBulkMove: names the failed document titles in the warning toast', async () => {
    const docs = [
      { id: 'doc-1', title: 'Doc A', updated_at: '2024-01-01' },
      { id: 'doc-2', title: 'Doc B', updated_at: '2024-01-01' },
    ];
    await selectDocs(docs);

    api.updateDocument.mockImplementation((docId) =>
      docId === 'doc-2' ? Promise.reject(new Error('boom')) : Promise.resolve({})
    );
    api.getDocuments.mockResolvedValue(docs);

    const event = { preventDefault: vi.fn() };
    await handleBulkMove(event);

    expect(showToast).toHaveBeenCalledWith(expect.stringContaining('Doc B'), 'warning');
    expect(showToast).toHaveBeenCalledWith(expect.stringContaining('Moved 1'), 'warning');
  });

  it('bulkDeleteDocuments: names the failed document titles in the warning toast', async () => {
    const docs = [
      { id: 'doc-1', title: 'Doc A', updated_at: '2024-01-01' },
      { id: 'doc-2', title: 'Doc B', updated_at: '2024-01-01' },
    ];
    await selectDocs(docs);

    api.deleteDocument.mockImplementation((docId) =>
      docId === 'doc-1' ? Promise.reject(new Error('boom')) : Promise.resolve({})
    );
    api.getDocuments.mockResolvedValue(docs);

    await bulkDeleteDocuments();

    expect(showToast).toHaveBeenCalledWith(expect.stringContaining('Doc A'), 'warning');
    expect(showToast).toHaveBeenCalledWith(expect.stringContaining('Deleted 1'), 'warning');
  });
});

// CHT-1743: the comment-create response's @mention warnings reach the author.
describe('handleAddDocumentComment clears the posted draft (CHT-2157)', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="view"></div>
      <div id="document-detail-view" class="hidden">
        <div id="document-detail-content"></div>
      </div>
    `;
    vi.clearAllMocks();
    vi.spyOn(history, 'pushState').mockImplementation(() => {});
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
    api.getDocumentComments.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  const typeComment = async (text) => {
    await viewDocument('doc-1');
    const box = document.getElementById('new-doc-comment');
    box.value = text;
    box.dispatchEvent(new Event('input'));  // saves the draft
    expect(getCommentDraft('doc-1')).toBe(text);
  };

  it('a posted comment does not come back in the box after the re-render', async () => {
    await typeComment('posted once');
    api.createDocumentComment.mockResolvedValue({ id: 'c1', content: 'posted once' });

    await handleAddDocumentComment({ preventDefault: vi.fn() }, 'doc-1');

    expect(getCommentDraft('doc-1')).toBeNull();
    expect(document.getElementById('new-doc-comment').value).toBe('');
  });

  // CHT-2157 review I2: a refresh landing while the post is in flight must
  // not put the text being posted back in the box.
  it('a refresh during an in-flight post does not refill the box', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    await typeComment('on its way');
    document.getElementById('new-doc-comment').focus();
    let finish;
    api.createDocumentComment.mockImplementationOnce(() => new Promise(r => { finish = r; }));

    const post = handleAddDocumentComment({ preventDefault: vi.fn() }, 'doc-1');
    await viewDocument('doc-1', false, { refresh: true });
    expect(document.getElementById('new-doc-comment').value).toBe('');

    finish({ id: 'c1', content: 'on its way' });
    await post;
    expect(document.getElementById('new-doc-comment').value).toBe('');
    expect(getCommentDraft('doc-1')).toBeNull();
  });

  it('a failed post after an in-flight refresh puts the text back', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    await typeComment('try again');
    document.getElementById('new-doc-comment').focus();
    let fail;
    api.createDocumentComment.mockImplementationOnce(() => new Promise((_, rej) => { fail = rej; }));

    const post = handleAddDocumentComment({ preventDefault: vi.fn() }, 'doc-1');
    await viewDocument('doc-1', false, { refresh: true });
    fail(new Error('down'));
    await post;

    expect(document.getElementById('new-doc-comment').value).toBe('try again');
    expect(getCommentDraft('doc-1')).toBe('try again');
  });

  it('a failed post leaves newer text typed during it, in the box and the draft', async () => {
    await typeComment('comment A');
    let fail;
    api.createDocumentComment.mockImplementationOnce(() => new Promise((_, rej) => { fail = rej; }));

    const post = handleAddDocumentComment({ preventDefault: vi.fn() }, 'doc-1');
    const box = document.getElementById('new-doc-comment');
    box.value = 'comment B';
    box.dispatchEvent(new Event('input'));
    fail(new Error('down'));
    await post;

    expect(document.getElementById('new-doc-comment').value).toBe('comment B');
    expect(getCommentDraft('doc-1')).toBe('comment B');
  });

  it('a failed post keeps the draft', async () => {
    await typeComment('not sent');
    api.createDocumentComment.mockRejectedValue(new Error('down'));

    await handleAddDocumentComment({ preventDefault: vi.fn() }, 'doc-1');

    expect(getCommentDraft('doc-1')).toBe('not sent');
    expect(document.getElementById('new-doc-comment').value).toBe('not sent');
  });
});

describe('handleAddDocumentComment mention warnings (CHT-1743)', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="view"></div>
      <div id="document-detail-view" class="hidden">
        <div id="document-detail-content"></div>
      </div>
      <textarea id="new-doc-comment"></textarea>
    `;
    vi.clearAllMocks();
    vi.spyOn(history, 'pushState').mockImplementation(() => {});
    api.getDocument.mockResolvedValue({ id: 'doc-1', title: 'Test', updated_at: '2024-01-01' });
    api.getDocumentComments.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('passes the create response to showMentionWarnings after a successful submit', async () => {
    const created = { id: 'c1', content: 'hi @sam', warnings: ['@sam is ambiguous; nobody was notified. Use one of: @sam-lee, @sam-ortiz.'] };
    api.createDocumentComment.mockResolvedValue(created);
    document.getElementById('new-doc-comment').value = 'hi @sam';

    await handleAddDocumentComment({ preventDefault: vi.fn() }, 'doc-1');

    expect(api.createDocumentComment).toHaveBeenCalledWith('doc-1', 'hi @sam');
    expect(showToast).toHaveBeenCalledWith('Comment added!', 'success');
    expect(showMentionWarnings).toHaveBeenCalledWith(created);
  });

  it('does not show mention warnings when the submit fails', async () => {
    api.createDocumentComment.mockRejectedValue(new Error('forbidden'));
    document.getElementById('new-doc-comment').value = 'hi @sam';

    await handleAddDocumentComment({ preventDefault: vi.fn() }, 'doc-1');

    expect(showMentionWarnings).not.toHaveBeenCalled();
    expect(showApiError).toHaveBeenCalledWith('add comment', expect.objectContaining({ message: 'forbidden' }));
  });
});
