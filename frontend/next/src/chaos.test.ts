/**
 * Random days: quick changes, undo, slow and lost answers, refusals, late
 * pushes and page loads, somebody else on the same things, pages closing.
 * Whatever happened, once it's quiet:
 *
 *   1  the screen shows what the server has
 *   2  everything written is on the server once, or kept, or was taken back
 *   3  with nobody else about and nothing refused, the last thing done stands
 *   4  what somebody else did is only ever gone if it was changed knowingly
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
    const d = dice(seed), notes = new Map<string, Note>(), answers = new Map<string, Note | null>(), claimed = new Set<string>();
    let clock = 0, made = 0, calm = false, page = 0, disk = '[]', app!: Changes;
    const stamp = () => `2026-01-01T00:00:00.${String(++clock).padStart(6, '0')}Z`;
    const copy = <T,>(x: T): T => structuredClone(x);
    const push = (n: Note) => { const c = copy(n), at = page; void sleep(d.under(calm ? 20 : 900)).then(() => { if (at === page) app.take('note', c); }); };
    const pause = () => sleep(d.under(calm ? 10 : 400));
    const line = () => { if (!calm && d.chance(0.12)) throw new Refusal('no line'); };
    for (const id of ['a', 'b']) notes.set(id, { id, mood: 'm0', text: '', tags: [], updated_at: stamp() });

    async function send(c: Change, body: Fields) {
        line(); await pause();
        if (!answers.has(c.key)) {
            // As the server does: the first to arrive has the key, and another waits for its answer.
            if (claimed.has(c.key)) throw new Refusal('in flight', 409, 'idempotency_in_flight', null, 1);
            claimed.add(c.key); await pause(); claimed.delete(c.key);
            // One answer for each key, however often it's asked.
            if (about.refusals && parseInt(c.key.slice(0, 6), 16) / 0xffffff < 0.12) throw new Refusal('No.', 409);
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
    async function load() {
        const asked = app.ask(), at = page;
        await pause(); const all = [...notes.values()].map(copy); await pause();
        if (at === page) app.takeAll('note', all, asked);
    }
    function open() {
        page++;
        const mine = page;
        // A page that has gone hears nothing and does nothing more, but what it sent still arrives.
        const here = <A extends unknown[], R>(f: (...a: A) => Promise<R>) => async (...a: A) => { const r = await f(...a).catch((e) => { if (mine !== page) return new Promise<R>(() => {}); throw e; }); return mine === page ? r : new Promise<R>(() => {}); };
        app = createChanges({
            kinds: { note: {
                send: here(send), words: ['text'],
                read: here(async (id: string) => { line(); await pause(); const n = copy(notes.get(id) ?? null); await pause(); return n; }),
                draft: (id, body) => ({ id, mood: 'm0', text: '', tags: [], updated_at: '', ...body }), twin: (n: Note, body) => n.text === body.text,
            } },
            changed() {}, news() {}, save(log) { if (mine === page) disk = JSON.stringify(log); },
        });
    }
    open();
    app.takeAll('note', [...notes.values()].map(copy), app.ask());

    const history: string[] = [], last: Record<string, string> = { a: 'm0', b: 'm0' };
    const stack: { id: string; was: string }[] = [], again: { id: string; was: string }[] = [];
    const wrote = new Set<string>();
    const view = () => app.of<Note>('note').view;
    for (let n = 0; n < 30; n++) {
        const what = d.under(12), id = d.one(['a', 'b']);
        if (what < 5) {
            const to = d.one(MOODS);
            if (view().get(id)?.mood !== to) { stack.push({ id, was: last[id] }); again.length = 0; last[id] = to; }
            history.push(`${id}=${to}`);
            app.act(to, [{ kind: 'note', ref: id, set: { mood: to } }]);
            expect(view().get(id)!.mood, 'a change shows at once').toBe(to);
        } else if (what < 7 && !about.others && !about.refusals) {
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
            history.push('close'); app.leaving(); await vi.advanceTimersByTimeAsync(d.under(300));
            const left = JSON.parse(disk) as Change[];
            open(); stack.length = again.length = 0;
            app.takeAll('note', [...notes.values()].map(copy), app.ask()); app.adopt(left);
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
    if (!about.others && !about.refusals) expect({ a: notes.get('a')!.mood, b: notes.get('b')!.mood }, say).toEqual(last);
    if (about.others) for (const h of history) { const m = /^Bo (\w) \S+ (.*)$/.exec(h); if (m) for (const t of m[2].split(',')) if (t.startsWith('theirs')) expect(notes.get(m[1])!.tags, say).toContain(t); }
}

beforeEach(() => { vi.useFakeTimers({ now: new Date('2026-01-01T12:00:00Z') }); });
afterEach(() => { vi.useRealTimers(); });
/** For a long look: DAYS=20000 npx vitest run src/chaos.test.ts. One bad day: FROM=6 DAYS=1. */
const env = (globalThis as any).process.env, DAYS = Number(env.DAYS ?? 400), FROM = Number(env.FROM ?? 1);
for (const [name, about] of Object.entries({
    'on a bad line': { others: false, refusals: false, pages: false },
    'with refusals': { others: false, refusals: true, pages: false },
    'with somebody else about': { others: true, refusals: true, pages: false },
    'with pages closing': { others: false, refusals: false, pages: true },
    'with all of it': { others: true, refusals: true, pages: true },
})) it(`${DAYS} days ${name}`, async () => { for (let n = FROM; n < FROM + DAYS; n++) await day(n, about); }, 120_000);
