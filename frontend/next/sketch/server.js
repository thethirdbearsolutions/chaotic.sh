// A stand-in for Chaotic's server and for the browser's address bar, so each app
// runs inside this page. The data is a made-up shop, kept in memory: load the
// page again and it's as it was. Answers follow what the real server said.
(() => {
  const D = window.SHOP, now = () => new Date().toISOString();
  const uid = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16));

  // ---- the address bar, storage and theme ----
  const trail = [{ path: window.__setup?.at ?? '/next', state: null }]; let at = 0;
  const tell = (m) => parent !== window && parent.postMessage({ three: true, ...m }, '*');
  const again = () => (parent !== window ? tell({ kind: 'reload' }) : location.reload());
  window.__place = {
    get pathname() { return trail[at].path; }, origin: 'https://chaotic.example', host: 'chaotic.example', protocol: 'https:', hash: '', search: '',
    set href(_) { tell({ kind: 'old' }); }, assign(p) { p === '/' ? tell({ kind: 'old' }) : again(); }, reload: again,
  };
  const path = (p) => new URL(p, 'https://chaotic.example').pathname;
  window.__past = {
    get state() { return trail[at].state; },
    pushState(state, _, p) { trail.length = at + 1; trail.push({ path: path(p), state }); at++; },
    replaceState(state, _, p) { trail[at] = { path: p ? path(p) : trail[at].path, state }; },
    back() { if (at) { at--; setTimeout(() => dispatchEvent(new PopStateEvent('popstate', { state: trail[at].state }))); } },
  };
  const kept = new Map([['chaotic_token', 'made-up']]);
  // Object.keys(localStorage) lists what's in it, so this does too.
  window.__store = new Proxy({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, String(v)), removeItem: (k) => void kept.delete(k) }, {
    ownKeys: () => [...kept.keys()], getOwnPropertyDescriptor: (_, k) => (kept.has(k) ? { enumerable: true, configurable: true, value: kept.get(k) } : undefined) });
  window.__shelf = {};
  const theme = (t) => { document.documentElement.dataset.theme = t; for (const k of ['chaotic_next_theme', 'next_theme']) kept.set(k, t); };
  theme(location.hash === '#light' || location.hash === '#dark' ? location.hash.slice(1) : matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  addEventListener('message', (e) => { if (e.source === parent && e.data?.theme) theme(e.data.theme === 'light' ? 'light' : 'dark'); });
  // Alt with 1, 2 or 3 changes app from inside one.
  addEventListener('keydown', (e) => {
    const n = e.altKey && !e.ctrlKey && !e.metaKey && /^Digit([123])$/.exec(e.code);
    if (n) { e.preventDefault(); e.stopImmediatePropagation(); tell({ kind: 'app', n: +n[1] - 1 }); }
  }, true);

  // ---- the made-up shop, moved so that it's happening today ----
  const shift = Date.now() - Date.parse(D.at);
  const move = (x) => {
    if (typeof x === 'string') return /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.test(x) ? new Date(Date.parse(x) + shift).toISOString() : x;
    if (Array.isArray(x)) return x.map(move);
    if (x && typeof x === 'object') { for (const k in x) x[k] = move(x[k]); }
    return x;
  };
  move(D);
  const me = D.me, people = new Map(D.people.map((p) => [p.user_id, p]));
  const who = (id) => { const p = people.get(id) ?? D.people.find((x) => x.user_id === id); return p ? { id, name: p.name, is_agent: p.is_agent, owner_id: p.owner_id, owner_name: p.owner_name, kind: p.kind } : null; };
  const issues = D.issues, find = (id) => issues.find((i) => i.id === id), key = new Map(D.projects.map((p) => [p.id, p.key]));
  const sprintOf = (id) => D.sprints.find((s) => s.id === id), active = (p) => D.sprints.find((s) => s.project_id === p && s.status === 'active');
  const full = (i, list) => ({
    ...i, url: `/issue/${i.identifier}`, description: list ? null : i.description ?? null, project_key: key.get(i.project_id), creator: who(i.creator_id), creator_name: who(i.creator_id)?.name ?? null,
    assignee: who(i.assignee_id), assignee_name: who(i.assignee_id)?.name ?? null, sprint_name: sprintOf(i.sprint_id)?.name ?? null,
    parent_identifier: find(i.parent_id)?.identifier ?? null, labels: i.labels.map((l) => D.labels.find((x) => x.id === l)).filter(Boolean),
    due_date: null, lease_expires_at: null, status_pinned: false, claim_pending_review: false,
  });
  const talk = (c) => ({ ...c, author: who(c.author_id), author_name: who(c.author_id)?.name ?? null, recipients: [] });
  const act = (a) => ({ ...a, user: who(a.user_id), user_name: who(a.user_id)?.name ?? null, sprint_name: a.field_name === 'sprint_id' ? sprintOf(a.new_value ?? a.old_value)?.name ?? null : null });
  const note = (issue, activity_type, field_name = null, old_value = null, new_value = null) => {
    const a = { id: uid(), issue_id: issue, user_id: me.id, activity_type, field_name, old_value: old_value == null ? null : String(old_value), new_value: new_value == null ? null : String(new_value), created_at: now() };
    D.activities.unshift(a); send('created', 'activity', { id: a.id, issue_id: issue });
  };
  const project = (id) => D.projects.find((p) => p.id === id);

  // ---- live news, the way the server sends it to everyone ----
  const lines = new Set();
  const send = (type, entity, data) => setTimeout(() => lines.forEach((l) => l.onmessage?.({ data: JSON.stringify({ type, entity, data }) })), 30);
  window.WebSocket = class { static CONNECTING = 0; static OPEN = 1; static CLOSED = 3; readyState = 0; constructor() { setTimeout(() => { this.readyState = 1; lines.add(this); this.onopen?.({}); }, 40); } send() {} close() { this.readyState = 3; lines.delete(this); } };

  // ---- reviews ----
  const review = D.review, intent = new Set();
  const ask = (i) => D.asks.find((a) => a.issue_id === i.id && !a.rejected && !a.approved);
  const pending = (p) => D.asks.filter((a) => !a.rejected && !a.approved && find(a.issue_id)?.project_id === p).map((a) => {
    const i = find(a.issue_id);
    return { issue_id: i.id, identifier: i.identifier, title: i.title, status: i.status, project_id: p, project_name: project(p).name, pending_approvals: [{
      ritual_id: review[p], ritual_name: 'look-it-over', ritual_prompt: D.prompt, trigger: 'ticket_close', approval_mode: 'review', limbo_type: null,
      requested_by_name: who(a.by).name, requested_at: a.at, attestation_note: a.note, rejected_by_name: null, rejected_at: null, rejection_note: null }] };
  });
  const gate = (i) => {
    if (!review[i.project_id] || !(i.estimate >= 5) || D.asks.some((a) => a.issue_id === i.id && a.approved)) return null;
    const a = ask(i), rite = { id: review[i.project_id], name: 'look-it-over', prompt: D.prompt, trigger: 'ticket_close', approval_mode: 'review', note_required: true, conditions: { estimate__gte: 5 },
      attestation: a ? { id: a.id, ritual_id: review[i.project_id], issue_id: i.id, attested_by: a.by, attested_by_name: who(a.by).name, attested_at: a.at, note: a.note } : null };
    intent.add(i.id);
    const message = a ? 'Ticket has pending rituals: 1 attested, awaiting human approval (look-it-over). Nothing more to attest; a human must approve the attested ones before closing.'
      : 'Ticket has pending rituals: 1 unattested (look-it-over). Attest the unattested ones before closing.';
    return [409, { detail: { error_code: 'ticket_rituals_pending', message, issue_id: i.identifier, pending_rituals: [rite], unattested: a ? [] : ['look-it-over'], awaiting_approval: a ? ['look-it-over'] : [] } }];
  };
  const said = (i, verdict, r, b) => { i.last_decision = { verdict, ritual_id: r, ritual_name: 'look-it-over', by_id: me.id, by_name: me.name, at: now(), note: b?.note || null }; send('updated', 'issue', full(i)); };
  const settle = (issue) => { D.inbox = D.inbox.filter((e) => !(e.issue_id === issue && e.kind === 'review_requested')); send('updated', 'inbox', {}); send('updated', 'attestation', { issue_id: issue }); };
  const entry = (e) => {
    const i = e.issue_id && find(e.issue_id), p = i ? i.project_id : e.project_id, base = `/api/rituals/${review[p]}`;
    return { ...e, recipient_user_id: me.id, team_id: D.teams[0].id, project_id: p, issue_identifier: i?.identifier ?? null, issue_title: i?.title ?? null, document_id: e.document_id ?? null, document_title: e.document_title ?? null, comment_id: e.comment_id ?? null, source_user: who(e.source_user_id), source_user_name: who(e.source_user_id)?.name ?? null,
      archived_at: null, resolved_at: null, state: 'open', actions: [
        ...(e.kind === 'review_requested' ? [['approve', `${base}/approve-issue/${i.id}`], ['reject', `${base}/reject-issue/${i.id}`]] : []),
        ['mark_read', `/api/inbox/${e.id}/read`], ['archive', `/api/inbox/${e.id}/archive`]].map(([kind, path]) => ({ kind, method: 'POST', path, note: '' })) };
  };

  // ---- changing a ticket ----
  const LOG = { status: 'status_changed', priority: 'priority_changed', assignee_id: 'assigned' };
  function patch(i, b) {
    if (b.status === 'done' && i.status !== 'done') { const no = gate(i); if (no) return no; }
    const was = i.status;
    for (const [k, v] of Object.entries(b)) {
      if (k === 'label_ids') { i.labels = v; continue; }
      if (i[k] === v || !(k in i)) continue;
      const type = k === 'assignee_id' && !v ? 'unassigned' : k === 'sprint_id' ? (v ? 'moved_to_sprint' : 'removed_from_sprint') : LOG[k] ?? 'updated';
      note(i.id, type, k, i[k], v);
      i[k] = v;
    }
    if (i.status === 'done' && was !== 'done') close(i);
    if (was === 'done' && i.status !== 'done') { i.completed_at = null; const s = active(i.project_id); if (s) spend(s, -(i.estimate ?? 1)); }
    if (i.status !== was) i.last_decision = null;
    i.updated_at = now();
    send('updated', 'issue', full(i));
    return [200, full(i)];
  }
  function close(i) { i.completed_at = now(); const s = active(i.project_id); if (s) spend(s, i.estimate ?? 1); }
  function spend(s, n) { s.points_spent = Math.max(0, s.points_spent + n); if (s.budget != null) { s.points_remaining = s.budget - s.points_spent; s.in_arrears = s.points_remaining < 0; s.arrears_by = Math.max(0, -s.points_remaining); } send('updated', 'sprint', s); }

  const relations = (id) => D.relations.flatMap((r) => {
    const out = r.issue_id === id, other = out ? r.related_issue_id : r.related_issue_id === id ? r.issue_id : null, o = other && find(other);
    if (!o) return [];
    return [{ id: r.id, issue_id: id, related_issue_id: other, relation_type: out ? r.relation_type : 'blocked_by', created_at: r.created_at, related_issue_identifier: o.identifier, related_issue_title: o.title, related_issue_status: o.status, direction: out ? 'outgoing' : 'incoming' }];
  });
  const blocked = (i) => D.relations.some((r) => r.related_issue_id === i.id && r.relation_type === 'blocks');
  function query(list, where) {
    const st = /status(!?)=([a-z_,]+)/.exec(where), set = st && st[2].split(',');
    return list.filter((i) => (!st || set.includes(i.status) !== !!st[1]) && (!where.includes('blocked_by!=') || blocked(i)));
  }

  // ---- every address the three apps ask for ----
  const team = D.teams[0].id, U = '([0-9a-f-]{36})';
  const R = [
    // More of the server, each part in a file of its own (pause.js). The first to match answers.
    ...(window.SHOP_MORE ?? []).flatMap((part) => part({ D, me, who, find, full, uid, now, send, talk, note, shift, active, sprintOf, team: D.teams[0].id })),
    ['GET', '/auth/me', () => me], ['POST', '/auth/login', () => ({ access_token: 'made-up' })], ['GET', '/teams', () => D.teams],
    ['GET', `/teams/${U}/projects`, () => D.projects.map((p) => ({ ...p, issue_count: issues.filter((i) => i.project_id === p.id).length }))],
    ['GET', `/teams/${U}/roster`, () => D.people], ['GET', `/teams/${U}/labels`, () => D.labels],
    ['GET', `/teams/${U}/issues/query`, (q) => ({ issues: query(issues, q.get('where')).map((i) => full(i)) })],
    ['GET', `/projects/${U}/issues/query`, (q, b, p) => ({ issues: query(issues.filter((i) => i.project_id === p), q.get('where')).map((i) => full(i)) })],
    ['GET', '/issues', (q) => {
      const p = q.get('project_id'), no = q.getAll('exclude_status'), yes = q.getAll('status'), list = q.get('fields') === 'list';
      return issues.filter((i) => (!p || i.project_id === p) && !no.includes(i.status) && (!yes.length || yes.includes(i.status))).slice(0, +(q.get('limit') ?? 100)).map((i) => full(i, list));
    }],
    ['GET', '/issues/search', (q) => {
      const w = (q.get('q') ?? '').toLowerCase(), p = q.get('project_id');
      return issues.filter((i) => (!p || i.project_id === p) && [i.identifier, i.title, i.description ?? ''].some((t) => t.toLowerCase().includes(w))).slice(0, 200).map((i) => full(i));
    }],
    ['GET', '/issues/comments', (q) => [...D.comments].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, +(q.get('limit') ?? 50)).map((c) => ({ ...talk(c), source_type: 'issue', issue_identifier: find(c.issue_id)?.identifier, issue_title: find(c.issue_id)?.title }))],
    ['GET', '/issues/activities', (q) => [...D.activities].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, +(q.get('limit') ?? 50)).map((a) => ({ ...act(a), issue_identifier: find(a.issue_id)?.identifier, issue_title: find(a.issue_id)?.title }))],
    ['GET', '/issues/identifier/([^/]+)', (q, b, k) => { const i = issues.find((x) => x.identifier === decodeURIComponent(k).toUpperCase()); return i ? full(i) : [404, { detail: 'Issue not found' }]; }],
    ['GET', `/issues/${U}`, (q, b, id) => (find(id) ? full(find(id)) : [404, { detail: 'Issue not found' }])],
    ['PATCH', `/issues/${U}`, (q, b, id) => (find(id) ? patch(find(id), b) : [404, { detail: 'Issue not found' }])],
    ['POST', '/issues/batch', (q, b) => ({ results: b.changes.map((c) => {
      const i = find(c.issue_id), out = i ? patch(i, c.update) : [404, { detail: 'Issue not found' }];
      return out[0] === 200 ? { issue_id: c.issue_id, saved: true, issue: out[1] } : { issue_id: c.issue_id, saved: false, status: out[0], detail: out[1].detail };
    }) })],
    ['DELETE', `/issues/${U}`, (q, b, id) => { const n = issues.findIndex((i) => i.id === id); if (n >= 0) issues.splice(n, 1); send('deleted', 'issue', { id }); return [204]; }],
    ['POST', `/projects/${U}/issues`, (q, b, p) => {
      const n = Math.max(...issues.filter((i) => i.project_id === p).map((i) => i.number)) + 1;
      const i = { id: uid(), project_id: p, identifier: `${key.get(p)}-${n}`, number: n, title: b.title, description: b.description ?? null, status: b.status ?? 'backlog', priority: b.priority ?? 'no_priority', issue_type: b.issue_type ?? 'task', estimate: b.estimate ?? null,
        assignee_id: b.assignee_id ?? null, creator_id: me.id, sprint_id: b.sprint_id ?? null, parent_id: b.parent_id ?? null, completed_at: null, created_at: now(), updated_at: now(), labels: b.label_ids ?? [] };
      issues.unshift(i); note(i.id, 'created'); send('created', 'issue', full(i)); return [201, full(i)];
    }],
    ['GET', `/issues/${U}/comments`, (q, b, id) => D.comments.filter((c) => c.issue_id === id).map(talk)],
    ['POST', `/issues/${U}/comments`, (q, b, id) => {
      const c = { id: uid(), issue_id: id, author_id: me.id, content: b.content, created_at: now(), updated_at: now() };
      D.comments.push(c); note(id, 'commented', 'comment', null, b.content); send('created', 'comment', talk(c)); return [201, { ...talk(c), warnings: [] }];
    }],
    ['PATCH', `/issues/${U}/comments/${U}`, (q, b, id, c) => { const x = D.comments.find((y) => y.id === c); if (!x) return [404, { detail: 'Comment not found' }]; x.content = b.content; x.updated_at = now(); send('updated', 'comment', talk(x)); return talk(x); }],
    ['DELETE', `/issues/${U}/comments/${U}`, (q, b, id, c) => { D.comments = D.comments.filter((y) => y.id !== c); send('deleted', 'comment', { id: c, issue_id: id }); return [204]; }],
    ['GET', `/issues/${U}/activities`, (q, b, id) => D.activities.filter((a) => a.issue_id === id).slice(0, +(q.get('limit') ?? 50)).map(act)],
    ['GET', `/issues/${U}/attachments`, () => []],
    ['GET', `/teams/${U}/documents`, () => []],
    ['GET', `/issues/${U}/relations`, (q, b, id) => relations(id)],
    ['GET', '/inbox', () => D.inbox.map(entry)],
    ['POST', `/inbox/${U}/read`, (q, b, id) => { const e = D.inbox.find((x) => x.id === id); if (!e) return [404, { detail: 'Inbox entry not found' }]; e.read_at = now(); return entry(e); }],
    ['POST', `/inbox/${U}/archive`, (q, b, id) => { const e = D.inbox.find((x) => x.id === id); if (!e) return [404, { detail: 'Inbox entry not found' }]; const was = entry(e); D.inbox = D.inbox.filter((x) => x !== e); send('updated', 'inbox', {}); return was; }],
    ['GET', `/projects/${U}/sprints`, (q, b, p) => D.sprints.filter((s) => s.project_id === p)],
    ['GET', '/sprints/current', (q) => active(q.get('project_id')) ?? [404, { detail: 'No current sprint' }]],
    ['POST', `/sprints/${U}/close`, (q, b, id) => {
      const s = sprintOf(id), p = s.project_id, next = D.sprints.find((x) => x.project_id === p && x.status === 'planned'), n = +next.name.replace(/\D/g, '') + 1;
      s.status = 'completed'; s.closed_at = now(); next.status = 'active'; next.activated_at = now();
      D.sprints.unshift({ ...next, id: uid(), name: `Sprint ${n}`, status: 'planned', activated_at: null, points_spent: 0, points_remaining: next.budget, created_at: now() });
      for (const i of issues) if (i.sprint_id === id && !['done', 'canceled'].includes(i.status)) { i.sprint_id = next.id; send('updated', 'issue', full(i)); }
      send('updated', 'sprint', s); return s;
    }],
    ['GET', '/rituals/pending-approvals', (q) => pending(q.get('project_id'))], ['GET', '/rituals/pending-gates', () => []],
    ['POST', `/rituals/${U}/attest-issue/${U}`, (q, b, r, id) => {
      find(id).last_decision = null;
      const i = find(id), a = { id: uid(), issue_id: id, by: me.id, at: now(), note: b.note }; D.asks = D.asks.filter((x) => x.issue_id !== id || x.approved); D.asks.push(a);
      note(id, 'ritual_attested', 'look-it-over', null, b.note);
      D.inbox.unshift({ id: uid(), kind: 'review_requested', issue_id: id, ritual_id: r, ritual_name: 'look-it-over', source_user_id: me.id, title: `Review requested: look-it-over on ${i.identifier}`, body: b.note, created_at: now(), read_at: null });
      send('created', 'inbox', {}); send('created', 'attestation', { issue_id: id }); return a;
    }],
    ['POST', `/rituals/${U}/approve-issue/${U}`, (q, b, r, id) => {
      const i = find(id), a = ask(i); if (!a) return [404, { detail: 'Nothing is waiting for approval on this ticket' }];
      a.approved = true; said(i, 'approved', r, b); note(id, 'ritual_approved', b?.note || null, null, 'look-it-over'); settle(id);
      if (intent.has(id)) patch(i, { status: 'done' }); return a;
    }],
    ['POST', `/rituals/${U}/reject-issue/${U}`, (q, b, r, id) => {
      const a = ask(find(id)); if (!a) return [404, { detail: 'Nothing is waiting for approval on this ticket' }];
      a.rejected = true; said(find(id), 'sent_back', r, b); note(id, 'ritual_rejected', 'look-it-over', null, b?.note ?? null); settle(id); return a;
    }],
  ].map(([m, p, run]) => [m, new RegExp(`^${p}$`), run]);

  const real = window.fetch.bind(window);
  window.__missed = [];
  window.fetch = async (url, o = {}) => {
    if (typeof url !== 'string' || !url.startsWith('/api')) return real(url, o);
    const u = new URL(url, 'https://chaotic.example'), p = u.pathname.slice(4), m = o.method ?? 'GET';
    await new Promise((r) => setTimeout(r, 25));
    for (const [method, re, run] of R) {
      const hit = method === m && re.exec(p);
      if (!hit) continue;
      const out = run(u.searchParams, o.body ? JSON.parse(o.body) : null, ...hit.slice(1));
      const [status, body] = Array.isArray(out) && typeof out[0] === 'number' ? out : [200, out];
      return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
    }
    window.__missed.push(`${m} ${url}`);
    return new Response(JSON.stringify({ detail: "This page's stand-in server can't do that." }), { status: 501 });
  };
})();
