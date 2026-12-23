/**
 * Random days: quick changes, undo, slow and lost answers, refusals, late
 * pushes and page loads, somebody else on the same things, decisions that wait,
 * replies that bring a change along, pages closing and the next one in a hurry,
 * two pages' changes for the next to put in order, and pages brought back with Back.
 * Whatever happened, once it's quiet:
 *
 *   1  the screen shows what the server has
 *   2  everything written is on the server once, or kept, or was taken back
 *   3  with nobody else about and nothing refused, the last thing done stands
 *   4  a decision is on the server as the screen shows it, and once
 *   5  what somebody else did is only ever gone if it was changed knowingly
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Refusal, createChanges, type Change, type Changes, type Fields, type Moved } from './changes.ts';

interface Note { id: string; mood: string; text: string; tags: string[]; updated_at: string }
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const MOODS = ['m1', 'm2', 'm3', 'm4', 'm5'];

/** The same numbers for the same seed, so a bad day can be lived again. */
function dice(seed: number) {
    let s = seed * 2654435761 >>> 0;
    const roll = () => { s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 >>> 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; };
    return { roll, under: (n: number) => Math.floor(roll() * n), one: <T,>(of: T[]) => of[Math.floor(roll() * of.length)], chance: (p: number) => roll() < p };
}

async function day(seed: number, about: { others: boolean; refusals: boolean; pages: boolean }) {
    // Keys too: whether one is refused goes by the key.
    const k = dice(seed + 0.5);
    vi.spyOn(crypto, 'getRandomValues').mockImplementation((into: any) => { for (let i = 0; i < into.length; i++) into[i] = k.under(256); return into; });
    const d = dice(seed), notes = new Map<string, Note>(), answers = new Map<string, Note | null>(), claimed = new Set<string>(), said = new Map<string, string>();
    let clock = 0, made = 0, calm = false, dead = false, back = false, page = 0, disk = '[]', app!: Changes;
    const stamp = () => `2026-01-01T00:00:00.${String(++clock).padStart(6, '0')}Z`;
    const copy = <T,>(x: T): T => structuredClone(x);
    const push = (n: Note) => { const c = copy(n), at = page; void sleep(d.under(calm ? 20 : 900)).then(() => { if (at === page) app.take('note', c); }); };
    const pause = () => sleep(d.under(calm ? 10 : 400));
    const line = () => { if (dead || (!calm && d.chance(0.12))) throw new Refusal('no line'); };
    for (const id of ['a', 'b']) notes.set(id, { id, mood: 'm0', text: '', tags: [], updated_at: stamp() });

    /** Now and then the line goes first, and the server does it all the same, some time later. */
    async function send(c: Change, body: Fields) {
        const done = work({ ...c }, body);
        if (calm || !d.chance(0.06)) return done;
        done.catch(() => {});
        return Promise.race([done, sleep(d.under(100)).then(() => { throw new Refusal('no line'); })]);
    }
    async function work(c: Change, body: Fields) {
        line(); await pause();
        if (!answers.has(c.key)) {
            // As the server does: the first to arrive has the key, and another waits for its answer.
            if (claimed.has(c.key)) throw new Refusal('in flight', 409, 'idempotency_in_flight', null, 1);
            claimed.add(c.key); await pause(); claimed.delete(c.key);
            // One answer for each key, however often it's asked.
            if (about.refusals && parseInt(c.key.slice(0, 6), 16) / 0xffffff < 0.12) throw new Refusal('No.', parseInt(c.key.slice(6, 8), 16) % 2 ? 409 : 500);
            const n = notes.get(c.ref);
            if (c.does === 'make') { const id = `n${++made}`; notes.set(id, { id, mood: 'm0', tags: [], text: '', ...body, updated_at: stamp() } as Note); answers.set(c.key, copy(notes.get(id)!)); push(notes.get(id)!); }
            else if (!n) throw new Refusal('not there', 404);
            else if (c.does === 'drop') { notes.delete(c.ref); const at = page; void pause().then(() => { if (at === page) app.lose('note', c.ref); }); answers.set(c.key, null); }
            else { const m = body.tags as Moved | undefined; Object.assign(n, body, m ? { tags: [...n.tags.filter((t) => !m.drop.includes(t)), ...(m.add as string[]).filter((t) => !n.tags.includes(t))] } : {}, { updated_at: stamp() }); answers.set(c.key, copy(n)); push(n); }
        }
        const answer = copy(answers.get(c.key)!);
        await pause(); line();
        return answer;
    }
    /** A decision: the server takes it once, and can't take it back. */
    async function decide(c: Change, body: Fields) {
        line(); await pause();
        if (!answers.has(c.key)) {
            if (about.refusals && parseInt(c.key.slice(0, 6), 16) / 0xffffff < 0.12) throw new Refusal('No.', 409);
            if (said.has(c.ref)) throw new Refusal('Somebody has decided', 409);
            said.set(c.ref, body.say as string); answers.set(c.key, null);
        }
        await pause(); line();
        return null;
    }
    async function load() {
        const asked = app.ask(), at = page;
        await pause(); const all = [...notes.values()].map(copy); await pause();
        if (at === page) app.takeAll('note', all, asked, () => true);
    }
    function open(wait = false) {
        page++;
        const mine = page;
        // A page that has gone hears nothing and does nothing more, but what it sent still arrives.
        const here = <A extends unknown[], R>(f: (...a: A) => Promise<R>) => async (...a: A) => { const r = await f(...a).catch((e) => { if (mine !== page) return new Promise<R>(() => {}); throw e; }); return mine === page ? r : new Promise<R>(() => {}); };
        app = createChanges({
            kinds: { note: {
                send: here(send), words: ['text'], once: true, touched: null, together: () => about.others,
                read: here(async (id: string) => { line(); await pause(); const n = copy(notes.get(id) ?? null); await pause(); return n; }),
                draft: (id, body) => ({ id, mood: 'm0', text: '', tags: [], updated_at: '', ...body }), twin: (n: Note, body) => n.text === body.text,
            }, verdict: { send: here(decide), read: null, once: true, touched: null, hold: 1500 } },
            changed() {}, news() {}, save(log) { if (mine === page) disk = JSON.stringify(log); }, wait, live: () => !about.others,
        });
    }
    open();
    app.takeAll('note', [...notes.values()].map(copy), app.ask(), () => true);

    const history: string[] = [], last: Record<string, string> = { a: 'm0', b: 'm0' };
    const stack: { id: string; was: string }[] = [], again: { id: string; was: string }[] = [];
    const wrote = new Set<string>(), decided: string[] = [];
    const view = () => app.of<Note>('note').view;
    for (let n = 0; n < 30; n++) {
        const what = d.under(14), id = d.one(['a', 'b']);
        if (what < 5) {
            const to = d.one(MOODS);
            if (view().get(id)?.mood !== to) { stack.push({ id, was: last[id] }); again.length = 0; last[id] = to; }
            history.push(`${id}=${to}`);
            app.act(to, [{ kind: 'note', ref: id, set: { mood: to } }]);
            expect(view().get(id)!.mood, 'a change shows at once').toBe(to);
        } else if (what < 7 && (about.others || about.refusals)) {
            history.push(what === 5 ? 'undo' : 'redo');
            if (what === 5) app.undo(); else app.redo();
        } else if (what < 7 && !back) {
            const s = what === 5 ? stack : again, t = what === 5 ? again : stack, x = s.pop();
            history.push(what === 5 ? 'undo' : 'redo');
            if (x) { t.push({ id: x.id, was: last[x.id] }); last[x.id] = x.was; }
            if (what === 5) app.undo(); else app.redo();
        } else if (what === 7) {
            const text = `words ${n}`;
            wrote.add(text); history.push(text);
            app.act('write', [{ kind: 'note', make: { text } }], { forget: true });
        } else if (what === 8 && about.others) {
            const note = notes.get(id)!;
            Object.assign(note, d.chance(0.5) ? { mood: `theirs${n}` } : { tags: [...note.tags, `theirs${n}`] }, { updated_at: stamp() });
            history.push(`Bo ${id} ${note.mood} ${note.tags}`); push(note);
        } else if (what === 9) { history.push('load'); void load(); }
        else if (what === 10) { const tag = `t${d.under(3)}`, had = view().get(id)!.tags; history.push(`${id} ${tag}`); app.act('tag', [{ kind: 'note', ref: id, set: { tags: had.includes(tag) ? had.filter((x) => x !== tag) : [...had, tag] } }], { forget: true }); }
        else if (what === 11 && about.pages && d.chance(0.5)) {
            // A closing page's requests may all die, or arrive.
            dead = d.chance(0.4);
            history.push(dead ? 'close, dead' : 'close'); app.leaving(); await vi.advanceTimersByTimeAsync(d.under(300));
            const left = [JSON.parse(disk) as Change[]];
            if (d.chance(0.3)) {
                // What it had waiting for the same field went as one, so undo has less to go back to.
                history.push('back'); dead = false; app.resume(); back = !about.others && !about.refusals;
                continue;
            }
            if (d.chance(0.3)) {
                // Another page, which closed before it had sent a thing.
                open(true); app.takeAll('note', [...notes.values()].map(copy), app.ask(), () => true);
                const to = d.one(MOODS), text = `other ${n}`;
                wrote.add(text); app.act('write', [{ kind: 'note', make: { text } }]);
                if (app.act(to, [{ kind: 'note', ref: id, set: { mood: to } }])) { last[id] = to; history.push(`other page ${id}=${to}`); }
                app.leaving(); left.push(JSON.parse(disk));
                if (d.chance(0.5)) left.reverse();
                await vi.advanceTimersByTimeAsync(d.under(300));
            }
            dead = back = false;
            open(true); stack.length = again.length = 0;
            app.takeAll('note', [...notes.values()].map(copy), app.ask(), () => true);
            // The new page is up, and somebody is quicker than it is.
            if (d.chance(0.5)) { const to = d.one(MOODS); if (app.act(to, [{ kind: 'note', ref: id, set: { mood: to } }], { forget: true })) { last[id] = to; history.push(`hurry ${id}=${to}`); } }
            const first = JSON.parse(JSON.stringify(view().get(id)!.mood));
            for (const l of left) app.adopt(l);
            if (history.at(-1)!.startsWith('hurry')) expect(view().get(id)!.mood, 'what an older page did doesn’t cover it').toBe(first);
            app.begin();
        } else if (what === 12) {
            const ref = `v${n}`;
            history.push(`decide ${ref}`); app.take('verdict', { id: ref }); decided.push(ref);
            app.act('decide', [{ kind: 'verdict', ref, set: { say: 'yes' } }], { forget: about.others || about.refusals ? false : true });
        } else if (what === 13 && (about.others || about.refusals)) {
            const text = `words ${n}`, to = d.one(MOODS);
            wrote.add(text); history.push(`${text}, and ${id}=${to}`);
            app.act('reply', [{ kind: 'note', make: { text }, line: `note:${id}` }, { kind: 'note', ref: id, set: { mood: to }, line: `note:${id}` }], { forget: true });
        }
        await vi.advanceTimersByTimeAsync(d.chance(0.5) ? d.under(30) : d.under(1500));
    }
    await vi.advanceTimersByTimeAsync(5000);
    calm = true; app.resume();
    await vi.advanceTimersByTimeAsync(120_000);

    const say = `day ${seed}: ${history.join(', ')}`;
    expect(app.status().waiting, say).toBe(0);
    const tidy = (all: Iterable<Note>) => [...all].map((n) => ({ ...n, tags: [...n.tags].sort() })).sort((x, y) => x.id.localeCompare(y.id));
    expect(tidy(view().values()), say).toEqual(tidy(notes.values()));
    const there = [...notes.values()].map((n) => n.text).filter(Boolean), kept = app.kept().map((c) => c.to.text as string);
    expect([...there, ...kept].sort(), say).toEqual([...wrote].sort());
    if (!about.pages) for (const ref of decided) expect((app.of<any>('verdict').view.get(ref) as any).say, `${ref}, ${say}`).toBe(said.get(ref));
    if (!about.others && !about.refusals) for (const ref of decided) expect(said.get(ref), `${ref}, ${say}`).toBe('yes');
    if (!about.others && !about.refusals) expect({ a: notes.get('a')!.mood, b: notes.get('b')!.mood }, say).toEqual(last);
    if (about.others) for (const h of history) { const m = /^Bo (\w) \S+ (.*)$/.exec(h); if (m) for (const t of m[2].split(',')) if (t.startsWith('theirs')) expect(notes.get(m[1])!.tags, say).toContain(t); }
}

beforeEach(() => { vi.useFakeTimers({ now: new Date('2026-01-01T12:00:00Z') }); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
/** For a long look: DAYS=20000 npx vitest run src/chaos.test.ts. One bad day: FROM=6 DAYS=1. */
const env = (globalThis as any).process.env, DAYS = Number(env.DAYS ?? 400), FROM = Number(env.FROM ?? 1);
for (const [name, about] of Object.entries({
    'on a bad line': { others: false, refusals: false, pages: false },
    'with refusals': { others: false, refusals: true, pages: false },
    'with somebody else about': { others: true, refusals: true, pages: false },
    'with pages closing': { others: false, refusals: false, pages: true },
    'with all of it': { others: true, refusals: true, pages: true },
})) it(`${DAYS} days ${name}`, async () => { for (let n = FROM; n < FROM + DAYS; n++) await day(n, about); }, 120_000);
