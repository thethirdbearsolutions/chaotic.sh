/** Links to what this app has a page for: they open here, whichever app they were copied from. */
import { data, issueOf } from './data.ts';
import { agentPath, crewPath, openAgent, openCrew, openIssue, openPaper, paperPath, pathOf } from './screen.ts';

/** The page of this app an address stands for, if it's this server's and there's one for it. */
export function inside(url: string | null): { path: string; open: () => void } | null {
    let u: URL;
    try { u = new URL(url || '-', location.origin); } catch { return null; }
    if (u.origin !== location.origin) return null;
    const [, what, id] = /^(?:\/next)?\/(document|issue|agent|crew)\/([\w-]+)\/?$/.exec(u.pathname) ?? [];
    if (what === 'document') return { path: paperPath(id) + u.hash, open: () => openPaper(id, u.hash) };
    if (what === 'agent') return data.known.get(id)?.is_agent ? { path: agentPath(id), open: () => openAgent(id) } : null;
    if (what === 'crew') return data.crews?.some((c) => c.name === id.toLowerCase()) ? { path: crewPath(id.toLowerCase()), open: () => openCrew(id.toLowerCase()) } : null;
    const i = id && issueOf(id);
    return i ? { path: pathOf(i), open: () => openIssue(i.id) } : null;
}
/** Go where a link leads, if that's in here. Answers whether it did. */
export function follow(a: HTMLAnchorElement, e: { metaKey: boolean; ctrlKey: boolean; preventDefault: () => void }): boolean {
    const to = inside(a.getAttribute('href'));
    if (!to) return false;
    e.preventDefault();
    if (e.metaKey || e.ctrlKey) window.open(to.path, '_blank', 'noopener'); else to.open();
    return true;
}
