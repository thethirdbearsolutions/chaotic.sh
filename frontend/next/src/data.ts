/**
 * The one place that holds data, and what a screen may ask of it.
 *
 * Everything a screen shows is read from memory here, so nothing waits for the network. It's filled by
 * `load.ts` and `live.ts`, and changed through `acts.ts`. `changes.ts` shows a change at once and sees to it
 * that none is lost.
 */
import { createChanges, type Step } from './changes.ts';
import { desk, life } from './desk.ts';
import { createKinds, type How } from './kinds.ts';
import { everybody, type Known } from './known.ts';
import { createOutbox } from './outbox.ts';
import { derive, groupBy, learned } from './redraw.ts';
import type { Activity, Aside, Comment, Crew, Decision, Entry, FileOn, Issue, Label, Logbook, Paper, Part, Person, Project, Said, Sprint, Tie, Work } from './types.ts';

/** Told by what's built on this: `news.ts` puts things into words, `load.ts` asks for what a change makes different. */
const nobody = (what: string) => console.error(`Nobody hears of ${what}: its file isn’t loaded.`);
export const tell = { news: (_: Step) => nobody('news'), landed: (_kind: 'decision' | 'answer' | 'sprint' | 'tie', _on: string) => nobody('what landed') };
export const kinds = createKinds({ get data() { return data; }, get changes() { return changes; }, nameOf: (id) => nameOf(id), landed: (kind, on) => tell.landed(kind, on) });
let outbox: ReturnType<typeof createOutbox> | undefined;
/** Where what isn't saved yet is written down. Until then nothing is. */
export const keepIn = (o: ReturnType<typeof createOutbox>) => outbox = o;

export const changes = createChanges({
    kinds,
    changed: learned, news: (step) => tell.news(step),
    save: (log, closing) => void outbox?.save(log, closing), taken: () => outbox?.taken() ?? null,
    // Every kind here that can be looked at is one the server tells us about.
    wait: true, live: () => data.live,
});

export const views = {
    issue: changes.of<Issue>('issue'), comment: changes.of<Comment>('comment'), decision: changes.of<Decision>('decision'),
    entry: changes.of<Entry>('entry'), sprint: changes.of<Sprint>('sprint'), aside: changes.of<Aside>('aside'), tie: changes.of<Tie>('tie'),
};

function endsOf(all: Iterable<Tie>) {
    const ends = new Map<string, { how: How; other: string }[]>(), put = (id: string, how: How, other: string) => (ends.get(id) ?? ends.set(id, []).get(id)!).push({ how, other });
    const list = [...all], more = new Set(list.filter((t) => t.type !== 'relates_to').flatMap((t) => [`${t.from} ${t.to}`, `${t.to} ${t.from}`]));
    // While the server makes more of a plain link, there are two for a moment.
    for (const t of list) if (t.type !== 'relates_to' || !more.has(`${t.from} ${t.to}`)) { put(t.from, t.type, t.to); put(t.to, t.type === 'blocks' ? 'blocked_by' : t.type === 'duplicates' ? 'duplicated_by' : t.type, t.from); }
    return ends;
}

/** Everybody met on this visit, in this team. */
const met = { team: '', who: new Map<string, Known>(), of(team: string, all: (before: Map<string, Known>) => Map<string, Known>) { return met.who = all(met.team === team ? met.who : (met.team = team, new Map())); } };

export const data = {
    ready: false, live: false, signedOut: false, /** How many changes the server has turned down. */ refused: 0,
    /** Goes up each time everything has been asked for again. */
    caught: 0, /** Threads that could not be loaded. */ unread: new Set<string>(), me: '', team: { id: '', name: '' }, teams: [] as { id: string; name: string }[],
    projects: [] as Project[], people: new Map<string, Person>(), labels: [] as Label[],
    activity: new Map<string, Activity[]>(), /** Files on a ticket; null when they couldn't be asked for. */ files: new Map<string, FileOn[] | null>(),
    /** What those whose page you've opened did, and you. */ logs: new Map<string, Logbook>(), /** Who gave a ticket to whom, where only that was asked. */ given: new Map<string, Activity[]>(), /** Whose page is open. */ reading: '', /** The crews by name; null until they've been asked for. */ crews: null as Crew[] | null, /** What each crew whose page you've opened has in progress and finished, by its name; null when there's no such crew. */ work: new Map<string, Work | null>(), /** Which crew's page is open. */ crew: '', /** How many times one was opened. */ opened: 0, parts: [] as Part[],
    issues: views.issue.view,
    /** Everybody to show by name, those no longer on the roster too. */
    get known() { return derive('known', () => met.of(data.team.id, (before) => everybody(data.people, { issues: views.issue.view.values(), comments: views.comment.view.values(), activity: [...data.activity.values(), ...[...data.logs.values()].map((l) => l.rows)], entries: views.entry.view.values(), asks: views.decision.view.values() }, before))); },
    /** Those opened since the page loaded; null when it isn't there, or isn't yours to see. */ papers: new Map<string, Paper | null>(), /** The tickets a document is linked to. */ linked: new Map<string, string[]>(),
    /** What was said on a document, oldest first. */
    get remarks() { return derive('remarks', () => groupBy([...views.comment.view.values()].sort((a, b) => a.created_at.localeCompare(b.created_at)), (c) => c.document_id ?? null)); },
    /** What each ticket has to do with others, from its own end. */
    get ties() { return derive('ties', () => endsOf(views.tie.view.values())); },
    get byKey() { return derive('byKey', () => new Map([...views.issue.view.values()].map((i) => [i.identifier, i.id]))); },
    get sprints() { return derive('sprints', () => [...views.sprint.view.values()]); },
    get comments() { return derive('comments', () => groupBy(views.comment.view.values(), (c) => c.issue_id)); },
    /** Work waiting for your answer. One you have answered is gone from here at once. */
    get approvals() { return data.decides ? data.waiting : derive('approvals', () => new Map<string, Decision[]>()); },
    /** The same, whoever may answer. */
    get waiting() { return derive('waiting', () => groupBy([...views.decision.view.values()].filter((d) => !d.verdict && !d.rejected_at), (d) => d.issue_id)); },
    /** What you've said to the work on a ticket, until the server says it. Of two, the one that sent it back. */
    get said() {
        return derive('said', () => {
            const all = [...views.decision.view.values()].filter((d) => d.verdict).map((d): [string, Said] => [d.issue_id, { verdict: d.verdict === 'reject-issue' ? 'sent_back' : 'approved', ritual_id: d.ritual_id, ritual_name: d.ritual_name, by_id: data.me, by_name: null, at: null, note: d.note }]);
            return new Map(all.sort(([, a], [, b]) => Number(a.verdict === 'sent_back') - Number(b.verdict === 'sent_back')));
        });
    },
    /** Every comment since then is here. */ heard: new Date().toISOString(),
    /** Goes up with everything you do. */ acts: 0,
    /** The server tells every member what waits, and takes an answer only from a person who runs the team. */
    get decides() { const i = data.people.get(data.me); return !!i && !i.is_agent && (i.role === 'owner' || i.role === 'admin'); },
    /** When you were last here, before this time. */ since: new Date(Date.now() - 864e5).toISOString(),
    get away() { return derive('away', () => new Map([...views.aside.view.values()].filter((a) => a.away).map((a) => [a.id, a.news ?? a.at]))); },
    /** Tickets whose history would tell whether an agent has gone quiet. */
    get doubts() { return derive('doubts', () => life(data).ask); },
    get desk() { return derive('desk', () => desk(data)); },
    get inbox() {
        return derive('inbox', () => [...views.entry.view.values()].filter((e) => !e.archived_at
            && !(['review_requested', 'gate_pending'].includes(e.kind) && views.decision.view.get(`${e.issue_id}/${e.ritual_id}`)?.verdict)));
    },
};

export const activeSprint = (project: string) => data.sprints.find((s) => s.project_id === project && s.status === 'active');
/** By its key, or by the name it had before the server gave it one. */
export const issueOf = (key: string) => data.issues.get(data.byKey.get(key) ?? changes.real(key));
export const childrenOf = (id: string) => derive('children', () => groupBy(data.issues.values(), (i) => i.parent_id)).get(id) ?? [];
export const isOpen = (i: Issue) => i.status !== 'done' && i.status !== 'canceled';
export const openBlockers = (id: string) => [...new Set(tiesOf(id, 'blocked_by'))].filter((b) => { const i = data.issues.get(b); return i && isOpen(i); });
/** The tickets it's `how` to. */
export const tiesOf = (id: string, how: How) => (data.ties.get(id) ?? []).filter((t) => t.how === how).map((t) => t.other);

/** What was last decided about it, while that's news. Not approved yet while more of it waits. */
export function decided(i: Issue): Said | null {
    const mine = data.said.get(i.id), was = i.last_decision;
    // Your yes to one thing doesn't undo a no to another.
    const d = mine && !(mine.verdict === 'approved' && was?.verdict === 'sent_back' && was.ritual_id !== mine.ritual_id) ? mine : was;
    return d && isOpen(i) && (d.verdict === 'sent_back' || (d.verdict === 'approved' && !data.waiting.get(i.id)?.length)) ? d : null;
}

export const isNew = (id: string) => id.startsWith('new:');
export const short = (s: string) => (s.length > 60 ? `${s.slice(0, 59).trimEnd()}…` : s);
/** What a deleted ticket or document was called. */
export const gone = new Map<string, string>();
export const nameOf = (id: string) => { const i = data.issues.get(changes.real(id)) ?? views.issue.truth.get(changes.real(id)); return !i ? gone.get(id) ?? 'an issue' : isNew(i.id) ? `“${short(i.title)}”` : i.identifier; };
/** A document, by its title. */
export const titled = (id: string) => { const p = data.papers.get(id); return p ? `“${short(p.title)}”` : gone.get(id) ?? 'a document'; };
export const named = (ids: string[]) => (ids.length === 1 ? nameOf(ids[0]) : `${ids.length} issues`);
/** The first few by name. */
export const some = (keys: string[]) => (keys.length < 6 ? keys.join(', ') : `${keys.slice(0, 4).join(', ')} and ${keys.length - 4} more`);
