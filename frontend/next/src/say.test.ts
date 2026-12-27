import { describe, expect, it } from 'vitest';
import { say, type Part, type Word } from './say.ts';

const w = (part: Part, ...names: string[]): Word => ({ part, names });
const WORDS = [
    w('status', 'Backlog'), w('status', 'Todo', 'to do'), w('status', 'In Progress'), w('status', 'In Review'), w('status', 'Done'), w('status', 'Canceled', 'cancel', 'cancelled'),
    w('priority', 'No priority'), w('priority', 'Urgent'), w('priority', 'High'), w('priority', 'Medium'), w('priority', 'Low'),
    w('assignee', 'No assignee', 'nobody', 'unassigned', 'unassign'), w('assignee', 'Ada Okafor', 'ada', 'me'), w('assignee', 'Bo Larsen', 'bo'), w('assignee', 'Bob Tanaka', 'bob'), w('assignee', 'Alice Moreno', 'alice'), w('assignee', 'Albert Finch', 'albert'), w('assignee', 'Mark Vane', 'mark'), w('assignee', '急'),
    w('label', 'api'), w('label', 'perf'), w('label', 'infra'), w('label', 'docs'), w('label', 'notifications'), w('label', 'good first issue'),
    w('kind', 'Bug'), w('kind', 'Docs'), w('kind', 'Tech debt'), w('kind', 'Epic'),
    w('estimate', 'No estimate'), ...[1, 2, 3, 5].map((n) => w('estimate', `${n} point${n > 1 ? 's' : ''}`, `${n}`, `${n}pt`, `${n}pts`)),
    w('sprint', 'No sprint'), w('sprint', 'Sprint 2', 'this sprint', 'current sprint'), w('sprint', 'Sprint 12', 'next sprint'),
    w('epic', 'No epic'), w('epic', 'Webhooks that never drop an event', 'ENG-2'), w('epic', 'Audit log, for every write that anybody ever makes', 'ENG-3'), w('epic', 'Billing', 'ENG-4'),
];
const all = (phrase: string, words = WORDS) => say(phrase, words).readings.map((r) => r.map((x) => (x.off ? 'not ' : '') + x.word.names[0]).join(', '));
const first = (phrase: string) => all(phrase)[0];
const why = (phrase: string) => { const h = say(phrase, WORDS); return h.readings.length ? all(phrase) : h.why; };

it('takes several values at once, by the start of each', () => {
    expect(all('bo high')).toEqual(['Bo Larsen, High']);
    expect(first('urg bob todo 3 api')).toBe('Urgent, Bob Tanaka, Todo, 3 points, api');
    expect(first('high larsen')).toBe('High, Bo Larsen');
    expect(first('急 high')).toBe('急, High');
});
it('knows a sentence from a list of words', () => {
    expect(all('assign it to bo and set the priority to high.')).toEqual(['Bo Larsen, High']);
    expect(all('assign it to me and mark done')).toEqual(['Ada Okafor, Done']);
    expect(all('move to in progress, for me')).toEqual(['In Progress, Ada Okafor']);
    expect(all('label api type docs estimate 5')).toEqual(['api, Docs, 5 points']);
    expect(all('go to backlog')).toEqual(['Backlog']);
    expect(all('please add api')).toEqual(['api']);
    for (const x of ['5pts', '5pt', '5 pts'.replace(' ', ''), 'estimate at 5', 'estimated at 5 points']) expect([x, all(x)]).toEqual([x, ['5 points']]);
    expect(all('bob high-priority in-progress')).toEqual(['Bob Tanaka, High, In Progress']);
    expect(all('move to webhooks')).toEqual(['Webhooks that never drop an event']);
    expect(all('set to high')).toEqual(['High']);
});
it('hears the field after the value too', () => {
    expect(all('bob high priority')).toEqual(['Bob Tanaka, High']);
    expect(all('make this high priority')).toEqual(['High']);
    expect(all('5 point estimate')).toEqual(['5 points']);
    expect(all('docs label')).toEqual(['docs']);
    expect(all('high priority bob')).toEqual(['High, Bob Tanaka']);
});
it('takes the longest name first', () => {
    expect(all('in progress no priority tech debt')).toEqual(['In Progress, No priority, Tech debt']);
    expect(all('good first issue bob')).toEqual(['good first issue, Bob Tanaka']);
    expect(first('to do bo')).toBe('Todo, Bo Larsen');
});
describe('an epic or a sprint', () => {
    it('is named after “in”, or in full', () => {
        expect(all('bug in webhooks')).toEqual(['Bug, Webhooks that never drop an event']);
        expect(all('high under the audit log')).toEqual(['High, Audit log, for every write that anybody ever makes']);
        expect(all('in audit log, for every write that anybody ever makes')).toHaveLength(1);
        expect(all('in epic webhooks')).toEqual(['Webhooks that never drop an event']);
        expect(all('epic webhooks high')).toEqual(['Webhooks that never drop an event, High']);
        for (const x of ['put it in the webhooks epic', 'add to the webhooks epic', 'move into webhooks']) expect([x, all(x)]).toEqual([x, ['Webhooks that never drop an event']]);
        expect(all('move into sprint 2')).toEqual(['Sprint 2']);
        expect(all('bob epic')).toEqual(['Bob Tanaka, Epic']);
        expect(all('bob billing')).toEqual(['Bob Tanaka, Billing']);
        expect(all('move to next sprint')).toEqual(['Sprint 12']);
        expect(all('bo sprint 2')).toEqual(['Bo Larsen, Sprint 2']);
        expect(all('bo in this sprint')).toEqual(['Bo Larsen, Sprint 2']);
        expect(why('bug webhooks')).toBe('Nothing here is called “webhooks”');
    });
    it('that isn’t there is no other one', () => {
        expect(why('in sprint 1')).toBe('Nothing here is called “sprint 1”');
        expect(why('bob in sprint 3')).toBe('Nothing here is called “sprint 3”');
        expect(say('in sprint 2', WORDS.filter((x) => x.part !== 'sprint' || x.names[0] === 'No sprint')).readings).toEqual([]);
    });
    it('“in” can go with a status, and with nothing else', () => {
        expect(all('put it in done')).toEqual(['Done']);
        expect(all('in todo')).toEqual(['Todo']);
        expect(all('in review')).toEqual(['In Review']);
        expect(why('in high')).toBe('Nothing here is called “high”');
        expect(why('bob in docs')).toBe('Nothing here is called “docs”');
        expect(why('bug in cache')).toBe('Nothing here is called “cache”');
    });
});
it('makes nothing of a phrase it doesn’t know all of, and says why', () => {
    expect(why('bo hgh')).toBe('Nothing here is called “hgh”');
    expect(why('b high')).toBe('Nothing here is called “b”');
    expect(why('bo 184')).toBe('Nothing here is called “184”');
    expect(why('high low')).toBe('It can’t be both “High” and “Low”');
    expect(why('assign to ada and bob')).toBe('It can’t be both “Ada Okafor” and “Bob Tanaka”');
});
it('never makes the opposite of “no”', () => {
    for (const x of ['no bob', 'no bug', 'no done', 'no high', 'not urgent', 'not bob']) expect(why(x)).toBe(`Only a label can be taken away, not “${x.split(' ')[1]}”`);
    expect(why('unassign bob')).toBe('It can’t be both “No assignee” and “Bob Tanaka”');
    expect(all('bo no api')).toEqual(['Bo Larsen, not api']);
    expect(all('no api and perf')).toEqual(['not api, not perf']);
    expect(all('no api and high')).toEqual(['not api, High']);
    expect(all('remove api add perf')).toEqual(['not api, perf']);
    expect(all('nobody no estimate no sprint')).toEqual(['No assignee, No estimate, No sprint']);
    expect(all('remove the priority')).toEqual(['No priority']);
    expect(all('remove priority')).toEqual(['No priority']);
    expect(all('no api and docs')).toEqual(['not api, not docs', 'not api, Docs']);
    expect(all('no api, docs')[0]).toBe('not api, not docs');
    expect(all('remove priority and estimate')).toEqual(['No priority, No estimate']);
    expect(why('remove priority and bob')).toBe('Only a label can be taken away, not “bob”');
    for (const x of ['remove the api label', 'remove label api', 'remove api', 'without the label api']) expect([x, all(x)]).toEqual([x, ['not api']]);
    for (const x of ['not in review', 'not in sprint 2', 'not in webhooks']) expect([x, why(x)]).toEqual([x, expect.stringMatching(/^Only a label can be taken away, not “in/)]);
    expect(why('not a bug')).toBe('Only a label can be taken away, not “bug”');
    expect(why('should not be high')).toBe('Only a label can be taken away, not “high”');
    const more = [...WORDS, w('label', 'no repro'), w('label', 'In progress elsewhere')];
    expect(all('no repro', more)).toEqual(['no repro']);
    expect(say('no labels', more)).toMatchObject({ readings: [], why: 'Say which label to take away' });
    expect(all('remove label api', more)).toEqual(['not api']);
    expect(all('bob in progress elsewhere', more)).toEqual(['Bob Tanaka, In progress elsewhere']);
    expect(all('in progress', more)).toEqual(['In Progress']);
    expect(why('api no api')).toBe('“api” can’t be both there and not');
});
it('never gives what “no” came before, whatever that is', () => {
    const more = [...WORDS, w('label', 'no repro'), w('label', 'in stock'), w('label', 'bug'), w('label', 'not now'), w('label', 'the best')];
    for (const no of ['no', 'not', 'not in', 'without', 'remove', 'remove the', 'not a', 'no label'])
        for (const x of more) if (!/^(no|not|the) /i.test(x.names[0])) for (const name of x.names) for (const rest of ['', ' high', ' and bob']) {
            const got = say(`${no} ${name}${rest}`, more).readings.filter((r) => r.some((y) => y.word === x && !y.off));
            if (!/bob|high/i.test(name)) expect([no, name, rest, got.length]).toEqual([no, name, rest, 0]);
        }
});
it('never turns what’s left of a field into another one', () => {
    const more = [...WORDS, w('sprint', 'Sprint 3')];
    for (const x of ['remove the sprint 2', 'remove sprint 2', 'no sprint 2', 'remove api and sprint 2', 'no api or sprint 2', 'remove sprint 7', 'not the sprint 2', 'remove the next sprint', 'remove epic webhooks', 'no epic billing', 'remove priority high', 'no estimate 3', 'no assignee bob'])
        expect([x, say(x, more).readings, say(x, more).why]).toEqual([x, [], expect.stringMatching(/^Only a label can be taken away, not “/)]);
    expect(why('remove the sprint 2')).toBe('Only a label can be taken away, not “sprint 2”');
    expect(all('no sprint')).toEqual(['No sprint']);
    expect(all('no priority bob')).toEqual(['No priority, Bob Tanaka']);
    expect(all('no sprint high')).toEqual(['No sprint, High']);
    expect(all('no priority and 3 points')).toEqual(['No priority, 3 points']);
    expect(all('no api and sprint 2')).toEqual(['not api, Sprint 2']);
    expect(all('no priority and sprint 2')).toEqual(['No priority, Sprint 2']);
    expect(all('no priority and estimate 3')).toEqual(['No priority, 3 points']);
    for (const x of ['no sprint, 3 points', 'no sprint 3 points', 'no sprint, 3']) expect([x, all(x, more)]).toEqual([x, ['No sprint, 3 points']]);
    for (const x of ['no priority, 3 points', 'no priority 3 points']) expect([x, all(x)]).toEqual([x, ['No priority, 3 points']]);
    expect(all('bob, no sprint, 3 points')).toEqual(['Bob Tanaka, No sprint, 3 points']);
    const epics = [...WORDS, w('epic', 'Bug bash'), w('epic', 'Ship high availability')];
    for (const x of ['no epic, bug', 'no epic bug']) expect([x, all(x, epics)]).toEqual([x, ['No epic, Bug']]);
    expect(all('no epic high', epics)).toEqual(['No epic, High']);
    expect(all('no assignee, mark done')[0]).toBe('No assignee, Done');
    expect(all('no assignee mark done')[0]).toBe('No assignee, Done');
    expect(all('no priority here', [...WORDS, w('label', 'No priority here')])).toEqual(['No priority here']);
});
it('gives a label that follows “no sprint”, and asks where it could be either', () => {
    for (const f of ['priority', 'sprint', 'estimate', 'epic', 'assignee']) {
        for (const x of [`no ${f}, api`, `no ${f} api`, `no ${f}, add api`, `no ${f} and add api`, `api, no ${f}`]) { const r = say(x, WORDS).readings; expect([x, r.length, r[0]?.map((y) => [y.word.part, !!y.off]).sort()]).toEqual([x, 1, [[f, false], ['label', false]].sort()]); }
        expect(why(`no ${f} and api`)).toBe('Say “add api” or “remove api”');
        expect(all(`no ${f} or api`)[0]).toMatch(/, not api$/);
        expect(all(`remove ${f} and api`)[0]).toMatch(/, not api$/);
    }
    expect(all('no priority, perf, bob')).toEqual(['No priority, perf, Bob Tanaka']);
});
it('takes “not an epic” for what it is, not for “no epic”', () => {
    expect(why('not an epic')).toBe('Only a label can be taken away, not “epic”');
    expect(why('not a priority')).toBe('Only a label can be taken away, not “priority”');
    expect(all('no epic')).toEqual(['No epic']);
    for (const [x, y] of [['without an epic', 'No epic'], ['without a sprint', 'No sprint'], ['make it without an estimate', 'No estimate'], ['no api or a sprint', 'not api, No sprint'], ['no api and an epic', 'not api, No epic']]) expect([x, all(x)]).toEqual([x, [y]]);
    expect(all('bug without an epic')).toEqual(['Bug, No epic']);
});
it('hears neither in “no … or …”', () => {
    for (const x of ['no api or high', 'no api or bob', 'no api or bug', 'not api or done', 'no api and perf or high', 'no priority or high', 'no api or set high', 'no api or and high']) expect([x, say(x, WORDS).readings]).toEqual([x, []]);
    expect(why('no api or high')).toBe('Only a label can be taken away, not “high”');
    expect(all('no api or perf')).toEqual(['not api, not perf']);
    expect(all('no api or docs')).toEqual(['not api, not docs']);
    expect(all('no api or perf and high')).toEqual(['not api, not perf, High']);
    expect(all('no priority or estimate')).toEqual(['No priority, No estimate']);
});
it('assigns to people, not to an epic by part of its name, and moves to an epic by the start of its name', () => {
    for (const x of ['assign to webhooks', 'assign it to audit', 'assign to event', 'give this to log', 'give this to webhooks', 'move to event', 'move to log']) expect([x, say(x, WORDS).readings]).toEqual([x, []]);
    expect(why('assign to finch')).toEqual(['Albert Finch']);
    expect(say('assign to robin', [...WORDS, w('epic', 'Robin’s old jobs'), w('epic', 'Finish Robin’s jobs')])).toMatchObject({ readings: [], why: 'Nothing here is called “robin”' });
    for (const x of ['move to webhooks', 'move it to the webhooks epic', 'add this to webhooks']) expect([x, all(x)]).toEqual([x, ['Webhooks that never drop an event']]);
    for (const x of ['assign to the webhooks epic', 'give it to the webhooks epic', 'assign this and move to webhooks']) expect([x, all(x)]).toEqual([x, ['Webhooks that never drop an event']]);
    const big = [...WORDS, w('epic', 'The big rewrite')];
    for (const x of ['move to big', 'move to the big rewrite']) expect([x, all(x, big)]).toEqual([x, ['The big rewrite']]);
    expect(say('move to rewrite', big).readings).toEqual([]);
    expect(all('assign to bob and move to webhooks')).toEqual(['Bob Tanaka, Webhooks that never drop an event']);
});
it('doesn’t take a swap for having both', () => {
    for (const x of ['change api to perf', 'change label api to perf', 'change the api label to perf', 'change labels api to perf', 'set api to perf', 'change api for perf', 'change api to high', 'change priority to high and api to perf', 'change sprint 2 to 3', 'api to perf']) expect([x, why(x)]).toEqual([x, 'Say what it should be, not what it is now']);
    expect(all('change this bug to high')).toEqual(['Bug, High']);
    expect(all('change bug to todo')).toEqual(['Bug, Todo']);
    expect(all('change points to 3')).toEqual(['3 points']);
    expect(all('add api to webhooks')).toEqual(['api, Webhooks that never drop an event']);
    expect(all('set priority to high for bob')).toEqual(['High, Bob Tanaka']);
    for (const x of ['change priority to high', 'change it to high', 'change the priority to high']) expect([x, all(x)]).toEqual([x, ['High']]);
    expect(all('change the epic to webhooks')).toEqual(['Webhooks that never drop an event']);
});
it('makes nothing of what isn’t finished', () => {
    for (const x of ['', '  ', 'move it to', 'bob in', 'bob no', 'bob priority', 'change assignee', 'move it to the', 'in sprint']) expect([x, say(x, WORDS)]).toEqual([x, { readings: [], more: false, why: undefined }]);
    expect(all('bo and')).toEqual(['Bo Larsen']);
});
it('offers each thing a word may mean, once, and what ends a ticket last', () => {
    expect(all('al high')).toEqual(['Alice Moreno, High', 'Albert Finch, High']);
    expect(all('bo do')).toEqual(['Bo Larsen, docs', 'Bo Larsen, Docs', 'Bo Larsen, Done']);
    expect(all('mark done')).toEqual(['Done', 'Mark Vane, Done']);
    for (const x of ['mark as done', 'mark it as done', 'mark this done']) expect([x, all(x)]).toEqual([x, ['Done', 'Mark Vane, Done']]);
    expect(all('mark as urgent')[0]).toBe('Urgent');
    expect(all('mark high')).toEqual(['Mark Vane, High', 'High']);
});
it('never offers the same twice, nor one side of a contradiction', () => {
    const bits = ['in', 'to', 'do', 'no', 'mark', 'api', 'ca', 'high', 'priority', 'sprint', '2', 'bo', 'docs', 'and', 'epic', 'web', 'un', 'not'];
    for (const a of bits) for (const b of bits) for (const c of bits) {
        const r = say(`${a} ${b} ${c}`, WORDS).readings, seen = r.map((x) => x.map((y) => `${y.off} ${WORDS.indexOf(y.word)}`).sort().join());
        expect([a, b, c, new Set(seen).size]).toEqual([a, b, c, r.length]);
        for (const x of r) { const one = x.filter((y) => y.word.part !== 'label').map((y) => y.word.part); expect(new Set(one).size).toBe(one.length); }
    }
});
it('says when there are more', () => {
    const many = [...WORDS, ...Array.from({ length: 12 }, (_, n) => w('assignee', `Alex ${String.fromCharCode(65 + n)}`))], h = say('alex high', many);
    expect([h.readings.length, h.more]).toEqual([8, true]);
});
