// @vitest-environment jsdom
/** What you said is in its box again when you undo it (CHT-2785). */
import { beforeEach, expect, it, vi } from 'vitest';

type Reply = { status: number; body: unknown };
let answer: (method: string) => Promise<Reply>;
vi.stubGlobal('fetch', async (_: string, o: RequestInit) => { const r = await answer(o.method!); return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status }); });
const never = () => new Promise<Reply>(() => {}), soon = () => new Promise((ok) => setTimeout(ok, 30));
const { answerOn, redo, remarkOn, undo } = await import('./acts.ts');
const { changes } = await import('./data.ts');
const { openDrafts, remark, reply } = await import('./writing.ts');
await import('./news.ts');

beforeEach(() => {
    answer = never;
    localStorage.clear(); openDrafts('ada', { full() {} });
    // Each on a ticket of its own, for what the one before left on its way holds up the rest.
    for (const [n, id] of ['i1', 'i2', 'i3'].entries()) changes.take('issue', { id, identifier: `ENG-${n + 1}`, project_id: 'p', title: 'One', status: 'todo', assignee_id: 'ada', updated_at: '2026-01-01T00:00:00Z' } as never);
});
it('an answer comes back with the question, and goes when it’s given after all', () => {
    answerOn('i1', 'Seven.', null, []);
    undo(); expect(reply.get('i1')).toBe('Seven.');
    redo(); expect(reply.get('i1')).toBe('');
});
it('ahead of what you’ve begun since, which stays', () => {
    answerOn('i1', 'Seven.', null, []); reply.set('i1', 'And another');
    undo(); expect(reply.get('i1')).toBe('Seven.\n\nAnd another');
    redo(); expect(reply.get('i1')).toBe('And another');
});
const posted = { id: 'c1', issue_id: 'i2', author_id: 'ada', author_name: null, content: 'Seven.', created_at: '2026-01-02T00:00:00Z' };
it('on a document too', () => {
    remarkOn('d1', 'Good.'); undo(); expect(remark.get('d1')).toBe('Good.');
});
it('one that can’t be taken back stays where it is, and only there', async () => {
    changes.begin();
    answer = async (m) => (m === 'POST' ? { status: 201, body: posted } : m === 'DELETE' ? { status: 403, body: { detail: 'No.' } } : { status: 200, body: [] });
    answerOn('i2', 'Seven.', null, []); await soon();
    undo(); await soon();
    expect([reply.get('i2'), changes.of('comment').view.has('c1')]).toEqual(['', true]);
});
it('one taken back on its way, and then refused, is only in its box', async () => {
    let say!: (r: Reply) => void;
    answer = (m) => (m === 'POST' ? new Promise((ok) => { say = ok; }) : never());
    const before = changes.kept().length;
    answerOn('i3', 'Eight.', null, []); await soon();
    undo(); say({ status: 422, body: { detail: 'No.' } }); await soon();
    expect([reply.get('i3'), changes.kept().length]).toEqual(['Eight.', before]);
});
