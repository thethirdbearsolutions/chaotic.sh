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

describe('words you are still writing', () => {
    it('are there on the next page, and gone once sent', () => {
        page().set('reply:1', 'half a');
        const next = page();
        expect(next.get('reply:1')).toBe('half a');
        next.set('reply:1', 'half a sentence');
        next.set('reply:1', '');
        expect(page().get('reply:1')).toBeNull();
    });
    it('leave no older copy behind, however many pages they went through', () => {
        for (const text of ['a', 'ab', 'abc']) { const p = page(); p.get('reply:1'); p.set('reply:1', text); }
        const last = page();
        last.get('reply:1'); last.set('reply:1', '');
        expect(page().all()).toEqual([]);
    });
    it('are not written over by another open page', () => {
        const one = page(), two = page();
        two.get('reply:1');
        one.set('reply:1', 'from one');
        two.set('reply:1', 'from two'); two.set('reply:1', '');
        expect(page().get('reply:1')).toBe('from one');
    });
    it('stay if they changed since another page started from them', () => {
        const one = page(), two = page();
        one.set('reply:1', 'first');
        two.get('reply:1');
        one.set('reply:1', 'first, and more');
        two.set('reply:1', '');
        expect(page().get('reply:1')).toBe('first, and more');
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
        expect(p.get('reply:new')).toBeNull();
        p.set('reply:5', '');
        expect(page().get('reply:5')).toBe('there already');
    });
    it('keeps what was there when there is no more room, and says so', () => {
        const one = page();
        one.set('reply:1', 'short');
        room = 60;
        const two = page();
        two.get('reply:1'); two.set('reply:1', 'much longer than there is room for in this browser');
        expect(full).toHaveBeenCalledOnce();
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
