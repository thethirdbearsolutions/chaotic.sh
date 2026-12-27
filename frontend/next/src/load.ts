/** Asking the server for things, and asking again when they may have changed. */
import { weekStart } from './agent.ts';
import { Refusal } from './changes.ts';
import { weeks } from './crew.ts';
import { changes, data, gone, isNew, isOpen, kinds, short, tell, views } from './data.ts';
import { commentsOf, linksOf, tied } from './kinds.ts';
import { later as soon } from './later.ts';
import { changed, learned } from './redraw.ts';
import { api, orNull } from './server.ts';
import { shelf } from './shelf.ts';
import type { Activity, Approval, Comment, Crew, Did, Entry, FileOn, Issue, Label, Paper, Part, Person, Project, Relation, Sprint, Tie, Work } from './types.ts';

export const load = {
    async issues() {
        const asked = changes.ask();
        changes.takeAll('issue', await api<Issue[]>('GET', `/issues?team_id=${data.team.id}&limit=20000`), asked, () => true);
    },
    async people() { data.people = new Map((await api<Person[]>('GET', `/teams/${data.team.id}/roster`)).map((p) => [p.user_id, p])); },
    async crews() {
        const asked = changes.ask(), all = await api<Crew[]>('GET', `/teams/${data.team.id}/crews`);
        // Asked twice at once, the later answer counts, whichever came first.
        if (asked < (newestAsked.get('crews') ?? 0)) return;
        newestAsked.set('crews', asked);
        data.crews = all;
    },
    async labels() { data.labels = (await api<Label[]>('GET', `/teams/${data.team.id}/labels?limit=1000`)).sort((a, b) => a.name.localeCompare(b.name)); },
    /** Your notices and what waits for approval, together: an entry goes when its question has been answered. */
    async needs() {
        const asked = changes.ask();
        const [entries, waiting] = await Promise.all([
            api<Entry[]>('GET', `/inbox?team_id=${data.team.id}&limit=200`),
            Promise.all(data.projects.map((p) => api<{ issue_id: string; pending_approvals: Approval[] }[]>('GET', `/rituals/pending-approvals?project_id=${p.id}`))),
        ]);
        changes.takeAll('entry', entries, asked, () => true);
        changes.takeAll('decision', waiting.flat().flatMap((w) => w.pending_approvals.map((a) => ({ ...a, id: `${w.issue_id}/${a.ritual_id}`, issue_id: w.issue_id, verdict: null, note: null }))), asked, () => true);
    },
    async sprints() {
        const asked = changes.ask();
        changes.takeAll('sprint', (await Promise.all(data.projects.map((p) => api<Sprint[]>('GET', `/projects/${p.id}/sprints`)))).flat(), asked, () => true);
    },
    async blockers() {
        const asked = changes.ask();
        const q = await api<{ issues: Issue[] }>('GET', `/teams/${data.team.id}/issues/query?limit=500&where=${encodeURIComponent('status!=done,canceled blocked_by!=')}`);
        const pairs = await Promise.all(q.issues.map(async (i) => {
            return (await api<Relation[]>('GET', `/issues/${i.id}/relations`)).filter((r) => r.relation_type === 'blocked_by').map(tied);
        }));
        // Only what this would have told us of: the rest comes with each ticket.
        const open = (id: string) => { const i = data.issues.get(id); return !!i && isOpen(i); };
        changes.takeAll('tie', pairs.flat(), asked, (t: Tie) => q.issues.length < 500 && t.type === 'blocks' && open(t.from) && open(t.to));
    },
    /** The newest words in the team, so the desk can quote them without asking. */
    async talk() {
        const asked = changes.ask(), all: Comment[] = [], size = 200;
        let heard = '';
        // Far enough back to know who has been quiet for hours, within reason.
        for (let page = 0; page < 6; page++) {
            const some = await api<Comment[]>('GET', `/issues/comments?team_id=${data.team.id}&limit=${size}&skip=${page * size}`);
            all.push(...some);
            heard = some.length < size ? '' : some.at(-1)!.created_at;
            if (!heard || Date.now() - Date.parse(heard) > 12 * 3600e3) break;
        }
        // It doesn't say whom each reached, and a thread did.
        for (const c of all.reverse()) changes.take('comment', { ...views.comment.truth.get(c.id), ...c }, asked);
        data.heard = heard;
    },
};

type Loads = keyof typeof load;
/** Much is being said at once, so what it makes us ask again waits until it's over. */
let pouring = false;
export const pour = (on: boolean) => { pouring = on; };
export const later = (key: string, run: () => Promise<unknown>, ms = pouring ? 1000 : 150) => soon(key, run, ms, learned, (e) => { unheard(e); return !(e instanceof Refusal && e.status >= 400 && e.status < 500); });
/** Did a question go unanswered because we're signed out? */
export function unheard(e: unknown) { if (e instanceof Refusal && e.status === 401) { data.signedOut = true; changed(); } }
export const refresh = (...parts: Loads[]) => parts.forEach((p) => later(p, load[p]));

/** All a ticket is linked to. A list knows only of blockers until somebody asks. */
export async function loadTies(id: string) {
    if (isNew(id)) return;
    const asked = changes.ask();
    changes.takeAll('tie', await linksOf(id), asked, (t: Tie) => t.from === id || t.to === id);
}

/** One issue's thread: comments, history, relations. */
export async function loadThread(id: string) {
    if (isNew(id)) return;
    try { await threadOf(id); } catch (e) { data.unread.add(id); unheard(e); changed(); throw e; }
}
/** Which asking for a ticket's files was the last: an earlier one may answer after it. */
const listed = new Map<string, number>();

async function threadOf(id: string) {
    const asked = changes.ask();
    const [comments, activity, relations] = await Promise.all([
        api<Comment[]>('GET', commentsOf(id)), api<Activity[]>('GET', `/issues/${id}/activities?limit=200`), api<Relation[]>('GET', `/issues/${id}/relations`),
    ]);
    changes.takeAll('comment', comments, asked, (c: Comment) => c.issue_id === id);
    data.activity.set(id, activity.sort((a, b) => a.created_at.localeCompare(b.created_at)));
    changes.takeAll('tie', relations.map(tied), asked, (t: Tie) => t.from === id || t.to === id);
    data.unread.delete(id);
    learned();
    // Apart: the thread is worth reading without them.
    const n = (listed.get(id) ?? 0) + 1;
    listed.set(id, n);
    api<FileOn[]>('GET', `/issues/${id}/attachments`).catch(() => data.files.get(id) ?? null).then((f) => { if (listed.get(id) !== n) return; data.files.set(id, f); learned(); });
}

/** A document, what was said on it, and its tickets. */
const newestAsked = new Map<string, number>();

export async function loadPaper(id: string) {
    const asked = changes.ask(), at = `/documents/${id}`, late = () => asked < (newestAsked.get(id) ?? 0);
    try {
        const paper = await api<Paper>('GET', at).catch(orNull);
        if (paper) {
            const [said, tickets] = await Promise.all([api<Comment[]>('GET', `${at}/comments?limit=1000000`), api<Issue[]>('GET', `${at}/issues`)]);
            // One asked for after this has come in already, and knows more.
            if (late()) return;
            changes.takeAll('comment', said, asked, (c: Comment) => c.document_id === id);
            data.linked.set(id, tickets.map((i) => i.id));
        }
        if (late()) return;
        newestAsked.set(id, asked);
        const had = data.papers.get(id);
        if (!paper && had) gone.set(id, `“${short(had.title)}”`);
        data.papers.set(id, paper);
        data.unread.delete(id);
        learned();
    } catch (e) { if (late()) return; data.unread.add(id); unheard(e); changed(); throw e; }
}

/** What somebody did, back to the start of this week at least, within reason. `news`: only what's new since we last asked. */
export async function loadLog(id: string, news = false) {
    const asked = changes.ask(), late = () => asked < (newestAsked.get(`log ${id}`) ?? 0), size = 200, rows = new Map<string, Did>(), week = Date.parse(weekStart()), had = news ? data.logs.get(id) : undefined;
    try {
        let from = '';
        for (let page = 0; page < 5; page++) {
            const some = await api<Did[]>('GET', `/issues/activities?team_id=${data.team.id}&user_id=${encodeURIComponent(id)}&with_asked=true&limit=${size}&skip=${page * size}`);
            for (const a of some) rows.set(a.id, a);
            from = some.length < size ? '' : some.at(-1)!.created_at;
            // It goes on where what we have begins.
            if (from && had?.rows.some((a) => rows.has(a.id))) { for (const a of had.rows) if (a.created_at <= from && !rows.has(a.id)) rows.set(a.id, a); from = had.from; break; }
            if (!from || Date.parse(from) < week) break;
        }
        if (late()) return;
        newestAsked.set(`log ${id}`, asked);
        data.logs.set(id, { rows: [...rows.values()], from });
        data.unread.delete(`log ${id}`);
        learned();
    } catch (e) { if (late()) return; data.unread.add(`log ${id}`); unheard(e); changed(); throw e; }
}
/** Who gave these tickets to whom, a few at a time. What's learned is kept: what happens from now on is in the logbook. Answers how many couldn't be read. */
export async function loadGiven(ids: string[]) {
    const left = ids.filter((id) => !data.given.has(id));
    let lost = 0;
    await Promise.all([1, 2, 3].map(async () => {
        for (let id = left.pop(); id; id = left.pop()) {
            const on = id;
            await api<Activity[]>('GET', `/issues/${on}/activities?limit=200`).then((all) => data.given.set(on, all.filter((a) => a.activity_type === 'assigned')), (e) => { lost++; unheard(e); });
        }
    }));
    learned();
    return lost;
}
/** What a crew has done, and who's in it now unless only their work moved on. */
export async function loadCrew(name: string, news = false) {
    const key = `crew ${name}`, asked = changes.ask(), late = () => asked < (newestAsked.get(key) ?? 0);
    try {
        const [work] = await Promise.all([api<Work>('GET', `/teams/${data.team.id}/crews/${encodeURIComponent(name)}/work?since=${encodeURIComponent(weeks()[0])}`).catch(orNull), news ? null : load.crews()]);
        if (late()) return;
        // It got this name, or was named, between the two questions.
        if (!work && data.crews?.some((c) => c.name === name)) throw new Error(`no work of ${name} yet`);
        newestAsked.set(key, asked);
        data.work.set(name, work);
        data.unread.delete(key);
        learned();
    } catch (e) { if (late()) return; data.unread.add(key); unheard(e); changed(); throw e; }
}
/** Who looks after what. Worth having, and nothing waits for it. */
export async function loadParts() {
    data.parts = (await Promise.all(data.projects.map((p) => api<Part[]>('GET', `/projects/${p.id}/owners`).catch(() => [])))).flat();
    learned();
}

export async function catchUp() {
    data.projects = await api<Project[]>('GET', `/teams/${data.team.id}/projects`);
    await Promise.all([load.issues(), load.people(), load.labels(), load.needs(), load.sprints(), load.talk()]);
    data.caught++;
    learned();
    load.blockers().then(learned, () => {});
    load.crews().then(learned, () => {});
    later('keep', () => shelf.write(data.me, {
        things: Object.fromEntries(Object.entries(views).map(([kind, v]) => [kind, [...v.truth.values()]])),
        data: { team: data.team, projects: data.projects, people: data.people, labels: data.labels },
    }), 1500);
}

tell.landed = (kind, on) => {
    if (kind === 'answer') refresh('needs');
    else if (kind === 'sprint') refresh('sprints', 'issues');
    else if (kind === 'tie') later(`ties${on}`, () => loadTies(on));
    else later(`decided${on}`, async () => { const asked = changes.ask(), i = await kinds.issue.read!(on); if (i) changes.take('issue', i, asked); await load.needs(); await loadThread(on); });
};
