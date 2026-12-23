/** Each promise the module makes, against a server that's slow, that refuses and that drops the line. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Refusal, createChanges, same, type Change, type Changes, type Fields, type Moved, type Step } from './changes.ts';

interface Note { id: string; title: string; mood: string; text: string; tags: string[]; author: string; updated_at: string }

/** A server like ours: it does each key once, stamps what it changes, and pushes nothing by itself. */
class Server {
    notes = new Map<string, Note>();
    answers = new Map<string, { body: string; answer: any }>();
    writes: Fields[] = [];
    reads = 0;
    clock = 0;
    /** What happens to each request in turn; `ok` once these run out. */
    script: { to?: number; back?: number; refuse?: Refusal; drop?: 'before' | 'after' }[] = [];
    down = false;

    stamp() { return `2026-01-01T00:00:${String(++this.clock).padStart(2, '0')}Z`; }
    add(n: Partial<Note> & { id: string }) {
        const note = { title: '', mood: 'calm', text: '', tags: [], author: 'ada', updated_at: this.stamp(), ...n };
        this.notes.set(n.id, note);
        return structuredClone(note);
    }
    /** Somebody else, somewhere else. */
    other(id: string, to: Partial<Note>) { Object.assign(this.notes.get(id)!, to, { updated_at: this.stamp() }); return structuredClone(this.notes.get(id)!); }
    async write(c: Change, body: Fields): Promise<Note | null> {
        const how = this.script.shift() ?? {};
        if (this.down || how.drop === 'before') throw new Refusal('no line');
        await sleep(how.to ?? 10);
        if (how.refuse) throw how.refuse;
        const text = JSON.stringify([c.does, c.ref, body]), had = this.answers.get(c.key);
        let answer: Note | null;
        if (had) {
            if (had.body !== text && c.does !== 'drop') throw new Refusal('reused', 422, 'idempotency_key_reused');
            answer = had.answer;
        } else {
            this.writes.push(body);
            if (c.does === 'make') answer = this.add({ ...(body as Partial<Note>), id: `n${this.notes.size + 1 + this.writes.length}` });
            else if (!this.notes.has(c.ref)) throw new Refusal('not there', 404);
            else if (c.does === 'drop') { this.notes.delete(c.ref); answer = null; }
            else answer = this.other(c.ref, moved(this.notes.get(c.ref)!, body));
            this.answers.set(c.key, { body: text, answer });
        }
        await sleep(how.back ?? 10);
        if (how.drop === 'after') throw new Refusal('no line');
        return structuredClone(answer);
    }
    async read(id: string) {
        this.reads++;
        if (this.down) throw new Refusal('no line');
        await sleep(10);
        return structuredClone(this.notes.get(id) ?? null);
    }
}
/** Lists come as what was added and what was taken away. */
const moved = (n: Note, body: Fields) => ({ ...body, ...(body.tags ? { tags: [...n.tags.filter((t) => !(body.tags as Moved).drop.includes(t)), ...(body.tags as Moved).add] } : {}) }) as Partial<Note>;
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const no = (why = 'The budget is spent.', status = 409, code = '') => new Refusal(why, status, code);

let server: Server, app: Changes, news: Step[], disk: string, commented: string | null;
/** A page. Give it what an earlier one left on disk and it carries on from there. */
function page() {
    news = [];
    return createChanges({
        kinds: {
            note: {
                send: (c, body) => server.write(c, body), read: (id) => server.read(id), words: ['title', 'text'],
                draft: (id, body) => ({ id, title: '', mood: 'calm', text: '', tags: [], author: 'ada', updated_at: '', ...body }),
                twin: (n: Note, body) => n.author === 'ada' && n.text === body.text,
                touched: async () => commented, by: async () => 'Bo',
            },
            verdict: { send: async (c, body) => { await server.write({ ...c, does: 'set', ref: 'a' }, { mood: String(body.say) }); return null; }, hold: 7000, words: ['why'] },
        },
        changed() {}, news(s) { if (!news.includes(s)) news.push(s); }, save(log) { disk = JSON.stringify(log); },
    });
}
const after = (ms = 100) => vi.advanceTimersByTimeAsync(ms);
const shown = (id = 'a') => app.of<Note>('note').view.get(id);
const mood = (to: string, id = 'a') => app.act(`${id} is ${to}`, [{ kind: 'note', ref: id, set: { mood: to } }])!;
const left = () => news.flatMap((s) => s.left);

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-01-01T12:00:00Z') });
    server = new Server(); commented = null; disk = '[]';
    app = page();
    app.take('note', server.add({ id: 'a', title: 'Bread', text: 'Flour' }));
    app.take('note', server.add({ id: 'b', title: 'Soup' }));
});
afterEach(() => { vi.useRealTimers(); });

describe('a change', () => {
    it('shows at once, before the server has heard of it', async () => {
        mood('glad');
        expect(shown()!.mood).toBe('glad');
        expect(server.notes.get('a')!.mood).toBe('calm');
        await after();
        expect(server.notes.get('a')!.mood).toBe('glad');
        expect(app.status().waiting).toBe(0);
    });
    it('comes off again when it is refused, and says why', async () => {
        server.script = [{ refuse: no() }];
        mood('glad');
        await after();
        expect(shown()!.mood).toBe('calm');
        expect(left()).toMatchObject([{ reason: 'refused', why: 'The budget is spent.', kept: false }]);
        expect(app.undo()).toBeNull();
    });
    it('that changes nothing is nothing to undo', () => {
        expect(app.act('same', [{ kind: 'note', ref: 'a', set: { mood: 'calm' } }])).toBeNull();
        expect(app.undo()).toBeNull();
    });
});

describe('two quick changes to the same thing', () => {
    it('end on the second when the first is answered last', async () => {
        server.script = [{ back: 3000 }, {}];
        mood('glad'); await after(50); mood('cross');
        for (let n = 0; n < 40; n++) { expect(shown()!.mood).toBe('cross'); await after(100); }
        expect(server.notes.get('a')!.mood).toBe('cross');
    });
    it('end on the second when a push about the first arrives after both', async () => {
        mood('glad'); await after();
        const early = structuredClone(server.notes.get('a')!);
        mood('cross'); await after();
        app.take('note', early);
        expect(shown()!.mood).toBe('cross');
        await after();
        expect(shown()!.mood).toBe('cross');
    });
    it('both refused, end where they began', async () => {
        server.script = [{ to: 700, refuse: no() }, { to: 700, refuse: no() }];
        mood('glad'); mood('cross');
        await after(3000);
        expect(shown()!.mood).toBe('calm');
    });
    it('the first refused, the second undone, end on what was there before both', async () => {
        server.script = [{ refuse: no() }];
        mood('glad'); mood('cross');
        await after();
        expect(shown()!.mood).toBe('cross');
        app.undo();
        await after();
        expect(server.notes.get('a')!.mood).toBe('calm');
    });
    it('to different fields both stay', async () => {
        server.script = [{ back: 2000 }];
        mood('glad'); app.act('t', [{ kind: 'note', ref: 'a', set: { tags: ['x'] } }]);
        await after(4000);
        expect(server.notes.get('a')).toMatchObject({ mood: 'glad', tags: ['x'] });
    });
});

describe('a slow page load', () => {
    it('never covers a change made since it was asked for', async () => {
        const asked = app.ask(), old = [...server.notes.values()].map((n) => structuredClone(n));
        mood('glad');
        await after();
        app.takeAll('note', old, asked);
        expect(shown()!.mood).toBe('glad');
        await after();
        expect(shown()!.mood).toBe('glad');
    });
    it('still brings what somebody else did to the rest', async () => {
        const asked = app.ask();
        server.other('b', { mood: 'theirs' });
        const all = [...server.notes.values()].map((n) => structuredClone(n));
        mood('glad');
        await after();
        app.takeAll('note', all, asked);
        expect(shown('b')!.mood).toBe('theirs');
    });
    it('neither hides what was made since, nor brings back what was deleted', async () => {
        const asked = app.ask(), old = [...server.notes.values()].map((n) => structuredClone(n));
        app.act('new', [{ kind: 'note', make: { text: 'Hello' } }]);
        app.act('gone', [{ kind: 'note', ref: 'b', drop: {} }]);
        await after();
        app.takeAll('note', old, asked);
        expect([...app.of<Note>('note').view.values()].map((n) => n.text)).toEqual(['Flour', 'Hello']);
    });
    it('that says a thing has gone is believed when it was asked for afterwards', () => {
        app.takeAll('note', [server.notes.get('a')], app.ask());
        expect(shown('b')).toBeUndefined();
    });
    it('looks again when it can’t tell which is newer', async () => {
        const asked = app.ask(), old = structuredClone(server.notes.get('a')!);
        // The server changed this without stamping it, and we heard.
        server.notes.get('a')!.mood = 'moved';
        app.take('note', structuredClone(server.notes.get('a')!), app.ask());
        app.take('note', old, asked);
        await after();
        expect(shown()!.mood).toBe('moved');
    });
});

describe('what somebody wrote', () => {
    const write = (text: string, was?: string) => app.act('text', [{ kind: 'note', ref: 'a', set: { text }, ...(was === undefined ? {} : { was: { text: was } }) }])!;

    it('is kept when it is refused, and the screen says what the server has', async () => {
        server.script = [{ refuse: no('Something broke', 500) }];
        app.act('reply', [{ kind: 'note', make: { text: 'A long reply' } }]);
        await after();
        expect([...app.of<Note>('note').view.keys()]).toEqual(['a', 'b']);
        expect(app.kept()).toMatchObject([{ to: { text: 'A long reply' }, why: 'Something broke' }]);
        expect(left()).toMatchObject([{ reason: 'refused', kept: true }]);
    });
    it('is still kept on the next page', async () => {
        server.script = [{ refuse: no() }];
        app.act('reply', [{ kind: 'note', make: { text: 'A long reply' } }]);
        await after();
        app.leaving();
        const was = JSON.parse(disk);
        app = page(); app.adopt(was);
        await after();
        expect(app.kept()).toMatchObject([{ to: { text: 'A long reply' } }]);
        expect(server.writes).toEqual([]);
        app.retry(app.kept()[0].id);
        await after();
        expect(server.writes).toEqual([{ text: 'A long reply' }]);
        expect(app.kept()).toEqual([]);
    });
    it('takes what was to follow it along, and brings it when sent again', async () => {
        server.script = [{ refuse: no() }];
        app.act('reply and hand back', [{ kind: 'note', make: { text: 'Yes' }, line: 'a' }, { kind: 'note', ref: 'a', set: { mood: 'theirs now' }, line: 'a' }]);
        await after();
        expect(shown()!.mood).toBe('calm');
        expect(server.writes).toEqual([]);
        app.retry(app.kept()[0].id);
        await after();
        expect(server.writes).toEqual([{ text: 'Yes' }, { mood: 'theirs now' }]);
    });
    it('never goes over what somebody else wrote meanwhile, and isn’t lost either', async () => {
        server.other('a', { text: 'Flour and salt' });
        write('Flour, water');
        await after();
        expect(server.notes.get('a')!.text).toBe('Flour and salt');
        expect(shown()!.text).toBe('Flour and salt');
        expect(app.kept()).toMatchObject([{ to: { text: 'Flour, water' }, code: 'overtaken' }]);
        expect(left()).toMatchObject([{ reason: 'overtaken', fields: ['text'], by: 'Bo', kept: true }]);
        app.retry(app.kept()[0].id);
        await after();
        expect(server.notes.get('a')!.text).toBe('Flour, water');
    });
    it('counts from what the writer was looking at, not from what has arrived since', async () => {
        app.take('note', server.other('a', { text: 'Flour and salt' }));
        write('Flour, water', 'Flour');
        await after();
        expect(server.notes.get('a')!.text).toBe('Flour and salt');
        expect(app.kept()).toHaveLength(1);
    });
    it('can be taken back to edit', async () => {
        server.script = [{ refuse: no() }];
        write('Half an ide');
        await after();
        expect(app.discard(app.kept()[0].id)[0].to.text).toBe('Half an ide');
        expect(app.kept()).toEqual([]);
        expect(JSON.parse(disk)).toEqual([]);
    });
    it('is kept when it goes with a decision that is refused', async () => {
        app.take('verdict', { id: 'v' });
        server.script = [{ refuse: no('Someone has decided') }];
        app.act('sent back', [{ kind: 'verdict', ref: 'v', set: { say: 'no', why: 'Test it on a slow line' } }]);
        await after(8000);
        expect(app.kept()).toMatchObject([{ to: { why: 'Test it on a slow line' } }]);
    });
});

describe('undo', () => {
    it('puts back what one step did, all of it, and redo does it again', async () => {
        app.act('both', [{ kind: 'note', ref: 'a', set: { mood: 'glad' } }, { kind: 'note', ref: 'b', set: { mood: 'glad' } }]);
        await after();
        app.undo(); expect(shown()!.mood).toBe('calm'); await after();
        expect([...server.notes.values()].map((n) => n.mood)).toEqual(['calm', 'calm']);
        app.redo(); await after();
        expect([...server.notes.values()].map((n) => n.mood)).toEqual(['glad', 'glad']);
        app.undo(); await after();
        expect([...server.notes.values()].map((n) => n.mood)).toEqual(['calm', 'calm']);
    });
    it('never wipes what somebody else did since, and says who', async () => {
        mood('glad'); await after();
        app.take('note', server.other('a', { mood: 'theirs' }));
        app.undo();
        expect(shown()!.mood).toBe('theirs');
        await after();
        expect(server.notes.get('a')!.mood).toBe('theirs');
        expect(left()).toMatchObject([{ reason: 'overtaken', fields: ['mood'], by: 'Bo' }]);
    });
    it('nor what they did that we haven’t heard about', async () => {
        mood('glad'); await after();
        server.other('a', { mood: 'theirs' });
        app.undo();
        await after();
        expect(server.notes.get('a')!.mood).toBe('theirs');
        expect(shown()!.mood).toBe('theirs');
        expect(left()).toMatchObject([{ reason: 'overtaken' }]);
        expect(app.redo()).toBeNull();
    });
    it('leaves alone what they changed beside it', async () => {
        mood('glad'); await after();
        server.other('a', { title: 'Rye bread' });
        app.undo(); await after();
        expect(server.notes.get('a')).toMatchObject({ mood: 'calm', title: 'Rye bread' });
        expect(left()).toEqual([]);
    });
    it('takes back what it can of many, and names the rest', async () => {
        app.act('both', [{ kind: 'note', ref: 'a', set: { mood: 'glad' } }, { kind: 'note', ref: 'b', set: { mood: 'glad' } }]);
        await after();
        server.other('b', { mood: 'theirs' });
        app.undo(); await after();
        expect([...server.notes.values()].map((n) => n.mood)).toEqual(['calm', 'theirs']);
        expect(left().map((l) => l.change.ref)).toEqual(['b']);
    });
    it('of a tag leaves one that somebody else put on at the same moment', async () => {
        server.script = [{ to: 100 }];
        app.act('tag', [{ kind: 'note', ref: 'a', set: { tags: ['mine'] } }]); await after(50);
        server.other('a', { tags: ['theirs'] });
        await after(200);
        expect(shown()!.tags).toEqual(['theirs', 'mine']);
        app.undo(); await after();
        expect(server.notes.get('a')!.tags).toEqual(['theirs']);
    });
    it('takes away only the tag that was added', async () => {
        app.act('tag', [{ kind: 'note', ref: 'a', set: { tags: ['mine'] } }]); await after();
        server.other('a', { tags: ['mine', 'theirs'] });
        app.undo(); await after();
        expect(server.notes.get('a')!.tags).toEqual(['theirs']);
        app.redo(); await after();
        expect(server.notes.get('a')!.tags).toEqual(['theirs', 'mine']);
    });
    it('of something not sent yet sends nothing', async () => {
        server.script = [{ back: 1000 }];
        mood('glad'); await after(5); mood('cross');
        app.undo();
        expect(shown()!.mood).toBe('glad');
        await after(3000);
        expect(server.writes).toEqual([{ mood: 'glad' }]);
    });
    it('of something still on its way waits for it', async () => {
        server.script = [{ to: 1000 }];
        mood('glad'); await after(5);
        app.undo();
        expect(shown()!.mood).toBe('calm');
        await after(3000);
        expect(server.notes.get('a')!.mood).toBe('calm');
        expect(server.writes).toHaveLength(2);
    });
    it('takes back something made, and making it again keeps what was done to it', async () => {
        app.act('new', [{ kind: 'note', make: { text: 'Hello' } }]); await after();
        const id = [...app.of<Note>('note').view.keys()][2];
        mood('glad', id); await after();
        app.undo(); await after(); app.undo(); await after();
        expect(server.notes.size).toBe(2);
        app.redo(); await after(); app.redo(); await after();
        expect([...server.notes.values()][2]).toMatchObject({ text: 'Hello', mood: 'glad' });
        app.undo(); await after(); app.undo(); await after();
        expect(server.notes.size).toBe(2);
    });
    it('won’t delete what somebody else has worked on', async () => {
        app.act('new', [{ kind: 'note', make: { text: 'Hello' } }]); await after();
        commented = 'Bo';
        app.undo(); await after();
        expect(server.notes.size).toBe(3);
        expect(app.of('note').view.size).toBe(3);
        expect(left()).toMatchObject([{ reason: 'overtaken', by: 'Bo' }]);
    });
    it('says so when it is refused', async () => {
        mood('glad'); await after();
        server.script = [{ refuse: no() }];
        app.undo(); await after();
        expect(shown()!.mood).toBe('glad');
        expect(left()).toMatchObject([{ reason: 'refused' }]);
    });
});

describe('what the server can’t take back', () => {
    beforeEach(() => app.take('verdict', { id: 'v' }));
    const say = () => app.act('approved', [{ kind: 'verdict', ref: 'v', set: { say: 'yes' } }])!;
    const verdict = () => (app.of<any>('verdict').view.get('v') as any).say;

    it('shows at once, waits, and can be undone and redone until it goes', async () => {
        say(); expect(verdict()).toBe('yes');
        await after(6000); app.undo(); expect(verdict()).toBeUndefined();
        await after(9000); expect(server.writes).toEqual([]);
        app.redo(); expect(verdict()).toBe('yes');
        await after(8000); expect(server.writes).toEqual([{ mood: 'yes' }]);
    });
    it('afterwards undo changes nothing and says so', async () => {
        mood('glad'); await after(); say(); await after(8000);
        const back = app.undo()!;
        expect(back.left).toMatchObject([{ reason: 'final' }]);
        expect(verdict()).toBe('yes');
        expect(shown()!.mood).toBe('glad');
    });
    it('doesn’t hold up other changes', async () => {
        app.act('approved', [{ kind: 'verdict', ref: 'v', set: { say: 'yes' }, line: 'note:a' }]);
        mood('glad'); await after();
        expect(server.notes.get('a')!.mood).toBe('glad');
    });
});

describe('when the line drops', () => {
    it('keeps the change on the screen, says so, and sends it when the line is back', async () => {
        server.down = true;
        mood('glad'); await after(3000);
        expect(shown()!.mood).toBe('glad');
        expect(app.status()).toMatchObject({ waiting: 1, unreached: true });
        server.down = false; app.resume(); await after();
        expect(server.notes.get('a')!.mood).toBe('glad');
        expect(app.status()).toMatchObject({ waiting: 0, unreached: false });
    });
    it('finds out by itself that it is back', async () => {
        server.down = true; mood('glad'); await after(3000);
        server.down = false; await after(31_000);
        expect(server.notes.get('a')!.mood).toBe('glad');
    });
    it('does once what arrived though the answer didn’t', async () => {
        server.script = [{ drop: 'after' }];
        app.act('reply', [{ kind: 'note', make: { text: 'Once' } }]);
        await after(40_000);
        expect([...server.notes.values()].filter((n) => n.text === 'Once')).toHaveLength(1);
        expect([...app.of<Note>('note').view.values()].filter((n) => n.text === 'Once')).toHaveLength(1);
        expect(app.kept()).toEqual([]);
    });
    it('doesn’t go over what somebody else did while it was down', async () => {
        server.down = true; mood('glad'); await after();
        server.other('a', { mood: 'theirs' });
        server.down = false; app.resume(); await after();
        expect(server.notes.get('a')!.mood).toBe('theirs');
        expect(shown()!.mood).toBe('theirs');
        expect(left()).toMatchObject([{ reason: 'overtaken', by: 'Bo' }]);
    });
    it('tries again when the server is busy, in order', async () => {
        server.script = [{ refuse: new Refusal('busy', 503, 'idempotency_busy', null, 2) }];
        mood('glad'); mood('cross');
        await after(1000); expect(server.writes).toEqual([]);
        await after(3000); expect(server.writes).toEqual([{ mood: 'glad' }, { mood: 'cross' }]);
    });
    it('waits for whoever was signed out to sign in', async () => {
        server.script = [{ refuse: no('Who?', 401) }];
        mood('glad'); await after(60_000);
        expect(app.status()).toMatchObject({ signedOut: true, waiting: 1 });
        expect(shown()!.mood).toBe('glad');
        app.resume(); await after();
        expect(server.notes.get('a')!.mood).toBe('glad');
    });
});

describe('a page that closes', () => {
    /** The page is gone: nothing it was waiting for comes back to it. */
    const reopen = async () => { const was = JSON.parse(disk); app = page(); app.takeAll('note', [...server.notes.values()].map((n) => structuredClone(n)), app.ask()); app.adopt(was); await after(4000); };

    it('sends what it was holding back', async () => {
        app.take('verdict', { id: 'v' });
        app.act('approved', [{ kind: 'verdict', ref: 'v', set: { say: 'yes' } }]);
        await after(1000); app.leaving(); await after();
        expect(server.writes).toEqual([{ mood: 'yes' }]);
    });
    it('sends the last of several quick changes', async () => {
        server.script = [{ to: 50 }];
        mood('glad'); mood('cross'); mood('low');
        app.leaving(); await after();
        expect(server.writes).toEqual([{ mood: 'low' }, { mood: 'glad' }]);
        // The one already under way landed last. The next page notices.
        await reopen();
        expect(server.notes.get('a')!.mood).toBe('low');
    });
    it('sends only the last of the ones still waiting', async () => {
        app.act('new', [{ kind: 'note', make: { text: 'Hello' }, line: 'x' }]);
        for (const m of ['glad', 'cross', 'low']) app.act(m, [{ kind: 'note', ref: 'a', set: { mood: m }, line: 'x' }]);
        app.leaving(); await after();
        expect(server.writes).toHaveLength(2);
        expect(server.writes).toEqual(expect.arrayContaining([{ text: 'Hello' }, { mood: 'low' }]));
    });
    it('leaves what never arrived to the next page', async () => {
        server.down = true;
        mood('glad'); app.act('reply', [{ kind: 'note', make: { text: 'Hello' } }]);
        app.leaving(); await after();
        server.down = false; await reopen();
        expect(server.notes.get('a')!.mood).toBe('glad');
        expect([...server.notes.values()].map((n) => n.text)).toContain('Hello');
        await after(300);
        expect(JSON.parse(disk)).toEqual([]);
    });
    it('has nothing done twice when it did arrive', async () => {
        app.act('reply', [{ kind: 'note', make: { text: 'Once' } }]);
        const was = disk;
        app.leaving(); await after();
        disk = was; await reopen();
        expect([...server.notes.values()].filter((n) => n.text === 'Once')).toHaveLength(1);
        expect([...app.of<Note>('note').view.values()].filter((n) => n.text === 'Once')).toHaveLength(1);
    });
    it('gives what was on the wire time to land before the next one looks', async () => {
        // Low is asked for last and lands first; glad is still under way when the next page opens.
        server.script = [{ to: 2000 }, {}];
        mood('glad'); mood('low');
        app.leaving(); await after();
        await reopen(); await after(1000);
        expect(server.notes.get('a')!.mood).toBe('low');
        expect(shown()!.mood).toBe('low');
    });
    it('never goes over what somebody else has done by the time the next one opens', async () => {
        server.down = true; mood('glad'); app.leaving(); await after();
        server.down = false; server.other('a', { mood: 'theirs' });
        await reopen();
        expect(server.notes.get('a')!.mood).toBe('theirs');
        expect(left()).toMatchObject([{ reason: 'overtaken' }]);
    });
    it('asks about words too old to send without asking', async () => {
        server.down = true; app.act('reply', [{ kind: 'note', make: { text: 'Old news' } }]); app.leaving(); await after();
        server.down = false; vi.setSystemTime(Date.now() + 2 * 86400_000);
        await reopen();
        expect(server.writes).toEqual([]);
        expect(app.kept()).toMatchObject([{ to: { text: 'Old news' }, code: 'old' }]);
    });
    it('can have been working on something the server hadn’t named yet', async () => {
        server.down = true;
        app.act('new', [{ kind: 'note', make: { text: 'Hello' } }]);
        mood('glad', [...app.of('note').view.keys()][2]);
        app.leaving(); await after();
        server.down = false; await reopen(); await after();
        expect([...server.notes.values()][2]).toMatchObject({ text: 'Hello', mood: 'glad' });
    });
});

describe('something made here', () => {
    it('shows once, whether the push or the answer comes first', async () => {
        server.script = [{ back: 500 }];
        app.act('new', [{ kind: 'note', make: { text: 'Hello' } }]);
        await after(100);
        app.take('note', structuredClone([...server.notes.values()][2]));
        expect(app.of('note').view.size).toBe(3);
        await after(1000);
        expect(app.of('note').view.size).toBe(3);
    });
    it('can be changed before the server has named it', async () => {
        server.script = [{ back: 500 }];
        const step = app.act('new', [{ kind: 'note', make: { text: 'Hello' } }])!, ref = step.changes[0].ref;
        mood('glad', ref);
        expect(shown(ref)!.mood).toBe('glad');
        await after(1000);
        expect(shown(app.real(ref))!.mood).toBe('glad');
        expect([...server.notes.values()][2].mood).toBe('glad');
    });
    it('that was refused takes changes made to it along', async () => {
        server.script = [{ refuse: no() }];
        const ref = app.act('new', [{ kind: 'note', make: { text: 'Hello' } }])!.changes[0].ref;
        mood('glad', ref); await after();
        expect(app.status()).toMatchObject({ waiting: 0, kept: 1 });
        app.retry(app.kept()[0].id); await after();
        expect([...server.notes.values()][2]).toMatchObject({ text: 'Hello', mood: 'glad' });
    });
});

it('changes two thousand things in one step without stalling the page', async () => {
    const ids = Array.from({ length: 2000 }, (_, n) => `m${n}`);
    const asked = app.ask(), notes = ids.map((id) => server.add({ id }));
    app.takeAll('note', notes, asked, () => false);
    const t = performance.now();
    app.act('many', ids.map((id) => ({ kind: 'note', ref: id, set: { mood: 'glad' } })));
    expect(performance.now() - t).toBeLessThan(200);
    await after(20_000);
    expect(server.writes).toHaveLength(2000);
    expect(app.status().waiting).toBe(0);
});

it('sees no change between what was sent and what a server tidies', () => {
    expect(same(null, '')).toBe(true);
    expect(same('Hello\n', 'Hello')).toBe(true);
    expect(same(['b', 'a'], ['a', 'b'])).toBe(true);
    expect(same(0, null)).toBe(false);
});
