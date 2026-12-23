import { beforeEach, expect, it, vi } from 'vitest';
import { patch, send } from './batch.ts';

/** What was asked of the server, and how it answers each. */
interface Call { path: string; body: any; key?: string; keepalive: boolean; answer: (status: number, body: unknown) => Promise<void>; drop: () => Promise<void> }
let calls: Call[];
const settle = () => new Promise<void>((r) => setTimeout(r));
beforeEach(() => {
    calls = [];
    vi.stubGlobal('localStorage', { getItem: () => 'made-up' });
    vi.stubGlobal('fetch', (path: string, o: any) => new Promise((yes, no) => calls.push({
        path, body: JSON.parse(o.body), key: o.headers['Idempotency-Key'], keepalive: o.keepalive,
        answer: (status, body) => { yes(new Response(JSON.stringify(body), { status })); return settle(); },
        drop: () => { no(new TypeError('Failed to fetch')); return settle(); },
    })));
});
const ok = (id: string) => ({ issue_id: id, saved: true, status: 200, issue: { id }, detail: null });
const no = (id: string, status: number, detail: unknown) => ({ issue_id: id, saved: false, status, issue: null, detail });
const ask = (ids: string[], update = { status: 'todo' } as any) => ids.map((id) => patch(id, update, `key-${id}`).catch((e) => e));
const many = (n: number) => Array.from({ length: n }, (_, i) => `t${i}`);
/** Answer everything until nothing more is asked. */
const drain = async () => { for (let n = 0; n < calls.length; n++) await calls[n].answer(200, calls[n].path.endsWith('/batch') ? { results: calls[n].body.changes.map((c: any) => ok(c.issue_id)) } : { id: calls[n].path.split('/').pop() }); };

it('sends one change alone, as ever', async () => {
    const [a] = ask(['a']); await settle();
    expect(calls).toMatchObject([{ path: '/api/issues/a', body: { status: 'todo' }, key: 'key-a' }]);
    await calls[0].answer(200, { id: 'a' });
    expect(await a).toEqual({ id: 'a' });
});
it('sends what is asked together as one, and gives each its own answer', async () => {
    const [a, b, c] = ask(['a', 'b', 'c']); await settle();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ path: '/api/issues/batch', body: { changes: ['a', 'b', 'c'].map((id) => ({ issue_id: id, update: { status: 'todo' }, key: `key-${id}` })) } });
    await calls[0].answer(200, { results: [ok('a'), no('b', 409, { message: 'Close the sprint first.', error_code: 'sprint_in_arrears' }), no('c', 503, 'Busy')] });
    expect(await a).toEqual({ id: 'a' });
    expect(await b).toMatchObject({ status: 409, message: 'Close the sprint first.', code: 'sprint_in_arrears', detail: { message: 'Close the sprint first.' } });
    expect(await c).toMatchObject({ status: 503, message: 'Busy' });
});
it('never asks for more than the server takes at once, or more than a closing page may send', async () => {
    const all = ask(many(120)); await settle(); await drain();
    expect(calls.map((c) => c.body.changes.length)).toEqual([50, 50, 20]);
    expect(await Promise.all(all)).toEqual(many(120).map((id) => ({ id })));
    calls = [];
    const long = ask(many(20), { description: 'é'.repeat(900) }); await settle(); await drain();
    expect(calls.length).toBeGreaterThan(4);
    expect(calls.every((c) => c.keepalive && new Blob([JSON.stringify(c.body)]).size < 8000)).toBe(true);
    expect(await Promise.all(long)).toHaveLength(20);
});
it('sends one too long for that by itself', async () => {
    ask(['a'], { description: 'x'.repeat(9000) }); ask(['b']); await settle();
    expect(calls.map((c) => c.path)).toEqual(['/api/issues/a', '/api/issues/b']);
    await drain();
});
it('keeps four going, and gathers the rest', async () => {
    for (const id of many(4)) { ask([id]); await settle(); }
    const late = [...ask(['x']), ...ask(['y'])]; await settle();
    expect(calls).toHaveLength(4);
    await calls[0].answer(200, { id: 't0' });
    expect(calls).toHaveLength(5);
    expect(calls[4].body.changes.map((c: any) => c.issue_id)).toEqual(['x', 'y']);
    await drain(); expect(await Promise.all(late)).toEqual([{ id: 'x' }, { id: 'y' }]);
});
it('sends all that waits when the page goes', async () => {
    for (const id of many(4)) { ask([id]); await settle(); }
    ask(['x']); send(true);
    expect(calls).toHaveLength(5);
    await settle(); await drain(); expect(calls).toHaveLength(5);
});
it('says of each that the server wasn’t reached, so each is tried again', async () => {
    const all = ask(['a', 'b']); await settle(); await calls[0].drop();
    expect(await Promise.all(all)).toMatchObject([{ status: 0 }, { status: 0 }]);
    const busy = ask(['a', 'b']); await settle(); await calls[1].answer(503, { detail: 'Busy' });
    expect(await Promise.all(busy)).toMatchObject([{ status: 503 }, { status: 503 }]);
    expect(calls).toHaveLength(2);
});
it('asks one by one, with the same keys, when one spoils it for the rest', async () => {
    const all = ask(['a', 'b']); await settle(); await calls[0].answer(422, { detail: [{ msg: 'Too long' }] });
    expect(calls[1]).toMatchObject({ path: '/api/issues/a', key: 'key-a' }); await calls[1].answer(422, { detail: [{ msg: 'Too long' }] });
    expect(calls[2]).toMatchObject({ path: '/api/issues/b', key: 'key-b' }); await calls[2].answer(200, { id: 'b' });
    expect(await Promise.all(all)).toMatchObject([{ status: 422, message: 'Too long' }, { id: 'b' }]);
});
it('never leaves anybody without an answer', async () => {
    const all = ask(['a', 'b']); await settle(); await calls[0].answer(200, { results: [ok('a')] });
    expect(await Promise.all(all)).toMatchObject([{ id: 'a' }, { status: 0 }]);
});
