/**
 * One agent, from what's written down: what it has under way, what it was
 * given, what it finished, what it did for others, and what you said to each
 * other. Never what it's doing now: nobody here knows that. All the judging is
 * here, in functions of the data alone.
 */
import { asks } from './desk.ts';
import type { Activity, Comment, Did, Issue, Logbook } from './types.ts';
import { plain, priorityRank } from './words.ts';

export interface Seen {
    me: string; issues: ReadonlyMap<string, Issue>; comments: ReadonlyMap<string, Comment[]>;
    /** A ticket's own history, for those we've asked about. */ activity: ReadonlyMap<string, Activity[]>;
    logs: ReadonlyMap<string, Logbook>;
}
const HOUR = 3600e3;
const open = (i: Issue) => i.status !== 'done' && i.status !== 'canceled';
const newest = <T extends { created_at: string }>(a: T, b: T) => b.created_at.localeCompare(a.created_at);
const rows = (w: Seen, id: string) => w.logs.get(id)?.rows ?? [];

/** Monday, 0:00 where you are. */
export function weekStart(now = new Date()) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toISOString();
}

// ---- its tickets ---------------------------------------------------------------------
/** When a ticket under way was started, as its history has it. */
export function startedAt(w: Seen, id: string, i: Issue) {
    const starts = (all: readonly Activity[]) => all.filter((a) => a.activity_type === 'status_changed' && a.new_value === 'in_progress').sort(newest)[0]?.created_at;
    return starts(w.activity.get(i.id) ?? []) ?? starts(rows(w, id).filter((a) => a.issue_id === i.id));
}
const given = (w: Seen, id: string, fits: (i: Issue) => boolean) => [...w.issues.values()].filter((i) => i.assignee_id === id && i.issue_type !== 'epic' && fits(i));
export const underWay = (w: Seen, id: string) => given(w, id, (i) => i.status === 'in_progress').sort((a, b) => (startedAt(w, id, b) ?? '').localeCompare(startedAt(w, id, a) ?? '') || a.id.localeCompare(b.id));
export const inReview = (w: Seen, id: string) => given(w, id, (i) => i.status === 'in_review').sort((a, b) => b.updated_at.localeCompare(a.updated_at));
/** Given to it and not started. Most urgent first, which isn't to say that's what it will take up first. */
export const onItsPlate = (w: Seen, id: string) => given(w, id, (i) => i.status === 'todo' || i.status === 'backlog')
    .sort((a, b) => Number(a.status === 'backlog') - Number(b.status === 'backlog') || priorityRank[a.priority] - priorityRank[b.priority] || a.created_at.localeCompare(b.created_at));
/** Moved to done by it, and still done. Whoever has the ticket now, and whoever had it then, doesn't matter. */
export function finished(w: Seen, id: string): { issue: Issue; at: string }[] {
    const seen = new Set<string>(), out: { issue: Issue; at: string }[] = [];
    for (const a of [...rows(w, id)].sort(newest)) {
        const issue = a.issue_id ? w.issues.get(a.issue_id) : undefined;
        if (a.activity_type !== 'status_changed' || a.new_value !== 'done' || !issue || issue.issue_type === 'epic' || seen.has(issue.id)) continue;
        seen.add(issue.id);
        // Reopened, and finished again by somebody else: that's theirs.
        const again = issue.completed_at && Date.parse(issue.completed_at) - Date.parse(a.created_at) > 60_000;
        if (issue.status === 'done' && !again) out.push({ issue, at: a.created_at });
    }
    return out;
}
/** `more`: there's history from this week that we haven't read. */
export function thisWeek(w: Seen, id: string, from = weekStart()) {
    return { n: finished(w, id).filter((f) => Date.parse(f.at) >= Date.parse(from)).length, more: Date.parse(w.logs.get(id)?.from || from) > Date.parse(from) };
}
/** The last thing it said on a ticket. */
export const lastWords = (w: Seen, id: string, issue: string) => [...(w.comments.get(issue) ?? [])].filter((c) => c.author_id === id).sort(newest)[0];

// ---- what it asked you -----------------------------------------------------------------
/** Tickets it handed to you that you still have. */
const handed = (w: Seen, id: string) => {
    const at = new Map<string, string>();
    for (const a of rows(w, id)) if (a.issue_id && a.activity_type === 'assigned' && a.new_value === w.me && a.created_at > (at.get(a.issue_id) ?? '')) at.set(a.issue_id, a.created_at);
    return [...at].flatMap(([on, when]) => { const issue = w.issues.get(on); return issue && open(issue) && issue.assignee_id === w.me ? [{ issue, at: when }] : []; });
};
export interface Question { issue: Issue; words: Comment; /** A guess from the words. */ asks: boolean }
/**
 * What it said as it gave you a ticket, or since, that you've said nothing to.
 * That's the one case where it's certain that the words were for you and what
 * they're about is yours to settle. Longest unanswered first.
 */
export function unanswered(w: Seen, id: string): Question[] {
    return handed(w, id).flatMap(({ issue, at }): Question[] => {
        // Until its thread is here, you may have answered already.
        if (!w.activity.has(issue.id)) return [];
        const words = lastWords(w, id, issue.id);
        if (!words || Date.parse(words.created_at) < Date.parse(at) - HOUR) return [];
        if (w.comments.get(issue.id)!.some((c) => c.author_id === w.me && c.created_at > words.created_at)) return [];
        return [{ issue, words, asks: asks(words.content) }];
    }).sort((a, b) => a.words.created_at.localeCompare(b.words.created_at));
}
/** Tickets whose threads this page wants: what's under way and what may be a question. */
export const wanted = (w: Seen, id: string) => [...new Set([...handed(w, id).map((h) => h.issue.id), ...underWay(w, id).map((i) => i.id)])].slice(0, 30);

// ---- others' tickets ---------------------------------------------------------------------
export interface Helped { issue: Issue; did: 'approved' | 'sent_back' | 'commented'; at: string; /** It sent this back before it approved it. */ back?: string }
/** One line for a ticket: what it decided there last, or else that it said something. */
export function helped(w: Seen, id: string): Helped[] {
    const by = new Map<string, Did[]>(), own = new Set<string>();
    for (const a of rows(w, id)) {
        if (!a.issue_id) continue;
        // It worked on this one itself, or gave it away.
        if (a.activity_type === 'status_changed' || (a.activity_type === 'assigned' && a.new_value === id) || (a.activity_type === 'unassigned' && a.old_value === id)) own.add(a.issue_id);
        if (['ritual_approved', 'ritual_rejected'].includes(a.activity_type) || (a.activity_type === 'commented' && a.new_value)) (by.get(a.issue_id) ?? by.set(a.issue_id, []).get(a.issue_id)!).push(a);
    }
    // What it handed over was its own, even where nothing says it was given it.
    for (const h of handed(w, id)) own.add(h.issue.id);
    return [...by].flatMap(([on, all]): Helped[] => {
        const issue = w.issues.get(on);
        if (!issue || own.has(on) || issue.assignee_id === id || (!issue.assignee_id && issue.creator_id === id)) return [];
        const list = all.sort(newest), said = list.find((a) => a.activity_type !== 'commented');
        if (!said) return [{ issue, did: 'commented', at: list[0].created_at }];
        const yes = said.activity_type === 'ritual_approved', back = yes ? list.find((a) => a.activity_type === 'ritual_rejected')?.created_at : undefined;
        return [{ issue, did: yes ? 'approved' : 'sent_back', at: said.created_at, back }];
    }).sort((a, b) => b.at.localeCompare(a.at));
}

// ---- the two of you ------------------------------------------------------------------------
export interface Spoken { id: string; by: string; text: string; at: string }
/**
 * The tickets on which one of you last wrote to the other, the newest at the
 * end. Written to somebody: it mentions them, or it mentions nobody and the
 * ticket is theirs.
 */
export function between(w: Seen, id: string, tickets = 2, lines = 3): { issue: Issue; said: Spoken[] }[] {
    const by = new Map<string, Map<string, Spoken & { to?: string[] }>>();
    const put = (on: string, s: Spoken & { to?: string[] }) => { const all = by.get(on) ?? by.set(on, new Map()).get(on)!; all.set(s.id, { ...s, to: s.to ?? all.get(s.id)?.to }); };
    for (const x of [id, w.me]) for (const a of rows(w, x)) {
        if (a.activity_type === 'commented' && a.issue_id && a.new_value && !w.activity.has(a.issue_id)) put(a.issue_id, { id: a.comment_id ?? a.id, by: x, text: a.new_value, at: a.created_at, to: a.recipients.map((r) => r.id) });
    }
    // Where we have the ticket's own thread, that's what is there now, with what you've just written.
    for (const [on, all] of w.comments) for (const c of all) if (c.author_id === id || c.author_id === w.me) put(on, { id: c.id, by: c.author_id, text: c.content, at: c.created_at, to: toWhom(w, c) });
    return [...by].flatMap(([on, all]) => {
        const issue = w.issues.get(on), other = (s: Spoken) => (s.by === id ? w.me : id);
        if (!issue) return [];
        const said = [...all.values()].filter((s) => !s.to?.length || s.to.includes(other(s))).sort((a, b) => a.at.localeCompare(b.at));
        return said.some((s) => s.to?.includes(other(s)) || issue.assignee_id === other(s)) ? [{ issue, said: said.slice(-lines).map(({ to: _, ...s }) => ({ ...s, text: plain(s.text) })) }] : [];
    }).sort((a, b) => a.said.at(-1)!.at.localeCompare(b.said.at(-1)!.at)).slice(-tickets);
}
/** Whom a comment reached, as the logbook of who wrote it has it. */
const toWhom = (w: Seen, c: Comment) => rows(w, c.author_id!).find((a) => a.comment_id === c.id)?.recipients.map((r) => r.id);
