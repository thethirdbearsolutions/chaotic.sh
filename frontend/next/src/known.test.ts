import { expect, it } from 'vitest';
import { byName } from './desk.ts';
import { called, everybody } from './known.ts';
import type { Activity, Approval, Comment, Entry, Issue, Person, Principal } from './types.ts';

const finch: Principal = { id: 'finch', name: 'Finch', is_agent: true, owner_name: 'Ada', kind: 'assistant' };
const ada = { user_id: 'ada', name: 'Ada', is_agent: false, owner_name: null, mention_handle: 'ada', role: 'owner', avatar_url: null } as Person;
const none = { issues: [], comments: [], activity: [], entries: [], asks: [] };

it.each([
    ['an assignee', { issues: [{ assignee: finch }] as Issue[] }],
    ['who filed it', { issues: [{ creator: finch }] as Issue[] }],
    ['who said something', { comments: [{ author: finch }] as Comment[] }],
    ['who did something', { activity: [[{ user: finch }]] as Activity[][] }],
    ['who asks for approval', { asks: [{ requester: finch }] as Approval[] }],
    ['who a notice is from', { entries: [{ source_user: finch }] as Entry[] }],
])('knows an agent who isn’t on the roster by %s', (_, from) => {
    expect(everybody(new Map([['ada', ada]]), { ...none, ...from }).get('finch')).toMatchObject({ name: 'Finch', is_agent: true, owner_name: 'Ada' });
});
it('takes the roster’s word first', () => {
    const now = { ...ada, name: 'Ada B' };
    expect(everybody(new Map([['ada', now]]), { ...none, issues: [{ creator: { id: 'ada', name: 'Ada', is_agent: false } }] as Issue[] }).get('ada')!.name).toBe('Ada B');
});
it('goes by whose summary it is, not by who has the ticket now', () => {
    const all = everybody(new Map(), { ...none, issues: [{ assignee_id: 'bob', assignee: finch }] as Issue[] });
    expect([...all.keys()]).toEqual(['finch']);
});
it('says what somebody is', () => {
    const of = (p: Principal) => called(everybody(new Map(), { ...none, issues: [{ creator: p }] as Issue[] }).get(p.id)!);
    expect(of(finch)).toBe('Finch (agent of Ada)');
    expect(of({ ...finch, kind: 'session' })).toBe('Finch (session of Ada)');
    expect(of({ ...finch, owner_name: null })).toBe('Finch (agent)');
    expect(of({ id: 'bob', name: 'Bob', is_agent: false })).toBe('Bob');
});
it('remembers who was known a moment ago, and takes newer word over that', () => {
    const before = everybody(new Map(), { ...none, issues: [{ assignee: finch }] as Issue[] });
    expect(everybody(new Map(), none, before).get('finch')!.name).toBe('Finch');
    expect(everybody(new Map(), { ...none, issues: [{ assignee: { ...finch, name: 'Finch II' } }] as Issue[] }, before).get('finch')!.name).toBe('Finch II');
});
it('finds one of them by name, the ticket’s own first, then the roster’s, and nobody when two are called that', () => {
    const known = everybody(new Map(), { ...none, issues: [{ assignee: finch }] as Issue[] }), people = new Map<string, Person>();
    expect(byName({ people, known }, 'Finch')).toBe('finch');
    known.set('other', { ...known.get('finch')! });
    expect(byName({ people, known }, 'Finch')).toBeNull();
    people.set('other', { ...ada, user_id: 'other', name: 'Finch' });
    expect(byName({ people, known }, 'Finch')).toBe('other');
    expect(byName({ people, known }, 'Finch', 'finch')).toBe('finch');
});
