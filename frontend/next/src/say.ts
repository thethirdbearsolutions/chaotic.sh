/**
 * Plain words for what a ticket should be: “bo high”, “assign to bo and mark
 * done”, “bug in webhooks”. You say the values; which field each belongs to
 * follows from the word itself. All of it has to mean something, or nothing
 * is made of any: “bo hgh” isn't half done, and neither is “no bo”.
 */
export type Part = 'status' | 'priority' | 'assignee' | 'label' | 'kind' | 'estimate' | 'sprint' | 'epic';
export interface Word { part: Part; /** What it can be called. */ names: string[] }
/** One thing said. `off`: take it away, which only a label can be. */
export interface Said<W extends Word = Word> { word: W; off?: boolean }
export interface Heard<W extends Word = Word> {
    /** What it may mean, the likeliest first: “al high” is Alice or Albert. */
    readings: Said<W>[][];
    /** How many more there are than that. */
    more: number;
    /** Why there are none. Left out while you're in the middle of saying it. */
    why?: string;
}

/** They hold a sentence together and say nothing by themselves. */
const FILLER = new Set('a add an and as assign be change for give go is issue it make mark move of on please put set should the this ticket to with'.split(' '));
/** More has to follow. */
const OPEN = new Set(['to', 'in', 'under', 'no', 'not', 'without', 'remove']);
const NOT = new Set(['no', 'not', 'without', 'remove']);
const FIELD: Record<string, Part> = { status: 'status', priority: 'priority', assignee: 'assignee', owner: 'assignee', label: 'label', labels: 'label', labelled: 'label', type: 'kind', estimate: 'estimate', estimated: 'estimate', sprint: 'sprint', epic: 'epic' };
/** Made of the words you'd search with, so these count only after “in”, “under” or “epic”, or by their whole name. */
const HOMES: Part[] = ['sprint', 'epic'];
const MOST = 8, TRIED = 200;

/** Words as they're compared: small letters, and none of the marks a sentence has. */
const tidy = (text: string) => text.toLowerCase().split(/[\s,;:!?“”"()]+/).map((w) => w.replace(/^#/, '').replace(/\.+$/, '')).filter(Boolean);
const tidied = new WeakMap<Word, string[]>();
const namesOf = (w: Word) => { let n = tidied.get(w); if (!n) tidied.set(w, n = w.names.map((x) => tidy(x).join(' ')).filter(Boolean)); return n; };

/** 3: that's its name, 2: its name begins so, 1: a word in its name does. */
function fits(word: Word, said: string) {
    let best = 0;
    for (const n of namesOf(word)) {
        if (n === said) return 3;
        const at = n.startsWith(said) ? 0 : n.indexOf(` ${said}`);
        if (at < 0) continue;
        // “1” isn't the start of 12, and “priority” isn't a short way to say “no priority”.
        if (/\d$/.test(said) && /\d/.test(n[at + (at && 1) + said.length] ?? '')) continue;
        if (at && (n.startsWith('no ') || said.length < 3)) continue;
        best = Math.max(best, at ? 1 : 2);
    }
    // One letter says too little, except where one is a word.
    return said.length < 2 && /[a-z]/.test(said) ? 0 : best;
}
/** All that fit best, and just as well. */
function closest<W extends Word>(words: W[], said: string, least: number): W[] {
    let best = Math.max(1, least), all: W[] = [];
    for (const w of words) { const f = fits(w, said); if (f > best) { best = f; all = [w]; } else if (f === best) all.push(w); }
    return all;
}
const over = (w: Word) => w.part === 'status' && /^(done|cancel)/.test(namesOf(w)[0]);

/** What a phrase may mean. */
export function say<W extends Word>(phrase: string, words: W[]): Heard<W> {
    const said = tidy(phrase), homes = words.filter((w) => HOMES.includes(w.part)), plain = words.filter((w) => !HOMES.includes(w.part));
    /** For each thing said, what it may be; null: nothing after all. */
    const slots: (Said<W> | null)[][] = [];
    const none = (why?: string): Heard<W> => ({ readings: [], more: 0, why });
    /** The longest run of words from here that names something, and how many words that is. `whole`: only by its whole name. */
    const longest = (from: number, among: W[], whole = false): [W[], number] => {
        if (from >= said.length) return [[], 0];
        // What doesn't answer to the first word doesn't answer to more of them.
        const near = among.filter((w) => namesOf(w).some((n) => n.startsWith(said[from]) || n.includes(` ${said[from]}`)));
        if (!near.length) return [[], 0];
        for (let n = Math.min(said.length - from, Math.max(...near.flatMap((w) => namesOf(w).map((x) => x.split(' ').length)))); n > 0; n--) {
            // “Sprint” alone names none of them.
            if (n === 1 && FIELD[said[from]] && !near.some((w) => namesOf(w).includes(said[from]))) break;
            const all = closest(near, said.slice(from, from + n).join(' '), whole || (n === 1 && NOT.has(said[from])) ? 3 : n > 1 ? 2 : 1);
            if (all.length) return [all, n];
        }
        return [[], 0];
    };
    let i = 0;
    /** `words` from here are said, and mean one of these. */
    const take = (all: W[], n: number, off = false) => { slots.push(all.map((word) => (off ? { word, off } : { word }))); i += n; };
    /** Up to where the next thing begins, to say what wasn't understood. */
    const unknown = (n = 1) => none(`Nothing here is called “${said.slice(i, i + n).join(' ')}”`);

    while (i < said.length) {
        const t = said[i], last = i === said.length - 1, field = FIELD[t];
        // “In progress” and “no priority” before “in” and “no”; “next sprint” without either.
        const here = longest(i, plain), home = longest(i, homes, true);
        if (home[1] > here[1]) { take(...home); continue; }
        if (here[1] > 1 && !(t === 'in' || t === 'under')) { take(...here); continue; }
        if (last && OPEN.has(t) && !here[1]) return none();
        if (NOT.has(t)) {
            // “No estimate”, however it's put.
            const off = FIELD[said[i + 1]], empty = off && words.filter((w) => w.part === off && namesOf(w)[0].startsWith('no '));
            if (empty?.length) { take(empty, 2); continue; }
            for (let n = 1, more = 1; n;) {
                const labels = longest(i + more, plain.filter((w) => w.part === 'label'));
                n = labels[1];
                if (!n && more > 1 && slots.length) { i += more - 1; break; }
                if (!n) return i + more >= said.length ? none() : none(`Only a label can be taken away, not “${said[i + more]}”`);
                take(labels[0], more + n, true);
                // “No api and perf” is about both.
                more = 0;
                while (said[i] === 'and' || said[i] === 'or') i++;
                if (i >= said.length || !longest(i, plain.filter((w) => w.part === 'label'))[1] || longest(i, plain)[0].some((w) => w.part !== 'label')) break;
            }
            continue;
        }
        if (t === 'in' || t === 'under') {
            // “In the epic webhooks”, “in done”, “in progress”.
            let to = i + 1;
            while (['the', 'epic'].includes(said[to]) && !longest(to, homes, true)[1]) to++;
            const [a, n] = longest(to, homes), [b, m] = here[1] > 1 ? [here[0].filter((w) => w.part === 'status'), here[1]] : longest(to, plain.filter((w) => w.part === 'status' && !namesOf(w)[0].startsWith('in ')));
            const long = Math.max(n && to - i + n, m && (here[1] > 1 ? m : to - i + m));
            if (!long) return to >= said.length || (FIELD[said[to]] && to === said.length - 1) ? none() : (i = to, unknown(FIELD[said[to]] ? 2 : 1));
            take([...(m && (here[1] > 1 ? m : to - i + m) === long ? b : []), ...(n && to - i + n === long ? a : [])], long);
            continue;
        }
        if (field) {
            // “Priority to high”, then “high priority”.
            let to = i + 1;
            while (['to', 'is', 'as', 'the', 'should', 'be'].includes(said[to])) to++;
            const [all, n] = longest(to, words.filter((w) => w.part === field)), was = slots.at(-1), same = was?.filter((x) => x?.word.part === field);
            if (n) { i = to; take(all, n); continue; }
            // “Epic” is a kind of ticket as well.
            if (here[1]) { take(...here); continue; }
            if (same?.length) { slots[slots.length - 1] = same; i++; continue; }
            if (to >= said.length) return none();
            i = to;
            return unknown();
        }
        if (FILLER.has(t)) {
            // Somebody may be called Mark, but “mark done” is about the ticket.
            const all = closest(plain, t, 3).map((word) => ({ word })), verb = longest(i + 1, plain)[0].some((w) => w.part === 'status');
            if (all.length) slots.push(verb ? [null, ...all] : [...all, null]);
            i++; continue;
        }
        if (!here[1]) return unknown();
        // What's over and done with is the last thing to take two letters for.
        take([...here[0]].sort((a, b) => Number(over(a)) - Number(over(b))), here[1]);
    }

    const readings: Said<W>[][] = [], seen = new Set<string>();
    let clash: Said<W>[] | undefined, count = slots.reduce((n, s) => n * s.length, 1);
    const ids = new Map<W, number>(), idOf = (w: W) => ids.get(w) ?? (ids.set(w, ids.size), ids.size - 1);
    for (let n = 0; n < Math.min(count, TRIED); n++) {
        let left = n;
        const all: Said<W>[] = [];
        for (let s = slots.length - 1; s >= 0; s--) { const x = slots[s][left % slots[s].length]; left = Math.floor(left / slots[s].length); if (x) all.unshift(x); }
        const one = all.filter((x, at) => !all.slice(0, at).some((y) => y.word === x.word && y.off === x.off));
        // Nobody can be two things at once, and there's no telling which was meant.
        const two = one.flatMap((x, at) => { const y = one.slice(at + 1).find((z) => (x.word.part === 'label' ? z.word === x.word : z.word.part === x.word.part)); return y ? [[x, y]] : []; })[0];
        if (two) { clash ??= two; continue; }
        const key = one.map((x) => `${x.off ? '-' : ''}${idOf(x.word)}`).sort().join();
        if (one.length && !seen.has(key)) { seen.add(key); readings.push(one); }
    }
    if (!readings.length && clash) return none(clash[0].word === clash[1].word ? `“${clash[0].word.names[0]}” can’t be both there and not` : `It can’t be both “${clash[0].word.names[0]}” and “${clash[1].word.names[0]}”`);
    return { readings: readings.slice(0, MOST), more: Math.max(0, readings.length - MOST) + Math.max(0, count - TRIED) };
}
