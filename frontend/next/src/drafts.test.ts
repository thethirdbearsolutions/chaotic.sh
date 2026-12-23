import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDrafts } from './drafts.ts';

const full = vi.fn();
let room = Infinity;
beforeEach(() => {
    const kept = new Map<string, string>();
    room = Infinity; full.mockClear();
    vi.stubGlobal('localStorage', new Proxy({
        getItem: (k: string) => kept.get(k) ?? null, removeItem: (k: string) => { kept.delete(k); },
        setItem: (k: string, v: string) => { if (v.length > room) throw new Error('QuotaExceededError'); kept.set(k, v); },
    }, { ownKeys: () => [...kept.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }));
    let t = 1000; vi.spyOn(Date, 'now').mockImplementation(() => t++);
});
const page = (user = 'ada') => createDrafts(user, { full });
/** What a page leaves behind when it closes. */
const wrote = (slot: string, value: unknown) => { const p = page(); p.set(slot, value); p.closing(true); return p; };

describe('words you are still writing', () => {
    it('are there on the next page, and gone once sent', () => {
        wrote('reply:1', 'half a');
        const next = page();
        expect(next.get('reply:1')).toBe('half a');
        next.set('reply:1', 'half a sentence');
        next.set('reply:1', '');
        next.closing(true);
        expect(page().get('reply:1')).toBeNull();
    });
    it('leave no older copy behind, however many pages they went through', () => {
        for (const text of ['a', 'ab', 'abc']) { const p = page(); p.get('reply:1'); p.set('reply:1', text); p.closing(true); }
        const last = page();
        last.get('reply:1'); last.set('reply:1', '');
        expect(page().all()).toEqual([]);
    });
    it('are left alone by every other open page', () => {
        const one = page(), two = page();
        one.set('reply:1', 'from one');
        expect(two.get('reply:1')).toBeNull();
        two.set('reply:1', 'from two'); two.set('reply:1', '');
        one.closing(true);
        expect(two.get('reply:1')).toBe('from one');
    });
    it('belong to one page only, from the moment it shows them', () => {
        wrote('reply:1', 'half a');
        const one = page(), two = page();
        expect(one.get('reply:1')).toBe('half a');
        expect(two.get('reply:1')).toBeNull();
        one.closing(true);
        expect(two.get('reply:1')).toBe('half a');
    });
    it('are safe in a page left open for long, where there are no locks', () => {
        vi.useFakeTimers();
        const one = page(), two = page();
        one.set('new', { title: 'slow' });
        for (let n = 0; n < 10; n++) { vi.advanceTimersByTime(60_000); expect(two.get('new')).toBeNull(); }
        vi.useRealTimers();
    });
    it('are back with a page that the Back button brings back', () => {
        const one = wrote('reply:1', 'mine'); one.closing(false);
        expect(page().get('reply:1')).toBeNull();
        expect(one.get('reply:1')).toBe('mine');
    });
    it('stay if they changed since another page started from them', () => {
        const one = wrote('reply:1', 'first'), two = page();
        expect(two.get('reply:1')).toBe('first');
        // The Back button brought it back meanwhile.
        one.set('reply:1', 'first, and more'); one.closing(true);
        two.set('reply:1', '');
        expect(page().get('reply:1')).toBe('first, and more');
    });
    it('are free once their page is gone, though it never said goodbye', async () => {
        let held = new Set<string>();
        vi.stubGlobal('navigator', { locks: { request: (n: string) => { held.add(n); return new Promise(() => {}); }, query: async () => ({ held: [...held].map((name) => ({ name })) }) } });
        page().set('reply:1', 'before the crash');
        const next = page(); await next.look();
        expect(next.get('reply:1')).toBeNull();
        held = new Set(); await next.look();
        expect(next.get('reply:1')).toBe('before the crash');
        vi.stubGlobal('navigator', undefined);
    });
    it('are never shown to somebody else', () => {
        page('ada').set('new', { title: 'Hers' });
        expect(page('bob').get('new')).toBeNull();
        expect(page('bob').all()).toEqual([]);
    });
    it('keep slots apart whose names begin alike', () => {
        const p = page();
        p.set('reply:1', 'one'); p.set('reply:12', 'twelve'); p.drop('reply:1');
        expect(p.all().map((d) => [d.slot, d.value])).toEqual([['reply:12', 'twelve']]);
    });
    it('go along when a ticket gets its number, beside what is there', () => {
        const p = page(), q = page();
        q.set('reply:5', 'there already'); p.set('reply:new', 'written early');
        p.move('reply:new', 'reply:5');
        expect(p.get('reply:5')).toBe('written early');
        // Something still open under the old name goes on with the same words.
        p.set('reply:new', 'written early, and on');
        expect(p.get('reply:5')).toBe('written early, and on');
        p.set('reply:5', ''); q.closing(true);
        expect(page().get('reply:5')).toBe('there already');
    });
    it('keeps what was there when there is no more room, and says so', () => {
        wrote('reply:1', 'short');
        room = 60;
        const two = page();
        two.get('reply:1');
        expect(two.set('reply:1', 'much longer than there is room for in this browser')).toBe(false);
        expect(full).toHaveBeenCalledOnce();
        // The page itself still knows, and counts it as unsent.
        expect(two.get('reply:1')).toMatch(/^much longer/);
        expect(two.all()[0].value).toMatch(/^much longer/);
        two.closing(true);
        expect(page().get('reply:1')).toBe('short');
    });
    it('leaves nothing behind when you sign out', () => {
        page().set('new', { title: 'x' }); const p = page(); p.set('reply:1', 'y');
        p.clear();
        expect(page().all()).toEqual([]);
    });
    it('steps over what it cannot read', () => {
        localStorage.setItem('chaotic_next_words:ada:reply:1|old', '{broken');
        expect(page().get('reply:1')).toBeNull();
        expect(page().all()).toEqual([]);
    });
});
