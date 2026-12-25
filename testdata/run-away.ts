/**
 * Has this run away? For both web apps' tests; run_away.py says why it is
 * asked this way and not in milliseconds.
 */

/** CPU time, so that waiting for a busy machine costs nothing, and so that a faked clock doesn't matter. */
function cost(work: () => unknown): number {
    const { cpuUsage } = (globalThis as any).process;
    const began = cpuUsage();
    work();
    const { user, system } = cpuUsage(began);
    return Math.max(user + system, 1);
}

/**
 * The work `prepare(n)` returns costs in proportion to `n`, or to `n ** power`,
 * or less. From `small` to `large`, k times the size, the line is halfway to
 * the next power: k ** (power + 0.5). A busy moment is measured again; what
 * has run away does so every time. `prepare` is called for every run, and what
 * it does isn't counted.
 */
export function expectKeepsPace(prepare: (n: number) => () => unknown, small: number, large: number, { power = 1 } = {}): void {
    const times = large / small, allowed = times ** (power + 0.5), seen: string[] = [];
    if (times < 8) throw new Error('The two sizes are too close to tell.');
    for (let tries = 0; tries < 3; tries++) {
        // The first runs are slow, before the code is compiled: they'd make the large one look cheap.
        const base = Math.min(...Array.from({ length: 50 }, () => cost(prepare(small))));
        const grew = cost(prepare(large)) / base;
        if (grew < allowed) return;
        seen.push(grew.toFixed(0));
    }
    throw new Error(`${times} times the work cost ${seen.join(', then ')} times as much; up to ${allowed.toFixed(0)} is in proportion`);
}
