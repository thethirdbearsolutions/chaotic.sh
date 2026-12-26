/**
 * How everybody stands, from what the server knows. Only two of the four ways
 * want your eye: they're waiting on you, or they stopped in the middle.
 * Resting is what most people are doing most of the time, and it's fine.
 */
import type { Line } from '../desk.ts';
import type { Comment, Issue, Person } from '../types.ts';

export type Standing = 'asks' | 'stopped' | 'works' | /** Has an answer from a person, and hasn't started on it. */ 'told' | 'rests';
export interface Seen { user_id: string; seen_at: string; kind: string; issue_id: string | null; issue_identifier: string | null }
export interface Owner { user_id: string; project_id: string; project_key: string; rule: string | null; builds: string[]; reviews: string[]; asleep: boolean }
export interface Crew { id: string; name: string; page: { id: string; title: string } | null; people: { user_id: string; asleep: boolean }[] }
/** A claim that ran out: the server puts the ticket back in Todo and leaves it theirs. */
export interface RanOut { issue_id: string; at: string }
export interface Floor { seen: ReadonlyMap<string, Seen>; owners: Owner[]; crews: Crew[]; ranOut: RanOut[] }

export interface World {
    people: Iterable<Person & { asleep?: boolean }>; issues: ReadonlyMap<string, Issue>; comments: ReadonlyMap<string, Comment[]>; /** What the inbox says needs you. */ needs: Line[]; floor: Floor; now: number;
}
export interface Stand {
    id: string; name: string; is: Standing; /** Will they hear you? */ hears: 'now' | 'later' | 'asleep';
    issue?: Issue; /** What they're working on, even while they wait on you for something else. */ on?: Issue; ask?: Line; /** How many things they want from you. */ wants?: number; /** Since when. */ at?: string; said?: Comment;
}
const FRESH = 3 * 60e3;
export const RANK: Record<Standing, number> = { asks: 0, stopped: 1, works: 2, told: 3, rests: 4 };

export function standings(w: World): Map<string, Stand> {
    const out = new Map<string, Stand>(), said = new Map<string, Comment>(), doing = new Map<string, Issue>(), halfway = new Map<string, { issue: Issue; at: string }>(), asks = new Map<string, Line>(), wants = new Map<string, number>();
    for (const list of w.comments.values()) for (const c of list) if (c.author_id && c.created_at > (said.get(c.author_id)?.created_at ?? '')) said.set(c.author_id, c);
    for (const i of w.issues.values()) if (i.status === 'in_progress' && i.assignee_id && i.issue_type !== 'epic' && i.updated_at > (doing.get(i.assignee_id)?.updated_at ?? '')) doing.set(i.assignee_id, i);
    // Whoever has waited longest comes first, if one person has asked twice.
    for (const l of w.needs) if (l.who && (l.issue || l.paper) && l.kind !== 'yours') wants.set(l.who, (wants.get(l.who) ?? 0) + 1);
    for (const l of w.needs) if (l.who && (l.issue || l.paper) && l.kind !== 'yours' && (!asks.has(l.who) || l.at < asks.get(l.who)!.at)) asks.set(l.who, l);
    for (const r of w.floor.ranOut) {
        const i = w.issues.get(r.issue_id), who = i?.assignee_id;
        // Still theirs and still not started again, and they haven't been back since to see it.
        if (!i || !who || i.status !== 'todo' || (w.floor.seen.get(who)?.seen_at ?? '') > r.at) continue;
        if (r.at > (halfway.get(who)?.at ?? '')) halfway.set(who, { issue: i, at: r.at });
    }
    const people = [...w.people], agents = new Set(people.filter((p) => p.is_agent).map((p) => p.user_id)), told = new Map<string, { issue: Issue; at: string }>();
    for (const [id, list] of w.comments) {
        const i = w.issues.get(id), last = list.reduce<Comment | null>((a, c) => (!a || c.created_at >= a.created_at ? c : a), null), who = i?.assignee_id;
        if (!i || !last?.author_id || !who || i.status !== 'todo' || !agents.has(who) || agents.has(last.author_id) || w.now - Date.parse(last.created_at) > 3 * 864e5 || !list.some((c) => c.author_id === who)) continue;
        if (last.created_at > (told.get(who)?.at ?? '')) told.set(who, { issue: i, at: last.created_at });
    }
    for (const p of people) {
        if (!p.is_agent || p.kind === 'service') continue;
        const id = p.user_id, ask = asks.get(id), half = halfway.get(id), on = doing.get(id), seen = w.floor.seen.get(id);
        const hears = seen && w.now - Date.parse(seen.seen_at) < FRESH ? 'now' : p.asleep ? 'asleep' : 'later';
        const base = { id, name: p.name, hears, said: said.get(id), ...(on && { on }) } as const;
        out.set(id, ask ? { ...base, is: 'asks', ask, wants: wants.get(id), issue: ask.issue, at: ask.at }
            : half && !on ? { ...base, is: 'stopped', issue: half.issue, at: half.at }
            : on ? { ...base, is: 'works', issue: on, at: said.get(id)?.issue_id === on.id ? said.get(id)!.created_at : on.updated_at }
            : told.has(id) ? { ...base, is: 'told', ...told.get(id)! }
            : { ...base, is: 'rests' });
    }
    return out;
}

export interface Group { id: string; name: string; page?: string; people: Stand[] }
const order = (a: Stand, b: Stand) => RANK[a.is] - RANK[b.is] || (a.is === 'rests' ? 0 : (a.at ?? '').localeCompare(b.at ?? '')) || a.name.localeCompare(b.name);
/** By crew. Somebody in two crews is shown in both; whoever is in none comes last. */
export function byCrew(all: Map<string, Stand>, f: Floor): Group[] {
    const placed = new Set<string>(), groups = f.crews.map((c) => ({ id: c.id, name: c.name, page: c.page?.title, people: c.people.flatMap((p) => { const s = all.get(p.user_id); if (s) placed.add(s.id); return s ? [s] : []; }).sort(order) }));
    const rest = [...all.values()].filter((s) => !placed.has(s.id)).sort(order);
    return [...groups.filter((g) => g.people.length), ...(rest.length ? [{ id: 'none', name: 'on their own', people: rest }] : [])];
}
/** By the project whose parts they look after: what there is to go by where nobody has named a crew. */
export function byPart(all: Map<string, Stand>, f: Floor, projects: { id: string; name: string }[]): Group[] {
    const of = new Map(f.owners.map((o) => [o.user_id, o.project_id]));
    const group = (id: string, name: string, some: Stand[]) => (some.length ? [{ id, name, people: some.sort(order) }] : []);
    return [...projects.flatMap((p) => group(p.id, p.name, [...all.values()].filter((s) => of.get(s.id) === p.id))), ...group('none', 'Everything else', [...all.values()].filter((s) => !of.has(s.id)))];
}
/** With no crews and nobody looking after anything there's nothing to group by: a few are one list with no name, and many go by how they stand. */
export const FEW = 8;
const HOW: [Standing[], string][] = [[['asks'], 'Waiting on you'], [['stopped'], 'Stopped halfway'], [['works'], 'At work'], [['told'], 'Has your answer'], [['rests'], 'Resting']];
export function byStanding(all: Map<string, Stand>): Group[] {
    const some = [...all.values()].sort(order);
    if (some.length <= FEW) return some.length ? [{ id: 'all', name: '', people: some }] : [];
    return HOW.map(([is, name]) => ({ id: is[0], name, people: some.filter((s) => is.includes(s.is)) })).filter((g) => g.people.length);
}
