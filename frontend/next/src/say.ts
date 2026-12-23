/**
 * Plain words for what a ticket should be: “bo high”, “assign to bo and mark
 * done”, “bug in webhooks”. You say the values; which field each belongs to
 * follows from the word itself. Every word has to mean something, or nothing
 * is made of any: “bo hgh” isn't half done.
 */
export type Part = 'status' | 'priority' | 'assignee' | 'label' | 'kind' | 'estimate' | 'sprint' | 'epic';
export interface Word { part: Part; /** What it can be called, in lower case. */ names: string[] }
/** One thing said. `off`: take it away, which only a label can be. */
export interface Said<W extends Word = Word> { word: W; off?: boolean }

/** They hold a sentence together and say nothing by themselves. */
const FILLER = new Set('a an and as assign change for give is issue it make mark move on put set the this ticket to with'.split(' '));
const NOT = new Set(['no', 'not', 'without', 'remove']);
const PARTS: Record<string, Part> = { status: 'status', priority: 'priority', assignee: 'assignee', label: 'label', labels: 'label', labelled: 'label', type: 'kind', estimate: 'estimate', sprint: 'sprint', epic: 'epic' };
/** Made of the words you'd search with, so these count only after “in”, “under” or “epic”, or by their whole name. */
const HOMES: Part[] = ['sprint', 'epic'];
const LONGEST = 6, MOST = 4;

/** 3: that's its name, 2: its name begins so, 1: a word in its name does. */
function fits(word: Word, said: string) {
    let best = 0;
    for (const n of word.names) best = Math.max(best, n === said ? 3 : n.startsWith(said) ? 2 : n.includes(` ${said}`) ? 1 : 0);
    return best;
}
/** All that fit best, and just as well. */
function closest<W extends Word>(words: W[], said: string, least: number): W[] {
    let best = Math.max(1, least), all: W[] = [];
    for (const w of words) { const f = fits(w, said); if (f > best) { best = f; all = [w]; } else if (f === best) all.push(w); }
    return all;
}

/**
 * What a phrase may mean, the likeliest first: “al high” is Alice or Albert.
 * Empty if a word means nothing here; `lost` says which.
 */
export function say<W extends Word>(phrase: string, words: W[]): { readings: Said<W>[][]; lost: string[] } {
    const said = phrase.toLowerCase().replace(/[,;]/g, ' ').split(/\s+/).filter(Boolean), homes = words.filter((w) => HOMES.includes(w.part)), plain = words.filter((w) => !HOMES.includes(w.part));
    /** For each thing said, what it may be; null: nothing after all. */
    const slots: (Said<W> | null)[][] = [], lost: string[] = [];
    /** The longest run of words from here that names something, and how many words that is. */
    const longest = (from: number, among: W[], long: number, short: number): [W[], number] => {
        for (let n = Math.min(LONGEST, said.length - from); n > 0; n--) {
            const run = said.slice(from, from + n).join(' '), all = run.length > 1 || /\d/.test(run) ? closest(among, run, n > 1 ? long : short) : [];
            if (all.length) return [all, n];
        }
        return [[], 0];
    };
    for (let i = 0; i < said.length;) {
        const t = said[i], next = i + 1 < said.length;
        const take = ([all, n]: [W[], number], skip = 0, off = false) => { if (!n) return false; slots.push(all.map((word) => (off ? { word, off } : { word }))); i += n + skip; return true; };
        // “In progress” and “no priority” before “in” and “no”.
        const here = longest(i, plain, 2, 1), home = longest(i, homes, 3, 3);
        if (home[1] > 1 && home[1] >= here[1] && take(home)) continue;
        if (here[1] > 1 && take(here)) continue;
        if (next && PARTS[t] && take(longest(i + 1, words.filter((w) => w.part === PARTS[t]), 1, 1), 1)) continue;
        if (next && (t === 'in' || t === 'under') && take(longest(i + 1, homes, 1, 1), 1)) continue;
        if (next && NOT.has(t) && take(longest(i + 1, words.filter((w) => w.part === 'label'), 2, 2), 1, true)) continue;
        if (FILLER.has(t)) {
            // Somebody may be called Mark. While it's the last word, more of it may be coming.
            const all = closest(plain, t, next ? 3 : 2);
            if (all.length) slots.push([...all.map((word) => ({ word })), null]);
            i++; continue;
        }
        if (!take(here)) { lost.push(t); i++; }
    }
    if (lost.length) return { readings: [], lost };
    const first = slots.map((s) => s[0]), readings = [first, ...slots.flatMap((s, at) => s.slice(1).map((other) => first.map((x, n) => (n === at ? other : x))))];
    return { readings: readings.map(once).filter((r) => r.length).slice(0, MOST), lost };
}
/** Of two that can't both be, the later one counts. Labels add up. */
function once<W extends Word>(all: (Said<W> | null)[]): Said<W>[] {
    const said = all.filter((x) => !!x);
    return said.filter((x, n) => !said.slice(n + 1).some((y) => (x.word.part === 'label' ? y.word === x.word : y.word.part === x.word.part)));
}
