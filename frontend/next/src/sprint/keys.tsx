/** What the sprint and the rooms add to the one table of keys, which spreads these in. */
import type { Command } from '../commands.tsx';
import { toast } from '../data.ts';
import { go, project, where } from '../screen.ts';
import { Icon } from '../ui.tsx';
import { live, tell, type Question } from './live.ts';
import { look, stop, type Look } from './parts.tsx';

/** The place to type, in whatever room is on the screen. */
export const talkBox = { focus: () => {} };
const view = () => where().view;
const it = (): Look | null => { const p = view() === 'sprint' ? project() : undefined; return p ? look(p.id) : null; };
const yes = (l: Look | null) => l?.asked.find((q) => q.attestation && q.approval_mode === 'review' && !q.attestation.approved_at);
const free = (l: Look | null) => l?.asked.find((q) => !q.attestation && !q.claim);
const full = (l: Look | null) => !!l && !l.stopped && l.left <= 0;
/** Yes to the last one opens the next sprint, and that's said before you press it. */
export const opens = (l: Pick<Look, 'asked'>, q: Question) => l.asked.every((x) => x === q || (x.attestation && (x.approval_mode !== 'review' || x.attestation.approved_at)));
/** The room that's open here, or anywhere: a pause first, since that's the one everybody waits for. */
const open = () => { const p = project()?.id; return [...live.rooms.values()].filter((r) => !r.ended_at).sort((a, b) => Number(b.project_id === p) - Number(a.project_id === p) || Number(!!b.sprint_id) - Number(!!a.sprint_id))[0]; };
export const KEYS: Command[] = [
    { id: 'room', title: 'Open room', keys: ['g r'], section: 'Go to', icon: <Icon is="reply" />, run: () => { const r = open(); if (r) go(`/next/room/${r.id}`); else toast('No room is open', { detail: 'One opens by itself when a sprint is full.' }); } },
    { id: 'agree', title: 'Stop and look at the sprint, or say yes to an answer', keys: ['y'], section: 'Sprint', icon: <Icon is="check" />,
        line: () => { const l = it(), q = yes(l); return q ? (opens(l!, q) ? `say yes, and open ${l!.next}` : 'say yes') : full(l) ? 'stop and look' : null; },
        when: () => { const l = it(); return !!yes(l) || full(l); }, run: () => { const l = it()!, q = yes(l); if (q) void tell('POST', `/rituals/${q.id}/approve`, {}); else void stop(l); } },
    { id: 'speak', title: 'Say something in the room', keys: ['r'], section: 'Sprint', icon: <Icon is="reply" />, line: 'say something', when: () => (view() === 'room' ? !live.rooms.get(where().key!)?.ended_at : !!it()?.stopped), run: () => talkBox.focus() },
    { id: 'take', title: 'Answer a question nobody has taken', keys: ['i'], section: 'Sprint', icon: <Icon is="edit" />, line: 'answer one', when: () => !!free(it()), run: () => { void tell('POST', `/rituals/${free(it())!.id}/claim`, {}); } },
];
