import { describe, expect, it } from 'vitest';
import { askedFor, asks, desk, reportOn, type Line, type World } from './desk.ts';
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
        issues: new Map(issues.map((i) => [i.id, i])), sprints: [], approvals: new Map(), waiting: x.approvals ?? new Map(), inbox: [], since: h(24), heard: '', away: new Set(), ...x, comments };
};
const approval = (requested_by_name: string, x: Partial<Approval> = {}): Approval => ({ ritual_id: 'r', ritual_name: 'review', ritual_prompt: '', trigger: 'ticket_close', approval_mode: 'review', requested_by_name, requested_at: h(2), attestation_note: null, rejected_at: null, ...x });
/** What putting these lines away leaves behind. */
const away = (...lines: Line[]) => new Set(lines.flatMap((l) => l.asides ?? []));
const at = (w: World, id: string) => desk(w).find((l) => l.id === id);

describe('what needs you', () => {
    it('takes approvals, questions and what was sent back, and leaves an agent who tells you something to be looked at', () => {
        const [a, b, c, d] = [issue(), issue(), issue(), issue()];
        const w = world([a, b, c, d], { approvals: new Map([[a.id, [approval('Wren')]]]), inbox: [entry('review_requested', a), entry('mention', b, '@ada is this safe?'), entry('mention', c, 'done, cc @ada'), entry('gate_rejected', d, 'no tests')] });
        expect(desk(w).filter((l) => l.part === 'needs').map((l) => l.kind).sort()).toEqual(['approve', 'back', 'question']);
        expect(at(w, c.id)).toMatchObject({ part: 'look', kind: 'told', words: { text: 'done, cc @ada', asks: false } });
    });
    it('hears a request without a question mark, and one cut short', () => {
        for (const text of ['@ada I am blocked. I need your decision on the schema.', 'Really?!', 'Is it `a.b`?', 'x'.repeat(4000), 'Your call.']) expect(asks(text)).toBe(true);
        for (const text of ['done, cc @ada', 'see https://a.test/?q=1', 'now uses `a?.b`', '', null]) expect(asks(text)).toBe(false);
        const i = issue();
        expect(at(world([i], { inbox: [entry('mention', i, '@ada I am blocked on the schema.')] }), i.id)!.part).toBe('needs');
    });
    it('never says you can skip a mention you haven’t answered, or a kind of notice it doesn’t know', () => {
        const all = [issue(), issue(), issue()], w = world(all, { inbox: [...all.map((i) => entry('mention', i, 'done, cc @ada')), entry('agent_status', null, 'A connection was revoked'), entry('something_new', null, 'x')] });
        expect(desk(w).map((l) => [l.part, l.kind]).sort()).toEqual([['look', 'notice'], ['look', 'notice'], ['look', 'told']]);
        expect(at(w, 'told')!.said!.map((x) => x.issue.id).sort()).toEqual(all.map((i) => i.id).sort());
        expect(at(w, 'told')!.entries).toHaveLength(3);
    });
    it('skips what was handed over and is closed, answered, or settled', () => {
        const [a, b, c] = [issue({ status: 'done', assignee_id: 'ada', completed_at: h(99) }), issue(), issue()];
        const w = world([a, b, c], { inbox: [entry('assignment', a), entry('mention', b, 'which?'), entry('review_requested', c)], comments: [said(b, 'ada', 'The first.')] });
        expect(desk(w).map((l) => l.kind)).toEqual(['skip']);
        expect(at(w, 'skip')!.entries).toHaveLength(3);
    });
    it('has an approval whether or not there was ever a notice of it, and names who asks', () => {
        const i = issue({ assignee_id: 'bob' }), w = (x: Partial<Approval>) => world([i], { approvals: new Map([[i.id, [approval('Rook', x)]]]) });
        for (const mode of ['gate', 'review'] as const) expect(at(w({ approval_mode: mode }), i.id)).toMatchObject({ kind: 'approve', who: 'rook', line: 'Rook is stopped until you decide' });
    });
    it('has nothing for somebody who may not approve, and doesn’t call the one who waits quiet', () => {
        const i = issue({ status: 'in_progress', assignee_id: 'wren', updated_at: h(9) });
        expect(desk(world([i], { waiting: new Map([[i.id, [approval('Wren')]]]) }))).toEqual([]);
        expect(desk(world([i]))).toMatchObject([{ kind: 'quiet' }]);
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
        const [a, b] = [issue(), issue()], w = world([a, b, issue({ status: 'in_progress', assignee_id: 'rook' })], { approvals: new Map([[a.id, [approval('Rook', { requested_at: h(9) })]], [b.id, [approval('Wren')]]]) });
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
    it('counts an agent as stopped while the ticket it asks about is still under way', () => {
        const i = issue({ status: 'in_progress', assignee_id: 'wren' }), approvals = new Map([[i.id, [approval('Wren')]]]);
        expect(at(world([i], { approvals }), i.id)!.line).toBe('Wren is stopped until you decide');
        expect(at(world([{ ...i, claim_pending_review: true }], { approvals }), i.id)!.line).toBe('Wren asks for your approval');
    });
    it('takes the last word on your ticket for a question only if it is one, and for you', () => {
        const i = issue({ assignee_id: 'ada', status: 'in_progress' }), part = (text: string) => at(world([i], { comments: [said(i, 'bob', text)] }), i.id)!.part;
        expect(part('Which one?')).toBe('needs'); expect(part('Nice work.')).toBe('yours');
        expect(part('@bob can you review?')).toBe('yours'); expect(part('@bob @ada can you review?')).toBe('needs');
        const given = [entry('assignment', i, '', { source_user_id: 'bob', created_at: h(1) })];
        expect(at(world([i], { inbox: given, comments: [said(i, 'bob', 'Nice work on the last one', h(900))] }), i.id)!.part).toBe('yours');
        expect(at(world([i], { inbox: given, comments: [said(i, 'bob', 'It is about the export.', h(1.1))] }), i.id)).toMatchObject({ part: 'needs', words: { asks: false } });
    });
    it('drops a question you put away to your own work, until something else is said', () => {
        const i = issue({ assignee_id: 'ada', status: 'in_progress' }), first = said(i, 'wren', 'Which one?', h(2)), inbox = [entry('mention', i, 'Which one?')], w = world([i], { inbox, comments: [first] });
        const gone = away(at(w, i.id)!);
        expect(at(world([i], { away: gone, comments: [first] }), i.id)!.part).toBe('yours');
        expect(at(world([i], { away: gone, comments: [first, said(i, 'wren', 'And this one?')] }), i.id)!.part).toBe('needs');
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
        expect(at(w({ limbo: true }), 'limbo:s')).toMatchObject({ part: 'look', title: 'Eng is between sprints' });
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
    it('is an agent gone quiet on everything it has, and said so once', () => {
        const i = quiet({ updated_at: h(5) });
        expect(desk(world([i, quiet()]))).toMatchObject([{ kind: 'quiet', id: i.id, who: 'wren', line: 'Nothing from Wren for 5 hours, with 1 more under way' }]);
        expect(desk(world([i, quiet({ updated_at: h(1) })]))).toEqual([]);
        expect(desk(world([quiet({ assignee_id: 'bob' })]))).toEqual([]);
    });
    it('counts what the agent did anywhere, and not what others said to it', () => {
        const i = quiet(), other = issue();
        expect(desk(world([i], { comments: [said(i, 'wren', 'still at it')] }))).toEqual([]);
        expect(desk(world([i, other], { comments: [said(other, 'wren', 'hello')] }))).toEqual([]);
        expect(desk(world([i, issue({ assignee_id: 'wren', status: 'done', completed_at: h(90), updated_at: h(1) })]))).toEqual([]);
        expect(desk(world([i, issue({ creator_id: 'wren', created_at: h(1) })]))).toEqual([]);
        expect(desk(world([i], { comments: [said(i, 'ada', 'are you there')] }))).toMatchObject([{ kind: 'quiet' }]);
    });
    it('says nothing of quiet where it couldn’t have heard', () => {
        const i = quiet({ updated_at: h(30) });
        expect(desk(world([i], { heard: h(1) }))).toEqual([]);
        expect(desk(world([i], { heard: h(12) }))[0].line).toBe('Nothing from Wren for over 12 hours');
    });
    it('knows an agent that has left the roster', () => {
        const i = quiet({ assignee_id: 'finch', assignee: { id: 'finch', name: 'Finch', is_agent: true } });
        expect(desk(world([i]))[0].line).toBe('Nothing from Finch for 6 hours');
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
    it('puts urgent tickets away one by one: taking one brings none back, and dropping it does', () => {
        const u = [1, 2, 3].map(() => issue({ priority: 'urgent' })), gone = away(...desk(world(u)));
        expect(desk(world(u, { away: gone }))).toEqual([]);
        expect(desk(world([{ ...u[0], assignee_id: 'bob' }, u[1], u[2]], { away: gone }))).toEqual([]);
        expect(desk(world([{ ...u[0], updated_at: h(0.5) }, u[1], u[2]], { away: gone }))).toMatchObject([{ kind: 'nobody', id: u[0].id }]);
    });
    it('comes back once something has changed', () => {
        const i = quiet(), gone = away(...desk(world([i])));
        expect(desk(world([i], { away: gone }))).toEqual([]);
        expect(desk(world([{ ...i, updated_at: h(5) }], { away: gone }))).toHaveLength(1);
        const told = entry('children_closed', i);
        expect(desk(world([{ ...i, assignee_id: 'bob' }], { inbox: [told] }))).toMatchObject([{ part: 'look', kind: 'notice' }]);
    });
});

describe('drift', () => {
    const mine = issue({ issue_type: 'epic', status: 'backlog' }), theirs = issue({ issue_type: 'epic', status: 'backlog', creator_id: 'wren' });
    const done = (creator_id: string | null, parent_id: string | null, x: Partial<Issue> = {}) => issue({ status: 'done', completed_at: h(3), creator_id, parent_id, ...x });
    it('counts work as asked for when a person filed it or its epic', () => {
        const all = [done('ada', null), done('wren', mine.id), done(null, null), done('wren', theirs.id), done('wren', null)], w = world([mine, theirs, ...all]);
        expect(all.map((i) => askedFor(w, i))).toEqual([true, true, true, false, false]);
        expect(askedFor(w, { ...all[0], creator_id: 'finch', creator: { id: 'finch', name: 'Finch', is_agent: true } })).toBe(false);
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
    it('is told even if you put the project’s report away before', () => {
        const three = [1, 2, 3].map(() => done('wren', null)), gone = away(...desk(world(three)));
        expect(desk(world(three, { away: gone }))).toEqual([]);
        expect(desk(world([...three, done('wren', null)], { away: gone }))).toMatchObject([{ kind: 'drift' }]);
    });
    it('counts what was finished for each goal', () => {
        const w = world([mine, done('wren', mine.id), done('ada', mine.id), issue({ status: 'in_progress', assignee_id: 'bob', parent_id: mine.id })]), goal = at(w, 'project:p')!.sections![0];
        expect([goal.name, goal.note!(goal.issues[0])]).toEqual(['What you asked for', '2 finished, 1 under way']);
    });
    it('brings back only new tickets that are new', () => {
        const x = { status: 'backlog', priority: 'no_priority', creator_id: 'wren' } as const, [a, b] = [issue({ ...x, created_at: h(3) }), issue({ ...x, created_at: h(2) })], gone = away(...desk(world([a, b])));
        expect(desk(world([a, { ...b, priority: 'low' }], { away: gone }))).toEqual([]);
        expect(at(world([a, b, issue({ ...x, created_at: h(1) })], { away: gone }), 'sort:p')!.title).toBe('1 new ticket to place');
    });
    it('ends with what you can skip', () => {
        const i = issue(), w = world([i, done('ada', null), issue({ status: 'backlog', priority: 'no_priority', creator_id: 'wren', created_at: h(1) })], { inbox: [entry('assignment', i)] });
        expect(desk(w).at(-1)!.kind).toBe('skip');
    });
});
