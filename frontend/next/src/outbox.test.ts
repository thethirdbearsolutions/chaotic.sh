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
const found = async (box: ReturnType<typeof createOutbox>) => { const all: string[] = []; await box.take((log) => { all.push(...log.map((c) => c.id)); box.save(log); }); return all; };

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
    it('without locks, takes a crashed page’s once it has been silent a while', async () => {
        vi.stubGlobal('navigator', {});
        createOutbox('ada', { full }).save([change('x')]);
        const next = createOutbox('ada', { full });
        expect(await found(next)).toEqual([]);
        vi.useFakeTimers({ now: Date.now() + 6 * 60_000 });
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
    it('without locks, leaves an open page alone however long it’s idle', async () => {
        vi.stubGlobal('navigator', {});
        vi.useFakeTimers();
        createOutbox('ada', { full }).save([change('x')]);
        await vi.advanceTimersByTimeAsync(3600_000);
        expect(await found(createOutbox('ada', { full }))).toEqual([]);
        vi.useRealTimers();
    });
    it('puts back what the new page can’t use', async () => {
        createOutbox('ada', { full }).save([change('x'), change('y')], true);
        const next = createOutbox('ada', { full });
        await next.take((log) => { next.save([log[0]]); return [log[1]]; });
        expect(await found(createOutbox('ada', { full }))).toEqual(['y']);
    });
    it('leaves another version’s list alone', async () => {
        const kept = JSON.stringify({ shape: 2, at: 0, closed: true, log: [change('x')] });
        localStorage.setItem('chaotic_next_unsent:ada:later', kept);
        expect(await found(createOutbox('ada', { full }))).toEqual([]);
        expect(localStorage.getItem('chaotic_next_unsent:ada:later')).toBe(kept);
    });
    it('can be emptied for one person, though not what a page of theirs still shows', async () => {
        createOutbox('ada', { full }).save([change('x')], true); createOutbox('ada', { full }).save([change('open')]);
        createOutbox('bob', { full }).save([change('y')], true);
        const box = createOutbox('ada', { full }); box.save([change('z')]);
        await box.clear();
        expect(Object.keys(localStorage).map((k) => JSON.parse(localStorage.getItem(k)!).log[0].id).sort()).toEqual(['open', 'y']);
    });
    it('says once what another page has taken, and then starts a new list', async () => {
        const box = createOutbox('ada', { full }), next = createOutbox('ada', { full });
        box.save([change('x')], true);
        expect(box.taken()).toBeNull();
        await next.take((log) => { next.save(log); });
        expect(box.save([change('x'), change('y')])).toBe(false);
        expect([box.taken(), box.taken()]).toEqual([['x'], null]);
        expect(box.save([change('y')], true)).toBe(true);
        expect(await found(createOutbox('ada', { full }))).toEqual(['y']);
    });
    it('forgets the marks of lists taken long ago', async () => {
        vi.useFakeTimers();
        createOutbox('ada', { full }).save([change('x')], true);
        const next = createOutbox('ada', { full });
        await next.take((log) => { next.save(log); });
        const marks = () => Object.keys(localStorage).filter((k) => k.includes('taken')).length;
        expect(marks()).toBe(1);
        vi.setSystemTime(Date.now() + 31 * 86400_000);
        await createOutbox('ada', { full }).take(() => {});
        expect(marks()).toBe(0);
        vi.useRealTimers();
    });
});
