// @vitest-environment jsdom
/** Links between tickets, against a server that keeps one link to a pair as ours does. */
import { beforeEach, expect, it, vi } from 'vitest';
import { COMMANDS, alike, current, pickTie } from './commands.tsx';
import { relate, undo } from './acts.ts';
import { changes, data, openBlockers, tiesOf } from './data.ts';
import { load, loadTies } from './load.ts';
import { toasts } from './toasts.ts';
import { go, listKey, place, where } from './screen.ts';
import type { Issue } from './types.ts';

interface Row { id: string; issue_id: string; related_issue_id: string; relation_type: string }
let rows: Row[], state: Map<string, string>, refuse: ((method: string, path: string) => string | undefined) | null, n = 0, tick = 0, /** How long making a link's answer takes to come back. */ slow = 0;
const wait = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r)); };
const stamp = () => new Date(Date.UTC(2026, 0, 1) + ++tick * 1000).toISOString();
const ticket = (id: string, title = id, status = state.get(id)!) => ({ id, identifier: id.toUpperCase(), title, status, project_id: 'p', updated_at: stamp(), label_ids: [], labels: [] }) as unknown as Issue;
const row = (a: string, relation_type: string, b: string) => rows.push({ id: `r${++n}`, issue_id: a, related_issue_id: b, relation_type });
const said = () => rows.map((r) => `${r.issue_id} ${r.relation_type} ${r.related_issue_id}`).sort();
const seen = (id: string, r: Row) => (r.issue_id === id ? { ...r, direction: 'outgoing' } : { id: r.id, issue_id: id, related_issue_id: r.issue_id, relation_type: r.relation_type === 'blocks' ? 'blocked_by' : r.relation_type, direction: 'incoming' });
function serve(method: string, path: string, body: any): unknown {
    const [, id, tie] = /\/issues\/([^/?]+)(?:\/relations\/?([^?]*))?/.exec(path) ?? [];
    if (path.includes('/relations')) {
        if (method === 'GET') return rows.filter((r) => r.issue_id === id || r.related_issue_id === id).map((r) => seen(id, r));
        if (method === 'DELETE') { rows = rows.filter((r) => r.id !== tie); return null; }
        if (body.relation_type === 'duplicates') {
            const seen = new Set([body.related_issue_id]); for (const at of seen) for (const r of rows) if (r.issue_id === at && r.relation_type === 'duplicates') seen.add(r.related_issue_id);
            if (seen.has(id)) throw new Error(`${body.related_issue_id.toUpperCase()} is already a duplicate of ${id.toUpperCase()} through one or more other tickets`);
        }
        const to = body.related_issue_id, type = body.relation_type, held = rows.find((r) => r.issue_id === id && r.related_issue_id === to), back = rows.find((r) => r.issue_id === to && r.related_issue_id === id);
        if (held) { if (type !== 'relates_to') { held.relation_type = type; if (back?.relation_type === 'relates_to') rows = rows.filter((r) => r !== back); } return seen(id, held); }
        if (type === 'relates_to' && back) return seen(id, back);
        if (back?.relation_type === 'relates_to') rows = rows.filter((r) => r !== back);
        row(id, type, to); return seen(id, rows.at(-1)!);
    }
    if (method === 'PATCH' && body.status) state.set(id, body.status);
    return ticket(id);
}
beforeEach(async () => {
    rows = []; refuse = null; slow = 0; state = new Map(['a', 'b', 'c'].map((id) => [id, 'todo'])); toasts.length = 0;
    vi.stubGlobal('fetch', async (path: string, init: RequestInit = {}) => {
        const method = init.method ?? 'GET', no = refuse?.(method, path);
        if (no) return new Response(JSON.stringify({ detail: no }), { status: 409 });
        const body = init.body ? JSON.parse(init.body as string) : undefined;
        if (path.includes('/batch')) return new Response('', { status: 404 });
        if (path.includes('/issues/query')) return new Response(JSON.stringify({ issues: [] }));
        let answer: unknown; try { answer = serve(method, path, body); } catch (e) { return new Response(JSON.stringify({ detail: (e as Error).message }), { status: 400 }); }
        if (slow && method === 'POST') await new Promise((r) => setTimeout(r, slow));
        return answer === null ? new Response(null, { status: 204 }) : new Response(JSON.stringify(answer));
    });
    for (const id of ['a', 'b', 'c']) changes.take('issue', ticket(id), changes.ask());
    changes.takeAll('tie', [], changes.ask(), () => true); changes.begin(); await wait();
});
const toast = () => toasts.map((t) => `${t.text} ${t.detail ?? ''}`).join(' | ');

it('takes back what it made, and nothing that was there', async () => {
    row('b', 'relates_to', 'a'); relate(['a'], 'blocks', 'b'); await wait(); expect(said()).toEqual(['a blocks b']);
    undo(); await wait(); expect(said()).toEqual(['b relates_to a']);
});
it('leaves a link that was there already when you undo making it', async () => {
    row('a', 'relates_to', 'b'); relate(['a'], 'relates_to', 'b'); await wait(); undo(); await wait();
    expect(said()).toEqual(['a relates_to b']);
});
it('doesn’t say it’s related when it’s a repeat', async () => {
    row('a', 'duplicates', 'b'); relate(['a'], 'relates_to', 'b'); await wait();
    expect([said(), toast()]).toEqual([['a duplicates b'], expect.stringContaining('A is a repeat of B already')]);
    expect(tiesOf('a', 'duplicates')).toEqual(['b']);
});
it('keeps the old link when the new one is refused', async () => {
    row('a', 'relates_to', 'b'); await loadTies('a'); refuse = (m) => (m === 'POST' ? 'Cannot create relation: would close a blocking cycle' : undefined);
    relate(['a'], 'blocked_by', 'b'); await wait();
    expect([said(), toast()]).toEqual([['a relates_to b'], expect.stringContaining('B already waits for A')]);
});
it('puts back a link it took away for one that’s refused', async () => {
    row('a', 'duplicates', 'b'); await loadTies('a'); let once = true; refuse = (m) => (m === 'POST' && once ? (once = false, 'No.') : undefined);
    relate(['a'], 'blocks', 'b'); await wait(); expect(said()).toEqual(['a duplicates b']);
});
it('leaves the ticket as it was when it can’t be linked, and says so', async () => {
    refuse = (m) => (m === 'POST' ? 'Related issue not found' : undefined); relate(['a'], 'duplicates', 'b'); await wait();
    expect([state.get('a'), said(), toast()]).toEqual(['todo', [], expect.stringContaining('So A is Todo again')]);
});
it('doesn’t undo what somebody has made of it since', async () => {
    relate(['a'], 'relates_to', 'b'); await wait(); rows[0].relation_type = 'blocks'; undo(); await wait();
    expect(said()).toEqual(['a blocks b']);
});
it('says what it did to a ticket that was closed, and about an original that is', async () => {
    state.set('a', 'done'); state.set('b', 'canceled'); for (const id of ['a', 'b']) changes.take('issue', ticket(id), changes.ask());
    relate(['a'], 'duplicates', 'b'); expect(toast()).toBe('A marked as a repeat of B B is canceled itself'); await wait(); expect(state.get('a')).toBe('done');
});
const canceled = (...ids: string[]) => { for (const id of ids) { state.set(id, 'canceled'); changes.take('issue', ticket(id), changes.ask()); } };
it('never cancels the one that was kept as a repeat of its own repeat', async () => {
    row('a', 'duplicates', 'b'); canceled('a'); await loadTies('b');
    expect(relate(['b'], 'duplicates', 'a')).toBeNull(); await wait();
    expect([said(), state.get('b'), toast()]).toEqual([['a duplicates b'], 'todo', 'A is a repeat of B already, so B stays as it is. If that’s the wrong way round, reopen A and take that link off first.']);
    // Doing as it says, one of them is open at every step.
    toasts.length = 0; relate(['a'], 'duplicates', 'b'); expect(toast()).toBe('A no longer a repeat of B A is still canceled');
});
it('looks first when it didn’t know', async () => {
    row('a', 'duplicates', 'b'); canceled('a'); relate(['b'], 'duplicates', 'a'); await wait();
    expect([said(), state.get('b'), toast()]).toEqual([['a duplicates b'], 'todo', expect.stringContaining('A is a repeat of B already')]);
});
it('leaves a longer circle to the server, which knows if it’s still there', async () => {
    row('a', 'duplicates', 'c'); row('c', 'duplicates', 'b'); canceled('a', 'c'); await loadTies('c'); relate(['b'], 'duplicates', 'a'); await wait();
    expect([said(), state.get('b'), toast()]).toEqual([['a duplicates c', 'c duplicates b'], 'todo', expect.stringContaining('through one or more other tickets')]);
    rows = [rows[1]]; relate(['b'], 'duplicates', 'a'); await wait(); expect([said(), state.get('b')]).toEqual([['b duplicates a', 'c duplicates b'], 'canceled']);
});
it('does the rest of what was selected, and names what it left', async () => {
    row('c', 'duplicates', 'b'); await loadTies('c'); relate(['a', 'b'], 'duplicates', 'c'); await wait();
    expect([said(), state.get('a'), state.get('b')]).toEqual([['a duplicates c', 'c duplicates b'], 'canceled', 'todo']);
    expect(toast()).toBe('A canceled as a repeat of C C is a repeat of B already, so B stays as it is.');
    toasts.length = 0; expect(relate(['a', 'b'], 'duplicates', 'c')).toBeNull(); expect(toast()).toContain('C is a repeat of B already');
    row('c', 'duplicates', 'a'); await loadTies('c'); toasts.length = 0; relate(['a', 'b'], 'duplicates', 'c'); expect(toast()).toContain('C is a repeat of A, B already, so A, B stay as they are.');
});
it('keeps what it left selected in triage', async () => {
    data.projects = [{ id: 'p', key: 'ENG', name: 'Engine', color: '' }] as typeof data.projects; go('/next/ENG/triage'); expect(where().view).toBe('triage');
    row('c', 'duplicates', 'b'); await loadTies('c'); const p = place(listKey(where())), s = { issues: ['a', 'b'].map((id) => data.issues.get(id)!) } as Parameters<typeof pickTie>[2]; p.picked = new Set(['a', 'b']);
    pickTie('duplicates', '', s).items('c').find((i) => i.id === 'c')!.run!(); expect([...p.picked]).toEqual(['b']);
    go('/next');
});
it('only a repeat is refused so: anything else takes its place', async () => {
    row('a', 'duplicates', 'b'); await loadTies('a'); relate(['b'], 'blocks', 'a'); await wait(); expect(said()).toEqual(['b blocks a']);
    relate(['a'], 'blocks', 'b'); await wait(); expect(said()).toEqual(['a blocks b']);
});
it('still takes a repeat off when each is one of the other', async () => {
    row('a', 'duplicates', 'b'); row('b', 'duplicates', 'a'); canceled('a'); await loadTies('a');
    relate(['a'], 'duplicates', 'b'); await wait(); expect(said()).toEqual(['b duplicates a']);
});
it('doesn’t offer its own repeat as what it’s like', async () => {
    for (const [id, title] of [['a', 'Kettle boils dry'], ['b', 'Kettle boils over'], ['c', 'Something else']]) changes.take('issue', ticket(id, title), changes.ask());
    const like = () => pickTie('duplicates', '', { issues: [data.issues.get('b')!] } as Parameters<typeof pickTie>[2]), alikes = (m = like()) => [m.items('').filter((i) => i.section === 'Alike').length, m.unsure];
    expect(alikes()).toEqual([1, false]); row('a', 'duplicates', 'b'); await loadTies('b'); expect(alikes()).toEqual([0, true]);
});
it('adds it to those that lack it before it takes it off all', async () => {
    row('a', 'relates_to', 'c'); await loadTies('a'); relate(['a', 'b'], 'relates_to', 'c'); await wait(); expect(said()).toEqual(['a relates_to c', 'b relates_to c']);
    relate(['a', 'b'], 'relates_to', 'c'); await wait(); expect(said()).toEqual([]);
});
it('counts only open tickets as blocking', async () => {
    row('b', 'blocks', 'a'); await loadTies('a'); expect(openBlockers('a')).toEqual(['b']);
    changes.take('issue', ticket('b', 'b', 'done'), changes.ask()); expect(openBlockers('a')).toEqual([]);
});
it('forgets a link somebody took off', async () => {
    row('a', 'relates_to', 'b'); await loadTies('a'); expect(tiesOf('b', 'relates_to')).toEqual(['a']); rows = []; await loadTies('a'); expect(tiesOf('b', 'relates_to')).toEqual([]);
});
it('shows a link once while its answer is on the way', async () => {
    slow = 30; relate(['a'], 'blocks', 'b'); await wait(); expect(said()).toEqual(['a blocks b']);
    await loadTies('a'); expect(tiesOf('a', 'blocks')).toEqual(['b']);
    await new Promise((r) => setTimeout(r, 60)); expect(tiesOf('a', 'blocks')).toEqual(['b']);
});
it('keeps what it knows of other tickets, whatever it loads', async () => {
    row('a', 'relates_to', 'b'); await loadTies('a'); row('c', 'duplicates', 'b'); await loadTies('c');
    expect([tiesOf('a', 'relates_to'), tiesOf('c', 'duplicates')]).toEqual([['b'], ['b']]);
    await load.blockers(); expect([tiesOf('a', 'relates_to'), tiesOf('c', 'duplicates')]).toEqual([['b'], ['b']]);
});
it('finds what is alike, by the words few tickets have before those many do', () => {
    // Two that half the tickets have, or two that hardly any does.
    for (const [id, title] of Object.entries({ a: 'Kettle boils: invoices export', b: 'Invoices export header', c: 'Kettle never boils', d: 'Invoices export overdue', e: 'Export invoices colour', f: 'Invoices paid' })) changes.take('issue', ticket(id, title, 'todo'), changes.ask());
    for (const id of ['b', 'd', 'e']) changes.take('issue', ticket(id, data.issues.get(id)!.title, 'todo'), changes.ask());
    const got = alike([data.issues.get('a')!]).map((i) => i.id).filter((id) => id !== 'a');
    expect([got[0], got.length, got.includes('f')]).toEqual(['c', 4, false]);
});
it('has no keys for it while you fill in a new ticket', () => {
    const can = () => COMMANDS.filter((c) => c.keys?.[0].startsWith('m ')).map((c) => !!c.when?.()), at = place(listKey(where())); at.focus = 'a';
    expect(can()).toEqual([true, true, true, true]);
    current.draft = { issues: [], apply() {} }; expect(can()).toEqual([false, false, false, false]); current.draft = null;
});
it('says so when the ticket has gone while you were choosing', () => {
    changes.lose('issue', 'a'); expect(relate(['a'], 'duplicates', 'b')).toBeNull(); expect(toast()).toContain('isn’t there any more');
});
