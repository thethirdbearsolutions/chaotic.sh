/** What needs you, and why. One line for each issue, however much happened on it. */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { archive, changed, data, derive, markRead } from './data.ts';
import { COMMANDS, current } from './commands.tsx';
import { IssueView } from './issue.tsx';
import { Bar } from './list.tsx';
import { place } from './screen.ts';
import type { Entry, Issue } from './types.ts';
import { Face, Keys, StatusIcon } from './ui.tsx';
import { ago, plain } from './words.ts';

interface Letter { id: string; issue?: Issue; entries: Entry[]; needs: boolean; who: string | null; line: string; title: string; at: string; fresh: boolean }
const first = (id: string | null, name: string | null) => (id && data.people.get(id)?.name) || name || 'Someone';

export function letters(): Letter[] {
    return derive('letters', () => {
        const by = new Map<string, Entry[]>();
        for (const e of data.inbox) { const k = e.issue_id ?? e.id; (by.get(k) ?? by.set(k, []).get(k)!).push(e); }
        return [...by].map(([id, entries]) => {
            entries.sort((a, b) => b.created_at.localeCompare(a.created_at));
            const issue = data.issues.get(id), e = entries.find((x) => ['review_requested', 'gate_pending', 'sprint_ritual'].includes(x.kind)) ?? entries.find((x) => x.kind === 'mention') ?? entries[0];
            const name = first(e.source_user_id, e.source_user_name);
            // Someone who hands you a ticket right after writing on it is asking you something.
            const asked = e.kind === 'assignment' ? [...(data.comments.get(id) ?? [])].reverse().find((c) => c.author_id === e.source_user_id && +new Date(e.created_at) - +new Date(c.created_at) < 864e5 && c.created_at <= e.created_at) : undefined;
            const body = plain(e.body ?? '');
            const [needs, line] = e.kind === 'review_requested' || e.kind === 'gate_pending' ? [!!data.approvals.get(id)?.length, `${name} asks for your approval: ${body}`]
                : e.kind === 'sprint_ritual' ? [true, body || e.title]
                : e.kind === 'mention' ? [true, `${name}: ${body}`]
                : asked ? [true, `${name} asks: ${plain(asked.content)}`]
                : e.kind === 'assignment' ? [false, `${name} assigned this to you`]
                : e.kind === 'gate_rejected' ? [true, `${name} sent it back: ${body}`]
                : [false, body && body !== issue?.title ? body : e.title];
            return { id, issue, entries, needs, who: e.source_user_id, line, title: issue?.title ?? e.title, at: entries[0].created_at, fresh: entries.some((x) => !x.read_at) };
        }).sort((a, b) => Number(b.needs) - Number(a.needs) || b.at.localeCompare(a.at));
    });
}

export function Inbox() {
    const all = letters(), p = place('inbox/'), ids = all.map((l) => l.id);
    const held = p.focus && p.hold === p.focus && !ids.includes(p.focus) ? data.issues.get(p.focus) : undefined;
    if (p.focus && !ids.includes(p.focus) && !held) p.focus = ids[Math.min(p.at, ids.length - 1)] ?? null;
    if (!p.focus) p.focus = ids[0] ?? null;
    if (p.focus && !held) p.at = ids.indexOf(p.focus);
    current.ids = ids.filter((i) => data.issues.has(i)); current.title = 'Inbox';
    current.move = (d) => { p.focus = ids[Math.max(0, Math.min(ids.length - 1, held ? p.at + Math.min(d, 0) : ids.indexOf(p.focus!) + d))] ?? null; changed(); };
    const now = all.find((l) => l.id === p.focus), shown = held ?? now?.issue;
    const list = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => { list.current?.querySelector('[data-focus]')?.scrollIntoView({ block: 'nearest' }); }, [p.focus]);
    // Reading it is what marks it read; passing over it is not.
    useEffect(() => { if (!now?.fresh) return; const t = setTimeout(() => markRead(now.entries), 700); return () => clearTimeout(t); }, [p.focus, now?.fresh]);
    const away = COMMANDS.find((c) => c.id === 'archive')!;
    away.when = () => location.pathname.startsWith('/next/inbox') || location.pathname === '/next';
    away.run = () => { p.hold = null; const l = letters().find((x) => x.id === place('inbox/').focus); if (l) archive(l.entries, `${l.issue?.identifier ?? l.title} put away`); else changed(); };
    return (
        <main className="panel">
            <Bar title="Inbox">{shown && <span className="note">{data.projects.find((x) => x.id === shown.project_id)?.name} › {shown.identifier}</span>}<span className="gap" /></Bar>
            <div className="body">
                <div className="rows letters" ref={list} role="listbox" aria-label="Inbox" data-split>
                    {all.map((l, n) => <div key={l.id}>
                        {(n === 0 || all[n - 1].needs !== l.needs) && <div className="group"><b>{l.needs ? 'Waiting on you' : 'For your information'}</b><span className="note">{all.filter((x) => x.needs === l.needs).length}</span></div>}
                        <button className="letter" role="option" aria-selected={l.id === p.focus} data-focus={l.id === p.focus || undefined} data-fresh={l.fresh || undefined} onClick={() => { p.focus = l.id; changed(); }}>
                            <Face id={l.who} size={26} />
                            <span className="text"><span className="title">{l.title}</span><span className="line">{l.line}</span></span>
                            <span className="end">{l.issue && <StatusIcon is={l.issue.status} />}<time>{ago(l.at)}</time></span>
                        </button>
                    </div>)}
                    {!all.length && <div className="empty"><b>Nothing needs you</b><p>Go to what is active with <Keys k="g a" /></p></div>}
                </div>
                {shown ? <IssueView issue={shown} /> : now ? <article className="issue"><div className="page"><h2 className="name">{now.title}</h2><p>{now.entries[0].body}</p><p className="note">Open it in the current app: this one has no page for it yet.</p></div></article> : <div className="issue" />}
            </div>
        </main>
    );
}
