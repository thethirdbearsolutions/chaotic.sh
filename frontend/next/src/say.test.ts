import { expect, it } from 'vitest';
import { say, type Part, type Word } from './say.ts';

const w = (part: Part, ...names: string[]): Word => ({ part, names });
const WORDS = [
    w('status', 'backlog'), w('status', 'todo', 'to do'), w('status', 'in progress'), w('status', 'in review'), w('status', 'done'), w('status', 'canceled', 'cancelled'),
    w('priority', 'no priority'), w('priority', 'urgent'), w('priority', 'high'), w('priority', 'medium'), w('priority', 'low'),
    w('assignee', 'no assignee', 'nobody', 'unassigned'), w('assignee', 'ada okafor', 'ada', 'me'), w('assignee', 'bo larsen', 'bo'), w('assignee', 'bob tanaka', 'bob'), w('assignee', 'alice moreno', 'alice'), w('assignee', 'albert finch', 'albert'), w('assignee', 'mark vane', 'mark'),
    w('label', 'api'), w('label', 'good first issue'), w('kind', 'bug'), w('kind', 'docs'), w('kind', 'tech debt'), w('kind', 'epic'),
    w('estimate', 'no estimate'), ...[1, 2, 3, 5].map((n) => w('estimate', `${n} point${n > 1 ? 's' : ''}`, `${n}`, `${n}pt`)),
    w('sprint', 'sprint 4', 'this sprint', 'current sprint'), w('sprint', 'sprint 5', 'next sprint'), w('sprint', 'no sprint'),
    w('epic', 'webhooks that never drop an event', 'eng-2'), w('epic', 'audit log for every write', 'eng-3'),
];
const all = (phrase: string) => say(phrase, WORDS).readings.map((r) => r.map((x) => (x.off ? 'not ' : '') + x.word.names[0]).join(', '));
const first = (phrase: string) => all(phrase)[0];

it('takes several values at once, by the start of each', () => {
    expect(all('bo high')).toEqual(['bo larsen, high']);
    expect(first('urg bob todo 3 api')).toBe('urgent, bob tanaka, todo, 3 points, api');
    expect(first('high larsen')).toBe('high, bo larsen');
});
it('knows a sentence from a list of words', () => {
    expect(first('assign it to bo and set the priority to high')).toBe('bo larsen, high');
    expect(first('move to in progress, for me')).toBe('in progress, ada okafor');
    expect(first('label api type docs estimate 5')).toBe('api, docs, 5 points');
});
it('takes the longest name first', () => {
    expect(first('in progress no priority tech debt')).toBe('in progress, no priority, tech debt');
    expect(first('good first issue bob')).toBe('good first issue, bob tanaka');
    expect(first('to do bo')).toBe('todo, bo larsen');
});
it('puts it in an epic or a sprint only when told to', () => {
    expect(first('bug in webhooks')).toBe('bug, webhooks that never drop an event');
    expect(first('high under audit log')).toBe('high, audit log for every write');
    expect(first('bo in this sprint')).toBe('bo larsen, sprint 4');
    expect(first('bo sprint 5')).toBe('bo larsen, sprint 5');
    expect(first('move to next sprint')).toBe('sprint 5');
    expect(say('bug webhooks', WORDS)).toEqual({ readings: [], lost: ['webhooks'] });
});
it('makes nothing of a phrase it doesn’t know all of, and says of which word', () => {
    expect(say('bo hgh', WORDS)).toEqual({ readings: [], lost: ['hgh'] });
    expect(say('b high', WORDS)).toEqual({ readings: [], lost: ['b'] });
    expect(say('bo 184', WORDS)).toEqual({ readings: [], lost: ['184'] });
    expect(say('  ', WORDS)).toEqual({ readings: [], lost: [] });
    expect(all('move it to the')).toEqual([]);
});
it('offers each thing a word may mean', () => {
    expect(all('al high')).toEqual(['alice moreno, high', 'albert finch, high']);
    expect(all('bo do')).toEqual(['bo larsen, done', 'bo larsen, docs']);
    expect(all('mark done')).toEqual(['mark vane, done', 'done']);
});
it('lets the later of two win, and adds labels up', () => {
    expect(first('high low')).toBe('low');
    expect(first('api good first issue')).toBe('api, good first issue');
});
it('can take a label away, and nothing else', () => {
    expect(first('bo no api')).toBe('bo larsen, not api');
    expect(first('nobody no estimate no sprint')).toBe('no assignee, no estimate, no sprint');
    expect(say('not bo', WORDS).lost).toEqual(['not']);
});
it('reads what is still being typed', () => {
    expect(first('bo to')).toBe('bo larsen, todo');
    expect(first('bo and')).toBe('bo larsen');
});
