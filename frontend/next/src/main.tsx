import '@fontsource-variable/inter/wght.css';
import './style.css';
import { StrictMode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { create } from './acts.ts';
import { Refusal } from './changes.ts';
import { changes, data, isNew, isOpen, issueOf } from './data.ts';
import { changed, useData } from './redraw.ts';
import { token } from './server.ts';
import { toast } from './toasts.ts';
import { forget, start } from './visit.ts';
import { drafts, write } from './writing.ts';
import { COMMANDS, matter, current, draft, keepDraft, onKey, onPointer, onRelease, targets } from './commands.tsx';
import { Writing } from './editor.tsx';
import { Desk } from './desk.tsx';
import { IssueView, Properties } from './issue.tsx';
import { SignIn, Unsaved } from './kept.tsx';
import { AgentPage } from './agent.tsx';
import { CrewPage, link } from './crew.tsx';
import { PaperPage } from './paper.tsx';
import { Bar, List, Tool, newIn } from './list.tsx';
import { acted, agentPath, cameFrom, crewPath, inFront, arrive, go, home, leaveIssue, nextAsk, openAgent, openCrew, pathOf, pressed, project, screen, show, step, where, type Prompt, type Subject } from './screen.ts';
import type { Issue } from './types.ts';
import { Face, Icon, Keys, Menu, Toasts, within, once } from './ui.tsx';

function App() {
    const version = useData();
    useLayoutEffect(() => inFront(matter()));
    // A question may have been waiting for what was open to close.
    useEffect(nextAsk);
    const w = where();
    const issue = w.view === 'issue' ? issueOf(w.key!) : null;
    const paper = w.view === 'document' ? data.papers.get(w.key!) : null;
    const agent = w.view === 'agent' ? data.known.get(w.key!)?.name : w.view === 'crew' ? w.key : undefined;
    useEffect(() => { document.title = issue ? `${issue.identifier} ${issue.title}` : paper?.title ?? agent ?? 'Chaotic'; }, [issue?.id, issue?.title, paper?.title, agent]);
    if (!data.ready) return null;
    return (
        <div className="app" data-side={screen.side || undefined}>
            {screen.side && <Side version={version} />}
            {w.view === 'desk' ? <Desk /> : w.view === 'issue' ? <IssuePage issue={issue ?? null} /> : w.view === 'document' ? <PaperPage key={w.key} id={w.key!} /> : w.view === 'agent' ? <AgentPage key={w.key} id={w.key!} /> : w.view === 'crew' ? <CrewPage key={w.key} name={w.key!} /> : <List key={screen.path} version={version} />}
            {screen.draft && <Create />}
            {screen.prompt && <Ask key={screen.prompt.slot} prompt={screen.prompt} />}
            {screen.help && <Help />}
            {screen.menu && <Menu spec={screen.menu} version={version} />}
            <div className="corner"><Unsaved /><Toasts /></div>
        </div>
    );
}

/** The crew you're looking at, or came from to the agent you're looking at. */
function shownCrew(): string | null {
    const now = where(), from = now.view === 'agent' ? where(cameFrom().path) : now;
    return from.view === 'crew' ? from.key! : null;
}

/** The menu may be longer than the window: the crew that's open is brought into sight. */
const inSight = (e: HTMLElement | null) => { e?.scrollIntoView?.({ block: 'nearest' }); };

function Side({ version: _ }: { version: number }) {
    // An issue belongs to the list you came to it from.
    const now = where(), crew = shownCrew(), w = crew ? now : home(), p = project(), fresh = data.desk.filter((l) => l.part === 'needs').length;
    const news = p ? newIn(p) : 0;
    const item = (path: string, name: string, icon: React.ReactNode, on: boolean, n?: number, k?: string) => (
        <a href={path} aria-current={on || undefined} title={k && `${name}: ${k.replace(' ', ' then ')}`} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go(path); }}>{icon}<span>{name}</span>{!!n && <em>{n}</em>}</a>
    );
    return (
        <nav className="side" aria-label="Main">
            <header><b>{data.team.name}</b><span className="gap" />
                <button className="quiet" aria-label="Search" title="Search ( / )" onClick={() => show(COMMANDS.find((c) => c.id === 'search')!.run() as any)}><Icon is="search" /></button>
                <button className="quiet" aria-label="New issue" title="New issue ( C )" onClick={() => draft()}><Icon is="edit" /></button>
            </header>
            <div className="places">
            {item('/next', 'Desk', <Icon is="inbox" />, w.view === 'desk', fresh, 'G D')}
            {item('/next/mine', 'My issues', <Icon is="person" />, w.view === 'mine', undefined, 'G M')}
            {data.projects.map((x) => <section key={x.id}>
                <button className="project" onClick={() => go(`/next/${x.key}/active`)}><i style={{ background: x.color }} />{x.name}</button>
                {x.key === p?.key && <>
                    {item(`/next/${x.key}/triage`, 'Triage', <Icon is="triage" />, w.view === 'triage', news, 'G T')}
                    {item(`/next/${x.key}/active`, 'Issues', <Icon is="list" />, ['active', 'backlog', 'all', 'issue'].includes(w.view), undefined, 'G A')}
                    {item(`/next/${x.key}/sprint`, 'Sprint', <Icon is="sprint" />, w.view === 'sprint', undefined, 'G V')}
                </>}
            </section>)}
            {!!data.crews?.length && <section aria-label="Crews"><b className="project"><Icon is="people" />Crews</b>
                {data.crews.map((c) => <div key={c.id}>
                    <a {...link(crewPath(c.name), () => openCrew(c.name))} ref={crew === c.name ? inSight : undefined} className="crew" aria-current={(now.view === 'crew' && now.key === c.name) || undefined}><span>{c.name}</span>{crew !== c.name && <em>{c.people.slice(0, 4).map((m) => <Face key={m.user_id} id={m.user_id} size={14} />)}</em>}</a>
                    {crew === c.name && c.people.map((m) => data.known.get(m.user_id)?.is_agent
                        ? <a key={m.user_id} {...link(agentPath(m.user_id), () => openAgent(m.user_id))} className="mate" aria-current={(now.view === 'agent' && now.key === m.user_id) || undefined}><Face id={m.user_id} size={16} /><span>{m.user?.name}</span></a>
                        : <span key={m.user_id} className="mate"><Face id={m.user_id} size={16} /><span>{m.user?.name}</span></span>)}
                </div>)}</section>}
            </div>
            {!data.live && <p className="note">Reconnecting…</p>}
            <button className="quiet foot" onClick={() => show(COMMANDS.find((c) => c.id === 'menu')!.run() as any)}>Commands <Keys k="mod+k" /></button>
            <button className="quiet foot" onClick={() => { screen.help = true; changed(); }}>Shortcuts <Keys k="?" /></button>
        </nav>
    );
}

function IssuePage({ issue }: { issue: Issue | null }) {
    const l = screen.list, n = l && issue ? l.ids.map(changes.real).indexOf(issue.id) : -1;
    // It was opened before the server had given it a number.
    useEffect(() => { if (issue && !isNew(issue.id) && isNew(where().key!)) { screen.path = pathOf(issue); history.replaceState(history.state, '', screen.path); changed(); } }, [issue?.id]);
    return (
        <main className="panel">
            <Bar title=""><button className="quiet crumb" onClick={leaveIssue}>{l?.title ?? project()?.name}</button><span className="note">›</span><span className="crumb">{issue?.identifier ?? where().key}</span><span className="gap" />
                {l && n >= 0 && l.ids.length > 1 && <><span className="note">{n + 1} of {l.ids.length}</span><button className="quiet tool" aria-label="Previous" title="Previous ( K )" disabled={n === 0} onClick={() => step(-1)}><Icon is="up" /></button><button className="quiet tool" aria-label="Next" title="Next ( J )" disabled={n === l.ids.length - 1} onClick={() => step(1)}><Icon is="down" /></button></>}
                <Tool id="details" icon="side" name="Details" k="mod+i" />
            </Bar>
            <div className="body">{issue ? <IssueView issue={issue} /> : <div className="empty"><b>There is no {where().key}</b><p>It may have been deleted, or be somewhere you cannot see.</p></div>}</div>
        </main>
    );
}

function Create() {
    const d = screen.draft!;
    const title = useRef<HTMLTextAreaElement>(null);
    const [again, setAgain] = useState(0);
    const set = (patch: Partial<Issue>) => { screen.draft = { ...screen.draft!, ...patch }; keepDraft(); changed(); };
    const subject: Subject = { get issues() { return [screen.draft ?? d]; }, apply: (make) => {
        const { label_ids, ...rest } = typeof make === 'function' ? make(screen.draft!) : make;
        set({ ...rest, ...(label_ids ? { labels: label_ids.map((id) => data.labels.find((l) => l.id === id)!) } : {}) });
    } };
    current.draft = subject;
    useLayoutEffect(() => { title.current!.focus(); title.current!.setSelectionRange(9999, 9999); return () => { current.draft = null; }; }, [again]);
    const shut = () => { keepDraft(); screen.draft = null; changed(); nextAsk(); };
    const send = (more: boolean) => {
        const x = screen.draft!;
        if (!x.title.trim()) { title.current!.focus(); return; }
        const fields = { title: x.title.trim(), description: x.description || null, status: x.status, priority: x.priority, issue_type: x.issue_type, estimate: x.estimate, assignee_id: x.assignee_id, parent_id: x.parent_id && changes.real(x.parent_id), sprint_id: x.sprint_id, label_ids: x.labels.map((l) => l.id) };
        drafts.set(x.slot, null);
        // The next one is another ticket, kept apart from any you had begun before.
        if (more) { screen.draft = { ...x, slot: `new:${Date.now()}`, title: '', description: '' }; changed(); setAgain((n) => n + 1); } else { screen.draft = null; changed(); nextAsk(); }
        create(x.project_id, fields);
    };
    const p = data.projects.find((x) => x.id === d.project_id);
    return (
        <div className="veil" onMouseDown={shut}>
            <section className="draft float" role="dialog" aria-modal="true" aria-label="New issue" onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => {
                within(e);
                if (screen.menu) return;
                if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); }
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.defaultPrevented) { e.preventDefault(); send(e.shiftKey); }
            }}>
                <header><span className="chip">{p?.name}</span><span className="note">›</span> New issue<span className="gap" /><button className="quiet" aria-label="Close" onClick={shut}><Icon is="x" /></button></header>
                <textarea ref={title} className="name" rows={1} placeholder="Issue title" aria-label="Title" value={d.title} onChange={(e) => set({ title: e.target.value.replace(/\n/g, ' ') })} onKeyDown={(e) => { if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.nativeEvent.isComposing) { e.preventDefault(); (document.querySelector('.draft .prose') as HTMLElement)?.focus(); } }} />
                <Writing key={again} value={d.description ?? ''} label="Description" hint="Add a description…" onChange={(md) => set({ description: md })} onSend={(how) => send(how === 'send+')} onEscape={shut} />
                <div className="props"><Properties issue={d} on={subject} /></div>
                <footer><span className="note"><Keys k="mod+k" /> and say it: “high bug”</span><span className="gap" /><button className="main" onClick={() => send(false)}>Create issue <Keys k="mod+enter" /></button></footer>
            </section>
        </div>
    );
}

/** A decision that needs words. They're kept as you write them, so closing this loses nothing. */
function Ask({ prompt: p }: { prompt: Prompt }) {
    const [words, setWords] = useState(() => (drafts.get(p.slot) as string | null) ?? '');
    const text = useRef(words);
    const shut = () => { screen.prompt = null; changed(); setTimeout(nextAsk); };
    const leave = () => { shut(); p.left?.(text.current); };
    const send = () => { if (p.need && !text.current.trim()) return; const over = p.over?.(); if (over) { shut(); toast(over, { detail: 'What you wrote was not sent. It’s kept.' }); return; } drafts.set(p.slot, null); shut(); p.done(text.current.trim()); };
    return (
        <div className="veil" onMouseDown={once(leave)}>
            <section className="draft ask float" role="dialog" aria-modal="true" aria-label={p.title} onMouseDown={(e) => e.stopPropagation()} onKeyDown={within}>
                <header><b>{p.title}</b></header>
                <Writing value={words} focus label={p.title} hint={p.hint} onChange={(md) => { text.current = md; setWords(md); write(p.slot, p.issue, md); }} onSend={send} onEscape={leave} />
                <footer><span className="gap" /><button onClick={leave}>Cancel</button><button className="main" onClick={send}>{p.action} <Keys k="mod+enter" /></button></footer>
            </section>
        </div>
    );
}

function Help() {
    const [q, setQ] = useState('');
    const shut = () => { screen.help = false; changed(); };
    const fit = COMMANDS.filter((c) => c.keys && c.title.toLowerCase().includes(q.toLowerCase()));
    return (
        <aside className="help float" role="dialog" aria-label="Keyboard shortcuts" onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); shut(); } }}>
            <header><b>Keyboard shortcuts</b><span className="gap" /><button className="quiet" aria-label="Close" onClick={shut}><Icon is="x" /></button></header>
            <input autoFocus placeholder="Search shortcuts" value={q} onChange={(e) => setQ(e.target.value)} />
            {[...new Set(fit.map((c) => c.section))].map((s) => <section key={s}><h3>{s}</h3>{fit.filter((c) => c.section === s).map((c) => <p key={c.id}><span>{c.title}</span><Keys k={c.keys![0]} /></p>)}</section>)}
        </aside>
    );
}

const root = createRoot(document.getElementById('root')!);
// First of all: whatever follows from these is your doing.
for (const is of ['keydown', 'mousedown', 'click', 'popstate']) addEventListener(is, acted, true);
// A list that moves under a mouse at rest isn't.
addEventListener('pointermove', (e) => { if (e.movementX || e.movementY) acted(); }, true);
addEventListener('popstate', () => arrive(true));
for (const is of ['mouseup', 'dragend']) addEventListener(is, onRelease, true);
addEventListener('keydown', pressed, true);
addEventListener('keydown', onKey);
addEventListener('pointerdown', onPointer, true);
// A question may be waiting for you to finish writing.
addEventListener('focusout', () => setTimeout(nextAsk));
if (!token.get()) { void forget(); root.render(<SignIn said="" />); }
else {
    root.render(<StrictMode><App /></StrictMode>);
    screen.path = location.pathname;
    start().then(() => arrive(), (e) => {
        if (e instanceof Refusal && e.status === 401) { token.set(''); root.render(<SignIn said="" />); } else if (!data.ready) root.render(<SignIn said={e.message} />);
        else console.error(e);
    });
}
Object.assign(window, { chaotic: { data, screen, changes, targets, isOpen } });
