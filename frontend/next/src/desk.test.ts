// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { desk, reportOn, wasAskedFor } from './desk';
import type { Entry, Issue, Person } from './api';
import type { State } from './store';

const h = (n: number) => new Date(Date.now() - n * 3600e3).toISOString();
const ada = { id: 'ada', name: 'Ada', is_agent: false }, wren = { id: 'wren', name: 'Wren', is_agent: true }, rook = { id: 'rook', name: 'Rook', is_agent: true };
let n = 0;
const issue = (x: Partial<Issue> = {}): Issue => ({ id: `i${++n}`, project_id: 'p', identifier: `ENG-${n}`, number: n, title: 't', description: null, status: 'todo', priority: 'medium', issue_type: 'task', estimate: 1, assignee_id: null, creator_id: 'ada', creator_name: 'Ada', creator: ada, sprint_id: null, parent_id: null, completed_at: null, created_at: h(50), updated_at: h(1), labels: [], ...x });
const entry = (kind: string, i: Issue, body: string, x: Partial<Entry> = {}): Entry => ({ id: `e${++n}`, kind, project_id: 'p', issue_id: i.id, issue_identifier: i.identifier, ritual_name: null, source_user_id: 'wren', source_user_name: 'Wren', title: '', body, created_at: h(2), read_at: null, state: 'open', actions: kind === 'review_requested' ? [{ kind: 'approve', path: '', note: 'optional' }] : [], ...x });
const person = (p: typeof ada): [string, Person] => [p.id, { user_id: p.id, name: p.name, tagline: null, mention_handle: p.id, is_agent: p.is_agent, kind: null, asleep: false }];
const world = (issues: Issue[], x: Partial<State> = {}) => ({ me: 'ada', projects: [{ id: 'p', name: 'Eng', key: 'ENG', color: '', issue_count: 0 }], people: new Map([ada, wren, rook].map(person)), issues: new Map(issues.map((i) => [i.id, i])), inbox: [], sprints: new Map(), blocked: new Set(), activity: [], comments: new Map(), gone: new Set(), put: {}, since: h(24), ...x }) as unknown as State;

describe('what needs you', () => {
  it('takes approvals and questions, and leaves out mentions that ask nothing', () => {
    const [a, b, c] = [issue(), issue(), issue()];
    const d = desk(world([a, b, c], { inbox: [entry('review_requested', a, 'done'), entry('mention', b, '@ada is this safe?'), entry('mention', c, 'done, cc @ada')] }));
    expect(d.needs.map((x) => x.kind).sort()).toEqual(['approve', 'question']);
    expect(d.happened.find((x) => x.kind === 'skip')).toMatchObject({ entries: [{ issue_id: c.id }] });
  });
  it('puts whoever has nothing else to do before the longest wait', () => {
    const [a, b] = [issue(), issue()], busy = issue({ status: 'in_progress', assignee_id: 'rook' });
    const d = desk(world([a, b, busy], { inbox: [entry('review_requested', a, '', { source_user_id: 'rook', created_at: h(9) }), entry('review_requested', b, '', { created_at: h(1) })] }));
    expect(d.needs.map((x) => 'issue' in x && x.issue.id)).toEqual([b.id, a.id]);
  });
  it('reads a ticket in your hands as a question until you have answered', () => {
    const i = issue({ assignee_id: 'ada' }), say = (author_id: string) => ({ id: author_id, issue_id: i.id, author_id, author_name: '', content: 'Which one?', created_at: h(1) });
    expect(desk(world([i], { comments: new Map([[i.id, [say('wren')]]]) })).needs[0].kind).toBe('question');
    expect(desk(world([i], { comments: new Map([[i.id, [say('wren'), say('ada')]]]) })).needs[0].kind).toBe('todo');
  });
  it('says so when a spent sprint has stopped a project, before anything else', () => {
    const i = issue(), sprint = { id: 's', project_id: 'p', name: 'Sprint 1', status: 'active', activated_at: h(1), budget: 10, points_spent: 11, limbo: false };
    expect(desk(world([i], { sprints: new Map([['p', sprint]]), inbox: [entry('review_requested', i, '')] })).needs[0].kind).toBe('sprint');
  });
});

describe('drift', () => {
  const mine = issue({ issue_type: 'epic' }), theirs = issue({ issue_type: 'epic', creator: wren, creator_id: 'wren' });
  const done = (creator: typeof ada, parent_id: string | null) => issue({ status: 'done', completed_at: h(3), creator, creator_id: creator.id, parent_id });
  it('counts work as asked for when a person filed it or its epic', () => {
    const [a, b, c, d] = [done(ada, null), done(wren, mine.id), done(wren, theirs.id), done(wren, null)], s = world([mine, theirs, a, b, c, d]);
    expect([a, b, c, d].map((i) => wasAskedFor(s, i))).toEqual([true, true, false, false]);
  });
  it('is raised when most finished work was not asked for, and not for old work', () => {
    const all = [mine, theirs, done(ada, null), ...[1, 2, 3].map(() => done(wren, theirs.id)), issue({ status: 'done', completed_at: h(90) })], s = world(all);
    expect(reportOn(s, 'p', s.since).finished).toHaveLength(4);
    expect(desk(s).look.some((x) => x.kind === 'going' && x.drifting)).toBe(true);
  });
  it('notices an agent that has gone quiet', () => {
    const i = issue({ status: 'in_progress', assignee_id: 'wren', updated_at: h(6) });
    expect(desk(world([i])).look[0].kind).toBe('quiet');
    expect(desk(world([i], { activity: [{ id: 'x', issue_id: i.id, user_id: 'wren', user_name: '', activity_type: 'commented', field_name: null, old_value: null, new_value: null, created_at: h(1) }] })).look).toHaveLength(0);
  });
});
