/**
 * Surface by surface, an agent is drawn as an agent and a person as a
 * person (CHT-1429). Each case renders a real screen's markup with one
 * agent and one person and checks the marks principal.js gives them.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import * as assigneesModule from './assignees.js';
import { buildAssignees, resetAssignees, getAssigneeById } from './assignees.js';
import { describeCreatedIssue, describeDeletedIssue } from './ws-handlers.js';
import { renderStateRows } from './issue-fields.js';
import { renderBoardCard } from './board.js';
import { renderIssueRow } from './issue-list.js';
import { renderAttestation } from './ticket-gate.js';
import { renderTimeline } from './ticket-body.js';

const ada = { user_id: 'u1', user_name: 'Ada', user_email: 'ada@example.com', role: 'member' };
const bot = { id: 'a1', name: 'Builder', is_agent: true, parent_user_id: 'u1', parent_user_name: 'Ada' };
const agentSummary = { id: 'a1', name: 'Builder', is_agent: true, owner_id: 'u1', owner_name: 'Ada', kind: 'assistant' };
const personSummary = { id: 'u1', name: 'Ada', is_agent: false, owner_id: null, owner_name: null, kind: null };

const issue = (assignee_id) => ({
    id: 'i1', identifier: 'ENG-1', title: 'T', status: 'todo', priority: 'medium', issue_type: 'task',
    assignee_id, project_id: 'p1', labels: [], created_at: '2026-01-01T00:00:00Z',
});

function dom(html) {
    const el = document.createElement('div');
    el.innerHTML = html;
    return el;
}

beforeEach(() => {
    resetAssignees();
    buildAssignees(() => [ada], () => [bot]);
});

describe('each surface marks an agent and only an agent (CHT-1429)', () => {
    it('issue detail: the assignee row', () => {
        const a = dom(renderStateRows(issue('a1'), 'd'));
        expect(a.querySelector('.principal-agent')).not.toBeNull();
        expect(a.querySelector('.badge-agent')).not.toBeNull();
        const p = dom(renderStateRows(issue('u1'), 'd'));
        expect(p.querySelector('.principal-agent, .badge-agent')).toBeNull();
    });

    it('board card: the assignee avatar', () => {
        const a = dom(renderBoardCard(issue('a1')));
        expect(a.querySelector('.kanban-card-assignee .principal-agent')).not.toBeNull();
        expect(a.querySelector('.kanban-card-assignee').getAttribute('title')).toBe('Builder (agent)');
        const p = dom(renderBoardCard(issue('u1')));
        expect(p.querySelector('.principal-agent')).toBeNull();
        expect(p.querySelector('.kanban-card-assignee').getAttribute('title')).toBe('Ada');
    });

    it('issue list: the assignee button', () => {
        const a = dom(renderIssueRow(issue('a1')));
        expect(a.querySelector('.assignee-btn .principal-agent')).not.toBeNull();
        expect(dom(renderIssueRow(issue('u1'))).querySelector('.principal-agent')).toBeNull();
    });

    it('ritual gate: who attested', () => {
        const att = (attester, name) => ({ attestation: { attester, attested_by_name: name, attested_at: '2026-01-01T00:00:00Z', note: null } });
        expect(dom(renderAttestation(att(agentSummary, 'Builder'))).querySelector('.badge-agent')).not.toBeNull();
        expect(dom(renderAttestation(att(personSummary, 'Ada'))).querySelector('.badge-agent')).toBeNull();
    });

    it('issue timeline: a comment\'s avatar', () => {
        const comment = (author, author_name) => ({ id: 'c1', issue_id: 'i1', author_id: author.id, author_name, author, content: 'hi', created_at: '2026-01-01T00:00:00Z' });
        const fmt = { formatTimeAgo: () => 'now' };
        const a = dom(renderTimeline({ comments: [comment(agentSummary, 'Builder')], activities: [], issueId: 'i1' }, fmt));
        expect(a.querySelector('.comment-avatar').classList.contains('principal-agent')).toBe(true);
        const p = dom(renderTimeline({ comments: [comment(personSummary, 'Ada')], activities: [], issueId: 'i1' }, fmt));
        expect(p.querySelector('.comment-avatar').classList.contains('principal-agent')).toBe(false);
    });

    it('an agent that is a team member is an agent, from its member row', () => {
        resetAssignees();
        buildAssignees(() => [ada, { user_id: 'a2', user_name: 'Helper', user: { ...agentSummary, id: 'a2', name: 'Helper' } }], () => []);
        expect(getAssigneeById('a2').is_agent).toBe(true);
        expect(getAssigneeById('a2').parent_user_name).toBe('Ada');
        expect(dom(renderStateRows(issue('a2'), 'd')).querySelector('.principal-agent')).not.toBeNull();
        expect(getAssigneeById('u1').is_agent).toBe(false);
    });

    it('live toast: who created an issue', () => {
        const lines = describeCreatedIssue({ identifier: 'ENG-2', title: 'T', creator_id: 'a1', creator_name: 'Builder', creator: agentSummary });
        expect(lines[0]).toContain('Builder (agent) created ENG-2');
    });

    it('live toast: who deleted an issue, known only by id, is looked up', () => {
        expect(describeDeletedIssue({ identifier: 'ENG-3', deleted_by_id: 'a1', deleted_by_name: 'Builder' })[0])
            .toBe('Builder (agent) deleted ENG-3');
    });

    it('an agent that also holds a membership is listed once, as its agent row', () => {
        resetAssignees();
        buildAssignees(() => [ada, { user_id: 'a1', user_name: 'Builder', user: agentSummary }], () => [bot]);
        const { getAssigneeOptionList } = assigneesModule;
        expect(getAssigneeOptionList().filter(o => o.assignee.id === 'a1')).toHaveLength(1);
        expect(getAssigneeById('a1').parent_user_id).toBe('u1');
    });
});
