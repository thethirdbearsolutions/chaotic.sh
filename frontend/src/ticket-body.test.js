/**
 * Tests for ticket-body.js (CHT-2021): related work, one timeline, meta line.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('./rich-text.js', () => ({
    renderCommentContent: vi.fn((s) => `<p>${String(s).replace(/</g, '&lt;')}</p>`),
}));
vi.mock('./issue-list.js', () => ({
    getStatusIcon: vi.fn(() => '<i class="status-icon"></i>'),
}));

import { renderRelatedWork, renderTimeline, foldRuns } from './ticket-body.js';

const issue = { id: 'i1', project_id: 'p1', status: 'in_progress', priority: 'high', issue_type: 'bug', estimate: 3 };
const dom = (html) => {
    const el = document.createElement('div');
    el.innerHTML = html;
    return el;
};
const fmt = {
    formatText: (a) => `did ${a.activity_type}`,
    formatActor: (a) => a.user_name || 'Unknown',
};

describe('renderRelatedWork', () => {
    it('lists sub-issues and relations together, blockers first, kind on the right', () => {
        const el = dom(renderRelatedWork(issue,
            [{ id: 's1', identifier: 'CHT-2', title: 'Child', status: 'todo', estimate: 2 }],
            [
                { id: 'r1', relation_type: 'relates_to', related_issue_id: 'x1', related_issue_identifier: 'CHT-3', related_issue_title: 'Kin' },
                { id: 'r2', relation_type: 'blocks', direction: 'incoming', related_issue_id: 'x2', related_issue_identifier: 'CHT-4', related_issue_title: 'Blocker' },
                { id: 'r3', relation_type: 'blocks', direction: 'outgoing', related_issue_id: 'x3', related_issue_identifier: 'CHT-5', related_issue_title: 'Waiter' },
            ]));
        const kinds = [...el.querySelectorAll('.related-kind')].map(k => k.textContent);
        expect(kinds).toEqual(['Blocked by', 'Sub-issue · 2 pts', 'Blocks', 'Related']);
        expect(el.querySelectorAll('.related-link')[0].dataset.issueId).toBe('x2');
        // Identifier and title are one link.
        expect(el.querySelector('.related-link .related-title').textContent).toBe('Blocker');
        // Only relations can be removed here; a sub-issue is re-parented from itself.
        expect(el.querySelectorAll('[data-action="remove-relation"]').length).toBe(3);
        expect(el.querySelector('[data-action="remove-relation"]').dataset.relationId).toBe('r2');
        // One Add.
        expect(el.querySelectorAll('.related-add').length).toBe(1);
    });

    it('lists linked documents last, escaped, with their real path (CHT-2121)', () => {
        const el = dom(renderRelatedWork(issue,
            [{ id: 's1', identifier: 'CHT-2', title: 'Child', status: 'todo' }], [],
            { documents: [{ id: 'd 1', title: '<img src=x onerror=alert(1)>' }, { id: 'd2', title: '' }] }));
        const kinds = [...el.querySelectorAll('.related-kind')].map(k => k.textContent);
        expect(kinds).toEqual(['Sub-issue', 'Document', 'Document']);
        const docs = el.querySelectorAll('[data-action="open-linked-document"]');
        expect(docs[0].getAttribute('href')).toBe('/document/d%201');
        expect(docs[0].dataset.documentId).toBe('d 1');
        expect(el.querySelector('.related-list img')).toBeNull();
        expect(docs[1].textContent).toBe('Untitled');
        // A document is unlinked from the document, not from here.
        expect(el.querySelectorAll('[data-action="remove-relation"]').length).toBe(0);
    });

    it('says so when linked documents could not be loaded (CHT-2121)', () => {
        expect(dom(renderRelatedWork(issue, [], [], { documents: null })).querySelector('.related-note').textContent)
            .toMatch(/could not be loaded/);
        expect(dom(renderRelatedWork(issue, [], [], { documents: [] })).querySelector('.related-note')).toBeNull();
    });

    it('is a heading and an Add when there is nothing', () => {
        const el = dom(renderRelatedWork(issue, [], []));
        expect(el.querySelector('.related-list')).toBeNull();
        expect(el.querySelector('[data-action="show-create-sub-issue-modal"]').dataset.projectId).toBe('p1');
    });

    it('escapes titles and identifiers', () => {
        const el = dom(renderRelatedWork(issue, [{ id: 's', identifier: '<b>X</b>', title: '<img src=x onerror=alert(1)>', status: 'todo' }], []));
        expect(el.querySelector('img')).toBeNull();
        expect(el.querySelector('.related-id b')).toBeNull();
    });

    it('labels duplicates and uses the project\'s estimate labels', () => {
        const el = dom(renderRelatedWork(issue,
            [{ id: 's1', identifier: 'CHT-2', title: 'Child', status: 'todo', estimate: 3 }],
            [{ id: 'r1', relation_type: 'duplicates', direction: 'outgoing', related_issue_id: 'x', related_issue_identifier: 'CHT-9', related_issue_title: 'Same' }],
            { formatEstimate: (v) => (v === 3 ? 'M' : String(v)) }));
        const kinds = [...el.querySelectorAll('.related-kind')].map(k => k.textContent);
        expect(kinds).toEqual(['Sub-issue · M', 'Duplicates']);
    });
});

describe('renderTimeline', () => {
    const comment = { id: 'c1', author_name: 'Sam', content: 'Looks right', created_at: '2026-11-04T10:00:00Z' };
    const created = { activity_type: 'created', user_name: 'Sam', created_at: '2026-11-04T09:00:00Z' };
    const commented = { activity_type: 'commented', user_name: 'Sam', new_value: 'Looks right', created_at: '2026-11-04T10:00:00Z' };
    const attestedOld = { activity_type: 'ritual_attested', field_name: 'tests-pass', new_value: 'first try', user_name: 'agent', created_at: '2026-11-04T08:00:00Z' };
    const rejected = { activity_type: 'ritual_rejected', field_name: 'tests-pass', new_value: 'Paste the log', user_name: 'Sam', created_at: '2026-11-04T08:30:00Z' };
    const attestedNew = { activity_type: 'ritual_attested', field_name: 'tests-pass', new_value: 'All green', user_name: 'agent', created_at: '2026-11-04T11:00:00Z' };
    const attestedDone = { activity_type: 'ritual_attested', field_name: 'changelog', new_value: 'Added a line', user_name: 'agent', created_at: '2026-11-04T07:00:00Z' };
    const ritualStatus = {
        pending_rituals: [{ name: 'tests-pass', attestation: { approved_at: null } }],
        completed_rituals: [{ name: 'changelog', attestation: { approved_at: '2026-11-04T07:00:00Z' } }],
    };

    it('escapes the letter avatar of a comment author whose name starts with < (CHT-2005)', () => {
        const el = dom(renderTimeline({ comments: [{ ...comment, author_name: '<b>Bob' }], activities: [], ritualStatus: null, issueId: 'i1' }, fmt));
        const avatar = el.querySelector('.comment-avatar');
        expect(avatar.textContent).toBe('<');
        expect(avatar.querySelector('b')).toBeNull();
    });

    it('merges comments and activity in time order, without repeating comments', () => {
        const el = dom(renderTimeline({ comments: [comment], activities: [created, commented], ritualStatus: null, issueId: 'i1' }, fmt));
        const items = el.querySelectorAll('.timeline > li');
        expect(items.length).toBe(2);
        expect(items[0].classList.contains('timeline-event')).toBe(true);
        expect(items[1].classList.contains('timeline-comment')).toBe(true);
        expect(el.querySelector('h3').textContent).toBe('Activity · 1 comment');
    });

    it('links the attestation still waiting for review up to the gate instead of repeating its note', () => {
        const el = dom(renderTimeline({ comments: [], activities: [attestedNew, attestedOld, rejected, attestedDone], ritualStatus, gateRitualName: 'tests-pass', issueId: 'i1' }, fmt));
        const events = [...el.querySelectorAll('.timeline-event')];
        expect(events.map(e => e.querySelector('.timeline-text').textContent)).toEqual([
            'Attested changelog', 'Attested tests-pass', 'Sent back tests-pass', 'Attested tests-pass',
        ]);
        const [done, old, back, current] = events;
        expect(current.querySelector('[data-action="scroll-to-ticket-gate"]')).not.toBeNull();
        expect(current.textContent).not.toContain('All green');
        // Earlier and finished attestations keep their note, folded.
        expect(old.querySelector('.timeline-note summary').textContent).toBe('Note');
        expect(old.querySelector('.timeline-note').textContent).toContain('first try');
        expect(done.querySelector('.timeline-note').textContent).toContain('Added a line');
        expect(back.classList.contains('sent-back')).toBe(true);
        expect(back.querySelector('.timeline-note[open]').textContent).toContain('Paste the log');
    });

    it('keeps the note of a second ritual waiting for review that the gate does not show (review I2)', () => {
        const other = { activity_type: 'ritual_attested', field_name: 'docs-review', new_value: 'Docs updated', user_name: 'agent', created_at: '2026-11-04T11:30:00Z' };
        const status = { pending_rituals: [
            { name: 'tests-pass', attestation: { approved_at: null } },
            { name: 'docs-review', attestation: { approved_at: null } },
        ], completed_rituals: [] };
        const el = dom(renderTimeline({ activities: [other, attestedNew], ritualStatus: status, gateRitualName: 'tests-pass', issueId: 'i1' }, fmt));
        const [first, second] = el.querySelectorAll('.timeline-event');
        expect(first.querySelector('[data-action="scroll-to-ticket-gate"]')).not.toBeNull();
        expect(second.querySelector('[data-action="scroll-to-ticket-gate"]')).toBeNull();
        expect(second.textContent).toContain('waiting for review');
        expect(second.querySelector('.timeline-note').textContent).toContain('Docs updated');
    });

    it('shows an approval\'s note in the open and unfolded; a plain approval folds (CHT-2359)', () => {
        const approval = (at, note) => ({ activity_type: 'ritual_approved', field_name: note, new_value: 'tests-pass', user_name: 'Sam', created_at: at });
        const el = dom(renderTimeline({ activities: [
            approval('2026-11-04T12:00:00Z', 'Option B <b>x</b>'),
            approval('2026-11-04T11:30:00Z', null), attestedDone,
        ], ritualStatus: null, issueId: 'i1' }, fmt));
        const items = el.querySelectorAll('.timeline:not(.timeline-run-list) > li');
        expect(items.length).toBe(2);
        expect(items[0].querySelector('summary').textContent).toBe('2 updates');
        expect(items[1].querySelector('.timeline-note[open]').textContent).toContain('Option B');
        expect(items[1].querySelector('.timeline-note b')).toBeNull();
    });

    it('rebuilds an approval note the activity page left out, once (CHT-2359)', () => {
        const status = { pending_rituals: [], completed_rituals: [
            { name: 'tests-pass', attestation: { note: 'n', attested_at: '2026-11-01T00:00:00Z', approved_at: '2026-11-02T00:00:00Z', approved_by_name: 'Sam', approval_note: 'Option B' } },
        ] };
        const logged = { activity_type: 'ritual_approved', field_name: 'Option B', new_value: 'tests-pass', user_name: 'Sam', created_at: '2026-11-02T00:00:00Z' };
        const beforeRename = { ...logged, new_value: 'old-name' };
        for (const activities of [[created], [created, logged], [created, beforeRename]]) {
            const el = dom(renderTimeline({ activities, ritualStatus: status, issueId: 'i1' }, fmt));
            expect([...el.querySelectorAll('.timeline-note[open]')].map(n => n.textContent)).toEqual(['NoteOption B']);
        }
    });

    it('says once that nobody looked, or that the approver was deleted (CHT-2663)', () => {
        for (const [name, note] of [['Nobody', 'Nobody else looked at this: the ticket has no owner.'], ['Deleted user', 'Option B']]) {
            const status = { pending_rituals: [], completed_rituals: [
                { name: 'seen', attestation: { note: 'n', attested_at: '2026-11-01T00:00:00Z', approved_at: '2026-11-02T00:00:00Z', approved_by: null, approved_by_name: null, approval_note: note } },
            ] };
            const logged = { activity_type: 'ritual_approved', field_name: note, new_value: 'seen', user_id: null, user_name: name, created_at: '2026-11-02T00:00:00Z' };
            for (const activities of [[created], [created, logged]]) {
                const el = dom(renderTimeline({ activities, ritualStatus: status, issueId: 'i1' }, fmt));
                const said = [...el.querySelectorAll('.timeline-event')].filter(e => e.querySelector('.timeline-note[open]'));
                expect(said).toHaveLength(1);
                expect(said[0].querySelector('.timeline-meta').textContent).toContain(`· ${name} ·`);
            }
        }
    });

    it('shows both of two approvals with the same note, whichever the history has', () => {
        const note = 'Nobody else looked at this: the ticket has no owner.';
        const status = { pending_rituals: [], completed_rituals: ['a', 'b'].map(name => (
            { name, attestation: { note: 'n', attested_at: '2026-11-01T00:00:00Z', approved_at: '2026-11-02T00:00:00Z', approved_by: null, approval_note: note } })) };
        const line = (name) => ({ activity_type: 'ritual_approved', field_name: note, new_value: name, user_name: 'Nobody', created_at: '2026-11-02T00:00:00Z' });
        const shown = (...has) => [...dom(renderTimeline({ activities: [created, ...has.map(line)], ritualStatus: status, issueId: 'i1' }, { ...fmt, formatText: a => a.new_value }))
            .querySelectorAll('.timeline-event')].filter(e => e.querySelector('.timeline-note[open]')).map(e => e.querySelector('.timeline-text').textContent).sort();
        for (const has of [[], ['a'], ['b'], ['a', 'b']]) expect(shown(...has)).toEqual(['a', 'b']);
        expect(shown('b', 'before a rename')).toEqual(['b', 'before a rename']);
    });

    it('rebuilds an attestation the activity page left out, so its note is not lost (review I1)', () => {
        const status = { pending_rituals: [], completed_rituals: [
            { name: 'changelog', attestation: { attested_by_name: 'agent', attested_at: '2026-11-01T00:00:00Z', approved_at: '2026-11-01T00:00:00Z', note: 'Old note' } },
        ] };
        const el = dom(renderTimeline({ activities: [created], ritualStatus: status, activitiesTruncated: true, issueId: 'i1' }, fmt));
        const events = el.querySelectorAll('.timeline-event');
        expect(events.length).toBe(2);
        expect(events[0].textContent).toContain('Attested changelog');
        expect(events[0].querySelector('.timeline-note').textContent).toContain('Old note');
        expect(el.querySelector('.timeline-truncated').textContent).toBe('Older activity is not shown.');
    });

    it('shows no agent chip on comments or event lines, and keeps whose agent it is on hover (CHT-2026)', () => {
        const agent = { id: 'a9', name: 'Builder', is_agent: true, kind: 'session', owner_id: 'u1', owner_name: 'Ada', registered_by_name: 'Ada' };
        const el = dom(renderTimeline({
            comments: [{ ...comment, author_name: 'Builder', author: agent }],
            activities: [{ ...created, user: agent }],
            issueId: 'i1',
        }, fmt));
        expect(el.querySelector('.badge')).toBeNull();
        expect(el.textContent).not.toContain('agent');
        expect(el.textContent).not.toContain('Ada');
        expect(el.querySelector('.comment-author').getAttribute('title')).toBe('AI session identity of Ada');
        // The avatar carries the difference instead (CHT-1429).
        expect(el.querySelector('.comment-avatar').classList.contains('principal-agent')).toBe(true);
    });

    it('says when comments failed to load, and when there is nothing yet', () => {
        let el = dom(renderTimeline({ comments: [], activities: [], commentsLoadFailed: true, issueId: 'i1' }, fmt));
        expect(el.querySelector('[data-action="retry-issue-comments"]').dataset.issueId).toBe('i1');
        expect(el.querySelector('.comments-empty')).toBeNull();
        el = dom(renderTimeline({ comments: [], activities: [], issueId: 'i1' }, fmt));
        expect(el.querySelector('.comments-empty').textContent).toBe('No comments yet');
    });

    it('escapes names, ritual names and send-back reasons', () => {
        const evil = '<img src=x onerror=alert(1)>';
        const el = dom(renderTimeline({
            comments: [{ ...comment, author_name: evil }],
            activities: [{ ...rejected, field_name: evil, new_value: evil, user_name: evil }],
            issueId: 'i1',
        }, fmt));
        expect(el.querySelector('img')).toBeNull();
    });
});

describe('renderTimeline with older comments left out (CHT-2388)', () => {
    const comments = [{ id: 'c', author_name: 'Bob', content: 'hello', created_at: '2026-01-10T00:00:00Z' }];
    const at = (day, field_name) => ({ activity_type: 'ritual_rejected', field_name, user_name: 'Ada', created_at: `2026-01-${day}T00:00:00Z` });
    const draw = (extra) => dom(renderTimeline({ comments, activities: [at('12', 'later'), at('05', 'before')], issueId: 'i1', ...extra }, fmt));

    it('starts at the first comment shown, with a way to earlier ones', () => {
        // The activity loaded reaches past the first comment: no gap to tell of.
        const el = draw({ moreComments: true, activitiesTruncated: true });
        expect(el.querySelector('.timeline').textContent).toContain('later');
        expect(el.querySelector('.timeline').textContent).not.toContain('before');
        expect(el.querySelector('.timeline-earlier').textContent).toBe('Show earlier comments');
        expect(el.querySelector('.timeline-truncated')).toBeNull();
    });

    it('says so when the activity loaded stops short of the first comment', () => {
        const el = draw({ moreComments: true, activitiesTruncated: true, activities: [at('12', 'later')] });
        expect(el.querySelector('.timeline-truncated')).not.toBeNull();
    });

    it('keeps an attestation still waiting for review, however old', () => {
        const el = draw({ moreComments: true, activities: [], ritualStatus: { pending_rituals: [
            { name: 'pr-review', attestation: { note: 'Please look', attested_by_name: 'Ada', attested_at: '2026-01-02T00:00:00Z' } },
        ], completed_rituals: [] } });
        expect(el.querySelector('.timeline').textContent).toContain('Please look');
    });

    it('shows everything when it has every comment', () => {
        const el = draw();
        expect(el.querySelector('.timeline').textContent).toContain('before');
        expect(el.querySelector('.timeline-earlier')).toBeNull();
    });
});

describe('foldRuns (CHT-2093)', () => {
    const ev = n => ({ html: `<li class="timeline-event">e${n}</li>`, fold: true });
    const c = n => ({ html: `<li class="comment">c${n}</li>`, fold: false });

    it('folds a run of two or more events into one "N updates" item', () => {
        const el = dom(`<ol>${foldRuns([ev(1), ev(2), ev(3), c(1)])}</ol>`);
        const run = el.querySelector('.timeline-run');
        expect(run.querySelector('summary').textContent).toBe('3 updates');
        expect(run.querySelectorAll('.timeline-event').length).toBe(3);
        expect(el.querySelector('ol').lastElementChild.textContent).toBe('c1');
    });

    it('leaves a single event, and an unfoldable one breaks the run', () => {
        const keep = { html: '<li class="timeline-event keep">k</li>', fold: false };
        const el = dom(`<ol>${foldRuns([ev(1), c(1), ev(2), keep, ev(3)])}</ol>`);
        expect(el.querySelector('.timeline-run')).toBeNull();
        expect(el.querySelectorAll('.timeline-event').length).toBe(4);
    });
});
