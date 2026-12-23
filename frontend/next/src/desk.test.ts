import { describe, expect, it } from 'vitest';
import { askedFor, desk, reportOn, type World } from './desk.ts';
import type { Approval, Comment, Entry, Issue, Person, Sprint } from './types.ts';

const h = (n: number) => new Date(Date.now() - n * 3600e3).toISOString();
let n = 0;
const issue = (x: Partial<Issue> = {}): Issue => ({ id: `i${++n}`, project_id: 'p', identifier: `ENG-${n}`, number: n, title: `t${n}`, description: null, status: 'todo', priority: 'medium', issue_type: 'task', estimate: 1, assignee_id: null, creator_id: 'ada', creator_name: 'Ada', sprint_id: null, parent_id: null, completed_at: null, created_at: h(50), updated_at: h(1), labels: [], ...x });
const entry = (kind: string, i: Issue | null, body = '', x: Partial<Entry> = {}): Entry => ({ id: `e${++n}`, kind, issue_id: i?.id ?? null, ritual_id: null, ritual_name: null, source_user_id: 'wren', source_user_name: 'Wren', title: kind, body, created_at: h(2), read_at: null, archived_at: null, state: 'open', ...x });
const said = (i: Issue, author_id: string, content: string, at = h(1)): Comment => ({ id: `c${++n}`, issue_id: i.id, author_id, author_name: null, content, created_at: at });
const person = (id: string, is_agent: boolean): [string, Person] => [id, { user_id: id, name: id[0].toUpperCase() + id.slice(1), mention_handle: id, is_agent, role: is_agent ? null : 'owner', owner_name: null, avatar_url: null }];
const world = (issues: Issue[], x: Partial<Omit<World, 'comments'>> & { comments?: Comment[] } = {}): World => {
    const comments = new Map<string, Comment[]>();
    for (const c of x.comments ?? []) comments.set(c.issue_id, [...(comments.get(c.issue_id) ?? []), c]);
    return { me: 'ada', projects: [{ id: 'p', key: 'ENG', name: 'Eng', color: '' }], people: new Map([person('ada', false), person('bob', false), person('wren', true), person('rook', true)]),
        issues: new Map(issues.map((i) => [i.id, i])), sprints: [], approvals: new Map(), inbox: [], since: h(24), away: new Set(), ...x, comments };
};
const approval = {} as Approval;
const at = (w: World, id: string) => desk(w).find((l) => l.id === id);

describe('what needs you', () => {
    it('takes approvals, questions and what was sent back, and leaves out an agent telling you something', () => {
        const [a, b, c, d] = [issue(), issue(), issue(), issue()];
        const w = world([a, b, c, d], { approvals: new Map([[a.id, [approval]]]), inbox: [entry('review_requested', a), entry('mention', b, '@ada is this safe?'), entry('mention', c, 'done, cc @ada'), entry('gate_rejected', d, 'no tests')] });
        expect(desk(w).filter((l) => l.part === 'needs').map((l) => l.kind).sort()).toEqual(['approve', 'back', 'question']);
        expect(at(w, 'skip')!.entries.map((e) => e.issue_id)).toEqual([c.id]);
    });
    it('takes a person who mentions you at their word, question mark or not', () => {
        const i = issue();
        expect(at(world([i], { inbox: [entry('mention', i, '@ada please look before Friday', { source_user_id: 'bob' })] }), i.id)!.part).toBe('needs');
    });
    it('no longer has an approval somebody else has given', () => {
        const i = issue();
        expect(desk(world([i], { inbox: [entry('review_requested', i)] })).filter((l) => l.part === 'needs')).toEqual([]);
    });
    it('puts whoever has nothing else to do before the longest wait', () => {
        const [a, b] = [issue(), issue()], w = world([a, b, issue({ status: 'in_progress', assignee_id: 'rook' })], { approvals: new Map([[a.id, [approval]], [b.id, [approval]]]),
            inbox: [entry('review_requested', a, '', { source_user_id: 'rook', created_at: h(9) }), entry('review_requested', b, '', { created_at: h(1) })] });
        const needs = desk(w).filter((l) => l.part === 'needs');
        expect(needs.map((l) => l.id)).toEqual([b.id, a.id]);
        expect(needs[0].line).toBe('Wren is stopped until you decide');
        expect(needs[1].line).toBe('Rook asks for your approval');
    });
    it('is one line for a ticket, however much happened on it', () => {
        const i = issue({ assignee_id: 'ada', status: 'in_progress' });
        const w = world([i], { inbox: [entry('assignment', i), entry('mention', i, 'which one?'), entry('mention', i, 'cc @ada')] });
        expect(desk(w).filter((l) => l.issue?.id === i.id)).toHaveLength(1);
        expect(at(w, i.id)!.entries).toHaveLength(3);
    });
    it('reads a ticket somebody gave you as a question until you have answered', () => {
        const i = issue({ assignee_id: 'ada' }), inbox = [entry('assignment', i)];
        expect(at(world([i], { inbox, comments: [said(i, 'wren', 'Your call.', h(2))] }), i.id)).toMatchObject({ part: 'needs', kind: 'question', who: 'wren' });
        expect(at(world([i], { inbox, comments: [said(i, 'wren', 'Which one?', h(2)), said(i, 'ada', 'The first.')] }), i.id)!.part).toBe('yours');
    });
    it('is done with a mention once you have written back', () => {
        const i = issue(), inbox = [entry('mention', i, 'which one?')];
        expect(desk(world([i], { inbox, comments: [said(i, 'ada', 'The first.')] })).filter((l) => l.part === 'needs')).toEqual([]);
    });
    it('says so when a spent sprint has stopped a project, before anything else', () => {
        const i = issue(), s: Sprint = { id: 's', project_id: 'p', name: 'Sprint 1', status: 'active', budget: 10, points_spent: 11, limbo: false, activated_at: h(1) };
        const w = (x: Partial<Sprint>) => world([i], { sprints: [{ ...s, ...x }], inbox: [entry('mention', i, 'which?')] });
        expect(desk(w({}))[0].kind).toBe('stopped');
        for (const x of [{ points_spent: 10 }, { budget: null }, { limbo: true }, { closing: true }]) expect(desk(w(x))[0].kind).toBe('question');
    });
    it('shows a notice about something that isn’t a ticket here', () => {
        const e = entry('sprint_ritual', null, 'Say how it went');
        expect(desk(world([], { inbox: [e] }))[0]).toMatchObject({ id: e.id, part: 'needs', line: 'Say how it went' });
    });
});

describe('what is in your hands', () => {
    it('is what you are on, were given, or have in this sprint, and not everything with your name on it', () => {
        const s: Sprint = { id: 's', project_id: 'p', name: 'Sprint 1', status: 'active', budget: null, points_spent: 0, limbo: false, activated_at: h(1) }, mine = { assignee_id: 'ada' };
        const [on, given, next, some, over] = [issue({ ...mine, status: 'in_progress' }), issue(mine), issue({ ...mine, sprint_id: 's' }), issue(mine), issue({ ...mine, status: 'done', completed_at: h(90) })];
        expect(desk(world([some, next, given, on, over], { sprints: [s], inbox: [entry('assignment', given)] })).map((l) => l.id)).toEqual([on.id, given.id, next.id]);
    });
});

describe('what is worth a look', () => {
    const quiet = (x: Partial<Issue> = {}) => issue({ status: 'in_progress', assignee_id: 'wren', updated_at: h(6), ...x });
    it('is an agent gone quiet on everything it has', () => {
        const i = quiet({ updated_at: h(5) });
        expect(desk(world([i, quiet()]))).toMatchObject([{ kind: 'quiet', id: i.id, who: 'wren' }]);
        expect(desk(world([i, quiet({ updated_at: h(1) })]))).toEqual([]);
        expect(desk(world([i], { comments: [said(i, 'wren', 'still at it')] }))).toEqual([]);
        expect(desk(world([quiet({ assignee_id: 'bob' })]))).toEqual([]);
    });
    it('is not an agent who waits for you', () => {
        const a = issue(), w = world([quiet(), a], { inbox: [entry('mention', a, 'which one?')] });
        expect(desk(w).map((l) => l.kind)).toEqual(['question']);
    });
    it('is urgent work that nobody has, in one line', () => {
        const u = () => issue({ priority: 'urgent' });
        expect(desk(world([u(), issue({ priority: 'urgent', created_at: h(2) }), issue({ priority: 'urgent', creator_id: 'wren' })]))).toHaveLength(1);
        expect(desk(world([u(), u(), u()]))).toMatchObject([{ kind: 'nobody', title: '3 urgent tickets have nobody' }]);
    });
    it('comes back once something has changed', () => {
        const i = quiet(), [l] = desk(world([i])), away = new Set([`${l.id} ${l.stamp}`]);
        expect(desk(world([i], { away }))).toEqual([]);
        expect(desk(world([{ ...i, updated_at: h(5) }], { away }))).toHaveLength(1);
    });
});

describe('drift', () => {
    const mine = issue({ issue_type: 'epic', status: 'backlog' }), theirs = issue({ issue_type: 'epic', status: 'backlog', creator_id: 'wren' });
    const done = (creator_id: string | null, parent_id: string | null, x: Partial<Issue> = {}) => issue({ status: 'done', completed_at: h(3), creator_id, parent_id, ...x });
    it('counts work as asked for when a person filed it or its epic', () => {
        const all = [done('ada', null), done('wren', mine.id), done(null, null), done('wren', theirs.id), done('wren', null)], w = world([mine, theirs, ...all]);
        expect(all.map((i) => askedFor(w, i))).toEqual([true, true, true, false, false]);
    });
    it('is raised when most finished work was not asked for, and not for old work', () => {
        const four = [done('ada', null), ...[1, 2, 3].map(() => done('wren', theirs.id))], w = world([mine, theirs, ...four, done('wren', null, { completed_at: h(90) })]);
        expect(reportOn(w, 'p')).toMatchObject({ drifting: true, asked: [{ id: four[0].id }] });
        expect(desk(w)).toMatchObject([{ kind: 'drift', part: 'look', line: '3 of 4 finished tickets were not asked for' }]);
        expect(desk(world([mine, theirs, ...four.slice(0, 3)]))).toMatchObject([{ kind: 'project', part: 'rest' }]);
    });
    it('tells of new tickets others filed, until they are placed', () => {
        const x = { status: 'backlog', priority: 'no_priority', created_at: h(2) } as const;
        expect(desk(world([issue({ ...x, creator_id: 'wren' }), issue(x), issue({ ...x, creator_id: 'wren', priority: 'low' })]))).toMatchObject([{ kind: 'new', title: '1 new ticket to place' }]);
    });
});
