/** The one field for writing, and the one way writing is shown. */
import { Extension } from '@tiptap/core';
import { Placeholder } from '@tiptap/extensions';
import { EditorState } from '@tiptap/pm/state';
import { EditorContent, useEditor } from '@tiptap/react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { data, issueOf } from './data.ts';
import { toast } from './toasts.ts';
import { again, fileOf, mark, open, show } from './files.ts';
import { safeHtml } from './prose.ts';
import { RICH, editable } from './rich.ts';
import { follow, inside } from './links.ts';
import { Face } from './ui.tsx';

interface Props { value: string; hint: string; label: string; focus?: boolean; /** `before`: the text this editor started from, which may not be what the server has by now. */ onChange: (md: string, before: string) => void; onSend?: (how: 'send' | 'send+') => void; onLeave?: () => void; onEscape?: () => void; /** Hands over how to go there, and how to empty it. */ into?: (h: Hand) => void }
export interface Hand { focus: () => void; clear: () => void }

/**
 * The rich editor, or the Markdown itself where the rich editor would lose
 * part of it. Which one is settled when a text arrives, and never while
 * somebody is writing in it.
 */
export function Writing(props: Props) {
    const box = useRef<HTMLDivElement>(null), typed = useRef<string | null>(null);
    const [, left] = useState(0);
    const is = useRef({ value: '', rich: true });
    if (props.value !== is.current.value && props.value !== typed.current && !box.current?.contains(document.activeElement)) is.current = { value: props.value, rich: editable(props.value) };
    const more = { ...props, onChange: (md: string, before: string) => { typed.current = md; props.onChange(md, before); }, onLeave: () => { typed.current = null; props.onLeave?.(); left((n) => n + 1); } };
    return <div ref={box}>{is.current.rich ? <Rich {...more} /> : <Plain {...more} />}</div>;
}

/** Shown as everybody sees it, and edited as it's written. */
function Plain(p: Props) {
    const [text, setText] = useState<string | null>(p.focus ? p.value : null);
    const field = useRef<HTMLTextAreaElement>(null), given = useRef(p.value), mouse = useRef(false);
    const start = () => { given.current = p.value; setText(p.value); };
    useLayoutEffect(() => { if (text !== null) { field.current!.focus(); field.current!.setSelectionRange(text.length, text.length); } }, [text === null]);
    useEffect(() => { p.into?.({ focus: start, clear: () => setText(null) }); });
    if (text === null) return (
        <div tabIndex={0} role="textbox" aria-label={p.label} aria-multiline onMouseDown={() => { mouse.current = true; }} onFocus={(e) => { if (!mouse.current && e.target === e.currentTarget) start(); }}
            onClick={(e) => { mouse.current = false; if (!(e.target as HTMLElement).closest('a, summary, [data-file]') && getSelection()?.isCollapsed !== false) start(); }}><Prose md={p.value} /></div>
    );
    return <>
        <textarea ref={field} className="plain" aria-label={p.label} placeholder={p.hint} value={text} onChange={(e) => { setText(e.target.value); p.onChange(e.target.value, given.current); }} onBlur={() => { if (away(field.current)) return; setText(null); p.onLeave?.(); }}
            onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && p.onSend) { e.preventDefault(); p.onSend(e.shiftKey || e.altKey ? 'send+' : 'send'); }
                else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (p.onEscape) p.onEscape(); else field.current!.blur(); }
            }} />
        <p className="note">This is the Markdown itself: the usual editor can’t keep everything in it.</p>
    </>;
}

/** The window lost focus, not the field: it gets it back with the window, and nobody has left it. */
const away = (el: Element | null) => !!el && document.activeElement === el;

function Rich(props: Props) {
    const now = useRef(props);
    now.current = props;
    const [ask, setAsk] = useState<{ q: string; from: number; to: number; x: number; y: number } | null>(null);
    const [at, setAt] = useState(0);
    const folk = useMemo(() => (ask ? [...data.people.values()].filter((p) => p.mention_handle && (p.mention_handle.startsWith(ask.q) || p.name.toLowerCase().startsWith(ask.q))).slice(0, 6) : []), [ask]);
    const live = useRef({ folk, at, ask });
    live.current = { folk, at, ask };
    const put = (n: number) => {
        const { folk: f, ask: a } = live.current;
        if (a && f[n]) editor!.chain().focus().insertContentAt({ from: a.from, to: a.to }, `@${f[n].mention_handle} `).run();
        setAsk(null);
    };
    const given = useRef(props.value);
    const [left, setLeft] = useState(0);
    const editor = useEditor({
        extensions: [...RICH, Placeholder.configure({ placeholder: () => now.current.hint }), Extension.create({ name: 'sending', priority: 1000, addKeyboardShortcuts: () => ({
            'Mod-Enter': () => { now.current.onSend?.('send'); return !!now.current.onSend; },
            'Mod-Alt-Enter': () => { now.current.onSend?.('send+'); return !!now.current.onSend; },
            'Mod-Shift-Enter': () => { now.current.onSend?.('send+'); return !!now.current.onSend; },
            Escape: () => { if (live.current.ask) { setAsk(null); return true; } if (now.current.onEscape) now.current.onEscape(); else (document.activeElement as HTMLElement).blur(); return true; },
        }) })],
        content: props.value, contentType: 'markdown',
        editorProps: {
            attributes: { class: 'prose', 'aria-label': props.label, role: 'textbox' },
            // A file's address needs the token, which another tab wouldn't send.
            handleClick: (_v, _at, e) => { const a = (e.target as HTMLElement).closest('a'), id = a && fileOf(a.getAttribute('href')); if (id) { void open(id, a); return true; } return !!a && follow(a, e); },
            handleKeyDown: (_v, e) => {
                const { folk: f, at: n, ask: a } = live.current;
                if (!a || !f.length) return false;
                if (e.key === 'ArrowDown') setAt((n + 1) % f.length); else if (e.key === 'ArrowUp') setAt((n + f.length - 1) % f.length);
                else if ((e.key === 'Enter' && !e.metaKey && !e.ctrlKey) || e.key === 'Tab') put(n); else return false;
                return true;
            },
        },
        onUpdate: ({ editor: e }) => {
            now.current.onChange(e.getMarkdown(), given.current);
            const { from, $from } = e.state.selection;
            const m = /(?:^|\s)@([\w-]*)$/.exec($from.parent.textBetween(0, $from.parentOffset, ' ', ' '));
            const c = m && e.view.coordsAtPos(from);
            setAsk(m && c ? { q: m[1].toLowerCase(), from: from - m[1].length - 1, to: from, x: c.left, y: c.bottom } : null);
            setAt(0);
        },
        onBlur: ({ editor: e }) => { setAsk(null); if (away(e.view.dom)) return; now.current.onLeave?.(); setLeft((n) => n + 1); },
    });
    // The editor's own way to focus waits for the next frame, and the first letters would run as commands.
    const focus = () => { editor.commands.setTextSelection(editor.state.doc.content.size); editor.view.focus(); };
    useEffect(() => { if (!editor) return; props.into?.({ focus, clear: () => editor.commands.clearContent() }); if (props.focus) focus(); }, [editor]);
    // While somebody is writing, what arrives waits until they leave.
    useEffect(() => {
        if (!editor) return;
        const shown = editor.getMarkdown().trim() === props.value.trim();
        // Not `isFocused`: that says no when only the window lost focus, and the words here would go.
        if (!shown && (away(editor.view.dom) || !editable(props.value))) return;
        given.current = props.value;
        if (shown) return;
        editor.commands.setContent(props.value, { contentType: 'markdown', emitUpdate: false });
        // Undo is for what you wrote here. It must not take out what somebody else did.
        editor.view.updateState(EditorState.create({ doc: editor.state.doc, plugins: editor.state.plugins }));
    }, [props.value, editor, left]);
    return <>
        <EditorContent editor={editor} />
        {ask && folk.length > 0 && <div className="menu float" style={{ position: 'fixed', left: ask.x - 8, top: ask.y + 4, width: 220, zIndex: 60 }}><div className="items">{folk.map((p, n) => (
            <div key={p.user_id} className="item" data-on={n === at || undefined} onMouseDown={(e) => { e.preventDefault(); put(n); }}><Face id={p.user_id} /><span className="label">{p.name}</span><span className="note">@{p.mention_handle}</span></div>
        ))}</div></div>}
    </>;
}

export function Prose({ md }: { md: string }) {
    const html = useMemo(() => {
        const handles = new Set([...data.people.values()].map((p) => p.mention_handle));
        const box = new DOMParser().parseFromString(safeHtml(md), 'text/html').body;
        const walk = box.ownerDocument.createTreeWalker(box, NodeFilter.SHOW_TEXT);
        const texts: Text[] = [];
        while (walk.nextNode()) if (!walk.currentNode.parentElement!.closest('a, code, pre')) texts.push(walk.currentNode as Text);
        for (const t of texts) {
            const parts = t.data.split(/(@[\w-]+|\b[A-Z][A-Z0-9]+-\d+\b)/);
            if (parts.length < 2) continue;
            t.replaceWith(...parts.map((p) => {
                if (p[0] === '@' && handles.has(p.slice(1).toLowerCase())) { const s = box.ownerDocument.createElement('span'); s.className = 'at'; s.textContent = p; return s; }
                if (/^[A-Z]/.test(p) && issueOf(p)) { const a = box.ownerDocument.createElement('a'); a.href = `/next/issue/${p}`; a.textContent = p; return a; }
                return p;
            }));
        }
        for (const a of box.querySelectorAll<HTMLAnchorElement>('a[href]')) { const to = inside(a.getAttribute('href')); if (to) a.setAttribute('href', to.path); }
        mark(box);
        return box.innerHTML;
    }, [md]);
    return <Shown html={html} />;
}
export const headings = (el: Element) => [...el.querySelectorAll<HTMLElement>('h1, h2, h3')].filter((h) => h.textContent?.trim());
/** What a heading is called in a link to it, as GitHub does it. */
const slug = (s: string) => s.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
/** Go to the part of a text that the end of a link names. The second of two with one name is `name-1`. */
export function toPart(box: Element, hash: string) {
    const wanted = decode(hash.slice(1)).toLowerCase(), seen = new Map<string, number>(), page = box.closest('.issue');
    const at = [...box.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6')].find((h) => { const s = slug(h.textContent ?? ''), n = seen.get(s) ?? 0; seen.set(s, n + 1); return (n ? `${s}-${n}` : s) === wanted; });
    if (at) return reach(at);
    page?.querySelector('.scroll')?.scrollTo({ top: 0 });
    // Its own title may have been the first heading, which isn't said twice.
    if (wanted && slug(page?.getAttribute('aria-label') ?? '') !== wanted) toast('That part isn’t here', { detail: 'The heading the link names may have been changed.' });
}
/** To a heading, with the keyboard and a screen reader as well. */
export function reach(h: HTMLElement) { h.tabIndex = -1; h.focus({ preventScroll: true }); h.scrollIntoView({ block: 'start' }); }
const decode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
/** Safe HTML on the page, with its files. */
export function Shown({ html, className = 'prose' }: { html: string; className?: string }) {
    const box = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => show(box.current!), [html]);
    useEffect(again, [data.caught]);
    const fileAt = (e: { target: EventTarget }) => { const el = e.target as HTMLElement; /* Inside a link, the link is what you press. */ return el.closest<HTMLElement>('a[href]') ?? el.closest<HTMLElement>('img[data-file]'); };
    const press = (e: React.SyntheticEvent) => { const el = fileAt(e); if (!el?.dataset.file) return false; e.preventDefault(); void open(el.dataset.file, el); return true; };
    return <div ref={box} className={className} dangerouslySetInnerHTML={{ __html: html }} onAuxClick={(e) => { if (e.button === 1) press(e); }} onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).matches('img[data-file]')) press(e); }} onClick={(e) => {
        if (press(e)) return;
        const a = (e.target as HTMLElement).closest('a');
        if (!a) return;
        const to = a.getAttribute('href') ?? '';
        // To another part of the same text.
        const [page, part] = (to[0] === '#' ? to : inside(to)?.path ?? '').split('#');
        if (part && !e.metaKey && !e.ctrlKey && (!page || page === location.pathname)) { e.preventDefault(); toPart((page && document.querySelector('.paper')) || box.current!, `#${part}`); return; }
        if (follow(a, e)) return;
        if (e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        window.open(a.href, '_blank', 'noopener');
    }} />;
}
