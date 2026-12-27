/** Every way a screen may change something. Each is one step, with one undo. */
import type { Change, Part, Step } from './changes.ts';
import { changes, data, isNew, isOpen, kinds, nameOf, named, short, some, tiesOf, titled, views } from './data.ts';
import { SAYS, asksFor, joins, now } from './kinds.ts';
import { changed } from './redraw.ts';
import { dismiss, toast, toasts } from './toasts.ts';
import type { Approval, Decision, Entry, Issue, Patch, Sprint } from './types.ts';
import { screen } from './screen.ts';
import { putBack, renamed, takeOut } from './writing.ts';

/** Do it, as one step with one undo. `say`: put up a line about it. */
export function act(label: string, parts: Part[], say = true, detail?: string) {
    data.acts++;
    const step = changes.act(label, parts);
    if (!step) return null;
    // An Undo button only ever means the last thing you did.
    for (const old of toasts.filter((t) => t.undo)) dismiss(old.id);
    if (say) toast(label, { id: step.id, undo: true, detail });
    return step;
}

/** What couldn't be done is old news once you've gone back on it. */
const calm = () => { for (const old of toasts.filter((t) => t.these)) dismiss(old.id); };
/** What you had said is in its box again when that's undone, and out of it when it's said after all. */
function words(step: Step, does: 'drop' | 'make', move: typeof takeOut) {
    const said = step.changes.filter((c) => c.kind === 'comment' && c.does === does && typeof c.to.content === 'string');
    for (const c of said) move(c.to, c.to.content as string);
    if (said.length) { screen.redraw++; changed(); }
}
export function undo() { calm(); const step = changes.undo(); if (step) words(step, 'drop', putBack); else toast('Nothing to undo'); }
export function redo() { calm(); const step = changes.redo(); if (step) words(step, 'make', takeOut); else toast('Nothing to redo'); }
/** Set by the screen: how to ask for the words a ritual wants before a ticket may move. */
export interface Rite { id: string; name: string; prompt: string; approval_mode: string; attestation: unknown }
export const gate = {
    /** Select these in the list in front of you. Answers whether they're all in it; `ask`: only that. */
    pick: null as null | ((ids: string[], ask?: boolean) => boolean),
    ask: null as null | ((issue: string, rites: Rite[], answer: (rite: Rite, note: string) => void) => boolean) };

/** Change one issue or many. `say` puts up a toast; many always do, and so does closing one, which takes it off the list. `was`: what somebody was looking at as they wrote. */
export function change(ids: string[], make: Patch | ((i: Issue) => Patch), label: string, say = false, was?: Patch, detail?: string) {
    const parts: Part[] = [];
    for (const id of ids) {
        const i = data.issues.get(changes.real(id));
        if (i) parts.push({ kind: 'issue', ref: i.id, set: typeof make === 'function' ? make(i) : make, was });
        // Somebody deleted it while you were writing. It can't be saved, but the words are kept.
        else if (was && typeof make !== 'function') parts.push({ kind: 'issue', ref: changes.real(id), set: make, was });
    }
    const moves = parts.filter((p) => 'set' in p && data.issues.has(p.ref) && Object.entries(p.set).some(([f, v]) => JSON.stringify(v) !== JSON.stringify(kinds.issue.get!(data.issues.get(p.ref)!, f))));
    return act(`${named(moves.map((p) => (p as { ref: string }).ref))} ${label}`, was ? parts : moves, say || moves.length > 1 || moves.some((p) => 'set' in p && ['done', 'canceled'].includes(p.set.status as string)), detail);
}

/**
 * Say what tickets have to do with another, or, if all of them have it already, that they don't.
 * A repeat is canceled too, so never one the other is a repeat of: nothing open would be left for the work. (Through a third ticket the server refuses it, and knows better.) Two tickets have one thing to do with each other: the new one takes the old one's place.
 */
export function relate(ids: string[], how: 'blocks' | 'blocked_by' | 'duplicates' | 'relates_to', other: string) {
    const parts: Part[] = [], names: string[] = [], type = how === 'blocked_by' ? 'blocks' : how;
    const all = ids.map(changes.real).filter((id) => id !== other && data.issues.has(id));
    if (!data.issues.has(other) || !ids.some((id) => data.issues.has(changes.real(id)))) { toast(`${data.issues.has(other) ? named(ids) : nameOf(other)} isn’t there any more`, { bad: true }); return null; }
    const between = (id: string) => [...views.tie.view.values()].filter((t) => joins(t, id, other));
    const is = (id: string) => tiesOf(id, how).includes(other), closes = (id: string) => how === 'duplicates' && isOpen(data.issues.get(id)!);
    const over = all.every((id) => is(id) && !closes(id)), kept = how === 'duplicates' && !over ? all.filter((id) => tiesOf(other, how).includes(id)) : [];
    const rest = all.filter((id) => !kept.includes(id)), closed = rest.filter(closes).length;
    const keys = some(kept.map(nameOf)), why = kept.length ? `${nameOf(other)} is a repeat of ${keys} already, so ${keys} ${kept.length > 1 ? 'stay as they are' : 'stays as it is'}.` : '';
    if (kept.length && !rest.some((id) => !is(id) || closes(id))) { toast(why, { bad: true, detail: `If that’s the wrong way round, ${isOpen(data.issues.get(other)!) ? '' : `reopen ${nameOf(other)} and `}take that link off first.` }); return null; }
    for (const id of rest) {
        const on = { line: `issue:${id}`, whole: true }, has = is(id);
        if (!over && has && !closes(id)) continue;
        names.push(id);
        // Canceling first: that's what is refused most.
        if (closes(id)) parts.push({ kind: 'issue', ref: id, set: { status: 'canceled' }, ...on });
        if (!over && has) continue;
        // A plain link is the server's to make more of, in one go.
        for (const { id: ref, ...body } of between(id)) if (over ? body.type === type && (how === 'relates_to' || (how === 'blocked_by' ? body.to : body.from) === id) : body.type !== 'relates_to') parts.push({ kind: 'tie', ref, drop: body, ...on });
        if (!over) parts.push({ kind: 'tie', make: how === 'blocked_by' ? { from: other, to: id, type } : { from: id, to: other, type }, ...on });
    }
    const shut = names.filter((id) => data.issues.get(id)!.status === 'canceled').map(nameOf), says = `${SAYS[how]} ${nameOf(other)}`, many = names.length > 1, it = data.issues.get(other)!;
    const done = over ? `no longer ${says}` : how !== 'duplicates' ? `${many ? 'are' : 'is'} ${says}` : `${closed === names.length ? 'canceled' : 'marked'} as ${says}`;
    const notes = [closed && closed < names.length ? `${closed} of them ${closed === 1 ? 'was' : 'were'} still open, and ${closed === 1 ? 'is' : 'are'} canceled now` : '', how === 'duplicates' && !over && it.status === 'canceled' ? `${it.identifier} is canceled itself` : '', over && how === 'duplicates' && shut.length ? `${some(shut)} ${shut.length > 1 ? 'are' : 'is'} still canceled` : '', why].filter(Boolean).join('\n');
    return parts.length ? act(`${named(names)} ${done}`, parts, true, notes || undefined) : null;
}

export function create(project: string, fields: Patch & { title: string }) {
    const label = `“${short(fields.title)}” created`, step = act(label, [{ kind: 'issue', make: { ...fields, project_id: project } }])!;
    // Its number comes from the server, a moment later.
    const early = step.changes[0]?.ref;
    void step.settled.then(() => { const id = step.changes[0]?.ref; if (early && id && id !== early) renamed(early, id); const t = toasts.find((x) => x.id === step.id && x.text === label); if (t && id && !isNew(id)) { t.text = `${nameOf(id)} created`; t.detail = fields.title; changed(); } });
    return step;
}

/** Answer on an issue; hand it back to whoever gave it to you, and put away what asked. One key, one undo. */
export function answerOn(id: string, content: string, back: string | null, asked: Entry[]) {
    const line = `issue:${id}`, label = `${nameOf(id)} ${back ? `answered and handed back to ${data.known.get(back)?.name ?? 'them'}` : asked.length ? 'answered' : 'commented on'}`;
    return act(label, [
        { kind: 'comment', make: { issue_id: id, content }, line },
        ...(back ? [{ kind: 'issue', ref: id, set: { assignee_id: back } }] : []),
        ...asked.map((e) => ({ kind: 'entry', ref: e.id, set: { archived_at: now() }, line })),
    ]);
}

/** Say something on a document. What you were told about it has been dealt with then. */
export function remarkOn(id: string, content: string) {
    // Only what you've had in front of you is answered. Another may have come in since.
    const read = new Set(data.remarks.get(id)?.map((c) => c.id));
    return act(`Commented on ${titled(id)}`, [
        { kind: 'comment', make: { document_id: id, content }, line: `paper:${id}` },
        ...data.inbox.filter((e) => e.document_id === id && e.kind === 'mention' && (!e.comment_id || read.has(e.comment_id))).map((e) => ({ kind: 'entry', ref: e.id, set: { archived_at: now() }, line: `paper:${id}` })),
    ]);
}

export function decide(id: string, a: Approval, yes: boolean, note: string) {
    const verdict = !yes ? 'reject-issue' : a.approval_mode === 'gate' ? 'complete-issue' : 'approve-issue';
    act(`${nameOf(id)} ${yes ? 'approved' : 'sent back'}`, [{ kind: 'decision', ref: `${id}/${a.ritual_id}`, set: { verdict, note: note || null, asks: asksFor(a) } }]);
}
/** Send what was refused once more, as an answer to what is asked now. */
export function sendAgain(c: Change) {
    if (c.kind === 'decision') c.to.asks = asksFor(changes.of<Decision>('decision').truth.get(c.ref));
    changes.retry(c.id);
}
/** Take a line off the desk: its notices, and what else it's about until that changes. */
export function archive(entries: Entry[], label: string, asides: string[] = [], news?: string) {
    for (const id of asides) changes.take('aside', { id, away: false, at: now() });
    return act(label, [...entries.map((e) => ({ kind: 'entry', ref: e.id, set: { archived_at: now() } })), ...asides.map((ref) => ({ kind: 'aside', ref, set: { away: true, news } }))]);
}
export function markRead(entries: Entry[]) {
    changes.act('read', entries.filter((e) => !e.read_at).map((e) => ({ kind: 'entry', ref: e.id, set: { read_at: now() } })), { forget: true });
}
export const closeSprint = (s: Sprint) => act(`${s.name} closed`, [{ kind: 'sprint', ref: s.id, set: { closing: true } }]);
