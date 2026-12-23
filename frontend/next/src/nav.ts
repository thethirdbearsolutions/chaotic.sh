// Where you are: the place, the row, what's picked, what's narrowed, and whether
// you're on the left (the list) or on the right (inside a ticket).
import { batch, createDeferred, createMemo, createRoot, createSignal, untrack } from 'solid-js';
import { createStore, reconcile } from 'solid-js/store';
import { get } from './api';
import { arrived, askOf, asks, children, data, inProject, inTheWayOf, open, sprintNow, tell } from './store';
import type { Ask, Issue } from './types';
import { contains, isOpen, matches, PRIORITY, read, STATUS } from './words';
import { source } from './store';

export type Place = 'needs' | 'issues' | 'sprint';
export interface Group { name: string; ids: string[] }
export const PLACES: [Place, string][] = [['needs', 'Needs you'], ['issues', 'Issues'], ['sprint', 'Sprint']];

export const [place, putPlace] = createSignal<Place>('needs');
export const [inside, setInside] = createSignal(false);
export const [trail, setTrail] = createSignal<string[]>([]); // parts and relations followed from a ticket
export const [part, setPart] = createSignal('title');
const [cursors, setCursors] = createStore<Record<Place, string>>({ needs: '', issues: '', sprint: '' });
const [at, setAt] = createStore<Record<Place, number>>({ needs: 0, issues: 0, sprint: 0 });
export const [picked, setPicked] = createStore<Record<string, true>>({});
export const [narrow, putNarrow] = createSignal('');
const [orders, setOrders] = createStore<{ issues: Group[]; sprint: Group[] }>({ issues: [], sprint: [] });
const [mentions, setMentions] = createSignal<string[]>([]);

export const pickedIds = () => Object.keys(picked);

/* ---- Order: worked out when you arrive, then left alone so nothing moves under you ---- */
const rankP = new Map(['urgent', 'high', 'medium', 'low', 'no_priority'].map((p, i) => [p, i]));
void PRIORITY;
const byWeight = (a: Issue, b: Issue) => rankP.get(a.priority)! - rankP.get(b.priority)! || b.number - a.number;
const byDone = (a: Issue, b: Issue) => (b.completed_at ?? '').localeCompare(a.completed_at ?? '');
const FLOW = ['in_review', 'in_progress', 'todo', 'backlog', 'done', 'canceled'] as const;

export function sort(p: 'issues' | 'sprint', text = narrow()): Group[] {
  if (p === 'sprint') {
    const s = sprintNow(), all = inProject().filter((i) => i.sprint_id === s?.id && i.issue_type !== 'epic');
    const way = (i: Issue) => !!inTheWayOf(i);
    return [
      { name: 'In the way', ids: all.filter(way).sort(byWeight) },
      ...FLOW.map((f) => ({ name: STATUS.find((x) => x[0] === f)![1], ids: all.filter((i) => i.status === f && !way(i)).sort(isOpen(f) ? byWeight : byDone) })),
    ].filter((g) => g.ids.length).map((g) => ({ name: g.name, ids: g.ids.map((i) => i.id) }));
  }
  const { said, rest } = read(text, source(), true);
  const wantsEpics = said.some((x) => x.kind === 'issue_type') || rest.length > 0;
  const all = inProject().filter((i) => (wantsEpics || i.issue_type !== 'epic') && matches(i, said, data.me.id, (id) => !!data.blocked[id]) && contains(i, rest));
  const groups = FLOW.map((f) => ({ name: STATUS.find((x) => x[0] === f)![1], ids: all.filter((i) => i.status === f).sort(isOpen(f) ? byWeight : byDone).map((i) => i.id) }));
  if (rest.length) {
    const have = new Set(all.map((i) => i.id));
    const more = mentions().filter((id) => !have.has(id) && data.issues[id] && matches(data.issues[id], said, data.me.id, (x) => !!data.blocked[x]));
    groups.push({ name: 'Says it inside', ids: more });
  }
  return groups.filter((g) => g.ids.length);
}
export function tidy(p: Place = place()) {
  if (p !== 'needs') setOrders(p, reconcile(sort(p)));
}

/** Narrow the list to some words. */
let asked = 0, wait = 0;
export function setNarrow(text: string) {
  batch(() => { putNarrow(text); setMentions([]); tidy('issues'); setCursors('issues', ''); setAt('issues', 0); });
  clearTimeout(wait);
  const q = read(text, source(), true).rest.join(' '), n = ++asked;
  if (q.length < 3) return;
  wait = window.setTimeout(async () => {
    const hits = await get<Issue[]>(`/issues/search?team_id=${data.teamId}&project_id=${data.projectId}&q=${encodeURIComponent(q)}`).catch(() => []);
    if (n === asked) batch(() => { setMentions(hits.map((h) => h.id)); tidy('issues'); });
  }, 180);
}

/* ---- Rows ---- */
export interface Line { id: string; head?: string; count?: number }
const derived = createRoot(() => {
  const groups = createMemo<Group[]>(() => {
    if (place() !== 'needs') return orders[place() as 'issues' | 'sprint'];
    const all = asks();
    return [{ name: 'Needs you', ids: all.filter((a) => a.needsYou).map((a) => a.id) }, { name: 'To read', ids: all.filter((a) => !a.needsYou).map((a) => a.id) }].filter((g) => g.ids.length);
  });
  const lines = createMemo<Line[]>(() => groups().flatMap((g) => [{ id: 'head:' + g.name, head: g.name, count: g.ids.length }, ...g.ids.map((id) => ({ id }))]));
  const ids = createMemo(() => groups().flatMap((g) => g.ids).filter((id) => place() === 'needs' || data.issues[id]));
  const askMap = createMemo(() => new Map(asks().map((a) => [a.id, a])));
  const cursor = createMemo(() => {
    const all = ids(), c = cursors[place()];
    return all.includes(c) ? c : all[Math.min(at[place()], all.length - 1)] ?? '';
  });
  /** How many rows would go somewhere else if the list were put in order now. */
  const all = createDeferred(inProject, { timeoutMs: 400 });
  const moved = createMemo(() => {
    const p = place(); all();
    if (p === 'needs') return 0;
    const now = new Map(untrack(() => sort(p)).flatMap((g) => g.ids.map((id) => [id, g.name] as const)));
    let n = 0;
    for (const g of orders[p]) for (const id of g.ids) { if (now.get(id) !== g.name) n++; now.delete(id); }
    return n + now.size;
  });
  return { groups, lines, ids, askMap, cursor, moved };
});
export const { groups, lines, ids, askMap, cursor, moved } = derived;

export const ask = (): Ask | undefined => { const id = viewing(); return place() === 'needs' && !trail().length ? askMap().get(cursor()) : id ? askOf(id) : undefined; };
/** The ticket on the right. */
export const viewing = (): string | undefined => trail().at(-1) ?? (place() === 'needs' ? askMap().get(cursor())?.issue_id ?? undefined : cursor() || undefined);
/** What the next word will be said to. */
export function targets(): string[] {
  if (inside()) {
    const child = part().match(/^(?:child|rel):(.+)$/)?.[1];
    if (child && data.issues[child]) return [child];
  } else if (pickedIds().length) return pickedIds();
  const v = viewing();
  return v && data.issues[v] ? [v] : [];
}

/** What's said on a ticket, less the question already shown at the top. */
export const said = (id: string) => { const a = ask(); return (data.threads[id]?.comments ?? []).filter((c) => !(a?.kind === 'mention' && c.content === a.text)); };
/** The parts of a ticket you can stand on, top to bottom. */
export function parts(): string[] {
  const id = viewing();
  if (!id) return ask() ? ['ask'] : [];
  const t = data.threads[id];
  return [
    ...(ask()?.text ? ['ask'] : []), 'title', 'body', ...children(id).map((c) => 'child:' + c.id),
    ...(t?.relations ?? []).map((r) => 'rel:' + r.related_issue_id), ...said(id).map((c) => 'say:' + c.id),
  ];
}

/* ---- Moving ---- */
/** Where you'd got to in each ticket, so coming back is coming back. */
export const left = new Map<string, { part: string; top: number }>();
const back = () => { const was = left.get(viewing() ?? '')?.part, all = parts(); return was && all.includes(was) ? was : all[0] ?? 'title'; };
export function to(id: string) {
  batch(() => { setCursors(place(), id); setAt(place(), Math.max(0, ids().indexOf(id))); setTrail([]); setPart(back()); });
}
export function step(by: number, pick = false) {
  const all = ids(), i = all.indexOf(cursor()), n = Math.max(0, Math.min(all.length - 1, i + by));
  if (pick) batch(() => { setPicked(all[i], true); setPicked(all[n], true); });
  if (all[n]) to(all[n]);
}
export function stride(by: number) {
  if (inside()) return step(by);
  const g = groups(), i = g.findIndex((x) => x.ids.includes(cursor()));
  if (by < 0 && g[i] && g[i].ids[0] !== cursor()) return to(g[i].ids[0]);
  const next = g[i + by];
  if (next) to(next.ids[0]); else if (by > 0 && g[i]) to(g[i].ids.at(-1)!);
}
export function goIn(id?: string) {
  batch(() => { if (id) to(id); setInside(true); setPart(back()); });
}
export function follow(id: string) {
  if (!data.issues[id]) void open(id).then(() => follow(id), (e) => tell(e.message, true));
  else batch(() => { setTrail([...trail(), id]); setInside(true); setPart('title'); });
}
export function goOut(): boolean {
  if (trail().length) { batch(() => { const from = trail().at(-1); setTrail(trail().slice(0, -1)); setPart(parts().find((p) => p.endsWith(from!)) ?? 'title'); if (!trail().length && !cameInside) setInside(false); }); return true; }
  if (inside()) { setInside(false); return true; }
  if (pickedIds().length) { setPicked(reconcile({})); return true; }
  if (place() === 'issues' && narrow()) { const c = cursor(); batch(() => { setNarrow(''); if (ids().includes(c)) to(c); }); return true; }
  return false;
}
const cameInside = true;
export function goTo(p: Place) {
  batch(() => { const c = cursor(); putPlace(p); setInside(false); setTrail([]); setPicked(reconcile({})); tidy(p); if (c && ids().includes(c)) to(c); setPart(parts()[0] ?? 'title'); });
}
/** Go straight to a ticket from anywhere: to its row, if this list has one. */
export function jump(id: string) {
  batch(() => {
    if (data.issues[id]?.project_id === data.projectId) {
      if (place() === 'needs' || !ids().includes(id)) { putPlace('issues'); if (narrow() && !sort('issues').some((g) => g.ids.includes(id))) setNarrow(''); tidy('issues'); }
      if (ids().includes(id)) { to(id); setInside(true); setPart('title'); return; }
    }
    follow(id);
  });
}
/** Put a new ticket where you are, not where it would sort: you stay put and it comes to you. */
export function place1(issue: Issue) {
  if (place() !== 'issues') return;
  const here = cursor(), g = orders.issues.findIndex((x) => x.ids.includes(here));
  if (g < 0) return tidy('issues');
  setOrders('issues', g, 'ids', (x) => x.toSpliced(x.indexOf(here), 0, issue.id));
  to(issue.id);
}
export const togglePick = (id = cursor()) => { if (id && place() !== 'needs') setPicked(id, picked[id] ? undefined! : true); };
export const dropPicks = () => setPicked(reconcile({}));

/* ---- Reading ahead: this ticket, then the ones a step away ---- */
let ahead = 0;
export function readAhead() {
  const id = viewing(), all = ids(), i = all.indexOf(cursor());
  clearTimeout(ahead);
  if (!id) return;
  const near = [all[i + 1], all[i + 2], all[i - 1]].map((x) => (place() === 'needs' ? askMap().get(x)?.issue_id : x)).filter((x): x is string => !!x);
  const go = async () => { await open(id).catch(() => {}); for (const n of near) if (id === viewing() && !arrived[n]) await open(n).catch(() => {}); };
  // Straight away if you've just stopped here; not for every row while a key is held down.
  ahead = window.setTimeout(go, arrived[id] ? 0 : 60);
}
