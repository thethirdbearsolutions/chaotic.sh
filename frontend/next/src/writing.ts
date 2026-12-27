/** What is being written, kept letter by letter until it's sent. */
import { changes, data, isOpen, nameOf, titled } from './data.ts';
import { createDrafts, type Drafts } from './drafts.ts';
import { loadPaper } from './load.ts';
import { changed } from './redraw.ts';

/** Whoever has words that aren't a change yet puts how to save them here. */
export const flush = new Set<() => void>();
export let drafts: Drafts;
export const openDrafts = (user: string, more: Parameters<typeof createDrafts>[1]) => drafts = createDrafts(user, more);
/** The words for one ticket: a reply, or why you send it back. They know its name, should it be deleted. */
const onTicket = (id: string) => ({ team: data.team.id, name: nameOf(id) });
export const write = (slot: string, id: string, text: string) => drafts.set(slot, text, onTicket(id));
export const reply = { get: (id: string) => (drafts.get(`reply:${id}`) as string | null) ?? '', set: (id: string, text: string) => write(`reply:${id}`, id, text) };
/** The same, on a document. */
export const remark = { get: (id: string) => (drafts.get(`remark:${id}`) as string | null) ?? '', set: (id: string, text: string) => drafts.set(`remark:${id}`, text, { team: data.papers.get(id)?.team_id ?? data.team.id, name: titled(id) }) };
type On = { issue_id?: unknown; document_id?: unknown };
/** The box for what's said on this, and whether these words are in it, ahead of the rest. */
const box = ({ issue_id, document_id }: On) => { const [slot, id] = issue_id ? [reply, changes.real(String(issue_id))] : [remark, String(document_id)]; return { begun: slot.get(id), set: (text: string) => slot.set(id, text) }; };
const leads = (begun: string, text: string) => begun === text || begun.startsWith(`${text}\n\n`);
export const inBox = (on: On, text: string) => leads(box(on).begun, text);
/** Words that were sent and are yours to write on again: ahead of anything you've begun there since. Answers whether they're written down. */
export function putBack(on: On, text: string) { const { begun, set } = box(on); return set(!begun ? text : leads(begun, text) ? begun : `${text}\n\n${begun}`); }
/** And sent once more after all. */
export function takeOut(on: On, text: string) { const { begun, set } = box(on); if (leads(begun, text)) set(begun.slice(text.length).trimStart()); }
/** Documents we asked for only to know whether they're still there. */
const looked = new Set<string>();
/** A ticket got its number, and what was being written on it goes along. */
export function renamed(from: string, to: string) { for (const d of drafts.all()) if (d.slot.endsWith(`:${from}`)) drafts.move(d.slot, d.slot.replace(from, to)); }

/** Words that nothing else on the page would show: their ticket has gone, say. `open` is the slot being written in now. */
export function strays(open?: string) {
    if (!data.caught) return [];
    return drafts.all().flatMap((d) => {
        const at = d.slot.indexOf(':'), what = d.slot.slice(0, at), id = d.slot.slice(at + 1).split('/')[0];
        if (!['reply', 'back', 'ask', 'remark'].includes(what) || !d.about || d.slot === open) return [];
        const title = `${what === 'reply' ? 'Your reply on' : what === 'remark' ? 'Your comment on' : 'What you wrote about'} ${d.about.name}`;
        const lone = (why: string) => [{ slot: d.slot, what: title, why, text: String(d.value), at: d.at }];
        if (d.about.team !== data.team.id) return !data.teams.length || data.teams.some((t) => t.id === d.about!.team) ? [] : lone('You are not in that team any more.');
        if (what === 'remark') {
            if (data.papers.get(id) === null) return lone('The document isn’t here any more.');
            if (!data.papers.has(id) && !looked.has(id)) { looked.add(id); loadPaper(id).catch(() => setTimeout(() => { looked.delete(id); changed(); }, 30_000)); }
            return [];
        }
        const now = changes.real(id);
        if (now !== id) renamed(id, now);
        const i = data.issues.get(now), rite = d.slot.split('/')[1];
        // Still something you can go back to, or are writing in now.
        const useful = !!i && (what === 'reply' || (what === 'back' ? !!data.approvals.get(now)?.some((a) => a.ritual_id === rite) : isOpen(i)));
        // What you did a moment ago isn't settled yet.
        if (useful || changes.pending('issue', now) || (rite && changes.pending('decision', `${now}/${rite}`))) return [];
        return lone(!i ? 'The ticket isn’t here any more.' : what === 'back' ? 'It has been decided since.' : 'The ticket has been closed since.');
    });
}
