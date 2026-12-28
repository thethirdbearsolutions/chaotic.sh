/**
 * Teams module for Chaotic frontend
 * Handles team loading, selection, members, and invitations
 */

import { api } from './api.js';
import { escapeHtml, escapeAttr } from './utils.js';
import { showModal, closeModal, showToast, showApiError, isModalOpen } from './ui.js';
import { getCurrentTeam, setCurrentTeam, getCurrentView, getCurrentUser, setLabels } from './state.js';
import { registerActions } from './event-delegation.js';
import { navigateTo, handleRoute } from './router.js';
import { loadProjects, setProjects, updateProjectFilters, chooseCurrentProject, getProjects } from './projects.js';
import { HIDEABLE_FIELDS, hiddenFields, adoptTeam, onTeamAdopted } from './hidden-fields.js';
import { loadTeamAgentsQuiet, setAgents } from './agents.js';
import { importIssueStore } from './issue-store.js';
import { connectWebSocket } from './ws.js';
import { buildAssignees, updateAssigneeFilter, setUnknownAssigneeHandler } from './assignees.js';
import { getAgents } from './agents.js';
import { refreshInboxUnreadCount } from './inbox.js';

// Module state
let teams = [];
let members = [];
let invitations = [];

/**
 * Get current teams list
 * @returns {Array} Current teams
 */
export function getTeams() {
  return teams;
}

/**
 * Set the teams list and redraw the team menu (the boot cache, CHT-1972).
 * @param {Array} list
 */
export function setTeams(list) {
  teams = Array.isArray(list) ? list : [];
  renderTeamList();
}

/** The team's name and description where the page shows them. */
function showTeamName(team) {
  document.getElementById('current-team-name').textContent = team.name;
  const mobileTeamName = document.getElementById('mobile-team-name');
  if (mobileTeamName) mobileTeamName.textContent = team.name;
  const teamDescription = document.getElementById('team-description-text');
  if (teamDescription) {
    teamDescription.textContent = team.description || '';
  }
}

// A fresher copy of the current team (another admin's change, or a fresh
// GET /teams) replaces its row in the team menu too, so switching away and
// back keeps what it hides (PR #980 review).
onTeamAdopted((team) => {
  showTeamName(team);
  if (!teams.some((t) => t.id === team.id)) return;
  teams = teams.map((t) => (t.id === team.id ? { ...t, ...team } : t));
  if (document.getElementById('team-list')) renderTeamList();
});

/**
 * Get current members list
 * @returns {Array} Current members
 */
export function getMembers() {
  return members;
}

/**
 * Set members list (for external updates)
 * @param {Array} newMembers - New members list
 */
export function setMembers(newMembers) {
  members = newMembers;
  announceMembersLoaded();
}

/**
 * Load teams for the current user
 */
export async function loadTeams(request = null) {
  try {
    // `request`: a GET /teams already in flight, so boot can ask for the
    // teams beside /auth/me instead of after it (CHT-1971).
    teams = await (request || api.getMyTeams());
    renderTeamList();
  } catch (e) {
    showApiError('load teams', e);
  }
}

/**
 * Render the team dropdown list
 */
export function renderTeamList() {
  const teamList = document.getElementById('team-list');
  if (teams.length === 0) {
    teamList.innerHTML =
      '<div class="dropdown-item" style="color: var(--text-secondary)">No teams yet</div>';
  } else {
    teamList.innerHTML = teams
      .map(
        (team) => `
            <button class="dropdown-item" data-action="select-team" data-team-json="${escapeAttr(JSON.stringify(team))}">${escapeHtml(team.name)}</button>
        `
      )
      .join('');
  }
}

/**
 * Select a team and load its data
 * @param {Object} team - Team object to select
 * @param {boolean} isInitialLoad - Whether this is the initial page load
 * @param {Object} [options]
 * @param {Object} [options.seed] - a boot-cache snapshot for this team
 *   (CHT-1972): its projects, labels, members, agents and issue lists are
 *   applied at once and the view routed on them, while the same requests
 *   as a load without it refresh them behind the paint.
 */
export async function selectTeam(team, isInitialLoad = false, { seed = null } = {}) {
  loadedTeamId = null;
  setCurrentTeam(team);
  // The last team's invitations are its admins' business, not this team's.
  clearTeamInvitations();
  showTeamName(team);
  // Close dropdown instead of toggle (fix for dropdown staying open)
  document.getElementById('team-dropdown').classList.add('hidden');

  // Connect to WebSocket for real-time updates
  connectWebSocket(team.id);

  if (seed && seedCoversUrl(seed)) {
    let painted = false;
    try {
      applyTeamSeed(seed);
      loadedTeamId = team.id;
      if (isInitialLoad) handleRoute();
      else navigateTo(getCurrentView() || 'my-issues');
      painted = true;
    } catch (e) {
      // A snapshot that cannot be painted is ignored: load from the
      // network as if there were none (PR #517 review I4).
      console.error('Failed to paint from the boot cache:', e);
      loadedTeamId = null;
    }
    if (painted) {
      loadTeamData(team).catch(e => console.error('Failed to refresh team data:', e));
      return;
    }
  }

  // Load team data (including members for assignee dropdown)
  await loadTeamData(team);

  // On initial load, handle the URL route; otherwise navigate to current view
  if (isInitialLoad) {
    handleRoute();
  } else {
    navigateTo(getCurrentView() || 'my-issues');
  }
}

let loadedTeamId = null;

/**
 * The team whose projects, labels, members and agents are all loaded
 * (from the network or the boot cache), or null while a team switch is
 * loading. The boot cache saves only then, so a snapshot never pairs one
 * team with another's data (PR #517 review C1).
 */
export function teamDataLoadedFor() {
  return loadedTeamId && loadedTeamId === getCurrentTeam()?.id ? loadedTeamId : null;
}

/**
 * Tell views that decide on the viewer's role that the member list
 * changed (CHT-2024): the ticket gate shows a human step to any human
 * while the list is empty, and repaints when it arrives.
 */
function announceMembersLoaded() {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('chaotic:members-loaded'));
}
// An issue assigned to someone the loaded list lacks (an agent created, a
// person who joined, since it loaded): reload both lists, quietly, and the
// views repaint with them (CHT-2002).
setUnknownAssigneeHandler(async () => {
  // While a team's data is still loading, that load brings the lists.
  if (!teamDataLoadedFor()) return false;
  const [membersOk, agentsOk] = await Promise.all([
    loadTeamMembersQuiet({ silent: true }),
    loadTeamAgentsQuiet(undefined, { silent: true }),
  ]);
  return membersOk === true && agentsOk === true;
});

/** Test hook. */
export function resetTeamDataLoaded() {
  loadedTeamId = null;
}

async function loadTeamData(team) {
  await Promise.all([
    loadProjects(),
    loadLabels(),
    loadTeamMembersQuiet(),
    loadTeamAgentsQuiet(),
    refreshInboxUnreadCount(),
  ]);
  if (getCurrentTeam()?.id === team.id) loadedTeamId = team.id;
}

/**
 * False when the URL names a project the snapshot does not have (one
 * created since it was saved): painting would pick another project and
 * overwrite the link's (PR #517 review I2).
 */
function seedCoversUrl(seed) {
  const urlProject = new URLSearchParams(window.location.search).get('project');
  // By key or, in older links, by id (CHT-2204).
  const upper = urlProject?.toUpperCase();
  return !urlProject || (Array.isArray(seed.projects) && seed.projects.some(
    p => p.id === urlProject || (typeof p.key === 'string' && p.key.toUpperCase() === upper)));
}

/**
 * Apply a boot-cache snapshot's team data (CHT-1972).
 * @param {Object} seed
 */
function applyTeamSeed(seed) {
  setProjects(Array.isArray(seed.projects) ? seed.projects : []);
  updateProjectFilters();
  chooseCurrentProject();
  setLabels(Array.isArray(seed.labels) ? seed.labels : []);
  members = Array.isArray(seed.members) ? seed.members : [];
  setAgents(seed.agents);
  buildAssignees(getMembers, getAgents);
  updateAssigneeFilter();
  announceMembersLoaded();
  importIssueStore(seed.issues);
}

/**
 * Toggle the team dropdown visibility
 */
export function toggleTeamDropdown() {
  document.getElementById('team-dropdown').classList.toggle('hidden');
}

/**
 * Toggle the user dropdown visibility
 */
export function toggleUserDropdown() {
  document.getElementById('user-dropdown').classList.toggle('hidden');
}

/**
 * Load team members quietly (no UI feedback)
 * @param {Object} [options]
 * @param {boolean} [options.silent] - On failure only log: a background
 *   refresh after a save that succeeded (CHT-1778) shows no error toast.
 */
export async function loadTeamMembersQuiet({ silent = false } = {}) {
  const teamId = getCurrentTeam()?.id;
  if (!teamId) return;
  try {
    const list = await api.getTeamMembers(teamId);
    // A response for a team switched away from is dropped.
    if (getCurrentTeam()?.id !== teamId) return;
    members = list;
    buildAssignees(getMembers, getAgents);
    updateAssigneeFilter();
    announceMembersLoaded();
    return true;
  } catch (e) {
    // CHT-1224: console.error-only silently broke the assignee picker
    // app-wide until the next team switch, with zero user-visible signal.
    console.error('Failed to load team members:', e);
    if (!silent) showApiError('load team members', e);
    return false;
  }
}

// CHT-1226: shared loading skeleton for the three team-management lists
// (members, agents, invitations) — none of them showed any loading state
// before (the DOM just sat at whatever it last rendered while in flight).
function memberListSkeleton() {
  return Array(3).fill(0).map(() => `
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
            </div>
        </div>
    `).join('');
}

// Monotonic request id: a superseded loadTeamMembers() (a double-clicked
// retry, or one racing a team switch) drops its answer (CHT-1226).
let loadTeamMembersRequestId = 0;

/**
 * Load the team's members and redraw People's admin-only controls
 * (CHT-2044: the Team view, which listed them, became People). Fails
 * closed (PR #212 review finding 2): with the fetch failed the viewer's
 * role is unknown, so the members are dropped and the controls hidden.
 */
export async function loadTeamMembers() {
  const teamId = getCurrentTeam()?.id;
  if (!teamId) return;
  const requestId = ++loadTeamMembersRequestId;
  try {
    const fetched = await api.getTeamMembers(teamId);
    if (requestId !== loadTeamMembersRequestId || getCurrentTeam()?.id !== teamId) return;
    members = fetched;
    buildAssignees(getMembers, getAgents);
    updateAssigneeFilter();
    announceMembersLoaded();
  } catch (e) {
    if (requestId !== loadTeamMembersRequestId) return;
    members = [];
    showApiError('load team members', e);
  }
  updateInviteButtonVisibility();
}

/**
 * Whether the current viewer is an admin (or owner) of the currently-loaded
 * team's member list -- derived client-side from the same TeamMemberResponse
 * data the members list already fetched (CHT-1226). Backend gates
 * remove-member/invite-member on `is_team_admin` (admin OR owner,
 * team_service.py:197-202) -- mirrored here so the frontend can hide
 * affordances that would otherwise always 403.
 */
export function isCurrentUserAdmin() {
  const currentUserId = getCurrentUser()?.id;
  const self = members.find((m) => m.user_id === currentUserId);
  return self?.role === 'admin' || self?.role === 'owner';
}

/**
 * Show/hide the Invite Member button based on the viewer's own role. Called
 * after members load, since that's the only source of the viewer's role
 * (CHT-1226).
 */
export function updateInviteButtonVisibility() {
  const admin = isCurrentUserAdmin();
  for (const id of ['invite-member-btn', 'edit-team-btn']) {
    document.getElementById(id)?.classList.toggle('hidden', !admin);
  }
}

// Monotonic request id — lets loadTeamInvitations() drop a response from a
// superseded request (double-clicked Retry, or Retry racing a team switch)
// instead of painting stale data (CHT-1224 PR #211 review finding 2).
let loadTeamInvitationsRequestId = 0;

/**
 * Load team invitations
 */
export async function loadTeamInvitations() {
  if (!getCurrentTeam()) return;

  const requestId = ++loadTeamInvitationsRequestId;
  const teamId = getCurrentTeam().id;
  // CHT-1226: was the only one of the three team lists with no loading
  // state at all -- the DOM just sat at whatever it last rendered.
  const list = document.getElementById('team-invitations-list');
  if (list) list.innerHTML = memberListSkeleton();

  try {
    const fetched = await api.getTeamInvitations(teamId);
    if (requestId !== loadTeamInvitationsRequestId) return; // a newer loadTeamInvitations() has since started — drop this stale response
    if (getCurrentTeam()?.id !== teamId) return; // answered for a team switched away from
    invitations = fetched;
    renderTeamInvitations();
  } catch (e) {
    if (requestId !== loadTeamInvitationsRequestId) return;
    // CHT-1224: a 403 (not an admin) is an expected, silent no-op — but any
    // other failure (network, 500) used to collapse into the same blank
    // list, with zero indication to an actual admin that the request failed.
    if (e?.status === 403) {
      invitations = [];
      renderTeamInvitations();
      return;
    }
    console.error('Failed to load team invitations:', e);
    showInvitationsSection(true);
    // empty-state-error (CHT-1224 PR #211 review finding 3): failure states
    // must be visually distinct from informational/empty boxes.
    document.getElementById('team-invitations-list').innerHTML = `
      <div class="empty-state empty-state-error" style="padding: 1rem">
        <h3>Couldn't load invitations</h3>
        <button class="btn btn-secondary btn-small" data-action="retry-load-team-invitations">Retry</button>
      </div>
    `;
  }
}

/**
 * Forget the invitations shown: on a team switch, and when the viewer is
 * not (or no longer known to be) an admin. Bumps the request id so a load
 * still in flight cannot repaint them.
 */
export function clearTeamInvitations() {
  loadTeamInvitationsRequestId++;
  invitations = [];
  renderTeamInvitations();
}

/** People's Pending invitations section shows only while it has something. */
function showInvitationsSection(show) {
  document.getElementById('people-invitations')?.classList.toggle('hidden', !show);
}

/**
 * Render the team invitations list: People's Pending invitations section,
 * hidden when there are none (CHT-2044).
 */
export function renderTeamInvitations() {
  const list = document.getElementById('team-invitations-list');
  if (!list) return;
  const count = document.getElementById('people-invitations-count');
  if (count) count.textContent = String(invitations.length);
  showInvitationsSection(invitations.length > 0);
  if (invitations.length === 0) {
    list.innerHTML = '';
    return;
  }

  // Same admin gate as Remove/Invite (PR #212 review finding 3). Today this
  // is usually masked upstream -- the invitations list endpoint itself 403s
  // for non-admins -- but the gate stops relying on that backend policy and
  // covers a demoted admin whose stale list is still on screen.
  const canManageInvitations = isCurrentUserAdmin();
  list.innerHTML = invitations
    .map(
      (inv) => `
        <div class="list-row-2line">
            <div class="list-row-main">
                <div class="list-row-title">${escapeHtml(inv.email)}</div>
                <div class="list-row-sub">Invited as ${escapeHtml(inv.role)} · expires ${new Date(inv.expires_at).toLocaleDateString()}</div>
            </div>
            ${canManageInvitations ? `<div class="list-row-right">
            <button class="btn btn-secondary btn-small" data-action="issue-invitation-code" data-invitation-id="${escapeAttr(inv.id)}" title="For an invitee whose verification email never arrives">Code for invitee</button>
            <button class="btn btn-danger-outline btn-small" data-action="delete-invitation" data-invitation-id="${escapeAttr(inv.id)}">Cancel</button>
            </div>` : ''}
        </div>
    `
    )
    .join('');
}

/**
 * Show the invite modal
 */
export function showInviteModal() {
  document.getElementById('modal-title').textContent = 'Invite Team Member';
  document.getElementById('modal-content').innerHTML = `
        <form data-action="invite-member">
            <div class="form-group">
                <label for="invite-email">Email</label>
                <input type="email" id="invite-email" required>
            </div>
            <div class="form-group">
                <label for="invite-role">Role</label>
                <select id="invite-role">
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                </select>
            </div>
            <button type="submit" class="btn btn-primary">Send Invitation</button>
        </form>
    `;
  showModal();
}

/**
 * Handle invite form submission
 * @param {Event} event - Form submit event
 */
export async function handleInvite(event) {
  event.preventDefault();
  const email = document.getElementById('invite-email').value;
  const role = document.getElementById('invite-role').value;

  try {
    const invitation = await api.createInvitation(getCurrentTeam().id, email, role);
    await loadTeamInvitations();
    if (invitation && invitation.accept_url) {
      showInviteLink(email, inviteLinkForDisplay(invitation.accept_url), invitation.email_queued === true);
      return false;
    }
    // Only a server before CHT-1824 (with SMTP) sends no link. This page
    // is served by the server it talks to, so that should not happen;
    // if it does, do not claim the email was delivered.
    closeModal();
    showToast("Invitation created. An email was queued; delivery isn't confirmed.", 'info');
  } catch (e) {
    if (isPendingInvitationRefusal(e)) {
      showToast(`${e.message} Its Cancel button is under Pending Invitations.`, 'error');
    } else {
      showApiError('send invitation', e);
    }
  }
  return false;
}

/**
 * The 409 for an address that already has a live invitation (CHT-1824):
 * the structured one, or the plain-text one from an older server.
 * @param {Error} e - The error api.js threw
 * @returns {boolean}
 */
export function isPendingInvitationRefusal(e) {
  if (e?.status !== 409) return false;
  const detail = e.detail;
  if (detail && typeof detail === 'object') return detail.error_code === 'invitation_pending';
  return typeof detail === 'string' && detail.includes('pending invitation');
}

/**
 * Whether a URL host names only this machine (CHT-1822). That covers
 * loopback (localhost, *.localhost, 127.0.0.0/8, ::1, ::ffff:127.x.y.z)
 * and unspecified (0.0.0.0, ::). The host is read with the browser's own
 * URL parser, so 127.1, 2130706433 and 0x7f.1 count as 127.0.0.1. Keep
 * this in step with backend/app/utils/local_host.py and
 * cli/src/cli/local_host.py; all three are tested against
 * testdata/local-hosts.json.
 * @param {string} host - A URL hostname, IPv6 with or without brackets
 * @returns {boolean}
 */
export function isLocalHost(host) {
  let h = String(host ?? '').trim();
  if (!h || /[/?#@\\\s%]/.test(h)) return false;
  if (h.includes(':') && !h.startsWith('[')) h = `[${h}]`;
  let hostname;
  try {
    hostname = new URL(`http://${h}/`).hostname;
  } catch {
    return false;
  }
  hostname = hostname.replace(/\.$/, '');
  if (hostname === 'localhost' || hostname.endsWith('.localhost')) return true;
  // The URL parser has already put IPv4 and IPv6 in canonical form.
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) || hostname === '0.0.0.0') return true;
  return /^\[::(1|ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}|ffff:0:0)?\]$/.test(hostname);
}

/**
 * The accept link to show (CHT-1822). The server builds it from
 * APP_BASE_URL, which defaults to http://localhost:24267; a server that
 * never set it hands out a link no remote invitee can open. When the link
 * names a local-only host (isLocalHost) and this page was not loaded from one, rebuild it
 * on the origin the admin actually reached, keeping only the path
 * (/invite/<token>) from the server's link. Anything else is left as is.
 * @param {string} acceptUrl - accept_url from the create response
 * @param {string} [origin] - this page's origin (window.location.origin)
 * @returns {string}
 */
export function inviteLinkForDisplay(acceptUrl, origin = window.location.origin) {
  let parsed;
  let here;
  try {
    parsed = new URL(acceptUrl);
    here = new URL(origin);
  } catch {
    return acceptUrl;
  }
  if (!isLocalHost(parsed.hostname) || isLocalHost(here.hostname)) return acceptUrl;
  return here.origin + parsed.pathname;
}

/**
 * The invitation link (CHT-1794). The create answer is the only place it
 * is ever shown, so say so. With SMTP the server only queued an email,
 * so say delivery isn't confirmed and offer the link as well (CHT-1824).
 * @param {string} email - Invited address
 * @param {string} acceptUrl - The /invite/<token> link
 * @param {boolean} [emailQueued] - Whether the server queued an email too
 */
export function showInviteLink(email, acceptUrl, emailQueued = false) {
  const safeEmail = escapeHtml(email);
  const note = emailQueued
    ? `An email was queued to ${safeEmail}; delivery isn't confirmed, so you can also pass on this link. You won't be able to see it again.`
    : `This server does not send email: send this link to ${safeEmail} yourself. You won't be able to see it again.`;
  document.getElementById('modal-title').textContent = 'Invitation Created';
  document.getElementById('modal-content').innerHTML = `
        <div class="api-key-created">
            <p class="warning-text">${note}</p>
            <div class="api-key-display">
                <code id="invite-link">${escapeHtml(acceptUrl)}</code>
                <button type="button" class="btn btn-secondary" data-action="copy-invite-link">Copy link</button>
            </div>
            <button type="button" class="btn btn-secondary" data-action="dismiss-invite-link">Done</button>
        </div>
    `;
  // Replacing the invite form in place keeps the modal's opener (the
  // Invite button) as where focus returns on close; showModal() again
  // would record the submit button just removed.
  if (!isModalOpen()) showModal();
  document.querySelector('[data-action="copy-invite-link"]')?.focus();
  forgetInviteLinkOnClose();
}

/**
 * Take the link out of the DOM once the modal closes, by any path (Done,
 * Escape, the overlay): it is a credential, shown once.
 */
function forgetInviteLinkOnClose(elementId = 'invite-link') {
  const overlay = document.getElementById('modal-overlay');
  if (!overlay || typeof MutationObserver === 'undefined') return;
  const observer = new MutationObserver(() => {
    if (!overlay.classList.contains('hidden')) return;
    observer.disconnect();
    const secret = document.getElementById(elementId);
    if (secret) document.getElementById('modal-content').innerHTML = '';
  });
  observer.observe(overlay, { attributes: true, attributeFilter: ['class'] });
}

/**
 * Copy the invitation link. Without a clipboard (insecure context,
 * denied), select it so it can be copied by hand.
 */
export async function copyInviteLink() {
  const el = document.getElementById('invite-link');
  if (!el) return;
  try {
    await navigator.clipboard.writeText(el.textContent);
    showToast('Invitation link copied', 'success');
  } catch {
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    showToast('Could not copy: the link is selected, copy it by hand', 'error');
  }
}

/**
 * A code that lets the account at a pending invitation's address accept
 * that invitation (CHT-1828), for an invitee whose verification email
 * never arrives. It does not verify the address.
 * @param {string} invitationId - Pending invitation ID
 */
export async function issueInvitationCode(invitationId) {
  let issued;
  try {
    issued = await api.issueInvitationVerificationCode(getCurrentTeam().id, invitationId);
  } catch (e) {
    showApiError('get a verification code', e);
    return;
  }
  showInvitationCode(issued);
}

/**
 * The account's signup time against the invitation's creation: an
 * account made before the invitation went out was not made for it.
 * @param {string} signedUp - ISO time
 * @param {string} invited - ISO time
 * @returns {string}
 */
export function signedUpRelative(signedUp, invited) {
  const a = new Date(signedUp).getTime();
  const b = new Date(invited).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 'invitation time unknown';
  const seconds = Math.abs(a - b) / 1000;
  let span;
  if (seconds < 3600) span = `${Math.max(1, Math.round(seconds / 60))} min`;
  else if (seconds < 2 * 86400) span = `${Math.round(seconds / 3600)} h`;
  else span = `${Math.round(seconds / 86400)} days`;
  return `${span} ${a >= b ? 'after' : 'before'} the invitation was created`;
}

/**
 * Show an issued code with the account it is for. The channel rule
 * comes first: the name shown is chosen by whoever signed up.
 * @param {object} issued - The server's answer
 */
export function showInvitationCode(issued) {
  const account = issued?.account || {};
  const signedUp = account.created_at ? new Date(account.created_at).toLocaleString() : '';
  const relative = signedUpRelative(account.created_at, issued?.invitation_created_at);
  const expires = issued?.expires_at ? new Date(issued.expires_at).toLocaleTimeString() : '';
  document.getElementById('modal-title').textContent = 'Invitation Code';
  document.getElementById('modal-content').innerHTML = `
        <div class="api-key-created">
            <p class="warning-text">Send this code only through a channel you already trust for the invitee, never to whoever asked you for it. Anyone who saw the link can sign up with their address and ask, and chooses the name shown below.</p>
            <p>The account it is for:</p>
            <ul class="invitation-code-account">
                <li>Name: <strong>${escapeHtml(account.name || '')}</strong></li>
                <li>Email: ${escapeHtml(account.email || '')}</li>
                <li>Signed up: ${escapeHtml(signedUp)} (${escapeHtml(relative)})</li>
                <li>Already in a team: ${account.member_of_any_team ? 'yes' : 'no'}</li>
            </ul>
            <p class="warning-text">A signup shortly after you sent the link fits both the invitee and someone who saw the link: confirm with the invitee directly. One that predates the invitation was not made from the link, but check that the invitee recognises it. If they don't, don't give out the code: cancel the invitation.</p>
            <div class="api-key-display">
                <code id="invitation-code">${escapeHtml(issued?.code || '')}</code>
            </div>
            <p>Expires at ${escapeHtml(expires)}. It lets that account accept this invitation only: they enter it on the invitation page, or run <code>chaotic team accept-invite &lt;link&gt; --code &lt;code&gt;</code>. You won't be able to see it again.</p>
            <button type="button" class="btn btn-secondary" data-action="dismiss-invite-link">Done</button>
        </div>
    `;
  if (!isModalOpen()) showModal();
  forgetInviteLinkOnClose('invitation-code');
}

/**
 * Remove a member from the team
 * @param {string} userId - User ID to remove
 */
export async function removeMember(userId) {
  if (!confirm('Are you sure you want to remove this member?')) return;

  try {
    await api.removeMember(getCurrentTeam().id, userId);
    await loadTeamMembers();
    showToast('Member removed!', 'success');
    // People shows the roster; it listens rather than being imported here.
    window.dispatchEvent(new CustomEvent('chaotic:member-removed', { detail: { userId } }));
  } catch (e) {
    showApiError('remove member', e);
  }
}

/**
 * Delete an invitation
 * @param {string} invitationId - Invitation ID to delete
 */
export async function deleteInvitation(invitationId) {
  try {
    await api.deleteInvitation(getCurrentTeam().id, invitationId);
    await loadTeamInvitations();
    showToast('Invitation canceled!', 'success');
  } catch (e) {
    showApiError('cancel invitation', e);
  }
}

/**
 * Show the create team modal
 */
export function showCreateTeamModal() {
  toggleTeamDropdown();
  document.getElementById('modal-title').textContent = 'Create Team';
  document.getElementById('modal-content').innerHTML = `
        <form data-action="create-team">
            <div class="form-group">
                <label for="team-name">Team Name</label>
                <input type="text" id="team-name" required>
            </div>
            <div class="form-group">
                <label for="team-key">Team Key (2-10 uppercase letters/numbers)</label>
                <input type="text" id="team-key" pattern="[A-Z0-9]{2,10}" required
                    style="text-transform: uppercase">
            </div>
            <div class="form-group">
                <label for="team-description">Description</label>
                <textarea id="team-description"></textarea>
            </div>
            <button type="submit" class="btn btn-primary">Create Team</button>
        </form>
    `;
  showModal();
}

/**
 * What hiding estimates leaves standing in this team's projects (CHT-433
 * design): budgets still count points, and a project that needs an
 * estimate to claim still does.
 */
function estimateNotes() {
  const projects = getProjects();
  const names = (list) => list.map((p) => `“${p.name}”`).join(', ');
  const verb = (list, one, many) => (list.length === 1 ? one : many);
  // Whether any sprint has a budget isn't known here: say it always.
  const notes = ['Sprint budgets still count estimates.'];
  const blocking = projects.filter((p) => p.unestimated_handling === 'block_until_estimated');
  if (blocking.length) {
    notes.push(`${names(blocking)} ${verb(blocking, "doesn't", "don't")} let a ticket without an estimate be closed, which can then be set only from the CLI or by showing estimates again.`);
  }
  const needing = projects.filter((p) => p.require_estimate_on_claim);
  if (needing.length) {
    notes.push(`${names(needing)} still ${verb(needing, 'needs', 'need')} an estimate to start a ticket, which can then be set only from the CLI or by showing estimates again.`);
  }
  return notes;
}

/**
 * The Fields section of Edit Team, for admins (CHT-2790): a switch per
 * field the team can leave out of its web app.
 */
function renderFieldsSection(team) {
  const hidden = hiddenFields(team);
  const notes = estimateNotes();
  return `
            <fieldset class="form-group team-fields" id="team-fields" aria-describedby="team-fields-hint" data-hidden-at-open="${escapeAttr(hidden.join(','))}">
                <legend>Fields shown in the web app</legend>
                <small class="form-hint" id="team-fields-hint">Show these in this team's web app. Hiding one changes only what the web app shows: nothing is deleted, a value a ticket already has still shows, and the CLI and agents can still set it.</small>
                ${HIDEABLE_FIELDS.map(({ name, label }) => `
                <label class="checkbox-label">
                    <input type="checkbox" data-team-field="${escapeAttr(name)}" ${hidden.includes(name) ? '' : 'checked'}${name === 'estimate' ? ` aria-describedby="${notes.map((_, i) => `team-field-note-${i}`).join(' ')}"` : ''}>
                    ${escapeHtml(label)}
                </label>
                ${name === 'estimate' ? notes.map((n, i) => `<small class="form-hint team-field-note" id="team-field-note-${i}">${escapeHtml(n)}</small>`).join('') : ''}`).join('')}
            </fieldset>`;
}

/**
 * Show the edit team modal
 */
export function showEditTeamModal() {
  if (!getCurrentTeam()) return;
  document.getElementById('modal-title').textContent = 'Edit Team';
  document.getElementById('modal-content').innerHTML = `
        <form data-action="update-team">
            <div class="form-group">
                <label for="team-name">Team Name</label>
                <input type="text" id="team-name" value="${escapeAttr(getCurrentTeam().name)}" required>
            </div>
            <div class="form-group">
                <label for="team-key">Team Key</label>
                <input type="text" id="team-key" value="${escapeAttr(getCurrentTeam().key)}" disabled class="input-disabled">
                <small class="form-hint">Team key cannot be changed</small>
            </div>
            <div class="form-group">
                <label for="team-description">Description</label>
                <textarea id="team-description">${escapeHtml(getCurrentTeam().description || '')}</textarea>
            </div>
            ${isCurrentUserAdmin() && Array.isArray(getCurrentTeam().hidden_fields) ? renderFieldsSection(getCurrentTeam()) : ''}
            <div class="form-actions">
                <button type="submit" class="btn btn-primary">Save Changes</button>
            </div>
        </form>
    `;
  showModal();
}

/**
 * Handle create team form submission
 * @param {Event} event - Form submit event
 */
export async function handleCreateTeam(event) {
  event.preventDefault();
  const data = {
    name: document.getElementById('team-name').value,
    key: document.getElementById('team-key').value.toUpperCase(),
    description: document.getElementById('team-description').value,
  };

  try {
    const team = await api.createTeam(data);
    await loadTeams();
    await selectTeam(team);
    closeModal();
    showToast('Team created!', 'success');
  } catch (e) {
    showApiError('create team', e);
  }
  return false;
}

/**
 * Handle update team form submission
 * @param {Event} event - Form submit event
 */
export async function handleUpdateTeam(event) {
  event.preventDefault();
  if (!getCurrentTeam()) return false;
  const data = {
    name: document.getElementById('team-name').value,
    description: document.getElementById('team-description').value,
  };
  // Only the switches turned since the dialog opened, applied to the list
  // as it is when saved, so another admin's change meanwhile stays (CHT-2800).
  const fields = document.getElementById('team-fields');
  const hiddenAtOpen = new Set((fields?.dataset.hiddenAtOpen || '').split(',').filter(Boolean));
  const hide = [];
  const show = [];
  fields?.querySelectorAll('[data-team-field]').forEach((box) => {
    const name = box.dataset.teamField;
    if (!box.checked && !hiddenAtOpen.has(name)) hide.push(name);
    if (box.checked && hiddenAtOpen.has(name)) show.push(name);
  });
  if (hide.length) data.hide_fields = hide;
  if (show.length) data.show_fields = show;

  try {
    const updated = await api.updateTeam(getCurrentTeam().id, data);
    adoptTeam(updated);
    showTeamName(updated);
    await loadTeams();
    closeModal();
    showToast('Team updated!', 'success');
  } catch (e) {
    showApiError('update team', e);
  }
  return false;
}

/**
 * Load labels for the current team
 */
export async function loadLabels() {
    const teamId = getCurrentTeam()?.id;
    if (!teamId) return;
    try {
        const labels = await api.getLabels(teamId);
        if (getCurrentTeam()?.id !== teamId) return;
        setLabels(labels);
    } catch (e) {
        // CHT-1224: was console.error-only — silently broke every label
        // picker app-wide (issue-creation, issues-filter, document labels)
        // until the next team switch, with zero user-visible signal.
        console.error('Failed to load labels:', e);
        showApiError('load labels', e);
    }
}

// Set up dropdown close handlers
document.addEventListener('click', (e) => {
  if (
    !e.target.closest('.team-selector') &&
    !e.target.closest('#team-dropdown')
  ) {
    const dropdown = document.getElementById('team-dropdown');
    if (dropdown) {
      dropdown.classList.add('hidden');
    }
  }
  if (!e.target.closest('.user-menu') && !e.target.closest('#user-dropdown')) {
    const dropdown = document.getElementById('user-dropdown');
    if (dropdown) {
      dropdown.classList.add('hidden');
    }
  }
});

// ========================================
// Event Delegation Actions
// ========================================

registerActions({
  'select-team': (event, dataset) => {
    selectTeam(JSON.parse(dataset.teamJson));
  },
  'remove-member': (event, dataset) => {
    if (event?.type && event.type !== 'click') return; // Enter fires keydown and click
    removeMember(dataset.userId);
  },
  'delete-invitation': (event, dataset) => {
    if (event?.type && event.type !== 'click') return; // Enter fires keydown and click
    deleteInvitation(dataset.invitationId);
  },
  'issue-invitation-code': (event, dataset) => {
    if (event?.type && event.type !== 'click') return; // Enter fires keydown and click
    issueInvitationCode(dataset.invitationId);
  },
  'retry-load-team-invitations': () => {
    loadTeamInvitations();
  },
  'invite-member': (event) => {
    handleInvite(event);
  },
  'copy-invite-link': () => {
    copyInviteLink();
  },
  'dismiss-invite-link': () => {
    closeModal();
  },
  'create-team': (event) => {
    handleCreateTeam(event);
  },
  'update-team': (event) => {
    handleUpdateTeam(event);
  },
});

