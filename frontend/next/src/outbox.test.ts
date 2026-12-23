import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Change } from './changes.ts';
import { createOutbox } from './outbox.ts';

const change = (id: string) => ({ id, made: 1 }) as Change;
const full = vi.fn();
/** The browser's locks, which a page lets go of when it's gone. */
let held: Set<string>;
const locks = { request: async (name: string, a: any, b?: any) => {
    const run = b ?? a;
    if (held.has(name)) return run(null);
    if (b) return run({});
    held.add(name); return run({});
} };

beforeEach(() => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', new Proxy({
        getItem: (k: string) => kept.get(k) ?? null, removeItem: (k: string) => kept.delete(k),
        setItem: (k: string, v: string) => { if (v.length > 5000) throw new Error('QuotaExceededError'); kept.set(k, v); },
    }, { ownKeys: () => [...kept.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }));
    held = new Set();
    vi.stubGlobal('navigator', { locks });
    full.mockClear();
});
const found = async (box: ReturnType<typeof createOutbox>) => { const all: string[] = []; await box.take((log) => all.push(...log.map((c) => c.id))); return all; };

describe('the outbox', () => {
    it('hands a closed page’s changes to the next one, once', async () => {
        createOutbox('ada', { full }).save([change('x')], true);
        expect(await found(createOutbox('ada', { full }))).toEqual(['x']);
        expect(await found(createOutbox('ada', { full }))).toEqual([]);
    });
    it('hands over a crashed page’s, and leaves an open page’s alone', async () => {
        createOutbox('ada', { full }).save([change('x')]);
        const next = createOutbox('ada', { full });
        expect(await found(next)).toEqual([]);
        held.clear();
        expect(await found(next)).toEqual(['x']);
    });
    it('without locks, takes a crashed page’s after a day', async () => {
        vi.stubGlobal('navigator', {});
        createOutbox('ada', { full }).save([change('x')]);
        const next = createOutbox('ada', { full });
        expect(await found(next)).toEqual([]);
        vi.useFakeTimers({ now: Date.now() + 25 * 3600_000 });
        expect(await found(next)).toEqual(['x']);
        vi.useRealTimers();
    });
    it('keeps one person’s changes from another', async () => {
        createOutbox('ada', { full }).save([change('x')], true);
        expect(await found(createOutbox('bob', { full }))).toEqual([]);
    });
    it('crosses out nothing until the new page has written it down', async () => {
        createOutbox('ada', { full }).save([change('x')], true);
        const next = createOutbox('ada', { full });
        await expect(next.take(() => { throw new Error('crash'); })).rejects.toThrow();
        expect(await found(next)).toEqual(['x']);
    });
    it('says so when there’s no room', () => {
        createOutbox('ada', { full }).save([change('x'.repeat(6000))]);
        expect(full).toHaveBeenCalled();
    });
    it('leaves nothing behind when everything has been answered', () => {
        const box = createOutbox('ada', { full });
        box.save([change('x')]); box.save([]);
        expect(Object.keys(localStorage)).toEqual([]);
    });
});
