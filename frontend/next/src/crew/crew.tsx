/** Who's here, what they're on, and whether anybody needs you. */
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { prefix, draft, current, keyOf, type Command } from '../commands.tsx';
import { answerOn, change, changed, data, decide, useData } from '../data.ts';
import { Prose } from '../editor.tsx';
import { Bar } from '../list.tsx';
import { go, openIssue, openPaper, screen, show, where, type MenuSpec } from '../screen.ts';
import { Face, Icon, Keys, StatusIcon } from '../ui.tsx';
import { ago, lasting, plain, when } from '../words.ts';
import { by, everyone, floor, groups, inOrder, wanting, watch } from './floor.ts';
import { FEW, type Group, type Stand } from './stand.ts';

const NUMBER = ['Nobody', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
export const worded = (n: number) => NUMBER[n] ?? String(n);
/** Whoever the page is about: the one in the address, or else the first who wants your eye. */
const person = () => (where().view === 'crew' ? everyone().get(where().key ?? '') ?? wanting()[0] ?? inOrder()[0] : undefined);
export const openPerson = (id: string, replace = false) => go(`/next/crew/${id}`, replace);
const project = (s: Stand) => data.projects.find((p) => p.id === (s.issue?.project_id ?? floor.owners.find((o) => o.user_id === s.id)?.project_id));

/** A face that says how they stand. The two that want your eye differ in shape as well as colour. */
export function Who({ s, size = 18 }: { s: Stand; size?: number }) {
    return <span className="who" data-is={s.is}><Face id={s.id} size={size} />{s.is === 'asks' && <i>?</i>}</span>;
}
/** What they're saying, asking or doing, in one line. */
function words(s: Stand) {
    if (s.is === 'asks') { const text = s.ask!.words?.text ?? s.said?.content ?? s.ask!.title; return s.ask!.kind === 'approve' ? `Wants your approval: ${s.issue!.title}` : plain(text); }
    return s.is === 'stopped' ? `Stopped halfway, and nobody has it now: ${s.issue!.title}` : s.is === 'told' ? `Has your answer: ${s.issue!.title}` : s.is === 'works' ? s.issue!.title : lately(s);
}
/** Resting, and what they did last. */
function lately(s: Stand) {
    const last = [...data.issues.values()].filter((i) => i.assignee_id === s.id && i.status === 'done' && i.completed_at).sort((a, b) => b.completed_at!.localeCompare(a.completed_at!))[0];
    return last ? `Resting. Finished “${last.title}” ${ago(last.completed_at!) === 'now' ? 'just now' : `${lasting(last.completed_at!)} ago`}` : 'Resting';
}

// ---- down the side ------------------------------------------------------------
/** The same crews, small enough to glance at: a line for whoever has one to say, and the rest only as faces. */
const WHOLE = 'chaotic_next_crew_whole';
export function CrewSide() {
    useData();
    useEffect(watch, [data.ready]);
    if (!floor.ready || !everyone().size) return null;
    const on = where().view === 'crew' ? person()?.id : undefined;
    const whole = !!localStorage.getItem(WHOLE), all = [...everyone().values()], resting = all.filter((s) => s.is === 'rests').length;
    // A handful all fit. So many at work would push everything else off the side.
    const small = all.length <= FEW, busy = all.filter((s) => s.is === 'works' || s.is === 'told').sort((a, b) => a.name.localeCompare(b.name)), crowd = busy.length > 8;
    const row = (s: Stand) => <button key={s.id} data-is={s.is} aria-current={s.id === on || undefined} title={words(s)} onClick={() => openPerson(s.id)}><Who s={s} size={16} /><b>{s.name}</b><span>{s.is === 'asks' ? `waiting on you${s.wants! > 1 ? (s.wants === 2 ? ', twice' : `, ${s.wants} times`) : ''}` : s.is === 'stopped' ? 'stopped halfway' : s.is === 'told' ? 'has your answer' : s.is === 'rests' ? 'resting' : s.issue!.title}</span></button>;
    return (
        <section className="crewside" aria-label="Crew">
            <a href="/next/crew" title={`Crew: ${keyOf('crew')?.toUpperCase().replace(' ', ' then ')}`} aria-current={(where().view === 'crew' && !where().key) || undefined} onClick={(e) => { e.preventDefault(); go('/next/crew'); }}><Icon is="person" /><span>Crew</span>{prefix.on && <em><Keys k={keyOf('crew')!.slice(2)} /></em>}</a>
            {(small || !whole) && <div role="group" aria-label="Who needs you, and who’s at work">{[...wanting(), ...(crowd ? [] : busy), ...(small ? all.filter((s) => s.is === 'rests') : [])].map(row)}</div>}
            {whole && !small && groups().map((g) => { const awake = g.people.filter((s) => s.is !== 'rests'), rest = g.people.filter((s) => s.is === 'rests'); return (
                <div key={g.id} role="group" aria-label={g.name}>
                    <p><span>{g.name}</span><span className="faces" title={rest.length ? `Resting: ${rest.map((s) => s.name).join(', ')}` : undefined}>{rest.slice(0, 8).map((s) => <Who key={s.id} s={s} size={13} />)}</span></p>
                    {awake.map(row)}
                </div>); })}
            {!small && <button className="fold" aria-expanded={whole} onClick={() => { localStorage.setItem(WHOLE, whole ? '' : 'yes'); changed(); }}><Icon is="right" />{whole ? (crowd ? 'Only who needs you' : 'Only who needs you, or is at work') : `${crowd ? `${busy.length} more at work, ` : ''}${resting} resting`}</button>}
        </section>
    );
}

// ---- the page -------------------------------------------------------------------
const Names = ({ all }: { all: Stand[] }) => <>{all.map((s, n) => <Fragment key={s.id}>{n > 0 && (n === all.length - 1 ? ' and ' : ', ')}<button className="name-of" onClick={() => openPerson(s.id, true)}>{s.name}</button></Fragment>)}</>;

export function CrewPage() {
    useData();
    useEffect(watch, [data.ready]);
    const all = [...everyone().values()], some = (is: Stand['is']) => all.filter((s) => s.is === is), working = all.filter((s) => s.on), eye = wanting(), asks = eye.filter((s) => s.is === 'asks'), half = eye.filter((s) => s.is === 'stopped');
    const on = person(), list = inOrder(), box = useRef<HTMLDivElement>(null);
    current.ids = on?.issue ? [on.issue.id] : []; current.title = 'Crew';
    current.move = (d) => { const n = list.findIndex((s) => s.id === on?.id), to = list[Math.max(0, Math.min(list.length - 1, n + d))]; if (to) openPerson(to.id, true); };
    current.stride = jump;
    useLayoutEffect(() => { if (where().key) box.current?.querySelector('[data-focus]')?.scrollIntoView({ block: 'nearest' }); }, [on?.id]);
    if (!floor.ready) return <main className="panel"><Bar title="Crew" /></main>;
    return (
        <main className="panel">
            <Bar title="Crew"><span className="gap" />{floor.crews.length > 0 && <div className="tabs" role="group" aria-label="Group by">{(['crew', 'part'] as const).map((k) => <button key={k} aria-current={by.get() === k || undefined} onClick={() => by.set(k)}>{k === 'crew' ? 'By crew' : 'By what they look after'}</button>)}</div>}</Bar>
            <div className="body">
                <div className="floor" ref={box}>
                    <h2>{asks.length ? <><Names all={asks} /> {asks.length === 1 ? 'is' : 'are'} waiting on you.</> : 'Nobody is waiting on you.'}{half.length > 0 && <> <Names all={half} /> stopped halfway.</>}</h2>
                    <p className="note">{!all.length ? 'There are no agents here yet.' : !working.length ? 'Nobody is at work.' : `${worded(working.length)} ${working.length === 1 ? 'agent' : 'agents'} at work.`}{some('told').length > 0 && ` ${worded(some('told').length)} ${some('told').length === 1 ? 'has' : 'have'} your answer to start on.`}{some('rests').length > 0 && ` ${worded(some('rests').length)} resting, with nothing to do.`}</p>
                    {groups().map((g) => <Bunch key={g.id} g={g} on={on?.id} />)}
                </div>
                {on ? <Person key={on.id} s={on} /> : <div className="person" />}
            </div>
        </main>
    );
}
function Bunch({ g, on }: { g: Group; on?: string }) {
    // Nameless is the whole crew, few enough that everybody gets a line.
    const awake = g.people.filter((s) => !g.name || s.is !== 'rests'), rest = g.people.filter((s) => g.name && s.is === 'rests');
    return (
        <section className="bunch" aria-label={g.name || 'Everybody'}>
            {g.name && <h3>{g.name}<span className="note">{g.people.length}</span></h3>}
            {awake.map((s) => (
                <button key={s.id} className="line" data-is={s.is} data-focus={s.id === on || undefined} onClick={() => openPerson(s.id, true)}>
                    <Who s={s} size={26} /><b>{s.name}</b><span className="says">{words(s)}</span><time>{s.is === 'rests' ? '' : s.is === 'asks' ? `waiting ${ago(s.at!) === 'now' ? '' : ago(s.at!)}` : ago(s.at!) === 'now' || !/^\d/.test(ago(s.at!)) ? ago(s.at!) : `${ago(s.at!)} ago`}</time>
                </button>))}
            {rest.length > 0 && <div className="resting" aria-label="Resting">{rest.map((s) => <button key={s.id} data-focus={s.id === on || undefined} onClick={() => openPerson(s.id, true)}><Who s={s} size={18} />{s.name}</button>)}</div>}
        </section>
    );
}

const HEARS = { now: 'Listening now, so they’ll see it in seconds.', later: 'Not here now. They’ll see it when they’re back.', asleep: 'Asleep. They’ll see it when somebody wakes them.' };
const approvalOf = (s: Stand) => (s.issue ? data.approvals.get(s.issue.id)?.[0] : undefined);
/** Asked in a room or on a document, which is where you answer. */
const elsewhere = (s?: Stand) => (s?.is === 'asks' && !s.issue ? s.ask!.paper : undefined);
const reply = (s: Stand, text: string) => {
    if (elsewhere(s)) return openPaper(elsewhere(s)!);
    // An answer hands the ticket back; anything else is only said.
    const asked = s.is === 'asks' && !approvalOf(s);
    answerOn(s.issue!.id, text, asked && s.issue!.assignee_id === data.me ? s.id : null, asked ? s.ask!.entries : []);
};
const agree = (s: Stand) => { const a = approvalOf(s); if (a) decide(s.issue!.id, a, true, ''); else reply(s, 'Yes, do what you recommend.'); };
const handOver = (s: Stand): MenuSpec => {
    const mates = new Set(floor.crews.filter((c) => c.people.some((p) => p.user_id === s.id)).flatMap((c) => c.people.map((p) => p.user_id)));
    const free = [...everyone().values()].filter((x) => x.id !== s.id && x.is === 'rests' && x.hears !== 'asleep').sort((a, b) => +mates.has(b.id) - +mates.has(a.id) || +(b.hears === 'now') - +(a.hears === 'now') || a.name.localeCompare(b.name));
    return { hint: `Hand ${s.issue!.identifier} to…`, items: () => free.map((x) => ({ id: x.id, label: x.name, note: [mates.has(x.id) && 'same crew', x.hears === 'now' && 'listening'].filter(Boolean).join(', '), icon: <Face id={x.id} />, run: () => { change([s.issue!.id], { assignee_id: x.id }, `handed to ${x.name}`, true); } })) };
};

function Person({ s }: { s: Stand }) {
    const [text, setText] = useState(''), top = useRef<HTMLDivElement>(null), field = useRef<HTMLTextAreaElement>(null);
    const p = data.people.get(s.id)!, i = s.issue, epic = i?.parent_id ? data.issues.get(i.parent_id) : undefined, approval = s.is === 'asks' ? approvalOf(s) : undefined;
    const parts = floor.owners.filter((o) => o.user_id === s.id), crews = floor.crews.filter((c) => c.people.some((x) => x.user_id === s.id));
    const done = [...data.issues.values()].filter((x) => x.assignee_id === s.id && x.status === 'done' && x.completed_at).sort((a, b) => b.completed_at!.localeCompare(a.completed_at!)).slice(0, 3);
    const last = i && data.comments.get(i.id)?.toSorted((a, b) => a.created_at.localeCompare(b.created_at)), mine = last?.at(-1)?.author_id === data.me ? last.at(-1) : undefined;
    const quote = approval ? { text: approval.attestation_note ?? '', at: approval.requested_at! } : s.is === 'asks' && s.ask!.words ? s.ask!.words : s.said ? { text: s.said.content, at: s.said.created_at } : null;
    const send = () => { if (!text.trim()) return field.current?.focus(); if (approval) decide(i!.id, approval, false, text.trim()); else reply(s, text.trim()); setText(''); };
    write.focus = () => field.current?.focus();
    const next = wanting().find((x) => x.id !== s.id);
    const state = s.is === 'asks' ? `Waiting on you for ${lasting(s.at!)}${s.wants! > 1 ? `. ${worded(s.wants!)} things: this one first` : ''}` : s.is === 'stopped' ? `Stopped halfway, ${lasting(s.at!)} ago` : s.is === 'told' ? 'Has your answer, and hasn’t started yet' : s.is === 'works' ? 'At work' : s.hears === 'asleep' ? 'Asleep' : 'Resting';
    return (
        <article className="person" aria-label={s.name} ref={top}>
            <header><Who s={s} size={40} /><div><h2>{s.name}</h2><p className="note">{[crews.map((c) => c.name).join(', '), p.owner_name && `${p.owner_name === data.people.get(data.me)?.name ? 'yours' : `of ${p.owner_name}`}`].filter(Boolean).join(' · ')}</p></div></header>
            <p className="state" data-is={s.is}>{state}</p>
            {i && <button className="onto" onClick={() => openIssue(i.id)}><StatusIcon is={i.status} /><span><b>{i.title}</b><small>{i.identifier}{epic && ` · for ${epic.title}`}</small></span></button>}
            {s.on && s.on !== i && <p className="why">Meanwhile, at work on <button className="name-of" onClick={() => openIssue(s.on!.id)}>{s.on.title}</button></p>}
            {s.is === 'stopped' && <p className="why">They started it, then went quiet. Their claim ran out {when(s.at!)}, and nobody has picked it up since.</p>}
            {quote && <blockquote><Prose md={quote.text} /><footer>{s.name}, {ago(quote.at) === 'now' ? 'just now' : `${lasting(quote.at)} ago`}{s.is === 'rests' && s.said && <> on <button className="name-of" onClick={() => openIssue(s.said!.issue_id)}>{data.issues.get(s.said.issue_id)?.title}</button></>}</footer></blockquote>}
            {mine && s.is !== 'asks' && <blockquote data-mine><Prose md={mine.content} /><footer>You, {ago(mine.created_at) === 'now' ? 'just now' : `${lasting(mine.created_at)} ago`}</footer></blockquote>}
            {elsewhere(s) && <div className="answers"><button className="main" onClick={() => openPaper(elsewhere(s)!)}>Answer where they asked <Keys of="crew-yes" /></button></div>}
            {s.is === 'asks' && !elsewhere(s) && <div className="answers"><button className="main" onClick={() => agree(s)}>{approval ? 'Approve' : 'Yes, do that'} <Keys of="crew-yes" /></button>{!approval && <button onClick={() => reply(s, 'You decide.')}>Let {s.name} decide <Keys of="crew-you" /></button>}</div>}
            {s.is === 'stopped' && <div className="answers"><button className="main" onClick={() => show(handOver(s))}>Hand it to somebody… <Keys of="crew-hand" /></button></div>}
            {elsewhere(s) ? null : i ? <div className="write">
                <textarea ref={field} rows={2} aria-label={`Write to ${s.name}`} placeholder={approval ? 'Or say what has to change first' : s.is === 'asks' ? 'Or answer in your own words' : s.is === 'stopped' ? 'Ask what happened' : `Write to ${s.name}`} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } if (e.key === 'Escape') { e.preventDefault(); field.current?.blur(); } }} />
                <p className="note"><span>{HEARS[s.hears]}</span><span className="gap" />{text.trim() ? <button className="main" onClick={send}>{approval ? 'Send back' : 'Send'} <Keys of="send" /></button> : (approval ? <Keys of="crew-no" /> : <Keys of="crew-write" />)}</p>
            </div> : <div className="answers"><button onClick={() => give(s)}>Give them something to do <Keys of="crew-write" /></button><p className="note">{HEARS[s.hears].replace('see it', 'get it')}</p></div>}
            {parts.length > 0 && <section><h3>Looks after</h3>{parts.map((o) => <p key={o.project_id}>{o.rule}{o.builds.length > 0 && <small>{o.builds.join('  ')}</small>}</p>)}</section>}
            {done.length > 0 && <section><h3>Finished lately</h3>{done.map((x) => <button key={x.id} className="did" onClick={() => openIssue(x.id)}><span>{x.title}</span><time>{ago(x.completed_at!)}</time></button>)}</section>}
            {s.is !== 'asks' && s.is !== 'stopped' && next && <button className="quiet next" onClick={() => openPerson(next.id, true)}>Next who needs you: {next.name} <Icon is="right" /></button>}
        </article>
    );
}
const write = { focus: () => {} };
const give = (s: Stand) => draft({ assignee_id: s.id, status: 'todo', project_id: project(s)?.id ?? data.projects[0].id });

// ---- keys -------------------------------------------------------------------------
const on = (...is: Stand['is'][]) => () => { const s = person(); return !!s && !screen.draft && (!is.length || is.includes(s.is)); };
const jump = (d: number) => { const g = groups(), n = g.findIndex((x) => x.people.some((s) => s.id === person()?.id)), to = g[Math.max(0, Math.min(g.length - 1, n + d))]?.people[0]; if (to) openPerson(to.id, true); };
/** What you can do to whoever you're on. `line`: what the bottom line says for it. */
export const CREW: Command[] = [
    { id: 'crew', title: 'Crew', keys: ['g c', '7'], section: 'Go to', icon: <Icon is="person" />, run: () => go('/next/crew') },
    { id: 'crew-yes', title: 'Approve, or say yes', keys: ['y'], section: 'Crew', icon: <Icon is="check" />, line: () => (elsewhere(person()) ? 'answer them' : approvalOf(person()!) ? 'approve' : 'yes, do that'), when: on('asks'), run: () => agree(person()!) },
    { id: 'crew-no', title: 'Say what has to change', keys: ['n'], section: 'Crew', icon: <Icon is="x" />, line: 'say what’s wrong', when: () => on('asks')() && !!approvalOf(person()!), run: () => write.focus() },
    { id: 'crew-you', title: 'Let them decide', keys: ['d'], section: 'Crew', icon: <Icon is="reply" />, line: () => `let ${person()!.name} decide`, when: () => on('asks')() && !approvalOf(person()!) && !elsewhere(person()), run: () => reply(person()!, 'You decide.') },
    { id: 'crew-hand', title: 'Hand their ticket to somebody…', keys: ['h'], section: 'Crew', icon: <Icon is="right" />, line: 'hand it on', when: on('stopped'), run: () => handOver(person()!) },
    { id: 'crew-write', title: 'Write to them', keys: ['r'], section: 'Crew', icon: <Icon is="edit" />, line: () => { const s = person()!; return s.is === 'asks' && !approvalOf(s) ? `answer ${s.name}` : s.issue ? `write to ${s.name}` : 'give them work'; }, when: on(), run: () => { const s = person()!; if (elsewhere(s)) openPaper(elsewhere(s)!); else if (s.issue) write.focus(); else give(s); } },
    { id: 'crew-ticket', title: 'Open what they’re on, or give them something', keys: ['enter', 'o'], section: 'Crew', icon: <Icon is="list" />, line: () => (person()!.issue ? 'their ticket' : null), when: on(), run: () => { const s = person()!; if (elsewhere(s)) openPaper(elsewhere(s)!); else if (s.issue) openIssue(s.issue.id); else give(s); } },
    { id: 'crew-need', title: 'Next who needs you', keys: ['w'], section: 'Crew', icon: <Icon is="bell" />, line: 'next who needs you', when: () => on()() && wanting().length > 0, run: () => { const w = wanting(), n = w.findIndex((s) => s.id === person()?.id); openPerson(w[(n + 1) % w.length].id, true); } },
];
