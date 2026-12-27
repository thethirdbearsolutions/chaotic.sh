import { expect, it } from 'vitest';
import { alsoIn, asides, byWeek, goals, opening, weeks, WEEKS } from './crew.ts';
import type { Crew, Issue, Work } from './types.ts';

const NOW = new Date(2026, 11, 26, 15), DAY = 864e5, at = (days: number) => new Date(+NOW + days * DAY).toISOString();
const issue = (id: string, more: Partial<Issue> = {}): Issue => ({ id, identifier: id, title: id, project_id: 'p', status: 'todo', issue_type: 'task', priority: 'medium', assignee_id: null, parent_id: null, created_at: at(-90), updated_at: at(-90), completed_at: null, labels: [], ...more }) as Issue;
const epic = (id: string, more: Partial<Issue> = {}) => issue(id, { issue_type: 'epic', status: 'in_progress', ...more });
const crew = (name: string, ...people: string[]): Crew => ({ id: name, name, page_id: null, page: null, people: people.map((user_id) => ({ user_id, user: null, handle: user_id })) });
const world = (...all: Issue[]) => ({ issues: new Map(all.map((i) => [i.id, i])) });
const start = (issue_id: string, user_id: string, days: number) => ({ issue_id, user_id, at: at(days) });
const finish = (issue_id: string, user_id: string, days: number, ...approver_ids: string[]) => ({ issue_id, user_id, at: at(days), approver_ids });
const work = (started: Work['started'], finished: Work['finished']): Work => ({ started, finished });
const watch = crew('watch', 'wren', 'tern', 'bob');

it('weeks begin on Mondays, the last being this one', () => {
    const all = weeks(NOW).map((w) => new Date(w));
    expect(all).toHaveLength(WEEKS);
    expect(all.every((d) => d.getDay() === 1 && d.getHours() === 0)).toBe(true);
    expect([all.at(-1)!.getDate(), all[0].getDate(), all[0].getMonth()]).toEqual([21, 2, 10]);
});
it('each week counts what they finished in it, unless it’s open again', () => {
    const done = (id: string) => issue(id, { status: 'done' });
    const w = world(done('a'), done('b'), done('c'), done('old'), issue('again'));
    const n = byWeek(w, work([], [finish('a', 'wren', 0), finish('b', 'tern', -1), finish('c', 'wren', -6), finish('old', 'wren', -80), finish('again', 'wren', 0), finish('gone', 'wren', 0)]), NOW).map((x) => x.n);
    expect(n).toEqual([0, 0, 0, 0, 0, 0, 1, 2]);
});
it('a goal has what they have in progress, what they finished, and how far everybody is', () => {
    const under = { parent_id: 'e' }, w = world(epic('e'), issue('a', { ...under, status: 'in_progress', assignee_id: 'wren' }), issue('b', { ...under, status: 'in_progress', assignee_id: 'ada' }), issue('c', { ...under, status: 'done' }), issue('d', { ...under, status: 'done' }), issue('x', { ...under, status: 'canceled' }), epic('within', { ...under, status: 'done' }));
    const [g, ...rest] = goals(w, watch, work([start('a', 'ada', -2), start('b', 'wren', -1)], [finish('c', 'tern', -3, 'bob')]), NOW);
    expect(rest).toEqual([]);
    expect([g.epic!.id, g.of, g.done, g.doing.map((d) => [d.issue.id, d.who, d.start!.user_id]), g.did.map((d) => [d.issue.id, d.user_id, d.approver_ids])]).toEqual(['e', 4, 2, [['a', 'wren', 'ada']], [['c', 'tern', ['bob']]]]);
});
it('one nobody has is whoever’s who started it', () => {
    const w = world(issue('a', { status: 'in_progress' }), issue('b', { status: 'in_progress' }));
    expect(goals(w, watch, work([start('a', 'tern', -1)], []), NOW).map((g) => [g.epic, g.doing.map((d) => d.who)])).toEqual([[null, ['tern']]]);
});
it('one just taken up shows before we know when', () => {
    expect(goals(world(issue('a', { status: 'in_progress', assignee_id: 'wren' })), watch, work([], []), NOW)[0].doing).toEqual([expect.objectContaining({ who: 'wren', start: undefined })]);
});
it('goals in progress come first, then the latest, and what’s under none is last', () => {
    const done = (id: string, parent_id: string | null) => issue(id, { status: 'done', parent_id });
    const w = world(epic('quiet'), epic('busy'), epic('lately'), epic('old'), done('q', 'quiet'), issue('b', { status: 'in_progress', assignee_id: 'wren', parent_id: 'busy' }), done('l', 'lately'), done('o', 'old'), done('n', null));
    expect(goals(w, watch, work([start('b', 'wren', -40)], [finish('q', 'wren', -20), finish('l', 'wren', -1), finish('o', 'wren', -80), finish('n', 'wren', 0)]), NOW).map((g) => g.epic?.id ?? null)).toEqual(['busy', 'lately', 'quiet', null]);
});
it('a parent that’s no epic is no goal, nor is one we can’t see', () => {
    const w = world(issue('big'), issue('a', { status: 'in_progress', assignee_id: 'wren', parent_id: 'big' }), issue('b', { status: 'in_progress', assignee_id: 'wren', parent_id: 'hidden' }));
    expect(goals(w, watch, work([], []), NOW).map((g) => [g.epic, g.doing.length])).toEqual([[null, 2]]);
});
it('a goal only one of them has, who is in another crew, gets a line at the end', () => {
    const doing = (id: string, who: string, parent_id: string) => issue(id, { status: 'in_progress', assignee_id: who, parent_id });
    const w = world(epic('ours'), epic('theirs'), epic('alone'), doing('a', 'wren', 'ours'), doing('b', 'tern', 'ours'), doing('c', 'wren', 'theirs'), doing('d', 'tern', 'alone'));
    const other = crew('night', 'wren', 'moss'), all = goals(w, watch, work([], []), NOW), { own, aside } = asides([watch, other], watch, all);
    expect(own.map((g) => g.epic!.id).sort()).toEqual(['alone', 'ours']);
    expect(aside.map((a) => [a.goal.epic!.id, a.who, a.crews.map((c) => c.name)])).toEqual([['theirs', 'wren', ['night']]]);
    // What's under no goal is nobody else's, and with nothing else there'd be no goals at all.
    const none = goals(world(doing('c', 'wren', 'nowhere'), doing('a', 'tern', 'nowhere')), watch, work([], []), NOW);
    expect(asides([watch, other], watch, none).aside).toEqual([]);
    const loose = goals(world(epic('ours'), issue('l', { status: 'in_progress', assignee_id: 'wren' }), doing('a', 'tern', 'ours')), watch, work([], []), NOW);
    expect(asides([watch, other], watch, loose)).toEqual({ own: loose, aside: [] });
    const only = goals(world(epic('theirs'), doing('c', 'wren', 'theirs')), watch, work([], []), NOW);
    expect(asides([watch, other], watch, only)).toEqual({ own: only, aside: [] });
    // In a crew of two, one of them is half of it.
    const two = crew('two', 'wren', 'tern');
    expect(asides([two, other], two, all).aside).toEqual([]);
    expect(alsoIn([watch, other], 'wren', 'watch').map((c) => c.name)).toEqual(['night']);
});
it('what a document opens with is its first words, not its headings, lists or pictures', () => {
    expect(opening('# Checkout\n\n![x](y)\n\n- one\n- two\n\nWe look after\nthe basket.\n\nMore.')).toBe('We look after the basket.');
    expect(opening('# Checkout\nStraight on.')).toBe('Straight on.');
    expect([opening(null), opening('# Only this'), opening('```\ncode\n\nmore\n```')]).toEqual(['', '', '']);
    expect(opening('word '.repeat(200)).length).toBeLessThanOrEqual(320);
});
