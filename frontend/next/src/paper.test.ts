// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { remarkOn } from './acts.ts';
import { changes, data } from './data.ts';
import { loadPaper } from './load.ts';
import { about } from './news.ts';
import type { Comment, Entry, Paper } from './types.ts';

const settle = async () => { for (let n = 0; n < 20; n++) await Promise.resolve(); await new Promise((r) => setTimeout(r)); };
let calls: { path: string; answer: (body: unknown) => Promise<void> }[] = [];
beforeEach(() => {
    calls = [];
    vi.stubGlobal('fetch', (path: string) => new Promise((yes) => calls.push({ path, answer: (body) => { yes(new Response(JSON.stringify(body))); return settle(); } })));
    data.papers.clear();
});
const said = (id: string, on: string) => ({ id, document_id: on, content: id, created_at: '2026-01-01T00:00:00Z' }) as unknown as Comment;
const paper = (id: string, content: string) => ({ id, title: 'A plan', content }) as Paper;
/** Answer everything one loading asks for next. */
const rest = async (from: number, comments: Comment[]) => { for (const c of calls.slice(from)) await c.answer(c.path.includes('/comments') ? comments : []); };

it('keeps the newer text when the answer to an older question comes last', async () => {
    const old = loadPaper('d1'); await calls[0].answer(paper('d1', 'old'));
    const [, a, b] = calls, next = loadPaper('d1'); await calls[3].answer(paper('d1', 'new')); await rest(4, []); await next;
    await a.answer([]); await b.answer([]); await old;
    expect(data.papers.get('d1')?.content).toBe('new');
});
it('leaves what was said elsewhere alone when a document is loaded', async () => {
    changes.takeAll('comment', [said('c0', 'd0')], changes.ask(), (c: Comment) => c.document_id === 'd0');
    const l = loadPaper('d1'); await calls[0].answer(paper('d1', 'x')); await rest(1, [said('c1', 'd1')]); await l;
    expect(['d0', 'd1'].map((id) => data.remarks.get(id)?.map((c) => c.id))).toEqual([['c0'], ['c1']]);
});
it('puts away the mentions you’ve read on that document when you answer, and no others', () => {
    const entry = (id: string, on: object) => ({ id, kind: 'mention', title: id, created_at: '2026-01-01T00:00:00Z', read_at: null, archived_at: null, ...on }) as unknown as Entry;
    changes.takeAll('comment', [said('c1', 'd1')], changes.ask(), (c: Comment) => c.document_id === 'd1');
    for (const e of [entry('read', { document_id: 'd1', comment_id: 'c1' }), entry('unseen', { document_id: 'd1', comment_id: 'c2' }), entry('elsewhere', { document_id: 'd2', comment_id: 'c3' }), entry('ticket', { issue_id: 'i1' })]) changes.take('entry', e);
    remarkOn('d1', 'Yes');
    expect(data.inbox.map((e) => e.id).sort()).toEqual(['elsewhere', 'ticket', 'unseen']);
});
it('says what taking back a comment on a document was', () => {
    data.papers.set('d1', paper('d1', ''));
    expect(about({ kind: 'comment', does: 'drop', ref: 'c1', to: { document_id: 'd1' } } as never).what).toBe('Taking back your comment on “A plan”');
});
