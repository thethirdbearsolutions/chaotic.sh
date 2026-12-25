import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { recaller, type Hit } from './recall.ts';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

const set = (answer: (q: string) => Promise<Hit[]> = async (q) => [{ id: q }]) => {
    const asked: string[] = [], heard = vi.fn(), r = recaller((q) => { asked.push(q); return answer(q); }, heard);
    return { r, asked, heard };
};

it('asks once you pause, and once', async () => {
    const { r, asked, heard } = set();
    for (const q of ['log', 'logg', 'logged', 'logged', ' Logged ']) expect(r.of(q)).toBe(null);
    expect(asked).toEqual([]);
    await vi.advanceTimersByTimeAsync(500);
    expect([asked, heard.mock.calls.length]).toEqual([['logged'], 1]);
    expect(r.of('logged')).toEqual({ hits: [{ id: 'logged' }] });
    await vi.advanceTimersByTimeAsync(500);
    expect(asked.length).toBe(1);
});
it('doesn’t ask about a letter or two', async () => {
    const { r, asked } = set();
    r.of('lamp');
    expect(r.of('la')).toEqual({ hits: [] });
    await vi.advanceTimersByTimeAsync(500);
    expect(asked).toEqual([]);
    r.of('lamp');
    await vi.advanceTimersByTimeAsync(500);
    expect(asked).toEqual(['lamp']);
});
it('keeps each answer with its own question, however late', async () => {
    const { r } = set((q) => new Promise((done) => setTimeout(() => done([{ id: q }]), q === 'slow' ? 5000 : 10)));
    r.of('slow'); await vi.advanceTimersByTimeAsync(300);
    r.of('quick'); await vi.advanceTimersByTimeAsync(300);
    expect(r.of('quick')).toEqual({ hits: [{ id: 'quick' }] });
    await vi.advanceTimersByTimeAsync(5000);
    expect([r.of('quick'), r.of('slow')]).toEqual([{ hits: [{ id: 'quick' }] }, { hits: [{ id: 'slow' }] }]);
});
it('one that can’t even be asked has failed, and isn’t waited for', async () => {
    const { r, heard } = set(() => { throw new Error('URI malformed'); });
    r.of('lamp'); await vi.advanceTimersByTimeAsync(300);
    expect([r.of('lamp'), heard.mock.calls.length]).toEqual([{ hits: [], failed: true }, 1]);
});
it('doesn’t ask again what’s on its way, nor what nobody needs any more', async () => {
    const { r, asked } = set((q) => new Promise((done) => setTimeout(() => done([{ id: q }]), 5000)));
    for (const q of ['lamp', 'rope', 'lamp', 'rope']) { r.of(q); await vi.advanceTimersByTimeAsync(300); }
    r.of('curtain'); r.rest();
    await vi.advanceTimersByTimeAsync(6000);
    expect(asked).toEqual(['lamp', 'rope']);
});
it('an answer from before you began again doesn’t count', async () => {
    let n = 0;
    const { r } = set((q) => new Promise((done) => { const id = `${q}${++n}`; setTimeout(() => done([{ id }]), n === 1 ? 1000 : 10); }));
    r.of('lamp'); await vi.advanceTimersByTimeAsync(300); r.forget();
    r.of('lamp'); await vi.advanceTimersByTimeAsync(3000);
    expect(r.of('lamp')).toEqual({ hits: [{ id: 'lamp2' }] });
});
it('says when the server couldn’t be asked, and forgets for the next search', async () => {
    let up = false;
    const { r, heard } = set(async (q) => { if (!up) throw new Error('down'); return [{ id: q }]; });
    r.of('lamp'); await vi.advanceTimersByTimeAsync(300);
    expect(r.of('lamp')).toEqual({ hits: [], failed: true });
    up = true; r.forget(); r.of('lamp'); r.forget();
    await vi.advanceTimersByTimeAsync(300);
    expect(heard).toHaveBeenCalledTimes(1);
    r.of('lamp'); await vi.advanceTimersByTimeAsync(300);
    expect(r.of('lamp')).toEqual({ hits: [{ id: 'lamp' }] });
});
