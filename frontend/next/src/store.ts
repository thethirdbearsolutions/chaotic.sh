// The one place that holds the data. Screens read it with `use`; every change
// goes through `change` (sent at once, undone by the opposite) or `hold`
// (sent after a pause, undone by not sending). Nothing else writes.
import { useSyncExternalStore } from 'react';
import { call, get, listen, type Activity, type Comment, type Entry, type Issue, type Label, type Person, type Project, type Relation, type Sprint } from './api';

export interface State {
  ready: boolean; me: string; team: string; projects: Project[]; people: Map<string, Person>; labels: Label[];
  issues: Map<string, Issue>; byKey: Map<string, string>; loadedAll: boolean;
  inbox: Entry[]; sprints: Map<string, Sprint>; blocked: Set<string>; activity: Activity[];
  comments: Map<string, Comment[]>; relations: Map<string, Relation[]>; log: Map<string, Activity[]>;
  gone: Set<string>; // asks answered here and not yet confirmed by the server
  put: Record<string, string>; // notices put away, and when
  focus: string; // an ask to return to, after undo
  since: string; path: string; toast: Toast | null;
}
export interface Toast { id: number; text: string; bad?: boolean; undo?: boolean }

const saved = <T,>(k: string, or: T): T => { try { return JSON.parse(localStorage.getItem(`chaotic_next_${k}`) ?? '') as T; } catch { return or; } };
export const save = (k: string, v: unknown) => localStorage.setItem(`chaotic_next_${k}`, JSON.stringify(v));

let state: State = {
  ready: false, me: '', team: '', projects: [], people: new Map(), labels: [], issues: new Map(), byKey: new Map(), loadedAll: false,
  inbox: [], sprints: new Map(), blocked: new Set(), activity: [], comments: new Map(), relations: new Map(), log: new Map(),
  gone: new Set(), put: saved('put', {}), focus: '', since: '', path: location.pathname, toast: null,
};
const watchers = new Set<() => void>();
export const now = () => state;
export function set(part: Partial<State>) { state = { ...state, ...part }; watchers.forEach((w) => w()); }
const subscribe = (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; };
/** Read from the store. The selector must return something already in it, not a fresh object. */
export const use = <T,>(pick: (s: State) => T): T => useSyncExternalStore(subscribe, () => pick(state));

// ── Where you are ──
export function go(path: string, replace = false) {
  if (path === state.path) return;
  history[replace ? 'replaceState' : 'pushState'](null, '', path);
  if (!replace) trail++;
  set({ path });
}
let trail = 0; // how many steps back are still ours
export const back = (or: string) => { if (trail > 0) { trail--; history.back(); } else go(or, true); };
addEventListener('popstate', () => set({ path: location.pathname }));

// ── When you last looked ──
// A gap of an hour starts a new visit; "since" is when the last one ended.
export const HOUR = 3600e3;
const last = saved<number>('active', 0), was = saved<string>('since', '');
state.since = !last ? new Date(Date.now() - 24 * HOUR).toISOString() : Date.now() - last > HOUR || !was ? new Date(last).toISOString() : was;
save('since', state.since);
const seen = () => save('active', Date.now());
seen();
addEventListener('keydown', seen); addEventListener('pointerdown', seen);

// ── Loading ──
function put(list: Issue[]) {
  const issues = new Map(state.issues), byKey = new Map(state.byKey);
  for (const i of list) {
    const old = issues.get(i.id);
    issues.set(i.id, i.description == null && old?.description ? { ...i, description: old.description } : i);
    byKey.set(i.identifier, i.id);
  }
  set({ issues, byKey });
}
const page = (q: string) => get<Issue[]>(`/issues?team_id=${state.team}&fields=list&limit=2000&${q}`);
export const loadInbox = async () => set({ inbox: await get<Entry[]>(`/inbox?team_id=${state.team}&limit=200`) });
const loadActivity = async () => set({ activity: await get<Activity[]>(`/issues/activities?team_id=${state.team}&limit=200`) });
export async function loadSprints() {
  const list = await Promise.all(state.projects.map((p) => get<Sprint>(`/sprints/current?project_id=${p.id}`).catch(() => null)));
  set({ sprints: new Map(list.flatMap((s) => (s ? [[s.project_id, s] as const] : []))) });
  const held = await Promise.all(state.projects.map((p) =>
    get<{ issues: Issue[] }>(`/projects/${p.id}/issues/query?limit=200&where=${encodeURIComponent('status=todo,in_progress blocked_by!=')}`).catch(() => ({ issues: [] }))));
  set({ blocked: new Set(held.flatMap((h) => h.issues.map((i) => i.id))) });
}

/** Tickets in your hands: a question there is only known from its comments. */
const loadMine = () => Promise.all([...state.issues.values()].filter((i) => i.assignee_id === state.me && i.status !== 'done' && i.status !== 'canceled' && !asked.has(i.id))
  .slice(0, 40).map((i) => { asked.add(i.id); return loadThread(i.id).catch(() => asked.delete(i.id)); }));

export async function boot() {
  const [me, teams] = await Promise.all([get<{ id: string }>('/auth/me'), get<{ id: string }[]>('/teams')]);
  const team = teams.find((t) => t.id === saved('team', '')) ?? teams[0];
  if (!team) throw new Error('You are not in a team yet. Make one in the current app first.');
  set({ me: me.id, team: team.id });
  const [projects, people, labels] = await Promise.all([
    get<Project[]>(`/teams/${team.id}/projects`), get<Person[]>(`/teams/${team.id}/roster`), get<Label[]>(`/teams/${team.id}/labels`),
    page('exclude_status=done&exclude_status=canceled').then(put), loadInbox(), loadActivity(),
  ]);
  set({ projects, people: new Map(people.map((p) => [p.user_id, p])), labels });
  await Promise.all([loadSprints(), loadMine()]);
  set({ ready: true });
  page('status=done&status=canceled').then((l) => { put(l); set({ loadedAll: true }); });
  let soon = 0;
  const later = () => { soon ||= window.setTimeout(() => { soon = 0; loadInbox(); loadActivity(); loadSprints(); loadMine(); }, 800); };
  listen(team.id, ({ type, entity, data }) => {
    if (entity === 'issue' && type === 'deleted') forget(data.id);
    else if (entity === 'issue' && !busy.has(data.id)) put([data]);
    else if (entity === 'comment' && state.comments.has(data.issue_id)) loadThread(data.issue_id);
    later();
  }, () => { page('').then(put); later(); });
}
function forget(id: string) { const issues = new Map(state.issues); issues.delete(id); set({ issues }); }

/** A ticket's words: description, comments, history, and what it is tied to. */
export async function loadThread(id: string) {
  const [issue, comments, log, relations] = await Promise.all([
    get<Issue>(`/issues/${id}`), get<Comment[]>(`/issues/${id}/comments?limit=200`), get<Activity[]>(`/issues/${id}/activities?limit=100`), get<Relation[]>(`/issues/${id}/relations`),
  ]);
  if (!busy.has(id)) put([issue]);
  set({
    comments: new Map(state.comments).set(id, [...comments.sort((a, b) => a.created_at.localeCompare(b.created_at)), ...(state.comments.get(id) ?? []).filter((c) => c.id.startsWith('held'))]),
    log: new Map(state.log).set(id, log), relations: new Map(state.relations).set(id, relations),
  });
}
const asked = new Set<string>();
export function wantThread(id: string) { if (!asked.has(id)) { asked.add(id); loadThread(id).catch(() => asked.delete(id)); } }

// ── Changing things, and taking it back ──
interface Done { text: string; back: () => Promise<unknown> | void }
const history_: Done[] = [];
const busy = new Set<string>(); // tickets with a change on its way: the server's older news is ignored
let toastId = 0, fade = 0;
export function say(text: string, more: Partial<Toast> = {}) {
  clearTimeout(fade);
  set({ toast: { id: ++toastId, text, ...more } });
  fade = window.setTimeout(() => set({ toast: null }), more.bad ? 9000 : 6000);
}
const sorry = (e: unknown) => say(e instanceof Error ? e.message : String(e), { bad: true });

export type Fields = Partial<Pick<Issue, 'status' | 'priority' | 'issue_type' | 'estimate' | 'assignee_id' | 'parent_id' | 'title' | 'description' | 'sprint_id'>> & { labels?: Label[] };
const wire = ({ labels, ...f }: Fields) => ({ ...f, ...(labels && { label_ids: labels.map((l) => l.id) }) });

/** Show it now, send it, and put it back if the server refuses. */
async function send(changes: Map<string, Fields>): Promise<unknown> {
  const before = [...changes.keys()].map((id) => state.issues.get(id)!);
  put(before.map((i) => ({ ...i, ...changes.get(i.id)! })));
  changes.forEach((_, id) => busy.add(id));
  const failed: unknown[] = [];
  await Promise.all(before.map(async (i) => {
    try { const r = await call<Issue>('PATCH', `/issues/${i.id}`, wire(changes.get(i.id)!)); busy.delete(i.id); put([r]); }
    catch (e) { busy.delete(i.id); put([i]); failed.push(e); }
  }));
  return failed[0];
}

export function change(ids: string[], fields: Fields | ((i: Issue) => Fields), text: string) {
  const next = new Map<string, Fields>(), prev = new Map<string, Fields>();
  for (const id of ids) {
    const i = state.issues.get(id);
    if (!i) continue;
    const f = typeof fields === 'function' ? fields(i) : fields;
    next.set(id, f);
    prev.set(id, Object.fromEntries(Object.keys(f).map((k) => [k, i[k as keyof Issue]])) as Fields);
  }
  if (!next.size) return;
  const entry: Done = { text, back: () => send(prev).then((e) => { if (e) sorry(e); }) };
  history_.push(entry);
  say(text, { undo: true });
  send(next).then((e) => { if (e) { history_.splice(history_.indexOf(entry), 1); sorry(e); } });
}

/**
 * For what the server cannot take back: an approval, a comment, an archive.
 * It leaves the screen at once and goes out a few seconds later, or when the
 * page closes; undo within that time and it was never sent.
 */
const waiting = new Set<() => void>();
const PAUSE = 7000;
export function hold(asks: string[], text: string, deliver: (keepalive: boolean) => Promise<unknown>, undone?: () => void) {
  const without = (drop: string[]) => { const gone = new Set(state.gone); drop.forEach((k) => gone.delete(k)); return gone; };
  set({ gone: new Set([...state.gone, ...asks]) });
  let over = false;
  const entry: Done = { text, back: () => { over = true; clearTimeout(timer); waiting.delete(fire); set({ gone: without(asks), focus: asks[0] ?? '' }); undone?.(); } };
  const fire = (keepalive = false) => {
    if (over) return;
    over = true; clearTimeout(timer); waiting.delete(fire); history_.splice(history_.indexOf(entry), 1);
    deliver(keepalive).then(async () => { await loadInbox(); setTimeout(() => set({ gone: without(asks) }), 500); }, (e) => { set({ gone: without(asks) }); sorry(e); });
  };
  const timer = window.setTimeout(fire, PAUSE);
  waiting.add(fire); history_.push(entry);
  say(text, { undo: true });
}
addEventListener('pagehide', () => waiting.forEach((f) => (f as (k: boolean) => void)(true)));

export const lastChange = () => history_.at(-1)?.text;
export function undo() {
  const d = history_.pop();
  if (!d) return say('Nothing to undo');
  d.back();
  say(`Undone: ${d.text[0].toLowerCase()}${d.text.slice(1)}`);
}
export const did = (text: string, back: Done['back']) => { history_.push({ text, back }); say(text, { undo: true }); };

export async function comment(id: string, content: string, keepalive = false) {
  const c = await call<Comment>('POST', `/issues/${id}/comments`, { content }, keepalive);
  if (!keepalive) loadThread(id);
  return c;
}
/** Say something on a ticket: it's there at once, and goes out when the time to undo has passed. */
export function speak(id: string, key: string, content: string) {
  const held = `held${++toastId}`, drop = () => set({ comments: new Map(state.comments).set(id, (state.comments.get(id) ?? []).filter((c) => c.id !== held)) });
  set({ comments: new Map(state.comments).set(id, [...(state.comments.get(id) ?? []), { id: held, issue_id: id, author_id: state.me, author_name: null, content, created_at: new Date().toISOString() }]) });
  hold([], `Said on ${key}`, (ka) => comment(id, content, ka).finally(drop), drop);
}
export async function create(project: string, fields: Fields & { title: string }) {
  try {
    const i = await call<Issue>('POST', `/projects/${project}/issues`, wire(fields));
    put([i]);
    did(`Filed ${i.identifier}`, () => call('DELETE', `/issues/${i.id}`).then(() => forget(i.id), sorry));
    return i;
  } catch (e) { sorry(e); return null; }
}
export function putAway(keys: string[], text: string) {
  const before = state.put, next = { ...before };
  keys.forEach((k) => (next[k] = new Date().toISOString()));
  save('put', next); set({ put: next });
  did(text, () => { save('put', before); set({ put: before }); });
}
export { sorry };
