/**
 * The one list of things you can do and the keys that do them.
 * The keyboard, the command box, the help sheet and the hints all read it.
 */
import { flushSync } from 'react-dom';
import { activeSprint, archive, asksFor, named, sameAsk, change, changed, changes, childrenOf, closeSprint, data, decide, dismiss, drafts, flush, gate, issueOf, markRead, nameOf, redo, signOut, toast, undo, until, echo, hands, taught } from './data.ts';
import { CREW } from './crew/crew.tsx';
import { GOING } from './going/going.tsx';
import { movedTo, unplaced } from './desk.ts';
import { ask, askNow, go, leaveIssue, leavePaper, listKey, openIssue, openPaper, place, project, screen, show, step, how, isMine, searchedFrom, swapped, toldFrom, where, type Grouping, type Item, type MenuSpec, type Ordering, type Subject } from './screen.ts';
import { plainly, recaller, type Hit } from './recall.ts';
import { api } from './server.ts';
import { KEYS, rooms } from './sprint/keys.tsx';
import { say, type Part, type Said, type Word } from './say.ts';
import type { Approval, Issue, Paper, Patch, Priority, Status } from './types.ts';
import { pretty, table, Dot, Face, Icon, PriorityIcon, StatusIcon, rank } from './ui.tsx';
import { KIND, PRIORITY, STATUS, ago, match, points, statusName, kindName, plain } from './words.ts';

// ---- the thing in front of you -----------------------------------------------
/** On a page you read, a part is a heading, a comment, the question it asks you. */
export const PARTS = '.page > .name, .decide, .description, .kids, .comment, .reply';
function strideThrough(d: number) {
    const el = document.querySelector('.issue .scroll');
    if (!el) return;
    const top = el.getBoundingClientRect().top + 24, at = [...el.querySelectorAll(PARTS)].map((x) => x.getBoundingClientRect().top - top), next = d > 0 ? at.find((y) => y > 4) : at.findLast((y) => y < -4);
    el.scrollBy({ top: next ?? d * el.scrollHeight });
}
/** What a list tells us about itself while it is on the screen. */
export const current = { ids: [] as string[], /** Those that belong in it, not there only because they're selected. */ fit: [] as string[], title: '', move: (_d: number, _grow?: boolean) => {}, /** To the next part: a group, a crew, what the next person said. */ stride: strideThrough, draft: null as Subject | null, /** Create the ticket you're filling in. */ file: () => {}, reply: () => {}, describe: () => {}, editTitle: () => {} };
const at = () => place(listKey(where()));

export function targets(): string[] {
    const w = where();
    if (w.view === 'issue') { const i = issueOf(w.key!); return i ? [i.id] : []; }
    // A document may be on the way back to a ticket. It isn't in front of you.
    if (w.view === 'document') return [];
    const p = at();
    // Looking at one, that's the one you mean.
    if (p.picked.size && !screen.peek) return [...p.picked];
    return p.focus && data.issues.has(p.focus) ? [p.focus] : [];
}
/** As they are now, not as they were when a menu opened: several labels can be picked from one. */
export const real = (ids: string[]): Subject => ({ get issues() { return ids.map((id) => data.issues.get(changes.real(id))!).filter(Boolean); }, apply: (patch, label) => {
    const p = at();
    if (where().view === 'triage') { if (ids.length === 1) p.stay.add(ids[0]); }
    p.whole = undefined;
    change(ids, patch, label);
    if (where().view === 'triage') for (const id of ids) { const i = data.issues.get(changes.real(id)); if (i) p.mine.set(id, (p.mine.get(id) ?? new Set()).add(how(i))); }
} });
export const subject = (): Subject => current.draft ?? real(targets());
const some = () => !!(current.draft || targets().length);
const about = (s: Subject) => (current.draft ? 'New issue' : s.issues.length === 1 ? `${s.issues[0].identifier}  ${s.issues[0].title}` : `${s.issues.length} issues`);
const anchor = (part: string) => (document.querySelector(current.draft ? `.draft [data-prop="${part}"]` : where().view === 'issue' ? `.issue [data-prop="${part}"]` : at().picked.size ? '#none' : `[data-focus] [data-part="${part}"], .issue [data-prop="${part}"]`)?.getBoundingClientRect()) ?? null;
const all = (s: Subject, yes: (i: Issue) => boolean) => s.issues.every(yes);

// ---- pickers -------------------------------------------------------------------
type Picker = (s?: Subject) => MenuSpec;
const picker = (part: string, hint: string, items: (s: Subject) => Item[], more: Partial<MenuSpec> = {}): Picker => (s = subject()) => ({ hint, about: anchor(part) ? undefined : about(s), at: anchor(part), items: () => items(s), ...more });

export const pickStatus = picker('status', 'Change status…', (s) => STATUS.map(([id, label]) => ({ id, label, icon: <StatusIcon is={id} />, checked: all(s, (i) => i.status === id), run: () => s.apply({ status: id }, `moved to ${label}`) })), { numbers: 1 });
export const pickPriority = picker('priority', 'Change priority…', (s) => PRIORITY.map(([id, label]) => ({ id, label, icon: <PriorityIcon is={id} />, checked: all(s, (i) => i.priority === id), run: () => s.apply({ priority: id }, id === 'no_priority' ? 'has no priority' : `set to ${label}`) })), { numbers: 0 });
const folk = () => [...data.people.values()].sort((a, b) => Number(b.user_id === data.me) - Number(a.user_id === data.me) || Number(a.is_agent) - Number(b.is_agent) || a.name.localeCompare(b.name));
export const pickAssignee = picker('assignee', 'Assign to…', (s) => [
    { id: 'none', label: 'No assignee', icon: <Face id={null} />, checked: all(s, (i) => !i.assignee_id), run: () => s.apply({ assignee_id: null }, 'unassigned') },
    ...folk().map((p) => ({ id: p.user_id, label: p.name, words: p.mention_handle ?? '', note: p.user_id === data.me ? 'You' : p.is_agent ? 'Agent' : '', icon: <Face id={p.user_id} />, checked: all(s, (i) => i.assignee_id === p.user_id), run: () => s.apply({ assignee_id: p.user_id }, `assigned to ${p.name}`) })),
], { numbers: 0 });
export const pickLabels = picker('labels', 'Change labels…  ⇧↵ to pick several', (s) => {
    const live = () => s.issues.map((i) => (current.draft ? screen.draft! : data.issues.get(i.id) ?? i));
    return data.labels.map((l) => {
        const has = live().filter((i) => i.labels.some((x) => x.id === l.id)).length;
        const every = has === s.issues.length;
        return { id: l.id, label: l.name, icon: <Dot c={l.color} />, checked: every ? true : has ? 'some' as const : false, run: () => s.apply((i) => {
            const ids = i.labels.map((x) => x.id);
            return { label_ids: every ? ids.filter((x) => x !== l.id) : ids.includes(l.id) ? ids : [...ids, l.id] };
        }, every ? `no longer ${l.name}` : `labelled ${l.name}`) };
    });
}, { many: true });
export const pickEstimate = picker('estimate', 'Change estimate…', (s) => [null, 1, 2, 3, 5, 8, 13, 21].map((n) => ({ id: String(n), label: n === null ? 'No estimate' : points(n), icon: <Icon is="point" />, checked: all(s, (i) => i.estimate === n), run: () => s.apply({ estimate: n }, n === null ? 'has no estimate' : `estimated at ${points(n)}`) })), { numbers: 0 });
export const pickKind = picker('kind', 'Change type…', (s) => KIND.map(([id, label]) => ({ id, label, icon: <Icon is="kind" />, checked: all(s, (i) => i.issue_type === id), run: () => s.apply({ issue_type: id }, `is now ${label}`) })), { numbers: 1 });
export const pickSprint = picker('sprint', 'Move to sprint…', (s) => [
    { id: 'none', label: 'No sprint', icon: <Icon is="sprint" />, checked: all(s, (i) => !i.sprint_id), run: () => s.apply({ sprint_id: null }, 'taken out of the sprint') },
    ...data.sprints.filter((x) => x.status !== 'completed' && all(s, (i) => i.project_id === x.project_id)).sort((a) => (a.status === 'active' ? -1 : 1)).map((x) => ({ id: x.id, label: x.name, note: x.status === 'active' ? 'Current' : 'Next', icon: <Icon is="sprint" />, checked: all(s, (i) => i.sprint_id === x.id), run: () => s.apply({ sprint_id: x.id }, `moved to ${x.name}`) })),
], { numbers: 0 });
export const pickEpic = picker('epic', 'Set epic…', (s) => [
    { id: 'none', label: 'No epic', icon: <Icon is="parent" />, checked: all(s, (i) => !i.parent_id), run: () => s.apply({ parent_id: null }, 'taken out of its epic') },
    ...[...data.issues.values()].filter((i) => i.issue_type === 'epic' && i.status !== 'done' && i.status !== 'canceled' && all(s, (x) => x.project_id === i.project_id && x.id !== i.id))
        .sort((a, b) => a.title.localeCompare(b.title)).map((e) => ({ id: e.id, label: e.title, note: e.identifier, icon: <StatusIcon is={e.status} />, checked: all(s, (i) => i.parent_id === e.id), run: () => s.apply({ parent_id: e.id }, `put under ${e.title}`) })),
]);

const issueItem = (i: Issue, run: () => void, section?: string): Item => ({ id: i.id, label: i.title, note: i.identifier, icon: <StatusIcon is={i.status} />, section, run });
/** What was found just now: the same key asks what to show and how many there are. */
let just: { q: string; hits: Issue[] } | null = null;
const wordsOf = (q: string) => q.toLowerCase().trim().split(/\s+/).filter(Boolean);
const best = (test: (i: Issue) => number) => [...data.issues.values()].map((i) => ({ i, s: test(i) })).filter((x) => x.s).sort((a, b) => b.s - a.s).map((x) => x.i);
/** What has every word, found here and at once. */
export function find(q: string, most = 50) {
    if (just?.q === q) return just.hits.slice(0, most);
    const words = wordsOf(q);
    if (!words.length) return [...data.issues.values()].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 12);
    const hits = best((i) => match(i, words));
    if (!just) queueMicrotask(() => { just = null; });
    just = { q, hits };
    return hits.slice(0, most);
}
/** Where the server has nothing, or can't be asked: what has all of them but one. It also takes a part of a word, which the server doesn't. */
const guess = (q: string) => { const words = wordsOf(q).slice(0, 12); return words.length < 2 ? [] : best((i) => Math.max(...words.map((_, n) => match(i, words.filter((_w, m) => m !== n))))); };
/** The server takes 200 characters, and half of one is none. */
const asking = () => recaller((q) => api<Hit[]>('GET', `/issues/search?team_id=${data.team!.id}&loose=true&q=${encodeURIComponent([...q].slice(0, 200).join(''))}`), changed);
/** What's typed in a box asks by itself, and so does a page of what was found, or each would put off the other. */
const recalled = asking(), listed = asking();
/** What shares some of the words, best first; null while the server is being asked. */
export function further(q: string, most = Infinity, by = recalled): { issue: Issue; why?: string }[] | null {
    const answer = by.of(q);
    if (!answer) return null;
    const here = new Set(find(q, Infinity)), all: { issue: Issue; why?: string }[] = answer.hits.flatMap((h) => { const issue = data.issues.get(h.id); return issue ? [{ issue, why: h.excerpt ?? undefined }] : []; });
    if (!all.length && !here.size) all.push(...guess(q).map((issue) => ({ issue })));
    return all.filter((x) => !here.has(x.issue)).slice(0, most);
}
const looking = (q: string, by = recalled) => { const a = by.of(q); return !a ? 'Looking further…' : a.failed ? 'Nothing here has these words, and the server can’t be asked just now' : undefined; };
/** For a page of what was found, that wasn't opened from a box. */
export const listedFurther = (q: string) => further(q, Infinity, listed), listedLooking = (q: string) => looking(q, listed);
/** What was found, as a list like any other. `from`: with this one and the next selected. */
const listOf = (all: (q: string) => Issue[]): MenuSpec['list'] => ({
    // Dots alone can't be an address: they mean the folder above.
    count: (q) => (/^[\s.]*$/.test(q) ? 0 : all(q).length),
    open(q, from) {
        const words = q.trim().replace(/\s+/g, ' '), ids = all(q).map((i) => i.id), n = ids.indexOf(from ?? ''), origin = searchedFrom();
        Object.assign(place(`search//${words}`), { ids, origin, asked: true, focus: ids[Math.min(n + 1, ids.length - 1)] ?? null, picked: new Set(n < 0 ? [] : ids.slice(n, n + 2)), scroll: 0, filters: [], group: undefined, order: undefined });
        show(null);
        go(`/next/search/${encodeURIComponent(words)}`);
        history.replaceState({ ...history.state, origin: origin.path }, '');
    },
});
const both = (q: string) => [...find(q, Infinity), ...(further(q) ?? []).map((x) => x.issue)];
const search = (): MenuSpec => {
    recalled.forget(); shelved.forget();
    return { hint: data.projects.length > 1 ? 'Search issues in every project…' : 'Search issues…', wide: true, ranked: true, list: listOf(both), none: looking, items: (q) => {
        const hits = find(q), more = further(q) ?? [], ids = [...hits, ...more.map((x) => x.issue)].map((i) => i.id);
        const item = (i: Issue, section?: string) => issueItem(i, () => openIssue(i.id, { ids, title: 'Search' }), section);
        return [...hits.map((i) => item(i, q ? undefined : 'Recently changed')), ...more.map((x) => ({ ...item(x.issue, 'Shares some of the words'), why: x.why })), ...(plainly(q).length > 2 ? (shelved.of(q)?.hits ?? []).map((h) => paperItem(h.id, 'Documents')) : [])];
    } };
};

/** Documents are asked for by title. They aren't kept here, so the server finds them. */
const titles = new Map<string, Paper>();
let recent: string[] | null = null;
const listPapers = async (search: string) => { const some = await api<Paper[]>('GET', `/teams/${data.team.id}/documents?limit=12${search && `&search=${encodeURIComponent([...search].slice(0, 200).join(''))}`}`); for (const p of some) titles.set(p.id, p); return some.map(({ id }) => ({ id })); };
const shelved = recaller(listPapers, changed, 1);
const paperItem = (id: string, section?: string): Item => { const p = titles.get(id)!; return { id, label: p.title, note: `${data.known.get(p.author_id ?? '')?.name ?? p.author_name ?? ''} · ${ago(p.updated_at)}`, icon: p.icon ? <span>{p.icon}</span> : <Icon is="page" />, section, run: () => openPaper(id) }; };
function papers(): MenuSpec {
    let failed = false;
    shelved.forget();
    void listPapers('').then((l) => { recent = l.map((x) => x.id); }, () => { failed = true; }).then(changed);
    // Those changed last are here already, and stay on top when the server's come in under them.
    const here = (q: string) => (recent ?? []).filter((id) => { const t = titles.get(id)!.title.toLowerCase(); return plainly(q).split(' ').every((w) => t.includes(w)); });
    return { hint: 'Open a document: any words of its title…', wide: true, ranked: true,
        none: (q) => (!plainly(q) ? (failed ? 'The server can’t be asked just now' : !recent ? 'Looking…' : 'There are no documents yet') : !shelved.of(q) ? 'Looking…' : shelved.of(q)!.failed ? 'The server can’t be asked just now' : 'No document has these words in its title'),
        items: (q) => { const near = here(q); return !plainly(q) ? near.map((id) => paperItem(id, 'Recently changed')) : [...near, ...(shelved.of(q)?.hits ?? []).map((h) => h.id).filter((id) => !near.includes(id))].map((id) => paperItem(id)); } };
}

const toggle = (field: string, label: string, v: { id: string; label: string }) => {
    const p = at(), now = p.filters.find((x) => x.field === field), had = now?.values.some((x) => x.id === v.id);
    const next = had ? now!.values.filter((x) => x.id !== v.id) : [...(now?.values ?? []), { id: v.id, label: v.label }];
    p.filters = next.length ? (now ? p.filters.map((x) => (x === now ? { ...x, values: next } : x)) : [...p.filters, { field, label, not: false, values: next }]) : p.filters.filter((x) => x !== now);
    p.scroll = 0;
};
const addFilter = (field: string, label: string, values: Item[]): Item & { values: Item[] } => ({ id: field, label, icon: values[0]?.icon, run: () => ({ hint: `${label} is…`, many: true, at: document.querySelector('[data-part=filter]')?.getBoundingClientRect(), items: () => {
    const f = at().filters.find((x) => x.field === field);
    return values.map((v) => ({ ...v, checked: !!f?.values.some((x) => x.id === v.id), run: () => toggle(field, label, v) }));
} }), values: values.map((v) => ({ ...v, id: `${field}:${v.id}`, label: `${label}: ${v.label}`, checked: !!at().filters.find((x) => x.field === field)?.values.some((x) => x.id === v.id), run: () => toggle(field, label, v) })) });
const nothing = () => {};
/** What to filter by; or, once you type, the values themselves, and the words in a title. */
const filter = (): MenuSpec => ({ hint: 'Filter by… or words in the title', at: document.querySelector('[data-part=filter]')?.getBoundingClientRect(), ranked: true, items: (q) => {
    const fields = filters(), words = q.trim().replace(/\s+/g, ' ');
    if (!words) return fields;
    const fit = rank([...fields, ...fields.flatMap((f) => f.values)], q).slice(0, 8);
    // A value you're naming comes first. One that only has the letters in it somewhere doesn't, nor an epic, which can have any words.
    const names = (i: Item) => !i.id.startsWith('parent_id:') && i.label.replace(/^[^:]*: /, '').toLowerCase().startsWith(words.toLowerCase());
    return [...fit.filter(names), { id: 'title', label: `Title has “${words}”`, icon: <Icon is="search" />, run: () => { at().filters = at().filters.filter((f) => f.field !== 'title'); toggle('title', 'Title', { id: words, label: words }); } }, ...fit.filter((i) => !names(i))];
} });
const filters = () => [
    addFilter('status', 'Status', STATUS.map(([id, label]) => ({ id, label, icon: <StatusIcon is={id} />, run: nothing }))),
    addFilter('assignee_id', 'Assignee', [...folk().map((p) => ({ id: p.user_id, label: p.name, icon: <Face id={p.user_id} />, run: nothing })), { id: '', label: 'No assignee', icon: <Face id={null} />, run: nothing }]),
    addFilter('priority', 'Priority', PRIORITY.map(([id, label]) => ({ id, label, icon: <PriorityIcon is={id} />, run: nothing }))),
    addFilter('label', 'Label', data.labels.map((l) => ({ id: l.id, label: l.name, icon: <Dot c={l.color} />, run: nothing }))),
    addFilter('issue_type', 'Type', KIND.map(([id, label]) => ({ id, label, icon: <Icon is="kind" />, run: nothing }))),
    addFilter('parent_id', 'Epic', [...data.issues.values()].filter((i) => i.issue_type === 'epic' && i.project_id === project()?.id).map((e) => ({ id: e.id, label: e.title, icon: <StatusIcon is={e.status} />, run: nothing }))),
    addFilter('creator_id', 'Creator', folk().map((p) => ({ id: p.user_id, label: p.name, icon: <Face id={p.user_id} />, run: nothing }))),
];
const display = (): MenuSpec => ({ hint: 'Group or order by…', at: document.querySelector('[data-part=display]')?.getBoundingClientRect(), items: () => [
    ...([['status', 'Status'], ['priority', 'Priority'], ['assignee', 'Assignee'], ['epic', 'Epic'], ['none', 'Nothing']] as [Grouping, string][]).map(([id, label]) => ({ id: `g${id}`, section: 'Group by', label, words: 'group', checked: (at().group ?? (where().view === 'search' ? 'none' : 'status')) === id, run: () => { at().group = id; } })),
    ...([...(where().view === 'search' ? [['match', 'Best match']] : []), ['priority', 'Priority'], ['created', 'Newest'], ['updated', 'Last changed']] as [Ordering, string][]).map(([id, label]) => ({ id: `o${id}`, section: 'Order by', label, words: 'order', checked: (at().order ?? (where().view === 'search' ? 'match' : 'priority')) === id, run: () => { at().order = id; } })),
] });

// ---- commands ----------------------------------------------------------------------
export interface Command { id: string; title: string; keys?: string[]; section: string; icon?: React.ReactNode; when?: () => boolean; run: () => MenuSpec | void; typing?: boolean; hide?: boolean; /** What the bottom line calls it, about the thing you're on. No words, not on the line. */ line?: string | (() => string | null | undefined) }
const inList = () => !['issue', 'desk', 'document', 'crew', 'going', 'sprint', 'room'].includes(where().view);
const onIssue = () => where().view === 'issue', onPaper = () => where().view === 'document';
/** By part of a screenful, or by that many pixels. */
/** What there's more of on this screen: the ticket, the list, or the biggest part that scrolls. */
const reading = () => document.querySelector('.issue .scroll') ?? document.querySelector('.rows')
    ?? [...document.querySelectorAll('.panel, .panel *')].filter((x) => x.scrollHeight > x.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(x).overflowY)).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
export const scroll = (by: number) => { const el = reading(); el?.scrollBy({ top: Math.abs(by) < 1 ? by * el.clientHeight : by, behavior: Math.abs(by) < 1 ? 'smooth' : 'auto' }); };
const copy = (text: string, what: string) => { navigator.clipboard?.writeText(text).then(() => toast(`${what} copied`, { detail: text.length < 80 ? text : undefined }), () => toast('The browser would not copy', { bad: true })); };
const only = () => (targets().length === 1 ? data.issues.get(targets()[0]) : undefined);

/** The decision waiting on a ticket: work to approve, or a new one to place. */
export interface Decision { kind: 'approval' | 'triage'; issue: Issue; approval?: Approval }
export function decisionOn(i: Issue): Decision | null {
    const approval = data.approvals.get(i.id)?.[0];
    if (approval) return { kind: 'approval', issue: i, approval };
    return where().view === 'triage' && i.status === 'backlog' ? { kind: 'triage', issue: i } : null;
}
export function decision(): Decision | null {
    const i = only();
    return i && !current.draft ? decisionOn(i) : null;
}
const line = () => (where().view === 'desk' ? data.desk.find((l) => l.id === at().focus) : undefined), stopped = () => line()?.kind === 'stopped';
/** All that a key would now decide about, down to the words of whoever asks. The app tells `inFront` after each change. */
export const matter = () => JSON.stringify([line()?.id, targets().map((id) => { const i = data.issues.get(id); return [id, i?.status, i?.priority, i?.assignee_id, asksFor(data.approvals.get(id)?.[0])]; })]);
/** Not a new ticket any more: somebody has started on it, say. */
const placed = (ids: string[], can: (id: string) => boolean) => { const on = !ids.every(can); if (on) toast('Nothing to decide here', { detail: 'It has been placed already.' }); return on; };
const stale = () => { toast('This changed just now', { detail: 'Nothing was decided. Look again, then press it once more.' }); };
/** When you last decided something, with nothing pressed since. */
let decided = 0;
/** What was in front of you was replaced a moment ago, and the key was meant for the one before. */
const startled = () => {
    if (swapped()) { stale(); return true; }
    if (Date.now() - decided > 300) return false;
    toast('That was too quick, so it did nothing', { detail: 'A new ticket had just come up. Look at it, then press again.' });
    return true;
};
/** `on`: the decision a button was drawn for. A key is about what's in front of you. */
const deciding = (on?: Decision) => {
    const d = on ?? decision(), all = on ? [on.issue.id] : targets();
    // Of many, those that somebody else has placed since are left as they are: started on, or given to somebody.
    const many = all.length > 1, can = (id: string) => { const i = data.issues.get(id); return i?.status === 'backlog' && (!many || unplaced(i) || isMine(at(), i)); };
    const free = all.filter(can), ids = all.length > 1 && free.length ? free : all;
    if (on?.approval && !sameAsk(on.approval, data.approvals.get(on.issue.id)?.[0])) return void stale();
    if (d?.kind !== 'approval' && placed(ids, can)) return;
    const left = all.length > ids.length ? `${named(all.filter((id) => !free.includes(id)))} had been placed already, and stay${all.length - ids.length === 1 ? 's' : ''} so.` : undefined;
    at().hold = null;
    // Placed, they leave triage, and take the selection with them.
    if (!on && where().view === 'triage') at().picked = new Set();
    return { d, ids, left };
};
export const first = (on?: Decision) => {
    if (startled()) return;
    if (!on && stopped()) { decided = Date.now(); return void closeSprint(line()!.sprint!); }
    const what = deciding(on);
    if (!what) return;
    decided = Date.now();
    if (what.d?.approval) decide(what.d.issue.id, what.d.approval, true, '');
    else change(what.ids, { status: 'todo' }, 'accepted', true, undefined, what.left);
};
export const second = (on?: Decision) => {
    if (startled()) return;
    const what = deciding(on), d = what?.d, a = d?.approval;
    if (!what) return;
    if (d && a) return askNow({ slot: `back:${d.issue.id}/${a.ritual_id}`, issue: d.issue.id, title: `Send ${d.issue.identifier} back`, hint: `What should ${a.requested_by_name} do before you would approve it?`, action: 'Send back', need: true, over: () => (sameAsk(a, data.approvals.get(d.issue.id)?.find((x) => x.ritual_id === a.ritual_id)) ? null : `What ${d.issue.identifier} asks of you has changed`), done: (t) => decide(d.issue.id, a, false, t) });
    decided = Date.now();
    change(what.ids, { status: 'canceled' }, 'canceled', true, undefined, what.left);
};
/** A ticket that a ritual holds asks its question here, then carries on with what you were doing. */
gate.ask = (issue, rites, answer) => {
    const i = data.issues.get(issue)!, next = rites.find((r) => !r.attestation);
    if (!next) { toast(`${i.identifier} is waiting for approval`, { detail: data.approvals.get(issue)?.length ? `Approve it first: ${keyOf('first')!.toUpperCase()} when you’re on it.` : `${rites[0].name} has been answered, and someone has to approve it.`, bad: true }); return true; }
    const status = i.status;
    const over = () => { const n = data.issues.get(changes.real(issue)); return !n ? `${i.identifier} was deleted meanwhile` : n.status !== status ? `${i.identifier} was moved to ${statusName[n.status]} meanwhile` : null; };
    const now = ask({ over, slot: `ask:${issue}/${next.id}`, issue, title: `${i.identifier}: ${next.name}`, hint: next.prompt, action: 'Continue', need: true, done: (note) => answer(next, note),
        left: (text) => toast(`${i.identifier} stays ${statusName[i.status]}`, { detail: `${next.name} has to be answered first.${text.trim() ? ' What you wrote is kept for when you try again.' : ''}` }) });
    if (!now) toast(`${i.identifier} needs an answer first`, { detail: 'You will be asked when you finish what you are writing.' });
    return true;
};
/** Off the desk, until there's something new about it. */
export function putAway() {
    const p = at(), l = line();
    // It has left the desk already, and stayed only because you were on it.
    if (!l) {
        const under = p.last && movedTo(p.last, data.desk);
        p.hold = null; p.last = null;
        return under ? void toast('Nothing was put away', { detail: `It’s under “${under.title}” now.` }) : changed();
    }
    if (l.kind === 'approve') return void toast('This one stays', { detail: `It waits for an answer. ${keyOf('first')!.toUpperCase()} approves it, ${keyOf('second')!.toUpperCase()} sends it back.` });
    if (l.kind === 'stopped') return void toast('This one stays', { detail: 'Nothing in the project can finish until the sprint is closed.' });
    p.hold = null;
    archive(l.entries, `${l.issue ? nameOf(l.issue.id) : l.title} put away`, l.asides, l.news);
}
/** A line about several tickets opens on the first, and J goes on through them. */
function openLine() {
    const l = line(), ids = [...(l?.sections?.flatMap((s) => s.issues) ?? []), ...(l?.said?.map((x) => x.issue) ?? [])].map((i) => i.id);
    if (l?.kind === 'new') go(`/next/${l.project!.key}/triage`);
    else if (ids.length) openIssue(ids[0], { ids, title: l!.title });
    else if (l?.paper) openPaper(l.paper);
    else toast('Nothing to open', { detail: 'All there is to it is on the right.' });
}
const triaging = () => where().view === 'triage' && targets().length > 0;

/** `n`: the place's number in the sidebar, which goes there in one key. `also`: what other apps have taught people to press. The first is what the sidebar calls it, so that a guess lands. */
const nav = (id: string, title: string, key: string, path: () => string, icon: React.ReactNode, n?: string, also: string[] = []): Command => ({ id, title, keys: n ? [key, n, ...also] : [key, ...also], section: 'Go to', icon, run: () => (data.projects.length || !path().includes('undefined') ? go(path()) : void toast('There are no projects here yet', { detail: 'Make one in the current app first.' })) });
const here = (view: string) => () => `/next/${project()?.key}/${view}`;
const prop = (id: string, title: string, keys: string[], icon: React.ReactNode, run: () => MenuSpec | void, line?: Command['line']): Command => ({ id, title, keys, section: 'Issue', icon, when: some, run, line });

/** Letters answer, on the desk. What a ticket is comes up where tickets are. */
const inPlay = (word: string) => () => (['desk', 'sprint'].includes(where().view) ? null : word);

export const COMMANDS: Command[] = [
    // What a page of its own does with a key goes before what every page does.
    ...KEYS, ...CREW, ...GOING,
    { id: 'first', title: 'Approve or accept', keys: ['y'], section: 'Decide', line: () => plainer(wording('first')), icon: <Icon is="check" />, when: () => !!decision() || triaging() || stopped(), run: () => first() },
    { id: 'second', title: 'Send back or cancel', keys: ['n'], section: 'Decide', line: () => plainer(wording('second')), icon: <Icon is="x" />, when: () => !!decision() || triaging(), run: () => second() },
    { id: 'reply', title: 'Reply', keys: ['r', 'mod+shift+m'], section: 'Issue', line: () => { const l = line(); return l?.words?.asks && l.words.by ? `answer ${data.known.get(l.words.by)?.name.split(' ')[0] ?? 'them'}` : 'reply'; }, icon: <Icon is="reply" />, when: () => (!!only() || (onPaper() && !!document.querySelector('.issue .reply'))) && !current.draft, run: () => { if (document.querySelector('.issue .reply')) current.reply(); else { const id = targets()[0]; flushSync(() => openIssue(id, { ids: current.ids, title: current.title })); current.reply(); } } },
    { id: 'archive', title: 'Put away', keys: ['backspace'], section: 'Desk', line: () => (line() && ['approve', 'stopped'].includes(line()!.kind) ? null : 'put away'), icon: <Icon is="trash" />, when: () => where().view === 'desk' && !!at().focus, run: () => putAway() },
    { id: 'done', title: 'Mark done', keys: ['d'], section: 'Issue', line: () => (decision()?.kind === 'approval' ? null : 'done'), icon: <StatusIcon is="done" />, when: () => some() && !current.draft && !['triage', 'desk'].includes(where().view) && !all(subject(), (i) => i.status === 'done'), run: () => { if (startled()) return; decided = Date.now(); subject().apply({ status: 'done' }, 'moved to Done'); } },
    prop('status', 'Change status…', ['s'], <StatusIcon is="in_progress" />, pickStatus, inPlay('status')),
    prop('assign', 'Assign to…', ['a'], <Icon is="person" />, pickAssignee, inPlay('assign')),
    prop('me', 'Assign to me', ['i'], <Icon is="person" />, () => { const s = subject(); if (all(s, (i) => i.assignee_id === data.me)) s.apply({ assignee_id: null }, 'unassigned'); else s.apply({ assignee_id: data.me }, 'assigned to you'); }),
    prop('priority', 'Change priority…', ['p'], <PriorityIcon is="high" />, pickPriority, inPlay('priority')),
    prop('labels', 'Change labels…', ['l'], <Icon is="tag" />, pickLabels),
    prop('estimate', 'Change estimate…', ['shift+e'], <Icon is="point" />, pickEstimate),
    prop('epic', 'Set epic…', ['mod+shift+p'], <Icon is="parent" />, pickEpic),
    prop('sprint', 'Move to sprint…', ['shift+c'], <Icon is="sprint" />, pickSprint),
    prop('kind', 'Change type…', ['shift+t'], <Icon is="kind" />, pickKind),
    { id: 'edit', title: 'Edit title', keys: ['e'], section: 'Issue', icon: <Icon is="edit" />, when: () => !!document.querySelector('.issue textarea.name'), run: () => current.editTitle() },
    { id: 'describe', title: 'Edit description', keys: ['shift+d'], section: 'Issue', icon: <Icon is="edit" />, when: () => !!document.querySelector('.description'), run: () => { current.describe(); } },
    { id: 'copyid', title: 'Copy issue ID', keys: ['mod+.'], section: 'Issue', icon: <Icon is="link" />, when: () => !!targets().length, run: () => copy(targets().map((t) => data.issues.get(t)!.identifier).join(', '), 'ID') },
    { id: 'copyurl', title: 'Copy issue link', keys: ['mod+shift+c'], section: 'Issue', icon: <Icon is="link" />, when: () => !!targets().length, run: () => copy(targets().map((t) => `${location.origin}/next/issue/${data.issues.get(t)!.identifier}`).join('\n'), 'Link') },
    { id: 'copypaper', title: 'Copy document link', keys: ['mod+shift+c'], section: 'Document', icon: <Icon is="link" />, when: onPaper, run: () => copy(`${location.origin}${screen.path}`, 'Link') },
    { id: 'parent', title: 'Open its epic', keys: ['mod+shift+up'], section: 'Issue', icon: <Icon is="up" />, when: () => !!only()?.parent_id, run: () => openIssue(only()!.parent_id!) },
    { id: 'sub', title: 'New issue under this one', keys: ['mod+shift+o'], section: 'Issue', icon: <Icon is="plus" />, when: () => !!only() && !screen.draft, run: () => { draft({ parent_id: only()!.id }, `new:under:${only()!.id}`); } },

    { id: 'create', title: 'New issue', keys: ['c'], line: 'new', section: 'Issues', icon: <Icon is="plus" />, run: () => { draft(); } },
    { id: 'search', title: 'Search issues…', keys: ['/'], section: 'Issues', icon: <Icon is="search" />, run: search },
    { id: 'filter', title: 'Filter…', keys: ['f'], section: 'Issues', icon: <Icon is="filter" />, when: inList, run: filter },
    { id: 'unfilter', title: 'Clear filters', keys: ['shift+f'], section: 'Issues', icon: <Icon is="x" />, when: () => inList() && !!at().filters.length, run: () => { at().filters = []; changed(); } },
    { id: 'display', title: 'Group and order…', keys: ['shift+v'], section: 'Issues', icon: <Icon is="sliders" />, when: () => inList() && where().view !== 'triage', run: display },

    { id: 'close', title: 'Close this sprint', section: 'Sprint', icon: <Icon is="sprint" />, when: () => !!project() && !!activeSprint(project()!.id), run: () => { closeSprint(activeSprint(project()!.id)!); } },
    { id: 'goto', title: 'Go to…', keys: ['g'], section: 'Go to', hide: true, line: 'go to…', run: () => { prefix.on = 'g'; changed(); } },
    { ...nav('desk', 'Desk', 'g d', () => '/next', <Icon is="inbox" />), keys: ['g d', '1'] },
    nav('mine', 'My issues', 'g m', () => '/next/mine', <Icon is="person" />, '2'),
    nav('triage', 'Triage', 'g t', here('triage'), <Icon is="triage" />, '4'),
    nav('active', 'Active issues', 'g i', here('active'), <Icon is="list" />, '5', ['g a']),
    nav('backlog', 'Backlog', 'g b', here('backlog'), <Icon is="list" />),
    nav('all', 'All issues', 'g e', here('all'), <Icon is="list" />),
    nav('current', 'Current sprint', 'g s', here('sprint'), <Icon is="sprint" />, '6', ['g v']),
    { id: 'paper', title: 'Open a document…', keys: ['g o'], section: 'Go to', icon: <Icon is="page" />, run: papers },
    { id: 'project', title: 'Switch project…', keys: ['g p'], section: 'Go to', icon: <Icon is="list" />, run: () => ({ hint: 'Go to project…', items: () => data.projects.map((p) => ({ id: p.id, label: p.name, note: p.key, icon: <Dot c={p.color} />, checked: p.key === screen.project, run: () => go(`/next/${p.key}/active`) })) }) },
    { id: 'team', title: 'Switch team…', section: 'Go to', icon: <Icon is="person" />, when: () => data.teams.length > 1, run: () => ({ hint: 'Go to team…', items: () => data.teams.map((t) => ({ id: t.id, label: t.name, checked: t.id === data.team.id, run: () => { localStorage.setItem('chaotic_next_team', t.id); location.assign('/next'); } })) }) },

    { id: 'readall', title: 'Mark everything read', keys: ['alt+u'], section: 'Desk', icon: <Icon is="inbox" />, when: () => where().view === 'desk', run: () => markRead(data.inbox) },

    { id: 'line', title: 'Scroll down a little', keys: ['down'], section: 'Moving', hide: true, when: () => onIssue() || onPaper(), run: () => scroll(80) },
    { id: 'lineup', title: 'Scroll up a little', keys: ['up'], section: 'Moving', hide: true, when: () => onIssue() || onPaper(), run: () => scroll(-80) },
    { id: 'down', title: 'Next', keys: ['j', 'down'], section: 'Moving', hide: true, line: () => (onIssue() && screen.list && screen.list.ids.length > 1 ? 'next' : null), run: () => (onIssue() ? step(1) : current.move(1)) },
    { id: 'up', title: 'Previous', keys: ['k', 'up'], section: 'Moving', hide: true, run: () => (onIssue() ? step(-1) : current.move(-1)) },
    { id: 'part', title: 'To the next part', keys: ['right'], section: 'Moving', hide: true, run: () => (onIssue() || onPaper() ? strideThrough(1) : current.stride(1)) },
    { id: 'partback', title: 'To the part before', keys: ['left'], section: 'Moving', hide: true, run: () => (onIssue() || onPaper() ? strideThrough(-1) : current.stride(-1)) },
    { id: 'page', title: 'Read on', keys: ['pagedown'], section: 'Moving', hide: true, when: () => !inList() || where().view === 'triage', run: () => scroll(0.8) },
    { id: 'pageup', title: 'Read back', keys: ['pageup'], section: 'Moving', hide: true, when: () => !inList() || where().view === 'triage', run: () => scroll(-0.8) },
    { id: 'end', title: 'To the end', keys: ['end'], section: 'Moving', hide: true, run: () => scroll(1e6) },
    { id: 'home', title: 'To the top', keys: ['home'], section: 'Moving', hide: true, run: () => scroll(-1e6) },
    { id: 'open', title: 'Open', keys: ['enter', 'o'], section: 'Moving', hide: true, line: 'open', when: () => !onIssue() && !!at().focus, run: () => { if (data.issues.has(at().focus!)) openIssue(at().focus!, { ids: current.ids, title: current.title }); else openLine(); } },
    { id: 'peek', title: 'Peek', keys: ['v'], section: 'Moving', hide: true, line: () => (screen.peek ? 'close' : 'peek'), when: () => inList() && where().view !== 'triage' && !!at().focus, run: () => { screen.peek = !screen.peek; changed(); } },
    { id: 'pick', title: 'Select', keys: ['x'], section: 'Moving', hide: true, line: () => (at().focus && at().picked.has(at().focus!) ? 'let go' : 'select'), when: inList, run: () => { if (!at().focus) current.move(1); const p = at(); if (!p.focus) return; if (!p.picked.delete(p.focus!)) p.picked.add(p.focus!); p.picked = new Set(p.picked); changed(); } },
    { id: 'grow', title: 'Select the next one too', keys: ['shift+down', 'shift+j'], section: 'Moving', hide: true, when: inList, run: () => current.move(1, true) },
    { id: 'shrink', title: 'Select the previous one too', keys: ['shift+up', 'shift+k'], section: 'Moving', hide: true, when: inList, run: () => current.move(-1, true) },
    { id: 'pickall', title: 'Select everything shown', keys: ['mod+a'], section: 'Issues', icon: <Icon is="check" />, when: inList, run: () => { at().picked = new Set(current.fit.length ? current.fit : current.ids); changed(); } },
    { id: 'back', title: 'Back', keys: ['escape'], section: 'Moving', hide: true, line: () => (onIssue() || onPaper() || where().view === 'search' ? 'back' : inList() && at().picked.size ? 'let go' : null), run: () => {
        if (screen.help) screen.help = false;
        else if (screen.peek) screen.peek = false;
        else if (onIssue()) return leaveIssue();
        else if (onPaper()) return leavePaper();
        else if (at().picked.size) at().picked = new Set();
        // Where you searched from.
        else if (where().view === 'search') { const from = at().origin ?? toldFrom(); screen.list = from.list; go(from.path); return; }
        else return;
        changed();
    } },

    { id: 'undo', title: 'Undo', keys: ['z', 'mod+z'], section: 'App', icon: <Icon is="undo" />, run: undo },
    { id: 'redo', title: 'Redo', keys: ['mod+shift+z'], section: 'App', icon: <Icon is="undo" />, run: redo },
    { id: 'say', title: 'Say what you want, or find', keys: ['space'], section: 'App', hide: true, line: 'say or find', run: () => box() },
    { id: 'menu', title: 'Command box', keys: ['mod+k'], section: 'App', hide: true, typing: true, run: () => box() },
    { id: 'details', title: 'Show or hide details', keys: ['mod+i'], section: 'App', icon: <Icon is="side" />, when: () => where().view !== 'desk', run: () => { screen.details = !screen.details; changed(); } },
    { id: 'side', title: 'Show or hide the sidebar', keys: ['['], section: 'App', icon: <Icon is="side" />, run: () => { screen.side = !screen.side; localStorage.setItem('chaotic_next_side', screen.side ? 'open' : 'shut'); changed(); } },
    { id: 'theme', title: 'Switch between light and dark', section: 'App', icon: <Icon is="theme" />, run: () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('chaotic_next_theme', t); } },
    { id: 'help', title: 'Keyboard shortcuts', keys: ['?'], line: 'all keys', section: 'App', icon: <Icon is="keys" />, run: () => { screen.help = !screen.help; changed(); } },
    { id: 'old', title: 'Open the current app', section: 'App', icon: <Icon is="right" />, run: () => location.assign('/') },
    { id: 'out', title: 'Sign out', section: 'App', icon: <Icon is="right" />, run: () => { void leave(); } },
];
/** The keys while you're writing, choosing or being asked. Each part has its own hands for these; what they're called is said here. */
export const MODES: Record<'talking' | 'writing' | 'choosing' | 'asked' | 'filing' | 'help', { id: string; keys: string[]; title: string; line: string }[]> = {
    talking: [{ id: 'sayit', keys: ['enter'], title: 'Say it', line: 'say it' }, { id: 'newline', keys: ['shift+enter'], title: 'A new line', line: 'new line' }, { id: 'hush', keys: ['escape'], title: 'Stop: the words are kept', line: 'stop, and keep the words' }],
    help: [{ id: 'shut', keys: ['escape'], title: 'Close the list of keys', line: 'close' }],
    writing: [{ id: 'send', keys: ['mod+enter'], title: 'Send', line: 'send' }, { id: 'send+', keys: ['mod+shift+enter'], title: 'Send and hand back', line: 'send and hand back' }, { id: 'stop', keys: ['escape'], title: 'Stop writing: the words are kept', line: 'stop, and keep the words' }],
    choosing: [{ id: 'take', keys: ['enter'], title: 'Take this one', line: 'take it' }, { id: 'choose', keys: ['up', 'down'], title: 'Another one', line: 'choose' }, { id: 'aslist', keys: ['shift+enter'], title: 'Open all it found as a list', line: 'open as a list' }, { id: 'takefile', keys: ['mod+enter'], title: 'Take this one and create the issue', line: 'take it and create' }, { id: 'never', keys: ['escape'], title: 'Never mind', line: 'never mind' }],
    asked: [{ id: 'answer', keys: ['mod+enter'], title: 'Answer', line: 'send' }, { id: 'later', keys: ['escape'], title: 'Not now: the words are kept', line: 'not now, and keep the words' }],
    filing: [{ id: 'file', keys: ['mod+enter'], title: 'Create the issue', line: 'create' }, { id: 'another', keys: ['mod+shift+enter'], title: 'Create, and write another', line: 'and write another' }, { id: 'box', keys: ['mod+k'], title: 'Say what it should be', line: 'say what it should be' }, { id: 'shelve', keys: ['escape'], title: 'Close: it is kept', line: 'close, and keep it' }],
};
const plainer = (s: string) => s.replace('…', '').toLowerCase();
const wording = (which: Command | string) => {
    const c = typeof which === 'string' ? COMMANDS.find((x) => x.id === which)! : which;
    const d = c.section === 'Decide' ? decision() : null;
    if (!d) return c.id === 'first' ? (stopped() ? 'Close this sprint' : 'Accept') : c.id === 'second' ? 'Cancel ticket' : c.title;
    return c.id === 'first' ? (d.kind === 'approval' ? 'Approve' : 'Accept') : d.kind === 'approval' ? 'Send back…' : 'Cancel ticket';
};

const PICKERS: [Part, Picker, string][] = [['status', pickStatus, 'Status'], ['priority', pickPriority, 'Priority'], ['assignee', pickAssignee, 'Assign to'], ['label', pickLabels, 'Label'], ['estimate', pickEstimate, 'Estimate'], ['kind', pickKind, 'Type'], ['sprint', pickSprint, 'Sprint'], ['epic', pickEpic, 'Epic']];
/** A value from a picker: `raw` is its id there. */
type Value = Item & { part: Part; value: string; raw: string };
type Known = Word & { item: Value };
/** What else it may be called. */
function calls({ part, value, words = '', note = '', raw }: Value) {
    const n = parseInt(value), more = part === 'assignee' ? (raw === 'none' ? ['nobody', 'unassigned', 'unassign'] : [words, words && `@${words}`, note === 'You' ? 'me' : ''])
        : part === 'epic' ? [note] : part === 'sprint' ? [note && `${note} sprint`, note === 'Current' ? 'this sprint' : '']
        : part === 'estimate' ? (n ? [`${n}`, `${n}pt`, `${n}pts`, `${n} pts`] : []) : value === 'Canceled' ? ['cancel', 'cancelled'] : value === 'Todo' ? ['to do'] : [];
    return [value, ...more].filter(Boolean);
}
/** While this is there, what a picker would do is only noted. */
let noted: [Patch, string][] | null = null;
/** What was said, as one line, one step and one undo. */
function told(s: Subject, said: Said<Known>[]): Item {
    const does: [Patch, string][] = noted = [];
    try { for (const { word } of said) if (word.part !== 'label') word.item.run(); } finally { noted = null; }
    const labels = said.filter((x) => x.word.part === 'label'), adds = labels.filter((x) => !x.off).map((x) => x.word.item.raw), drops = labels.filter((x) => x.off).map((x) => x.word.item.raw);
    const fields = Object.assign({}, ...does.map(([patch]) => patch)) as Patch;
    const text = [...does.map(([, label]) => label), ...labels.map((x) => `${x.off ? 'no longer' : 'labelled'} ${x.word.item.value}`)];
    /** Asked of the tickets as they are now: somebody may have changed them since the box opened. */
    const so = () => s.issues.every((i) => Object.entries(fields).every(([f, v]) => (i as any)[f] === v) && adds.every((id) => i.labels.some((l) => l.id === id)) && !drops.some((id) => i.labels.some((l) => l.id === id)));
    return {
        id: said.map((x) => (x.off ? 'not ' : '') + x.word.item.id).join(' '), icon: said[0].word.item.icon, checked: so(), note: s.issues.length > 1 ? `${s.issues.length} issues` : undefined,
        label: said.map((x) => (x.off ? x.word.item.label.replace(': ', ': not ') : x.word.item.label)).join(' · '),
        run() {
            if (!s.issues.length) return void toast('Nothing was changed', { detail: 'It isn’t there any more.' });
            if (so()) return void toast('Nothing to change', { detail: 'It’s like that already.' });
            s.apply((i) => ({ ...fields, ...(labels.length ? { label_ids: [...new Set([...i.labels.map((l) => l.id), ...adds])].filter((id) => !drops.includes(id)) } : {}) }), text.length > 1 ? `${text.slice(0, -1).join(', ')} and ${text.at(-1)}` : text[0]);
        },
    };
}
/** It would do something here, now. */
export const usable = (c: Command) => !c.when || c.when();
/** The command box. It starts with what you can do to the thing in front of you. */
export function box(): MenuSpec {
    const s = some() ? subject() : null;
    // What it was opened on. If that changes under it, what you choose was meant for something else.
    const is = () => `${matter()} ${activeSprint(project()?.id ?? '')?.id}`, was = is();
    const first: Item[] = [...COMMANDS.filter((c) => !c.hide && usable(c)).map((c) => ({ id: c.id, label: wording(c), icon: c.icon, keys: c.keys?.[0], section: c.section, run: () => (['Decide', 'Issue', 'Desk', 'Sprint'].includes(c.section) && is() !== was ? stale() : c.run()) })), ...rooms()];
    // The pickers' own values, for this: which are ticked is worked out once, here.
    const to: Subject | null = s && { issues: s.issues, apply: (patch, label) => { if (noted && typeof patch !== 'function') noted.push([patch, label]); else s.apply(patch, label); } };
    const deep: Value[] = to ? PICKERS.flatMap(([part, make, word]) => make(to).items('').map((i) => ({ ...i, part, value: i.label, raw: i.id, id: word + i.id, label: `${word}: ${i.label}`, words: `${i.label} ${i.words ?? ''} change set` }))) : [];
    // Among the commands, the server is asked only when the page finds no ticket itself.
    recalled.forget();
    const words: Known[] = deep.map((item) => ({ item, part: item.part, names: calls(item) }));
    return { then: current.draft ? current.file : undefined, hint: s ? 'Search, or say what it should be: “high todo”' : 'Type a command or search…', wide: true, about: s ? about(s) : undefined, ranked: true, list: listOf((q) => { const here = find(q, Infinity); return here.length ? here : both(q); }), none: (q) => {
        const why = s && /\S\s+\S/.test(q) ? say(q, words).why : undefined, l = looking(q);
        return !why || (l && !recalled.of(q)) ? l : l ? `${why}. The server can’t be asked for tickets just now` : why;
    }, items: (q) => {
        const typed = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
        if (!typed.length) return first;
        const heard = s && typed.length > 1 ? say(q, words) : null, said = heard ? heard.readings.map((r) => told(s!, r)) : [];
        if (heard?.more) said.at(-1)!.note = 'and more: say more of the name';
        const fit = [...first, ...deep].map((i, n) => {
            const label = i.label.toLowerCase(), text = ` ${label} ${(i.words ?? '').toLowerCase()} ${(i.section ?? '').toLowerCase()}`;
            const hit = typed.every((w) => text.includes(` ${w}`)), value = label.split(': ')[1];
            const joined = typed.join(' ');
            return { i, n, s: !hit ? 0 : value?.startsWith(joined) ? 8 : label.startsWith(joined) ? 9 : ` ${label}`.includes(` ${joined}`) ? 6 : 2 };
        }).filter((x) => x.s).sort((a, b) => b.s - a.s || a.n - b.n).slice(0, 12);
        // A command you're typing the name of comes before what else the words may mean.
        const named = fit.filter((x) => x.s === 9), rest = fit.filter((x) => x.s < 9 && !said.some((y) => y.id === x.i.id)), bare = (x: { i: Item }) => ({ ...x.i, section: undefined });
        const hits = find(q, 8), more = hits.length ? (recalled.rest(), []) : further(q, 8) ?? [];
        return [...named.map(bare), ...said.filter((y) => !named.some((x) => x.i.id === y.id)), ...rest.map(bare), ...hits.map((i) => issueItem(i, () => openIssue(i.id, { ids: hits.map((h) => h.id), title: 'Search' }), 'Issues')), ...more.map((x) => ({ ...issueItem(x.issue, () => openIssue(x.issue.id, { ids: more.map((y) => y.issue.id), title: 'Search' }), 'Shares some of the words'), why: x.why }))];
    } };
}

const DRAFTED = ['project_id', 'title', 'description', 'status', 'priority', 'issue_type', 'estimate', 'assignee_id', 'labels', 'parent_id', 'sprint_id'] as const;
/** Write down the new ticket you're filling in, in a place of its own. */
export function keepDraft() {
    const d = screen.draft;
    return !d || drafts.set(d.slot, d.title.trim() || d.description?.trim() ? Object.fromEntries(DRAFTED.map((f) => [f, d[f]])) : null);
}
/** A new ticket. Answers whether it's written down. `slot` is where it's kept; plain "New issue" goes on with any you had begun. */
export function draft(fields: Partial<Issue> = {}, slot = 'new') {
    keepDraft();
    let kept = drafts.get(slot) as Partial<Issue> | null;
    if (!kept && slot === 'new') for (const d of drafts.all()) if (!kept && d.slot.startsWith('new:')) { kept = drafts.get(d.slot) as Partial<Issue> | null; if (kept) slot = d.slot; }
    if (kept && !data.projects.some((x) => x.id === kept!.project_id)) kept = { ...kept, project_id: undefined };
    const p = data.projects.find((x) => x.id === (fields.project_id ?? kept?.project_id ?? data.issues.get(fields.parent_id ?? '')?.project_id)) ?? project();
    if (!p) return false;
    const w = where();
    screen.draft = { id: 'draft', slot, identifier: p.key, number: 0, title: '', description: '', status: w.view === 'active' || w.view === 'sprint' ? 'todo' : 'backlog', priority: 'no_priority', issue_type: 'task', estimate: null,
        assignee_id: w.view === 'mine' ? data.me : null, creator_id: data.me, creator_name: null, sprint_id: w.view === 'sprint' ? activeSprint(p.id)?.id ?? null : null, parent_id: w.view === 'epic' ? issueOf(w.key!)?.id ?? null : null, labels: [], created_at: '', updated_at: '', completed_at: null,
        ...kept, ...fields, project_id: p.id };
    const down = keepDraft();
    screen.menu = null; changed();
    return down;
}

/** Sign out, once what you did has gone. Whatever is left is asked about first. */
async function leave() {
    flush.forEach((f) => f());
    const refused = data.refused;
    changes.hurry();
    const left = () => changes.status().waiting;
    if (left()) { toast('Saving what you did…', { id: 'leaving' }); await until(() => !left() || changes.status().unreached || changes.status().signedOut, 6000); dismiss('leaving'); }
    if (data.refused > refused) return;
    const n = left() + changes.kept().length, words = drafts.all().length;
    if (!n && !words) return signOut();
    const parts = [n && `${n} ${n === 1 ? 'change is' : 'changes are'} not saved`, words && `${words} ${words === 1 ? 'thing you wrote is' : 'things you wrote are'} not sent`].filter(Boolean).join(', ');
    show({ hint: parts, items: () => [
        { id: 'stay', label: 'Stay signed in', icon: <Icon is="check" />, run: () => {} },
        { id: 'go', label: n + words === 1 ? 'Sign out and lose it' : 'Sign out and lose them', icon: <Icon is="x" />, run: () => { void signOut(); } }] });
}

// ---- the keyboard ---------------------------------------------------------------
const NAMES: Record<string, string> = { ' ': 'space', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Escape: 'escape', Enter: 'enter', Backspace: 'backspace', Delete: 'backspace' };
/** A key that waits for another. What may follow is on the bottom line until it comes. */
export const prefix = { on: '' };
export const followers = () => COMMANDS.flatMap((c) => { const k = c.keys?.find((x) => x.startsWith(`${prefix.on} `)); return k ? [{ key: k.slice(prefix.on.length + 1), word: c.title.replace('…', ''), short: c.keys!.find((x) => /^\d$/.test(x)), c }] : []; }).sort((a, b) => (a.short ?? '9').localeCompare(b.short ?? '9')); // as the sidebar has them
let field: HTMLElement | null = null, typedAt = 0;
/** A key that lets you write did nothing here. What you type on is that sentence, not a string of commands. */
let unheard = 0;
const WRITES = ['reply', 'second', 'edit', 'describe'];
/** The mouse was used: whatever closed, closed on purpose. */
export const onPointer = () => { field = null; hands.keys = false; if (echo.now && !echo.now.undo) { echo.now = null; changed(); } if (prefix.on) { prefix.on = ''; changed(); } };
/**
 * The mouse leaves no focus behind on a button: you may be somewhere else when you
 * next press Enter or Space, and it would press that button again. A dialog keeps
 * it, for its own keys.
 */
export const onRelease = () => { const el = document.activeElement as HTMLElement | null; if (el?.closest('button, a, [role=button]') && !el.closest('[role=dialog]')) el.blur(); };
export function onKey(e: KeyboardEvent) {
    // A picture is open over the page, whatever has the focus.
    if (document.querySelector('dialog[open]')) return;
    if (['Shift', 'Meta', 'Control', 'Alt'].includes(e.key) || e.isComposing) return;
    const el = e.target as HTMLElement;
    const typing = el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
    const mod = e.metaKey || e.ctrlKey;
    let key = NAMES[e.key] ?? (e.altKey && e.code.startsWith('Key') ? e.code.slice(3) : e.key).toLowerCase();
    const letter = /^[a-z]$/.test(key) || key.length > 1 || mod;
    if (mod && e.shiftKey && e.code === 'Period') key = '.';
    key = `${mod ? 'mod+' : ''}${e.altKey ? 'alt+' : ''}${e.shiftKey && letter ? 'shift+' : ''}${key}`;
    // What you're typing in went away under your hands (somebody deleted the ticket, say).
    // The rest of the sentence isn't a string of commands.
    const plain = !mod && !e.altKey && (e.key.length === 1 || e.key === 'Backspace');
    if (typing) { field = plain && !e.defaultPrevented ? el : null; typedAt = Date.now(); }
    else if (field && !field.isConnected && plain && Date.now() - typedAt < 1200) { typedAt = Date.now(); e.preventDefault(); return; }
    else field = null;
    if (unheard && Date.now() - unheard < 700 && plain && !typing) { unheard = Date.now(); e.preventDefault(); return; }
    unheard = 0;
    if (screen.menu || screen.prompt) return;
    if (typing && !(mod && !['mod+z', 'mod+shift+z', 'mod+a', 'mod+i', 'mod+backspace'].includes(key))) return;
    // A button or link you have tabbed to keeps its own Enter and Space.
    if ((key === 'enter' || key === 'space') && el.closest('button, a, [role=button]') && !el.closest('[role=option]') && el.matches(':focus-visible')) return;
    const after = prefix.on, full = after ? `${after} ${key}` : key;
    if (after) { prefix.on = ''; changed(); e.preventDefault(); if (key === 'escape') return; }
    const fits = (k: string) => COMMANDS.find((c) => c.keys?.includes(k) && (!c.when || c.when()) && (!screen.draft || (c.section === 'Issue' && !['edit', 'describe', 'reply'].includes(c.id)) || c.id === 'menu') && (!typing || c.typing || !!screen.draft));
    const c = fits(full);
    if (!c && after) return void toast(`Nowhere is on ${after.toUpperCase()} then ${key.toUpperCase()}`);
    if (!c) {
        // It's a key somewhere, so say why it does nothing here.
        const other = !typing && !screen.draft && full !== 'mod+a' && COMMANDS.find((x) => x.keys?.includes(full));
        if (other) { e.preventDefault(); if (WRITES.includes(other.id)) unheard = Date.now(); toast(`${pretty(full)} does nothing here${COMMANDS.filter((x) => x.keys?.includes(full)).length === 1 ? `: ${plainer(other.title)}` : ''}`, { detail: where().view === 'desk' && !only() ? 'This line isn’t about one ticket. Enter opens what it’s about.' : undefined }); }
        return;
    }
    e.preventDefault();
    // A key held down goes on moving, and decides only once.
    if (e.repeat && ['first', 'second', 'archive', 'done', 'undo'].includes(c.id)) return;
    // Any other key in between says you're looking.
    if (!['first', 'second', 'done'].includes(c.id)) decided = 0;
    // What can't be undone was said to be read once.
    if (echo.now && !echo.now.undo) echo.now = null;
    echo.tip = null;
    const next = c.run();
    // A box you asked for by key is on the bottom line. A picker for one thing opens beside it.
    if (next) show(next.wide || !next.at ? { ...next, low: true } : next);
    if (after) { const n = c.keys?.find((k) => /^\d$/.test(k)); if (n) taught(n, c.title); }
}
gate.pick = (ids, only) => {
    const now = ids.map(changes.real), here = inList() && now.every((id) => current.ids.includes(id));
    if (here && !only) { at().picked = new Set(now); at().focus = now[0]; changed(); }
    return here;
};
export const keyOf = (id: string) => (COMMANDS.find((c) => c.id === id) ?? Object.values(MODES).flat().find((m) => m.id === id))?.keys?.[0];
table.keyOf = keyOf;
export { childrenOf, statusName, kindName, plain };
export type { Status, Priority };
