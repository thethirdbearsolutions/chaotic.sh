// The one place that holds data. Views read `data`; everything that changes
// it goes through here, so that every change can be undone.
import { batch, createMemo, createRoot, createSignal, untrack } from 'solid-js';
import { createStore, produce, reconcile, unwrap } from 'solid-js/store';
import { call, get, listen, Refused } from './api';
import type { Activity, Ask, Comment, Entry, Gate, Issue, Label, Person, Project, Relation, Sprint } from './types';
import { FIELD, isOpen, PRIORITY, STATUS, type Source, type Word } from './words';

export interface Thread { comments: Comment[]; activity: Activity[]; relations: Relation[] }
interface Data {
  me: { id: string; name: string }; teamId: string; projects: Project[]; projectId: string;
  issues: Record<string, Issue>; people: Person[]; labels: Label[]; sprints: Sprint[];
  entries: Entry[]; blocked: Record<string, true>; gates: Record<string, Gate>; threads: Record<string, Thread>;
}
export const [data, set] = createStore<Data>({
  me: { id: '', name: '' }, teamId: '', projects: [], projectId: '', issues: {}, people: [], labels: [], sprints: [], entries: [], blocked: {}, gates: {}, threads: {},
});
export const [online, setOnline] = createSignal(true);
/** Counts whole reloads, so lists know to put themselves in order again. */
export const [loaded, setLoaded] = createSignal(0);

export const project = () => data.projects.find((p) => p.id === data.projectId);

// Lists read every ticket at once, so they read the plain objects and are told
// when any has changed, rather than watching 2,000 tickets field by field.
const [version, bump] = createSignal(0);
const setIssues = ((...path: any[]) => batch(() => { (set as any)('issues', ...path); bump((n) => n + 1); })) as (...path: any[]) => void;
export const inProject = createRoot(() => createMemo(() => { version(); const id = data.projectId; return untrack(() => Object.values(unwrap(data.issues)).filter((i) => i.project_id === id)); }, undefined, { equals: false }));

export const person = (id: string | null) => (id ? data.people.find((p) => p.user_id === id) : undefined);
export const sprintNow = () => data.sprints.find((s) => s.status === 'active');
export const children = (id: string) => inProject().filter((i) => i.parent_id === id);
export const byIdentifier = (key: string) => Object.values(data.issues).find((i) => i.identifier === key.toUpperCase());
export const source = (): Source => ({
  people: data.people.filter((p) => !p.project_id || p.project_id === data.projectId),
  labels: data.labels, sprints: data.sprints, me: data.me.id, epics: inProject().filter((i) => i.issue_type === 'epic' && isOpen(i.status)),
});

/* ---- What just happened: one line, in one place ---- */
export interface Note { text: string; bad?: boolean; undo?: boolean; old?: boolean }
export const [note, putNote] = createSignal<Note | null>(null);
let fade = 0;
const setNote = (n: Note) => { clearTimeout(fade); fade = window.setTimeout(() => putNote(n.undo ? { ...n, old: true } : null), n.bad ? 20000 : 10000); putNote(n); };
export const tell = (text: string, bad = false) => setNote({ text, bad });

/* ---- Loading ---- */
export async function start() {
  const [me, teams] = await Promise.all([get('/auth/me'), get<{ id: string }[]>('/teams')]);
  const teamId = localStorage.getItem('chaotic_current_team') ?? '';
  const team = teams.find((t) => t.id === teamId) ?? teams[0];
  if (!team) throw new Refused("You aren't in a team yet", 0);
  const [projects, people, labels, entries] = await Promise.all([
    get<Project[]>(`/teams/${team.id}/projects`), get<Person[]>(`/teams/${team.id}/roster`), get<Label[]>(`/teams/${team.id}/labels`), get<Entry[]>('/inbox'),
  ]);
  const last = localStorage.getItem('next_project');
  const inUrl = location.pathname.match(/\/([A-Z0-9]+)-\d+$/i)?.[1]?.toUpperCase();
  const first = projects.find((p) => p.key === inUrl) ?? projects.find((p) => p.id === last)
    ?? [...projects].sort((a: any, b: any) => (b.issue_count ?? 0) - (a.issue_count ?? 0))[0];
  set({ me, teamId: team.id, projects, people, labels, entries });
  if (first) await openProject(first.id);
  listen(team.id, onEvent, (up, again) => { setOnline(up); if (up && again) void refresh(); });
}

export async function openProject(id: string) {
  const [issues, sprints] = await Promise.all([get<Issue[]>(`/issues?project_id=${id}&fields=list&limit=10000`), get<Sprint[]>(`/projects/${id}/sprints`)]);
  localStorage.setItem('next_project', id);
  batch(() => { set('projectId', id); set('sprints', sprints); keep(issues); setLoaded((n) => n + 1); });
  await inTheWay();
}

function keep(issues: Issue[]) {
  setIssues(produce<Record<string, Issue>>((all) => {
    // A list row has no description; don't lose one that's already been read.
    for (const i of issues) if (!busy.has(i.id)) all[i.id] = { ...i, description: i.description ?? all[i.id]?.description ?? null };
  }));
}

export async function inTheWay() {
  const id = data.projectId;
  const [q, approvals, gates] = await Promise.all([
    get<{ issues: Issue[] }>(`/projects/${id}/issues/query?where=${encodeURIComponent('blocked_by!= status!=done,canceled')}&limit=1000`),
    get<Gate[]>(`/rituals/pending-approvals?project_id=${id}`), get<Gate[]>(`/rituals/pending-gates?project_id=${id}`).catch(() => []),
  ]);
  const map: Record<string, Gate> = {};
  for (const g of [...gates, ...approvals]) map[g.issue_id] = { ...g, pending_approvals: g.pending_approvals ?? [] };
  batch(() => { set('blocked', reconcile(Object.fromEntries(q.issues.map((i) => [i.id, true as const])))); set('gates', reconcile(map)); });
}

async function refresh() {
  const id = data.projectId;
  const [issues, sprints, entries] = await Promise.all([
    get<Issue[]>(`/issues?project_id=${id}&fields=list&limit=10000`), get<Sprint[]>(`/projects/${id}/sprints`), get<Entry[]>('/inbox'),
  ]);
  batch(() => { keep(issues); set({ sprints, entries }); });
  read.clear();
  void inTheWay();
}

/* A ticket's text, comments and history: read once, then kept live. */
const read = new Map<string, Promise<void>>();
export const [arrived, setArrived] = createStore<Record<string, true>>({});
export function open(id: string): Promise<void> {
  let p = read.get(id);
  if (!p) {
    p = Promise.all([
      get<Issue>(`/issues/${id}`), get<Comment[]>(`/issues/${id}/comments`), get<Activity[]>(`/issues/${id}/activities?limit=100`), get<Relation[]>(`/issues/${id}/relations`),
    ]).then(([issue, comments, activity, relations]) => batch(() => {
      if (!busy.has(id)) setIssues(id, issue);
      else setIssues(id, 'description', issue.description);
      const waiting = data.threads[id]?.comments.filter((c) => c.waiting) ?? [];
      set('threads', id, { comments: [...comments, ...waiting], activity, relations });
      setArrived(id, true);
    })).catch((e) => { read.delete(id); throw e; });
    read.set(id, p);
  }
  return p;
}
const reopen = (id: string) => { if (read.delete(id)) open(id).catch(() => {}); };

/* ---- Live ---- */
let wayTimer = 0;
const wayLater = () => { clearTimeout(wayTimer); wayTimer = window.setTimeout(() => void inTheWay().catch(() => {}), 400); };
function onEvent(e: { type: string; entity: string; data: any }) {
  const d = e.data;
  if (e.entity === 'issue') {
    if (e.type === 'deleted') setIssues(produce<Record<string, Issue>>((all) => { delete all[d.id]; }));
    else if (d.project_id === data.projectId || data.issues[d.id]) { keep([d]); if (data.threads[d.id]) reopen(d.id); }
    if (e.type === 'updated') wayLater();
  } else if (e.entity === 'comment' && d.issue_id) reopen(d.issue_id);
  else if (e.entity === 'sprint') void get<Sprint[]>(`/projects/${data.projectId}/sprints`).then((s) => set('sprints', s));
  else if (e.entity === 'inbox') void get<Entry[]>('/inbox').then((s) => set('entries', s));
  else if (e.entity === 'attestation' || e.entity === 'relation') {
    if (d.issue_id && e.type === 'created') setDecided(d.issue_id, undefined); // handed in again
    if (d.issue_id && data.threads[d.issue_id]) reopen(d.issue_id);
    wayLater();
  }
  else if (e.entity === 'label') void get<Label[]>(`/teams/${data.teamId}/labels`).then((s) => set('labels', s));
}

/* ---- What needs you ---- */
const LEAD = ['gate_pending', 'review_requested', 'sprint_ritual', 'mention', 'gate_rejected', 'children_closed', 'assignment'];
const VERB: Record<string, string> = {
  gate_pending: 'needs your yes', review_requested: 'wants your review', sprint_ritual: 'waits on you to go on', mention: 'asks', gate_rejected: 'sent it back',
  review_approved: 'approved it', children_closed: 'all parts closed', assignment: 'gave you', agent_status: 'needs a look', push_device_added: 'new device',
};
/** Entries put together by ticket, so a ticket is one row and says its strongest reason. */
export function asks(): Ask[] {
  const groups = new Map<string, Entry[]>();
  for (const e of data.entries) {
    if (cleared[e.id]) continue;
    const k = e.issue_id ?? e.id;
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  const place = (k: string) => { const i = LEAD.indexOf(k); return i < 0 ? 99 : i; };
  return [...groups].map(([id, entries]) => {
    const top = [...entries].sort((a, b) => place(a.kind) - place(b.kind))[0];
    const path = (kind: string) => top.actions.find((a) => a.kind === kind)?.path;
    return {
      id, issue_id: top.issue_id, entries, kind: top.kind, who: top.source_user_name, whoId: top.source_user_id, verb: VERB[top.kind] ?? 'told you',
      text: top.body && top.body !== top.issue_title ? top.body : top.issue_id ? null : top.title, at: top.created_at, approve: path('approve'), reject: path('reject'),
      ritual: top.ritual_name ?? undefined, needsYou: place(top.kind) < 99,
    };
  }).sort((a, b) => place(a.kind) - place(b.kind) || b.at.localeCompare(a.at));
}
/** Why an open ticket isn't moving, in as few words as say it. */
export function inTheWayOf(i: Issue): string | undefined {
  if (!isOpen(i.status)) return;
  const gate = data.gates[i.id]?.pending_approvals.find((p) => !p.rejected_by_name);
  if (decided[i.id] === 'sent back') return 'sent back';
  if ((gate || i.claim_pending_review) && !decided[i.id]) return 'waits on a yes';
  if (data.blocked[i.id]) return 'blocked';
  if (i.status === 'todo' && i.priority === 'urgent') return 'urgent, not started';
}
/** The ask on a ticket, whether or not it's in your inbox. */
export function askOf(issueId: string): Ask | undefined {
  const mine = asks().find((a) => a.issue_id === issueId);
  if (mine?.approve) return mine;
  const g = data.gates[issueId], p = g?.pending_approvals.find((x) => !decided[issueId] && !x.rejected_by_name);
  if (!g || !p) return mine;
  const verb = p.approval_mode === 'gate' ? 'complete-issue' : 'approve-issue';
  return {
    id: issueId, issue_id: issueId, entries: mine?.entries ?? [], kind: p.approval_mode === 'gate' ? 'gate_pending' : 'review_requested', who: p.requested_by_name, whoId: null,
    verb: 'wants a review', text: p.attestation_note, at: p.requested_at ?? '', ritual: p.ritual_name, needsYou: true,
    approve: `/api/rituals/${p.ritual_id}/${verb}/${issueId}`, reject: `/api/rituals/${p.ritual_id}/reject-issue/${issueId}`,
  };
}
const [cleared, setCleared] = createStore<Record<string, true | undefined>>({});
/** What you've decided about a ticket's work, until it's handed in again. */
export const [decided, setDecided] = createStore<Record<string, 'approved' | 'sent back' | undefined>>({});

/* ---- Sending, in order, one ticket at a time ---- */
const busy = new Map<string, number>();
const lines = new Map<string, Promise<unknown>>();
function inLine<T>(id: string, fn: () => Promise<T>): Promise<T> {
  busy.set(id, (busy.get(id) ?? 0) + 1);
  const run = (lines.get(id) ?? Promise.resolve()).then(fn, fn);
  const end = () => { const n = busy.get(id)! - 1; if (n) busy.set(id, n); else { busy.delete(id); lines.delete(id); } };
  lines.set(id, run.then(end, end));
  return run;
}

/* ---- Undo ---- */
interface Step { text: string; undo?: () => void; redo?: () => void; id: number }
const past: Step[] = [], future: Step[] = [];
let steps = 0;
function did(step: Omit<Step, 'id'>): number {
  past.push({ ...step, id: ++steps }); future.length = 0;
  setNote({ text: step.text, undo: true });
  return steps;
}
const drop = (id: number) => { const at = past.findIndex((s) => s.id === id); if (at >= 0) past.splice(at, 1); };
export function undo() {
  const step = past.pop();
  if (!step) return tell('Nothing to undo');
  if (!step.undo) { past.push(step); return tell(`${step.text}. That's been sent, and can't be taken back`, true); }
  step.undo();
  if (step.redo) future.push(step);
  setNote({ text: `Undone: ${step.text}` });
}
export function redo() {
  const step = future.pop();
  if (!step) return tell('Nothing to do again');
  step.redo!(); past.push(step);
  setNote({ text: step.text, undo: true });
}

/* ---- Changing tickets ---- */
type Patch = Partial<Issue> & { label_ids?: string[] };
function write(id: string, patch: Patch, fail: (e: Error) => void) {
  const { label_ids, ...fields } = patch;
  setIssues(id, { ...fields, ...(label_ids ? { labels: data.labels.filter((l) => label_ids.includes(l.id)) } : {}) });
  settle(id);
  inLine(id, () => call<Issue & { parent_prompt?: { identifier: string; title: string } }>('PATCH', `/issues/${id}`, patch)).then((fresh) => {
    if (!busy.has(id)) setIssues(id, fresh);
    if (fresh.parent_prompt) tell(`That was the last open part of ${fresh.parent_prompt.identifier}, ${fresh.parent_prompt.title}`);
  }).catch(fail);
}
const nameOf = (ids: string[]) => (ids.length === 1 ? data.issues[ids[0]].identifier : `${ids.length} tickets`);
const has = (i: Issue, word: Word) => (word.kind === 'label' ? i.labels.some((l) => l.id === word.value) : i[word.kind as Exclude<Word['kind'], 'label' | 'is'>] === word.value);
/** Are these words already true of all of these? For a label that means it comes off. */
export const already = (ids: string[], word: Word) => ids.length > 0 && ids.every((id) => data.issues[id] && has(data.issues[id], word));

export function patchFor(issue: Pick<Issue, 'labels'>, said: Word[], takeOff = false): Patch {
  const patch: any = {};
  for (const word of said) {
    if (word.kind === 'label') {
      const on: string[] = patch.label_ids ?? issue.labels.map((l) => l.id);
      patch.label_ids = takeOff ? on.filter((l) => l !== word.value) : [...new Set([...on, word.value])];
    } else if (word.kind !== 'is') patch[word.kind] = word.value;
  }
  return patch;
}

/** Say words to tickets. */
export function change(ids: string[], said: Word[]) {
  const off = said.length === 1 && said[0].kind === 'label' && already(ids, said[0]);
  apply(ids, (i) => patchFor(i, said, off), `${nameOf(ids)} → ${off ? 'no ' : ''}${said.map((x) => x.text).join(', ')}`);
}
export const edit = (id: string, patch: Patch) => apply([id], () => patch, `${nameOf([id])}: ${Object.keys(patch)[0]} changed`);

function apply(ids: string[], patch: (i: Issue) => Patch, text: string) {
  const plan = ids.map((id) => {
    const i = data.issues[id], next = patch(i), back: any = {};
    for (const k of Object.keys(next)) back[k] = k === 'label_ids' ? i.labels.map((l) => l.id) : (i as any)[k];
    return { id, next, back };
  }).filter(({ next, back }) => JSON.stringify(next) !== JSON.stringify(back));
  if (!plan.length) return tell(`${text}: already so`);
  let step = 0;
  const go = (way: 'next' | 'back') => batch(() => {
    const failed: string[] = [];
    for (const p of plan) write(p.id, p[way], (e) => {
      const undoIt = way === 'next' ? p.back : p.next;
      if (data.issues[p.id]) setIssues(p.id, { ...undoIt, ...(undoIt.label_ids ? { labels: data.labels.filter((l) => undoIt.label_ids.includes(l.id)) } : {}) });
      failed.push(data.issues[p.id]?.identifier ?? '');
      if (way === 'next') { plan.splice(plan.indexOf(p), 1); if (!plan.length) drop(step); }
      tell(`${failed.length > 3 ? `${failed.length} tickets` : failed.join(', ')} not changed. ${e.message}`, true);
    });
  });
  step = did({ text, undo: () => go('back'), redo: () => go('next') });
  go('next');
}

export async function create(title: string, said: Word[], description?: string): Promise<Issue | null> {
  const body: any = { title, description, ...patchFor({ labels: [] }, said) };
  try {
    let issue = await call<Issue>('POST', `/projects/${data.projectId}/issues`, body, crypto.randomUUID());
    setIssues(issue.id, issue);
    did({
      text: `${issue.identifier} created`,
      undo: () => { const id = issue.id; setIssues(produce<Record<string, Issue>>((all) => { delete all[id]; })); inLine(id, () => call('DELETE', `/issues/${id}`)).catch((e) => tell(`Not deleted. ${e.message}`, true)); },
    });
    return issue;
  } catch (e) { tell(`Not created. ${(e as Error).message}`, true); return null; }
}

/* ---- Things the server can't take back wait here first ---- */
const WAIT = 8000;
interface Held { issue: string | null; send: () => Promise<unknown>; timer: number }
const held = new Set<Held>();
const settle = (issue: string) => { for (const h of held) if (h.issue === issue) release(h); };
function release(h: Held) { if (held.delete(h)) { clearTimeout(h.timer); void h.send(); } }
addEventListener('pagehide', () => { for (const h of held) release(h); });

function hold(o: { issue: string | null; text: string; show: () => void; hide: () => void; send: () => Promise<unknown>; after?: () => void; takeBack?: () => void }) {
  o.show();
  const step: Step = {
    text: o.text, id: ++steps, undo: () => { held.delete(h); clearTimeout(h.timer); o.hide(); },
  };
  const send = () => {
    step.undo = o.takeBack;
    const run = o.issue ? inLine(o.issue, o.send) : o.send();
    return run.then(() => o.after?.(), (e) => { o.hide(); drop(step.id); tell(`${o.text}: not done. ${e.message}`, true); });
  };
  const h: Held = { issue: o.issue, send, timer: window.setTimeout(() => release(h), WAIT) };
  held.add(h); past.push(step); future.length = 0;
  setNote({ text: o.text, undo: true });
}

const clear = (a: Ask, on: true | undefined) => batch(() => a.entries.forEach((e) => setCleared(e.id, on)));
const archive = (a: Ask, but?: string) => Promise.all(a.entries.filter((e) => e.id !== but).map((e) => call('POST', `/inbox/${e.id}/archive`).catch((err: Refused) => { if (err.status !== 404 && err.status !== 409) throw err; })));
const titleOf = (a: Ask) => a.entries[0]?.issue_identifier ?? (a.issue_id && data.issues[a.issue_id]?.identifier) ?? a.ritual ?? 'it';

export const clearAsk = (a: Ask) => hold({
  issue: a.issue_id, text: `${titleOf(a)} cleared`, show: () => clear(a, true), hide: () => clear(a, undefined), send: () => archive(a),
});
export function decide(a: Ask, yes: boolean, why?: string, back?: () => void) {
  const id = a.issue_id, line = 'waiting-' + ++steps;
  const mark = (on: true | undefined) => batch(() => {
    clear(a, on);
    if (!id) return;
    setDecided(id, on && (yes ? 'approved' : 'sent back'));
    // Your verdict is on the ticket from the moment you give it.
    if (data.threads[id]) set('threads', id, 'activity', (all) => on
      ? [...all, { id: line, user_name: data.me.name, activity_type: yes ? 'ritual_approved' : 'ritual_rejected', field_name: a.ritual ?? null, old_value: null, new_value: why ?? null, sprint_name: null, created_at: new Date().toISOString() }]
      : all.filter((x) => x.id !== line));
  });
  hold({
    issue: a.issue_id, text: yes ? `${titleOf(a)} approved. ${a.who ?? 'Its owner'} can finish it now` : `${titleOf(a)} sent back to ${a.who}`, show: () => mark(true), hide: () => { mark(undefined); back?.(); },
    send: () => call('POST', (yes ? a.approve : a.reject)!, why ? { note: why } : {}), after: () => { void archive(a).catch(() => {}); wayLater(); if (id) reopen(id); },
  });
}

/** Say something on a ticket. Answering an ask clears it, and can hand the ticket back. */
export function say(issueId: string, text: string, o: { ask?: Ask; handBack?: string; back?: () => void } = {}) {
  const issue = data.issues[issueId];
  const mention = o.ask?.entries.find((e) => e.kind === 'mention' && e.actions.some((a) => a.kind === 'reply'));
  const temp: Comment = { id: 'waiting-' + ++steps, issue_id: issueId, author_id: data.me.id, author_name: data.me.name, content: text, created_at: new Date().toISOString(), waiting: true };
  const before = issue.assignee_id;
  let made: string | undefined;
  const drop1 = () => { if (data.threads[issueId]) set('threads', issueId, 'comments', (c) => c.filter((x) => x.id !== temp.id && x.id !== made)); };
  hold({
    issue: issueId, text: `Said on ${issue.identifier}${o.handBack ? `, and handed back to ${person(o.handBack)?.name}` : ''}`,
    show: () => batch(() => {
      if (!data.threads[issueId]) set('threads', issueId, { comments: [], activity: [], relations: [] });
      set('threads', issueId, 'comments', (c) => [...c, temp]);
      if (o.ask) clear(o.ask, true);
      if (o.handBack) setIssues(issueId, 'assignee_id', o.handBack);
    }),
    hide: () => batch(() => { drop1(); if (o.ask) clear(o.ask, undefined); if (o.handBack) setIssues(issueId, 'assignee_id', before); o.back?.(); }),
    send: async () => {
      // Keyed, so sending again can't post it twice.
      const key = crypto.randomUUID();
      if (mention) made = (await call('POST', mention.actions.find((a) => a.kind === 'reply')!.path, { note: text }, key)).comment_id;
      else made = (await call('POST', `/issues/${issueId}/comments`, { content: text }, key)).id;
      if (o.ask) await archive(o.ask, mention?.id);
      if (o.handBack) await call('PATCH', `/issues/${issueId}`, { assignee_id: o.handBack });
    },
    after: () => { drop1(); reopen(issueId); },
    takeBack: o.handBack || o.ask ? undefined : () => { drop1(); void call('DELETE', `/issues/${issueId}/comments/${made}`).catch((e) => tell(`Not taken back. ${e.message}`, true)); o.back?.(); },
  });
}
export const editComment = (c: Comment, content: string) => {
  const put = (text: string) => { set('threads', c.issue_id, 'comments', (x) => x.id === c.id, 'content', text); void inLine(c.issue_id, () => call('PATCH', `/issues/${c.issue_id}/comments/${c.id}`, { content: text })).catch((e) => tell(`Not saved. ${e.message}`, true)); };
  const was = c.content;
  did({ text: 'Comment changed', undo: () => put(was), redo: () => put(content) });
  put(content);
};

export const labelOf = (a: string, v: string | null) => STATUS.find((s) => s[0] === v)?.[1] ?? PRIORITY.find((p) => p[0] === v)?.[1] ?? v ?? FIELD[a as 'status'] ?? '';
