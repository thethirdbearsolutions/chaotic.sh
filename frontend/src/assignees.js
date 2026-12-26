/**
 * Assignees module - Assignee management and formatting (CHT-1033)
 *
 * Extracted from app.js to decouple assignee logic from the main application module.
 */

import { principalLabel } from './principal.js';
import { escapeHtml, escapeAttr } from './utils.js';

let assignees = [];

function normalizeMemberAssignee(member) {
    const name = member.user_name || member.name || member.user_email || member.email || 'Unknown';
    return {
        id: member.user_id || member.id,
        name,
        email: member.user_email || member.email || null,
        mention_handle: member.mention_handle || null,
        // A member may be an agent (CHT-1429): the member row's summary says.
        is_agent: !!member.user?.is_agent,
        is_active: member.is_active !== false,
        parent_user_id: member.user?.owner_id || null,
        parent_user_name: member.user?.owner_name || null,
        kind: member.user?.kind || null,
        // The member's summary carries their avatar (CHT-2147).
        avatar_url: member.user?.avatar_url || null,
    };
}

function normalizeAgentAssignee(agent) {
    return {
        id: agent.id,
        name: agent.name,
        email: null,
        mention_handle: agent.mention_handle || null,
        is_agent: true,
        parent_user_id: agent.parent_user_id || null,
        parent_user_name: agent.parent_user_name || null,
        avatar_url: agent.avatar_url || null,
        kind: agent.kind || null,
        registered_by_id: agent.registered_by_id || null,
        idle: agent.idle === true,
        // A lasting owner no session is awake as (CHT-2379): said, never hidden.
        asleep: agent.asleep === true,
        is_active: agent.is_active !== false,
    };
}

/**
 * Build the assignees list from team members and agents.
 * @param {Function} getMembers - Returns current team members
 * @param {Function} getAgents - Returns current team agents
 */
export function buildAssignees(getMembers, getAgents) {
    const memberAssignees = getMembers().map(normalizeMemberAssignee);
    const agentAssignees = getAgents().map(normalizeAgentAssignee);
    // One row per principal: an agent that also holds a membership keeps
    // its agent row, which knows its owner and kind (CHT-1429 review).
    const agentIds = new Set(agentAssignees.map(a => a.id));
    assignees = [...memberAssignees.filter(m => !agentIds.has(m.id)), ...agentAssignees];
    markNamesakes();
    // Views that show assignees (board, issue list) re-render on this, so
    // members or agents that load late or change live show up (CHT-2002).
    notifyAssigneesChanged();
}

/** Mark those here now who share a name, so a picker can tell them apart
 * (CHT-2408). Someone away (idle, deactivated) shares it with nobody. */
function markNamesakes() {
    const here = new Map(); // name -> how many here have it
    const isHere = a => !a.idle && a.is_active !== false;
    assignees.filter(isHere).forEach(a => here.set(nameKey(a), (here.get(nameKey(a)) || 0) + 1));
    assignees.forEach(a => { a.namesake = (here.get(nameKey(a)) || 0) > (isHere(a) ? 1 : 0); });
}

function nameKey(assignee) {
    return assignee.name.trim().replace(/\s+/g, ' ').toLowerCase();
}

const assigneeListeners = new Set();
let notifyQueued = false;

function notifyAssigneesChanged() {
    if (notifyQueued) return;
    notifyQueued = true;
    // After the current task: a team switch rebuilds the list several
    // times in a row (members, then agents), and those coalesce.
    queueMicrotask(() => {
        notifyQueued = false;
        assigneeListeners.forEach(listener => {
            try {
                listener();
            } catch (e) {
                console.error('Assignee listener error:', e);
            }
        });
    });
}

/**
 * Call `render` whenever the assignee list is rebuilt (CHT-2002), once
 * per burst of rebuilds.
 * @param {Function} render
 * @returns {Function} unsubscribe
 */
export function onAssigneesChanged(render) {
    assigneeListeners.add(render);
    return () => assigneeListeners.delete(render);
}

let unknownAssigneeHandler = null;
const askedAbout = new Set();
let unknownQueued = false;
let reloadInFlight = null;

/**
 * What to do when an issue names an assignee the loaded list lacks: an
 * agent created or a person who joined since it loaded (CHT-2002).
 * teams.js reloads the members and agents, which rebuilds the list and
 * repaints the views through onAssigneesChanged. The handler returns (or
 * resolves to) true when it reloaded; false or a failure lets the ids it
 * was asked about be asked about again later (PR #680 review I1, I2).
 * @param {Function|null} handler
 */
export function setUnknownAssigneeHandler(handler) {
    unknownAssigneeHandler = handler;
}

function noteUnknownAssignee(assigneeId) {
    // Not before the list first loads (that load is on its way), and once
    // per id, so an assignee the server no longer lists cannot loop.
    if (!unknownAssigneeHandler || !assignees.length || askedAbout.has(assigneeId)) return;
    askedAbout.add(assigneeId);
    // One reload at a time: it fetches the whole lists, so ids met while
    // it runs (a long list painting in chunks) are covered by it.
    if (unknownQueued || reloadInFlight) return;
    unknownQueued = true;
    queueMicrotask(runUnknownAssigneeHandler);
}

async function runUnknownAssigneeHandler() {
    unknownQueued = false;
    const batch = [...askedAbout].filter(id => !assignees.some(a => a.id === id));
    let reloaded = false;
    reloadInFlight = (async () => {
        try {
            reloaded = (await unknownAssigneeHandler?.()) === true;
        } catch (e) {
            console.error('Unknown-assignee handler error:', e);
        }
    })();
    await reloadInFlight;
    reloadInFlight = null;
    // Not reloaded (a team still loading, a failed request): those ids
    // may be asked about again.
    if (!reloaded) batch.forEach(id => askedAbout.delete(id));
}

export function getAssigneeById(assigneeId) {
    if (!assigneeId) return null;
    const found = assignees.find(a => a.id === assigneeId) || null;
    if (!found) noteUnknownAssignee(assigneeId);
    return found;
}

/** False for someone the loaded list lacks: gone, deactivated, not a member. */
export function canBeAssigned(assigneeId) {
    return !assignees.length || assignees.some(a => a.id === assigneeId);
}

/**
 * canBeAssigned, asking the server again about someone the list lacks: they
 * may only be newer than it. True when that cannot be found out: the server
 * then has the last word.
 */
export async function canBeAssignedNow(assigneeId) {
    if (canBeAssigned(assigneeId) || !unknownAssigneeHandler) return true;
    return await unknownAssigneeHandler() !== true || canBeAssigned(assigneeId);
}

/**
 * An assignee as plain text: "Name", or "Name (agent)" for an agent
 * (CHT-1429). Not escaped. A wrapper of `principalLabel`.
 */
export function formatAssigneeName(assignee) {
    if (!assignee) return null;
    return principalLabel(assignee, { fallback: assignee.is_agent ? 'Agent' : 'User' });
}

export function formatAssigneeOptionLabel(assignee, indentAgent = false) {
    const base = escapeHtml(assignee.name || assignee.email || 'Unknown');
    // Two of one name are told apart by handle, in the owner's place so
    // that a narrow menu does not cut it off (CHT-2408).
    const apart = assignee.namesake && assignee.mention_handle
        ? ` · @${escapeHtml(assignee.mention_handle)}`
        : '';
    if (!assignee.is_agent) {
        return `${base}${apart}`;
    }
    // An agent says it is one (CHT-1429), and whose.
    const what = assignee.kind === 'session' ? 'session' : 'agent';
    const parent = apart
        || (assignee.parent_user_name ? ` (${what} of ${escapeHtml(assignee.parent_user_name)})` : ` (${what})`);
    // `indentAgent`: false, true (under its person) or 2 (a session
    // identity under its registrar, CHT-1501).
    const depth = indentAgent === true ? 1 : Number(indentAgent) || 0;
    const prefix = depth ? `${'&nbsp;&nbsp;'.repeat(depth)}- ` : '';
    return `${prefix}${base}${parent}${assignee.asleep ? ' · asleep' : ''}`;
}

/**
 * The assignee picker's rows: each member, then the agents they hold
 * (indented), each agent followed by the session identities it registered
 * (indent 2, CHT-1501); agents whose holder is not a member come last.
 * Idle session identities are left out unless `includeIdle`, or unless one
 * is `keepId` (the current selection, so a picker still shows it). They
 * stay in the assignee list itself, so an issue already assigned to one
 * still shows its name.
 * `toAssign`: also leave out deactivated agents, who can't be given work.
 * @param {{includeIdle?: boolean, keepId?: string|null, toAssign?: boolean}} [opts]
 */
export function getAssigneeOptionList({ includeIdle = false, keepId = null, toAssign = false } = {}) {
    const shown = assignees.filter(a => a.id === keepId
        || ((includeIdle || !a.idle) && !(toAssign && a.is_active === false)));
    const memberAssignees = shown.filter(a => !a.is_agent);
    const memberIds = new Set(memberAssignees.map(m => m.id));
    const agents = shown.filter(a => a.is_agent);
    const agentIds = new Set(agents.map(a => a.id));
    const byName = (a, b) => a.name.localeCompare(b.name);
    const underRegistrar = a => a.registered_by_id && agentIds.has(a.registered_by_id);

    const sessionsByRegistrar = new Map();
    const agentsByParent = new Map();
    agents.forEach(agent => {
        const [map, key] = underRegistrar(agent)
            ? [sessionsByRegistrar, agent.registered_by_id]
            : [agentsByParent, agent.parent_user_id];
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(agent);
    });

    const options = [];
    const pushAgent = (agent, indent) => {
        options.push({ assignee: agent, indent });
        const sessions = sessionsByRegistrar.get(agent.id) || [];
        sessions.sort(byName).forEach(s => options.push({ assignee: s, indent: 2 }));
    };
    memberAssignees.forEach(member => {
        options.push({ assignee: member, indent: false });
        (agentsByParent.get(member.id) || []).sort(byName).forEach(agent => pushAgent(agent, true));
    });

    const orphanAgents = agents.filter(a => !underRegistrar(a) && !memberIds.has(a.parent_user_id));
    orphanAgents.sort(byName).forEach(agent => pushAgent(agent, false));

    return options;
}

/**
 * Rebuild the assignee filter's options, keeping its selection (and the
 * selection's option even when it is an idle session identity).
 * @param {{keepId?: string|null}} [opts] - an id to keep listed besides
 *   the current selection, and select (CHT-1501)
 */
export function updateAssigneeFilter({ keepId = null } = {}) {
    const assigneeFilter = document.getElementById('assignee-filter');
    if (!assigneeFilter) return;

    const currentSelection = keepId || assigneeFilter.value;

    let options = `
        <option value="">All Assignees</option>
        <option value="me">Assigned to me</option>
        <option value="unassigned">Unassigned</option>
    `;

    getAssigneeOptionList({ keepId: currentSelection }).forEach(({ assignee, indent }) => {
        options += `<option value="${escapeAttr(assignee.id)}">${formatAssigneeOptionLabel(assignee, indent)}</option>`;
    });

    assigneeFilter.innerHTML = options;

    if (currentSelection) {
        assigneeFilter.value = currentSelection;
    }
}

/**
 * Select `assigneeId` in the assignee filter, as a `?assignee=` link asks.
 * An idle session identity has no option until asked for, so add it
 * first: setting a <select> to a value it lacks silently clears it
 * (CHT-1501).
 * @param {string} assigneeId
 */
export function selectAssigneeFilter(assigneeId) {
    const assigneeFilter = document.getElementById('assignee-filter');
    if (!assigneeFilter || !assigneeId) return;
    const listed = Array.from(assigneeFilter.options).some(o => o.value === assigneeId);
    if (!listed && getAssigneeById(assigneeId)) {
        updateAssigneeFilter({ keepId: assigneeId });
    }
    assigneeFilter.value = assigneeId;
}

/**
 * Reset assignees state. Used by tests for isolation.
 */
export function resetAssignees() {
    assignees = [];
    askedAbout.clear();
}
