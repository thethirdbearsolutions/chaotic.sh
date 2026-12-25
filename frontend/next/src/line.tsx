/**
 * The bottom line: what just happened, and what each key would do now, to the
 * thing you're on. It says only what the table of keys says (COMMANDS and MODES
 * in commands.tsx). Nothing is here that isn't somewhere above it too, so
 * somebody who never looks down misses nothing.
 */
import { useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import { COMMANDS, MODES, current, followers, prefix, targets, usable } from './commands.tsx';
import { changed, data, echo, hands, undo, useData } from './data.ts';
import { listKey, place, screen, show, where, writing } from './screen.ts';
import { Keys } from './ui.tsx';

interface Hint { id: string; /** Not about this one: it does the same anywhere. */ always?: boolean; keys: string[]; word: string; run?: () => void }

function mode(): keyof typeof MODES | null {
    if (screen.help) return 'help';
    if (screen.menu) return 'choosing';
    if (screen.prompt) return 'asked';
    if (screen.draft) return 'filing';
    return writing() ? (document.activeElement!.closest('.mouth') ? 'talking' : document.activeElement!.closest('.questions') ? 'asked' : 'writing') : null;
}
/** Those that would do nothing where you are aren't said. */
const does = (m: keyof typeof MODES, id: string) => id === 'takefile' ? !!screen.draft && !!screen.menu?.wide : id === 'aslist' ? !!screen.menu?.list && !screen.draft
    : id === 'send+' ? !!document.activeElement?.closest('.reply')?.querySelector('[data-back]')
    : id === 'send' ? !!document.activeElement?.closest('.reply') : m !== 'choosing' || id !== 'take' || !screen.menu?.many;

function hints(): Hint[] {
    const m = mode();
    if (!hands.met && m) return [];
    if (m) return MODES[m].filter((x) => does(m, x.id)).map((x) => ({ id: x.id, keys: x.keys, word: x.id === 'answer' ? (screen.prompt?.action.toLowerCase() ?? 'answer') : x.line }));
    // A key does one thing: the first that can be done here, as the keyboard itself picks.
    const taken = new Set<string>();
    return COMMANDS.flatMap((c) => {
        const k = c.keys?.[0];
        if (k && usable(c)) { if (taken.has(k)) return []; for (const x of c.keys!) taken.add(x); }
        if (!hands.met && c.id !== 'say' && c.id !== 'help') return [];
        if (!c.line || !c.keys || !usable(c)) return [];
        const word = typeof c.line === 'string' ? c.line : c.line();
        return word ? [{ id: c.id, always: ALWAYS.includes(c.id), keys: [c.keys[0]], word, run: () => { const next = c.run(); if (next) show(next.wide ? { ...next, low: true } : next); } }] : [];
    });
}
const ALWAYS = ['say', 'goto', 'create', 'help'];
/** The first to go when there isn't room, last first. What's about this very thing stays. */
const SPARE = ['pick', 'peek', 'priority', 'assign', 'status', 'create', 'open', 'goto', 'back', 'done'];

export function Line() {
    useData();
    const [, again] = useReducer((n: number) => n + 1, 0);
    // Whether you're writing isn't something the data knows.
    useEffect(() => { const on = () => setTimeout(again); for (const is of ['focusin', 'focusout']) addEventListener(is, on); addEventListener('resize', on); return () => { for (const is of ['focusin', 'focusout', 'resize']) removeEventListener(is, on); }; }, []);
    const bar = useRef<HTMLElement>(null);
    // Measured with everything on it, then the spare ones go until it fits.
    useLayoutEffect(() => {
        const el = bar.current!, all = new Map([...el.querySelectorAll<HTMLElement>('[data-hint]')].map((x) => [x.dataset.hint!, x]));
        for (const x of all.values()) x.hidden = false;
        el.removeAttribute('data-beside'); el.removeAttribute('data-wrap');
        if (prefix.on) {
            // No room for every place: those beside you have their letter on them already.
            const over = () => el.scrollWidth > el.clientWidth;
            if (over() && document.querySelector('.side')?.getBoundingClientRect().width) { el.setAttribute('data-beside', ''); for (const f of followers()) if (f.short) all.get(f.c.id)!.hidden = true; }
            if (over()) el.setAttribute('data-wrap', '');
            return;
        }
        for (const id of SPARE) { if (el.scrollWidth <= el.clientWidth && [...all.values()].filter((y) => !y.hidden).length <= 10) break; const x = all.get(id); if (x) x.hidden = true; }
    });
    const on = !mode() && !current.draft && !screen.peek && where().view !== 'issue' && place(listKey(where())).picked.size ? targets() : [], said = echo.now, tip = echo.tip;
    return (
        <footer className="echo" data-quiet={!hands.met || undefined} ref={bar} aria-label="What the keys do now">
            {prefix.on ? <div className="says"><Keys k={prefix.on} /><b>Go to</b><span className="nearby">a letter on the left, or</span></div> : <div className={said ? 'says news' : 'says'} role="status">{said ? <><b>{said.text}</b>{said.detail && <span>{said.detail}</span>}{said.undo && <button onClick={() => undo()}><Keys of="undo" />{said.undo === 'before' ? 'undo the one before' : 'undo'}</button>}</> : tip ? <span>Quicker: press <Keys k={tip.key} /> for {tip.does}</span> : null}</div>}
            <div className="hints">{prefix.on ? <>{followers().map((f) => <button key={f.c.id} data-hint={f.c.id} onClick={() => { prefix.on = ''; const next = f.c.run(); if (next) show({ ...next, low: true }); else changed(); }}><Keys k={f.key} />{f.word}</button>)}<span><Keys of="back" />stay</span></>
                : <>{/* The keys are about what's selected, wherever you've moved to since. */}{on.length > 0 && <em>{on.length === 1 ? data.issues.get(on[0])?.identifier : `${on.length} selected`}</em>}{hints().sort((a, b) => Number(!!a.always) - Number(!!b.always) || (a.always ? ALWAYS.indexOf(a.id) - ALWAYS.indexOf(b.id) : 0)).map((h) => { const kid = <>{h.keys.map((k) => <Keys key={k} k={k} />)}{h.word}</>; return h.run ? <button key={h.id} data-hint={h.id} data-always={h.always || undefined} onClick={h.run}>{kid}</button> : <span key={h.id} data-hint={h.id}>{kid}</span>; })}</>}</div>
        </footer>
    );
}
