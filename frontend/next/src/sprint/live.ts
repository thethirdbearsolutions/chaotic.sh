/** Sprints, pauses and rooms, as the server has them, kept fresh while you look. */
import { useEffect } from 'react';
import { api, changed, data } from '../data.ts';
import { place } from '../screen.ts';
import { points } from '../words.ts';
import type { Issue, Principal, Sprint as Plain } from '../types.ts';

export interface Sprint extends Plain { closed_at: string | null; in_arrears: boolean; arrears_by: number; points_remaining: number | null }
export interface Paid { id: string; sprint_id: string; issue_id: string | null; user_id: string | null; points: number; created_at: string; issue_identifier: string; issue_title: string; user: Principal | null }
export interface Said { id: string; document_id: string; author_id: string; author_name: string; author: Principal; content: string; created_at: string }
export interface Someone { user_id: string; user: Principal; wanted: boolean; joined_at: string | null; here: boolean }
export interface Room { id: string; project_id: string; reason: string; about: string | null; sprint_id: string | null; opened_by: Principal | null; opened_at: string; ended_at: string | null; outcome: string | null; said: number; last_said_at: string | null; people: Someone[] }
export interface Answer { attested_by: string; attested_by_name: string; attested_at: string; note: string | null; approved_at: string | null; approved_by_name: string | null }
export interface Question { id: string; name: string; prompt: string; approval_mode: 'auto' | 'review' | 'gate'; who_may_answer?: string; attestation: Answer | null; claim?: { user_id: string; user: Principal } | null }
export interface Ritual { id: string; name: string; prompt: string; trigger: string; approval_mode: Question['approval_mode']; is_active: boolean }
export interface Answered extends Answer { ritual_id: string; ritual_name: string; sprint_id: string | null }
interface Limbo { in_limbo: boolean; sprint_id: string | null; room_id: string | null; pending_rituals: Question[]; completed_rituals: Question[] }

export const live = {
    sprints: new Map<string, Sprint[]>(), paid: new Map<string, Paid[]>(), limbo: new Map<string, Limbo>(), /** By project: what it asks between sprints, and what was answered. */ rituals: new Map<string, Ritual[]>(), answers: new Map<string, Answered[]>(),
    rooms: new Map<string, Room>(), said: new Map<string, Said[]>(), /** What you've read of each room: the time of the last thing you saw in it. */ read: new Map<string, string>(),
};
const wanted = new Set<string>();
let soon = 0;
async function fetchAll() {
    await Promise.all(data.projects.map(async (p) => {
        const [sprints, limbo, open, ended, rituals, answers] = await Promise.all([api<Sprint[]>('GET', `/projects/${p.id}/sprints`), api<Limbo>('GET', `/rituals/limbo?project_id=${p.id}`), api<Room[]>('GET', `/projects/${p.id}/rooms`), api<Room[]>('GET', `/projects/${p.id}/rooms?ended=true`), api<Ritual[]>('GET', `/rituals?project_id=${p.id}`), api<Answered[]>('GET', `/rituals/history?project_id=${p.id}`)]);
        live.rituals.set(p.id, rituals.filter((r) => r.is_active && r.trigger === 'every_sprint')); live.answers.set(p.id, answers);
        live.sprints.set(p.id, sprints); live.limbo.set(p.id, limbo);
        for (const [id, r] of live.rooms) if (r.project_id === p.id) live.rooms.delete(id);
        for (const r of [...open, ...ended]) live.rooms.set(r.id, r);
    }));
    await Promise.all([...wanted].map(async (what) => {
        const [kind, id] = what.split(':');
        if (kind === 'paid') live.paid.set(id, await api<Paid[]>('GET', `/sprints/${id}/transactions`));
        else if (live.rooms.has(id)) live.said.set(id, await api<Said[]>('GET', `/documents/${id}/comments?limit=1000000`));
    }));
    changed();
}
export const refresh = (ms = 40) => { clearTimeout(soon); soon = window.setTimeout(() => void fetchAll().catch(() => {}), ms); };
let line: WebSocket | undefined;
/** Called by whatever shows any of it. */
export function useLive(...need: string[]) {
    const key = need.join();
    useEffect(() => {
        const fresh = need.filter((n) => !wanted.has(n));
        fresh.forEach((n) => wanted.add(n));
        if (!line) { line = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/ws?team_id=${data.team.id}`); line.onmessage = () => refresh(); addEventListener('story', () => refresh(0)); refresh(0); } else if (fresh.length) refresh(0);
    }, [key]);
}
/** Do something, then look again. */
export const tell = async <T,>(method: string, path: string, body?: unknown) => { const r = await api<T>(method, path, body); refresh(0); return r; };

// ---- a sprint, as something you can look at ---------------------------------
export interface Goal { id: string; name: string; hue: number | null }
/** One finished thing. */
export interface Piece { id: string; key: string; title: string; points: number; /** Its size in the project's own words, or nothing if nobody gave it one. */ size: string; by: string | null; byName: string; asked: string | null; goal: Goal; at: number }
const NONE: Goal = { id: '', name: 'Not for any goal', hue: null };
/** Nothing here is for a goal, because there are none: one colour, and no name for it. */
const PLAIN: Goal = { id: '', name: '', hue: 262 };
const HUES = [262, 62, 158, 12, 305, 200];
export const paint = (g: Goal) => (g.hue === null ? 'var(--upkeep)' : `oklch(var(--gl) var(--gc) ${g.hue})`);
const epicsOf = (project: string) => [...data.issues.values()].filter((i) => i.project_id === project && i.issue_type === 'epic').sort((a, b) => a.number - b.number);
const SHIRTS: Record<number, string> = { 1: 'XS', 2: 'S', 3: 'M', 5: 'L', 8: 'XL' };
export const sizeOf = (project: string, n: number | null | undefined) => (n == null ? '' : data.projects.find((p) => p.id === project)?.estimate_scale === 'tshirt' ? SHIRTS[n] ?? points(n) : points(n));
/** The same where there's a budget to spend, so that what it cost is never left to guess: a letter says how many points, and no size is one. */
export const costOf = (project: string, n: number | null | undefined) => { const s = sizeOf(project, n); return !s ? 'no size, 1 point' : s === points(n!) ? s : `${s}, ${points(n!)}`; };
/** Each epic in the project keeps its colour, whatever the sprint. */
export function goalOf(project: string, id: string | null | undefined): Goal {
    const all = epicsOf(project);
    if (!id) return all.length ? NONE : PLAIN;
    const n = all.findIndex((e) => e.id === id);
    return n < 0 ? NONE : { id, name: all[n].title, hue: HUES[n % HUES.length] };
}
export const piecesOf = (s: Sprint): Piece[] => [...(live.paid.get(s.id) ?? [])].reverse().map((t) => {
    const i = data.issues.get(t.issue_id ?? '');
    return { id: t.issue_id ?? t.id, key: t.issue_identifier, title: t.issue_title, points: t.points, size: s.budget === null ? '' : sizeOf(s.project_id, i?.estimate), by: t.user_id, byName: t.user?.name ?? 'Somebody', asked: i?.creator_id ?? null, goal: goalOf(s.project_id, i?.parent_id), at: Date.parse(t.created_at) };
});
/** The one that's running, or that everybody has stopped to look at. */
export const nowOf = (p: string) => live.sprints.get(p)?.find((s) => s.status === 'active');
export const beforeOf = (p: string) => (live.sprints.get(p) ?? []).filter((s) => s.status === 'completed' && s.activated_at).sort((a, b) => a.activated_at!.localeCompare(b.activated_at!));
export const pauseOf = (s: Sprint) => [...live.rooms.values()].find((r) => r.sprint_id === s.id);
export const goals = (all: Piece[]) => { const m = new Map<string, { goal: Goal; points: number }>(); for (const p of all) { const g = m.get(p.goal.id) ?? { goal: p.goal, points: 0 }; g.points += p.points; m.set(p.goal.id, g); } return [...m.values()].sort((a, b) => Number(!a.goal.id) - Number(!b.goal.id) || b.points - a.points); };

/** What a pause left behind: a line to keep, and what somebody meant to mend. What came of each is looked up, not remembered. */
export interface Meant { issue: Issue; done: boolean; sprint: string | null }
export function leftBy(r?: Room): { line: string; meant: Meant[] } {
    const text = r?.outcome ?? '', line = /^>\s*(.+)$/m.exec(text)?.[1] ?? '';
    const meant = [...new Set(text.match(/\b[A-Z]{2,}-\d+\b/g) ?? [])].flatMap((k) => { const issue = data.issues.get(data.byKey.get(k) ?? ''); return issue ? [issue] : []; });
    const name = (id: string) => { for (const [s, all] of live.paid) if (all.some((t) => t.issue_id === id)) return [...live.sprints.values()].flat().find((x) => x.id === s)?.name ?? null; return null; };
    return { line, meant: meant.map((issue) => ({ issue, done: issue.status === 'done', sprint: name(issue.id) })) };
}
/** Under way now, nearest to finished first. */
export const comingOf = (s: Sprint, meant: Set<string>) => [...data.issues.values()].filter((i) => i.project_id === s.project_id && i.issue_type !== 'epic' && (['in_progress', 'in_review'].includes(i.status) || (meant.has(i.id) && i.status === 'todo' && i.sprint_id === s.id)))
    .sort((a, b) => Number(meant.has(b.id)) - Number(meant.has(a.id)) || Number(b.status === 'in_review') - Number(a.status === 'in_review') || a.number - b.number);

const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long' }), CLOCK = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
export const clock = (at: number | string) => CLOCK.format(new Date(at));
export const dayName = (at: number) => { const d = (x: number) => new Date(x).toDateString(); return d(at) === d(Date.now()) ? 'today' : d(at) === d(Date.now() - 864e5) ? 'yesterday' : Date.now() - at < 6 * 864e5 ? DAY.format(new Date(at)) : DATE.format(new Date(at)); };
const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });
export const things = (n: number) => `${n} ${n === 1 ? 'thing' : 'things'}`;
const HOUR = 3600e3;
export const span = (ms: number) => { const h = ms / HOUR; return h < 1 ? `${Math.max(1, Math.round(ms / 6e4))} ${ms < 9e4 ? 'minute' : 'minutes'}` : h < 36 ? `${Math.round(h)} ${Math.round(h) === 1 ? 'hour' : 'hours'}` : `${Math.round(h / 24)} days`; };
/** How it has gone, in a sentence: bursts, and the quiet between them. */
export function pace(all: Piece[], budget = true): string {
    if (!all.length) return 'Nothing has been finished in it yet.';
    const runs: Piece[][] = [];
    for (const p of all) { const r = runs.at(-1); if (r && (p.at - r.at(-1)!.at < 10 * HOUR || dayName(p.at) === dayName(r.at(-1)!.at))) r.push(p); else runs.push([p]); }
    const sum = (r: Piece[]) => r.reduce((a, p) => a + p.points, 0), of = (r: Piece[]) => `${budget ? points(sum(r)) : things(r.length)} ${dayName(r[0].at)}`;
    if (runs.length === 1 && dayName(all[0].at) === dayName(all.at(-1)!.at)) return `All of it ${dayName(all[0].at)}, in ${span(all.at(-1)!.at - all[0].at || 1)}.`;
    if (runs.length > 3 || runs.length === 1) return `Steadily, over ${span(all.at(-1)!.at - all[0].at)}.`;
    return runs.map((r, n) => (n ? `then nothing for ${span(r[0].at - runs[n - 1].at(-1)!.at)}, then ${of(r)}` : of(r))).join(', ').replace(/^./, (c) => c.toUpperCase()) + '.';
}
export const at = () => place(`sprint/`);
