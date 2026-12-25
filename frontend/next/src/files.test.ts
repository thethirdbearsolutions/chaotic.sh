// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
const file = vi.hoisted(() => vi.fn());
vi.mock('./server.ts', async (real) => ({ ...(await real<object>()), file }));
vi.mock('./data.ts', () => ({ data: { files: new Map() }, toast: vi.fn() }));
import { fileOf, mark, show } from './files.ts';

const A = '11111111-2222-3333-4444-555555555555', at = (id: string) => `/api/attachments/${id}/content`;
const page = (html: string) => { const d = document.createElement('div'); d.innerHTML = html; mark(d); return d; };
const settle = () => new Promise((r) => setTimeout(r));
const id = (n: number) => `${String(n).padStart(8, '0')}-2222-3333-4444-555555555555`;
let made = 0; const gone: string[] = [];
beforeEach(() => { file.mockReset(); made = 0; gone.length = 0; URL.createObjectURL = () => `blob:${++made}`; URL.revokeObjectURL = (u) => { gone.push(u); }; });

describe('which addresses are files here', () => {
    it('takes this server’s, whole or not', () => { expect([fileOf(at(A)), fileOf(location.origin + at(A))]).toEqual([A, A]); });
    it('and nothing else', () => {
        for (const u of [null, '', 'x', `https://evil.example${at(A)}`, `//evil.example${at(A)}`, `${at(A)}?x=1`, `${at(A)}#x`, `/api/attachments/${A}`, `/api/attachments/../users/content`, `${at(A)}/more`, `${location.protocol}//me:pw@${location.host}${at(A)}`, `/api/attachments/${A.toUpperCase()}x/content`, `javascript:${at(A)}`]) expect(fileOf(u), String(u)).toBeNull();
    });
});
describe('a picture', () => {
    it('is never asked for without the token, and another server’s is left alone', () => {
        const d = page(`<img src="${at(A)}" alt="shot"><img src="https://elsewhere.example/a.png">`), [ours, theirs] = d.querySelectorAll('img');
        expect([ours.hasAttribute('src'), ours.dataset.file, ours.getAttribute('aria-label')]).toEqual([false, A, 'Open shot']);
        expect([theirs.getAttribute('src'), theirs.dataset.file]).toEqual(['https://elsewhere.example/a.png', undefined]);
    });
    it('is fetched once however often it’s shown, and is there at once the next time', async () => {
        file.mockResolvedValue(new Blob(['x'], { type: 'image/png' }));
        const one = page(`<img src="${at(A)}"><img src="${at(A)}">`), leave = show(one); await settle();
        expect([...one.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual(['blob:1', 'blob:1']);
        leave();
        const two = page(`<img src="${at(A)}">`); show(two);
        expect([two.querySelector('img')!.getAttribute('src'), file.mock.calls.length, gone]).toEqual(['blob:1', 1, []]);
    });
    it('that failed says why, and is asked for again next time', async () => {
        const b = id(1);
        file.mockRejectedValueOnce(Object.assign(new Error('gone'), { status: 410 })).mockResolvedValue(new Blob(['x'], { type: 'image/png' }));
        const one = page(`<img src="${at(b)}" alt="shot.png">`); show(one); await settle();
        expect(one.textContent).toBe('shot.png: the server no longer has this file');
        const two = page(`<img src="${at(b)}">`); show(two); await settle();
        expect(two.querySelector('img')!.getAttribute('src')).toMatch(/^blob:/);
    });
    it('that isn’t one is a link, whatever it was called', async () => {
        file.mockResolvedValue(new Blob(['<svg/>'], { type: 'image/svg+xml' }));
        const d = page(`<img src="${at(id(2))}" alt="shot.png">`); show(d); await settle();
        expect([made, d.querySelector('img'), d.querySelector('a')!.dataset.file]).toEqual([0, null, id(2)]);
    });
    it('is let go when many others were looked at since, but never while it’s shown', async () => {
        file.mockImplementation(async () => new Blob(['x'], { type: 'image/png' }));
        const kept = page(`<img src="${at(id(100))}">`); show(kept); await settle();
        const url = kept.querySelector('img')!.getAttribute('src')!;
        for (let n = 101; n < 140; n++) { const leave = show(page(`<img src="${at(id(n))}">`)); await settle(); leave(); }
        expect([gone.length > 5, gone.includes(url)]).toEqual([true, false]);
    });
});
