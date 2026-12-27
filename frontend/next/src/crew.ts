/**
 * One crew, from what's written down: the goals its people have tickets in,
 * what they finished each week together, and which other crews they're in.
 * Never what anybody is doing now, and never a count for one of them. All the
 * judging is here, in functions of the data alone.
 */
import { weekStart } from './agent.ts';
import type { Crew, Finish, Issue, Start, Work } from './types.ts';

export interface Seen { issues: ReadonlyMap<string, Issue> }
export const WEEKS = 8;
const newest = (a: { at: string }, b: { at: string }) => Date.parse(b.at) - Date.parse(a.at);

/** When each of the last weeks began, the oldest first. The last is this one. */
export function weeks(now = new Date()) {
    return Array.from({ length: WEEKS }, (_, n) => { const d = new Date(weekStart(now)); d.setDate(d.getDate() - 7 * (WEEKS - 1 - n)); return d.toISOString(); });
}
/** Those still finished, as far as we know: it may have been reopened since we asked. */
const still = (w: Seen, work: Work) => work.finished.flatMap((f) => { const issue = w.issues.get(f.issue_id); return issue?.status === 'done' ? [{ ...f, issue }] : []; }).sort(newest);
/** How many tickets the crew finished in each of those weeks. */
export function byWeek(w: Seen, work: Work, now = new Date()) {
    const from = weeks(now), at = from.map(Date.parse), n = from.map(() => 0);
    for (const f of still(w, work)) { const k = at.findLastIndex((t) => t <= Date.parse(f.at)); if (k >= 0) n[k]++; }
    return from.map((start, k) => ({ from: start, n: n[k] }));
}

export interface Doing { issue: Issue; /** Whose it is; whoever started it, when it's nobody's. */ who: string | null; start?: Start }
export interface Did extends Finish { issue: Issue }
export interface Goal {
    /** Null for tickets under no goal. */ epic: Issue | null; doing: Doing[]; did: Did[]; /** Of all its tickets, whoever's. Those canceled don't count, nor goals within it: nobody is told as having finished one. */ of: number; done: number;
}
/**
 * The goals they have tickets in. First those with something in progress, then
 * those with something finished lately, each with the latest first. What's
 * under no goal is last. A goal that's finished stays for as long as the weeks we show.
 */
export function goals(w: Seen, crew: Crew, work: Work, now = new Date()): Goal[] {
    const people = new Set(crew.people.map((p) => p.user_id)), starts = new Map(work.started.map((s) => [s.issue_id, s])), since = Date.parse(weeks(now)[0]);
    const by = new Map<string | null, Goal>(), all = new Map<string, { of: number; done: number }>();
    for (const i of w.issues.values()) if (i.parent_id && i.status !== 'canceled' && i.issue_type !== 'epic') { const n = all.get(i.parent_id) ?? { of: 0, done: 0 }; n.of++; if (i.status === 'done') n.done++; all.set(i.parent_id, n); }
    const goal = (i: Issue) => {
        const parent = i.parent_id ? w.issues.get(i.parent_id) : undefined, epic = parent?.issue_type === 'epic' ? parent : null, id = epic?.id ?? null;
        return by.get(id) ?? by.set(id, { epic, doing: [], did: [], of: 0, done: 0, ...(id ? all.get(id) : {}) }).get(id)!;
    };
    for (const issue of w.issues.values()) {
        if (issue.status !== 'in_progress' || issue.issue_type === 'epic') continue;
        const start = starts.get(issue.id), who = issue.assignee_id ?? start?.user_id ?? null;
        if (who && people.has(who)) goal(issue).doing.push({ issue, who, start });
    }
    for (const f of still(w, work)) goal(f.issue).did.push(f);
    const last = (g: Goal) => Math.max(0, ...g.doing.map((d) => Date.parse(d.start?.at ?? d.issue.updated_at)), ...g.did.map((d) => Date.parse(d.at)));
    for (const g of by.values()) g.doing.sort((a, b) => (b.start?.at ?? '').localeCompare(a.start?.at ?? '') || a.issue.id.localeCompare(b.issue.id));
    return [...by.values()].filter((g) => g.doing.length || last(g) >= since)
        .sort((a, b) => Number(!a.epic) - Number(!b.epic) || Number(!a.doing.length) - Number(!b.doing.length) || last(b) - last(a) || (a.epic?.id ?? '').localeCompare(b.epic?.id ?? ''));
}
/** The other crews somebody is in, by name. */
export const alsoIn = (crews: readonly Crew[], who: string, not: string) => crews.filter((c) => c.id !== not && c.people.some((p) => p.user_id === who));
/**
 * Goals only one of them has tickets in, and that one is in another crew too:
 * likelier that crew's than this one's, so each gets a line of its own. A crew of one or two is what they do,
 * and where there'd be nothing else, they're this crew's goals after all.
 */
export function asides(crews: readonly Crew[], crew: Crew, all: readonly Goal[]) {
    const own: Goal[] = [], aside: { goal: Goal; who: string; crews: Crew[] }[] = [];
    for (const g of all) {
        const hands = new Set([...g.doing.map((d) => d.who!), ...g.did.map((d) => d.user_id)]), [who] = hands, others = hands.size === 1 ? alsoIn(crews, who, crew.id) : [];
        if (g.epic && crew.people.length > 2 && others.length) aside.push({ goal: g, who, crews: others }); else own.push(g);
    }
    return own.length ? { own, aside } : { own: [...all], aside: [] };
}
/** The first thing a document says: not its headings, lists or pictures. */
export function opening(md: string | null, most = 320) {
    const first = (md ?? '').replace(/```[\s\S]*?(```|$)/g, '').split(/\n\s*\n/).map((b) => b.replace(/^#{1,6} .*(\n|$)/gm, '').trim()).find((b) => b && !/^([-*+>|<]|\d+\.\s|!\[|---)/.test(b));
    if (!first) return '';
    const text = first.replace(/\s+/g, ' ');
    return text.length <= most ? text : `${text.slice(0, most - 1).replace(/\s+\S*$/, '')}…`;
}
