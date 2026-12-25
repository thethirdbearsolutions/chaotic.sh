/** Only in the sketch: which idea, and which moment of the made-up sprint. It's on every page, so that nothing moves when you come to the sprint. */
import { useState, useEffect } from 'react';
import { changed } from '../data.ts';
import { where, go } from '../screen.ts';
import { sketch } from './page.tsx';

const story = () => (window as any).__story as { to: (s: string) => void; at: string; room?: string; more: () => boolean } | undefined;
const MOMENTS = [['filling', 'Filling up'], ['full', 'Full'], ['pause', 'The pause'], ['settled', 'All answered'], ['next', 'The next one']];
export function SketchBar() {
    const [, again] = useState(0);
    useEffect(() => { const f = () => again((n) => n + 1); addEventListener('story', f); return () => removeEventListener('story', f); }, []);
    const s = story(); if (!s) return null;
    const w = where(), on = (w.view === 'sprint' && w.project === 'SHOP') || (w.view === 'room' && w.key === s.room), show = () => { if (!on || w.view === 'room') go('/next/SHOP/sprint'); };
    return (
        <div className="sketch"><span>Sketch of the sprint</span>
            <nav>{(['ground', 'tape', 'table'] as const).map((i, n) => <button key={i} aria-current={(on && sketch.idea === i) || undefined} onClick={() => { sketch.idea = i; show(); changed(); }}>Idea {n + 1}</button>)}</nav>
            <span>Go to</span>
            <nav>{MOMENTS.map(([k, t]) => <button key={k} aria-current={(on && (s.at === k || (k === 'filling' && s.at === 'nearly'))) || undefined} onClick={() => { s.to(k); show(); }}>{t}</button>)}</nav>
            {on && ['filling', 'nearly'].includes(s.at) && <button className="more" onClick={() => s.more()}>Let something finish</button>}
        </div>
    );
}
