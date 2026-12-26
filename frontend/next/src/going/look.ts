/**
 * Is the work going where you asked? Asked for: a person filed it, or a person
 * made the epic it's for. The rest agents found for themselves, which is often
 * worth doing and shouldn't be most of it.
 */
import type { Issue, Principal } from '../types.ts';

export type Span = 'day' | 'week' | 'month';
export const SPANS: Record<Span, { name: string; hours: number; bar: number }> = { day: { name: '24 hours', hours: 24, bar: 1 }, week: { name: '7 days', hours: 168, bar: 6 }, month: { name: '30 days', hours: 720, bar: 24 } };
const HOUR = 36e5;
export const worth = (i: Issue) => i.estimate ?? 1;
export const sum = (all: Issue[]) => all.reduce((n, i) => n + worth(i), 0);

export interface Piece { /** The epic's id, or a name for what has none. */ id: string; epic: Issue | null; asked: boolean; done: Issue[]; doing: Issue[]; todo: Issue[]; /** Finished before this span. */ before: number }
export interface Bar { from: number; to: number; asked: Issue[]; found: Issue[] }
export type Verdict = 'yours' | 'half' | 'drift' | 'quiet';
export interface Look {
    /** Points, or only how many things: where nothing has a budget, nobody has to say how big a thing is. */ sized: boolean;
    /** There are epics, so there's something to say it was asked for. Without them there's only who filed it, and agents file what they were told to: too little to call it drifting. */ goals: boolean;
    span: Span; from: number; now: number; asked: Issue[]; found: Issue[]; verdict: Verdict; /** How much of it was asked for, 0 to 1. */ share: number;
    /** What was finished last, whenever that was. */ last?: Issue; pieces: Piece[]; bars: Bar[]; doing: Issue[]; /** You asked for it, it matters, and nobody has begun. */ waiting: Piece[]; /** Urgent, and nobody has it. Oldest first. */ urgent: Issue[];
}
interface World { issues: Iterable<Issue>; isAgent: (id: string | null, as?: Principal | null) => boolean; /** What you've said yes to since. */ adopted: ReadonlySet<string>; now: number; sized?: boolean }

/** The stretches where nothing was finished, if they're long enough to wonder about: a quarter of the span. */
export function gaps(l: Look): [number, number][] {
    const out: [number, number][] = []; let from: number | null = null;
    for (const b of [...l.bars, null]) {
        if (b && !b.asked.length && !b.found.length) from ??= b.from;
        else if (from != null) { const to = b ? b.from : l.now; if (to - from >= (l.now - l.from) / 4) out.push([from, to]); from = null; }
    }
    return out;
}
/** Theirs, and nobody means to go on with it: what's left is in the backlog, where "That's enough" puts it. */
export const left = (p: Piece) => !p.asked && !p.doing.length && p.todo.every((i) => i.status === 'backlog');

/** Nothing happened in it: the shortest longer one that says something, so the page isn't a blank. */
export function around(l: Look, look: (s: Span) => Look): Look {
    for (const s of (['week', 'month'] as const)) if (l.verdict === 'quiet' && SPANS[s].hours > SPANS[l.span].hours) { const wider = look(s); if (wider.verdict !== 'quiet') return wider; }
    return l;
}
export function lookAt(w: World, project: string, span: Span): Look {
    const all = [...w.issues].filter((i) => i.project_id === project && i.status !== 'canceled'), epics = new Map(all.filter((i) => i.issue_type === 'epic').map((i) => [i.id, i]));
    const byPerson = (i: Issue) => !w.isAgent(i.creator_id, i.creator), yours = (e: Issue) => byPerson(e) || w.adopted.has(e.id);
    const askedFor = (i: Issue) => { const e = i.parent_id && epics.get(i.parent_id); return byPerson(i) || (!!e && yours(e)); };
    const { hours, bar } = SPANS[span], from = w.now - hours * HOUR, at = (i: Issue) => Date.parse(i.completed_at ?? i.updated_at);
    const sized = w.sized ?? true, work = all.filter((i) => i.issue_type !== 'epic').map((i) => (sized ? i : { ...i, estimate: 1 })), finished = work.filter((i) => i.status === 'done').sort((a, b) => at(b) - at(a)), over = finished.filter((i) => at(i) >= from);
    const asked = over.filter(askedFor), found = over.filter((i) => !askedFor(i)), doing = work.filter((i) => i.status === 'in_progress' || i.status === 'in_review');
    const pieces = new Map<string, Piece>();
    for (const i of work) {
        const epic = (i.parent_id && epics.get(i.parent_id)) || null, mine = epic ? yours(epic) : askedFor(i), id = epic?.id ?? (mine ? 'asked' : 'found');
        const p = pieces.get(id) ?? { id, epic, asked: mine, done: [], doing: [], todo: [], before: 0 };
        if (i.status === 'done') { if (at(i) >= from) p.done.push(i); else p.before += worth(i); } else if (i.status === 'in_progress' || i.status === 'in_review') p.doing.push(i); else p.todo.push(i);
        pieces.set(id, p);
    }
    // Only what moved in this span, or what you asked for and still want.
    const open = (p: Piece) => !!p.epic && p.epic.status !== 'done' && p.asked && p.todo.length > 0;
    const shown = [...pieces.values()].filter((p) => p.done.length || p.doing.length || open(p)).sort((a, b) => +!a.epic - +!b.epic || sum(b.done) - sum(a.done) || b.doing.length - a.doing.length);
    const bars = Array.from({ length: hours / bar }, (_, n) => ({ from: from + n * bar * HOUR, to: from + (n + 1) * bar * HOUR, asked: [] as Issue[], found: [] as Issue[] }));
    for (const [list, side] of [[asked, 'asked'], [found, 'found']] as const) for (const i of list) bars[Math.min(bars.length - 1, Math.floor((at(i) - from) / (bar * HOUR)))]?.[side].push(i);
    const total = sum(over), share = total ? sum(asked) / total : 0;
    const urgent = work.filter((i) => i.priority === 'urgent' && !i.assignee_id && (i.status === 'todo' || i.status === 'backlog')).sort((a, b) => a.created_at.localeCompare(b.created_at));
    return { sized, goals: epics.size > 0, urgent, span, from, now: w.now, asked, found, share, verdict: !over.length ? 'quiet' : share >= 2 / 3 ? 'yours' : share >= 0.5 ? 'half' : 'drift', last: finished[0], pieces: shown, bars, doing, waiting: shown.filter((p) => open(p) && !p.doing.length && !p.done.length && !p.before) };
}
