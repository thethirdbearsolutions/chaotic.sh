/** Each promise the module makes, against a server that's slow, that refuses and that drops the line. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createOutbox } from './outbox.ts';
import { api, stillMe, token } from './server.ts';
import { expectKeepsPace } from '../../../testdata/run-away.ts';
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
    script: { to?: number; back?: number; refuse?: Refusal; drop?: 'before' | 'after'; /** The line goes after this long, and the server does it all the same. */ lost?: number }[] = [];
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
        const how = this.script.shift() ?? {}, done = this.work({ ...c }, body, how);
        return how.lost === undefined ? done : Promise.race([done, sleep(how.lost).then(() => { throw new Refusal('no line'); })]);
    }
    private async work(c: Change, body: Fields, how: Server['script'][0]): Promise<Note | null> {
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

let server: Server, app: Changes, news: Step[], disk: string, commented: string | null, about: { once: boolean; wait: boolean; live: boolean; together: boolean };
/** What `send` is given for these waits, as it does while other requests are out. */
const holding = new Set<string>();
/** A page. Give it what an earlier one left on disk and it carries on from there. */
function page() {
    news = [];
    return createChanges({
        kinds: {
            note: {
                recall: (c) => holding.delete(c.ref),
                send: (c, body) => (holding.has(c.ref) ? new Promise(() => {}) : server.write(c, body)), read: (id) => server.read(id), words: ['title', 'text'],
                draft: (id, body) => ({ id, title: '', mood: 'calm', text: '', tags: [], author: 'ada', updated_at: '', ...body }),
                twin: (n: Note, body) => n.author === 'ada' && n.text === body.text,
                touched: async () => commented, by: async () => 'Bo', once: about.once, together: () => about.together,
            },
            verdict: { send: async (c, body) => { await server.write({ ...c, does: 'set', ref: 'a' }, { mood: String(body.say) }); return null; }, hold: 7000, words: ['why'], read: null, once: true, touched: null },
        },
        changed() {}, news(s) { if (!news.includes(s)) news.push(s); }, save(log) { disk = JSON.stringify(log); }, wait: about.wait, live: () => about.live,
    });
}
const whole = () => true;
const after = (ms = 100) => vi.advanceTimersByTimeAsync(ms);
const shown = (id = 'a') => app.of<Note>('note').view.get(id);
const mood = (to: string, id = 'a') => app.act(`${id} is ${to}`, [{ kind: 'note', ref: id, set: { mood: to } }])!;
const left = () => news.flatMap((s) => s.left);

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-01-01T12:00:00Z') });
    server = new Server(); commented = null; disk = '[]'; holding.clear(); about = { once: true, wait: false, live: false, together: false };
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
        app.takeAll('note', old, asked, whole);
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
        app.takeAll('note', all, asked, whole);
        expect(shown('b')!.mood).toBe('theirs');
    });
    it('neither hides what was made since, nor brings back what was deleted', async () => {
        const asked = app.ask(), old = [...server.notes.values()].map((n) => structuredClone(n));
        app.act('new', [{ kind: 'note', make: { text: 'Hello' } }]);
        app.act('gone', [{ kind: 'note', ref: 'b', drop: {} }]);
        await after();
        app.takeAll('note', old, asked, whole);
        expect([...app.of<Note>('note').view.values()].map((n) => n.text)).toEqual(['Flour', 'Hello']);
    });
    it('that says a thing has gone is believed when it was asked for afterwards', () => {
        app.takeAll('note', [server.notes.get('a')], app.ask(), whole);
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

describe('leaving on purpose', () => {
    it('counts what is held back, and sends it when hurried', async () => {
        app.take('verdict', { id: 'v' });
        app.act('approved', [{ kind: 'verdict', ref: 'v', set: { say: 'yes' } }]);
        await after(1000);
        expect(app.status()).toMatchObject({ waiting: 0, held: 1 });
        app.hurry();
        expect(app.status()).toMatchObject({ waiting: 1, held: 0 });
        await after();
        expect(server.writes).toEqual([{ mood: 'yes' }]);
        expect(app.status()).toMatchObject({ waiting: 0, held: 0 });
    });
});

describe('a page that closes', () => {
    /** The page is gone: nothing it was waiting for comes back to it. */
    const reopen = async () => { const was = JSON.parse(disk); app = page(); app.takeAll('note', [...server.notes.values()].map((n) => structuredClone(n)), app.ask(), whole); app.adopt(was); await after(4000); };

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

describe('two thousand things in one step', () => {
    function many(count: number) {
        const ids = Array.from({ length: count }, (_, n) => `m${n}`);
        const asked = app.ask(), notes = ids.map((id) => server.add({ id }));
        app.takeAll('note', notes, asked, () => false);
        return () => app.act('many', ids.map((id) => ({ kind: 'note', ref: id, set: { mood: 'glad' } })));
    }

    it('all change', async () => {
        many(2000)(); await after(20_000);
        expect(server.writes).toHaveLength(2000);
        expect(app.status().waiting).toBe(0);
    });

    it("don't stall the page", () => {
        expectKeepsPace((count) => { vi.clearAllTimers(); server = new Server(); app = page(); return many(count); }, 20, 2000);
    });
});

it('sees no change between what was sent and what a server tidies', () => {
    expect(same(null, '')).toBe(true);
    expect(same('Hello\n', 'Hello')).toBe(true);
    expect(same(['b', 'a'], ['a', 'b'])).toBe(true);
    expect(same(0, null)).toBe(false);
});

const all = () => [...server.notes.values()].map((n) => structuredClone(n));
/** A kind that says as little as it may. */
const full = (kinds: any) => Object.fromEntries(Object.entries<any>(kinds).map(([k, v]) => [k, { read: null, once: false, touched: null, ...v }]));
const mk = (kinds: any, sv = (_: Change[], _closing: boolean) => {}) => createChanges({ kinds: full(kinds), changed() {}, news(s) { if (!news.includes(s)) news.push(s); }, save: sv });

function store(cap = 1e9) {
    const m = new Map<string, string>();
    const size = () => [...m.values()].reduce((a, v) => a + v.length, 0);
    vi.stubGlobal('localStorage', new Proxy({ getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => m.delete(k),
        setItem: (k: string, v: string) => { if (size() - (m.get(k)?.length ?? 0) + v.length > cap) throw new Error('Quota'); m.set(k, v); } },
        { ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }));
    return m;
}

/** Each of these got through once. */
describe('found in review', () => {
    afterEach(() => { vi.unstubAllGlobals(); });

    it('two quick changes end on the second, whatever lines they are in', async () => {
        server.script = [{}, { to: 500 }, {}];
        app.act('reply+hand back', [{ kind: 'note', make: { text: 'Yes' }, line: 'a' }, { kind: 'note', ref: 'a', set: { mood: 'glad' }, line: 'a' }]);
        await after(50); mood('cross'); await after(5000);
        expect([server.notes.get('a')!.mood, shown()!.mood]).toEqual(['cross', 'cross']);
    });
    it('keeps words written on something that vanished meanwhile', async () => {
        app.lose('note', 'a');
        const s = app.act('text', [{ kind: 'note', ref: 'a', set: { text: 'an hour of work' }, was: { text: 'Flour' } }]);
        await after();
        expect(s === null && app.kept().length === 0 && news.length === 0).toBe(false);
    });
    it('keeps the words of something deleted, when bringing it back is refused', async () => {
        app.act('del', [{ kind: 'note', ref: 'a', drop: { text: 'Flour, long' } }]); await after();
        server.script = [{ refuse: no('broke', 500) }];
        app.undo(); await after();
        expect(app.kept()).toHaveLength(1);
    });
    it('an undo as the page closes never wipes what somebody else did and we hadn’t heard', async () => {
        mood('glad'); await after(); server.other('a', { mood: 'theirs' });
        app.undo(); app.leaving(); await after();
        expect(server.notes.get('a')!.mood).toBe('theirs');
    });
    it('nor do words', async () => {
        server.other('a', { text: 'Bo wrote' });
        app.act('t', [{ kind: 'note', ref: 'a', set: { text: 'mine' } }]); app.leaving(); await after();
        const was = JSON.parse(disk); app = page(); app.takeAll('note', all(), app.ask(), whole); app.adopt(was); await after(5000);
        expect(server.notes.get('a')!.text === 'Bo wrote' || left().length > 0).toBe(true);
    });
    it('an answer repeated later doesn’t cover what has happened since', async () => {
        server.script = [{ drop: 'after' }];
        app.act('reply', [{ kind: 'note', make: { text: 'Once' } }]); await after(50);
        const id = [...server.notes.keys()][2];
        app.take('note', server.other(id, { mood: 'theirs' }));
        await after(60_000);
        expect(shown(id)!.mood).toBe('theirs');
    });
    it('nor bring back what has been deleted', async () => {
        server.script = [{ drop: 'after' }];
        app.act('reply', [{ kind: 'note', make: { text: 'Once' } }]); await after(50);
        const id = [...server.notes.keys()][2];
        server.notes.delete(id); app.lose('note', id);
        await after(60_000);
        expect(shown(id)).toBeUndefined();
    });
    it('something done long ago isn’t reported refused, or done twice', async () => {
        server.script = [{ drop: 'after' }];
        app.act('reply', [{ kind: 'note', make: { text: 'Once' } }]); await after(50);
        const w = server.write.bind(server); const t0 = Date.now();
        server.write = async (c, b) => { if (server.answers.has(c.key) && Date.now() - t0 > 86400_000) throw new Refusal('This write was already done, more than 24 hours ago', 409, 'idempotency_key_expired', { original_refused: false }); return w(c, b); };
        vi.setSystemTime(Date.now() + 2 * 86400_000); app.resume(); await after(60_000);
        const k = app.kept(); if (k.length) app.retry(k[0].id); await after();
        expect([k.length, [...server.notes.values()].filter((n) => n.text === 'Once').length]).toEqual([0, 1]);
    });
    it('something that only looks like what’s being made is shown in the end', async () => {
        const old = server.add({ id: 'old', text: '+1' });
        server.script = [{ back: 300 }];
        app.act('reply', [{ kind: 'note', make: { text: '+1' } }]); await after(5);
        const asked = app.ask(); app.takeAll('note', [...all().filter((n) => ['a', 'b', 'old'].includes(n.id))], asked, whole);
        await after(5000);
        expect(shown('old')).toEqual(old);
    });
    it('a change made before the last page’s arrive still ends last', async () => {
        server.script = [{ to: 1500 }];
        mood('glad'); app.leaving(); const was = JSON.parse(disk); await after(100);
        about.wait = true;
        app = page(); app.takeAll('note', all(), app.ask(), whole);
        mood('cross'); app.adopt(was); app.begin();
        const first = shown()!.mood; await after(8000);
        expect([first, shown()!.mood, server.notes.get('a')!.mood, left().map((l) => l.reason)]).toEqual(['cross', 'cross', 'cross', []]);
    });
    it('what goes with a decision waits for it', async () => {
        app.take('verdict', { id: 'v' });
        server.script = [{ refuse: no('Someone has decided') }];
        app.act('send back', [{ kind: 'verdict', ref: 'v', set: { say: 'no', why: 'x' }, line: 'q' }, { kind: 'note', ref: 'b', set: { mood: 'theirs now' }, line: 'q' }]);
        await after(9000);
        expect(app.kept()).toHaveLength(1);
        expect(server.notes.get('b')!.mood).toBe('calm');
    });
    it('a page brought back by the Back button goes on sending', async () => {
        app.leaving(); await after(); mood('glad'); app.resume(); await after(60_000);
        expect(server.notes.get('a')!.mood).toBe('glad');
    });
    it('believes an answer it has no way to check', async () => {
        let v = 'x';
        const p = mk({ setting: { send: async (_c: Change, b: any) => { await sleep(100); v = b.v; await sleep(100); return { id: 's', v }; } } });
        p.take('setting', { id: 's', v: 'x' });
        p.act('s', [{ kind: 'setting', ref: 's', set: { v: 'y' } }]); await after(50);
        p.take('setting', { id: 's', v: 'x' }); await after(1000);
        expect([v, (p.of<any>('setting').view.get('s') as any).v]).toEqual(['y', 'y']);
    });
    it('asks nothing more after a plain change', async () => {
        const p = mk({ note: { send: async (c: Change, b: Fields) => { const n = await server.write(c, b); p.take('note', structuredClone(n)); return { ...n, warnings: [], parent_prompt: null }; }, read: (id: string) => server.read(id) } });
        p.takeAll('note', all(), p.ask(), whole); server.reads = 0;
        for (const m of ['x', 'y', 'z']) { p.act(m, [{ kind: 'note', ref: 'a', set: { mood: m } }]); await after(500); }
        expect(server.reads).toBe(0);
    });
    it('a new thing’s id is put right inside a list too', async () => {
        const bodies: any[] = [];
        const p = mk({ label: { send: async (_c: Change, b: Fields) => { await sleep(50); return { id: 'L1', ...b }; }, draft: (id: string, b: Fields) => ({ id, ...b }) }, note: { send: async (_c: Change, b: Fields) => { bodies.push(structuredClone(b)); return null; } } });
        p.takeAll('note', all(), p.ask(), whole);
        const ref = p.act('l', [{ kind: 'label', make: { name: 'bug' } }])!.changes[0].ref;
        p.act('t', [{ kind: 'note', ref: 'a', set: { tags: [ref] } }]); await after(1000);
        expect(bodies[0].tags.add).toEqual(['L1']);
    });
    it('undoing something new takes along what was done to it', async () => {
        server.down = true; mood('x', 'b'); await after(50);
        const ref = app.act('new', [{ kind: 'note', make: { text: 'Hi' } }])!.changes[0].ref;
        app.act('tag', [{ kind: 'note', ref, set: { mood: 'glad' } }], { forget: true });
        app.undo(); server.down = false; app.resume(); await after(100_000);
        expect(app.status().waiting).toBe(0);
    });
    it('my own second edit isn’t somebody else’s, though the server tidied the first', async () => {
        const o = server.other.bind(server); server.other = (id, to) => o(id, to.title ? { ...to, title: to.title + '.' } : to);
        server.script = [{ back: 200 }];
        app.act('t', [{ kind: 'note', ref: 'a', set: { title: 'One' } }]); await after(30);
        app.act('t', [{ kind: 'note', ref: 'a', set: { title: 'Two' } }]); await after(3000);
        expect([server.notes.get('a')!.title, left().map((l) => l.reason)]).toEqual(['Two.', []]);
    });
    it('sees four spaces before a line, and no order in a list', async () => {
        app.take('note', server.add({ id: 'c', tags: ['x', 'y'], text: 'code' }));
        expect(app.act('order', [{ kind: 'note', ref: 'c', set: { tags: ['y', 'x'] } }])).toBeNull();
        app.act('indent', [{ kind: 'note', ref: 'c', set: { text: '    code' } }]); await after();
        expect(server.notes.get('c')!.text).toBe('    code');
    });
    it('a clock put back doesn’t hold a decision for an hour', async () => {
        app.take('verdict', { id: 'v' });
        app.act('ok', [{ kind: 'verdict', ref: 'v', set: { say: 'yes' } }]);
        vi.setSystemTime(Date.now() - 3600_000); await after(60_000);
        expect([server.writes.length, app.status().waiting]).toEqual([1, 0]);
    });
    it('leaves on disk what it doesn’t know how to do', () => {
        const strange = { id: 'z', key: 'k', kind: 'doc', ref: 'new:1', does: 'make', to: { text: 'words' }, was: {}, line: 'l', step: 's', made: 1, due: 0, state: 'refused', with: 'z' } as Change;
        expect(app.adopt([strange])).toEqual([strange]);
    });
    it('a page that crashed as it sent leaves no wrong value behind', async () => {
        mood('glad'); const was = JSON.parse(disk); await after(100);
        server.other('a', { mood: 'calm' });
        app = page(); app.takeAll('note', all(), app.ask(), whole); app.adopt(was); await after(8000);
        expect(shown()!.mood).toBe(server.notes.get('a')!.mood);
    });
    it('isn’t sent twice where the server doesn’t know keys: it asks', async () => {
        const w = server.write.bind(server); server.write = (c, b) => w({ ...c, key: String(Math.random()) }, b);
        about.once = false; app = page();
        app.act('reply', [{ kind: 'note', make: { text: 'Once' } }]); app.leaving(); await after();
        const was = JSON.parse(disk); app = page(); app.takeAll('note', all(), app.ask(), whole); app.adopt(was); await after(5000);
        expect([...server.notes.values()].filter((n) => n.text === 'Once')).toHaveLength(1);
        expect(app.kept()).toMatchObject([{ to: { text: 'Once' }, code: 'unsure' }]);
    });
    it('hands over in a browser with no room for two copies', async () => {
        const m = store(3000); vi.stubGlobal('navigator', {});
        let full = 0;
        const A = createOutbox('ada', { full() { full++; } }); server.down = true;
        const pa = mk({ note: { send: (c: Change, b: Fields) => server.write(c, b), words: ['text'] } }, (l, c) => void A.save(l, c));
        pa.act('w', [{ kind: 'note', make: { text: 'w'.repeat(1500) } }]); pa.leaving(); expect(full).toBe(0); expect(m.size).toBe(1);
        const B = createOutbox('ada', { full() { full++; } });
        const pb = mk({ note: { send: (c: Change, b: Fields) => server.write(c, b), words: ['text'] } }, (l) => void B.save(l));
        await B.take((l) => pb.adopt(l));
        await after();
        expect([[...m.keys()].filter((k) => k.startsWith('chaotic_next_unsent')).length, full]).toEqual([1, 0]);
    });
    it('over plain http, a page taken for gone gives up what another has', async () => {
        store(); vi.stubGlobal('navigator', {});
        const A = createOutbox('ada', { full() {} }), B = createOutbox('ada', { full() {} });
        const ks = { note: { send: (c: Change, b: Fields) => server.write(c, b), words: ['text'] } };
        const own = (box: ReturnType<typeof createOutbox>) => createChanges({ kinds: full(ks), changed() {}, news() {}, save: (l, c) => void box.save(l, c), taken: box.taken }); const pa = own(A); server.script = [{ refuse: no() }];
        pa.act('w', [{ kind: 'note', make: { text: 'Reply' } }]); await after(500);
        vi.setSystemTime(Date.now() + 25 * 3600_000);
        const pb = own(B); await B.take((l) => pb.adopt(l));
        for (const p of [pa, pb]) for (const c of p.kept()) p.retry(c.id);
        await after(1000);
        expect([...server.notes.values()].filter((n) => n.text === 'Reply')).toHaveLength(1);
    });
    it('one person’s words never go out under another’s name', async () => {
        const m = store(); token.set('ADA'); let up = false; const seen: string[] = [];
        vi.stubGlobal('fetch', async (_: string, i: any) => { if (!up) throw new TypeError('x'); seen.push(i.headers.Authorization + ' ' + i.body); return new Response('{"id":"n9"}', { status: 201 }); });
        const p = mk({ note: { send: (c: Change, b: Fields) => api('POST', '/issues/x/comments', b, { key: c.key }), words: ['text'] } });
        p.act('w', [{ kind: 'note', make: { text: 'Ada says' } }]); await after(100);
        m.set('chaotic_token', 'BOB'); up = true; await after(60_000);
        expect(seen.filter((s) => s.includes('BOB') && s.includes('Ada says'))).toEqual([]);
    });
    it('a list that can’t be read doesn’t stop the others', async () => {
        const m = store(); vi.stubGlobal('navigator', {});
        m.set('chaotic_next_unsent:ada:0', '{bad'); m.set('chaotic_next_unsent:ada:1', JSON.stringify({ shape: 1, at: Date.now(), closed: true, log: [{ id: 'x' }] }));
        const got: any[] = []; await createOutbox('ada', { full() {} }).take((l) => { got.push(...l); }).catch(() => {});
        expect(got).toHaveLength(1);
    });
    it('keeps the order things were done in, whatever the clock said', async () => {
        server.down = true; mood('glad'); vi.setSystemTime(Date.now() - 3600_000); mood('cross');
        // a crash: `leaving` never ran
        const was = JSON.parse(disk); server.down = false; app = page(); app.takeAll('note', all(), app.ask(), whole); app.adopt(was); await after(9000);
        expect(server.notes.get('a')!.mood).toBe('cross');
    });
    it('a page brought back doesn’t bring back what another has dealt with', async () => {
        const m = store(); vi.stubGlobal('navigator', {}); void m;
        const ks = { note: { send: (c: Change, b: Fields) => server.write(c, b), read: (i: string) => server.read(i), words: ['text'] } };
        const pg = () => { const box = createOutbox('ada', { full() {} }); const p = createChanges({ kinds: full(ks), changed() {}, news() {}, save: (l, c) => void box.save(l, c), taken: box.taken }); return { box, p }; };
        const A = pg(); A.p.takeAll('note', all(), A.p.ask(), whole);
        server.script = [{ refuse: no() }, { back: 500 }];
        A.p.act('w', [{ kind: 'note', make: { text: 'Reply' } }]); await after(50);
        A.p.act('m', [{ kind: 'note', ref: 'a', set: { mood: 'glad' } }]); await after(20);
        A.p.leaving();
        const B = pg(); B.p.takeAll('note', all(), B.p.ask(), whole); await B.box.take((l) => B.p.adopt(l)); B.p.retry(B.p.kept()[0].id);
        await after(5000);
        const C = pg(); C.p.takeAll('note', all(), C.p.ask(), whole); await C.box.take((l) => C.p.adopt(l));
        expect(C.p.kept()).toEqual([]);
    });
});

describe('found in the second review', () => {
    afterEach(() => { vi.unstubAllGlobals(); });
    const base = { read: null, once: true, touched: null };
    const boxed = (kinds: any) => { const box = createOutbox('ada', { full() {} }); const p = createChanges({ kinds, changed() {}, news() {}, save: (l, c) => void box.save(l, c), taken: box.taken }); p.takeAll('note', all(), p.ask(), whole); return { box, p }; };
    const nk = () => ({ note: { ...base, send: (c: Change, b: Fields) => server.write(c, b), read: (i: string) => server.read(i), words: ['text'], draft: (id: string, b: Fields) => ({ id, ...b }) } });
    const reopen = async (ms: number) => { const was = JSON.parse(disk); app = page(); app.takeAll('note', all(), app.ask(), whole); app.adopt(was); await after(ms); };
    it('what was sent as the page closed, and died, goes when it comes back', async () => {
        server.script = [{ drop: 'before' }];
        app.takeAll('note', all(), app.ask(), whole);
        about.live = true; server.script = [{ to: 10, drop: 'before' }];
        app.act('hold', [{ kind: 'note', make: { text: 'x' }, line: 'note:a' }]); // keeps a's line busy, so `leaving` sends the next
        mood('glad');
        server.down = true; app.leaving(); await after(1000);
        server.down = false; app.resume(); await after(60_000);
        expect([server.notes.get('a')!.mood, app.status().waiting]).toEqual(['glad', 0]);
    });
    it('so does a decision held back', async () => {
        app.take('verdict', { id: 'v' });
        app.act('ok', [{ kind: 'verdict', ref: 'v', set: { say: 'yes' } }]);
        server.down = true; app.leaving(); await after(1000); server.down = false; app.resume(); await after(60_000);
        expect([server.writes.length, app.status().waiting]).toEqual([1, 0]);
    });
    it('so does an undo that was still looking', async () => {
        mood('glad'); await after(); app.undo(); app.leaving(); await after(100);
        app.resume(); await after(60_000);
        expect([server.notes.get('a')!.mood, app.status().waiting]).toEqual(['calm', 0]);
    });
    it('a page whose list was taken goes on working', async () => {
        store(); vi.stubGlobal('navigator', {});
        const A = boxed(nk()); server.down = true;
        A.p.act('m', [{ kind: 'note', ref: 'a', set: { mood: 'glad' } }]); await after(50); A.p.leaving();
        const B = boxed(nk()); await B.box.take(B.p.adopt); server.down = false; B.p.resume(); await after(9000);
        A.p.resume(); await after(1000);
        A.p.act('w', [{ kind: 'note', make: { text: 'brand new words' } }]); await after(5000);
        expect([[...server.notes.values()].some((n) => n.text === 'brand new words'), A.p.kept().length]).toEqual([true, 0]);
       
    });
    it('over plain http too, after a sleep', async () => {
        store(); vi.stubGlobal('navigator', {});
        const A = boxed(nk()); server.script = [{ refuse: no() }];
        A.p.act('w', [{ kind: 'note', make: { text: 'refused' } }]); await after(500);
        vi.setSystemTime(Date.now() + 6 * 60_000); // asleep: no timers ran
        const B = boxed(nk()); await B.box.take(B.p.adopt);
        A.p.act('w', [{ kind: 'note', make: { text: 'one' } }]); await after(500);
        A.p.act('w', [{ kind: 'note', make: { text: 'two' } }]); await after(500);
        expect([...server.notes.values()].map((n) => n.text).filter((t) => t === 'one' || t === 'two')).toEqual(['one', 'two']);
       
    });
    it('of two closed pages’ changes, the later wins', async () => {
        server.down = true; mood('glad'); app.leaving(); const one = JSON.parse(disk);
        vi.setSystemTime(Date.now() + 60_000);
        app = page(); app.takeAll('note', all(), app.ask(), whole); mood('cross'); app.leaving(); const two = JSON.parse(disk);
        server.down = false; app = page(); app.takeAll('note', all(), app.ask(), whole);
        app.adopt(one); app.adopt(two); await after(20_000);
        expect([server.notes.get('a')!.mood, left().length]).toEqual(['cross', 0]);
    });
    it('a repeated answer doesn’t cover newer news where there’s no way to look', async () => {
        const p = createChanges({ kinds: { note: { ...base, send: (c, b) => server.write(c, b) } }, changed() {}, news() {}, save() {} });
        p.takeAll('note', all(), p.ask(), whole); server.script = [{ drop: 'after' }];
        p.act('g', [{ kind: 'note', ref: 'a', set: { mood: 'glad' } }]); await after(30);
        p.take('note', server.other('a', { mood: 'theirs' })); await after(30_000);
        expect(p.of<Note>('note').view.get('a')!.mood).toBe('theirs');
    });
    it('something made long ago strands nothing that was done to it', async () => {
        server.script = [{ drop: 'after' }];
        const ref = app.act('new', [{ kind: 'note', make: { text: 'Once' } }])!.changes[0].ref;
        mood('glad', ref); await after(50);
        const w = server.write.bind(server), t0 = Date.now();
        server.write = async (c, b) => { if (server.answers.has(c.key) && Date.now() - t0 > 86400_000) throw new Refusal('done', 409, 'idempotency_key_expired', { original_refused: false }); return w(c, b); };
        vi.setSystemTime(Date.now() + 2 * 86400_000); app.resume(); await after(120_000);
        expect([app.status().waiting, news.length > 0 || [...server.notes.values()][2].mood === 'glad']).toEqual([0, true]);
    });
    it('nor under the name of somebody who signs in on this very page', async () => {
        store(); let up = false; const seen: string[] = []; token.set('ADA');
        vi.stubGlobal('fetch', async (_: string, i: any) => { if (!up) throw new TypeError('x'); seen.push(i.headers.Authorization + i.body); return new Response('{"id":"n9"}', { status: 201 }); });
        const p = createChanges({ kinds: { note: { ...base, send: (c, b) => api('POST', '/x', b, { key: c.key }), words: ['text'] } }, changed() {}, news() {}, save() {} });
        p.act('w', [{ kind: 'note', make: { text: 'Ada says' } }]); await after(100);
        token.set('BOB'); up = true; p.resume(); await after(60_000);
        expect(seen).toEqual([]);
    });
    it('undoing something new keeps what was written on it', async () => {
        server.down = true; mood('x', 'b'); await after(50);
        const ref = app.act('new', [{ kind: 'note', make: { text: 'Ticket' } }])!.changes[0].ref;
        app.act('comment', [{ kind: 'note', make: { text: 'a long comment', on: ref } }], { forget: true });
        app.undo(); app.redo(); server.down = false; app.resume(); await after(60_000);
        const texts = [...server.notes.values()].map((n) => n.text);
        expect(texts.includes('a long comment') || app.kept().length > 0 || left().length > 0).toBe(true);
    });
    it('as it closes, what goes with a decision still waits for it', async () => {
        app.take('verdict', { id: 'v' }); server.script = [{ refuse: no('Someone has decided') }];
        app.act('send back', [{ kind: 'verdict', ref: 'v', set: { say: 'no', why: 'x' }, line: 'q' }, { kind: 'note', ref: 'b', set: { mood: 'theirs now' }, line: 'q' }]);
        await after(1000); app.leaving(); await after();
        server.script = [{ refuse: no('Someone has decided') }]; await reopen(9000);
        expect([app.kept().length, server.notes.get('b')!.mood]).toEqual([1, 'calm']);
    });
    it('is asked about, not done twice, where nobody can look', async () => {
        let done = 0;
        const p = createChanges({ kinds: { attest: { ...base, once: false, send: async () => { done++; await sleep(5); throw new Refusal('no line'); } } }, changed() {}, news() {}, save() {} });
        p.take('attest', { id: 'r', note: '' }); p.act('a', [{ kind: 'attest', ref: 'r', set: { note: 'did it' } }]); await after(20_000);
        expect(done).toBe(1);
    });
    it('signing out writes nothing back as the page closes', async () => {
        const m = store(); vi.stubGlobal('navigator', {}); server.script = [{ refuse: no() }];
        const A = boxed(nk()); A.p.act('w', [{ kind: 'note', make: { text: 'private words' } }]); await after(500);
        await A.box.clear(); expect(m.size).toBe(0);
        A.p.leaving();
        expect([...m.values()].join()).not.toContain('private words');
    });
    it('nor is what was thrown away sent next time', async () => {
        store(); vi.stubGlobal('navigator', {}); server.down = true;
        const A = boxed(nk()); A.p.act('w', [{ kind: 'note', make: { text: 'never mind' } }]); await after(500);
        await A.box.clear(); A.p.leaving(); server.down = false;
        const B = boxed(nk()); await B.box.take(B.p.adopt); await after(5000);
        expect([...server.notes.values()].some((n) => n.text === 'never mind')).toBe(false);
    });
    it('as it closes, folds nothing into a change that has to wait', async () => {
        app.take('verdict', { id: 'v' }); server.down = true; mood('x', 'a'); await after(50);
        mood('glad', 'b');
        app.act('send back', [{ kind: 'verdict', ref: 'v', set: { say: 'no', why: 'x' }, line: 'q' }, { kind: 'note', ref: 'b', set: { mood: 'theirs now' }, line: 'q' }]);
        app.leaving(); server.down = false;
        const w = server.write.bind(server); server.write = async (c, b) => { if (c.kind === 'verdict') throw no('Someone has decided'); return w(c, b); };
        await reopen(30_000);
        const said = left().some((l) => l.change.to.mood === 'glad') || app.group(app.kept()[0]?.id).some((c) => c.to.mood === 'glad');
        expect([server.notes.get('b')!.mood, said]).toEqual(['glad', false]);
    });
    it('words with nowhere to go stay where they are', async () => {
        server.down = true; mood('x', 'b'); await after(50);
        const ref = app.act('new', [{ kind: 'note', make: { text: 'Ticket' } }])!.changes[0].ref;
        app.act('text', [{ kind: 'note', ref, set: { text: 'a long description' } }], { forget: true });
        app.undo(); expect(app.kept().length).toBe(1); server.down = false; app.resume(); await after(5000);
        app.retry(app.kept()[0].id); await after(120_000);
        expect([app.kept().length, app.status().waiting]).toEqual([1, 0]);
    });
    it('on the next page too', async () => {
        const ref = (server.script = [{ drop: 'after' }], app.act('new', [{ kind: 'note', make: { text: 'Once' } }])!.changes[0].ref);
        app.act('t', [{ kind: 'note', ref, set: { text: 'an hour of work' } }]); await after(50);
        server.script = [{ refuse: new Refusal('done', 409, 'idempotency_key_expired', { original_refused: false }) }]; await after(9000);
        expect(app.kept()).toMatchObject([{ code: 'strayed' }]);
        app.retry(app.kept()[0].id); await after(1000); app.leaving(); await reopen(60_000);
        expect([app.kept().length, app.status().waiting]).toEqual([1, 0]);
    });
    it('frees words an earlier page left waiting for something nobody makes', async () => {
        const c = { id: 'z', key: 'k', kind: 'note', ref: 'new:gone', does: 'set', to: { text: 'words' }, was: {}, line: 'l', step: 's', made: Date.now(), due: 0, state: 'waiting' } as Change;
        app.adopt([c]); await after(9000);
        expect([app.kept().map((k) => k.code), app.status().waiting]).toEqual([['strayed'], 0]);
    });
    it('storage emptied under an open page isn’t another page taking over', async () => {
        const m = store(); vi.stubGlobal('navigator', {}); server.script = [{ refuse: no() }];
        const A = boxed(nk()); A.p.act('w', [{ kind: 'note', make: { text: 'my words' } }]); await after(500); expect(A.p.kept().length).toBe(1);
        m.clear(); A.p.act('m', [{ kind: 'note', ref: 'a', set: { mood: 'glad' } }]); await after(500);
        expect([A.p.kept().length, JSON.parse([...m.values()][0]).log.length]).toEqual([1, 1]);
    });
    it('nor is somebody signing out in another tab', async () => {
        store(); vi.stubGlobal('navigator', {}); server.script = [{ refuse: no() }];
        const A = boxed(nk()); A.p.act('w', [{ kind: 'note', make: { text: 'my words' } }]); await after(500);
        const B = boxed(nk()); vi.setSystemTime(Date.now() + 6 * 60_000);
        await B.box.clear(); A.p.act('m', [{ kind: 'note', ref: 'a', set: { mood: 'glad' } }]); await after(500);
        expect(A.p.kept().length).toBe(1);
    });
    it('a repeated answer doesn’t cover what was heard of a new thing since', async () => {
        const p = createChanges({ kinds: { note: { ...base, send: (c, b) => server.write(c, b), words: ['text'], twin: (t: Note, b) => t.text === b.text, draft: (id, b) => ({ id, ...b }) } }, changed() {}, news() {}, save() {} });
        server.script = [{ drop: 'after' }]; p.act('w', [{ kind: 'note', make: { text: 'Hi' } }]); await after(30);
        const id = [...server.notes.keys()].at(-1)!; p.take('note', server.other(id, { mood: 'theirs' })); await after(20_000);
        expect(p.of<Note>('note').view.get(id)!.mood).toBe('theirs');
    });
    it('a page that has come back keeps its list from others', async () => {
        store(); vi.stubGlobal('navigator', {}); server.down = true;
        const A = boxed(nk()); A.p.act('w', [{ kind: 'note', make: { text: 'mine' } }]); A.p.leaving(); A.p.resume();
        const B = boxed(nk()); await B.box.take(B.p.adopt);
        expect([A.p.status().waiting, B.p.status().waiting]).toEqual([1, 0]);
    });
    it('says so when another page has taken over', async () => {
        store(); vi.stubGlobal('navigator', {}); server.down = true;
        const told: Step[] = [], box = createOutbox('ada', { full() {} });
        const p = createChanges({ kinds: nk(), changed() {}, news(s) { told.push(s); }, save: (l, c) => void box.save(l, c), taken: box.taken });
        p.act('w', [{ kind: 'note', make: { text: 'mine' } }]); p.leaving();
        const B = boxed(nk()); await B.box.take(B.p.adopt);
        p.resume();
        expect([p.status().waiting, told.at(-1)?.left.map((l) => l.reason)]).toEqual([0, ['elsewhere']]);
        expect(p.undo()).toBeNull();
    });
    it('goes back to work the moment it is brought back, if nobody took its list', async () => {
        server.down = true; mood('glad'); app.leaving(); await after(1000); server.down = false;
        app.resume(); expect(shown()!.mood).toBe('glad'); await after(9000);
        expect([server.notes.get('a')!.mood, app.status().waiting]).toEqual(['glad', 0]);
    });
    it('a refusal heard by a page that has closed is told by the next', async () => {
        server.script = [{ to: 500, refuse: no() }, { refuse: no() }];
        mood('glad'); app.leaving(); await after(1000);
        expect(JSON.parse(disk)).toHaveLength(1);
        await reopen(9000);
        expect(left()).toMatchObject([{ reason: 'refused' }]);
    });
    it('goes on with the rest after a lost answer it can’t ask about again', async () => {
        about.once = false; app = page(); app.takeAll('note', all(), app.ask(), whole);
        server.script = [{ drop: 'after' }];
        app.act('x', [{ kind: 'note', make: { text: 'x' } }]); mood('glad'); await after(50); mood('low', 'b');
        await after(9000);
        expect([app.kept()[0].code, server.notes.get('b')!.mood, app.status().waiting]).toEqual(['unsure', 'low', 0]);
    });
    it('sends again what the server said it hadn’t done', async () => {
        about.once = false; app = page();
        server.script = [{ refuse: no('busy', 503) }];
        app.act('x', [{ kind: 'note', make: { text: 'x' } }]); await after(9000);
        expect([server.writes.length, app.kept().length]).toEqual([1, 0]);
    });
    it('asks about what an older page may have sent, and never sends it as it closes', async () => {
        const sent: string[] = [];
        const p = () => createChanges({ kinds: { attest: { ...base, once: false, words: ['note'], send: async () => { sent.push('x'); await sleep(5); throw new Refusal('no line'); } } }, changed() {}, news() {}, save(l) { disk = JSON.stringify(l); }, wait: true });
        const one = p(); one.take('attest', { id: 'r', note: '' }); one.act('a', [{ kind: 'attest', ref: 'r', set: { note: 'did it' } }]); one.begin(); one.leaving();
        const two = p(); two.take('attest', { id: 'r', note: '' }); two.adopt(JSON.parse(disk)); two.begin(); two.leaving(); await after();
        const three = p(); three.take('attest', { id: 'r', note: '' }); three.adopt(JSON.parse(disk)); three.begin(); await after(9000);
        expect([sent.length, three.kept().map((c) => c.code)]).toEqual([1, ['unsure']]);
    });
    it('tries the line again after giving up on one', async () => {
        about.once = false; app = page(); app.takeAll('note', all(), app.ask(), whole);
        server.down = true; app.act('x', [{ kind: 'note', make: { text: 'x' } }]); await after(50); server.down = false;
        await after(5000); mood('glad'); await after();
        expect(server.notes.get('a')!.mood).toBe('glad');
    });
    it('says nothing of a refusal once another page sees to it', async () => {
        store(); const told: Step[] = [], box = createOutbox('ada', { full() {} });
        const p = createChanges({ kinds: nk(), changed() {}, news(s) { told.push(s); }, save: (l, c) => void box.save(l, c), taken: box.taken });
        server.script = [{ to: 500, refuse: no() }];
        p.act('w', [{ kind: 'note', make: { text: 'mine' } }]); await after(10);
        p.leaving(); const B = boxed(nk()); await B.box.take(B.p.adopt); p.resume(); await after(1000);
        expect(told.flatMap((s) => s.left.map((l) => l.reason))).toEqual(['elsewhere']);
    });
    it('leaves it to the next page to say what a look found as this one closed', async () => {
        mood('glad'); await after(); server.other('a', { mood: 'theirs' });
        app.undo(); app.leaving(); await after(1000);
        await reopen(9000);
        expect([server.notes.get('a')!.mood, left().map((l) => l.reason)]).toEqual(['theirs', ['overtaken']]);
    });
    it('puts kept words on the thing they were written on, once it’s made again', async () => {
        server.down = true; mood('x', 'b'); await after(50);
        const ref = app.act('new', [{ kind: 'note', make: { text: 'Ticket' } }])!.changes[0].ref;
        app.act('comment', [{ kind: 'note', make: { text: 'a long comment', author: ref } }], { forget: true });
        app.undo(); app.redo(); app.retry(app.kept()[0].id);
        server.down = false; app.resume(); await after(9000);
        const n = [...server.notes.values()];
        expect(n.find((x) => x.text === 'a long comment')!.author).toBe(n.find((x) => x.text === 'Ticket')!.id);
    });
    it('as it closes, sends nothing it hadn’t yet begun to', async () => {
        about.wait = true; app = page(); app.takeAll('note', all(), app.ask(), whole);
        mood('glad'); app.leaving(); await after();
        expect(server.writes).toEqual([]); expect(JSON.parse(disk)).toHaveLength(1);
    });
    it('asks with the old key when old words are sent again', async () => {
        server.script = [{ drop: 'after' }];
        app.act('w', [{ kind: 'note', make: { text: 'Once' } }]); await after(50);
        const was = JSON.parse(disk);
        vi.setSystemTime(Date.now() + 25 * 3600_000);
        app = page(); app.adopt(was); await after();
        expect(app.kept()).toMatchObject([{ code: 'old' }]);
        app.retry(app.kept()[0].id); await after(9000);
        expect([...server.notes.values()].filter((n) => n.text === 'Once')).toHaveLength(1);
    });
    it('looks at what an expired change left behind', async () => {
        server.script = [{ refuse: new Refusal('done', 409, 'idempotency_key_expired', { original_refused: false }) }];
        server.other('a', { mood: 'since' }); mood('glad'); await after(1000);
        expect(shown()!.mood).toBe('since');
    });
    it('knows something made long ago when it has come across it', async () => {
        server.script = [{ drop: 'after' }];
        const ref = app.act('new', [{ kind: 'note', make: { text: 'Once' } }])!.changes[0].ref; mood('glad', ref); await after(50);
        app.take('note', [...server.notes.values()].at(-1));
        server.script = [{ refuse: new Refusal('done', 409, 'idempotency_key_expired', { original_refused: false }) }];
        await after(9000);
        expect([[...server.notes.values()].at(-1)!.mood, app.status().waiting]).toEqual(['glad', 0]);
    });
    it('forgets a likeness that has gone', async () => {
        server.script = [{ to: 500, refuse: no() }];
        app.act('new', [{ kind: 'note', make: { text: 'Twin' } }]); await after(5);
        const twin = server.add({ id: 'z', text: 'Twin' }); app.take('note', twin); app.lose('note', 'z');
        await after(1000);
        expect(shown('z')).toBeUndefined();
    });
});

/** What the promises rest on, each of which could be taken out without the rest noticing. */
describe('quietly', () => {
    const reopen = async (ms = 4000) => { const was = JSON.parse(disk); app = page(); app.takeAll('note', all(), app.ask(), whole); app.adopt(was); await after(ms); };
    it('looks when a push says less than we know', async () => {
        const early = structuredClone(server.notes.get('a')!);
        app.take('note', server.other('a', { mood: 'new' })); server.reads = 0;
        app.take('note', early);
        expect(shown()!.mood).toBe('new');
        expect(server.reads).toBe(1);
    });
    it('asks for no more than six things at once', async () => {
        let most = 0, now = 0;
        const write = server.write.bind(server);
        server.write = async (c, b) => { most = Math.max(most, ++now); try { return await write(c, b); } finally { now--; } };
        app.act('many', Array.from({ length: 20 }, (_, n) => ({ kind: 'note', make: { text: `${n}` } }))); await after(1000);
        expect([most, server.writes.length]).toEqual([6, 20]);
    });
    it('an undo isn’t overwritten by what it undoes, still on its way when the line went', async () => {
        for (const together of [false, true]) {
            about.together = together;
            server.script = [{ to: 5000, lost: 20 }];
            mood('glad'); await after(50); app.undo();
            await after(20_000);
            expect([server.notes.get('a')!.mood, shown()!.mood, app.status().waiting]).toEqual(['calm', 'calm', 0]);
        }
    });
    it('asked again with the same key, it looks whether it’s still so, and does it anew if not', async () => {
        server.script = [{ drop: 'after' }];
        mood('glad'); await after(50); server.notes.get('a')!.mood = 'calm';
        await after(20_000);
        expect([server.notes.get('a')!.mood, app.status().waiting, server.writes.length]).toEqual(['glad', 0, 2]);
    });
    it('what hasn’t left yet is undone without being sent', async () => {
        about.together = true; holding.add('a');
        app.act('both', [{ kind: 'note', ref: 'a', set: { mood: 'glad' } }, { kind: 'note', ref: 'b', set: { mood: 'glad' } }]);
        await after(); app.undo(); await after(1000);
        expect([server.notes.get('a')!.mood, server.notes.get('b')!.mood, app.status().waiting]).toEqual(['calm', 'calm', 0]);
        expect(server.writes.map((w) => w.mood)).toEqual(['glad', 'calm']);
        app.redo(); await after(1000);
        expect([server.notes.get('a')!.mood, server.notes.get('b')!.mood]).toEqual(['glad', 'glad']);
    });
    it('many that failed together are tried again as soon as one would be', async () => {
        about.together = true;
        for (let n = 0; n < 40; n++) app.take('note', server.add({ id: `m${n}` }));
        server.script = Array.from({ length: 40 }, () => ({ lost: 10, to: 50 }));
        app.act('many', Array.from({ length: 40 }, (_, n) => ({ kind: 'note', ref: `m${n}`, set: { mood: 'glad' } })));
        await after(2500); expect(app.status().waiting).toBe(0);
    });
    it('but any number, where they go together', async () => {
        about.together = true;
        let most = 0, now = 0;
        const write = server.write.bind(server);
        server.write = async (c, b) => { most = Math.max(most, ++now); try { return await write(c, b); } finally { now--; } };
        for (let n = 0; n < 20; n++) app.take('note', server.add({ id: `m${n}` }));
        const all = Array.from({ length: 20 }, (_, n) => ({ kind: 'note', ref: `m${n}`, set: { mood: 'glad' } }));
        app.act('many', all); await vi.advanceTimersByTimeAsync(0);
        expect(most).toBe(20);
        await after(1000); expect(app.status().waiting).toBe(0);
        // Looking first, too.
        most = 0; app.undo(); await after(2000); expect(most).toBe(20);
        expect([...server.notes.values()].filter((n) => n.mood === 'glad')).toHaveLength(0);
        about.together = false; most = 0;
        app.act('again', all); await after(2000);
        expect([most, app.status().waiting]).toEqual([6, 0]);
    });
    it('looks before sending what has waited a while', async () => {
        server.script = [{ back: 12_000 }];
        app.act('x', [{ kind: 'note', make: { text: 'x' }, line: 'q' }]);
        app.act('y', [{ kind: 'note', ref: 'a', set: { mood: 'glad' }, line: 'q' }]);
        await after(1000); server.other('a', { mood: 'theirs' }); await after(20_000);
        expect(server.notes.get('a')!.mood).toBe('theirs');
    });
    it('as it closes, leaves alone what it knows somebody else has changed', async () => {
        server.script = [{ to: 500 }];
        app.act('x', [{ kind: 'note', make: { text: 'x' }, line: 'q' }]);
        app.act('y', [{ kind: 'note', ref: 'a', set: { mood: 'glad' }, line: 'q' }]);
        app.take('note', server.other('a', { mood: 'theirs' }));
        app.leaving(); await after(1000);
        expect(server.notes.get('a')!.mood).toBe('theirs');
    });
    it('as it closes, sends words and undo when it would have heard', async () => {
        about.live = true;
        mood('glad'); await after(); app.undo();
        app.act('t', [{ kind: 'note', ref: 'b', set: { text: 'Water' } }]);
        app.leaving(); await after();
        expect([server.notes.get('a')!.mood, server.notes.get('b')!.text]).toEqual(['calm', 'Water']);
    });
    it('as it closes, doesn’t delete what somebody may have worked on', async () => {
        app.act('new', [{ kind: 'note', make: { text: 'Hello' } }]); await after();
        commented = 'Bo'; app.undo(); app.leaving(); await after(1000);
        expect(server.notes.size).toBe(3);
    });
    it('sends what an old page was holding back, without holding it again', async () => {
        app.take('verdict', { id: 'v' });
        app.act('ok', [{ kind: 'verdict', ref: 'v', set: { say: 'yes' } }]);
        await reopen(3500);
        expect(server.writes).toEqual([{ mood: 'yes' }]);
    });
    it('takes each change over once', async () => {
        server.down = true; mood('glad'); await after(10);
        app.adopt(JSON.parse(disk));
        expect(app.status().waiting).toBe(1);
    });
    it('tells the outbox when it’s closing', async () => {
        const said: boolean[] = [];
        const p = createChanges({ kinds: full({ note: { send: async () => null } }), changed() {}, news() {}, save(_l, c) { said.push(c); } });
        p.take('note', { id: 'a', mood: 'calm' }); p.act('x', [{ kind: 'note', ref: 'a', set: { mood: 'glad' } }]); p.leaving();
        expect(said).toEqual([false, true]);
    });
    it('is content to delete what has gone already', async () => {
        server.notes.delete('b');
        app.act('gone', [{ kind: 'note', ref: 'b', drop: {} }]); await after();
        expect([left(), app.status().waiting, shown('b')]).toEqual([[], 0, undefined]);
    });
    it('sends nothing twice when the page closes while it looks', async () => {
        about.live = true;
        app.act('t', [{ kind: 'note', ref: 'a', set: { text: 'Water' } }]); await after(5);
        const sent = vi.spyOn(server, 'write');
        app.leaving(); await after();
        expect(sent).toHaveBeenCalledTimes(1);
    });
    it('doesn’t lay an old answer over newer news, though it can’t look', async () => {
        server.script = [{ back: 500 }];
        mood('glad'); await after(100);
        app.take('note', server.other('a', { mood: 'theirs' }));
        const read = vi.spyOn(server, 'read').mockRejectedValue(new Refusal('no line'));
        await after(1000);
        expect(shown()!.mood).toBe('theirs');
        read.mockRestore();
    });
    it('goes on looking until it has seen', async () => {
        const read = vi.spyOn(server, 'read').mockRejectedValueOnce(new Refusal('no line'));
        const early = structuredClone(server.notes.get('a')!);
        app.take('note', { ...early, mood: 'wrong', updated_at: '2026-01-01T00:00:59Z' }); app.take('note', early);
        await after(100); expect(shown()!.mood).toBe('wrong');
        await after(3000); expect([shown()!.mood, read.mock.calls.length]).toEqual(['calm', 2]);
    });
    it('keeps the order of two changes to one thing in lines of their own', async () => {
        server.script = [{ to: 500 }, {}];
        mood('glad'); app.act('low', [{ kind: 'note', ref: 'a', set: { mood: 'low' }, line: 'x' }]);
        await after(2000);
        expect(server.notes.get('a')!.mood).toBe('low');
    });
    /** The last page asked for High. This one asks for Low, which has to wait behind something slow. */
    const lowAfterHigh = async (arrived: boolean) => {
        server.down = !arrived; server.script = [{ to: 1500 }, { to: 9000 }];
        mood('high'); app.leaving();
        await after(); server.down = false;
        await reopen(0);
        app.act('slow', [{ kind: 'note', make: { text: 'x' }, line: 'q' }]);
        app.act('low', [{ kind: 'note', ref: 'a', set: { mood: 'low' }, line: 'q' }]);
    };
    it('knows its own hand from two pages ago', async () => {
        await lowAfterHigh(true); mood('medium');
        await after(4000);
        app.leaving(); await after(); await reopen(8000);
        expect([server.notes.get('a')!.mood, left()]).toEqual(['medium', []]);
    });
    it('undoes back to what the last page asked for, though that never arrived', async () => {
        await lowAfterHigh(false);
        await after(4000);
        app.undo(); await after(12_000);
        expect([server.notes.get('a')!.mood, shown()!.mood]).toEqual(['high', 'high']);
    });
    it('undoes against what the server kept, not what was sent', async () => {
        const other = server.other.bind(server);
        server.other = (id, to) => other(id, to.title ? { ...to, title: `${to.title}.` } : to);
        app.act('t', [{ kind: 'note', ref: 'a', set: { title: 'Rye' } }]); await after();
        app.undo(); await after();
        expect([server.notes.get('a')!.title, left()]).toEqual(['Bread.', []]);
    });
    it('waits as long as the server asks', async () => {
        server.script = [{ refuse: new Refusal('busy', 503, '', null, 20) }];
        mood('glad'); await after(15_000); expect(server.writes).toEqual([]);
        await after(6000); expect(server.writes).toHaveLength(1);
    });
    it('names what it could not do to something that has gone', () => {
        app.lose('note', 'b');
        const step = app.act('both', [{ kind: 'note', ref: 'a', set: { mood: 'glad' } }, { kind: 'note', ref: 'b', set: { mood: 'glad' } }])!;
        expect([step.changes.length, step.left.map((l) => [l.reason, l.change.ref])]).toEqual([1, [['gone', 'b']]]);
    });
    /** Two notes in one line, all of it or none, as canceling a ticket and linking it are. */
    const both = () => app.act('both', [{ kind: 'note', ref: 'a', set: { mood: 'glad' }, line: 'x', whole: true }, { kind: 'note', make: { mood: 'new' }, line: 'x', whole: true }])!;
    const there = () => [server.notes.get('a')!.mood, server.notes.size, shown()!.mood];
    it('puts back what was done for the sake of something refused', async () => {
        server.script = [{}, { refuse: no() }]; const step = both(); await after(300);
        expect(there()).toEqual(['calm', 2, 'calm']);
        expect([left().map((l) => [l.reason, l.back?.map((c) => c.ref)]), step.changes, app.undo()]).toEqual([[['refused', ['a']]], [], null]);
    });
    it('puts it back though the page was closed in between', async () => {
        server.script = [{}, { drop: 'before' }]; both(); await after(15); expect(server.notes.get('a')!.mood).toBe('glad');
        server.down = true; await after(1500); const was = JSON.parse(disk) as Change[]; expect(was.map((c) => c.past?.length)).toEqual([1]);
        server.down = false; server.script = [{ refuse: no() }]; app = page(); app.take('note', structuredClone(server.notes.get('a')!)); app.adopt(was); await after(500);
        expect(there()).toEqual(['calm', 2, 'calm']);
    });
    it('leaves alone what somebody else has changed by then', async () => {
        server.script = [{}, { to: 2000, refuse: no() }]; both(); await after(100); server.other('a', { mood: 'cross' }); await after(3000);
        expect(there()).toEqual(['cross', 2, 'cross']);
    });
    it('doesn’t do the rest when somebody else has got there first', async () => {
        server.down = true; both(); await after(); server.other('a', { mood: 'cross' }); await after(12_000);
        server.down = false; app.resume(); await after(500);
        expect([...there(), left().map((l) => [l.reason, l.after?.length])]).toEqual(['cross', 2, 'cross', [['overtaken', 1]]]);
    });
    it('undoes all of it or none', async () => {
        both(); await after(); expect(there()).toEqual(['glad', 3, 'glad']);
        server.script = [{}, { refuse: no() }]; app.undo(); await after(500);
        expect(there()).toEqual(['glad', 3, 'glad']);
    });
    it('does all of it again or none', async () => {
        both(); await after(); app.undo(); await after(300); app.take('note', server.other('a', { mood: 'cross' })); app.redo(); await after(300);
        expect(there()).toEqual(['cross', 2, 'cross']);
    });
    it('knows a stranger’s token for what it is, and its own again', async () => {
        let kept = '';
        vi.stubGlobal('localStorage', { getItem: () => kept, setItem: (_: string, v: string) => { kept = v; } });
        let who = 'ada'; vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ id: who })));
        token.set('ADA'); localStorage.setItem('chaotic_token', 'NEW');
        await expect(api('GET', '/x')).rejects.toMatchObject({ status: 401, code: 'someone_else' });
        await expect(api('GET', '/auth/me', undefined, { whoever: true })).resolves.toEqual({ id: 'ada' });
        who = 'bob'; expect(await stillMe('ada')).toBe(false);
        await expect(api('GET', '/x')).rejects.toMatchObject({ code: 'someone_else' });
        who = 'ada'; expect(await stillMe('ada')).toBe(true);
        await expect(api('GET', '/x')).resolves.toEqual({ id: 'ada' });
    });
});
