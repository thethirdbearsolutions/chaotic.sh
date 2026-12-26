/** What's being said in a room, live, and a place to say something. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { changed, data, toast } from '../data.ts';
import { Prose } from '../editor.tsx';
import { Face, Icon, Keys } from '../ui.tsx';
import { answer, answering, opens, talkBox } from './keys.tsx';
import { clock, live, tell, useLive, type Question, type Room, type Said } from './live.ts';

/** What a ritual asks, as far as its question mark, and whatever it adds after. Its name alone asks nothing. */
const asks = (prompt: string) => { const n = prompt.indexOf('?') + 1; return n ? [prompt.slice(0, n), prompt.slice(n).trim()] : [prompt, '']; };
export const plainName = (q: { name: string }) => q.name.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
const words = new Map<string, string>();
const TAKES = /^I've (got|let go of) \*\*([\w-]+)\*\*/;

export function Here({ room, size = 22 }: { room: Room; size?: number }) {
    const there = room.people.filter((p) => p.here), called = room.people.filter((p) => p.wanted && !p.joined_at && p.user_id !== data.me);
    return <span className="here"><span className="faces">{there.map((p) => <Face key={p.user_id} id={p.user_id} size={size} />)}</span><span className="note">{there.length ? `${there.length} here` : 'Nobody here yet'}{called.length ? `. ${called.map((p) => p.user.name).join(' and ')} ${called.length > 1 ? 'were' : 'was'} asked to come` : ''}</span></span>;
}

export function Talk({ room, asked = [] }: { room: Room; /** The pause's questions, whose answers belong in what was said. */ asked?: Question[] }) {
    useLive(`said:${room.id}`);
    const said = (live.said.get(room.id) ?? []).filter((c) => !room.ended_at || !c.content.startsWith('**This room has ended.**')), me = data.people.get(data.me), handle = me?.mention_handle ?? '\0';
    const box = useRef<HTMLDivElement>(null), stuck = useRef(true), field = useRef<HTMLTextAreaElement>(null);
    const [text, setText] = useState(words.get(room.id) ?? ''), [below, setBelow] = useState(0);
    const inIt = room.people.some((p) => p.user_id === data.me && p.here), over = !!room.ended_at;
    // The line you'd read up to when you came. It stays there while you're here.
    const seen = useRef(live.read.get(room.id));
    const lines = [...said.map((c) => ({ at: c.created_at, c, q: null as Question | null })), ...asked.filter((q) => q.attestation).map((q) => ({ at: q.attestation!.attested_at, c: null as Said | null, q }))].sort((a, b) => a.at.localeCompare(b.at));
    const toEnd = () => { const el = box.current; if (el) { el.scrollTop = el.scrollHeight; stuck.current = true; setBelow(0); } };
    const had = useRef(0);
    useLayoutEffect(() => {
        const more = lines.length - had.current; had.current = lines.length;
        if (stuck.current) toEnd(); else if (more > 0) setBelow((n) => n + more);
        if (said.length) live.read.set(room.id, said.at(-1)!.created_at);
    }, [lines.length]);
    useEffect(() => { talkBox.focus = () => field.current?.focus(); return () => { talkBox.focus = () => {}; talkBox.why = false; }; }, []);
    const send = async () => {
        const say = text.trim(); if (!say) return;
        setText(''); talkBox.why = false; words.delete(room.id); stuck.current = true;
        // What you were told of it is dealt with then, as on a document. Only what you've had in front of you.
        const read = new Set(said.map((c) => c.id)), told = data.inbox.filter((e) => e.document_id === room.id && e.kind === 'mention' && (!e.comment_id || read.has(e.comment_id)));
        try { await tell('POST', `/documents/${room.id}/comments`, { content: say }); for (const e of told) void tell('POST', `/inbox/${e.id}/archive`).catch(() => {}); } catch (e) { setText(say); toast('That wasn’t said', { detail: (e as Error).message, bad: true }); }
    };
    let last = '', fresh = false;
    return (
        <section className="talk" aria-label="What’s being said">
            <div className="said" ref={box} role="log" onScroll={() => { const el = box.current!; stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; if (stuck.current) setBelow(0); }}>
                {room.about && <p className="about">{room.about}</p>}
                {lines.map(({ at, c, q }) => {
                    if (q) { last = ''; const a = q.attestation!; return <article key={q.id} className="answer"><header><Icon is="check" /><b>{plainName(q)}</b> <span>answered by {a.attested_by_name}</span><time>{clock(at)}</time></header><Prose md={a.note ?? ''} /></article>; }
                    const took = TAKES.exec(c!.content);
                    const isNew = seen.current && at > seen.current && !fresh && c!.author_id !== data.me ? (fresh = true) : false;
                    const same = last === c!.author_id && !isNew; last = took ? '' : c!.author_id;
                    const you = new RegExp(`@${handle}\\b`, 'i').test(c!.content);
                    return (
                        <div key={c!.id}>
                            {isNew && <div className="new">New since you looked</div>}
                            {took ? <p className="took"><Face id={c!.author_id} size={16} /><b>{c!.author_name}</b> {took[1] === 'got' ? 'is answering' : 'let go of'} <b>{plainName({ name: took[2] })}</b><time>{clock(at)}</time></p>
                                : <article data-you={you || undefined} data-same={same || undefined} data-mine={c!.author_id === data.me || undefined}>
                                    {!same && <Face id={c!.author_id} size={26} />}
                                    {!same && <header><b>{c!.author_name}</b><time>{clock(at)}</time>{you && <span className="tag say">Asks you</span>}</header>}
                                    <Prose md={c!.content} />
                                </article>}
                        </div>
                    );
                })}
                {!lines.length && <p className="note">Nobody has said anything yet.</p>}
            </div>
            {below > 0 && <button className="below float" onClick={toEnd}><Icon is="down" />{below} more below</button>}
            {over ? <p className="shut note">This room has ended. What was said stays here.</p> : (
                <form className="mouth" onSubmit={(e) => { e.preventDefault(); void send(); }}>
                    <Face id={data.me} size={26} />
                    <textarea ref={field} rows={1} value={text} aria-label="Say something" placeholder={talkBox.why ? 'What has to change before you say yes? It waits until you do…' : inIt ? 'Say something…' : 'Say something, and you’re in the room…'} onChange={(e) => { setText(e.target.value); words.set(room.id, e.target.value); }}
                        onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); field.current!.blur(); } }} />
                    {text.trim() ? <button className="main">Say it <Keys of="sayit" /></button> : <Keys of="speak" />}
                </form>
            )}
        </section>
    );
}

/** The questions a pause waits on: open, taken, answered, or waiting for a person's yes. */
export function Questions({ asked, next, room }: { room?: Room; asked: Question[]; next: string }) {
    const [, again] = useState(0), writing = answering.id, text = (writing && answering.words.get(writing)) || '';
    const setWriting = (id: string | null) => { answering.id = id; changed(); }, setText = (t: string) => { if (writing) answering.words.set(writing, t); again((n) => n + 1); };
    const free = asked.find((q) => !q.attestation && q.claim?.user_id === data.me) ?? asked.find((q) => !q.attestation && !q.claim);
    const go = async (method: string, path: string, body?: unknown) => { try { await tell(method, path, body); } catch (e) { toast('That didn’t work', { detail: (e as Error).message, bad: true }); } };
    return (
        <ol className="questions">{asked.map((q) => {
            const a = q.attestation, waits = !!a && q.approval_mode === 'review' && !a.approved_at, done = !!a && !waits, mine = q.claim?.user_id === data.me, last = opens({ asked }, q);
            return (
                <li key={q.id} data-is={done ? 'done' : waits ? 'yes' : q.claim ? 'taken' : 'open'}>
                    <b>{asks(q.prompt)[0]}</b><header><span className="note">{plainName(q)}</span><span className="state">{done ? <><Icon is="check" />{a!.attested_by_name} answered</> : waits ? 'Needs your yes' : mine ? 'You have it' : q.claim ? <><Face id={q.claim.user_id} size={16} />{q.claim.user.name} is writing</> : 'Free: anybody can answer'}</span></header>
                    {!done && asks(q.prompt)[1] && <p>{asks(q.prompt)[1]}</p>}
                    {!a && q.approval_mode !== 'auto' && <p>{q.approval_mode === 'review' ? 'Once it’s answered, a person has to say yes to it.' : 'Only a person can answer it.'}</p>}
                    {waits && a!.attested_by === data.me && <p>That’s your answer. This question always needs a person’s yes as well, and you can give it yourself.</p>}
                    {waits && <><div className="answered"><Face id={a!.attested_by} size={18} /><Prose md={a!.note ?? ''} /></div>
                        <span className="pair"><button className="main" onClick={() => go('POST', `/rituals/${q.id}/approve`, {})}>{last ? `Say yes, and open ${next}` : 'Say yes'} <Keys of="agree" /></button>{room && <button className="take" onClick={() => { talkBox.why = true; changed(); talkBox.focus(); }}>Not yet: say why</button>}</span></>}
                    {!a && !q.claim && <button className="take" onClick={() => answer(q)}>I’ll answer it{q === free && <Keys of="take" />}</button>}
                    {!a && mine && (writing === q.id ? <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { void go('POST', `/rituals/${q.id}/attest`, { note: text.trim() }); answering.words.delete(q.id); setWriting(null); } }}><textarea autoFocus onFocus={(e) => { const t = e.currentTarget; t.setSelectionRange(t.value.length, t.value.length); }} rows={4} value={text} aria-label={`Answer ${plainName(q)}`} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); setWriting(null); } if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.currentTarget.form!.requestSubmit(); } }} /><span className="pair"><button className="main" disabled={!text.trim()}>{last && q.approval_mode === 'auto' ? `Answer, and open ${next}` : 'Answer for all of us'} <Keys of="answer" /></button><button type="button" className="take" onClick={() => { setWriting(null); void go('DELETE', `/rituals/${q.id}/claim`); }}>Let it go</button></span></form>
                        : <span className="pair"><button className="main" onClick={() => answer(q)}>{answering.words.get(q.id) ? 'Go on writing' : 'Write it'} {q === free && <Keys of="take" />}</button><button className="take" onClick={() => go('DELETE', `/rituals/${q.id}/claim`)}>Let it go</button></span>)}
                </li>
            );
        })}</ol>
    );
}
