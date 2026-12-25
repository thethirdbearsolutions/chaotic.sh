/** Only in the sketch: which idea, and which moment of the made-up sprint. */
import { useState, useEffect } from 'react';
import { changed } from '../data.ts';
import { where, go } from '../screen.ts';
import { sketch } from './page.tsx';

const story = () => (window as any).__story as { to: (s: string) => void; at: string; more: () => boolean } | undefined;
const MOMENTS = [['filling', 'Filling up'], ['full', 'Full'], ['pause', 'The pause'], ['settled', 'All answered'], ['next', 'The next one']];
export function SketchBar() {
    const [, again] = useState(0);
    useEffect(() => { const f = () => again((n) => n + 1); addEventListener('story', f); return () => removeEventListener('story', f); }, []);
    const s = story(); if (!s || !['sprint', 'room'].includes(where().view)) return null;
    return (
        <div className="sketch"><span>Sketch</span>
            <nav>{(['ground', 'tape', 'table'] as const).map((i, n) => <button key={i} aria-current={sketch.idea === i || undefined} onClick={() => { sketch.idea = i; if (where().view === 'room') go('/next/SHOP/sprint'); changed(); }}>Idea {n + 1}</button>)}</nav>
            <span>Go to</span>
            <nav>{MOMENTS.map(([k, t]) => <button key={k} aria-current={s.at === k || (k === 'filling' && s.at === 'nearly') || undefined} onClick={() => { s.to(k); if (where().view === 'room') go('/next/SHOP/sprint'); }}>{t}</button>)}</nav>
            {['filling', 'nearly'].includes(s.at) && <button className="more" onClick={() => s.more()}>Let something finish</button>}
        </div>
    );
}
