/**
 * Made-up data for /next: one project of 2,000 issues with people, agents,
 * epics, comments, a sprint part-way through its budget, and an inbox that
 * asks for every kind of answer.
 *
 *   node next/dev/seed.mjs http://127.0.0.1:24399 2000
 *
 * Sign in as ada@example.com / demo-password-1.
 */
const [base = 'http://127.0.0.1:24399', count = '2000'] = process.argv.slice(2);
const N = Number(count);

async function call(method, path, token, body) {
    const res = await fetch(`${base}/api${path}`, {
        method,
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
    return res.status === 204 ? null : res.json();
}
let s = 7;
const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const pick = (xs) => xs[Math.floor(rnd() * xs.length)];

const PEOPLE = [['Ada Okafor', 'ada'], ['Bob Tanaka', 'bob'], ['Alice Moreno', 'alice']];
const tok = {};
const id = {};
for (const [name, h] of PEOPLE) {
    const email = `${h}@example.com`;
    await call('POST', '/auth/signup', null, { email, name, password: 'demo-password-1' });
    tok[h] = (await call('POST', '/auth/login', null, { email, password: 'demo-password-1' })).access_token;
    id[h] = (await call('GET', '/auth/me', tok[h])).id;
}
const team = await call('POST', '/teams', tok.ada, { name: 'Lumen Labs', key: 'LUM' });
for (const h of ['bob', 'alice']) {
    const inv = await call('POST', `/teams/${team.id}/invitations`, tok.ada, { email: `${h}@example.com` });
    await call('POST', `/teams/invitations/${inv.accept_url.replace(/\/$/, '').split('/').pop()}/accept`, tok[h]);
}
for (const [name, owner] of [['Wren', 'ada'], ['Juniper', 'bob'], ['Quill', 'alice'], ['Moss', 'ada']]) {
    const a = await call('POST', `/teams/${team.id}/agents`, tok[owner], { name });
    tok[name.toLowerCase()] = a.api_key;
    id[name.toLowerCase()] = a.id;
}
const eng = await call('POST', `/teams/${team.id}/projects`, tok.ada, {
    name: 'Engine', key: 'ENG', color: '#6e79d6',
});
const ops = await call('POST', `/teams/${team.id}/projects`, tok.ada, { name: 'Operations', key: 'OPS', color: '#4cb782' });
let sprint = await call('POST', `/projects/${eng.id}/sprints`, tok.ada);
const labels = {};
for (const [n, color] of [['api', '#6e79d6'], ['perf', '#f2994a'], ['auth', '#9b51e0'], ['docs', '#4cb782'],
    ['ux', '#eb5757'], ['infra', '#4ea7fc'], ['customer', '#f2c94c']]) {
    labels[n] = (await call('POST', `/teams/${team.id}/labels`, tok.ada, { name: n, color })).id;
}

const EPICS = ['Public API v2', 'Webhooks that never drop an event', 'Onboarding in under five minutes',
    'Audit log for every write', 'Faster cold starts', 'Accessible by default', 'Billing that explains itself',
    'Search that finds it first time'];
const epics = [];
for (const [i, title] of EPICS.entries()) {
    epics.push(await call('POST', `/projects/${eng.id}/issues`, tok.ada, {
        title, issue_type: 'epic', status: 'backlog', priority: pick(['high', 'medium', 'low']),
        assignee_id: id[pick(['ada', 'bob', 'alice'])],
        description: `The goal: ${title.toLowerCase()}. Work is filed underneath, ${i % 2 ? 'smallest first' : 'riskiest first'}.`,
    }));
}

const THING = ['the order export', 'session cookies', 'the import worker', 'webhook retries', 'cursor pagination',
    'the invoice page', 'rate limits', 'the search index', 'signing keys', 'the audit log', 'email digests',
    'the settings form', 'avatar uploads', 'the job queue', 'CSV downloads', 'the plan picker', 'team invitations',
    'the sidebar', 'date filters', 'the token refresh', 'schema migrations', 'the health check', 'saved views',
    'the trial banner', 'file previews'];
const SHAPE = [
    ['bug', (t) => `${cap(t)} ${pick(['time out', 'fail silently', 'lose the last row', 'show the wrong time zone', 'double up on retry'])} ${pick(['behind a proxy', 'after midnight UTC', 'on slow networks', 'for read-only members', 'when the cache is cold'])}`],
    ['feature', (t) => `Let people ${pick(['pause', 'rename', 'filter', 'share', 'undo changes to', 'export'])} ${t}`],
    ['task', (t) => `${pick(['Measure', 'Move', 'Split', 'Review', 'Document', 'Cover'])} ${t} ${pick(['before the next release', 'in the staging region', 'with the new client', 'end to end', 'and report back'])}`],
    ['tech_debt', (t) => `Remove the ${pick(['old', 'second', 'unused', 'hand-written'])} path through ${t}`],
    ['refactor', (t) => `One place that owns ${t}`],
    ['docs', (t) => `Explain ${t} in the ${pick(['handbook', 'API reference', 'quickstart'])}`],
    ['chore', (t) => `Upgrade the library behind ${t}`],
];
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const STATUS = [...Array(40).fill('backlog'), ...Array(15).fill('todo'), ...Array(2).fill('in_progress'),
    'in_review', ...Array(37).fill('done'), ...Array(5).fill('canceled')];
const WHO = [null, null, null, 'ada', 'bob', 'alice', 'wren', 'juniper', 'quill', 'moss', 'juniper', 'wren'];
const jobs = [];
for (let i = 0; i < N - EPICS.length - 24; i++) {
    const [type, say] = pick(SHAPE);
    const status = pick(STATUS);
    const who = ['in_progress', 'in_review', 'done'].includes(status) ? pick(WHO.slice(3)) : pick(WHO);
    jobs.push({
        by: pick(['ada', 'bob', 'alice', 'wren', 'juniper']),
        body: {
            title: say(pick(THING)), issue_type: type, status,
            priority: pick(['no_priority', 'no_priority', 'low', 'medium', 'medium', 'high', 'urgent']),
            estimate: pick([null, 1, 2, 3, 5, 8]),
            assignee_id: who ? id[who] : null,
            parent_id: rnd() < 0.6 ? pick(epics).id : null,
            sprint_id: rnd() < ({ in_progress: 0.15, in_review: 0.1, todo: 0.02 }[status] ?? 0) ? sprint.id : null,
            label_ids: rnd() < 0.45 ? [labels[pick(Object.keys(labels))]] : [],
            description: 'Seen twice this week. The details are in the thread below.\n\n- What happens now\n- What should happen\n- How we would notice if it came back',
        },
    });
}
await Promise.all(Array.from({ length: 8 }, async () => {
    for (let j = jobs.pop(); j; j = jobs.pop()) await call('POST', `/projects/${eng.id}/issues`, tok[j.by], j.body);
}));

// Close the sprint the bulk was charged to, and start one with a budget.
await call('PATCH', `/projects/${eng.id}`, tok.ada, { default_sprint_budget: 20 });
await call('POST', `/sprints/${sprint.id}/close`, tok.ada);
sprint = (await call('GET', `/projects/${eng.id}/sprints`, tok.ada)).find((x) => x.status === 'active');

// Ada has been through the old assignments: leave the newest three.
const old = await call('GET', `/inbox?team_id=${team.id}&limit=200`, tok.ada);
await Promise.all(old.slice(3).map((e) => call('POST', `/inbox/${e.id}/archive`, tok.ada)));

// Rituals after the bulk, so the done ones above did not need them.
const review = await call('POST', `/projects/${eng.id}/rituals`, tok.ada, {
    name: 'code-review', prompt: 'Have someone else read the change. Say what they found and what you did about it.',
    trigger: 'ticket_close', approval_mode: 'review', conditions: { estimate__gte: 3 },
});

const make = (by, body) => call('POST', `/projects/${eng.id}/issues`, tok[by], body);
const say = (by, issue, content) => call('POST', `/issues/${issue.id}/comments`, tok[by], { content });
const set = (by, issue, body) => call('PATCH', `/issues/${issue.id}`, tok[by], body);

// Points spent so far this sprint, by the people doing it.
for (const [title, who, estimate] of [['Retry webhooks with exponential backoff', 'juniper', 2], ['Name every error the API returns', 'wren', 2],
    ['Contrast audit for status colours', 'quill', 2], ['Close idle database connections', 'moss', 2], ['Show the plan on the invoice', 'bob', 2]]) {
    const i = await make('ada', { title, estimate, assignee_id: id[who], sprint_id: sprint.id, status: 'todo', priority: 'medium' });
    await set(who, i, { status: 'in_progress' });
    await set(who, i, { status: 'done' });
}

// Two pieces of finished work waiting on Ada's word.
const rotate = await make('ada', {
    title: 'Rotate signing keys without signing everyone out', estimate: 5, issue_type: 'feature', priority: 'high',
    parent_id: epics[0].id, sprint_id: sprint.id, assignee_id: id.juniper, label_ids: [labels.auth], status: 'todo',
    description: 'Signing keys rotate every 90 days, and today a rotation signs everyone out.\n\n- Accept tokens signed by the old **and** the new key for 24 hours\n- Stamp a `kid` on every token\n- Say so when the old key is still in use after the window',
});
await set('juniper', rotate, { status: 'in_progress' });
await say('juniper', rotate, 'Both keys are valid during the overlap; the old one stops verifying after 24 hours. Migration and tests are in.');
await say('bob', rotate, 'Can we log which key signed each token, so we can see when the old one goes quiet?');
await say('juniper', rotate, 'Added a `kid` to every token and a counter per key.');
await set('juniper', rotate, { status: 'in_review' });
await call('POST', `/rituals/${review.id}/attest-issue/${rotate.id}`, tok.juniper, {
    note: 'Wren read it and found two things:\n\n- the overlap ended at midnight, not after 24 hours: **fixed**, with a test\n- the old key stayed in memory after it expired: **fixed**\n\nNothing left open.',
});
const csv = await make('ada', {
    title: 'Stream large CSV exports instead of building them in memory', estimate: 3, issue_type: 'task', priority: 'medium',
    parent_id: epics[4].id, sprint_id: sprint.id, assignee_id: id.moss, label_ids: [labels.perf], status: 'todo',
    description: 'A 200 MB export takes the worker down. Stream it row by row.',
});
await set('moss', csv, { status: 'in_progress' });
await say('moss', csv, 'Exports now stream in chunks of 1,000 rows. Memory stays under 80 MB.');
await set('moss', csv, { status: 'in_review' });
await call('POST', `/rituals/${review.id}/attest-issue/${csv.id}`, tok.moss, { note: 'Read it over myself. Looks fine. I did not test an interrupted download.' });

// A question that comes with the ticket.
const dead = await make('juniper', {
    title: 'Keep failed webhook deliveries somewhere people can replay them', estimate: 5, issue_type: 'feature', priority: 'high',
    parent_id: epics[1].id, sprint_id: sprint.id, assignee_id: id.juniper, status: 'todo', label_ids: [labels.api],
    description: 'After five failed tries a delivery is dropped. Keep it for a while and let people send it again.',
});
await set('juniper', dead, { status: 'in_progress' });
await say('juniper', dead, 'How long should we keep a failed delivery: 7 days or 30? I would go with **7**: it covers a long weekend and keeps the table small. If you agree I will ship it today.');
await set('juniper', dead, { assignee_id: id.ada });
const mention = await make('alice', {
    title: 'Connect an agent in one step', estimate: 3, issue_type: 'feature', priority: 'high', parent_id: epics[2].id,
    assignee_id: id.alice, sprint_id: sprint.id, status: 'todo', label_ids: [labels.ux],
});
await set('alice', mention, { status: 'in_progress' });
await say('alice', mention, '@ada the new flow is on staging. Would you try it before Friday and tell me where you hesitate?');
const cookie = await make('wren', {
    title: 'Login cookie is missing SameSite', estimate: 1, issue_type: 'bug', priority: 'urgent', status: 'todo', label_ids: [labels.auth],
});
await say('wren', cookie, '@ada found this while reading the signing-key change. It is yours to place.');
await set('bob', cookie, { assignee_id: id.ada });
await call('POST', `/issues/${cookie.id}/relations`, tok.wren, { related_issue_id: dead.id, relation_type: 'blocks' });

// Ten new ones to go through.
for (const [title, by, type] of [['Import stops at the first blank line', 'wren', 'bug'], ['Dark mode for the status page', 'alice', 'feature'],
    ['Webhook secrets are shown in full', 'juniper', 'bug'], ['Retire the v1 orders endpoint', 'bob', 'task'],
    ['Invitations expire without telling anyone', 'quill', 'bug'], ['Cache the plan lookup', 'moss', 'task'],
    ['Explain idempotency keys with an example', 'quill', 'docs'], ['Search ignores accents', 'wren', 'bug'],
    ['Let a team pick its week start', 'alice', 'feature'], ['Nightly backup overlaps the digest job', 'moss', 'bug']]) {
    await make(by, { title, issue_type: type, status: 'backlog', description: `Filed while working on something else.\n\n${title}.` });
}
for (const title of ['Renew the wildcard certificate', 'Write the on-call handover', 'Move logs to the cheaper tier']) {
    await call('POST', `/projects/${ops.id}/issues`, tok.bob, { title, status: 'todo' });
}
// A project whose agents went their own way, and one of them has gone quiet.
const theirs = await call('POST', `/projects/${ops.id}/issues`, tok.quill, { title: 'Tidier logs everywhere', issue_type: 'epic', status: 'backlog' });
for (const title of ['Sort the log fields by name', 'One date format in every log line', 'Rename the log buckets', 'Colours in the local log viewer']) {
    const i = await call('POST', `/projects/${ops.id}/issues`, tok.quill, { title, status: 'todo', parent_id: theirs.id, assignee_id: id.quill });
    await set('quill', i, { status: 'in_progress' });
    await set('quill', i, { status: 'done' });
}
await set('quill', await call('POST', `/projects/${ops.id}/issues`, tok.bob, { title: 'Alert before the disk is full', status: 'todo', assignee_id: id.quill }), { status: 'in_progress' });
process.stdout.write(JSON.stringify({ team: team.id, project: eng.id, rotate: rotate.identifier, csv: csv.identifier, dead: dead.identifier, cookie: cookie.identifier, tok }) + '\n');
