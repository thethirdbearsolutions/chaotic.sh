/** The one field for writing, and the one way writing is shown. */
import { Extension } from '@tiptap/core';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { useEffect, useMemo, useRef, useState } from 'react';
import { data, issueOf } from './data.ts';
import { openIssue } from './screen.ts';
import { Face } from './ui.tsx';

interface Props { value: string; hint: string; label: string; focus?: boolean; /** `before`: the text this editor started from, which may not be what the server has by now. */ onChange: (md: string, before: string) => void; onSend?: (how: 'send' | 'send+') => void; onLeave?: () => void; onEscape?: () => void; into?: (e: Editor) => void }

export function Writing(props: Props) {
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
        extensions: [StarterKit.configure({ link: { openOnClick: false } }), Markdown, Placeholder.configure({ placeholder: () => now.current.hint }), Extension.create({ name: 'sending', priority: 1000, addKeyboardShortcuts: () => ({
            'Mod-Enter': () => { now.current.onSend?.('send'); return !!now.current.onSend; },
            'Mod-Alt-Enter': () => { now.current.onSend?.('send+'); return !!now.current.onSend; },
            'Mod-Shift-Enter': () => { now.current.onSend?.('send+'); return !!now.current.onSend; },
            Escape: () => { if (live.current.ask) { setAsk(null); return true; } if (now.current.onEscape) now.current.onEscape(); else (document.activeElement as HTMLElement).blur(); return true; },
        }) })],
        content: props.value, contentType: 'markdown', autofocus: props.focus ? 'end' : false,
        editorProps: {
            attributes: { class: 'prose', 'aria-label': props.label, role: 'textbox' },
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
        onBlur: () => { setAsk(null); now.current.onLeave?.(); setLeft((n) => n + 1); },
    });
    useEffect(() => { if (editor) props.into?.(editor); }, [editor]);
    // While somebody is writing, what arrives waits until they leave.
    useEffect(() => {
        if (!editor || (editor.isFocused && editor.getMarkdown().trim() !== props.value.trim())) return;
        given.current = props.value;
        if (editor.getMarkdown().trim() !== props.value.trim()) editor.commands.setContent(props.value, { contentType: 'markdown', emitUpdate: false });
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
        const clean = DOMPurify.sanitize(marked.parse(md, { async: false, breaks: true, gfm: true }), { FORBID_TAGS: ['form', 'input', 'button', 'style', 'iframe'], FORBID_ATTR: ['style'] });
        const handles = new Set([...data.people.values()].map((p) => p.mention_handle));
        const box = new DOMParser().parseFromString(clean, 'text/html').body;
        const walk = box.ownerDocument.createTreeWalker(box, NodeFilter.SHOW_TEXT);
        const texts: Text[] = [];
        while (walk.nextNode()) if (!walk.currentNode.parentElement!.closest('a, code, pre')) texts.push(walk.currentNode as Text);
        for (const t of texts) {
            const parts = t.data.split(/(@[\w-]+|\b[A-Z][A-Z0-9]+-\d+\b)/);
            if (parts.length < 2) continue;
            t.replaceWith(...parts.map((p) => {
                if (p[0] === '@' && handles.has(p.slice(1).toLowerCase())) { const s = box.ownerDocument.createElement('span'); s.className = 'at'; s.textContent = p; return s; }
                if (/^[A-Z]/.test(p) && issueOf(p)) { const a = box.ownerDocument.createElement('a'); a.href = `/next/issue/${p}`; a.dataset.issue = p; a.textContent = p; return a; }
                return p;
            }));
        }
        return box.innerHTML;
    }, [md]);
    return <div className="prose" dangerouslySetInnerHTML={{ __html: html }} onClick={(e) => {
        const a = (e.target as HTMLElement).closest('a');
        if (!a || e.metaKey || e.ctrlKey) return;
        const i = a.dataset.issue && issueOf(a.dataset.issue);
        e.preventDefault();
        if (i) openIssue(i.id); else window.open(a.href, '_blank', 'noopener');
    }} />;
}
