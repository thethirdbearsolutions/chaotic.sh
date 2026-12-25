/**
 * Files put on a ticket. Their bytes are given out only with the sign-in
 * token, which an ordinary <img> or link can't send, so they are fetched here
 * and shown from memory. The token goes to this server's own file address and
 * nowhere else: a reference counts only if it is exactly that.
 */
import { data } from './data.ts';
import { file } from './server.ts';
import { toast } from './data.ts';

/** What may be shown on the page. Anything else is saved, never opened here. */
const PICTURES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
/** So many that nothing shows are kept, for going back and forth between tickets. */
const SPARE = 30;

/** The file an address stands for, if it's one of this server's. */
export function fileOf(url: string | null): string | null {
    let u: URL;
    try { u = new URL(url || '-', location.origin); } catch { return null; }
    if (u.origin !== location.origin || u.search || u.hash || u.username || u.password) return null;
    return /^\/api\/attachments\/([0-9a-f-]{36})\/content$/.exec(u.pathname)?.[1] ?? null;
}

/** Say in the markup which are files, before it's in the page: a picture with its address still on it would be asked for without the token. */
export function mark(root: ParentNode) {
    for (const el of root.querySelectorAll<HTMLElement>('img[src], a[href]')) {
        const picture = el.tagName === 'IMG', id = fileOf(el.getAttribute(picture ? 'src' : 'href'));
        if (!id) continue;
        el.dataset.file = id;
        if (!picture) continue;
        el.removeAttribute('src');
        // Inside a link, the link is what you press.
        if (el.closest('a[href]')) continue;
        el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `Open ${el.getAttribute('alt') || 'picture'}`);
    }
}

interface Held { got: Promise<Blob>; url?: string; by: number }
const held = new Map<string, Held>();
function hold(id: string): Held {
    let h = held.get(id);
    if (h) { held.delete(id); held.set(id, h); /* the last used comes last */ } else {
        const mine: Held = h = { by: 0, got: file(id).then((b) => { if (PICTURES.includes(b.type) && held.get(id) === mine) mine.url = URL.createObjectURL(b); return b; }) };
        held.set(id, mine);
        // Not kept, so that it's asked for again next time.
        mine.got.catch(() => { if (held.get(id) === mine) held.delete(id); });
    }
    h.by++;
    return h;
}
function release(h: Held) {
    h.by--;
    const idle = [...held].filter(([, x]) => !x.by);
    for (const [id, x] of idle.slice(0, Math.max(0, idle.length - SPARE))) { held.delete(id); if (x.url) URL.revokeObjectURL(x.url); }
}

const nameOf = (id: string, el?: HTMLElement) => [...data.files.values()].flatMap((l) => l ?? []).find((f) => f.id === id)?.filename || el?.getAttribute('alt') || el?.textContent?.trim() || 'File';
const why = (e: unknown) => { const s = (e as { status?: number }).status; return s === 410 ? 'the server no longer has this file' : s === 404 ? 'it isn’t there, or isn’t yours to see' : 'it could not be loaded'; };

/** Show the pictures in what's just been put on the page. Answers how to let go of them. */
export function show(root: HTMLElement): () => void {
    const mine: Held[] = [];
    let here = true;
    for (const img of root.querySelectorAll<HTMLImageElement>('img[data-file]')) {
        const id = img.dataset.file!, h = hold(id), name = nameOf(id, img);
        mine.push(h);
        // One seen before is there at once, and nothing jumps.
        if (h.url) { img.src = h.url; continue; }
        img.dataset.loading = '';
        h.got.then(() => {
            if (!here) return;
            delete img.dataset.loading;
            if (h.url) { img.src = h.url; return; }
            const a = document.createElement('a');
            a.href = `/api/attachments/${id}/content`; a.dataset.file = id; a.textContent = name;
            img.replaceWith(img.closest('a') ? name : a);
        }, (e) => {
            if (!here) return;
            const s = document.createElement('span');
            s.className = 'note'; s.textContent = `${name}: ${why(e)}`;
            img.replaceWith(s);
        });
    }
    return () => { here = false; mine.forEach(release); };
}

/** Open a picture large; save anything else. */
export async function open(id: string, el?: HTMLElement) {
    const h = hold(id), name = nameOf(id, el);
    if (el) el.dataset.busy = '';
    try {
        const blob = await h.got;
        if (h.url) { large(h, name, el); return; }
        const url = URL.createObjectURL(blob);
        save(url, name);
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) { toast(`${name} can’t be opened`, { detail: `${why(e)[0].toUpperCase()}${why(e).slice(1)}.`, bad: true }); }
    if (el) delete el.dataset.busy;
    release(h);
}
const save = (url: string, name: string) => { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); };

function large(h: Held, name: string, from?: HTMLElement) {
    if (from) delete from.dataset.busy;
    const box = document.createElement('dialog'), img = new Image(), bar = document.createElement('footer'), said = document.createElement('span'), keep = document.createElement('button'), shut = document.createElement('button');
    box.className = 'large'; box.setAttribute('aria-label', name);
    img.src = h.url!; img.alt = name;
    said.textContent = name; keep.textContent = 'Save'; shut.textContent = 'Close';
    keep.onclick = (e) => { e.stopPropagation(); save(h.url!, name); };
    bar.append(said, keep, shut); box.append(img, bar);
    box.onclick = () => box.close();
    // The page's own keys rest while it's open: Escape closes this, not the ticket.
    box.onkeydown = (e) => e.stopPropagation();
    box.onclose = () => { box.remove(); release(h); if (from?.isConnected) from.focus({ preventScroll: true }); };
    document.body.append(box);
    box.showModal(); shut.focus();
}
