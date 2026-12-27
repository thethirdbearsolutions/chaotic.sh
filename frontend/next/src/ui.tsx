/** The few parts everything is made of. */
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gate, undo } from './acts.ts';
import { data } from './data.ts';
import { changed, useData } from './redraw.ts';
import { dismiss, toasts } from './toasts.ts';
import { called } from './known.ts';
import { agentPath, openAgent, screen, show, type Item, type MenuSpec } from './screen.ts';
import type { Issue, Priority, Status } from './types.ts';
import { day, priorityName, statusName } from './words.ts';

// ---- icons: 16 by 16, drawn here --------------------------------------------
const Svg = ({ children, c, label }: { children: React.ReactNode; c?: string; label?: string }) => (
    <svg className="icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={c ? { color: c } : undefined} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>{children}</svg>
);
const pie = (part: number) => { const a = part * 2 * Math.PI, r = 3.5; return `M8 8V${8 - r}A${r} ${r} 0 ${part > 0.5 ? 1 : 0} 1 ${8 + r * Math.sin(a)} ${8 - r * Math.cos(a)}Z`; };
export const StatusIcon = memo(({ is }: { is: Status }) => (
    <Svg c={`var(--${is.replace('_', '-')})`} label={statusName[is]}>
        {is === 'done' ? <><circle cx="8" cy="8" r="6.75" fill="currentColor" stroke="none" /><path d="M5.2 8.2 7.2 10.2 10.9 6.2" stroke="var(--panel)" /></>
            : is === 'canceled' ? <><circle cx="8" cy="8" r="6.75" fill="currentColor" stroke="none" /><path d="m6 6 4 4m0-4-4 4" stroke="var(--panel)" /></>
            : <><circle cx="8" cy="8" r="6" strokeDasharray={is === 'backlog' ? '1.6 2.17' : undefined} />
                {is === 'in_progress' && <path d={pie(0.5)} fill="currentColor" stroke="none" />}
                {is === 'in_review' && <path d={pie(0.75)} fill="currentColor" stroke="none" />}</>}
    </Svg>
));
export const PriorityIcon = memo(({ is }: { is: Priority }) => {
    if (is === 'no_priority') return <Svg c="var(--faint)" label="No priority"><path d="M3 8h2M7 8h2M11 8h2" /></Svg>;
    if (is === 'urgent') return <Svg c="var(--urgent)" label="Urgent"><rect x="1.5" y="1.5" width="13" height="13" rx="3.5" fill="currentColor" stroke="none" /><path d="M8 4.6v3.9M8 11.2v.1" stroke="var(--panel)" strokeWidth="1.8" /></Svg>;
    const n = { low: 1, medium: 2, high: 3 }[is];
    return <Svg c="var(--quiet)" label={priorityName[is]}>{[0, 1, 2].map((k) => <rect key={k} x={2 + k * 4.5} y={9.5 - k * 3.5} width="3" height={4.5 + k * 3.5} rx="1" fill="currentColor" stroke="none" opacity={k < n ? 1 : 0.3} />)}</Svg>;
});
const LINES = {
    inbox: 'M2.5 9.5h3l1 2h3l1-2h3M2.5 9.5v2.2c0 1 .8 1.8 1.8 1.8h7.4c1 0 1.8-.8 1.8-1.8V9.5L11.8 3.6c-.2-.7-.8-1.1-1.4-1.1H5.6c-.6 0-1.2.4-1.4 1.1Z',
    people: 'M6 7.5a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8ZM1.5 13.3c.2-2.2 2-3.6 4.5-3.6s4.3 1.4 4.5 3.6M10.3 2.9a2.3 2.3 0 0 1 0 4.4M12.2 10c1.4.5 2.2 1.7 2.3 3.3',
    person: 'M8 7.5a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2ZM3 13.7c.3-2.4 2.3-3.9 5-3.9s4.7 1.5 5 3.9',
    page: 'M9.5 2.5H5.3c-1 0-1.8.8-1.8 1.8v7.4c0 1 .8 1.8 1.8 1.8h5.4c1 0 1.8-.8 1.8-1.8V5.5l-3-3ZM6 8h4M6 10.7h4',
    list: 'M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01', triage: 'M8 2.5v6.7M5.3 6.6 8 9.3l2.7-2.7M2.5 10v1.7c0 1 .8 1.8 1.8 1.8h7.4c1 0 1.8-.8 1.8-1.8V10',
    sprint: 'M13.5 8A5.5 5.5 0 1 1 11 3.4M8 5v3.2l2 1.3', search: 'M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10ZM10.7 10.7l3 3', edit: 'M8 3H4.3C3.3 3 2.5 3.8 2.5 4.8v6.9c0 1 .8 1.8 1.8 1.8h6.9c1 0 1.8-.8 1.8-1.8V8M6.5 9.5l.4-2 5.6-5.6 1.6 1.6-5.6 5.6Z',
    down: 'm4 6 4 4 4-4', up: 'm4 10 4-4 4 4', right: 'm6 4 4 4-4 4', check: 'm3.5 8.5 3 3 6-7', plus: 'M8 3v10M3 8h10', x: 'm4 4 8 8m0-8-8 8', filter: 'M2.5 4.5h11M4.5 8h7M6.5 11.5h3',
    sliders: 'M2.5 5h6M12 5h1.5M2.5 11H4M7.5 11h6M10.3 6.7a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4ZM5.7 12.7a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4Z', side: 'M4.3 2.5h7.4c1 0 1.8.8 1.8 1.8v7.4c0 1-.8 1.8-1.8 1.8H4.3c-1 0-1.8-.8-1.8-1.8V4.3c0-1 .8-1.8 1.8-1.8ZM10 2.5v11',
    tag: 'M2.5 3.8v3.7L8 13.2c.6.6 1.5.6 2 0l3.2-3.2c.6-.5.6-1.4 0-2L7.5 2.5H3.8c-.7 0-1.3.6-1.3 1.3ZM5.5 5.5h.01', point: 'M8 3 13.5 12.5h-11Z', parent: 'M4 2.5v6c0 1.4 1.1 2.5 2.5 2.5H13M10.5 8.5 13 11l-2.5 2.5',
    twice: 'M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3', kind: 'M8 2 14 8 8 14 2 8Z', blocked: 'M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12ZM5 8h6', link: 'M6.5 9.5 9.5 6.5M7 4.5l1.3-1.3a3 3 0 0 1 4.3 4.3L11.5 9M9 11.5l-1.3 1.3a3 3 0 0 1-4.3-4.3L4.5 7', undo: 'M5.5 3 2.5 6l3 3M2.5 6h7a4 4 0 0 1 0 8H7', reply: 'M6 4 2.5 7.5 6 11M2.5 7.5H9c2.5 0 4.5 1.8 4.5 4.5', theme: 'M8 13.5a5.5 5.5 0 0 0 0-11v11Z M8 13.5a5.5 5.5 0 0 1 0-11', keys: 'M2 5h12v7H2ZM4.5 7.5h.01M8 7.5h.01M11.5 7.5h.01M5.5 9.7h5', hand: 'M3.5 8.5 6.5 11.5 12.5 4.5', trash: 'M3 4.5h10M6.5 4.5v-2h3v2M4.5 4.5l.5 9h6l.5-9', bell: 'M4 7a4 4 0 0 1 8 0c0 3 1.5 4 1.5 4h-11S4 10 4 7ZM7 13.5h2',
};
export const Icon = ({ is, c }: { is: keyof typeof LINES; c?: string }) => <Svg c={c}><path d={LINES[is]} /></Svg>;

/** People are round, agents are square. That is the only difference drawn. */
export function Face({ id, size = 18 }: { id: string | null; size?: number }) {
    // Who it is can become known later, while the row it's in stays as it was.
    useData();
    if (!id) return <Svg c="var(--faint)" label="No assignee"><circle cx="8" cy="8" r="6" strokeDasharray="1.6 2.17" /></Svg>;
    const p = data.known.get(id);
    return <Drawn name={p?.name ?? '?'} title={p ? called(p) : 'Someone'} agent={p?.is_agent} size={size} />;
}
const Drawn = memo(({ name, title, agent, size }: { name: string; title: string; agent?: boolean; size: number }) => {
    const hue = [...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
    return <span className="face" data-agent={agent || undefined} title={title} style={{ width: size, height: size, fontSize: size * 0.5, '--hue': hue } as React.CSSProperties}>{name[0]}</span>;
});
/** Somebody's name where it's printed. An agent's leads to its page. */
export const Name = ({ id, children }: { id?: string | null; children: React.ReactNode }) => id && data.known.get(id)?.is_agent
    ? <a className="named" href={agentPath(id)} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openAgent(id); }}>{children}</a> : <>{children}</>;
/** The first few, and the rest when you ask. */
export function Some<T>({ of, most, children }: { of: T[]; most: number; children: (x: T) => React.ReactNode }) {
    const [every, setEvery] = useState(false);
    return <>{(every ? of : of.slice(0, most)).map(children)}{of.length > most && <button className="quiet" onClick={() => setEvery(!every)}>{every ? 'Show fewer' : `Show all ${of.length}`}</button>}</>;
}
export const Dot = ({ c }: { c: string }) => <span className="dot" style={{ background: c }} />;
export const Keys = ({ k }: { k?: string }) => k ? <span className="keys">{k.split(' ').map((part, i) => <kbd key={i}>{pretty(part)}</kbd>)}</span> : null;
const MAC = /Mac|iPhone|iPad/.test(navigator.platform);
export const pretty = (k: string) => k.split('+').map((p) => ({ mod: MAC ? '⌘' : 'Ctrl ', shift: '⇧', alt: MAC ? '⌥' : 'Alt ', enter: '↵', backspace: '⌫', escape: 'Esc', space: 'Space', up: '↑', down: '↓' } as Record<string, string>)[p] ?? p.toUpperCase()).join('');

// ---- the row ----------------------------------------------------------------
export const verdictName: Record<string, string> = { approved: 'Approved', sent_back: 'Sent back' };
export const Verdict = ({ is }: { is: string }) => <span className="tag" data-verdict={is}><Icon is={is === 'approved' ? 'check' : 'reply'} />{verdictName[is]}</span>;
export const Row = memo(({ issue: i, focused, picked, parent, blocked, asks, said, on }: {
    issue: Issue; focused: boolean; picked: boolean; parent?: string; blocked?: boolean; asks?: boolean; said?: string;
    on: (what: 'open' | 'hover' | 'pick' | 'range' | 'status' | 'priority' | 'assignee', id: string, at: Element) => void;
}) => {
    const part = (name: 'status' | 'priority' | 'assignee', kid: React.ReactNode) => (
        <button className="part" tabIndex={-1} data-part={name} onClick={(e) => { e.stopPropagation(); on(name, i.id, e.currentTarget); }}>{kid}</button>
    );
    return (
        <div className="row" role="row" data-id={i.id} data-focus={focused || undefined} data-picked={picked || undefined} aria-selected={picked}
            onMouseMove={() => { if (!focused) on('hover', i.id, document.body); }} onClick={(e) => on(e.shiftKey ? 'range' : e.metaKey || e.ctrlKey ? 'pick' : 'open', i.id, e.currentTarget)}>
            <button className="box" tabIndex={-1} aria-label="Select" onClick={(e) => { e.stopPropagation(); on(e.shiftKey ? 'range' : 'pick', i.id, e.currentTarget); }}>{picked && <Icon is="check" />}</button>
            {part('priority', <PriorityIcon is={i.priority} />)}
            <span className="key">{i.identifier}</span>
            {part('status', <StatusIcon is={i.status} />)}
            <span className="title">{i.title}</span>
            {parent && <span className="under">› {parent}</span>}
            <span className="gap" />
            {asks && <span className="tag say">Waiting on you</span>}
            {!asks && said && <Verdict is={said} />}
            {blocked && <span className="tag"><Icon is="blocked" c="var(--urgent)" />Blocked</span>}
            {i.issue_type === 'epic' && <span className="tag"><Icon is="parent" />Epic</span>}
            {i.issue_type === 'bug' && <span className="tag"><Dot c="var(--urgent)" />Bug</span>}
            {i.labels.map((l) => <span className="tag" key={l.id}><Dot c={l.color} />{l.name}</span>)}
            <span className="est">{i.estimate ?? ''}</span>
            {part('assignee', <Face id={i.assignee_id} />)}
            <span className="when">{day(i.created_at)}</span>
        </div>
    );
});

// ---- the menu: every picker, the command box, search, filters --------------------
export function rank(items: Item[], q: string) {
    const w = q.trim().toLowerCase();
    if (!w) return items;
    const words = w.split(/\s+/);
    return items.map((item, n) => {
        const text = `${item.label} ${item.words ?? ''}`.toLowerCase(), label = item.label.toLowerCase();
        if (!words.every((x) => text.includes(x))) return { item, s: 0, n };
        return { item, n, s: label === w ? 9 : label.startsWith(w) ? 7 : ` ${label}`.includes(` ${w}`) ? 5 : words.every((x) => ` ${text}`.includes(` ${x}`)) ? 3 : 1 };
    }).filter((x) => x.s).sort((a, b) => b.s - a.s || a.n - b.n).map((x) => x.item);
}
/**
 * This is about `what` now. A button in it that you pressed by keyboard lets go
 * when that changes, or the next Enter would press it for something you haven't seen.
 */
export function useLetGo(ref: React.RefObject<HTMLElement | null>, what: string) {
    const was = useRef(what);
    useLayoutEffect(() => {
        const el = document.activeElement as HTMLElement | null;
        if (was.current !== what && el && ref.current?.contains(el) && !el.isContentEditable && !/^(INPUT|TEXTAREA)$/.test(el.tagName)) el.blur();
        was.current = what;
    }, [what]);
}
/** The second click of a double one: by then it may be about the next thing. */
export const once = (run: () => void) => (e: React.MouseEvent<HTMLElement>) => { if (e.detail < 2) run(); else e.currentTarget.blur(); };
/** Tab goes round inside a dialog, and not to what lies behind it. */
export function within(e: React.KeyboardEvent<HTMLElement>) {
    if (e.key !== 'Tab' || e.defaultPrevented) return;
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), textarea, input, [contenteditable=true]')], to = e.shiftKey ? all.at(-1) : all[0];
    if (document.activeElement === (e.shiftKey ? all[0] : all.at(-1))) { e.preventDefault(); to?.focus(); }
}
export function Menu({ spec, version }: { spec: MenuSpec; version: number }) {
    const [q, setQ] = useState('');
    const [at, setAt] = useState(0);
    const box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
    const items = useMemo(() => { const all = spec.items(q); return spec.ranked ? all : rank(all, q); }, [spec, q, version]);
    // Focus goes back to where it was, so the next key lands where you expect.
    useLayoutEffect(() => {
        const was = document.activeElement as HTMLElement | null, on = () => was?.closest<HTMLElement>('.issue')?.dataset.what, then = on();
        return () => queueMicrotask(() => { if (was?.isConnected && document.activeElement === document.body && on() === then) was.focus(); });
    }, []);
    useLayoutEffect(() => { setQ(''); input.current!.focus(); const on = spec.many ? -1 : spec.items('').findIndex((i) => i.checked); setAt(spec.unsure && on < 0 ? -1 : Math.max(0, on)); }, [spec.hint, spec.about]);
    // Only when you move: lines that join don't pull you back from where you've scrolled.
    useLayoutEffect(() => { box.current?.querySelector('[data-on]')?.scrollIntoView({ block: 'nearest' }); }, [at, q, spec]);
    // Whatever joins, above or below, you stay on your line; and what slid under your mouse a moment ago isn't what you clicked.
    const lit = useRef<{ q: string; spec: MenuSpec; items: Item[]; id?: string; joined: number }>({ q, spec, items, joined: 0 });
    useLayoutEffect(() => {
        const was = lit.current, same = was.q === q && was.spec === spec;
        if (same && was.items !== items && !spec.many) {
            if (was.items.length && was.items.map((i) => i.id).join() !== items.map((i) => i.id).join()) was.joined = Date.now();
            const now = items.findIndex((i) => i.id === was.id);
            if (now >= 0 && now !== at && items[at]?.id !== was.id && was.items !== items) { was.items = items; return setAt(now); }
        }
        lit.current = { q, spec, items, id: items[at]?.id, joined: was.joined };
    }, [q, spec, items, at]);
    const slid = () => Date.now() - lit.current.joined < 350;
    const found = spec.list && q.trim() ? spec.list.count(q) : 0;
    const pick = (item?: Item) => {
        if (!item) return;
        if (spec.many) { const next = item.run(); if (next) show(next); else changed(); return; }
        screen.menu = null;
        const next = item.run();
        if (next) show({ ...next, back: spec }); else changed();
    };
    const key = (e: React.KeyboardEvent) => {
        const move = (d: number) => { setAt((n) => (Math.max(n, d < 0 ? 0 : -1) + d + items.length) % Math.max(1, items.length)); e.preventDefault(); };
        e.stopPropagation(); e.nativeEvent.stopImmediatePropagation();
        if (e.nativeEvent.isComposing) return;
        if (found && e.shiftKey && (e.key === 'Enter' || e.key === 'ArrowDown')) { e.preventDefault(); spec.list!.open(q, e.key === 'Enter' ? undefined : items[at]?.id); }
        else if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) move(1);
        else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) move(-1);
        else if (e.key === 'Enter') { e.preventDefault(); pick(items[at]); if (spec.many) { if (e.shiftKey) setQ(''); else show(null); } }
        else if (e.key === 'Escape') { e.preventDefault(); show(null); }
        else if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); show(null); }
        else if (e.key === 'Backspace' && !q && spec.back) { e.preventDefault(); show(spec.back); }
        else if (spec.numbers !== undefined && !q && /^\d$/.test(e.key)) { const item = items[Number(e.key) - spec.numbers]; if (item) { e.preventDefault(); pick(item); } }
    };
    const w = spec.wide ? 640 : 260, r = spec.at;
    const style: React.CSSProperties = r && !spec.wide ? { left: Math.max(8, Math.min(r.left, innerWidth - w - 8)), width: w, ...(r.bottom > innerHeight * 0.6 ? { bottom: innerHeight - r.top + 4 } : { top: r.bottom + 4 }) } : { left: `max(8px, 50% - ${(spec.wide ? 640 : 480) / 2}px)`, width: `min(${spec.wide ? 640 : 480}px, 100% - 16px)`, top: '16vh' };
    let section: string | undefined;
    return (
        <div className="veil" data-clear={!!r || undefined} onMouseDown={once(() => show(null))}>
            <div className="menu float" ref={box} style={style} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label={spec.hint}>
                {spec.about && <div className="about"><span>{spec.about}</span></div>}
                <input ref={input} value={q} placeholder={spec.hint} spellCheck={false} role="combobox" aria-expanded="true" aria-controls="menu-items" aria-activedescendant={items[at] && `item-${at}`} onKeyDown={key}
                    onChange={(e) => { setQ(e.target.value); setAt(0); }} />
                <div className="items" id="menu-items" role="listbox">
                    {items.map((item, n) => {
                        const head = item.section !== section && !(q && !spec.ranked) ? (section = item.section) : undefined;
                        return (
                            <div key={item.id}>
                                {head && <div className="head">{head}</div>}
                                <div className="item" id={`item-${n}`} role="option" aria-selected={n === at} aria-checked={item.checked === undefined ? undefined : item.checked === 'some' ? 'mixed' : item.checked} data-on={n === at || undefined} data-why={!!item.why || undefined} onMouseMove={() => n !== at && setAt(n)} onClick={() => { if (!slid()) pick(item); }}>
                                    {spec.many && <span className="tick" data-checked={item.checked || undefined}>{item.checked === 'some' ? '–' : item.checked ? <Icon is="check" /> : null}</span>}
                                    {item.icon}<span className="label">{item.label}{item.why && <small>{item.why}</small>}</span>
                                    {item.note && <span className="note">{item.note}</span>}
                                    {!spec.many && item.checked && <Icon is="check" />}
                                    {spec.numbers !== undefined && n + spec.numbers < 10 && !q ? <Keys k={String(n + spec.numbers)} /> : <Keys k={item.keys} />}
                                </div>
                            </div>
                        );
                    })}
                    {!items.length && <div className="none">{spec.none?.(q) ?? 'Nothing matches'}</div>}
                </div>
                {spec.list && q.trim() && <p className="unseen" role="status">{found ? `${found} found` : items.length ? '' : spec.none?.(q) ?? 'Nothing matches'}</p>}
                {found > 0 && <button className="found" tabIndex={-1} onClick={() => { if (!slid()) spec.list!.open(q); }}>{found === 1 ? 'Open it as a list' : `Open all ${found} as a list, to change them together`}<span className="gap" /><Keys k="shift+enter" /></button>}
            </div>
        </div>
    );
}

export function Toasts() {
    return <div className="toasts" role="status">{toasts.map((t) => (
        <div key={t.id} className="toast float" data-bad={t.bad || undefined}>
            <div><b>{t.text}</b>{t.was && <p><s>{t.was}</s><span className="unseen">, taken back</span></p>}{t.detail && <p>{t.detail}</p>}</div>
            {t.these && gate.pick?.(t.these, true) && <button className="quiet" onClick={() => { dismiss(t.id); gate.pick!(t.these!); }}>Select them</button>}
            {t.undo && <button className="quiet" onClick={() => { dismiss(t.id); undo(); }}>Undo <Keys k="mod+z" /></button>}
            <button className="quiet" aria-label="Dismiss" onClick={() => dismiss(t.id)}><Icon is="x" /></button>
        </div>
    ))}</div>;
}
/** A list that only draws what is on the screen. */
export function useWindow(count: number, height: number, start: number) {
    const ref = useRef<HTMLDivElement>(null);
    const [view, setView] = useState({ top: start, tall: 900 });
    useLayoutEffect(() => { const el = ref.current!; el.scrollTop = start; setView({ top: el.scrollTop, tall: el.clientHeight }); }, []);
    useEffect(() => { const el = ref.current!; const o = new ResizeObserver(() => setView((v) => ({ ...v, tall: el.clientHeight }))); o.observe(el); return () => o.disconnect(); }, []);
    const from = Math.max(0, Math.floor(view.top / height) - 8), to = Math.min(count, Math.ceil((view.top + view.tall) / height) + 8);
    return { ref, from, to, onScroll: () => setView((v) => ({ ...v, top: ref.current!.scrollTop })) };
}
