/** What the sprint and the rooms add to the one table of keys, which spreads these in. */
import type { Command } from '../commands.tsx';
import type { Item } from '../screen.ts';
import { changed, data, toast } from '../data.ts';
import { go, project, where } from '../screen.ts';
import { Icon } from '../ui.tsx';
import { live, tell, type Question } from './live.ts';
import { look, roomPath, stop, type Look } from './parts.tsx';

/** The place to type, in whatever room is on the screen. */
export const talkBox = { focus: () => {}, /** You were asked for a yes, and haven't said it. */ why: false };
/** The question you're writing the answer to, and the words so far. */
export const answering = { id: null as string | null, words: new Map<string, string>() };
/** Take it, if nobody has, and start writing. */
export const answer = async (q: Question) => {
    if (!q.claim) try { await tell('POST', `/rituals/${q.id}/claim`, {}); } catch (e) { toast('You haven’t got it', { detail: (e as Error).message, bad: true }); return; }
    answering.id = q.id; changed();
};
const view = () => where().view;
const it = (): Look | null => { const p = view() === 'sprint' ? project() : undefined; return p ? look(p.id) : null; };
const yes = (l: Look | null) => l?.asked.find((q) => q.attestation && q.approval_mode === 'review' && !q.attestation.approved_at);
/** One you have already comes before one nobody has. */
const free = (l: Look | null) => l?.asked.find((q) => !q.attestation && q.claim?.user_id === data.me) ?? l?.asked.find((q) => !q.attestation && !q.claim);
const full = (l: Look | null) => !!l && !l.stopped && l.over;
/** Yes to the last one opens the next sprint, and that's said before you press it. */
export const opens = (l: Pick<Look, 'asked'>, q: Question) => l.asked.every((x) => x === q || (x.attestation && (x.approval_mode !== 'review' || x.attestation.approved_at)));
/** The rooms that are open, here first, and a pause before the rest, since that's the one everybody waits for. */
const open = () => { const p = project()?.id; return [...live.rooms.values()].filter((r) => !r.ended_at).sort((a, b) => Number(b.project_id === p) - Number(a.project_id === p) || Number(!!b.sprint_id) - Number(!!a.sprint_id)); };
/** The same, to choose from or to find by name, from anywhere. */
export const rooms = (): Item[] => open().map((r) => ({ id: `room:${r.id}`, label: r.sprint_id ? 'The pause' : r.reason, words: 'room open', note: data.projects.find((p) => p.id === r.project_id)?.name, icon: <Icon is="reply" />, section: 'Go to', run: () => go(roomPath(r)) }));
export const KEYS: Command[] = [
    { id: 'room', title: 'Open room', keys: ['g r'], section: 'Go to', icon: <Icon is="reply" />, run: () => { const all = rooms(); if (all.length > 1) return { hint: 'Go to an open room…', items: () => all }; if (all[0]) all[0].run(); else toast('No room is open', { detail: data.projects.some((p) => p.limbo_room) ? 'One opens by itself when a sprint is full.' : undefined }); } },
    { id: 'agree', title: 'End a full sprint, or say yes to an answer', keys: ['y'], section: 'Sprint', icon: <Icon is="check" />,
        line: () => { const l = it(), q = yes(l); return q ? (opens(l!, q) ? `say yes, and open ${l!.next}` : 'say yes') : full(l) ? (l!.rites.length ? 'stop and look' : `close it, and open ${l!.next}`) : null; },
        when: () => { const l = it(); return !!yes(l) || full(l); }, run: () => { const l = it()!, q = yes(l); if (q) void tell('POST', `/rituals/${q.id}/approve`, {}); else void stop(l); } },
    { id: 'speak', title: 'Say something in the room', keys: ['r'], section: 'Sprint', icon: <Icon is="reply" />, line: 'say something', when: () => (view() === 'room' ? !live.rooms.get(where().key!)?.ended_at : !!it()?.stopped), run: () => talkBox.focus() },
    { id: 'take', title: 'Answer one of the questions', keys: ['i'], section: 'Sprint', icon: <Icon is="edit" />, line: () => (free(it())?.claim ? 'write your answer' : 'answer one'), when: () => !!free(it()), run: () => { void answer(free(it())!); } },
];
