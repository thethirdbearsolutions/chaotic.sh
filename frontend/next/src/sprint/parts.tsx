/** What every way of drawing a sprint starts from, and the small parts they share. */
import { useState } from 'react';
import { data, toast } from '../data.ts';
import { openIssue, go, rooms } from '../screen.ts';
import type { Issue } from '../types.ts';
import { Face, Icon, Keys } from '../ui.tsx';
import { points } from '../words.ts';
import { at, beforeOf, clock, comingOf, dayName, goals, leftBy, live, nowOf, things, paint, pauseOf, piecesOf, tell, type Goal, type Answered, type Piece, type Question, type Ritual, type Room, type Sprint } from './live.ts';

/** What you can go through, in order, so Escape from any of it comes back here. */
export const walk = { ids: [] as string[], title: 'Sprint' };
export const openPiece = (id: string) => openIssue(id, { ids: walk.ids.includes(id) ? walk.ids : [id], title: walk.title });
export interface Past { s: Sprint; pieces: Piece[]; room?: Room; line: string; /** What was answered, where there was no room to say it in. */ answers: Answered[]; meant: { issue: Issue; done: boolean; sprint: string | null }[] }
export interface Look { s: Sprint; pieces: Piece[]; spent: number; /** None, in most projects: then nothing fills and nothing stops. */ budget: number | null; /** Without a budget there's no end to it. */ left: number; /** Over, which is when the server stops everybody. Exactly full isn't. */ over: boolean; /** What's asked before the next sprint opens, if anything is. */ rites: Ritual[]; /** There are goals to say it was for. */ goals: boolean; /** Everybody has stopped to look. */ stopped: boolean; room?: Room; asked: Question[]; next: string; coming: Issue[]; past: Past[]; meant: Set<string> }
export function look(p: string): Look | null {
    const s = nowOf(p); if (!s) return null;
    const past = beforeOf(p).map((x) => { const room = pauseOf(x); return { s: x, pieces: piecesOf(x), room, answers: (live.answers.get(p) ?? []).filter((a) => a.sprint_id === x.id && a.note), ...leftBy(room) }; }), limbo = live.limbo.get(p);
    const meant = new Set(past.at(-1)?.meant.filter((m) => !m.done).map((m) => m.issue.id)), pieces = piecesOf(s), budget = s.budget, left = budget === null ? Infinity : budget - s.points_spent, rites = live.rituals.get(p) ?? [];
    return { s, pieces, spent: s.points_spent, budget, left, over: left < 0, rites, goals: [...data.issues.values()].some((i) => i.project_id === p && i.issue_type === 'epic'), stopped: s.limbo, room: limbo?.room_id ? live.rooms.get(limbo.room_id) : undefined,
        asked: s.limbo ? [...(limbo?.completed_rituals ?? []), ...(limbo?.pending_rituals ?? [])].sort((a, b) => a.name.localeCompare(b.name)) : [],
        next: live.sprints.get(p)?.find((x) => x.status === 'planned')?.name ?? 'the next sprint', coming: comingOf(s, meant), past, meant };
}
export const stop = async (l: Look) => { try { await tell('POST', `/sprints/${l.s.id}/close`); } catch (e) { toast('The sprint is still open', { detail: (e as Error).message, bad: true }); } };
export const waiting = (l: Look) => l.asked.find((q) => q.attestation && q.approval_mode === 'review' && !q.attestation.approved_at);
export const answered = (l: Look) => l.asked.length > 0 && l.asked.every((q) => q.attestation);
export const since = (l: Look) => dayName(Date.parse(l.s.activated_at!));
export const headline = (l: Look) => l.stopped ? (answered(l) ? (waiting(l) ? 'Everything is answered. One needs your yes' : 'Everything is answered') : 'Everybody has stopped to look')
    : l.budget === null ? (l.pieces.length ? `${things(l.pieces.length)} finished since ${since(l)}` : 'Nothing is finished yet')
    : l.over ? `Full, and ${points(-l.left)} over` : l.left === 0 ? 'Exactly full' : l.pieces.length ? `Room for ${l.left} more ${l.left === 1 ? 'point' : 'points'}` : `A fresh start, with ${l.budget} points to spend`;
/** What happens when it's full, which depends on what the project asks for. */
const asksWhat = (l: Look) => `${l.rites.length === 1 ? 'one question' : `${l.rites.length} questions`}`, needsYes = (l: Look) => l.rites.some((r) => r.approval_mode === 'review');
export function explain(l: Look): string {
    if (l.stopped) return answered(l) ? `${waiting(l) ? 'Your yes ends the pause and opens' : 'That opens'} ${l.next}. Until then nobody starts or finishes anything${l.room ? ', so there’s time to say more' : ''}.`
        : `Nobody starts or finishes anything until ${l.asked.length === 1 ? 'this question is' : `these ${l.asked.length} questions are`} answered${l.asked.some((q) => q.approval_mode === 'review') ? ', and a person has said yes where one is needed' : ''}. Then ${l.next} opens. ${l.room ? 'Take a question, or just talk in the room: talking doesn’t end the pause.' : 'Agents can answer by themselves, so it may be over before you’ve read this.'}`;
    if (l.budget === null) return 'This project has no budget, so nothing fills up and nobody has to stop.';
    if (l.over) return l.rites.length ? `Nobody can start or finish anything until everybody has stopped to look: ${asksWhat(l)} to answer${needsYes(l) ? ', and a person’s yes' : ''}, and then ${l.next} opens.` : `Nobody can start or finish anything until somebody closes this sprint. That opens ${l.next}.`;
    return `Each thing we finish uses some of the sprint’s ${l.budget} points, more for bigger things. When it goes over, ${l.rites.length ? `everybody stops to answer ${asksWhat(l)} before doing more.` : `nobody can start or finish anything until somebody closes it and opens ${l.next}.`}`;
}
/** The button that ends it, in the words of what it does here. */
export function Ender({ l }: { l: Look }) {
    const [sure, setSure] = useState(false);
    if (l.stopped || l.budget === null) return null;
    if (l.over) return <button className="main" onClick={() => stop(l)}>{l.rites.length ? 'Stop and look' : `Close it, and open ${l.next}`} <Keys of="agree" /></button>;
    if (!l.pieces.length) return null;
    return sure ? <span className="sure" onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setSure(false); } }}><button autoFocus onClick={() => { setSure(false); void stop(l); }}>{l.rites.length ? 'Stop everybody' : 'Close it'} at {l.spent} of {l.budget}</button><button className="quiet" onClick={() => setSure(false)}>Carry on</button></span>
        : <button className="quiet" onClick={() => setSure(true)}>{l.rites.length ? 'Stop early…' : 'Close early…'}</button>;
}
export const Head = ({ l }: { l: Look }) => <header className="s-head" data-full={l.over || undefined}><div><h1>{headline(l)}</h1><p>{explain(l)}</p></div><Ender l={l} /></header>;
export const Legend = ({ pieces, on, set, says, threads }: { says?: string; threads?: boolean; pieces: Piece[]; on: string | null; set: (g: string | null) => void }) => (
    <ul className="legend">{says && <li><b>{says}</b></li>}{goals(pieces).filter((x) => x.goal.name).map(({ goal: g, points: n }) => <li key={g.id} data-off={(on !== null && on !== g.id) || undefined} onMouseEnter={() => set(g.id)} onMouseLeave={() => set(null)}><i style={{ background: paint(g) }} />{g.name}<b>{n}</b></li>)}{threads && <li><u className="strand" />From what we said we’d fix to where it got done</li>}</ul>
);
const nameOf = (id: string | null) => (id && data.known.get(id)?.name) || 'somebody';
/** One finished thing, said in a line. */
export function About({ p, open }: { p: Piece; open?: boolean }) {
    const own = p.asked === p.by;
    return <div className="aboutit"><i style={{ background: paint(p.goal) }} /><div><b>{p.title}</b><span>{p.size ? `${p.size}, finished` : 'Finished'} by {p.byName} {dayName(p.at)} at {clock(p.at)}. {own ? (p.goal.id ? `${p.byName} found it on the way.` : `Nobody asked for it: ${p.byName} found it.`) : `${nameOf(p.asked)} ${p.asked && data.known.get(p.asked)?.is_agent ? 'filed' : 'asked for'} it.`} {p.goal.id ? `For ${p.goal.name}.` : ''}</span></div>{open !== false && <button className="quiet" onClick={() => openPiece(p.id)}>Open {p.key} <Keys of="open" /></button>}</div>;
}
export const Promise_ = ({ m, now }: { m: Past['meant'][number]; now?: boolean }) => (
    <button className="meant" data-done={m.done || undefined} data-lost={(!m.done && !(now && m.issue.assignee_id)) || undefined} onClick={() => openPiece(m.issue.id)}><Icon is={m.done ? 'check' : 'right'} /><span>{m.issue.title}</span><small>{m.done ? `done in ${m.sprint ?? 'a later sprint'}` : now && m.issue.assignee_id ? `${nameOf(m.issue.assignee_id)} has it` : now ? 'nobody has it' : 'still not done'}</small></button>
);
/** What was answered between two sprints, where nothing was said in a room. */
export const Answers = ({ of }: { of: Past }) => <>{of.answers.map((a) => <p key={a.ritual_id} className="said-then"><small>{a.ritual_name.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())}, {a.attested_by_name}</small>{a.note}</p>)}</>;
export const focusOn = (id: string | null) => { at().focus = id; };
/** A pause has one home while it lasts: its sprint. Afterwards what was said is a room like any other. */
export const roomPath = (r: Room) => (r.sprint_id && !r.ended_at ? `/next/${data.projects.find((p) => p.id === r.project_id)?.key}/sprint` : `/next/room/${r.id}`);
export const enter = (r: Room) => go(roomPath(r));
rooms.path = (id) => { const r = live.rooms.get(id); return r && roomPath(r); };
export const Who = ({ id }: { id: string }) => <Face id={id} size={18} />;
export type { Goal };
