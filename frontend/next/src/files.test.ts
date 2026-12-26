// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
const file = vi.hoisted(() => vi.fn());
vi.mock('./server.ts', async (real) => ({ ...(await real<object>()), file }));
vi.mock('./data.ts', () => ({ data: { files: new Map() } }));
vi.mock('./toasts.ts', () => ({ toast: vi.fn() }));
import { again, fileOf, mark, open, show } from './files.ts';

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
        await settle();
        expect([gone.length > 5, gone.includes(url)]).toEqual([true, false]);
    });
    it('that couldn’t be had just now is asked for again; one that’s gone isn’t', async () => {
        file.mockRejectedValueOnce(Object.assign(new Error('busy'), { status: 503 })).mockRejectedValueOnce(Object.assign(new Error('no'), { status: 404 })).mockResolvedValue(new Blob(['x'], { type: 'image/png' }));
        const d = page(`<img src="${at(id(3))}" alt="a.png"><img src="${at(id(4))}" alt="b.png">`), leave = show(d); await settle();
        expect([d.textContent, d.querySelectorAll('button').length]).toEqual(['a.png: it could not be loaded Try againb.png: it isn’t there, or isn’t yours to see', 1]);
        document.body.append(d); again(); await settle();
        expect([d.querySelector('img')!.getAttribute('src'), file.mock.calls.length]).toEqual(['blob:1', 3]);
        leave(); d.remove(); again();
        expect(file.mock.calls.length).toBe(3);
    });
    it('is asked for once more by nobody when the text round it changes, however many there are', async () => {
        file.mockImplementation(async () => new Blob(['x'], { type: 'image/png' }));
        const many = () => page(Array.from({ length: 45 }, (_, n) => `<img src="${at(id(200 + n))}">`).join('')), leave = show(many()); await settle();
        leave(); show(many()); await settle();
        expect(file.mock.calls.length).toBe(45);
    });
    it('is held while it’s open large, and let go once', async () => {
        HTMLDialogElement.prototype.showModal = function () { this.open = true; };
        HTMLDialogElement.prototype.close = function () { this.open = false; this.onclose?.(new Event('close')); };
        // Names no earlier test has used, for its pictures may be let go only now.
        let n = 0; URL.createObjectURL = () => `blob:large${++n}`;
        file.mockImplementation(async () => new Blob(['x'], { type: 'image/png' }));
        const others = async (from: number) => { for (let n = from; n < from + 40; n++) { const leave = show(page(`<img src="${at(id(n))}">`)); await settle(); leave(); } await settle(); };
        const d = page(`<img src="${at(id(300))}">`), leave = show(d), img = d.querySelector('img')!; document.body.append(d); await settle();
        const url = img.getAttribute('src')!;
        await Promise.all([open(id(300), img), open(id(300), img)]);
        expect(document.querySelectorAll('dialog').length).toBe(1);
        leave(); d.remove(); await others(301);
        expect(gone).not.toContain(url);
        dispatchEvent(new PopStateEvent('popstate')); await others(341);
        expect([document.querySelectorAll('dialog').length, gone.filter((u) => u === url).length]).toEqual([0, 1]);
        const late = page(`<img src="${at(id(300))}">`); await open(id(300), late.querySelector('img')!);
        expect(document.querySelectorAll('dialog').length).toBe(0);
    });
});
