// What needs you, what is worth a look, what happened, and what you can skip.
// Pure functions over the store, so the judgement is in one file and tested.
import type { Comment, Entry, Issue, Person, Project } from './api';
import type { State } from './store';

export type Ask =
  | { kind: 'approve'; key: string; issue: Issue; entry: Entry; who: string; at: string; text: string; stopped: boolean }
  | { kind: 'question'; key: string; issue: Issue; entry?: Entry; who: string; at: string; text: string; stopped: boolean }
  | { kind: 'todo'; key: string; issue: Issue; entry?: Entry; who: string; at: string; text: string; stopped: false }
  | { kind: 'sprint'; key: string; project: Project; at: string; text: string; entry?: Entry; limbo: boolean }
  | { kind: 'quiet'; key: string; issue: Issue; who: string; at: string; text: string }
  | { kind: 'untouched'; key: string; issue: Issue; at: string; text: string }
  | { kind: 'going'; key: string; project: Project; at: string; report: Report; drifting: boolean }
  | { kind: 'filed'; key: string; issues: Issue[]; at: string }
  | { kind: 'skip'; key: string; entries: Entry[]; at: string };
export type AskKind = Ask['kind'];

export interface Report {
  finished: Issue[]; asked: Issue[]; unasked: Issue[]; goals: { epic: Issue; done: number; doing: number }[];
  doing: Issue[]; unstarted: Issue[]; points: number;
}

const HOUR = 3600e3;
const age = (iso: string) => Date.now() - Date.parse(iso);
const ended = (i: Issue) => i.status === 'done' || i.status === 'canceled';
const isAgent = (s: State, id: string | null) => !!id && !!s.people.get(id)?.is_agent;
export const lastTouched = (s: State, i: Issue) => {
  const a = s.activity.find((x) => x.issue_id === i.id)?.created_at;
  return a && a > i.updated_at ? a : i.updated_at;
};
/** What an agent has on right now, latest first. */
export const doing = (s: State, person: string) => {
  let best: Issue | undefined;
  for (const i of s.issues.values()) if (i.status === 'in_progress' && i.assignee_id === person && (!best || i.updated_at > best.updated_at)) best = i;
  return best;
};

/** An agent in a word or two: stopped by you, on something, about to be, or free. */
export function standing(s: State, id: string, waiting: Set<string>): { text: string; stuck: boolean; issue?: Issue } {
  const d = doing(s, id);
  if (waiting.has(id)) return { text: 'waiting', stuck: true, issue: d };
  if (d) return Date.now() - Date.parse(lastTouched(s, d)) > 4 * HOUR ? { text: 'quiet', stuck: true, issue: d } : { text: d.identifier, stuck: false, issue: d };
  const next = [...s.issues.values()].find((i) => i.assignee_id === id && i.status === 'todo');
  return next ? { text: `next ${next.identifier}`, stuck: false, issue: next } : { text: 'free', stuck: false };
}
export const waitingFor = (d: Desk) => new Set(d.needs.flatMap((a) => ('who' in a ? [a.who] : [])));

/** Asked for: a person filed it, or a person made the epic it serves. Everything else is work agents found for themselves. */
export const wasAskedFor = (s: State, i: Issue) => {
  const epic = i.parent_id ? s.issues.get(i.parent_id) : undefined;
  return !!(i.creator && !i.creator.is_agent) || !!(epic?.creator && !epic.creator.is_agent);
};

export function reportOn(s: State, project: string, since: string): Report {
  const mine = [...s.issues.values()].filter((i) => i.project_id === project && i.issue_type !== 'epic');
  const finished = mine.filter((i) => i.status === 'done' && (i.completed_at ?? i.updated_at) >= since).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const asked = finished.filter((i) => wasAskedFor(s, i)), going = mine.filter((i) => i.status === 'in_progress');
  const goals = new Map<string, { epic: Issue; done: number; doing: number }>();
  const count = (i: Issue, k: 'done' | 'doing') => {
    const epic = i.parent_id ? s.issues.get(i.parent_id) : undefined;
    if (!epic) return;
    const g = goals.get(epic.id) ?? { epic, done: 0, doing: 0 };
    g[k]++; goals.set(epic.id, g);
  };
  asked.forEach((i) => count(i, 'done')); going.filter((i) => wasAskedFor(s, i)).forEach((i) => count(i, 'doing'));
  return {
    finished, asked, unasked: finished.filter((i) => !asked.includes(i)), goals: [...goals.values()].sort((a, b) => b.done - a.done), doing: going,
    unstarted: mine.filter((i) => (i.priority === 'urgent' || i.priority === 'high') && i.status === 'todo' && !i.assignee_id && i.creator && !i.creator.is_agent)
      .sort((a, b) => +(b.priority === 'urgent') - +(a.priority === 'urgent')),
    points: finished.reduce((n, i) => n + (i.estimate ?? 1), 0),
  };
}

/** The newest thing someone else said that you have not answered. */
export function openQuestion(comments: Comment[] | undefined, me: string): Comment | null {
  const c = comments?.at(-1);
  return c && c.author_id !== me ? c : null;
}
const asksSomething = (text: string | null) => !!text && /\?(\s|$|[)"'*])/.test(text);

/** Filed by someone else since you last looked, and not started or sorted yet. */
export const isFresh = (s: State, i: Issue) => i.created_at >= s.since && i.creator_id !== s.me && i.issue_type !== 'epic' && !i.assignee_id && i.priority === 'no_priority' && i.status === 'backlog';
export const freshOnes = (s: State) => [...s.issues.values()].filter((i) => isFresh(s, i)).sort((a, b) => b.created_at.localeCompare(a.created_at));

export interface Desk { needs: Ask[]; look: Ask[]; happened: Ask[] }
export function desk(s: State): Desk {
  const needs: Ask[] = [], look: Ask[] = [], happened: Ask[] = [], skip: Entry[] = [], placed = new Set<string>();
  const stopped = (who: string | null) => isAgent(s, who) && !doing(s, who!);

  for (const p of s.projects) {
    const sp = s.sprints.get(p.id);
    if (sp && !sp.limbo && sp.budget != null && sp.points_spent > sp.budget)
      needs.push({ kind: 'sprint', key: `sprint:${sp.id}`, project: p, at: sp.activated_at ?? '', limbo: false, text: `${sp.name} has spent ${sp.points_spent} of its ${sp.budget} points. Nothing in ${p.name} can start or finish until you close it.` });
  }
  for (const e of s.inbox) {
    if (e.state !== 'open') continue;
    const issue = e.issue_id ? s.issues.get(e.issue_id) : undefined, who = e.source_user_id ?? '';
    const decide = e.actions.some((a) => a.kind === 'approve');
    if (decide && issue) { needs.push({ kind: 'approve', key: e.id, issue, entry: e, who, at: e.created_at, text: e.body ?? '', stopped: stopped(who) }); placed.add(issue.id); }
    else if (decide && e.project_id && s.projects.some((p) => p.id === e.project_id))
      needs.push({ kind: 'sprint', key: e.id, project: s.projects.find((p) => p.id === e.project_id)!, at: e.created_at, text: e.body ?? e.title, entry: e, limbo: true });
    else if (e.kind === 'mention' && issue && asksSomething(e.body)) needs.push({ kind: 'question', key: e.id, issue, entry: e, who, at: e.created_at, text: e.body!, stopped: stopped(who) });
    else if (!(e.kind === 'assignment' && issue?.assignee_id === s.me && !ended(issue))) skip.push(e);
  }
  for (const i of s.issues.values()) {
    if (i.assignee_id !== s.me || ended(i) || placed.has(i.id) || i.issue_type === 'epic') continue;
    const entry = s.inbox.find((e) => e.issue_id === i.id && e.kind === 'assignment'), q = openQuestion(s.comments.get(i.id), s.me);
    if (q) needs.push({ kind: 'question', key: `mine:${i.id}`, issue: i, entry, who: q.author_id ?? '', at: q.created_at, text: q.content, stopped: stopped(q.author_id) });
    else if (s.comments.has(i.id) && (i.status === 'todo' || i.status === 'in_progress' || entry))
      needs.push({ kind: 'todo', key: `mine:${i.id}`, issue: i, entry, who: entry?.source_user_id ?? i.creator_id ?? '', at: entry?.created_at ?? i.updated_at, text: '', stopped: false });
  }
  // What stops everyone, then who has nothing else to do, then the longest wait. Your own work comes last.
  const weight = (a: Ask) => (a.kind === 'sprint' ? 0 : a.kind === 'todo' ? 3 : 'stopped' in a && a.stopped ? 1 : 2);
  needs.sort((a, b) => weight(a) - weight(b) || a.at.localeCompare(b.at));

  for (const i of s.issues.values()) {
    if (i.status !== 'in_progress' || !isAgent(s, i.assignee_id) || i.issue_type === 'epic') continue;
    const at = lastTouched(s, i);
    if (age(at) > 4 * HOUR) look.push({ kind: 'quiet', key: `quiet:${i.id}:${at}`, issue: i, who: i.assignee_id!, at, text: '' });
  }
  for (const p of s.projects) {
    const r = reportOn(s, p.id, s.since);
    const drifting = r.finished.length >= 4 && r.unasked.length > r.asked.length;
    for (const i of r.unstarted) if (i.priority === 'urgent' && age(i.created_at) > 24 * HOUR) look.push({ kind: 'untouched', key: `untouched:${i.id}`, issue: i, at: i.created_at, text: '' });
    if (r.finished.length || r.doing.length) (drifting ? look : happened).push({ kind: 'going', key: `going:${p.id}:${s.since}`, project: p, at: r.finished[0]?.updated_at ?? s.since, report: r, drifting });
  }
  look.sort((a, b) => +(b.kind === 'going') - +(a.kind === 'going'));
  const filed = freshOnes(s);
  if (filed.length) happened.push({ kind: 'filed', key: `filed:${filed[0].id}`, issues: filed, at: filed[0].created_at });
  if (skip.length) happened.push({ kind: 'skip', key: 'skip', entries: skip, at: skip[0].created_at });
  const here = (a: Ask) => !s.gone.has(a.key) && !s.put[a.key];
  return { needs: needs.filter(here), look: look.filter(here), happened: happened.filter(here) };
}

/** An unstarted crew first, so the free ones are easiest to hand work to. */
export const crew = (s: State): Person[] => [...s.people.values()].filter((p) => p.is_agent && p.kind !== 'service').sort((a, b) => a.name.localeCompare(b.name));
