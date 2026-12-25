/** What isn't on the server: on its way, held up, or refused and waiting for you. */
import { useEffect, useRef, useState } from 'react';
import type { Change } from './changes.ts';
import { stillMe } from './server.ts';
import { sendAgain } from './acts.ts';
import { changes, data } from './data.ts';
import { reconnect } from './live.ts';
import { about } from './news.ts';
import { changed } from './redraw.ts';
import { api, token } from './server.ts';
import { toast } from './toasts.ts';
import { drafts, remark, reply, strays } from './writing.ts';
import { draft } from './commands.tsx';
import { midSentence, openIssue, openPaper, screen } from './screen.ts';
import type { Issue } from './types.ts';
import { ago } from './words.ts';

/** Something is slow once it has taken this long. Before that, saying so is only noise. */
const SLOW = 1500;

export function Unsaved() {
    const s = changes.status(), kept = changes.kept(), out = s.signedOut || data.signedOut;
    const [, tick] = useState(0);
    useEffect(() => { if (!s.waiting) return; const t = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t); }, [!s.waiting]);
    const lone = strays(screen.prompt?.slot);
    const n = `${s.waiting} ${s.waiting === 1 ? 'change' : 'changes'}`;
    const line = out ? null
        : s.unreached ? <><b>Can’t reach the server</b><span className="note">{s.waiting ? `${n} kept here until it’s back` : 'Trying again'}</span><button className="quiet" onClick={reconnect}>Try now</button></>
        : s.since && Date.now() - s.since > SLOW ? <span className="note">Saving…</span>
        : null;
    return <>
        {out && <SignIn over said={s.waiting ? `You were signed out. ${n} kept here will be saved when you’re back.` : 'You were signed out.'} />}
        {kept.length + lone.length > 0 && <section className="kept float" aria-label="Not saved">
            <header><b>Not saved</b><span className="note">{kept.length + lone.length > 1 ? kept.length + lone.length : ''}</span></header>
            {kept.map((c) => <Kept key={c.id} change={c} />)}
            {lone.map((d) => <article key={d.slot}>
                <p><b>{d.what}</b> <time>{ago(new Date(d.at).toISOString())}</time></p>
                <p className="note">{d.why}</p>
                <blockquote>{d.text}</blockquote>
                <footer><button onClick={() => copy(d.text)}>Copy</button><span className="gap" /><button className="quiet" onClick={() => { drafts.drop(d.slot); changed(); }}>Throw away</button></footer>
            </article>)}
        </section>}
        {line && <div className="toast float slim" role="status">{line}</div>}
    </>;
}

const copy = (text: string) => void navigator.clipboard?.writeText(text).then(() => toast('Copied'), () => toast('The browser would not copy', { bad: true }));

function Kept({ change: c }: { change: Change }) {
    const { what, issue, paper, text } = about(c), clash = c.code === 'overtaken';
    const edit = () => {
        let down = false;
        if (c.kind === 'issue' && c.does === 'make') {
            const { label_ids, ...fields } = c.to as Partial<Issue> & { label_ids?: string[] };
            // In a place of its own, so it replaces no other ticket you have begun.
            down = draft({ ...fields, labels: data.labels.filter((l) => label_ids?.includes(l.id)) }, `new:again:${c.id}`);
        } else if (issue) {
            const begun = reply.get(changes.real(issue));
            down = reply.set(changes.real(issue), !begun ? text : begun === text || begun.startsWith(`${text}\n\n`) ? begun : `${text}\n\n${begun}`);
            screen.redraw++;
            openIssue(changes.real(issue)); changed();
        } else if (paper) {
            const begun = remark.get(paper);
            down = remark.set(paper, !begun ? text : begun === text || begun.startsWith(`${text}\n\n`) ? begun : `${text}\n\n${begun}`);
            screen.redraw++;
            openPaper(paper); changed();
        }
        // Only when the words are written down somewhere else.
        if (down) changes.discard(c.id);
    };
    const canEdit = (c.kind === 'comment' && c.does === 'make') || (c.kind === 'issue' && c.does === 'make');
    return (
        <article>
            <p><b>{what}</b> <time>{ago(new Date(c.made).toISOString())}</time></p>
            <p className="note">{c.why}{clash && ' Sending yours replaces it.'}</p>
            {text && <blockquote>{text}</blockquote>}
            <footer>
                <button onClick={() => sendAgain(c)}>{clash ? 'Use mine' : 'Send again'}</button>
                {canEdit && <button onClick={edit}>Edit</button>}
                {!canEdit && issue && <button onClick={() => openIssue(changes.real(issue))}>Open</button>}
                {text && <button onClick={() => copy(text)}>Copy</button>}
                <span className="gap" /><button className="quiet" onClick={() => changes.discard(c.id)}>Throw away</button>
            </footer>
        </article>
    );
}

/** The whole page before you're in; laid over it when a session runs out, so nothing on it is lost. */
export function SignIn({ said, over }: { said: string; over?: boolean }) {
    const [error, setError] = useState(''), email = useRef<HTMLInputElement>(null);
    // Not in the middle of a sentence: the rest of it would go in here.
    useEffect(() => { const go = () => { const inside = email.current!.form!.contains(document.activeElement); if (!inside && midSentence()) return; clearInterval(t); if (!inside) email.current!.focus(); }, t = setInterval(go, 200); go(); return () => clearInterval(t); }, []);
    const form = (
        <form className={over ? 'signin float' : 'signin'} onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            try {
                token.set((await api<{ access_token: string }>('POST', '/auth/login', { email: f.get('email'), password: f.get('password') }, { whoever: true })).access_token);
                // Somebody else's page must not be left showing, nor their changes sent as yours.
                if (!over || !(await stillMe(data.me))) return location.reload();
                reconnect();
            } catch (x) { setError((x as Error).message); }
        }}>
            <h1>Sign in to Chaotic</h1>
            {said && <p>{said}</p>}
            <input name="email" type="email" placeholder="Email" aria-label="Email" autoComplete="username" ref={email} required />
            <input name="password" type="password" placeholder="Password" aria-label="Password" autoComplete="current-password" required />
            <button className="main">Sign in</button>
            {error && <p role="alert">{error}</p>}
        </form>
    );
    return over ? <div className="veil" onKeyDown={(e) => e.stopPropagation()}>{form}</div> : form;
}
