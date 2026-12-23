/**
 * The one place that holds data.
 *
 * Everything a screen shows is read from memory here, so nothing waits for
 * the network. A change is laid over the server's copy at once, sent, and
 * taken off again if the server says no. Every change goes on one undo stack.
 */
import { useSyncExternalStore } from 'react';
import type { Activity, Approval, Comment, Entry, Issue, Label, Patch, Person, Project, Relation, Sprint } from './types.ts';

// ---- telling React ----------------------------------------------------------
let version = 0;
const listeners = new Set<() => void>();
export function changed() { version++; derived.clear(); listeners.forEach((l) => l()); }
export const useData = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => version);

/** Something worked out from the data, kept until the data changes. */
const derived = new Map<string, unknown>();
export function derive<T>(key: string, make: () => T): T {
    if (!derived.has(key)) derived.set(key, make());
    return derived.get(key) as T;
}

// ---- the data ---------------------------------------------------------------
export const data = {
    ready: false, live: false, me: '', team: { id: '', name: '' }, teams: [] as { id: string; name: string }[],
    projects: [] as Project[], people: new Map<string, Person>(), labels: [] as Label[], sprints: [] as Sprint[],
    issues: new Map<string, Issue>(), byKey: new Map<string, string>(),
    inbox: [] as Entry[], approvals: new Map<string, Approval[]>(), blockers: new Map<string, string[]>(),
    comments: new Map<string, Comment[]>(), activity: new Map<string, Activity[]>(), relations: new Map<string, Relation[]>(),
};
const server = new Map<string, Issue>();
const waiting = new Map<string, { patch: Patch }[]>();

function lay(id: string) {
    const base = server.get(id);
    if (!base) { const was = data.issues.get(id); if (was) data.byKey.delete(was.identifier); data.issues.delete(id); return; }
    let now = base;
    for (const { patch } of waiting.get(id) ?? []) {
        const { label_ids, ...rest } = patch;
        now = { ...now, ...rest };
        if (label_ids) now.labels = label_ids.map((l) => data.labels.find((x) => x.id === l)!).filter(Boolean);
        if (patch.status === 'done' && base.status !== 'done') now.completed_at = new Date().toISOString();
    }
    data.issues.set(id, now);
    data.byKey.set(now.identifier, id);
}
function take(issue: Issue) { server.set(issue.id, issue); lay(issue.id); }

export const activeSprint = (project: string) => data.sprints.find((s) => s.project_id === project && s.status === 'active');
export const issueOf = (key: string) => data.issues.get(data.byKey.get(key) ?? '');
export const childrenOf = (id: string) => derive('children', () => {
    const by = new Map<string, Issue[]>();
    for (const i of data.issues.values()) if (i.parent_id) (by.get(i.parent_id) ?? by.set(i.parent_id, []).get(i.parent_id)!).push(i);
    return by;
}).get(id) ?? [];
export const isOpen = (i: Issue) => i.status !== 'done' && i.status !== 'canceled';
export const openBlockers = (id: string) => (data.blockers.get(id) ?? []).filter((b) => { const i = data.issues.get(b); return i && isOpen(i); });

// ---- the server -------------------------------------------------------------
export const token = { get: () => localStorage.getItem('chaotic_token') ?? '', set: (t: string) => localStorage.setItem('chaotic_token', t) };
export class Refusal extends Error { constructor(message: string, public code = '', public status = 0, public detail: any = null) { super(message); } }

export async function api<T>(method: string, path: string, body?: unknown, keepalive = false): Promise<T> {
    let res: Response;
    try {
        res = await fetch(path.startsWith('/api') ? path : `/api${path}`, {
            method, keepalive,
            headers: { Authorization: `Bearer ${token.get()}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
    } catch { throw new Refusal('The server cannot be reached'); }
    if (res.ok) return res.status === 204 ? (null as T) : res.json();
    if (res.status === 401 && data.ready) { token.set(''); location.reload(); }
    const detail = (await res.json().catch(() => ({}))).detail;
    throw new Refusal(typeof detail === 'string' ? detail : detail?.message ?? `The server said ${res.status}`, detail?.error_code, res.status, detail);
}

const load = {
    async issues() {
        const all = await api<Issue[]>('GET', `/issues?team_id=${data.team.id}&limit=20000`);
        const seen = new Set(all.map((i) => i.id));
        for (const id of [...server.keys()]) if (!seen.has(id)) { server.delete(id); lay(id); }
        all.forEach(take);
    },
    async people() {
        const all = await api<Person[]>('GET', `/teams/${data.team.id}/roster`);
        data.people = new Map(all.map((p) => [p.user_id, p]));
    },
    async labels() { data.labels = (await api<Label[]>('GET', `/teams/${data.team.id}/labels?limit=1000`)).sort((a, b) => a.name.localeCompare(b.name)); },
    async inbox() {
        const all = await api<Entry[]>('GET', `/inbox?team_id=${data.team.id}&limit=200`);
        data.inbox = all.filter((e) => !putAway.has(e.id));
    },
    async sprints() {
        data.sprints = (await Promise.all(data.projects.map((p) => api<Sprint[]>('GET', `/projects/${p.id}/sprints`)))).flat();
    },
    async approvals() {
        const all = await Promise.all(data.projects.map((p) => api<{ issue_id: string; pending_approvals: Approval[] }[]>('GET', `/rituals/pending-approvals?project_id=${p.id}`)));
        data.approvals = new Map(all.flat().map((a) => [a.issue_id, a.pending_approvals.filter((x) => !x.rejected_at && !decided.has(a.issue_id + x.ritual_id))]));
    },
    async blockers() {
        const q = await api<{ issues: Issue[] }>('GET', `/teams/${data.team.id}/issues/query?limit=500&where=${encodeURIComponent('status!=done,canceled blocked_by!=')}`);
        const pairs = await Promise.all(q.issues.map(async (i) => {
            const rel = await api<Relation[]>('GET', `/issues/${i.id}/relations`);
            return [i.id, rel.filter((r) => r.relation_type === 'blocked_by').map((r) => (r.issue_id === i.id ? r.related_issue_id : r.issue_id))] as const;
        }));
        data.blockers = new Map(pairs);
    },
    /** The newest words in the team, so the inbox can quote them without asking. */
    async talk() {
        const all = await api<Comment[]>('GET', `/issues/comments?team_id=${data.team.id}&limit=200`);
        for (const c of all.reverse()) if (c.issue_id && !data.comments.get(c.issue_id)?.some((x) => x.id === c.id))
            data.comments.set(c.issue_id, [...(data.comments.get(c.issue_id) ?? []), c]);
    },
};
type Part = keyof typeof load;
const soon = new Map<string, number>();
function later(key: string, run: () => Promise<unknown>, ms = 150) {
    clearTimeout(soon.get(key));
    soon.set(key, window.setTimeout(() => run().then(changed, () => {}), ms));
}
const refresh = (...parts: Part[]) => parts.forEach((p) => later(p, load[p]));

/** One issue's thread: comments, history, relations. */
export async function loadThread(id: string) {
    const [comments, activity, relations] = await Promise.all([
        api<Comment[]>('GET', `/issues/${id}/comments`), api<Activity[]>('GET', `/issues/${id}/activities?limit=200`), api<Relation[]>('GET', `/issues/${id}/relations`),
    ]);
    const unsent = (data.comments.get(id) ?? []).filter((c) => c.unsent);
    data.comments.set(id, [...comments, ...unsent]);
    data.activity.set(id, activity.sort((a, b) => a.created_at.localeCompare(b.created_at)));
    data.relations.set(id, relations);
    changed();
}

export async function start() {
    const me = await api<{ id: string }>('GET', '/auth/me');
    data.me = me.id;
    const kept = await shelf.read(me.id);
    if (kept) {
        Object.assign(data, kept.data);
        for (const i of kept.issues) take(i);
        data.ready = true; changed();
    }
    data.teams = await api<{ id: string; name: string }[]>('GET', '/teams');
    const want = localStorage.getItem('chaotic_next_team');
    const team = data.teams.find((t) => t.id === want) ?? data.teams[0];
    if (!team) throw new Refusal('You are not in a team yet. Make one in the current app first.');
    if (data.team.id && data.team.id !== team.id) { server.clear(); data.issues.clear(); data.comments.clear(); data.byKey.clear(); }
    data.team = { id: team.id, name: team.name };
    await catchUp();
    data.ready = true; changed();
    listen();
}
async function catchUp() {
    data.projects = await api<Project[]>('GET', `/teams/${data.team.id}/projects`);
    await Promise.all([load.issues(), load.people(), load.labels(), load.inbox(), load.sprints(), load.approvals(), load.talk()]);
    changed();
    load.blockers().then(changed, () => {});
    later('keep', async () => shelf.write(data.me, {
        issues: [...server.values()],
        data: { team: data.team, projects: data.projects, people: data.people, labels: data.labels, sprints: data.sprints, inbox: data.inbox, approvals: data.approvals, comments: data.comments },
    }), 1500);
}

/** Yesterday's copy, so the next visit opens on something true enough. */
const shelf = {
    open: () => new Promise<IDBObjectStore>((ok, no) => {
        const r = indexedDB.open('chaotic-next', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kept');
        r.onsuccess = () => ok(r.result.transaction('kept', 'readwrite').objectStore('kept'));
        r.onerror = () => no(r.error);
    }),
    read: (key: string) => shelf.open().then((s) => new Promise<any>((ok) => { const r = s.get(key); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); })).catch(() => null),
    write: (key: string, value: unknown) => shelf.open().then((s) => { s.put(value, key); }).catch(() => {}),
};

// ---- live -------------------------------------------------------------------
let tries = 0;
function listen() {
    const ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/ws?team_id=${data.team.id}`, ['chaotic', `chaotic.bearer.${token.get()}`]);
    let settled = 0;
    ws.onopen = () => { settled = window.setTimeout(() => { if (tries) catchUp().catch(() => {}); tries = 0; data.live = true; changed(); }, 400); };
    ws.onmessage = (m) => hear(JSON.parse(m.data));
    ws.onclose = (e) => {
        clearTimeout(settled);
        data.live = false; changed();
        if (e.code === 4001 || e.code === 4003) return;
        tries++;
        setTimeout(listen, Math.min(30000, 500 * 2 ** tries) * (0.5 + Math.random() / 2));
    };
}
function hear(m: { type: string; entity: string; data: any }) {
    const { type, entity, data: d } = m;
    if (entity === 'issue') {
        if (type === 'deleted') { server.delete(d.id); lay(d.id); changed(); }
        else if (d.identifier && d.title && 'description' in d) { take({ ...server.get(d.id), ...d }); changed(); }
        else if (d.id) later(`issue${d.id}`, async () => take(await api<Issue>('GET', `/issues/${d.id}`)));
        if (type === 'updated') refresh('sprints', 'approvals');
    } else if (entity === 'comment' && d.issue_id) {
        later(`thread${d.issue_id}`, () => loadThread(d.issue_id));
    } else if (entity === 'activity' && d.issue_id) {
        if (data.activity.has(d.issue_id)) later(`thread${d.issue_id}`, () => loadThread(d.issue_id));
        refresh('approvals');
    } else if (entity === 'relation') refresh('blockers');
    else if (entity === 'inbox') refresh('inbox', 'approvals');
    else if (entity === 'sprint') refresh('sprints');
    else if (entity === 'label') refresh('labels');
    else if (entity === 'ritual' || entity === 'attestation') refresh('approvals');
}

// ---- saying what happened ----------------------------------------------------
export interface Toast { id: number; text: string; detail?: string; bad?: boolean; undo?: boolean }
export const toasts: Toast[] = [];
let toastId = 0;
export function toast(text: string, more: Omit<Toast, 'id' | 'text'> = {}) {
    const t = { id: ++toastId, text, ...more };
    // One piece of news at a time; a refusal stays until it has been read.
    for (const old of [...toasts]) if (!old.bad || more.bad) toasts.splice(toasts.indexOf(old), 1);
    toasts.push(t); changed();
    setTimeout(() => dismiss(t.id), more.bad ? 9000 : 5000);
}
export function dismiss(id: number) { const at = toasts.findIndex((t) => t.id === id); if (at >= 0) { toasts.splice(at, 1); changed(); } }
const sorry = (e: unknown, what: string) => toast(what, { detail: (e instanceof Error ? e.message : String(e)).replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, (id) => data.people.get(id)?.name ?? 'someone'), bad: true });

// ---- undo -------------------------------------------------------------------
export interface Step { label: string; undo: () => boolean | void; redo?: () => void }
const done: Step[] = [];
const undone: Step[] = [];
let replaying = false;
function remember(step: Step, into?: Step[]) {
    if (replaying) return;
    if (into) { into.push(step); return; }
    // An Undo button only ever means the last thing you did.
    for (const old of toasts.filter((x) => x.undo)) toasts.splice(toasts.indexOf(old), 1);
    done.push(step); undone.length = 0; if (done.length > 200) done.shift();
}
/** Several changes made by one key are undone by one key. */
export function asOne(label: string, parts: Step[]) {
    if (!parts.length) return;
    remember({ label, undo: () => parts.map((p) => p.undo()).every((x) => x === false) ? false : undefined, redo: () => parts.forEach((p) => p.redo?.()) });
    toast(label, { undo: true });
}
function replay(run: () => boolean | void) { replaying = true; try { return run(); } finally { replaying = false; } }
export function undo() {
    const step = done.pop();
    if (!step) return toast('Nothing to undo');
    if (replay(step.undo) === false) return toast('Too late to undo', { detail: `${step.label} has already gone out.` });
    if (step.redo) undone.push(step);
    toast(`Undone: ${step.label}`);
}
export function redo() {
    const step = undone.pop();
    if (!step) return toast('Nothing to redo');
    replay(step.redo!); done.push(step);
    toast(`Done again: ${step.label}`);
}

// ---- changing things --------------------------------------------------------
const lines = new Map<string, Promise<unknown>>();
/** Changes to one issue go out in the order they were made. */
const inLine = <T,>(id: string, run: () => Promise<T>) => {
    const p = (lines.get(id) ?? Promise.resolve()).then(run, run);
    lines.set(id, p.catch(() => {}));
    return p;
};
function send(id: string, patch: Patch) {
    const over = { patch };
    waiting.set(id, [...(waiting.get(id) ?? []), over]);
    lay(id);
    return inLine(id, () => api<Issue>('PATCH', `/issues/${id}`, patch)).then(
        (now) => { lift(id, over); take({ ...server.get(id), ...now }); changed(); },
        (e) => { lift(id, over); lay(id); changed(); throw e; },
    );
}
function lift(id: string, over: { patch: Patch }) { waiting.set(id, (waiting.get(id) ?? []).filter((o) => o !== over)); }

const pickOld = (i: Issue, patch: Patch): Patch => Object.fromEntries(Object.keys(patch).map((k) =>
    k === 'label_ids' ? [k, i.labels.map((l) => l.id)] : [k, (i as any)[k]]));

export const named = (ids: string[]) => (ids.length === 1 ? data.issues.get(ids[0])?.identifier ?? 'an issue' : `${ids.length} issues`);

/** Set by the screen: how to ask for the words a ritual wants before a ticket may move. */
export interface Rite { id: string; name: string; prompt: string; approval_mode: string; attestation: unknown }
export const gate = { ask: null as null | ((issue: string, rites: Rite[], again: () => void) => boolean) };
export async function attest(issue: string, rite: Rite, note: string) {
    await api('POST', `/rituals/${rite.id}/${rite.approval_mode === 'gate' ? 'complete-issue' : 'attest-issue'}/${issue}`, { note });
    await load.approvals(); changed();
}
export const failed = sorry;

/** Change one issue or many. `say` puts up a toast; many always do. */
export function change(ids: string[], make: Patch | ((i: Issue) => Patch), label: string, say = false, into?: Step[]) {
    const steps = ids.map((id) => data.issues.get(id)).filter((i): i is Issue => !!i).map((i) => {
        const patch = typeof make === 'function' ? make(i) : make;
        return { id: i.id, patch, old: pickOld(i, patch) };
    }).filter((s) => JSON.stringify(s.patch) !== JSON.stringify(s.old));
    if (!steps.length) return;
    const what = `${named(steps.map((s) => s.id))} ${label}`, began = Date.now();
    const go = (side: 'patch' | 'old') => {
        let told = false;
        const all = steps.map((s) => send(s.id, s[side]).catch(async (e) => {
            // Taking back your own hand-over, moments later. Any later and the claim is theirs: say so instead.
            if (side === 'old' && Date.now() - began < 60000 && e.code === 'already_claimed') return send(s.id, { assignee_id: null }).then(() => send(s.id, s.old)).catch((x) => sorry(x, `Could not change ${named([s.id])}`));
            if (!told && steps.length === 1 && side === 'patch' && e.code === 'ticket_rituals_pending' && gate.ask?.(s.id, e.detail.pending_rituals, () => { change([s.id], s.patch, label, true); })) return;
            if (!told) sorry(e, `Could not change ${named([s.id])}${steps.length > 1 ? ' and others' : ''}`);
            told = true;
        }));
        changed();
        return Promise.all(all);
    };
    const step = { label: what, undo: () => { go('old'); }, redo: () => { go('patch'); } };
    remember(step, into);
    const p = go('patch');
    if (!into && (say || steps.length > 1) && !replaying) toast(what, { undo: true });
    return p;
}

export async function create(project: string, fields: Patch & { title: string }) {
    try {
        const made = await api<Issue>('POST', `/projects/${project}/issues`, fields);
        take(made); changed();
        let id = made.id;
        remember({ label: `${made.identifier} created`, redo: () => { api<Issue>('POST', `/projects/${project}/issues`, fields).then((again) => { id = again.id; take(again); changed(); }, (e) => sorry(e, 'Could not create it again')); }, undo: () => { server.delete(id); lay(id); changed(); api('DELETE', `/issues/${id}`).catch((e) => sorry(e, 'Could not delete it')); } });
        toast(`${made.identifier} created`, { detail: made.title, undo: true });
        return made;
    } catch (e) { sorry(e, 'Could not create the issue'); return null; }
}

export async function comment(issue: string, content: string, into?: Step[]) {
    const mine: Comment = { id: `unsent${Date.now()}`, issue_id: issue, author_id: data.me, author_name: null, content, created_at: new Date().toISOString(), unsent: true };
    const list = () => data.comments.get(issue) ?? [];
    data.comments.set(issue, [...list(), mine]); changed();
    const swap = (to: Comment[]) => { data.comments.set(issue, [...list().filter((c) => c.id !== mine.id), ...to]); changed(); };
    try {
        const sent = await inLine(issue, () => api<Comment & { warnings: string[] }>('POST', `/issues/${issue}/comments`, { content }));
        swap(list().some((c) => c.id === sent.id) ? [] : [sent]);
        sent.warnings?.forEach((w) => toast(w));
        let id = sent.id;
        remember({ label: `Comment on ${named([issue])}`, redo: () => { api<Comment>('POST', `/issues/${issue}/comments`, { content }).then((again) => { id = again.id; return loadThread(issue); }, (e) => sorry(e, 'Could not post it again')); }, undo: () => {
            data.comments.set(issue, list().filter((c) => c.id !== id)); changed();
            api('DELETE', `/issues/${issue}/comments/${id}`).catch((e) => sorry(e, 'Could not take the comment back'));
        } }, into);
        return true;
    } catch (e) { swap([]); sorry(e, 'Could not post the comment'); return false; }
}

/**
 * Some things the server cannot take back (a decision, putting an inbox entry
 * away). They show at once and go out a little later, so undo is honest.
 */
const held = new Set<{ go: (closing?: boolean) => void }>();
function hold(label: string, show: () => () => void, out: (closing: boolean) => Promise<unknown>, say = true, into?: Step[]) {
    let cancel = () => false;
    const begin = () => {
        const back = show(); changed();
        const item = { go: (closing = false) => {
            if (!held.delete(item)) return;
            clearTimeout(timer);
            out(closing).then(changed, (e) => { back(); changed(); sorry(e, `Could not finish: ${label}`); });
        } };
        held.add(item);
        const timer = window.setTimeout(() => item.go(), 10000);
        cancel = () => { if (!held.delete(item)) return false; clearTimeout(timer); back(); changed(); return true; };
    };
    begin();
    remember({ label, undo: () => (cancel() ? undefined : false), redo: begin }, into);
    if (say) toast(label, { undo: true });
}
addEventListener('pagehide', () => [...held].forEach((h) => h.go(true)));

const decided = new Set<string>();
export function decide(issue: string, a: Approval, yes: boolean, note: string) {
    const key = issue + a.ritual_id;
    hold(`${named([issue])} ${yes ? 'approved' : 'sent back'}`, () => {
        const was = data.approvals.get(issue) ?? [];
        const entries = data.inbox;
        const asked = entries.filter((e) => e.issue_id === issue && ['review_requested', 'gate_pending'].includes(e.kind));
        asked.forEach((e) => putAway.add(e.id));
        decided.add(key);
        data.approvals.set(issue, was.filter((x) => x.ritual_id !== a.ritual_id));
        data.inbox = data.inbox.filter((e) => !putAway.has(e.id));
        return () => { asked.forEach((e) => putAway.delete(e.id)); decided.delete(key); data.approvals.set(issue, was); data.inbox = entries; };
    }, async (closing) => {
        const verb = yes ? (a.approval_mode === 'gate' ? 'complete-issue' : 'approve-issue') : 'reject-issue';
        await api('POST', `/rituals/${a.ritual_id}/${verb}/${issue}`, note ? { note } : {}, closing);
        decided.delete(key);
        take(await api<Issue>('GET', `/issues/${issue}`));
        await loadThread(issue);
    });
}

const putAway = new Set<string>();
export function archive(entries: Entry[], label: string, into?: Step[]) {
    const ids = entries.map((e) => e.id);
    hold(label, () => {
        const was = data.inbox;
        ids.forEach((id) => putAway.add(id));
        data.inbox = data.inbox.filter((e) => !putAway.has(e.id));
        return () => { ids.forEach((id) => putAway.delete(id)); data.inbox = [...data.inbox.filter((e) => !ids.includes(e.id)), ...was.filter((e) => ids.includes(e.id))]; };
    }, (closing) => Promise.all(ids.map((id) => api('POST', `/inbox/${id}/archive`, undefined, closing))), false, into);
}
export function markRead(entries: Entry[]) {
    const fresh = entries.filter((e) => !e.read_at);
    if (!fresh.length) return;
    const at = new Date().toISOString();
    data.inbox = data.inbox.map((e) => (fresh.includes(e) ? { ...e, read_at: at } : e));
    changed();
    fresh.forEach((e) => api('POST', `/inbox/${e.id}/read`).catch(() => {}));
}

/** Closing a sprint cannot be taken back once it is out, so it waits like a decision does. */
export const closeSprint = (s: Sprint) => hold(`${s.name} closed`, () => () => {}, async (closing) => {
    await api('POST', `/sprints/${s.id}/close`, undefined, closing);
    await Promise.all([load.sprints(), load.issues()]);
});
