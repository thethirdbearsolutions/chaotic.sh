/**
 * Every change anybody makes goes through here: what they did, what the
 * server said, and what to show meanwhile.
 *
 * Three things are kept apart, for any kind of thing (an issue, a comment,
 * a document):
 *
 *   truth   the server's copy, as last heard
 *   log     what this person did that the server hasn't answered yet, or refused
 *   view    truth with the log laid over it, which is all a screen ever reads
 *
 * So a change shows at once, and nothing that arrives late can cover it: a
 * page load, a push or another change's answer only ever touches the truth.
 *
 * It knows nothing of issues, screens or fetch. `Kind` is all it asks.
 */

export type Fields = Record<string, unknown>;

/** A list as it's sent: what someone added and took away, so it can't wipe what somebody else added. */
export interface Moved { add: unknown[]; drop: unknown[] }

/** What it needs to know about one kind of thing. */
export interface Kind<T = any> {
    /** Do it on the server. Answers with the thing as it is now, or null if there's nothing to say. A list that's set comes as `Moved`. */
    send(change: Change, body: Fields): Promise<T | null>;
    /** The server's copy now; null when it isn't there. Without this, nothing can be checked before it's sent. */
    read?(ref: string): Promise<T | null>;
    /** Where a field lives, and how the thing looks with fields set. By default, under their own names. */
    get?(thing: T, field: string): unknown;
    put?(thing: T, to: Fields): T;
    /** How a thing looks before the server has made it. */
    draft?(ref: string, body: Fields): T;
    /** Whether something just heard of is the one being made, so it isn't shown twice. */
    twin?(thing: T, body: Fields): boolean;
    /** Fields somebody writes. Refused, they're kept; they never go over somebody else's. */
    words?: string[];
    /** The server can't take this back. It shows at once, and goes out this many milliseconds later; 0 is at once. */
    hold?: number | ((to: Fields) => number | undefined);
    /** Who has worked on it since it was made, if anyone: then undo won't delete it. */
    touched?(ref: string): Promise<string | null>;
    /** Who last changed this field, to say so by name. */
    by?(ref: string, field: string): Promise<string | null>;
}

export interface Change {
    id: string;
    /** Sent with every try, so the server does it once however often it's asked. */
    key: string;
    kind: string;
    ref: string;
    does: 'set' | 'make' | 'drop';
    /** set: the new values. make, and drop (to make it again): the whole body. */
    to: Fields;
    /** set: what they replaced. */
    was: Fields;
    /** Other values that were mine: finding one of these there means nobody else has been. */
    mine?: Record<string, unknown[]>;
    /** The fields still worth sending, where that isn't all of them. */
    only?: string[];
    /** Changes in one line go out one at a time, in the order they were made. */
    line: string;
    step: string;
    made: number;
    /** Not sent before this. */
    due: number;
    state: 'waiting' | 'sending' | 'refused';
    /** It may have reached the server already. */
    tried?: boolean;
    /** It undoes or redoes: sent only where nobody else has been since. */
    undoes?: boolean;
    /** Left over from a page that has closed. */
    adopted?: boolean;
    /** Waiting to be tried again: holds up its line. */
    next?: number;
    tries?: number;
    /** Refused: why, and the change it was refused along with. */
    why?: string;
    code?: string;
    with?: string;
}

/** Part of a step that didn't happen, and why. */
export interface Left {
    change: Change;
    reason: 'refused' | 'overtaken' | 'final' | 'gone';
    why?: string; code?: string; detail?: unknown;
    /** overtaken: the fields somebody else has changed since, and who. */
    fields?: string[]; by?: string | null;
    /** What was written is kept, and waits in `kept()`. */
    kept?: boolean;
}

/** What one key did. One undo takes back all of it. */
export interface Step { id: string; label: string; turn: 'did' | 'undid' | 'redid' | 'left over'; changes: Change[]; left: Left[]; settled: Promise<Step> }

export type Part = { kind: string; line?: string } & (
    | { ref: string; set: Fields; /** What the person was looking at, where that isn't what's shown now. */ was?: Fields }
    | { make: Fields }
    | { ref: string; drop: Fields }
);

/** What `send` and `read` throw. No status means the server wasn't reached, or didn't answer. */
export class Refusal extends Error {
    constructor(message: string, public status = 0, public code = '', public detail: any = null, public after?: number) { super(message); }
}

interface Options {
    kinds: Record<string, Kind>;
    /** Something in a view, or in `status`, is different. */
    changed(): void;
    /** A step was undone, or part of one didn't happen. Told again as more is known; the step's id stays. */
    news(step: Step): void;
    /** Keep the log where a closed page can't lose it. `closing`: this page won't write again. */
    save(log: Change[], closing: boolean): void;
}

/** So many at once: a browser queues more than this anyway. */
const ABREAST = 6;
/** Older than this, look before sending: somebody may have been there since. */
const STALE = 10_000;
/** How long what a closed page sent may take to land. */
const LANDING = 3_000;
/** The server knows a key for a day. After that, only the person can say whether to send it. */
const KEY_LASTS = 23 * 3600_000;
const AGAIN = [408, 425, 429, 502, 503, 504];

/** Not `randomUUID`: a browser has that only over https, and people run this at home over http. */
export const uid = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const flat = (v: unknown) => (v === null || v === undefined ? '' : typeof v === 'string' ? v.trim() : Array.isArray(v) ? JSON.stringify([...v].sort()) : JSON.stringify(v));
export const same = (a: unknown, b: unknown) => flat(a) === flat(b);
/** Times from the server, compared as text: "…00Z" comes before "…00.5Z". */
const older = (a: string, b: string) => a.replace('Z', '') < b.replace('Z', '');
const holdOf = (k: Kind, to: Fields) => (typeof k.hold === 'function' ? k.hold(to) : k.hold);
const list = (v: unknown) => (Array.isArray(v) ? v : []) as unknown[];

export function createChanges(o: Options) {
    const truth: Record<string, Map<string, any>> = {}, view: Record<string, Map<string, any>> = {};
    for (const k of Object.keys(o.kinds)) { truth[k] = new Map(); view[k] = new Map(); }

    /** A count that goes up whenever something is asked or learned, to tell which came first. */
    let count = 0;
    const learned = new Map<string, number>(), gone = new Map<string, number>();
    const log: Change[] = [], on = new Map<string, Change[]>();
    const steps = new Map<string, { step: Step; open: number; settle: () => void }>();
    const did: Step[] = [], undid: Step[] = [];
    /** A thing made here has a name of its own until the server gives it one. */
    const renamed = new Map<string, string>();
    let flying = 0, tries = 0, unreached = false, signedOut = false, closed = false;

    const name = (kind: string, ref: string) => `${kind}:${ref}`;
    const real = (ref: string): string => { let r = ref; while (renamed.has(r)) r = renamed.get(r)!; return r; };
    const isNew = (v: unknown) => typeof v === 'string' && v.startsWith('new:');
    const get = (kind: string, thing: any, f: string) => (o.kinds[kind].get ? o.kinds[kind].get!(thing, f) : thing[f]);
    const words = (c: Change) => (o.kinds[c.kind].words ?? []).some((f) => typeof c.to[f] === 'string' && (c.does === 'set' || !!flat(c.to[f])));

    /** Words worth keeping: somebody wrote them, and this isn't them taking them back. */
    const wrote = (c: Change) => words(c) && steps.get(c.step)?.step.turn !== 'undid';

    // ---- telling, once for each thing done --------------------------------------
    let deep = 0, touched = false, unsaved = false;
    function all<R>(run: () => R): R {
        deep++;
        try { return run(); } finally {
            if (--deep === 0) {
                if (unsaved) { unsaved = false; keep(); }
                if (touched) { touched = false; o.changed(); }
            }
        }
    }
    let keeping: ReturnType<typeof setTimeout> | undefined;
    function keep() { clearTimeout(keeping); keeping = undefined; o.save(log, closed); }
    /** An answer needn't be written down at once: sent again, it's answered the same. */
    function keepSoon() { keeping ??= setTimeout(keep, 200); }

    // ---- what to show -----------------------------------------------------------
    /** A list of ids is a set: what someone added and took away, not the whole of it. */
    function blend(c: Change, base: any): Fields {
        const to = { ...c.to };
        for (const f of Object.keys(to)) if (Array.isArray(to[f])) {
            const now = list(get(c.kind, base, f)), want = list(to[f]), had = list(c.was[f]);
            to[f] = [...now.filter((x) => want.includes(x) || !had.includes(x)), ...want.filter((x) => !had.includes(x) && !now.includes(x))];
        }
        return to;
    }
    const put = (kind: string, thing: any, to: Fields) => (o.kinds[kind].put ? o.kinds[kind].put!(thing, to) : { ...thing, ...to });
    function lay(kind: string, ref: string) {
        let now = truth[kind].get(ref);
        for (const c of on.get(name(kind, ref)) ?? []) {
            if (c.state === 'refused') continue;
            if (c.does === 'make') now = o.kinds[kind].draft?.(ref, c.to);
            else if (c.does === 'drop') now = undefined;
            else if (now) now = put(kind, now, blend(c, now));
        }
        if (now === undefined) view[kind].delete(ref); else view[kind].set(ref, now);
        touched = true;
    }

    // ---- what the server says -----------------------------------------------------
    /** Call as you ask the server for something, and hand the answer back with it. */
    const ask = () => ++count;

    /**
     * Something the server said. `asked` is from `ask()`; a push has none.
     * An answer to a question asked after we last heard is always news. One
     * asked before then may be old, so it counts only if the thing itself says
     * it's newer; where that can't be told, look again.
     */
    function take(kind: string, thing: any, asked?: number) {
        const ref: string = thing.id, key = name(kind, ref), held = truth[kind].get(ref);
        if (gone.has(key) && !(asked && asked > gone.get(key)!)) return;
        if (!held && log.some((c) => c.does === 'make' && c.kind === kind && c.state !== 'refused' && c.tried && o.kinds[kind].twin?.(thing, c.to))) return;
        if (held && !(asked && asked > learned.get(key)!)) {
            const a = thing.updated_at, b = held.updated_at;
            if (a && b) {
                if (older(a, b)) return void look(kind, ref);
                if (asked && a === b && JSON.stringify(thing) !== JSON.stringify(held)) return void look(kind, ref);
            } else if (asked) return void look(kind, ref);
        }
        all(() => { truth[kind].set(ref, thing); learned.set(key, ++count); gone.delete(key); lay(kind, ref); });
    }
    /** A whole list. What it should have held and doesn't is gone, unless we heard of it since asking. */
    function takeAll(kind: string, things: any[], asked: number, holds: (thing: any) => boolean = () => true) {
        all(() => {
            const there = new Set(things.map((t) => t.id));
            for (const [ref, t] of [...truth[kind]]) if (!there.has(ref) && holds(t) && asked > learned.get(name(kind, ref))!) lose(kind, ref);
            for (const t of things) take(kind, t, asked);
        });
    }
    function lose(kind: string, ref: string) {
        all(() => { truth[kind].delete(ref); gone.set(name(kind, ref), ++count); lay(kind, ref); });
    }
    const looking = new Set<string>();
    async function look(kind: string, ref: string) {
        const read = o.kinds[kind].read, key = name(kind, ref);
        if (!read || looking.has(key)) return;
        looking.add(key);
        const asked = ask();
        try {
            const now = await read(ref);
            looking.delete(key);
            if (now) take(kind, now, asked); else if (asked > (learned.get(key) ?? 0)) lose(kind, ref);
        } catch { looking.delete(key); }
    }

    // ---- making a change ------------------------------------------------------------
    function begin(label: string, turn: Step['turn'], id = uid()): Step {
        let settle!: () => void;
        const settled = new Promise<Step>((ok) => { settle = () => ok(step); });
        const step: Step = { id, label, turn, changes: [], left: [], settled };
        steps.set(id, { step, open: 0, settle });
        return step;
    }
    function add(c: Change) {
        log.push(c);
        const key = name(c.kind, c.ref);
        (on.get(key) ?? on.set(key, []).get(key)!).push(c);
        const s = steps.get(c.step);
        if (s) s.open++;
        unsaved = true;
        lay(c.kind, c.ref);
    }
    /** Out of the log: answered, called off, or refused and thrown away. */
    function remove(c: Change) {
        const at = log.indexOf(c);
        if (at < 0) return;
        log.splice(at, 1);
        const key = name(c.kind, c.ref), rest = on.get(key)!.filter((x) => x !== c);
        if (rest.length) on.set(key, rest); else on.delete(key);
        if (c.state !== 'refused') close(c);
        lay(c.kind, c.ref);
        keepSoon();
    }
    function close(c: Change) {
        const s = steps.get(c.step);
        if (s && --s.open === 0) s.settle();
    }
    const blank = (step: Step, kind: string, ref: string, does: Change['does'], to: Fields, was: Fields, line?: string): Change =>
        ({ id: uid(), key: uid(), kind, ref, does, to, was, line: line ?? name(kind, ref), step: step.id, made: Date.now(), due: Date.now() + (holdOf(o.kinds[kind], to) ?? 0), state: 'waiting' });

    /**
     * Do something: one step, however many things it touches. Null when it
     * changes nothing. Parts in the same line stand together: when one is
     * refused, those after it don't go.
     */
    function act(label: string, parts: Part[], more: { forget?: boolean } = {}): Step | null {
        const step = begin(label, 'did');
        all(() => {
            for (const p of parts) {
                if ('make' in p) { step.changes.push(blank(step, p.kind, `new:${uid()}`, 'make', p.make, {}, p.line)); continue; }
                const ref = real(p.ref);
                if ('drop' in p) { step.changes.push(blank(step, p.kind, ref, 'drop', p.drop, {}, p.line)); continue; }
                const now = view[p.kind].get(ref);
                if (!now) continue;
                const to: Fields = {}, was: Fields = {};
                for (const f of Object.keys(p.set)) {
                    const before = p.was && f in p.was ? p.was[f] : get(p.kind, now, f);
                    if (!same(p.set[f], before)) { to[f] = p.set[f]; was[f] = before; }
                }
                if (Object.keys(to).length) step.changes.push(blank(step, p.kind, ref, 'set', to, was, p.line));
            }
            step.changes.forEach(add);
            if (step.changes.length && !more.forget) { did.push(step); undid.length = 0; if (did.length > 200) did.shift(); }
        });
        if (!step.changes.length) { steps.delete(step.id); return null; }
        pump();
        return step;
    }

    // ---- sending ----------------------------------------------------------------------
    let waking: ReturnType<typeof setTimeout> | undefined;
    const waitsForName = (c: Change) => (isNew(c.ref) && c.does !== 'make') || Object.values(c.to).some((v) => isNew(v) && log.some((m) => m.does === 'make' && m.ref === v));
    function pump() {
        clearTimeout(waking);
        if (unreached || signedOut || closed) return;
        const busy = new Set<string>(), now = Date.now();
        let wake = Infinity;
        for (const c of [...log]) {
            if (flying >= ABREAST) break;
            if (c.state === 'refused') continue;
            // What's held back so it can be undone doesn't hold up the rest.
            if (c.state === 'waiting' && c.due > now) { wake = Math.min(wake, c.due); continue; }
            if (busy.has(c.line)) continue;
            busy.add(c.line);
            if (c.state === 'sending' || waitsForName(c)) continue;
            if (c.next && c.next > now) { wake = Math.min(wake, c.next); continue; }
            void send(c);
        }
        if (wake < Infinity) waking = setTimeout(pump, Math.max(0, wake - now));
    }
    async function send(c: Change) {
        c.state = 'sending';
        flying++;
        try {
            // Most changes need no look first, and leave in the same tick as the key press.
            const fine = clear(c);
            if (fine !== true && !(await fine)) return;
            // The page closed while we looked: `leaving` has sent it.
            if (closed) return;
            const asked = ask(), answer = await go(c);
            all(() => settle(c, answer, asked));
            unreached = false; tries = 0;
        } catch (e) {
            all(() => trouble(c, e instanceof Refusal ? e : new Refusal(e instanceof Error ? e.message : String(e), 500)));
        } finally {
            flying--;
            pump();
        }
    }
    /** Asked for, and not answered yet. */
    const out = new Set<Change>();
    async function go(c: Change) {
        const body: Fields = { ...c.to };
        if (c.only) for (const f of Object.keys(body)) if (!c.only.includes(f)) delete body[f];
        for (const f of Object.keys(body)) {
            if (isNew(body[f])) body[f] = real(body[f] as string);
            if (c.does === 'set' && Array.isArray(body[f])) {
                const want = list(body[f]), had = list(c.was[f]);
                body[f] = { add: want.filter((x) => !had.includes(x)), drop: had.filter((x) => !want.includes(x)) } satisfies Moved;
            }
        }
        c.tried = true;
        out.add(c);
        try { return await o.kinds[c.kind].send(c, body); } finally { out.delete(c); }
    }
    /** Is it still right to send this? Anything that could go over somebody else's work looks first. */
    function clear(c: Change): true | Promise<boolean> {
        const kind = o.kinds[c.kind];
        if (c.does === 'make' ? !c.adopted : c.does === 'drop' ? !(c.undoes && kind.touched)
            : !kind.read || !(c.undoes || c.tried || c.adopted || words(c) || Date.now() - Math.max(c.made, c.due) > STALE)) return true;
        return check(c);
    }
    async function check(c: Change): Promise<boolean> {
        const kind = o.kinds[c.kind];
        if (c.does === 'make') {
            if (Date.now() - c.made < KEY_LASTS) return true;
            all(() => refuse(c, new Refusal(`This is from ${new Date(c.made).toLocaleString()}, and may not have been sent.`, 409, 'old')));
            return false;
        }
        if (c.does === 'drop') {
            const who = await kind.touched!(c.ref);
            if (!who) return true;
            all(() => { remove(c); unstack(c); miss(c, { reason: 'overtaken', by: who }); });
            return false;
        }
        const asked = ask(), thing = await kind.read!(c.ref);
        return all(() => {
            if (!thing) { lose(c.kind, c.ref); refuse(c, new Refusal('It isn’t there any more.', 404, 'gone')); return false; }
            take(c.kind, thing, asked);
            const past = overtakenByMe(c);
            const base = truth[c.kind].get(c.ref) ?? thing;
            const { theirs, todo } = compare(c, base, past);
            if (theirs.length && wrote(c)) { refuse(c, new Refusal('It was changed while you were writing.', 409, 'overtaken'), theirs); return false; }
            if (theirs.length) {
                const lost = { ...c, to: pick(c.to, theirs), was: pick(c.was, theirs) };
                for (const f of theirs) { delete c.to[f]; delete c.was[f]; }
                miss(lost, { reason: 'overtaken', fields: theirs });
                lay(c.kind, c.ref);
            }
            // It isn't so, though it may have been for a moment: a closing page's requests can land out of order.
            // Asked with the old key, the server would only repeat its old answer.
            if (todo.length) { if (c.tried) c.key = uid(); c.only = todo; return true; }
            remove(c);
            if (!Object.keys(c.to).length) unstack(c);
            return false;
        });
    }
    const pick = (from: Fields, fs: string[]): Fields => Object.fromEntries(fs.map((f) => [f, from[f]]));
    /** What a closed page left, set again since. It may have landed already; sent now, it could land on top of the later one. */
    function overtakenByMe(c: Change): string[] {
        if (!c.adopted) return [];
        const past: string[] = [], at = log.indexOf(c);
        for (const f of Object.keys(c.to)) if (!Array.isArray(c.to[f])) {
            const next = (on.get(name(c.kind, c.ref)) ?? []).find((d) => d.does === 'set' && d.state !== 'refused' && f in d.to && log.indexOf(d) > at);
            if (!next) continue;
            past.push(f);
            // This may have landed or not, and either way it was me.
            ((next.mine ??= {})[f] ??= []).push(c.was[f], c.to[f], ...(c.mine?.[f] ?? []));
        }
        return past;
    }
    /** Which fields are still mine to change, and which somebody else has changed since. */
    function compare(c: Change, base: any, past: string[] = []) {
        const theirs: string[] = [], todo: string[] = [];
        const before = (on.get(name(c.kind, c.ref)) ?? []).filter((d) => d.does === 'set' && d.state !== 'refused' && log.indexOf(d) < log.indexOf(c));
        for (const f of Object.keys(c.to)) {
            const now = get(c.kind, base, f);
            if (past.includes(f)) continue;
            if (Array.isArray(c.to[f])) { if (!same(blend(c, base)[f], now)) todo.push(f); }
            else if (same(now, c.to[f])) continue;
            // As it was before this, or before something of mine that hasn't landed yet.
            else if (same(now, c.was[f]) || c.mine?.[f]?.some((v) => same(v, now)) || before.some((d) => f in d.to && same(d.was[f], now))) todo.push(f);
            else theirs.push(f);
        }
        return { theirs, todo };
    }

    // ---- what the server answered -----------------------------------------------------
    function settle(c: Change, answer: any, asked: number) {
        remove(c);
        if (c.does === 'drop') return lose(c.kind, c.ref);
        if (c.does === 'make') { if (answer) { rename(c, answer.id); take(c.kind, answer, asked); } return; }
        if (!answer) {
            const t = truth[c.kind].get(c.ref);
            if (t) { truth[c.kind].set(c.ref, put(c.kind, t, blend(c, t))); learned.set(name(c.kind, c.ref), ++count); lay(c.kind, c.ref); }
            return;
        }
        // Undo compares with what the server kept, which may not be letter for letter what was sent.
        for (const f of Object.keys(c.to)) if (!Array.isArray(c.to[f])) c.to[f] = get(c.kind, answer, f);
        take(c.kind, answer, asked);
    }
    function rename(c: Change, to: string) {
        const from = c.ref;
        renamed.set(from, to);
        const key = name(c.kind, from), mine = on.get(key) ?? [];
        on.delete(key);
        const swap = (x: Change) => {
            if (x.ref === from && x.kind === c.kind) x.ref = to;
            if (x.line === key) x.line = name(c.kind, to);
            for (const f of Object.keys(x.to)) if (x.to[f] === from) x.to[f] = to;
        };
        c.ref = to;
        log.forEach(swap);
        if (mine.length) on.set(name(c.kind, to), mine);
        view[c.kind].delete(from);
        keepSoon();
    }
    function trouble(c: Change, e: Refusal) {
        if (e.status === 0 || e.status === 401) {
            c.state = 'waiting';
            if (e.status) signedOut = true; else unreached = true;
            touched = true; unsaved = true;
            if (!e.status) again();
        } else if (AGAIN.includes(e.status) || e.code === 'idempotency_in_flight') {
            c.state = 'waiting';
            c.tries = (c.tries ?? 0) + 1;
            c.next = Date.now() + (e.after ? e.after * 1000 : wait(c.tries));
            touched = true;
        } else if (c.does === 'drop' && e.status === 404) { remove(c); lose(c.kind, c.ref); }
        else refuse(c, e);
    }
    const wait = (n: number) => Math.min(30_000, 500 * 2 ** n);
    let trying: ReturnType<typeof setTimeout> | undefined;
    function again() { clearTimeout(trying); trying = setTimeout(resume, wait(++tries)); }
    /** The line is back, or might be; or somebody has signed in again. */
    function resume() {
        clearTimeout(trying);
        unreached = false; signedOut = false;
        pump();
        o.changed();
    }

    /** Off the screen it comes. Words are kept, with whatever was to go after them. */
    function refuse(c: Change, e: Refusal, theirs?: string[]) {
        const after = log.slice(log.indexOf(c) + 1).filter((d) => d.state === 'waiting'
            && ((d.step === c.step && d.line === c.line) || (c.does === 'make' && (d.ref === c.ref || Object.values(d.to).includes(c.ref)))));
        const group = [c, ...after], kept = group.some(wrote);
        for (const d of [...group].reverse()) rebase(d);
        for (const d of group) {
            if (kept) { d.state = 'refused'; d.with = c.id; close(d); lay(d.kind, d.ref); } else remove(d);
            unstack(d);
        }
        c.why = e.message; c.code = e.code;
        unsaved = true;
        miss(c, theirs ? { reason: 'overtaken', fields: theirs, kept } : { reason: 'refused', why: e.message, code: e.code, detail: e.detail, kept });
    }
    /** This never happened, so what came after it replaced what was there before. */
    function rebase(c: Change) {
        if (c.does !== 'set') return;
        for (const d of on.get(name(c.kind, c.ref)) ?? []) if (d !== c && d.does === 'set' && log.indexOf(d) > log.indexOf(c))
            for (const f of Object.keys(c.to)) if (f in d.was && same(d.was[f], c.to[f])) d.was[f] = c.was[f];
    }
    /** It didn't happen, so there's nothing of it to undo. */
    function unstack(c: Change) {
        const step = steps.get(c.step)?.step;
        if (!step) return;
        step.changes = step.changes.filter((x) => x !== c);
        if (!step.changes.length) for (const s of [did, undid]) if (s.includes(step)) s.splice(s.indexOf(step), 1);
    }
    function miss(c: Change, more: Omit<Left, 'change'>) {
        const step = steps.get(c.step)?.step;
        if (!step) return;
        const left: Left = { change: c, ...more };
        step.left.push(left);
        o.news(step);
        const by = left.reason === 'overtaken' && !left.by && left.fields?.length ? o.kinds[c.kind].by : undefined;
        by?.(c.ref, left.fields![0]).then((who) => { if (who) { left.by = who; o.news(step); } }, () => {});
    }

    // ---- undo and redo --------------------------------------------------------------------
    /** The opposite of a step, wherever nobody else has been since. */
    function turn(from: Step, way: 'undid' | 'redid'): Step {
        const step = begin(from.label, way), out: Change[] = [], quiet: Left[] = [];
        all(() => {
            for (const c of [...from.changes].reverse()) {
                const live = log.includes(c), hold = holdOf(o.kinds[c.kind], c.to), never = neverSent.has(c);
                c.ref = real(c.ref);
                const back = blank(step, c.kind, c.ref, c.does === 'set' ? 'set' : c.does === 'make' ? 'drop' : 'make', c.does === 'set' ? { ...c.was } : c.to, c.does === 'set' ? { ...c.to } : {}, c.line);
                back.undoes = true;
                if (live && c.state === 'waiting' && !c.tried && !c.mine) {
                    // It hasn't gone anywhere yet, so there's nothing to take back.
                    rebase(c); remove(c); neverSent.add(back); step.changes.push(back);
                    continue;
                }
                if (hold !== undefined && !never) { quiet.push({ change: c, reason: 'final' }); continue; }
                if (back.does === 'make') {
                    back.ref = `new:${uid()}`; back.undoes = false;
                    if (!isNew(c.ref) || never) renamed.set(c.ref, back.ref);
                    if (c.line === name(c.kind, c.ref)) back.line = name(c.kind, back.ref);
                } else if (back.does === 'set' && !live) {
                    const now = truth[c.kind].get(c.ref);
                    if (!now) { quiet.push({ change: c, reason: 'gone' }); continue; }
                    const theirs = Object.keys(back.to).filter((f) => !Array.isArray(back.to[f]) && !same(get(c.kind, view[c.kind].get(c.ref) ?? now, f), back.was[f]));
                    if (theirs.length) quiet.push({ change: { ...c, step: step.id }, reason: 'overtaken', fields: theirs });
                    for (const f of theirs) { delete back.to[f]; delete back.was[f]; }
                    if (!Object.keys(back.to).length) continue;
                }
                step.changes.push(back); out.push(back);
            }
            out.forEach(add);
        });
        o.news(step);
        for (const l of quiet) miss({ ...l.change, step: step.id }, { reason: l.reason, fields: l.fields });
        if (!steps.get(step.id)!.open) steps.get(step.id)!.settle();
        pump();
        return step;
    }
    /** Called off before they were sent. Doing one again is as if it were new. */
    const neverSent = new WeakSet<Change>();
    function undo(): Step | null {
        const step = did.pop();
        if (!step) return null;
        const back = turn(step, 'undid');
        if (back.changes.length) undid.push(back);
        return back;
    }
    function redo(): Step | null {
        const step = undid.pop();
        if (!step) return null;
        const back = turn(step, 'redid');
        if (back.changes.length) did.push(back);
        return back;
    }

    // ---- what was refused ---------------------------------------------------------------------
    const group = (id: string) => log.filter((c) => c.state === 'refused' && c.with === id);
    /** What was written and refused, until somebody sends it again or throws it away. */
    const kept = () => log.filter((c) => c.state === 'refused' && c.with === c.id);
    /** Send it again as it stands. Where somebody else had changed it, this now goes over theirs. */
    function retry(id: string): Step | null {
        const was = group(id);
        if (!was.length) return null;
        const step = begin(steps.get(was[0].step)?.step.label ?? '', 'did');
        all(() => {
            was.forEach(remove);
            for (const c of was) {
                const now = view[c.kind].get(c.ref), again = blank(step, c.kind, c.ref, c.does, c.to, { ...c.was }, c.line);
                if (now && c.does === 'set') for (const f of Object.keys(c.to)) if (!Array.isArray(c.to[f])) again.was[f] = get(c.kind, now, f);
                step.changes.push(again);
                add(again);
            }
            did.push(step);
        });
        pump();
        return step;
    }
    /** Throw it away, or take it back to edit: answers with what it was. */
    function discard(id: string): Change[] {
        const was = group(id);
        all(() => { was.forEach(remove); unsaved = true; });
        return was;
    }

    // ---- a page that closes, and the one after it ------------------------------------------------
    /**
     * The page is going. Send everything now, and leave it all written down:
     * the next page asks again with the same keys, and the server does each once.
     */
    function leaving() {
        if (closed) return;
        all(() => {
            const waits = (c: Change) => c.state !== 'refused' && !out.has(c);
            // These go side by side, so no two may set the same field: only the last does.
            for (const later of [...log].reverse()) if (later.does === 'set' && waits(later))
                for (const c of [...on.get(name(later.kind, later.ref)) ?? []].reverse()) if (c.does === 'set' && waits(c) && !c.tried && log.indexOf(c) < log.indexOf(later)) {
                    for (const f of Object.keys(c.to)) if (f in later.to && !Array.isArray(c.to[f])) {
                        later.was[f] = c.was[f];
                        if (c.mine?.[f]) ((later.mine ??= {})[f] ??= []).push(...c.mine[f]);
                        delete c.to[f]; delete c.was[f];
                    }
                    if (!Object.keys(c.to).length) remove(c);
                }
            if (!unreached && !signedOut) for (const c of log.filter(waits)) {
                if (waitsForName(c)) continue;
                const now = truth[c.kind].get(c.ref);
                // No time to look first. If what we hold says somebody else has been there, the next page asks.
                if (c.does === 'set' && now && o.kinds[c.kind].read && compare(c, now).theirs.length) continue;
                if (c.does === 'drop' && c.undoes && o.kinds[c.kind].touched) continue;
                c.state = 'sending';
                const asked = ask();
                go(c).then((answer) => all(() => settle(c, answer, asked)), () => {});
            }
        });
        clearTimeout(waking); clearTimeout(trying);
        closed = true;
        keep();
    }
    /** What a page that has closed left behind. */
    function adopt(left: Change[]) {
        all(() => {
            for (const c of [...left].sort((a, b) => a.made - b.made)) {
                if (log.some((x) => x.id === c.id)) continue;
                if (!o.kinds[c.kind]) continue;
                if (!steps.has(c.step)) begin('', 'left over', c.step);
                const { next: _n, ...rest } = c;
                // What the closed page sent may still be on its way. Looking now, we'd see it as it was before.
                const next = c.tried && c.does === 'set' && c.state !== 'refused' ? Date.now() + LANDING : undefined;
                add({ ...rest, next, adopted: true, due: 0, state: c.state === 'refused' ? 'refused' : 'waiting' });
                if (c.state === 'refused') close(c);
            }
        });
        pump();
    }

    const status = () => {
        const out = log.filter((c) => c.state !== 'refused' && c.due <= Date.now());
        return { waiting: out.length, since: out.length ? Math.min(...out.map((c) => Math.max(c.made, c.due))) : null, unreached, signedOut, kept: kept().length };
    };
    /** A truth and view for this kind of thing. Read them; never write. */
    const of = <T>(kind: string) => ({ view: view[kind] as ReadonlyMap<string, T>, truth: truth[kind] as ReadonlyMap<string, T> });
    /** Is any of it still on its way? */
    const pending = (kind: string, ref: string) => (on.get(name(kind, real(ref))) ?? []).some((c) => c.state !== 'refused');

    return { of, ask, take, takeAll, lose, act, undo, redo, kept, group, retry, discard, resume, leaving, adopt, status, pending, real };
}
export type Changes = ReturnType<typeof createChanges>;
