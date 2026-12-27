import { expect, it } from 'vitest';
import { between, finished, helped, inReview, onItsPlate, perhaps, startedAt, thisWeek, unanswered, underWay, wanted, weekStart, type Seen } from './agent.ts';
import type { Comment, Did, Issue } from './types.ts';

const at = (h: number) => new Date(Date.parse('2026-03-04T12:00:00Z') + h * 3600e3).toISOString();
let n = 0;
const issue = (id: string, x: Partial<Issue> = {}): Issue => ({ id, project_id: 'p', identifier: `ENG-${id}`, number: 1, title: id, description: null, status: 'todo', priority: 'medium', issue_type: 'task', estimate: null, assignee_id: null, creator_id: 'ada', creator_name: null, sprint_id: null, parent_id: null, labels: [], created_at: at(-99), updated_at: at(-99), completed_at: null, ...x });
const did = (by: string, on: string, type: string, h: number, x: Partial<Did> = {}): Did => ({ id: `a${n++}`, user_id: by, user_name: null, issue_id: on, comment_id: null, recipients: [], activity_type: type, field_name: null, old_value: null, new_value: null, sprint_name: null, created_at: at(h), ...x });
const to = (by: string, on: string, status: string, h: number) => did(by, on, 'status_changed', h, { new_value: status });
const says = (by: string, on: string, text: string, h: number, reached: string[] = []): Did => { const id = `c${n++}`; return did(by, on, 'commented', h, { comment_id: id, new_value: text, recipients: reached.map((r) => ({ id: r, name: r })) }); };
const comment = (by: string, on: string, content: string, h: number): Comment => ({ id: `c${n++}`, issue_id: on, author_id: by, author_name: null, content, created_at: at(h), recipients: [] });
/** Ada looks at Wren. */
function world(issues: Issue[], rows: Did[], x: { comments?: Comment[]; threads?: string[]; from?: string } = {}): Seen {
    const comments = new Map<string, Comment[]>();
    for (const c of x.comments ?? []) comments.set(c.issue_id, [...(comments.get(c.issue_id) ?? []), c]);
    const log = (id: string) => ({ rows: rows.filter((r) => r.user_id === id).sort((a, b) => b.created_at.localeCompare(a.created_at)), from: x.from ?? '' });
    return { me: 'ada', given: new Map(), issues: new Map(issues.map((i) => [i.id, i])), comments, activity: new Map((x.threads ?? []).map((t) => [t, rows.filter((r) => r.issue_id === t)])), logs: new Map([['wren', log('wren')], ['ada', log('ada')]]) };
}
const ids = (all: Issue[]) => all.map((i) => i.id);

it('a week starts on Monday, a Sunday belongs to the one before', () => {
    const start = (d: Date) => { const s = new Date(weekStart(d)); return [s.getDay(), s.getDate(), s.getHours()]; };
    expect(start(new Date(2026, 2, 4, 15))).toEqual([1, 2, 0]);
    expect(start(new Date(2026, 2, 8, 23))).toEqual([1, 2, 0]);
    expect(start(new Date(2026, 2, 9, 0))).toEqual([1, 9, 0]);
});

it('finished is what it moved to done itself, whoever has the ticket', () => {
    const done = { status: 'done' as const };
    const w = world([issue('mine', { ...done, assignee_id: 'bob' }), issue('nobody', done), issue('given', { ...done, assignee_id: 'wren' }), issue('dropped', { status: 'canceled' }), issue('reopened'), issue('goal', { ...done, issue_type: 'epic' }), issue('again', { ...done, completed_at: at(-1) })],
        [to('wren', 'mine', 'done', -5), to('wren', 'nobody', 'done', -3), to('bob', 'given', 'done', -2), to('wren', 'dropped', 'canceled', -2), to('wren', 'reopened', 'done', -4), to('wren', 'goal', 'done', -4), to('wren', 'again', 'done', -9), to('wren', 'unseen', 'done', -1)]);
    expect(finished(w, 'wren').map((f) => f.issue.id)).toEqual(['nobody', 'mine']);
});
it('one it finished twice counts once, by the last time', () => {
    const w = world([issue('a', { status: 'done', completed_at: at(-1) })], [to('wren', 'a', 'done', -200), to('wren', 'a', 'todo', -100), to('wren', 'a', 'done', -1)]);
    expect(finished(w, 'wren')).toEqual([expect.objectContaining({ at: at(-1) })]);
});
it('this week’s count says when there’s more than was read', () => {
    const all = [issue('a', { status: 'done' }), issue('b', { status: 'done' })], rows = [to('wren', 'a', 'done', -1), to('wren', 'b', 'done', -50)];
    expect(thisWeek(world(all, rows), 'wren', at(-10))).toEqual({ n: 1, more: false });
    expect(thisWeek(world(all, rows, { from: at(-20) }), 'wren', at(-10))).toEqual({ n: 1, more: false });
    expect(thisWeek(world(all, rows, { from: at(-5) }), 'wren', at(-10))).toEqual({ n: 1, more: true });
});

it('its tickets are apart by how far they are, without epics', () => {
    const its = { assignee_id: 'wren' };
    const w = world([issue('on', { ...its, status: 'in_progress' }), issue('looked', { ...its, status: 'in_review' }), issue('later', { ...its, status: 'backlog', priority: 'urgent' }), issue('low', { ...its, priority: 'low' }), issue('high', { ...its, priority: 'high' }), issue('goal', { ...its, issue_type: 'epic' }), issue('other', { assignee_id: 'bob' })], []);
    expect([ids(underWay(w, 'wren')), ids(inReview(w, 'wren')), ids(onItsPlate(w, 'wren'))]).toEqual([['on'], ['looked'], ['high', 'low', 'later']]);
});
it('the day it was started is the ticket’s own, whoever started it, and none is made up', () => {
    const a = issue('a', { assignee_id: 'wren', status: 'in_progress' }), b = issue('b', { assignee_id: 'wren', status: 'in_progress' });
    const w = world([a, b], [to('bob', 'a', 'in_progress', -30), to('bob', 'a', 'todo', -20), to('bob', 'a', 'in_progress', -10)], { threads: ['a'] });
    expect([startedAt(w, 'wren', a), startedAt(w, 'wren', b)]).toEqual([at(-10), undefined]);
});

const hand = (on: string, h: number, x: Partial<Did> = {}) => did('wren', on, 'assigned', h, { new_value: 'ada', ...x });
const yours = { assignee_id: 'ada', status: 'in_progress' as const };
it('a question is what it said as it gave you the ticket', () => {
    const w = world([issue('a', yours)], [hand('a', -2)], { threads: ['a'], comments: [comment('wren', 'a', '7 days or 30?', -2.01)] });
    expect(unanswered(w, 'wren')).toEqual([expect.objectContaining({ asks: true, words: [expect.objectContaining({ content: '7 days or 30?' })] })]);
    expect(unanswered(world([issue('a', yours)], [hand('a', -2)], { threads: ['a'], comments: [comment('wren', 'a', 'All in and tested.', -2)] }), 'wren')[0].asks).toBe(false);
});
it('not one you’ve said something to, but one it asked again', () => {
    const of = (...comments: Comment[]) => unanswered(world([issue('a', yours)], [hand('a', -2)], { threads: ['a'], comments }), 'wren').flatMap((q) => q.words.map((c) => c.content));
    const first = comment('wren', 'a', 'Which?', -2), mine = comment('ada', 'a', 'This one.', -1);
    expect(of(first, mine)).toEqual([]);
    expect(of(first, mine, comment('wren', 'a', 'And the other?', -0.5))).toEqual(['And the other?']);
    // Somebody else's answer isn't yours.
    expect(of(first, comment('bob', 'a', 'Dunno.', -1))).toEqual(['Which?']);
});
it('nor while its thread isn’t here, or it’s no longer yours, or over, or the words are from long before', () => {
    const q = [comment('wren', 'a', 'Which?', -2)], of = (i: Issue, x = {}) => unanswered(world([i], [hand('a', -2)], { threads: ['a'], comments: q, ...x }), 'wren').length;
    expect([of(issue('a', yours)), of(issue('a', yours), { threads: [] }), of(issue('a', { ...yours, assignee_id: 'bob' })), of(issue('a', { ...yours, status: 'done' })), of(issue('a', yours), { comments: [comment('wren', 'a', 'Which?', -30)] })]).toEqual([1, 0, 0, 0, 0]);
});
it('given to somebody else, or by somebody else, it isn’t yours to answer', () => {
    const c = [comment('wren', 'a', 'Which?', -2)];
    expect(unanswered(world([issue('a', yours)], [hand('a', -2, { new_value: 'bob' })], { threads: ['a'], comments: c }), 'wren')).toEqual([]);
    expect(unanswered(world([issue('a', yours)], [{ ...hand('a', -2), user_id: 'bob' }], { threads: ['a'], comments: c }), 'wren')).toEqual([]);
});
it('asks for the threads it needs to know', () => {
    expect(wanted(world([issue('a', yours), issue('b', { assignee_id: 'wren', status: 'in_progress' }), issue('c', { assignee_id: 'wren' })], [hand('a', -2)]), 'wren')).toEqual(['a', 'b']);
});

it('others’ tickets: one line each, what it decided before what it said', () => {
    const his = { assignee_id: 'bob' };
    const w = world([issue('yes', his), issue('no', his), issue('said', his), issue('own', { assignee_id: 'wren' }), issue('worked', his), issue('gave', yours), issue('filed', { creator_id: 'wren' }), issue('free')], [
        did('wren', 'yes', 'ritual_rejected', -9), did('wren', 'yes', 'ritual_approved', -5), says('wren', 'yes', 'Nice.', -4),
        did('wren', 'no', 'ritual_approved', -8), did('wren', 'no', 'ritual_rejected', -6), says('wren', 'said', 'Seen this before.', -3), says('wren', 'said', 'Here too.', -2),
        says('wren', 'own', 'On it.', -1), to('wren', 'worked', 'in_review', -9), says('wren', 'worked', 'There.', -8), hand('gave', -2), says('wren', 'gave', 'Which?', -2), says('wren', 'filed', 'More.', -2), says('wren', 'free', 'Same here.', -7),
        did('wren', 'free', 'commented', -1, { new_value: null }), did('wren', 'nowhere', 'ritual_approved', -1)]);
    expect(helped(w, 'wren').map((h) => [h.issue.id, h.did, h.at, h.back])).toEqual([['said', 'commented', at(-2), undefined], ['yes', 'approved', at(-5), at(-9)], ['no', 'sent_back', at(-6), undefined], ['free', 'commented', at(-7), undefined]]);
});

it('what you said to each other: by mention, or on the other’s ticket', () => {
    const w = world([issue('a', { assignee_id: 'bob' }), issue('b', { assignee_id: 'wren' }), issue('c', { assignee_id: 'bob' })], [
        says('wren', 'a', '@ada **look**', -9, ['ada']), says('ada', 'a', 'Fine.', -8), says('wren', 'a', '@bob go on', -7, ['bob']),
        says('ada', 'b', 'Thirty days.', -5), says('wren', 'c', 'To nobody.', -1), says('ada', 'c', 'Nor this.', -1)]);
    expect(between(w, 'wren').map((t) => [t.issue.id, t.said.map((s) => [s.by, s.text])])).toEqual([['a', [['wren', '@ada look'], ['ada', 'Fine.']]], ['b', [['ada', 'Thirty days.']]]]);
});
it('the newest are at the end, and an answer is there before the server has it', () => {
    const all = ['a', 'b', 'c'].map((x) => issue(x, { assignee_id: 'wren' }));
    const w = world(all, [says('ada', 'a', '1', -9), says('ada', 'b', '2', -8), says('ada', 'c', '3', -7)], { comments: [{ ...comment('ada', 'a', 'Just now', -1), unsent: true }] });
    expect(between(w, 'wren').map((t) => t.said.at(-1)!.text)).toEqual(['3', 'Just now']);
});
it('with a ticket’s own thread here, what was deleted from it is gone', () => {
    const w = world([issue('a', { assignee_id: 'wren' })], [says('ada', 'a', 'Never mind', -9)], { threads: ['a'], comments: [comment('ada', 'a', 'This', -8)] });
    expect(between(w, 'wren')[0].said.map((s) => s.text)).toEqual(['This']);
});

// ---- what a review found (CHT-2785) ----
const approved = (by: string, on: string, h: number, asker: string) => ({ ...to(by, on, 'done', h), asked_by_id: asker });
it('a close that waited for approval is whoever asked’s, and the approver only approved it', () => {
    const rows = [approved('bob', 'a', -2, 'wren'), did('bob', 'a', 'ritual_approved', -2)], all = [issue('a', { status: 'done', completed_at: at(-2), assignee_id: 'wren' })];
    const w = world(all, []), logs = new Map([['wren', { rows: [rows[0]], from: '' }], ['bob', { rows, from: '' }]]);
    expect(finished({ ...w, logs }, 'wren').map((f) => f.issue.id)).toEqual(['a']);
    expect([finished({ ...w, logs }, 'bob'), helped({ ...w, logs }, 'bob').map((h) => h.did)]).toEqual([[], ['approved']]);
});
it('an approver’s own row in somebody’s logbook isn’t taken for theirs', () => {
    const w = world([issue('a', { assignee_id: 'bob' })], []), logs = new Map([['wren', { rows: [{ ...did('bob', 'a', 'ritual_approved', -2), asked_by_id: 'wren' }], from: '' }]]);
    expect(helped({ ...w, logs }, 'wren')).toEqual([]);
});
it('sending a claim back, or placing a ticket, doesn’t make it its own', () => {
    const w = world([issue('a', { assignee_id: 'bob' })], [did('wren', 'a', 'ritual_rejected', -2), to('wren', 'a', 'todo', -2)]);
    expect(helped(w, 'wren').map((h) => h.did)).toEqual(['sent_back']);
});
it('one it gave away was its own, also once you’ve closed it', () => {
    expect(helped(world([issue('a', { assignee_id: 'ada', status: 'done' })], [hand('a', -2, { old_value: 'wren' }), says('wren', 'a', 'Which?', -2)]), 'wren')).toEqual([]);
});
it('a question from before its logbook begins is found in the ticket’s own history', () => {
    const w = world([issue('a', yours), issue('b', { assignee_id: 'ada', status: 'done' })], [hand('a', -200)], { threads: ['a'], comments: [comment('wren', 'a', 'Which?', -200)], from: at(-50) });
    const cut = { ...w, logs: new Map([['wren', { rows: [], from: at(-50) }]]) };
    expect(unanswered(cut, 'wren')).toHaveLength(1);
    // Until its history is here, it's asked who gave it to you, and then for the rest.
    const none = { ...cut, activity: new Map(), comments: new Map() };
    expect([perhaps(none, 'wren'), wanted(none, 'wren')]).toEqual([['a'], []]);
    expect(wanted({ ...none, given: new Map([['a', [hand('a', -200)]]]) }, 'wren')).toEqual(['a']);
    expect(perhaps({ ...none, logs: new Map([['wren', { rows: [], from: '' }]]) }, 'wren')).toEqual([]);
});
it('an answer on its way counts, by a clock that runs behind too', () => {
    const w = world([issue('a', yours)], [hand('a', -2)], { threads: ['a'], comments: [comment('wren', 'a', 'Which?', -2), { ...comment('ada', 'a', 'This.', -2.1), unsent: true }] });
    expect(unanswered(w, 'wren')).toEqual([]);
    expect(between(w, 'wren')[0].said.map((s) => s.text)).toEqual(['Which?', 'This.']);
});
it('all it said since is there, without what it said to somebody else', () => {
    const for_ = (c: Comment, ...ids: string[]) => ({ ...c, recipients: ids.map((id) => ({ id })) });
    const w = world([issue('a', yours)], [hand('a', -2)], { threads: ['a'], comments: [comment('wren', 'a', '7 or 30?', -2), comment('wren', 'a', 'Tests are green.', -1), for_(comment('wren', 'a', '@bob can you look?', -0.5), 'bob')] });
    expect(unanswered(w, 'wren')[0].words.map((c) => c.content)).toEqual(['7 or 30?', 'Tests are green.']);
});
it('whose ticket it was then is what counts, where that’s known', () => {
    const c = { ...comment('wren', 'a', 'To Bob, really.', -5), recipients: [] }, mine = issue('a', { assignee_id: 'ada', status: 'done' });
    expect(between(world([mine], [did('bob', 'a', 'assigned', -1, { old_value: 'bob', new_value: 'ada' })], { threads: ['a'], comments: [c] }), 'wren')).toEqual([]);
    expect(between(world([mine], [], { threads: ['a'], comments: [c] }), 'wren')).toHaveLength(1);
});
it('a question and its answer are between the two of you, though the ticket changed hands in the middle', () => {
    const w = world([issue('a', yours)], [hand('a', -2, { old_value: 'wren' })], { threads: ['a'], comments: [comment('wren', 'a', 'Which?', -2.01), comment('ada', 'a', 'This.', -1)] });
    expect(between(w, 'wren')[0].said.map((s) => s.text)).toEqual(['Which?', 'This.']);
});
it('what it said once you’d passed the ticket on was for whoever had it', () => {
    const rows = [hand('a', -9, { old_value: 'wren' }), did('ada', 'a', 'assigned', -5, { old_value: 'ada', new_value: 'bob' })];
    const w = world([issue('a', { assignee_id: 'bob' })], rows, { threads: ['a'], comments: [comment('wren', 'a', 'Which?', -9.1), comment('ada', 'a', 'This.', -8), comment('wren', 'a', 'Bob, this is for you.', -2)] });
    expect(between(w, 'wren')[0].said.map((s) => s.text)).toEqual(['Which?', 'This.']);
});
it('an approved close from before it was written down whose it was is nobody’s', () => {
    expect(finished(world([issue('a', { status: 'done' })], [to('wren', 'a', 'done', -2), did('wren', 'a', 'ritual_approved', -2)]), 'wren')).toEqual([]);
});
