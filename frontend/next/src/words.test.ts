import { describe, expect, it } from 'vitest';
import { matches, read, type Source } from './words';
import type { Issue } from './types';

const person = (user_id: string, name: string, is_agent = false) => ({ user_id, name, is_agent, mention_handle: name.split(' ')[0].toLowerCase(), owner_name: null, project_id: null });
const src: Source = {
  me: 'ada', people: [person('ada', 'Ada Okafor'), person('bob', 'Bob Tanaka'), person('wren', 'Wren', true)],
  labels: [{ id: 'l1', name: 'perf', color: '' }],
  epics: [{ id: 'e1', identifier: 'API-2', title: 'Webhooks that never drop an event' } as Issue, { id: 'e2', identifier: 'API-3', title: 'Audit log for every write' } as Issue],
  sprints: [{ id: 's1', name: 'Sprint 1', status: 'active', budget: 1, points_spent: 0, limbo: false }],
};
const say = (t: string, finding = false) => { const r = read(t, src, finding); return [r.said.map((x) => (x.not ? 'not ' : '') + x.value), r.rest]; };

describe('reading a phrase', () => {
  it('takes several values at once', () => expect(say('urgent wren todo')).toEqual([['urgent', 'wren', 'todo'], []]));
  it('takes the start of a word', () => expect(say('urg wr 3 perf')).toEqual([['urgent', 'wren', '3', 'l1'], []]));
  it('knows two-word values', () => expect(say('in progress no priority tech debt')).toEqual([['in_progress', 'no_priority', 'tech_debt'], []]));
  it('puts things in epics and the sprint only after "in"', () => {
    expect(say('bug in webhooks')).toEqual([['bug', 'e1'], []]);
    expect(say('high in audit log in sprint')).toEqual([['high', 'e2', 's1'], []]);
    expect(say('webhooks')).toEqual([[], ['webhooks']]);
  });
  it('leaves what it does not know to searching', () => expect(say('webhook 502')).toEqual([[], ['webhook', '502']]));
  it('reads a phrase that is still being typed', () => expect(say('urgent to')).toEqual([['urgent', 'todo'], []]));
  it('skips small words', () => expect(say('give to wren')).toEqual([['wren'], ['give']]));
  it('knows me and nobody', () => expect(say('me')).toEqual([['ada'], []]));
  it('lets the later of two win', () => expect(say('high low')).toEqual([['low'], []]));
  it('can say not, when finding', () => expect(say('not done bob', true)).toEqual([['not done', 'bob'], []]));
});

it('narrows: two of a kind mean either, different kinds mean both', () => {
  const issue = { status: 'todo', priority: 'high', labels: [], assignee_id: 'bob', issue_type: 'bug' } as unknown as Issue;
  const yes = (t: string) => matches(issue, read(t, src, true).said, 'ada', () => false);
  expect([yes('todo done'), yes('high bob'), yes('high wren'), yes('not bob'), yes('nobody')]).toEqual([true, true, false, false, false]);
});
