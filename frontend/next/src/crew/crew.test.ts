// @vitest-environment jsdom
import { expect, it } from 'vitest';
import type { Line } from '../desk.ts';
import type { Comment, Issue, Person } from '../types.ts';
import '../commands.tsx';
import { say } from '../going/going.tsx';
import { around, gaps, left, lookAt } from '../going/look.ts';
import { byStanding, byCrew, byPart, standings, type Floor, type World } from './stand.ts';

const T = Date.parse('2030-03-06T12:00:00Z'), ago = (h: number) => new Date(T - h * 36e5).toISOString();
const issue = (o: Partial<Issue>): Issue => ({ id: 'i', project_id: 'p', identifier: 'APP-1', number: 1, title: 'A thing', description: null, status: 'todo', priority: 'medium', issue_type: 'task', estimate: null, assignee_id: null, creator_id: 'ada', creator_name: 'Ada', sprint_id: null, parent_id: null, labels: [], created_at: ago(200), updated_at: ago(5), completed_at: null, ...o });
const bot = (id: string, asleep = false) => ({ user_id: id, name: id, is_agent: true, asleep }) as unknown as Person;
const world = (o: Partial<Omit<World, 'floor'>> & { floor?: Partial<Floor>; list?: Issue[] }): World => ({ comments: new Map(), needs: [], now: T, ...o, people: [...(o.people ?? [bot('wren'), bot('moss')])].values(), /* as the app hands them over: to be read once */ issues: new Map((o.list ?? []).map((i) => [i.id, i])), floor: { seen: new Map(), owners: [], crews: [], ranOut: [], ...o.floor } });
const seen = (h: number) => new Map([['wren', { user_id: 'wren', seen_at: ago(h), kind: 'project', issue_id: null, issue_identifier: null }]]);
const is = (w: World) => standings(w).get('wren')!.is;

it('rests whoever has nothing on, asleep or not', () => {
    expect(is(world({}))).toBe('rests');
    expect(standings(world({ people: [bot('wren', true)] })).get('wren')!.hears).toBe('asleep');
    expect(standings(world({ floor: { seen: seen(0.01) } })).get('wren')!.hears).toBe('now');
});
it('says stopped only where a claim ran out and nobody has gone on with it', () => {
    const left = issue({ assignee_id: 'wren' }), ranOut = [{ issue_id: 'i', at: ago(3) }];
    expect(is(world({ list: [left], floor: { ranOut } }))).toBe('stopped');
    expect(is(world({ list: [left], floor: { ranOut, seen: seen(1) } }))).toBe('rests'); // they've been back since
    expect(is(world({ list: [{ ...left, assignee_id: 'moss' }], floor: { ranOut } }))).toBe('rests');
    expect(is(world({ list: [{ ...left, status: 'done' }], floor: { ranOut } }))).toBe('rests');
    expect(is(world({ list: [left] }))).toBe('rests'); // only given to them, never begun
});
it('puts waiting on you before whatever else they do', () => {
    const on = issue({ status: 'in_progress', assignee_id: 'wren' }), ask = issue({ id: 'q' });
    expect(is(world({ list: [on] }))).toBe('works');
    expect(is(world({ list: [on, ask], needs: [{ id: 'q', who: 'wren', issue: ask, at: ago(1), kind: 'question' } as Line] }))).toBe('asks');
});
it('has a place for everybody, with crews and without', () => {
    const w = world({ floor: { crews: [{ id: 'c', name: 'night-watch', page: null, people: [{ user_id: 'wren', asleep: false }] }], owners: [{ user_id: 'moss', project_id: 'p', project_key: 'APP', rule: null, builds: [], reviews: [], asleep: false }] } }), all = standings(w);
    expect(byCrew(all, w.floor).map((g) => g.people.map((p) => p.id))).toEqual([['wren'], ['moss']]);
    expect(byPart(all, w.floor, [{ id: 'p', name: 'App' }]).map((g) => g.people.map((p) => p.id))).toEqual([['moss'], ['wren']]);
});

const isAgent = (id: string | null) => id === 'wren', look = (issues: Issue[], span: 'day' | 'week' | 'month' = 'week', adopted = new Set<string>()) => lookAt({ issues, isAgent, adopted, now: T }, 'p', span);
const goal = issue({ id: 'mine', issue_type: 'epic', status: 'in_progress' }), theirs = issue({ id: 'theirs', issue_type: 'epic', creator_id: 'wren', status: 'in_progress' });
const done = (id: string, h: number, points: number, o: Partial<Issue> = {}) => issue({ id, status: 'done', completed_at: ago(h), estimate: points, creator_id: 'wren', ...o });
it('counts what serves your epic as asked for, whoever filed it, and points rather than tickets', () => {
    const l = look([goal, theirs, done('a', 5, 2, { parent_id: 'mine' }), done('b', 6, 5, { parent_id: 'theirs' }), done('c', 7, 1, { creator_id: 'ada' })]);
    expect([l.verdict, l.share]).toEqual(['drift', 3 / 8]);
    expect(look([theirs, done('b', 6, 5, { parent_id: 'theirs' })], 'week', new Set(['theirs'])).verdict).toBe('yours');
});
it('is quiet over a day nothing was finished in, and shows the week around it', () => {
    const all = [goal, done('a', 50, 2, { parent_id: 'mine' })], l = look(all, 'day');
    expect([l.verdict, l.last?.id]).toEqual(['quiet', 'a']);
    expect(around(l, (s) => look(all, s)).span).toBe('week');
    expect(around(look([goal]), (s) => look([goal], s)).verdict).toBe('quiet');
});
it('says nobody has started only what nobody ever has', () => {
    const todo = issue({ id: 't', parent_id: 'mine' });
    expect(look([goal, todo]).waiting.map((p) => p.id)).toEqual(['mine']);
    expect(look([goal, todo, done('old', 900, 3, { parent_id: 'mine' })]).waiting).toEqual([]);
});
it('knows work of theirs that has been put down', () => {
    const at = (status: Issue['status']) => look([theirs, done('b', 6, 5, { parent_id: 'theirs' }), issue({ id: 't', parent_id: 'theirs', creator_id: 'wren', status })]).pieces.map(left);
    expect([at('todo'), at('in_progress'), at('backlog')]).toEqual([[false], [false], [true]]);
});
it('says work has stopped before it says how well it went, over any span', () => {
    const old = [goal, done('a', 60, 5, { parent_id: 'mine' }), done('b', 61, 1)], head = (i: Issue[], span: 'day' | 'week' | 'month', idle: boolean) => { const l = look(i, span); return say(l, 'App', idle, around(l, (s) => look(i, s)), ['Wren']); };
    for (const span of ['day', 'week', 'month'] as const) {
        expect(head(old, span, true).head).toMatch(/^Stopped for /);
        expect(head(old, span, false).head).toMatch(/^Nothing finished for /);
        expect(head(old, span, true).more).toContain('Wren is waiting on you.');
        expect(head(old, span, true).more).toContain('5 of 6 points');
    }
    expect(head([goal, done('a', 3, 5, { parent_id: 'mine' })], 'day', false).head).toBe('Going well, and all of it is what you asked for');
    expect(head([goal, done('a', 3, 5, { parent_id: 'mine' }), done('b', 3, 1)], 'day', false).head).toBe('Going well, and mostly what you asked for');
    expect(head([goal, done('a', 3, 1, { parent_id: 'mine' }), done('b', 3, 5)], 'day', false)).toMatchObject({ head: expect.stringMatching(/^Drifting/), more: expect.stringMatching(/^Only 1 of 6 points/) });
    const loose = [goal, done('a', 3, 2, { parent_id: 'mine' }), done('c', 3, 5, { creator_id: 'ada' })];
    expect(head(loose, 'day', false).more).toContain('mostly one-off things.');
    expect(head([goal], 'week', true).head).toBe('Nothing has been finished yet');
});
it('names what is urgent and nobody has, whatever else goes well', () => {
    const all = [goal, done('a', 3, 5, { parent_id: 'mine' }), issue({ id: 'u', priority: 'urgent' }), issue({ id: 'v', priority: 'urgent', assignee_id: 'wren' }), issue({ id: 'w', priority: 'urgent', status: 'done' })], l = look(all, 'day');
    expect(l.urgent.map((i) => i.id)).toEqual(['u']);
    expect(say(l, 'App', false).head).toBe('Going well, except something urgent has nobody on it');
});
it('marks only a gap long enough to wonder about', () => {
    const l = look([done('a', 160, 1), done('b', 80, 1), done('c', 60, 1), done('d', 2, 1)]), long = gaps(l);
    expect(long).toHaveLength(2);
    for (const [from, to] of long) expect(to - from).toBeGreaterThanOrEqual(42 * 36e5);
});
it('counts everything one of them wants from you', () => {
    const a = issue({ id: 'q' }), b = issue({ id: 'r' }), line = (i: Issue, h: number) => ({ id: i.id, who: 'wren', issue: i, at: ago(h), kind: 'question' }) as Line;
    expect(standings(world({ list: [a, b], needs: [line(a, 1), line(b, 4)] })).get('wren')).toMatchObject({ is: 'asks', wants: 2, issue: { id: 'r' } });
});
it('counts what they ask you in a room, and has somewhere to answer it', () => {
    const a = issue({ id: 'q' }), room = { id: 'd', who: 'wren', paper: 'd', at: ago(1), kind: 'question' } as Line, on = { id: 'q', who: 'wren', issue: a, at: ago(4), kind: 'question' } as Line;
    expect(standings(world({ list: [a], needs: [room, on] })).get('wren')).toMatchObject({ is: 'asks', wants: 2, issue: { id: 'q' } });
    const only = standings(world({ needs: [room] })).get('wren')!;
    expect(only).toMatchObject({ is: 'asks', wants: 1, ask: { paper: 'd' } }); expect(only.issue).toBeUndefined();
});
it('says who has your answer, until they start on it', () => {
    const said = (author_id: string, h: number) => ({ id: `${author_id}${h}`, issue_id: 'i', author_id, author_name: null, content: 'x', created_at: ago(h) }) as Comment;
    const at = (o: Partial<Issue>, ...list: Comment[]) => is(world({ list: [issue({ assignee_id: 'wren', ...o })], comments: new Map([['i', list]]) }));
    expect(at({}, said('wren', 6), said('ada', 1))).toBe('told');
    expect(at({ status: 'in_progress' }, said('wren', 6), said('ada', 1))).toBe('works');
    expect(at({}, said('ada', 6), said('wren', 1))).toBe('rests');
    expect(at({}, said('wren', 200), said('ada', 100))).toBe('rests');
});
it('counts things, and says only who filed them, where there are no epics and no budget', () => {
    const at = (h: number) => new Date(T - h * 36e5).toISOString(), did = (id: string, creator_id: string) => issue({ id, status: 'done', creator_id, estimate: id === 'a' ? 8 : null, completed_at: at(3), updated_at: at(3) });
    const l = lookAt({ issues: [did('a', 'ada'), did('b', 'wren'), did('c', 'wren')], isAgent, adopted: new Set(), now: T, sized: false }, 'p', 'week'), words = say(l, 'App', false);
    expect(words.head).toBe('3 things finished in the last 7 days');
    expect(words.more).toBe('You filed 1 of them, and agents filed 2.');
});
it('needs no headings for a few people, and goes by how they stand for many', () => {
    const crowd = (n: number) => byStanding(new Map(Array.from({ length: n }, (_, k) => [`${k}`, { id: `${k}`, name: `Bot ${k}`, hears: 'now', is: k % 2 ? 'rests' : 'works', at: ago(k) } as const])));
    expect(crowd(2).map((g) => g.name)).toEqual(['']);
    expect(crowd(30).map((g) => [g.name, g.people.length])).toEqual([['At work', 15], ['Resting', 15]]);
});
it('knows somebody is at work while they wait on you for something else', () => {
    const on = issue({ id: 'other', status: 'in_progress', assignee_id: 'wren' }), s = standings(world({ list: [issue({}), on], needs: [{ who: 'wren', issue: issue({}), kind: 'ask', at: ago(2), part: 'needs' } as unknown as World['needs'][number]] })).get('wren')!;
    expect([s.is, s.on?.id]).toEqual(['asks', 'other']);
});
