/** Only in the sketch: how the project is set up, which idea, and which moment of the made-up sprint. It's on every page, so that nothing moves when you come to the sprint. */
import { useState, useEffect } from 'react';
import { changed } from '../data.ts';
import { screen, where, go } from '../screen.ts';
import { sketch } from './page.tsx';

const story = () => (window as any).__story as { STEPS: string[]; to: (s: string) => void; at: string; room?: string; more: () => boolean } | undefined;
const setup = () => (window as any).__setup as { id: string; NAMES: Record<string, string>; to: (id: string, more?: Record<string, string>) => void } | undefined;
const MOMENTS = [['filling', 'Filling up'], ['full', 'Full'], ['pause', 'The pause'], ['settled', 'All answered'], ['next', 'The next one']];
/** Pages that are there however the project is set up. A ticket or a room may not be. */
const stays = (path: string) => (/\/(sprint|going|triage|active|backlog|all)$|^\/next(\/(mine|crew))?$/.test(path) && !path.includes('/RIDE') ? path : '/next');
export function SketchBar() {
    const [, again] = useState(0);
    useEffect(() => { const f = () => again((n) => n + 1); addEventListener('story', f); return () => removeEventListener('story', f); }, []);
    const s = story(), set = setup(); if (!s || !set) return null;
    const w = where(), on = (w.view === 'sprint' && w.project === 'SHOP') || (w.view === 'room' && w.key === s.room), show = () => { if (!on || w.view === 'room') go('/next/SHOP/sprint'); };
    const moments = MOMENTS.filter(([k]) => s.STEPS.includes(k));
    return (
        <div className="sketch"><span>Set up with</span>
            <nav>{Object.entries(set.NAMES).map(([k, t]) => <button key={k} aria-current={set.id === k || undefined} onClick={() => set.to(k, { at: stays(screen.path), idea: sketch.idea })}>{t}</button>)}</nav>
            <span>Sprint</span>
            <nav>{(['ground', 'tape', 'table', 'days'] as const).map((i, n) => <button key={i} aria-current={(on && sketch.idea === i) || undefined} onClick={() => { sketch.idea = i; show(); changed(); }}>Idea {n + 1}</button>)}</nav>
            {moments.length > 1 && <nav>{moments.map(([k, t]) => <button key={k} aria-current={(on && (s.at === k || (k === 'filling' && s.at === 'nearly'))) || undefined} onClick={() => { s.to(k); show(); }}>{t}</button>)}</nav>}
            {on && ['filling', 'nearly'].includes(s.at) && <button className="more" onClick={() => { s.more(); changed(); }}>Finish something</button>}
        </div>
    );
}
