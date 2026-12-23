import { createEffect, createSignal, For, Match, on, onCleanup, onMount, Show, Switch } from 'solid-js';
import { render } from 'solid-js/web';
import '@fontsource-variable/inter';
import './style.css';
import { call, setToken, token } from './api';
import { Box } from './Box';
import { List } from './List';
import { Reader } from './Reader';
import { Cap } from './parts';
import { asked, hints, KEYS, press, setSheet, sheet } from './keys';
import { goTo, inside, jump, place, PLACES, setInside, tidy, viewing, type Place } from './nav';
import { asks, byIdentifier, data, loaded, note, online, open, project, start, tell, undo } from './store';
import { box, setText, text } from './box';
import { writing } from './writing';

document.documentElement.dataset.theme = localStorage.getItem('next_theme') ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');

function SignIn() {
  const [bad, setBad] = createSignal('');
  const go = async (e: SubmitEvent) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    try { setToken((await call('POST', '/auth/login', { email: f.get('email'), password: f.get('password') })).access_token); location.reload(); } catch (x) { setBad((x as Error).message); }
  };
  return <form class="signin" onSubmit={go}><h1>Chaotic</h1><input class="field" name="email" type="email" placeholder="Email" autofocus required /><input class="field" name="password" type="password" placeholder="Password" required /><button class="hint"><Cap k="↵" /> sign in</button><p class="bad">{bad()}</p></form>;
}

function Top() {
  const count = () => asks().filter((a) => a.needsYou).length;
  return (
    <header class="top">
      <nav>
        <For each={PLACES}>{([p, name], i) => <button classList={{ on: place() === p }} onClick={() => goTo(p)}><Cap k={String(i() + 1)} />{name}<Show when={p === 'needs' && count()}><span class="n">{count()}</span></Show></button>}</For>
      </nav>
      <span class="where">{project()?.name}</span>
    </header>
  );
}
function Bottom() {
  return (
    <footer class="bottom">
      <p classList={{ bad: note()?.bad, old: note()?.old }}><Show when={online()} fallback="Can’t reach the server. Trying again…"><span>{note()?.text}</span><Show when={note()?.undo}><button class="hint" onClick={undo}><Cap k="z" /> undo</button></Show></Show></p>
      <div><Show when={!box() && !writing()}><For each={hints()}>{(k) => <button class="hint" classList={{ answer: asked() && k.group === 'Answer' }} onClick={k.run}><Cap k={k.cap} /> {k.hint}</button>}</For></Show><button class="hint" onClick={() => setSheet(!sheet())}><Cap k="?" /></button></div>
    </footer>
  );
}
const Sheet = () => (
  <div class="veil deep" onClick={() => setSheet(false)}>
    <div class="sheet">
      <For each={['Move', 'Answer', 'Say', 'Places'] as const}>{(g) => <section><h2>{g}</h2><For each={KEYS.filter((k) => k.group === g)}>{(k) => <p><Cap k={k.cap} />{k.name}</p>}</For></section>}</For>
      <section class="wide"><h2>Words</h2><p>Say them to a ticket and they change it. Say them after <Cap k="/" /> and they narrow the list. Put them on a new ticket’s second line and it starts out that way.</p><p><code>urgent wren todo</code> <code>bug high 3 in audit log</code> <code>not done mine</code> <code>new</code> <code>blocked</code></p></section>
    </div>
  </div>
);

function App() {
  const [state, setState] = createSignal<'loading' | 'ready' | string>('loading');
  const path = () => location.pathname.replace(/^\/next\/?/, '');
  const visit = async () => {
    const p = path();
    if (PLACES.some(([x]) => x === p) || !p) { goTo((p || 'needs') as Place); return; }
    const here = byIdentifier(p);
    if (here) return jump(here.id);
    try { const i = await call('GET', `/issues/identifier/${encodeURIComponent(p)}`); await open(i.id); jump(i.id); } catch (e) { goTo('issues'); tell(`${p}: ${(e as Error).message}`, true); }
  };
  onMount(async () => {
    try { await start(); await visit(); setState('ready'); } catch (e: any) { if (e.status === 401) { setToken(null); setState('signin'); } else setState(e.message); }
    // The address follows you, so a ticket can be linked to and Back works.
    createEffect(on([place, inside, viewing, () => state()], () => {
      if (state() !== 'ready') return;
      const v = viewing(), to = `/next/${inside() && v && data.issues[v] ? data.issues[v].identifier : place()}`;
      if (location.pathname === to) return;
      const deeper = inside() && !/-\d+$/.test(location.pathname);
      history[deeper ? 'pushState' : 'replaceState'](null, '', to);
      document.title = inside() && v ? `${data.issues[v]?.identifier} ${data.issues[v]?.title}` : 'Chaotic';
    }));
  });
  createEffect(on(loaded, () => { if (state() === 'ready') tidy(); }));
  // Hands are faster than a cold start: keys pressed while it loads wait, then happen in order.
  const early: KeyboardEvent[] = [];
  const key = (e: KeyboardEvent) => {
    if (state() === 'ready') press(e);
    else if (state() === 'loading' && !e.ctrlKey && !e.metaKey && !e.altKey) { early.push(e); e.preventDefault(); }
  };
  createEffect(() => { if (state() === 'ready') queueMicrotask(() => { for (const e of early.splice(0)) if (!box() && !writing()) press(e); else if (box() && e.key.length === 1) setText(text() + e.key); }); });
  const pop = () => { if (/-\d+$/.test(path())) void visit(); else { setInside(false); if (PLACES.some(([x]) => x === path()) && path() !== place()) goTo(path() as Place); } };
  addEventListener('keydown', key); addEventListener('popstate', pop);
  onCleanup(() => { removeEventListener('keydown', key); removeEventListener('popstate', pop); });
  return (
    <Switch fallback={<p class="signin">{state()}</p>}>
      <Match when={state() === 'signin'}><SignIn /></Match>
      <Match when={state() === 'loading'}><div class="loading" /></Match>
      <Match when={state() === 'ready'}><Top /><Box /><main><List /><Reader /></main><Bottom /><Show when={sheet()}><Sheet /></Show></Match>
    </Switch>
  );
}
render(() => (token() ? <App /> : <SignIn />), document.body);
