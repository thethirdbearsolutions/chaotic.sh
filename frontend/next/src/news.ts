/** Putting into words what was undone, and what couldn't be done and why. When a ritual wants an answer first, it asks. */
import { act, gate } from './acts.ts';
import type { Change, Left, Step } from './changes.ts';
import { changes, data, named, nameOf, short, some, tell, titled } from './data.ts';
import { changed } from './redraw.ts';
import { screen } from './screen.ts';
import { dismiss, toast } from './toasts.ts';
import type { Status } from './types.ts';
import { count, statusName, turned } from './words.ts';
import { inBox, takeOut } from './writing.ts';

/** The server names people by their ids. */
const readable = (s: string) => s.replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, (id) => data.known.get(id)?.name ?? 'someone');
const FIELD: Record<string, string> = { assignee_id: 'assignee', sprint_id: 'sprint', parent_id: 'epic', issue_type: 'type', label_ids: 'labels' };

/** What a change was about, in a few words. */
export function about(c: Change): { what: string; issue: string | null; paper?: string; text: string } {
    const of = c.kind === 'issue' ? c.ref : c.kind === 'decision' ? c.ref.split('/')[0] : (c.to.issue_id as string | undefined) ?? null;
    const on = of ? nameOf(of) : '', s = (f: string) => (typeof c.to[f] === 'string' ? c.to[f] as string : '');
    switch (c.kind) {
        case 'issue': return c.does === 'make' ? { what: `New issue “${short(s('title'))}”`, issue: null, text: s('description') }
            : { what: c.does === 'drop' ? `Deleting ${on}` : `The ${Object.keys(c.to).map((f) => FIELD[f] ?? f).join(' and ')} of ${on}`, issue: of, text: s('description') || s('title') };
        case 'comment': if (c.to.document_id) { const paper = c.to.document_id as string; return { what: `${c.does === 'drop' ? 'Taking back your' : 'Your'} comment on ${titled(paper)}`, issue: null, paper, text: s('content') }; }
            return { what: c.does === 'drop' ? `Taking back your comment on ${on}` : `Your comment on ${on}`, issue: of, text: s('content') };
        case 'decision': return { what: `Your decision on ${on}`, issue: of, text: s('note') };
        case 'answer': return { what: `Your answer on ${on} for ${s('ritual')}`, issue: of, text: s('note') };
        case 'tie': return { what: `The link between ${nameOf(s('from'))} and ${nameOf(s('to'))}`, issue: s('from'), text: '' };
        case 'entry': case 'aside': return { what: 'Putting it away', issue: null, text: '' };
        default: return { what: 'Closing the sprint', issue: null, text: '' };
    }
}

function whyNot(l: Left): string {
    const { what } = about(l.change), why = readable(l.why ?? ''), open = l.back?.find((c) => c.kind === 'issue' && c.to.status);
    if (l.reason === 'refused') return `${why}${open ? ` So ${nameOf(open.ref)} is ${statusName[open.was.status as Status]} again.` : unlinked(l)}`;
    if (l.reason === 'final') return `${what} had already gone out, and can’t be taken back.`;
    if (l.reason === 'elsewhere') return `${what} is being saved by another open page.`;
    if (l.reason === 'gone') return `${what}: it isn’t there any more.`;
    if (!l.fields?.length) return `${l.by ?? 'Somebody'} has worked on it since, so it stays.`;
    return `${what} was changed by ${l.by ?? 'somebody else'} since, so it stays as they left it.${unlinked(l)}`;
}

const unlinked = (l: Left) => (l.change.kind === 'issue' && l.after?.some((c) => c.kind === 'tie') ? ' The link wasn’t made either.' : '');

/** Why some of it didn't happen, each reason once, with the tickets it's about unless it's about every one. */
function reasons(left: Left[], all: boolean): string[] {
    const by = new Map<string, string[]>();
    for (const l of left) { const why = whyNot(l), on = about(l.change).issue, key = l.reason === 'refused' && l.change.kind === 'issue' && on ? [nameOf(on)] : []; by.set(why, [...(by.get(why) ?? []), ...key]); }
    const said = [...by].map(([why, keys]) => (left.length < 2 || !keys.length || (all && by.size === 1) ? why : `${some(keys)}: ${why}`));
    return [...said.slice(0, 3), ...(said.length > 3 ? [`And ${count(said.length - 3, 'more reason')}.`] : [])];
}

/** The same words, about just these. */
const ofOnly = (label: string, refs: string[]) => { const ids = [...new Set(refs)]; return ids.length ? label.replace(/^\d+ issues (?=\S)/, `${named(ids)} `) : label; };
/** Steps whose question waits until all of it is answered. */
const asksLater = new WeakSet<Step>();

/** What you said is in one place: still posted, waiting in what isn't saved, or in its box again. */
function settle(step: Step) {
    for (const { change: c, reason } of step.left) {
        if (c.kind !== 'comment' || reason !== 'refused' || typeof c.to.content !== 'string') continue;
        // It couldn't be taken back, so it's there and needn't be written again.
        if (c.does === 'drop') { takeOut(c.to, c.to.content); screen.redraw++; changed(); }
        // Taken back while it was on its way, and then it was refused as well.
        else if (c.does === 'make' && inBox(c.to, c.to.content)) changes.discard(c.id);
    }
}

/** Told by `changes` when a step was undone, or when part of one didn't happen. */
function news(step: Step) {
    settle(step);
    if (step.turn !== 'undid') data.refused += step.left.filter((l) => l.reason === 'refused').length;
    if (step.left.length && step.left.every((l) => l.reason === 'elsewhere')) return void toast('This page was away for a while, so another open one is saving what was waiting here', { id: 'elsewhere' });
    const { left, turn, label } = step, detail = reasons(left, !step.changes.length).join('\n') || undefined;
    const held = turn !== 'undid' && left.length === 1 && left[0].code === 'ticket_rituals_pending' ? left[0] : undefined;
    // One of many: others may be held up too, and then one question isn't enough.
    if (held && step.changes.length && !asksLater.has(step)) { asksLater.add(step); void step.settled.then(() => { if (step.left.length === 1 && changes.stands(step)) news(step); }); }
    else if (held) { dismiss(step.id); if (gate.ask?.(held.change.ref, (held.detail as any)?.pending_rituals ?? [], (rite, note) => {
        const issue_id = held.change.ref, on = `issue:${issue_id}`;
        act(ofOnly(label, [issue_id]), [{ kind: 'answer', make: { issue_id, ritual_id: rite.id, ritual: rite.name, mode: rite.approval_mode, note }, line: on }, { kind: 'issue', ref: issue_id, set: held.change.to, whole: held.change.whole },
            // What was to go with it still does.
            ...(held.after ?? []).map((c) => ({ kind: c.kind, whole: c.whole, line: on, ...(c.does === 'drop' ? { ref: c.ref, drop: c.to } : { make: c.to }) }))]);
    })) return; }
    if (turn === 'undid' || turn === 'redid') {
        const none = !step.changes.length;
        const part = left.length > 0;
        // Apart, and struck out if it's undone: in one line with it, “moved to Canceled” reads as if it had just been canceled.
        const what = ofOnly(label, step.changes.filter((c) => c.kind === 'issue').map((c) => c.ref)), gone = turn === 'undid' && !none;
        toast(turned(turn === 'undid', none ? 'none' : part ? 'some' : 'all'), { id: step.id, was: gone ? what : undefined, detail: gone ? detail : [what, detail].filter(Boolean).join('\n'), bad: none || left.some((l) => l.reason === 'refused') });
        return;
    }
    // The list of what isn't saved says it already, and stays.
    if (left.every((l) => l.kept)) return dismiss(step.id);
    const kept = left.some((l) => l.kept), n = left.length, whole = n > 1 && !step.changes.length;
    const these = n > 1 && left.every((l) => l.change.kind === 'issue' && l.change.does === 'set') ? left.map((l) => l.change.ref) : undefined;
    const first = about(left[0].change).what;
    toast(n > 1 ? (whole ? `Not saved: ${label}` : `${label}, but ${n} of them were not`) : `${first} was not saved`, { id: step.id, bad: true, these, detail: `${detail ?? ''}${kept ? ' What you wrote is kept.' : ''}`.trim() });
}

tell.news = news;
