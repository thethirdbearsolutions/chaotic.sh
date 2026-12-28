/**
 * The fields a team leaves out of its web app (CHT-433, CHT-2790).
 *
 * Display only: the API, CLI and MCP keep every field, and a value a ticket
 * already has is still shown, read-only, where its control would have been.
 * Every place that renders a control for one of these fields asks
 * `fieldShown(name)` first.
 */

import { getCurrentTeam, setCurrentTeam } from './state.js';

/** What a team can hide, in the order the Edit Team dialog lists them. */
export const HIDEABLE_FIELDS = [
    { name: 'issue_type', label: 'Issue types' },
    { name: 'estimate', label: 'Estimates' },
    { name: 'due_date', label: 'Due dates' },
    { name: 'labels', label: 'Labels' },
    { name: 'templates', label: 'Templates' },
];

/** The team's hidden list; [] for a server older than the setting. */
export function hiddenFields(team = getCurrentTeam()) {
    return Array.isArray(team?.hidden_fields) ? team.hidden_fields : [];
}

/** Whether the current team's web app shows this field's controls. */
export function fieldShown(name, team = getCurrentTeam()) {
    return !hiddenFields(team).includes(name);
}

/** Whether two team rows hide different fields. */
export function hiddenFieldsDiffer(a, b) {
    const x = [...hiddenFields(a)].sort();
    const y = [...hiddenFields(b)].sort();
    return x.length !== y.length || x.some((f, i) => f !== y[i]);
}

/**
 * A type worth showing on a team that hides types: anything but the
 * default task, since every ticket has one.
 */
export function typeIsSet(issueType) {
    return !!issueType && issueType !== 'task';
}

const listeners = new Set();
const adopters = new Set();

/** Call `fn` whenever the current team starts hiding other fields. */
export function onHiddenFieldsChanged(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

/**
 * Call `fn(team)` with every fresher copy of the current team taken, so
 * the team menu's row and the team's name on the page follow it.
 */
export function onTeamAdopted(fn) {
    adopters.add(fn);
    return () => adopters.delete(fn);
}

function tell(fns, ...args) {
    for (const fn of fns) {
        try { fn(...args); } catch (e) { console.error('Team listener failed:', e); }
    }
}

/**
 * Take a fresher copy of the current team (from `GET /teams` or a `team`
 * `updated` event), over the one held now. Fields the copy lacks are kept:
 * an event may carry only some. When it hides different fields, whoever
 * listens (onHiddenFieldsChanged) redraws what is on screen; returns
 * whether it did. Another team's row is ignored.
 */
export function adoptTeam(fresh) {
    const current = getCurrentTeam();
    if (!current || !fresh || fresh.id !== current.id) return false;
    // Two changes' events can arrive out of order: an older copy than the
    // one held is not taken (PR #979 review).
    if (fresh.updated_at && current.updated_at && Date.parse(fresh.updated_at) < Date.parse(current.updated_at)) {
        return false;
    }
    const merged = { ...current, ...fresh };
    const changed = hiddenFieldsDiffer(current, merged);
    if (Object.keys(merged).some((k) => JSON.stringify(merged[k]) !== JSON.stringify(current[k]))) {
        setCurrentTeam(merged);
        const name = document.getElementById('current-team-name');
        if (name) name.textContent = merged.name;
        tell(adopters, merged);
    }
    if (changed) tell(listeners);
    return changed;
}
