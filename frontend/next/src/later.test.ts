import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { each, later } from './later.ts';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const nothing = () => {};

it('asks once for much that is said at once', async () => {
    const run = vi.fn(async () => {});
    for (let n = 0; n < 5; n++) later('a', run, 150, nothing, () => true);
    await vi.advanceTimersByTimeAsync(149); expect(run).toHaveBeenCalledTimes(0);
    await vi.advanceTimersByTimeAsync(1000); expect(run).toHaveBeenCalledTimes(1);
});
it('asks within three seconds, though it goes on being said', async () => {
    const run = vi.fn(async () => {});
    for (let ms = 0; ms < 7000; ms += 500) { later('b', run, 1000, nothing, () => true); await vi.advanceTimersByTimeAsync(500); }
    expect(run).toHaveBeenCalledTimes(2);
});
it('asks again until it is answered, less and less often', async () => {
    let down = true;
    const done = vi.fn(), run = vi.fn(async () => { if (down) throw new Error('down'); });
    later('c', run, 150, done, () => true);
    await vi.advanceTimersByTimeAsync(150 + 1000 + 2000 + 4000); expect(run).toHaveBeenCalledTimes(4);
    down = false; await vi.advanceTimersByTimeAsync(8000); expect(done).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60_000); expect(run).toHaveBeenCalledTimes(5);
});
it('is asked soon when it is said again during a long wait, but not at once', async () => {
    const run = vi.fn(async () => { throw new Error('down'); });
    later('d', run, 150, nothing, () => true);
    await vi.advanceTimersByTimeAsync(150 + 1000 + 2000 + 4000 + 8000 + 7000); expect(run).toHaveBeenCalledTimes(5);
    later('d', run, 150, nothing, () => true); expect(run).toHaveBeenCalledTimes(5);
    await vi.advanceTimersByTimeAsync(100); expect(run).toHaveBeenCalledTimes(5);
    await vi.advanceTimersByTimeAsync(50); expect(run).toHaveBeenCalledTimes(6);
});
it('gives up where asking again is no use', async () => {
    const run = vi.fn(async () => { throw new Error('gone'); });
    later('e', run, 150, nothing, () => false);
    await vi.advanceTimersByTimeAsync(60_000); expect(run).toHaveBeenCalledTimes(1);
});
it('hears what comes after one that fails', () => {
    const say = vi.spyOn(console, 'error').mockImplementation(nothing), heard: number[] = [];
    each([1, 2, 3], (n) => { if (n === 2) throw new Error('two'); heard.push(n); });
    expect(heard).toEqual([1, 3]); say.mockRestore();
});
