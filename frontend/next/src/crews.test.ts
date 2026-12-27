// @vitest-environment jsdom
/** The crews, against a server whose answers come in any order. */
import { beforeEach, expect, it, vi } from 'vitest';
import { data } from './data.ts';
import { inside } from './links.ts';
import { load, loadCrew } from './load.ts';
import type { Crew, Finish } from './types.ts';

let held: { path: string; answer: (body: unknown, status?: number) => void }[];
const settle = () => new Promise((r) => setTimeout(r)), asked = (part: string) => held.filter((h) => h.path.includes(part));
const crew = (name: string, ...people: string[]) => ({ id: 'c1', name, page_id: null, page: null, people: people.map((user_id) => ({ user_id, user: null, handle: user_id })) }) as Crew;
const did = (...ids: string[]) => ({ started: [], finished: ids.map((issue_id): Finish => ({ issue_id, user_id: 'wren', at: '2026-12-20T00:00:00Z', approver_ids: [] })) });
beforeEach(() => {
    held = []; data.crews = null; data.work.clear(); data.unread.clear();
    vi.stubGlobal('fetch', (path: string) => new Promise((done) => held.push({ path, answer: (body, status = 200) => done(new Response(JSON.stringify(body), { status })) })));
});

it('of two lists asked for, the later one counts, whichever comes first', async () => {
    const both = [load.crews(), load.crews()]; await settle();
    held[1].answer([crew('watch', 'wren', 'tern')]); await settle(); held[0].answer([crew('watch', 'wren')]); await Promise.all(both);
    expect(data.crews![0].people).toHaveLength(2);
});
it('and so with what a crew did', async () => {
    const both = [loadCrew('watch', true), loadCrew('watch', true)]; await settle();
    held[1].answer(did('a', 'b')); await settle(); held[0].answer(did('a')); await Promise.all(both);
    expect(data.work.get('watch')!.finished).toHaveLength(2);
});
it('news of their work doesn’t ask who they are again', async () => {
    const one = loadCrew('watch', true); await settle(); held[0].answer(did()); await one;
    expect([held.length, asked('/work').length]).toEqual([1, 1]);
});
it('there’s no such crew only when the list doesn’t have it either', async () => {
    const gone = loadCrew('watch'); await settle();
    asked('/work')[0].answer({}, 404); held.find((h) => !h.path.includes('/work'))!.answer([]); await gone;
    expect([data.work.get('watch'), data.unread.has('crew watch')]).toEqual([null, false]);
    held = []; data.work.clear();
    const named = loadCrew('watch'); await settle();
    asked('/work')[0].answer({}, 404); held.find((h) => !h.path.includes('/work'))!.answer([crew('watch')]);
    await expect(named).rejects.toThrow();
    expect([data.work.has('watch'), data.unread.has('crew watch')]).toEqual([false, true]);
});
it('a link to a crew opens its page here, and one to no crew doesn’t', () => {
    data.crews = [crew('watch')];
    expect(['/crew/watch', '/next/crew/Watch', '/crew/nobody'].map((u) => inside(u)?.path)).toEqual(['/next/crew/watch', '/next/crew/watch', undefined]);
});
