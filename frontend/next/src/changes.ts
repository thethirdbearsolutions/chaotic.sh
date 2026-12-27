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

/**
 * A list as it's sent. Lists here are sets of ids: their order means
 * nothing. It's what someone added and took away, so it can't wipe what somebody else added.
 */
export interface Moved { add: unknown[]; drop: unknown[] }

/**
 * What it needs to know about one kind of thing. Set values the way the server
 * gives them back: one that it changes by more than the spaces at its ends
 * may look, to the next page, like somebody else's doing.
 */
export interface Kind<T = any> {
    /** Do it on the server. Answers with the thing as it is now, or null if there's nothing to say. A list that's set comes as `Moved`. */
    /** `again`: it may have been done already, the last time. */
    send(change: Change, body: Fields, again: boolean): Promise<T | null>;
    /**
     * The server's copy now; answers null when it isn't there. If there's no
     * way to ask, say `null` here: nothing can then be checked before it's sent.
     */
    read: ((ref: string) => Promise<T | null>) | null;
    /** The server does a thing once for its key, however often it's asked. If it doesn't, something made is never sent twice without asking. */
    once: boolean;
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
    /** `send` gathers changes like this into fewer requests, so any number may be sent at once. */
    together?(change: Change): boolean;
    /** Take back what `send` was given and is still holding. Answers whether it was. */
    recall?(change: Change): boolean;
    /** Who has worked on it since it was made, if anyone: then undo won't delete it. `null`: nobody else could have. */
    touched: ((ref: string, body: Fields) => Promise<string | null>) | null;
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
    /** All of its line happens, or none of it. */
    whole?: boolean;
    /** What of its line has happened already, to be put back if this can't. */
    past?: Change[];
    made: number;
    /** Not sent before this. */
    due: number;
    state: 'waiting' | 'sending' | 'refused';
    /** It may have reached the server already. */
    tried?: boolean;
    /** The key it was last sent with, and the key the server has answered. */
    asked?: string; heard?: string;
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
    /** elsewhere: this page slept so long that another took it over, and sees to it now. */
    reason: 'refused' | 'overtaken' | 'final' | 'gone' | 'elsewhere';
    why?: string; code?: string; detail?: unknown;
    /** overtaken: the fields somebody else has changed since, and who. */
    fields?: string[]; by?: string | null;
    /** What was written is kept, and waits in `kept()`. */
    kept?: boolean;
    /** The rest of its line: what didn't go because of it, and what was put back. */
    after?: Change[]; back?: Change[];
}

/** What one key did. One undo takes back all of it. */
/** `left`: what didn't happen. A step whose every part is there did nothing. */
export interface Step { id: string; label: string; turn: 'did' | 'undid' | 'redid' | 'left over'; changes: Change[]; left: Left[]; settled: Promise<Step> }

export type Part = { kind: string; line?: string; /** All of its line happens, or none of it. */ whole?: boolean } & (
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
    /** The ids of what was saved here and another page has taken over since, told once. A page that slept may have been taken for gone. */
    taken?(): string[] | null;
    /** Send nothing before `begin()`: what older pages left behind goes first. */
    wait?: boolean;
    /**
     * Whether somebody else's changes to this kind of thing are reaching us as they happen. If not, a closing page
     * can't tell whether it would go over them. Say so only for kinds the server does push, on a line heard from lately.
     */
    live?(kind: string): boolean;
}

/** So many requests at once: a browser queues more than this anyway. */
const ABREAST = 6;
/** Older than this, look before sending: somebody may have been there since. */
const STALE = 10_000;
/** How long what a closed page sent may take to land. */
const LANDING = 3_000;
/** Words from longer ago than this, found by a new page, aren't sent without asking. */
const KEY_LASTS = 23 * 3600_000;
const AGAIN = [408, 425, 429, 502, 503, 504];
/** After these it may have been done all the same. */
const UNSURE = [0, 408, 502, 504];

/** Not `randomUUID`: a browser has that only over https, and people run this at home over http. */
export const uid = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const flat = (v: unknown) => (v === null || v === undefined ? '' : typeof v === 'string' ? v.trim() : Array.isArray(v) ? JSON.stringify([...v].sort()) : JSON.stringify(v));
/** As good as the same: a server may tidy the ends of what it's given. */
export const same = (a: unknown, b: unknown) => flat(a) === flat(b);
/** The same to the letter. Four spaces before a line mean something in Markdown. */
const exact = (a: unknown, b: unknown) => (typeof a === 'string' && typeof b === 'string' ? a === b : same(a, b));
/** Times from the server, compared as text: "…00Z" comes before "…00.5Z". */
const older = (a: string, b: string) => a.replace('Z', '') < b.replace('Z', '');
const holdOf = (k: Kind, to: Fields) => (typeof k.hold === 'function' ? k.hold(to) : k.hold);
const list = (v: unknown) => (Array.isArray(v) ? v : []) as unknown[];
const isNew = (v: unknown): v is string => typeof v === 'string' && v.startsWith('new:');
/** Every id in a value, whether it's one or a list. */
const ids = (v: unknown) => (Array.isArray(v) ? v : [v]);

export function createChanges(o: Options) {
    const truth: Record<string, Map<string, any>> = {}, view: Record<string, Map<string, any>> = {};
    for (const k of Object.keys(o.kinds)) { truth[k] = new Map(); view[k] = new Map(); }

    /** A count that goes up whenever something is asked or learned, to tell which came first. */
    let count = 0;
    const learned = new Map<string, number>(), gone = new Map<string, number>();
    const log: Change[] = [], byThing = new Map<string, Change[]>();
    const steps = new Map<string, { step: Step; open: number; settle: () => void }>();
    const did: Step[] = [], undid: Step[] = [];
    /** A thing made here has a name of its own until the server gives it one. */
    const renamed = new Map<string, string>();
    let flying = 0, tries = 0, unreached = false, signedOut = false, closed = false, begun = !o.wait;

    const name = (kind: string, ref: string) => `${kind}:${ref}`;
    const real = (ref: string): string => { let r = ref; while (renamed.has(r)) r = renamed.get(r)!; return r; };
    const get = (kind: string, thing: any, f: string) => (o.kinds[kind].get ? o.kinds[kind].get!(thing, f) : thing[f]);
    const words = (c: Change) => (o.kinds[c.kind].words ?? []).some((f) => typeof c.to[f] === 'string' && (c.does === 'set' || (c.does === 'make' && !!flat(c.to[f]))));

    /** Words worth keeping: somebody wrote them, and this isn't them taking them back. Undoing a delete makes them again, and that counts. */
    const wrote = (c: Change) => words(c) && (c.does === 'make' || steps.get(c.step)?.step.turn !== 'undid');

    // ---- telling, once for each thing done --------------------------------------
    let deep = 0, dirty = false, unsaved = false;
    /** Steps that may be over: nobody can undo them, and nothing of them is in the log. */
    const ending = new Set<Step>();
    function all<R>(run: () => R): R {
        deep++;
        try { return run(); } finally {
            if (--deep === 0) {
                if (unsaved) { unsaved = false; keep(); }
                for (const s of ending) if (!did.includes(s) && !undid.includes(s) && !steps.get(s.id)?.open && !log.some((c) => c.step === s.id)) steps.delete(s.id);
                ending.clear();
                if (dirty) { dirty = false; o.changed(); }
            }
        }
    }
    let keeping: ReturnType<typeof setTimeout> | undefined;
    function keep() { clearTimeout(keeping); keeping = undefined; disown(); o.save(log, closed); }
    /** Another page has some of this one's changes: they're not ours to send or show any more. What was done since still is. */
    function disown() {
        const taken = o.taken?.();
        if (!taken) return;
        all(() => {
            const lost = log.filter((c) => taken.includes(c.id));
            for (const c of lost) { remove(c); unstack(c); }
            for (const c of lost) miss(c, { reason: 'elsewhere' });
            unsaved = true;
        });
    }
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
        for (const c of byThing.get(name(kind, ref)) ?? []) {
            if (c.state === 'refused') continue;
            if (c.does === 'make') now = o.kinds[kind].draft?.(ref, c.to);
            else if (c.does === 'drop') now = undefined;
            else if (now) now = put(kind, now, blend(c, now));
        }
        if (now === undefined) view[kind].delete(ref); else view[kind].set(ref, now);
        dirty = true;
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
        const maker = held ? undefined : log.find((c) => c.does === 'make' && c.kind === kind && c.state !== 'refused' && c.tried && o.kinds[kind].twin?.(thing, c.to));
        if (maker) { (aside.get(maker) ?? aside.set(maker, new Map()).get(maker)!).set(ref, thing); return; }
        const is = held ? judge(thing, held, !!asked, !!asked && asked > learned.get(key)!) : 'news';
        if (is === 'news') all(() => { truth[kind].set(ref, thing); learned.set(key, ++count); gone.delete(key); lay(kind, ref); });
        else if (is === 'unclear') void look(kind, ref);
    }
    /** Things that look like one being made here. Which of them is, the answer will tell. */
    const aside = new Map<Change, Map<string, any>>();
    function judge(thing: any, held: any, answer: boolean, later: boolean): 'news' | 'old' | 'unclear' {
        if (later) return 'news';
        const a = thing.updated_at, b = held.updated_at;
        if (!a || !b) return answer ? 'unclear' : 'news';
        if (older(a, b)) return 'unclear';
        // An answer to a change says more than a push does. Only what both have can differ.
        if (answer && a === b) return Object.keys(thing).some((f) => f in held && JSON.stringify(thing[f]) !== JSON.stringify(held[f])) ? 'unclear' : 'old';
        return 'news';
    }
    /**
     * A whole list. `holds` says what would be in it: anything that should be
     * and isn't is gone, unless we heard of it since asking. For one page of a
     * longer list, `take` each instead.
     */
    function takeAll(kind: string, things: any[], asked: number, holds: (thing: any) => boolean) {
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
    async function look(kind: string, ref: string, times = 0) {
        const read = o.kinds[kind].read, key = name(kind, ref);
        if (!read || looking.has(key)) return;
        looking.add(key);
        const asked = ask();
        try {
            const now = await read(ref);
            looking.delete(key);
            if (now) take(kind, now, asked); else if (asked > (learned.get(key) ?? 0)) lose(kind, ref);
        } catch {
            looking.delete(key);
            // Until somebody has looked, what's shown may be wrong.
            if (times < 8) setTimeout(() => { if (!closed) void look(kind, ref, times + 1); }, wait(times + 1));
        }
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
        (byThing.get(key) ?? byThing.set(key, []).get(key)!).push(c);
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
        const key = name(c.kind, c.ref), rest = byThing.get(key)!.filter((x) => x !== c);
        if (rest.length) byThing.set(key, rest); else byThing.delete(key);
        if (c.state !== 'refused') close(c);
        const s = steps.get(c.step);
        if (s) ending.add(s.step);
        lay(c.kind, c.ref);
        const like = aside.get(c);
        if (like) { aside.delete(c); for (const thing of like.values()) take(c.kind, thing); }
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
     * changes nothing. What was to happen to something that has gone is in the
     * step's `left`, and words written on it are kept. Parts in the same line stand together: when one is
     * refused, those after it don't go.
     */
    function act(label: string, parts: Part[], more: { forget?: boolean } = {}): Step | null {
        disown();
        const step = begin(label, 'did'), lost: Change[] = [];
        all(() => {
            for (const p of parts) {
                const put = (c: Change) => { if (p.whole) c.whole = true; step.changes.push(c); };
                if ('make' in p) { put(blank(step, p.kind, `new:${uid()}`, 'make', p.make, {}, p.line)); continue; }
                const ref = real(p.ref);
                if ('drop' in p) { put(blank(step, p.kind, ref, 'drop', p.drop, {}, p.line)); continue; }
                const now = view[p.kind].get(ref);
                if (!now) { lost.push(blank(step, p.kind, ref, 'set', { ...p.set }, { ...p.was }, p.line)); continue; }
                const to: Fields = {}, was: Fields = {};
                for (const f of Object.keys(p.set)) {
                    const before = p.was && f in p.was ? p.was[f] : get(p.kind, now, f);
                    if (!exact(p.set[f], before)) { to[f] = p.set[f]; was[f] = before; }
                }
                if (Object.keys(to).length) put(blank(step, p.kind, ref, 'set', to, was, p.line));
            }
            step.changes.forEach(add);
            if (step.changes.length && !more.forget) { did.push(step); forget(undid.splice(0)); if (did.length > 200) forget([did.shift()!]); }
            for (const c of lost) if (words(c)) { step.changes.push(c); add(c); refuse(c, new Refusal('It isn’t there any more.', 404, 'gone')); } else miss(c, { reason: 'gone' });
            ending.add(step);
        });
        if (!step.changes.length) { steps.get(step.id)?.settle(); if (!step.left.length) return null; }
        pump();
        return step;
    }

    const forget = (over: Step[]) => over.forEach((s) => ending.add(s));

    // ---- sending ----------------------------------------------------------------------
    let waking: ReturnType<typeof setTimeout> | undefined;
    const waitsForName = (c: Change) => (isNew(c.ref) && c.does !== 'make') || Object.values(c.to).some((v) => ids(v).some((x) => isNew(x) && log.some((m) => m.does === 'make' && m.state !== 'refused' && m.ref === real(x))));
    /** Done to something new that nobody is making any more. `beside`: what would be sent with it. */
    const orphan = (c: Change, beside: Change[] = []) => [...(c.does === 'make' ? [] : [c.ref]), ...Object.values(c.to).flatMap(ids)]
        .some((v) => isNew(v) && isNew(real(v)) && ![...log.filter((m) => m.state !== 'refused'), ...beside].some((m) => m.does === 'make' && m.ref === real(v)));
    function pump() {
        clearTimeout(waking);
        disown();
        if (unreached || signedOut || closed || !begun) return;
        const busy = new Set<string>(), now = Date.now();
        let wake = Infinity;
        for (const c of [...log]) {
            if (c.state === 'refused') continue;
            // In order along its line, and always in order with what else is done to the same thing.
            const thing = name(c.kind, c.ref), own = `${c.step} ${c.line}`, held = c.state === 'waiting' && c.due > now;
            const wait = busy.has(c.line) || busy.has(thing) || busy.has(own);
            busy.add(thing);
            if (held) {
                // The clock was put back.
                c.due = Math.min(c.due, now + (holdOf(o.kinds[c.kind], c.to) ?? 0));
                wake = Math.min(wake, c.due);
                // What's held back so it can be undone holds up what goes with it, and nothing else.
                busy.add(own);
                continue;
            }
            busy.add(c.line);
            if (wait) continue;
            if (c.state === 'sending' || waitsForName(c)) continue;
            if (c.next && c.next > now) { wake = Math.min(wake, c.next); continue; }
            if (flying < ABREAST || o.kinds[c.kind].together?.(c)) void send(c);
        }
        if (wake < Infinity) waking = setTimeout(pump, Math.max(0, wake - now));
    }
    /** Fifty answers in one breath are one reason to look for more to send. */
    let soon = false;
    function pumpSoon() { if (soon) return; soon = true; queueMicrotask(() => { soon = false; pump(); }); }
    async function send(c: Change) {
        c.state = 'sending';
        // What goes together is one request, however many there are.
        const one = o.kinds[c.kind].together?.(c) ? 0 : 1;
        flying += one;
        try {
            // Most changes need no look first, and leave in the same tick as the key press.
            const fine = clear(c);
            if (fine !== true && !(await fine)) return;
            // The page closed while we looked: `leaving` has sent it, or left it.
            if (closed || inFlight.has(c) || !log.includes(c)) return;
            const asked = ask(), again = c.tried, repeat = again && lastKey(c) === c.key, answer = await go(c);
            unreached = false; tries = 0;
            // It may only have repeated its first answer, and that may be old by now. So look, as before asking.
            if (repeat && c.does === 'set' && o.kinds[c.kind].read) { c.heard = c.key; keepSoon(); return; }
            all(() => settle(c, answer, asked, again));
        } catch (e) {
            failed(c, e);
        } finally {
            flying -= one;
            if (c.state === 'sending' && !inFlight.has(c)) c.state = 'waiting';
            pumpSoon();
        }
    }
    /**
     * What a closing page sends goes side by side, and may land in any order: an
     * older change on top of a newer one. So its answers aren't the last word on
     * a change to something we can look at. It stays, and is looked at again.
     */
    function unordered(c: Change) {
        if (c.does !== 'set' || !o.kinds[c.kind].read || c.state !== 'sending') return false;
        c.state = 'waiting'; c.adopted = true; c.next = Date.now() + LANDING;
        return true;
    }
    function failed(c: Change, e: unknown) {
        // There's nobody here to tell. The next page asks again, and hears the same.
        if (closed) { if (!unordered(c) && c.state === 'sending') c.state = 'waiting'; return; }
        all(() => trouble(c, e instanceof Refusal ? e : new Refusal(e instanceof Error ? e.message : String(e), 500)));
    }
    const named = (v: unknown) => (Array.isArray(v) ? v.map((x) => (isNew(x) ? real(x) : x)) : isNew(v) ? real(v) : v);
    /** A page that went suddenly didn't write it down. */
    const lastKey = (c: Change) => c.asked ?? c.key;
    /** Asked for, and not answered yet. */
    const inFlight = new Set<Change>(), /** For the first time. */ once = new Set<Change>();
    async function go(c: Change) {
        const body: Fields = { ...c.to };
        if (c.only) for (const f of Object.keys(body)) if (!c.only.includes(f)) delete body[f];
        for (const f of Object.keys(body)) {
            body[f] = named(body[f]);
            if (c.does === 'set' && Array.isArray(body[f])) {
                const want = list(body[f]), had = list(named(c.was[f]));
                body[f] = { add: want.filter((x) => !had.includes(x)), drop: had.filter((x) => !want.includes(x)) } satisfies Moved;
            }
        }
        const first = !c.tried;
        c.tried = true; c.asked = c.key;
        inFlight.add(c); if (first) once.add(c);
        try { return await o.kinds[c.kind].send(c, body, !first); } finally { inFlight.delete(c); once.delete(c); }
    }
    /** May this be sent again when its answer was lost? Not where the server would do it twice and we couldn't see that it had. */
    const repeats = (c: Change) => o.kinds[c.kind].once || c.does === 'drop' || (c.does === 'set' && !!o.kinds[c.kind].read);
    /** Is it still right to send this? Anything that could go over somebody else's work looks first. */
    function clear(c: Change): true | Promise<boolean> {
        const kind = o.kinds[c.kind];
        if (c.tried && !repeats(c)) return check(c);
        if (c.does === 'make' ? !c.adopted : c.does === 'drop' ? !(c.undoes && kind.touched)
            : !kind.read || !(c.undoes || c.tried || c.adopted || words(c) || Date.now() - Math.max(c.made, c.due) > STALE)) return true;
        return check(c);
    }
    async function check(c: Change): Promise<boolean> {
        const kind = o.kinds[c.kind];
        if (c.tried && !repeats(c)) { all(() => refuse(c, unsure())); return false; }
        if (c.does === 'make') {
            if (Date.now() - c.made < KEY_LASTS) return true;
            all(() => refuse(c, new Refusal(`This is from ${new Date(c.made).toLocaleString()}, and may not have been sent.`, 409, 'old')));
            return false;
        }
        if (c.does === 'drop') {
            const who = await kind.touched!(c.ref, c.to);
            if (closed || !log.includes(c)) return false;
            if (!who) return true;
            all(() => { remove(c); unstack(c); miss(c, { reason: 'overtaken', by: who }); });
            return false;
        }
        const asked = ask(), thing = await kind.read!(c.ref);
        // The page closed meanwhile, and may have sent it as it did.
        if (closed || !log.includes(c)) return false;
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
                // Undoing is different: what's left of it is still worth doing.
                const off = c.whole && !Object.keys(c.to).length && (!c.undoes || steps.get(c.step)?.step.turn === 'redid'), after = off ? restOf(c) : [];
                for (const d of [...after].reverse()) { rebase(d); remove(d); unstack(d); }
                miss(lost, { reason: 'overtaken', fields: theirs, after, back: off ? putBack(c) : [] });
                lay(c.kind, c.ref);
            }
            // It isn't so. If the server never answered, it may still be on its way there: with the same key, it's done once,
            // whichever arrives first. If it did answer, something landed on top (a closing page's requests can come out of
            // order), and with the old key it would only say the same again.
            if (todo.length) {
                if (!c.tried) c.only = todo;
                else if (c.heard === c.key || lastKey(c) !== c.key || theirs.length || past.length || Date.now() - c.made > KEY_LASTS) { c.key = uid(); c.only = todo; }
                return true;
            }
            remove(c);
            if (!Object.keys(c.to).length) unstack(c); else if (c.tried) carry(c);
            return false;
        });
    }
    const unsure = () => new Refusal('The server didn’t answer, so this may have arrived or not. Look before you send it again.', 409, 'unsure');
    const pick = (from: Fields, fs: string[]): Fields => Object.fromEntries(fs.map((f) => [f, from[f]]));
    /**
     * What a closed page left, set again since. The old page asked for High, and
     * you've since asked for Low. High may have landed or not; sent now, it could
     * land on top of Low. So it isn't sent, and Low is told that finding High there
     * is my doing (`mine`), not somebody else's.
     */
    function overtakenByMe(c: Change): string[] {
        if (!c.adopted) return [];
        const past: string[] = [], at = log.indexOf(c);
        for (const f of Object.keys(c.to)) if (!Array.isArray(c.to[f])) {
            const next = (byThing.get(name(c.kind, c.ref)) ?? []).find((d) => d.does === 'set' && d.state !== 'refused' && f in d.to && log.indexOf(d) > at);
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
        const before = (byThing.get(name(c.kind, c.ref)) ?? []).filter((d) => d.does === 'set' && d.state !== 'refused' && log.indexOf(d) < log.indexOf(c));
        for (const f of Object.keys(c.to)) {
            const now = get(c.kind, base, f);
            if (past.includes(f)) continue;
            if (Array.isArray(c.to[f])) { if (!same(blend(c, base)[f], now)) todo.push(f); }
            else if (exact(now, c.to[f])) continue;
            else if (exact(now, c.was[f])) todo.push(f);
            else if (same(now, c.to[f])) continue;
            // As it was before this, or before something of mine that hasn't landed yet.
            else if (same(now, c.was[f]) || c.mine?.[f]?.some((v) => same(v, now)) || before.some((d) => f in d.to && same(d.was[f], now))) todo.push(f);
            else theirs.push(f);
        }
        return { theirs, todo };
    }

    // ---- what the server answered -----------------------------------------------------
    /** `again`: it had been sent before, so the answer may be the first one repeated, and old by now. */
    function settle(c: Change, answer: any, asked: number, again = false) { heed(c, answer, asked, again); carry(c); }
    function heed(c: Change, answer: any, asked: number, again: boolean) {
        // We may have been told of it, and of what was done to it since, before we knew it was this.
        const since = c.does === 'make' && again && answer ? aside.get(c)?.get(answer.id) : undefined;
        if (c.does === 'make' && answer) aside.get(c)?.delete(answer.id);
        remove(c);
        if (c.does === 'drop') return lose(c.kind, c.ref);
        if (c.does === 'make') {
            if (!answer) return;
            rename(c, answer.id);
            take(c.kind, answer, again ? undefined : asked);
            if (since?.updated_at && !older(since.updated_at, answer.updated_at ?? '')) take(c.kind, since);
            if (again) void look(c.kind, answer.id);
            return;
        }
        const key = name(c.kind, c.ref), held = truth[c.kind].get(c.ref);
        // Until we know better, it's as it was with this done to it.
        const done = () => { if (held) { truth[c.kind].set(c.ref, put(c.kind, held, blend(c, held))); learned.set(key, ++count); lay(c.kind, c.ref); } };
        if (!answer) return done();
        // Undo, and what I did next, compare with what the server kept, which may not be letter for letter what was sent.
        for (const f of Object.keys(c.to)) if (!Array.isArray(c.to[f])) {
            const now = get(c.kind, answer, f);
            for (const d of byThing.get(key) ?? []) if (d.does === 'set' && f in d.was && exact(d.was[f], c.to[f])) d.was[f] = now;
            c.to[f] = now;
        }
        const later = asked > learned.get(key)!, stale = !!(held && answer.updated_at && held.updated_at && older(answer.updated_at, held.updated_at));
        if (held && !o.kinds[c.kind].read && judge(answer, held, true, later) === 'unclear') {
            // What we've heard since is newer, and has this in it.
            if (stale) return;
            // There's no way to look, and this is what the server said to me.
            truth[c.kind].set(c.ref, answer); learned.set(key, ++count);
            return lay(c.kind, c.ref);
        }
        if (held && judge(answer, held, true, later) === 'unclear') {
            // As above, unless its time says nothing.
            if (!stale) done();
            return void look(c.kind, c.ref);
        }
        take(c.kind, answer, again ? undefined : asked);
    }
    function rename(c: Change, to: string) {
        const from = c.ref;
        renamed.set(from, to);
        const key = name(c.kind, from), mine = byThing.get(key) ?? [];
        byThing.delete(key);
        const swap = (x: Change) => {
            if (x.ref === from && x.kind === c.kind) x.ref = to;
            if (x.line === key) x.line = name(c.kind, to);
            for (const v of [x.to, x.was]) for (const f of Object.keys(v)) if (ids(v[f]).includes(from)) v[f] = Array.isArray(v[f]) ? list(v[f]).map((i) => (i === from ? to : i)) : to;
        };
        c.ref = to;
        log.forEach(swap);
        if (mine.length) byThing.set(name(c.kind, to), mine);
        view[c.kind].delete(from);
        keepSoon();
    }
    function trouble(c: Change, e: Refusal) {
        if (!log.includes(c)) return;
        if (e.code === 'idempotency_key_expired' && e.detail?.original_refused === false) {
            // Done long ago, though we never heard.
            if (c.does !== 'make') { settle(c, null, ask()); return void look(c.kind, c.ref); }
            // If we've come across one thing just like it, that's the one.
            const like = [...aside.get(c)?.values() ?? []];
            if (like.length === 1) return settle(c, like[0], ask(), true);
            // If not, it comes with the next load, but nothing here can say which it is.
            for (const d of log.filter((x) => x !== c && needs(x, c.ref))) if (log.includes(d) && d.state !== 'refused') refuse(d, new Refusal('What this belongs to was saved long ago, and has to be found again first.', 409, 'strayed'));
            settle(c, null, ask()); unstack(c);
            miss(c, { reason: 'refused', why: 'It was saved, but long ago. Load the page again to see it.', code: 'late' });
        } else if (!repeats(c) && UNSURE.includes(e.status)) {
            refuse(c, unsure());
            if (!e.status) { unreached = true; again(); }
        } else if (e.status === 0 || e.status === 401) {
            c.state = 'waiting';
            if (e.status) signedOut = true; else unreached = true;
            dirty = true; unsaved = true;
            if (!e.status) again();
        } else if (AGAIN.includes(e.status) || e.code === 'idempotency_in_flight') {
            c.state = 'waiting';
            // It said it hasn't done it.
            if (!repeats(c)) c.tried = false;
            c.tries = (c.tries ?? 0) + 1;
            c.next = Date.now() + (e.after ? e.after * 1000 : wait(c.tries));
            dirty = true;
        } else if (c.does === 'drop' && e.status === 404) { remove(c); lose(c.kind, c.ref); }
        else refuse(c, e);
    }
    const wait = (n: number) => Math.min(30_000, 500 * 2 ** n);
    let trying: ReturnType<typeof setTimeout> | undefined;
    function rest() { clearTimeout(trying); trying = undefined; }
    /** Fifty changes that failed in one request are one failure. */
    function again() { if (trying) return; if (closed) return; trying = setTimeout(wake, wait(++tries)); }
    /** The line is back, or might be; or somebody has signed in again. */
    function resume() {
        rest();
        // Brought back whole by the Back button, after it had said goodbye.
        if (closed) { closed = false; keep(); }
        signedOut = false;
        wake();
    }
    function wake() {
        rest();
        unreached = false;
        pump();
        o.changed();
    }

    /** Done to this thing, or naming it. */
    const needs = (d: Change, ref: string) => d.ref === ref || Object.values(d.to).some((v) => ids(v).includes(ref));
    /** Off the screen it comes. Words are kept, with whatever was to go after them. */
    function refuse(c: Change, e: Refusal, theirs?: string[]) {
        const after = log.slice(log.indexOf(c) + 1).filter((d) => d.state === 'waiting' && (goesWith(d, c) || (c.does === 'make' && needs(d, c.ref))));
        const group = [c, ...after], kept = group.some(wrote);
        for (const d of [...group].reverse()) rebase(d);
        for (const d of group) {
            if (kept) { d.state = 'refused'; d.with = c.id; close(d); lay(d.kind, d.ref); } else remove(d);
            unstack(d);
        }
        c.why = e.message; c.code = e.code;
        unsaved = true;
        const back = kept ? [] : putBack(c);
        miss(c, { ...(theirs ? { reason: 'overtaken', fields: theirs } : { reason: 'refused', why: e.message, code: e.code, detail: e.detail }), kept, after, back });
    }
    const goesWith = (d: Change, c: Change) => d.step === c.step && d.line === c.line;
    const restOf = (c: Change) => log.slice(log.indexOf(c) + 1).filter((d) => d.state === 'waiting' && goesWith(d, c));
    /** Done, but the rest of its line isn't yet. It's written down with what comes next, so the page after this one knows too. */
    function carry(c: Change) {
        const next = c.whole && log.find((d) => d.state !== 'refused' && goesWith(d, c));
        if (next) next.past = [...(c.past ?? []), c];
        c.past = undefined;
    }
    /** This couldn't be, so what was done for its sake is undone, wherever nobody else has been since. Answers with what that was. */
    function putBack(c: Change): Change[] {
        const past = (c.past ?? []).filter((p) => holdOf(o.kinds[p.kind], p.to) === undefined);
        c.past = undefined;
        for (const p of [...past].reverse()) {
            unstack(p);
            p.ref = real(p.ref);
            const back = opposite(steps.get(c.step)?.step ?? begin('', 'left over', c.step), p);
            if (back.does === 'make') anew(back, p); else back.undoes = true;
            add(back);
        }
        return past;
    }
    /** This never happened, so what came after it replaced what was there before. */
    function rebase(c: Change) {
        if (c.does !== 'set') return;
        for (const d of byThing.get(name(c.kind, c.ref)) ?? []) if (d !== c && d.does === 'set' && log.indexOf(d) > log.indexOf(c))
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
    /** On its way, but it hadn't left. */
    function recalled(c: Change) {
        if (!once.has(c) || !o.kinds[c.kind].recall?.(c)) return false;
        inFlight.delete(c); once.delete(c);
        return true;
    }
    const opposite = (step: Step, c: Change) => blank(step, c.kind, c.ref, c.does === 'set' ? 'set' : c.does === 'make' ? 'drop' : 'make', c.does === 'set' ? { ...c.was } : c.to, c.does === 'set' ? { ...c.to } : {}, c.line);
    /** What was taken away comes back as something new, and answers to its old name. */
    function anew(back: Change, c: Change, never = false) {
        back.ref = `new:${uid()}`;
        if (!isNew(c.ref) || never) renamed.set(c.ref, back.ref);
        if (c.line === name(c.kind, c.ref)) back.line = name(c.kind, back.ref);
    }
    /** The opposite of a step, wherever nobody else has been since. */
    function turn(from: Step, way: 'undid' | 'redid'): Step {
        const step = begin(from.label, way), send: Change[] = [], quiet: Left[] = [], /** Lines that can't be done again whole. */ off = new Set<string>();
        all(() => {
            for (const c of [...from.changes].reverse()) {
                if (off.has(c.line)) continue;
                const live = log.includes(c), hold = holdOf(o.kinds[c.kind], c.to), never = neverSent.has(c);
                c.ref = real(c.ref);
                const back = opposite(step, c);
                back.undoes = true;
                if (c.whole) back.whole = true;
                if (live && !c.mine && ((c.state === 'waiting' && !c.tried) || recalled(c))) {
                    // It hasn't gone anywhere yet, so there's nothing to take back.
                    rebase(c); remove(c); neverSent.add(back); step.changes.push(back);
                    // What was done to it goes too, but not what was written on it.
                    if (c.does === 'make') for (const d of log.filter((x) => needs(x, c.ref))) if (log.includes(d) && d.state !== 'refused') {
                        if (wrote(d)) refuse(d, new Refusal('What this was written on was undone.', 409, 'undone')); else remove(d);
                    }
                    continue;
                }
                if (hold !== undefined && !never) { quiet.push({ change: c, reason: 'final' }); continue; }
                if (back.does === 'make') {
                    anew(back, c, never); back.undoes = false;
                } else if (back.does === 'set' && !live) {
                    const now = truth[c.kind].get(c.ref);
                    if (!now) { quiet.push({ change: c, reason: 'gone' }); if (c.whole) off.add(c.line); continue; }
                    const theirs = Object.keys(back.to).filter((f) => !Array.isArray(back.to[f]) && !same(get(c.kind, view[c.kind].get(c.ref) ?? now, f), back.was[f]));
                    if (theirs.length) quiet.push({ change: { ...c, step: step.id }, reason: 'overtaken', fields: theirs });
                    for (const f of theirs) { delete back.to[f]; delete back.was[f]; }
                    if (!Object.keys(back.to).length) { if (c.whole && way === 'redid') off.add(c.line); continue; }
                }
                step.changes.push(back); send.push(back);
            }
            send.forEach(add);
            forget([from]);
        });
        o.news(step);
        for (const l of quiet) miss({ ...l.change, step: step.id }, { reason: l.reason, fields: l.fields });
        if (!steps.get(step.id)!.open) steps.get(step.id)!.settle();
        pump();
        return step;
    }
    /**
     * Called off before they were sent, so doing one again is as if it were new.
     * Say you make a thing offline, undo, redo: redo can't look for the thing on
     * the server, or say it's too late, because nothing ever left.
     */
    const neverSent = new WeakSet<Change>();
    function undo(): Step | null {
        disown();
        const step = did.pop();
        if (!step) return null;
        const back = turn(step, 'undid');
        if (back.changes.length) undid.push(back);
        return back;
    }
    function redo(): Step | null {
        disown();
        const step = undid.pop();
        if (!step) return null;
        const back = turn(step, 'redid');
        if (back.changes.length) did.push(back);
        return back;
    }

    /** Done, and not undone since. */
    const stands = (step: Step) => did.includes(step);

    // ---- what was refused ---------------------------------------------------------------------
    const group = (id: string) => log.filter((c) => c.state === 'refused' && c.with === id);
    /** What was written and refused, until somebody sends it again or throws it away. */
    const kept = () => log.filter((c) => c.state === 'refused' && c.with === c.id);
    /** Send it again as it stands; null if there's nowhere for it to go. Where somebody else had changed it, this now goes over theirs. */
    function retry(id: string): Step | null {
        disown();
        const was = group(id);
        if (!was.length) return null;
        // What it was written on never got a name, and never will. The words stay.
        if (was.some((c) => orphan(c, was))) { was[0].why = 'What this belongs to isn’t here any more, so it can’t be sent. You can still copy it.'; keep(); o.changed(); return null; }
        const step = begin(steps.get(was[0].step)?.step.label ?? '', 'did');
        all(() => {
            was.forEach(remove);
            for (const c of was) {
                const now = view[c.kind].get(real(c.ref)), again = blank(step, c.kind, c.does === 'make' ? c.ref : real(c.ref), c.does, c.to, { ...c.was }, c.line);
                if (now && c.does === 'set') for (const f of Object.keys(c.to)) if (!Array.isArray(c.to[f])) again.was[f] = get(c.kind, now, f);
                if (c.whole) again.whole = true;
                // The server may still know the old key, and say it was done.
                if (c.code === 'old') { again.key = c.key; again.tried = true; }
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
        disown();
        const was = group(id);
        all(() => { was.forEach(remove); unsaved = true; });
        return was;
    }

    // ---- a page that closes, and the one after it ------------------------------------------------
    /**
     * The page is going. Send what we can, and leave it all written down: the
     * next page asks again with the same keys, and the server does each once.
     *
     * There's no time to look before sending. So undoing, and writing over
     * words, go now only if we'd have heard of somebody else's change; if not,
     * they wait for the next page, which can look and can say what happened.
     */
    function leaving() {
        if (closed) return;
        all(() => {
            const waits = (c: Change) => c.state !== 'refused' && !inFlight.has(c);
            // What goes together goes one at a time, in case the first is refused. The next page sends the rest.
            const first = new Map<string, Change>();
            for (const c of log) { const own = `${c.step} ${c.line}`; if (c.state !== 'refused' && !first.has(own)) first.set(own, c); }
            const goes = (c: Change) => {
                if (unreached || signedOut || !begun || !waits(c) || waitsForName(c) || first.get(`${c.step} ${c.line}`) !== c || (c.tried && !repeats(c))) return false;
                const kind = o.kinds[c.kind], now = truth[c.kind].get(c.ref);
                if (c.does === 'drop') return !(c.undoes && kind.touched);
                if (c.does === 'make' || !kind.read) return true;
                // No time to look first. If what we hold says somebody else has been there, the next page asks.
                return !(now && compare(c, now).theirs.length) && !((c.undoes || words(c)) && !o.live?.(c.kind));
            };
            // These go side by side and may land in any order, so no two may set the same field. Todo, then Done,
            // then Canceled, all still waiting: only Canceled goes, as a change from what Todo replaced.
            for (const later of [...log].reverse()) if (later.does === 'set' && goes(later))
                for (const c of [...byThing.get(name(later.kind, later.ref)) ?? []].reverse()) if (c.does === 'set' && waits(c) && log.indexOf(c) < log.indexOf(later)) {
                    for (const f of Object.keys(c.to)) if (f in later.to && !Array.isArray(c.to[f])) {
                        // Tried before, it may have landed or not. Finding either value there is my doing.
                        if (c.tried) ((later.mine ??= {})[f] ??= []).push(c.was[f], c.to[f], ...(c.mine?.[f] ?? []));
                        else {
                            later.was[f] = c.was[f];
                            if (c.mine?.[f]) ((later.mine ??= {})[f] ??= []).push(...c.mine[f]);
                        }
                        delete c.to[f]; delete c.was[f];
                    }
                    if (!Object.keys(c.to).length) remove(c);
                }
            for (const c of log.filter(goes)) {
                c.state = 'sending';
                const asked = ask(), again = c.tried;
                go(c).then((answer) => { if (!unordered(c)) all(() => settle(c, answer, asked, again)); }, (e) => { if (!unordered(c)) failed(c, e); }).finally(pump);
            }
        });
        clearTimeout(waking); rest();
        closed = true;
        keep();
    }
    /**
     * What a page that has gone left behind, put before anything done here. With
     * more than one such page, their changes go in the order they were made.
     * Answers with what this page doesn't know how to do (it's from a newer
     * version, say), for somebody else to find.
     */
    function adopt(left: Change[]): Change[] {
        const strange = left.filter((c) => !o.kinds[c.kind]), before = log.filter((c) => c.adopted), mine = log.filter((c) => !c.adopted);
        const back = (c: Change) => { log.push(c); const key = name(c.kind, c.ref); (byThing.get(key) ?? byThing.set(key, []).get(key)!).push(c); lay(c.kind, c.ref); };
        const known = new Set(log.map((c) => c.id));
        log.length = 0;
        byThing.clear();
        all(() => {
            for (const c of left) {
                while (before.length && before[0].made <= c.made) back(before.shift()!);
                if (strange.includes(c) || known.has(c.id)) continue;
                known.add(c.id);
                if (!steps.has(c.step)) begin('', 'left over', c.step);
                // It may have been sent, whatever is written here: a page that crashed didn't get to say.
                const { next: _n, ...rest } = c, refused = c.state === 'refused';
                // And it may still be on its way. Looking now, we'd see the thing as it was before.
                const next = c.does === 'set' && !refused ? Date.now() + LANDING : undefined;
                add({ ...rest, next, adopted: true, tried: true, due: 0, state: refused ? 'refused' : 'waiting' });
                if (refused) close(c);
            }
            for (const c of [...before, ...mine]) back(c);
            for (const c of log.filter((x) => x.adopted)) if (c.state !== 'refused' && log.includes(c) && orphan(c)) refuse(c, new Refusal('What this belongs to isn’t here any more.', 409, 'strayed'));
        });
        pump();
        return strange;
    }
    /** Older pages' changes are all in: start sending. */
    function begin_() { begun = true; pump(); }

    /** Send what is being held back so that you could take it back. From here on you can't. */
    function hurry() { const now = Date.now(); for (const c of log) if (c.due > now) c.due = now; keep(); pump(); }

    const status = () => {
        const sent = log.filter((c) => c.state !== 'refused' && c.due <= Date.now());
        return { waiting: sent.length, held: log.filter((c) => c.state !== 'refused').length - sent.length, since: sent.length ? Math.min(...sent.map((c) => Math.max(c.made, c.due))) : null, unreached, signedOut, kept: kept().length };
    };
    /** A truth and view for this kind of thing. Read them; never write. */
    const of = <T>(kind: string) => ({ view: view[kind] as ReadonlyMap<string, T>, truth: truth[kind] as ReadonlyMap<string, T> });
    /** Is any of it still on its way? */
    const pending = (kind: string, ref: string) => (byThing.get(name(kind, real(ref))) ?? []).some((c) => c.state !== 'refused');

    return { of, ask, take, takeAll, lose, act, undo, redo, stands, kept, group, retry, discard, resume, leaving, adopt, begin: begin_, hurry, status, pending, real };
}
export type Changes = ReturnType<typeof createChanges>;
