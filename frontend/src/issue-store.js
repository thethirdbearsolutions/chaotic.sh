/**
 * Issue store (CHT-1894, epic CHT-1890).
 *
 * Keeps the issue lists the Issues view has already loaded, so going back
 * to a view, or re-applying a filter, renders the rows it had at once while
 * a background request refreshes them. VISION.md: views, Back and filtering
 * show something within 100 ms from loaded data, and the screen is never
 * blanked to refetch.
 *
 * Two maps:
 * - `entities`: issue id -> the latest row seen for it. Every cached list
 *   reads its rows from here, so a /ws update to one issue reaches every
 *   cached list that holds it.
 * - `queries`: query key -> the ordered ids that query returned (plus the
 *   closed-match count shown above a search), least recently used first.
 *
 * Which rows a query holds can drift (a remote edit can move an issue out
 * of a status filter, a remote create belongs to lists we can't know); the
 * background refresh that follows every cached render corrects that. The
 * store only ever answers "what did this query show last time".
 *
 * The current query is kept in step with the `issues` state: every writer
 * of that state (inline edits, quick create, /ws handlers) edits the
 * Issues view's list, so the subscriber below writes it back under the
 * current key. The store is dropped when the team changes.
 */

import { subscribe, getIssues, getCurrentView } from './state.js';

export const MAX_CACHED_QUERIES = 24;

const entities = new Map();
const queries = new Map();
// The view key (team, URL filters, search text) -> the query key last
// loaded for it, so a view can render its cached rows before the sprint
// and label filter options it needs to rebuild its query have loaded.
const views = new Map();
let currentKey = null;

function normalise(value) {
    if (Array.isArray(value)) return [...value].map(String).sort();
    return value;
}

/**
 * A stable key for a set of list params: keys sorted, array values sorted,
 * empty values dropped (they are not sent either).
 */
export function queryKey(params) {
    const entries = Object.entries(params || {})
        .filter(([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0))
        .map(([k, v]) => [k, normalise(v)])
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return JSON.stringify(entries);
}

function touch(key, entry) {
    queries.delete(key);
    queries.set(key, entry);
    while (queries.size > MAX_CACHED_QUERIES) {
        const oldest = queries.keys().next().value;
        queries.delete(oldest);
    }
    pruneEntities();
}

// Drop rows no cached query holds any more, so the store stays bounded by
// MAX_CACHED_QUERIES lists rather than growing with every row ever seen.
function pruneEntities() {
    if (entities.size === 0) return;
    const held = new Set();
    queries.forEach(entry => entry.ids.forEach(id => held.add(id)));
    entities.forEach((_, id) => { if (!held.has(id)) entities.delete(id); });
}

function realRows(issues) {
    return (issues || []).filter(i => i && i.id && !i._isOptimistic);
}

/**
 * Rows the store holds for `key`, in the order the query returned them,
 * or null when it has none. Reading counts as a use for eviction.
 */
export function readQuery(key) {
    const entry = queries.get(key);
    if (!entry) return null;
    touch(key, entry);
    return entry.ids.map(id => entities.get(id)).filter(Boolean);
}

/** The latest row the store holds for an issue, or undefined. */
export function getStoredIssue(id) {
    return entities.get(id);
}

/** Extra values saved with a query (the hidden-closed count). */
export function readQueryMeta(key) {
    return queries.get(key)?.meta || {};
}

/**
 * Store a row, unless the store already has a newer copy (a superseded
 * response must not undo a /ws update). A compact row (no description,
 * CHT-1893) of the same version keeps the description a search row
 * brought, so a cached search still shows its snippets.
 */
/**
 * Whether timestamp `a` is later than `b`. Compared as dates: the server
 * leaves out a zero fraction ("…:00Z" vs "…:00.5Z"), which a string
 * comparison gets wrong (CHT-1921 review M2). Missing stamps are never newer.
 */
export function isNewer(a, b) {
    if (!a || !b) return false;
    const ta = Date.parse(a);
    const tb = Date.parse(b);
    return Number.isNaN(ta) || Number.isNaN(tb) ? a > b : ta > tb;
}

function putEntity(issue) {
    const prev = entities.get(issue.id);
    if (isNewer(prev?.updated_at, issue.updated_at)) return;
    if (issue.description == null && prev?.description != null && prev.updated_at === issue.updated_at) {
        entities.set(issue.id, { ...issue, description: prev.description });
        return;
    }
    entities.set(issue.id, issue);
}

const writeListeners = new Set();

/**
 * Call `fn` after each writeQuery(): the boot cache saves a moment later
 * (CHT-1972). Returns a function that removes it.
 */
export function onQueryWritten(fn) {
    writeListeners.add(fn);
    return () => writeListeners.delete(fn);
}

/** Save a query's result. `meta` keeps whatever it had unless given. */
export function writeQuery(key, issues, meta) {
    if (!Array.isArray(issues)) return;
    const rows = realRows(issues);
    rows.forEach(putEntity);
    const previous = queries.get(key);
    touch(key, { ids: rows.map(i => i.id), meta: meta ?? previous?.meta ?? {} });
    writeListeners.forEach(fn => { try { fn(key); } catch (e) { console.error(e); } });
}

/** Replace a cached query's extra values, leaving its rows alone. */
export function setQueryMeta(key, meta) {
    const entry = queries.get(key);
    if (entry) entry.meta = meta;
}

/** Record a newer copy of an issue for every cached list that holds it. */
export function upsertIssue(issue) {
    if (issue?.id && entities.has(issue.id)) putEntity(issue);
}

/** Forget one query, e.g. after the server refused it (403/404). */
export function dropQuery(key) {
    queries.delete(key);
    views.forEach((k, viewKey) => { if (k === key) views.delete(viewKey); });
    if (currentKey === key) currentKey = null;
    pruneEntities();
}

/** Forget a deleted issue everywhere. */
export function removeIssue(id) {
    entities.delete(id);
    queries.forEach(entry => {
        if (entry.ids.includes(id)) entry.ids = entry.ids.filter(x => x !== id);
    });
}

/** The query whose rows the `issues` state holds right now. */
export function setCurrentQueryKey(key) {
    currentKey = key;
}

export function getCurrentQueryKey() {
    return currentKey;
}

export function rememberView(viewKey, key) {
    views.delete(viewKey);
    views.set(viewKey, key);
    while (views.size > MAX_CACHED_QUERIES) views.delete(views.keys().next().value);
}

/** The query key last loaded for a view, if the store still has its rows. */
export function queryForView(viewKey) {
    const key = views.get(viewKey);
    return key && queries.has(key) ? key : null;
}

/**
 * The most recently used lists, as plain data for the boot cache
 * (CHT-1972): `maxQueries` queries, the rows they hold, and the views that
 * point at them.
 * @param {{maxQueries?: number}} [options]
 */
export function exportIssueStore({ maxQueries = 3 } = {}) {
    const recent = [...queries.entries()].slice(-maxQueries);
    const kept = new Set(recent.map(([key]) => key));
    const ids = new Set();
    recent.forEach(([, entry]) => entry.ids.forEach(id => ids.add(id)));
    return {
        queries: recent.map(([key, entry]) => [key, { ids: [...entry.ids], meta: entry.meta || {} }]),
        entities: [...ids].map(id => entities.get(id)).filter(Boolean),
        views: [...views.entries()].filter(([, key]) => kept.has(key)),
    };
}

/**
 * Load lists saved by exportIssueStore(), under whatever this session has
 * loaded already: a row the store has a newer copy of keeps it, and a
 * query or view it already holds is left alone.
 * @param {ReturnType<typeof exportIssueStore>} snapshot
 */
export function importIssueStore(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.queries)) return;
    const rows = new Map((snapshot.entities || []).filter(r => r?.id).map(r => [r.id, r]));
    snapshot.queries.forEach(([key, entry]) => {
        if (queries.has(key) || !Array.isArray(entry?.ids)) return;
        // Each query's rows go in just before it: touch() prunes rows no
        // query holds yet.
        entry.ids.forEach(id => { if (rows.has(id)) putEntity(rows.get(id)); });
        touch(key, { ids: entry.ids.filter(id => entities.has(id)), meta: entry.meta || {} });
    });
    (snapshot.views || []).forEach(([viewKey, key]) => {
        if (!views.has(viewKey) && queries.has(key)) rememberView(viewKey, key);
    });
}

// What a row shows beyond its own version: labels (a rename edits only
// the label), the sprint, and whether the description (the search
// snippet's source) is present.
function rowSignature(issue) {
    const labels = (issue.labels || []).map(l => `${l.id}:${l.name}:${l.color}`).join(',');
    // The fields a row shows, so a guessed value that never reached the
    // server doesn't read as the same row (CHT-1915 review M3).
    const shown = [issue.status, issue.priority, issue.estimate, issue.assignee_id, issue.issue_type, issue.title,
        // An approval changes this and not updated_at (CHT-2429).
        issue.claim_pending_review ? 1 : 0]
        .map(v => v ?? '').join('|');
    return `${issue.id}|${issue.updated_at}|${issue.sprint_id ?? ''}|${labels}|${issue.description == null ? 0 : 1}|${shown}`;
}

/**
 * Whether two row lists would render the same: same issues, same order,
 * nothing they show changed. Lets a background refresh skip a re-render
 * that would only reset hover and scroll.
 */
export function sameRows(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
        if (rowSignature(a[i]) !== rowSignature(b[i])) return false;
    }
    return true;
}

// ========================================
// Derived rows (CHT-1910)
// ========================================

// Filters a cached query can be narrowed by on the client.
const ARRAY_FILTERS = ['status', 'priority'];
const SCALAR_FILTERS = ['assignee_id', 'sprint_id', 'issue_type'];
// The server reads these filter values as "is empty".
const MEANS_NULL = { assignee_id: 'unassigned', sprint_id: 'no_sprint' };
// Must match exactly: they change which rows come back, or their order,
// in ways the client can't reproduce.
const SAME = ['scope', 'project_id', 'sort_by', 'order', 'limit'];

// Folds like the server's Python str.lower() (CHT-1920). The two can
// differ only on characters newer than Python's Unicode tables, and then
// just until the server's rows replace the derived ones.
const lower = (names) => (names || []).map(n => String(n).toLowerCase());

// Whether every row `target` asks for is among the rows `source` returned
// (given `source` was complete), so filtering `source` gives `target`.
function covers(source, target) {
    if (source.search || target.search || target.sort_by === 'random') return false;
    if (SAME.some(k => (source[k] ?? null) !== (target[k] ?? null))) return false;
    // Only "any of" label matching is reproduced here (the web UI's).
    if (target.label !== undefined && target.label_match !== 'any') return false;
    for (const k of ARRAY_FILTERS) {
        if (source[k] === undefined) continue;
        if (target[k] === undefined || !target[k].every(v => source[k].includes(v))) return false;
    }
    for (const k of SCALAR_FILTERS) {
        if (source[k] !== undefined && source[k] !== target[k]) return false;
    }
    // label is "any of": a narrower set selects fewer rows.
    if (source.label !== undefined) {
        if (target.label === undefined || source.label_match !== target.label_match) return false;
        const allowed = lower(source.label);
        if (!lower(target.label).every(n => allowed.includes(n))) return false;
    }
    // exclude_label: the target must exclude at least what the source did.
    if (source.exclude_label !== undefined) {
        const excluded = lower(target.exclude_label);
        if (!lower(source.exclude_label).every(n => excluded.includes(n))) return false;
    }
    return true;
}

/** A test for whether an issue belongs in the list `target` asks for. */
export function matcher(target) {
    const wanted = target.label === undefined ? null : lower(target.label);
    const unwanted = target.exclude_label === undefined ? null : lower(target.exclude_label);
    return (issue) => {
        for (const k of ARRAY_FILTERS) {
            if (target[k] !== undefined && !target[k].includes(issue[k])) return false;
        }
        for (const k of SCALAR_FILTERS) {
            if (target[k] === undefined) continue;
            const want = target[k] === MEANS_NULL[k] ? null : target[k];
            if ((issue[k] ?? null) !== want) return false;
        }
        if (wanted || unwanted) {
            const names = lower((issue.labels || []).map(l => l.name));
            if (wanted && !wanted.some(n => names.includes(n))) return false;
            if (unwanted && unwanted.some(n => names.includes(n))) return false;
        }
        return true;
    };
}

/**
 * Rows for a query the store has not loaded, filtered on the client from
 * a cached query that covers it (e.g. High priority from the Open list),
 * in that query's order: { rows, complete }, or null when no cached query
 * covers it, or the target is a search or a random sort (the server's to
 * answer). `complete` is false when the source hit its limit, so rows
 * past it may be missing: the caller shows such rows as still loading.
 * The caller replaces them with the server's answer either way
 * (VISION.md: filtering shows something within 100 ms).
 */
export function deriveQuery(params) {
    if (params?.search) return null;
    const target = Object.fromEntries(JSON.parse(queryKey(params)));
    let best = null;
    let bestKey = null;
    queries.forEach((entry, key) => {
        if (best && entry.ids.length >= best.ids.length) return;
        let source;
        try { source = Object.fromEntries(JSON.parse(key)); } catch { return; }
        if (covers(source, target)) { best = entry; bestKey = key; }
    });
    if (!best) return null;
    touch(bestKey, best); // a use: keep it from being evicted first
    const keep = matcher(target);
    const rows = best.ids.map(id => entities.get(id)).filter(issue => issue && keep(issue));
    const limit = target.limit;
    return { rows, complete: !(typeof limit === 'number' && best.ids.length >= limit) };
}

export function clearIssueStore() {
    entities.clear();
    queries.clear();
    views.clear();
    currentKey = null;
}

subscribe((key, value, oldValue) => {
    if (key === 'currentTeam') {
        if ((value?.id ?? null) !== (oldValue?.id ?? null)) clearIssueStore();
        return;
    }
    if (key !== 'issues' || currentKey === null || !queries.has(currentKey)) return;
    // Outside the Issues view the issues state is not that query's list
    // any more (a /ws create is prepended whatever the view).
    if (getCurrentView() !== 'issues') return;
    const entry = queries.get(currentKey);
    writeQuery(currentKey, getIssues(), entry.meta);
});
