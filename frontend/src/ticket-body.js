/**
 * Ticket body (CHT-2021): the parts of the ticket detail screen below the
 * ritual gate, rendered as one quiet page rather than a stack of boxed
 * sections.
 *
 * - Related work: sub-issues, relations and linked documents in one list,
 *   with each row's kind on the right and a single "+ Add". When there is
 *   none it is a heading and that button, not an empty state. Linked
 *   documents had no place on the page at all until CHT-2121.
 * - Timeline: comments and activity in one stream, oldest first. Comments
 *   keep their full body; everything else is one line. An attestation is
 *   an event, not a second copy of its note: the one still waiting for
 *   review links up to the gate, which already shows it, and a finished
 *   one keeps its note behind "Note".
 * - Runs of two or more events between comments fold into one quiet
 *   "N updates" line (CHT-2093). The attestation waiting for review
 *   stays out of the fold, since it links up to the gate.
 *
 * Pure render functions; issue-detail-view.js owns the data and wiring.
 */

import { renderPrincipal, principalInitial, principalTitle } from './principal.js';
import { escapeHtml, escapeAttr, formatTimeAgo } from './utils.js';
import { getStatusIcon } from './issue-list.js';
import { renderCommentContent } from './rich-text.js';

const ICON = {
    doc: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    remove: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
};

// The identifier and title are one link, so either opens the issue.
const issueLink = (id, identifier, title) =>
    `<a href="/issue/${encodeURIComponent(identifier)}" class="related-link" data-action="navigate-issue" data-issue-id="${escapeAttr(id)}" data-identifier="${escapeAttr(identifier)}"><span class="related-id">${escapeHtml(identifier)}</span><span class="related-title">${escapeHtml(title)}</span></a>`;

/** How a relation reads from this ticket's side. */
function relationKind(rel) {
    if (rel.relation_type === 'blocked_by' || (rel.relation_type === 'blocks' && rel.direction === 'incoming')) return 'Blocked by';
    if (rel.relation_type === 'blocks') return 'Blocks';
    if (rel.relation_type === 'duplicates') return rel.direction === 'incoming' ? 'Duplicated by' : 'Duplicates';
    return 'Related';
}

const KIND_ORDER = { 'Blocked by': 0, 'Sub-issue': 1, 'Blocks': 2, 'Duplicates': 3, 'Duplicated by': 3, 'Related': 4, 'Document': 5 };

// A plain click opens the document in the app; a modified click is left to
// the browser, so the href must be the document's real path.
const documentLink = (doc) =>
    `<a href="/document/${encodeURIComponent(doc.id)}" class="related-link" data-action="open-linked-document" data-document-id="${escapeAttr(doc.id)}"><span class="related-title">${escapeHtml(doc.title || 'Untitled')}</span></a>`;

/**
 * Sub-issues, relations and linked documents as one list.
 * @param {Object} issue
 * @param {Array} subIssues
 * @param {Array} relations
 * @param {Object} [options]
 * @param {Array|null} [options.documents] - documents linked to the issue;
 *   null when their list could not be loaded
 */
export function renderRelatedWork(issue, subIssues = [], relations = [], { formatEstimate = null, documents = [] } = {}) {
    const estimate = (s) => (s.estimate == null ? ''
        : ` · ${escapeHtml(formatEstimate ? formatEstimate(s.estimate, s.project_id || issue.project_id) : `${s.estimate} pts`)}`);
    const rows = [
        ...(subIssues || []).map(s => ({
            kind: 'Sub-issue',
            html: `
                <li class="related-row">
                    <span class="related-status">${getStatusIcon(s.status)}</span>
                    ${issueLink(s.id, s.identifier, s.title)}
                    <span class="related-kind">Sub-issue${estimate(s)}</span>
                </li>`,
        })),
        ...(relations || []).map(rel => {
            const kind = relationKind(rel);
            return {
                kind,
                html: `
                <li class="related-row">
                    <span class="related-status">${getStatusIcon(rel.related_issue_status)}</span>
                    ${issueLink(rel.related_issue_id, rel.related_issue_identifier, rel.related_issue_title)}
                    <span class="related-kind${kind === 'Blocked by' ? ' blocked' : ''}">${kind}</span>
                    <button type="button" class="related-remove" data-action="remove-relation" data-issue-id="${escapeAttr(issue.id)}" data-relation-id="${escapeAttr(rel.id)}" title="Remove link" aria-label="Remove link to ${escapeAttr(rel.related_issue_identifier)}">${ICON.remove}</button>
                </li>`,
            };
        }),
        ...(documents || []).map(doc => ({
            kind: 'Document',
            html: `
                <li class="related-row">
                    <span class="related-status">${ICON.doc}</span>
                    ${documentLink(doc)}
                    <span class="related-kind">Document</span>
                </li>`,
        })),
    ].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);

    return `
        <section class="related-work" aria-label="Related work">
            <div class="related-head">
                <h3>Related work</h3>
                <details class="related-add">
                    <summary class="ticket-gate-text-btn">+ Add</summary>
                    <div class="related-add-menu">
                        <button type="button" data-action="show-create-sub-issue-modal" data-issue-id="${escapeAttr(issue.id)}" data-project-id="${escapeAttr(issue.project_id)}">Sub-issue</button>
                        <button type="button" data-action="show-add-relation-modal" data-issue-id="${escapeAttr(issue.id)}">Link an issue</button>
                    </div>
                </details>
            </div>
            ${rows.length ? `<ul class="related-list">${rows.map(r => r.html).join('')}</ul>` : ''}
            ${documents === null ? '<p class="related-note">Linked documents could not be loaded.</p>' : ''}
        </section>`;
}

// No agent/session chip on the timeline (CHT-2026): an agent's avatar is
// square instead, and whose agent it is stays on hover (CHT-1429).
function renderComment(comment) {
    const face = principalInitial(comment.author, { name: comment.author_name });
    return `
        <li class="comment timeline-comment">
            <div class="comment-avatar${face.cls}"${face.title}>${face.initial}</div>
            <div class="comment-body">
                <div class="comment-header">
                    ${renderPrincipal(comment.author, { name: comment.author_name, fallback: 'User', nameClass: 'comment-author', badge: false, avatarElsewhere: true })}
                    <span class="comment-date">${escapeHtml(formatTimeAgo(comment.created_at))}</span>
                </div>
                <div class="comment-content markdown-body">${renderCommentContent(comment.content).trim()}</div>
            </div>
        </li>`;
}

// A note or reason, folded; `comment-content` so it can be quoted like a comment.
const folded = (label, text, open = false) =>
    `<details class="timeline-note"${open ? ' open' : ''}><summary>${label}</summary><div class="markdown-body comment-content">${renderCommentContent(text).trim()}</div></details>`;

const approvalNote = (a) => (a.activity_type === 'ritual_approved' && a.field_name) || '';

function renderEvent(activity, { formatText, formatActor, gateShowsIt, awaitingReview }) {
    let text;
    let inline = '';
    let below = '';
    if (activity.activity_type === 'ritual_attested') {
        text = `Attested <b>${escapeHtml(activity.field_name || 'a ritual')}</b>`;
        if (gateShowsIt) {
            // The gate above shows this note; link to it rather than repeat it.
            inline = ' · <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">waiting for review ↑</button>';
        } else {
            if (awaitingReview) inline = ' · waiting for review';
            if (activity.new_value) below = folded('Note', activity.new_value);
        }
    } else if (activity.activity_type === 'ritual_rejected') {
        text = `Sent back <b>${escapeHtml(activity.field_name || 'a ritual')}</b>`;
        if (activity.new_value) below = folded('Reason', activity.new_value, true);
    } else {
        text = formatText(activity);
        // The approver's note is in field_name (CHT-2359): the ritual's name
        // is in new_value. Open, like a send-back's reason.
        if (approvalNote(activity)) below = folded('Note', approvalNote(activity), true);
    }
    return `
        <li class="timeline-event${activity.activity_type === 'ritual_rejected' ? ' sent-back' : ''}">
            <span class="timeline-dot" aria-hidden="true"></span>
            <div class="timeline-event-body">
                <span class="timeline-text">${text}</span>${inline}
                <span class="timeline-meta">· <span${activity.user?.is_agent ? ` title="${escapeAttr(principalTitle(activity.user))}"` : ''}>${escapeHtml(formatActor(activity))}</span> · ${escapeHtml(formatTimeAgo(activity.created_at))}</span>
                ${below}
            </div>
        </li>`;
}

/** An approval's note the activity list does not carry, for the same reason. */
function approvalNotesMissingFrom(activities, ritualStatus) {
    // By who said what: a rename changes the ritual's name, so that only
    // decides between two with the same note.
    const key = (note, name) => `${name || ''}\n${note}`;
    // Named as the server names them in the history (CHT-2663).
    const approver = (a) => a.approved_by_name
        || (a.approved_by ? null : a.approval_note.startsWith('Nobody else looked at this: ') ? 'Nobody' : 'Deleted user');
    const logged = (activities || []).filter(approvalNote).map(a => ({ said: key(approvalNote(a), a.user_name), ritual: a.new_value }));
    // Whether a line of the history is this approval; each line is one only.
    const take = (r, sameName) => {
        const said = key(r.attestation.approval_note, approver(r.attestation));
        const at = logged.findIndex(l => l.said === said && (!sameName || l.ritual === r.name));
        return at >= 0 && logged.splice(at, 1).length > 0;
    };
    return ((ritualStatus && ritualStatus.completed_rituals) || [])
        .filter(r => r.attestation && r.attestation.approval_note)
        .filter(r => !take(r, true))
        .filter(r => !take(r, false))
        .map(r => ({
            activity_type: 'ritual_approved',
            field_name: r.attestation.approval_note,
            new_value: r.name,
            user_name: approver(r.attestation),
            user: r.attestation.approver || null,
            created_at: r.attestation.approved_at,
        }));
}

/**
 * An attestation the activity list does not carry (it is the newest page
 * only), rebuilt from the ritual itself so its note is never lost.
 */
function attestationsMissingFrom(activities, ritualStatus) {
    const logged = new Set((activities || [])
        .filter(a => a.activity_type === 'ritual_attested')
        .map(a => a.field_name));
    const rituals = [
        ...((ritualStatus && ritualStatus.pending_rituals) || []),
        ...((ritualStatus && ritualStatus.completed_rituals) || []),
    ];
    return rituals
        .filter(r => r.attestation && !logged.has(r.name))
        .map(r => ({
            activity_type: 'ritual_attested',
            field_name: r.name,
            new_value: r.attestation.note || null,
            user_name: r.attestation.attested_by_name || null,
            user: r.attestation.attester || null,
            created_at: r.attestation.attested_at,
        }));
}

/**
 * Join timeline items, folding each run of two or more foldable events
 * into one collapsed "N updates" item. A single event stays as it is.
 */
export function foldRuns(items) {
    const out = [];
    let run = [];
    const flush = () => {
        if (run.length > 1) {
            out.push(`<li class="timeline-run"><details><summary>${run.length} updates</summary><ol class="timeline timeline-run-list">${run.join('')}</ol></details></li>`);
        } else out.push(...run);
        run = [];
    };
    for (const i of items) {
        if (i.fold) run.push(i.html);
        else { flush(); out.push(i.html); }
    }
    flush();
    return out.join('');
}

/**
 * Comments and activity as one stream, oldest first.
 * @param {Object} data
 * @param {Array} data.comments
 * @param {Array} data.activities - newest page of the issue's activity
 * @param {Object|null} data.ritualStatus - `GET /rituals/issue/{id}/pending`
 * @param {string|null} [data.gateRitualName] - the ritual whose attestation the gate shows
 * @param {boolean} [data.activitiesTruncated] - older activity was left out
 * @param {boolean} [data.moreComments] - `comments` is the newest page only
 * @param {boolean} [data.commentsLoadFailed]
 * @param {string} data.issueId
 * @param {{formatText: Function, formatActor: Function}} fmt
 */
export function renderTimeline({ comments = [], activities = [], ritualStatus = null, gateRitualName = null, activitiesTruncated = false, moreComments = false, commentsLoadFailed = false, issueId }, fmt) {
    const awaiting = new Set(((ritualStatus && ritualStatus.pending_rituals) || [])
        .filter(r => r.attestation && !r.attestation.approved_at)
        .map(r => r.name));
    const events = [...(activities || []), ...attestationsMissingFrom(activities, ritualStatus), ...approvalNotesMissingFrom(activities, ritualStatus)];
    // The newest attestation of each ritual still waiting for review (the
    // list is newest first, so the first one seen wins a tie).
    const latest = new Map();
    for (const a of events) {
        if (a.activity_type !== 'ritual_attested' || !awaiting.has(a.field_name)) continue;
        const prev = latest.get(a.field_name);
        if (!prev || new Date(a.created_at) > new Date(prev.created_at)) latest.set(a.field_name, a);
    }

    // With older comments left out, start at the first one shown: events from
    // before it would read as if nothing had been said in between.
    // One waiting for review stays, however old.
    const from = moreComments && comments.length ? Date.parse(comments[0].created_at) : -Infinity;
    // Activity loads newest first and stops at a page: a gap below `from`.
    const gap = activitiesTruncated && !activities.some(a => Date.parse(a.created_at) < from);
    const items = [
        ...(comments || []).map(c => ({ at: c.created_at, html: renderComment(c), fold: false })),
        // A comment is already in the stream; its "Added a comment" line would repeat it.
        ...events.filter(a => a.activity_type !== 'commented').map(a => {
            const current = latest.get(a.field_name) === a;
            return {
                at: a.created_at,
                keep: current,
                html: renderEvent(a, { ...fmt, awaitingReview: current, gateShowsIt: current && a.field_name === gateRitualName }),
                // A send-back and its reason stay in view, like the
                // attestation waiting for review (CHT-2093) and what an
                // approver said (CHT-2359).
                fold: !current && a.activity_type !== 'ritual_rejected' && !approvalNote(a),
            };
        }),
    ].filter(i => i.keep || !(Date.parse(i.at) < from)).sort((a, b) => new Date(a.at) - new Date(b.at));

    const commentCount = (comments || []).length;
    return `
        <section class="issue-detail-section ticket-timeline" id="comments-section" aria-label="Comments and activity">
            <h3>Activity${commentCount ? ` <span class="section-count">· ${moreComments ? 'newest ' : ''}${commentCount} ${commentCount === 1 ? 'comment' : 'comments'}</span>` : ''}</h3>
            ${commentsLoadFailed ? `
                <div class="comments-error">
                    Comments failed to load.
                    <button type="button" class="btn btn-secondary btn-sm" data-action="retry-issue-comments" data-issue-id="${escapeAttr(issueId)}">Retry</button>
                </div>` : ''}
            ${moreComments
                ? `<button type="button" class="ticket-gate-text-btn accent timeline-earlier" data-action="show-earlier-comments" data-issue-id="${escapeAttr(issueId)}">Show earlier comments</button>` : ''}
            ${gap ? '<div class="timeline-truncated">Older activity is not shown.</div>' : ''}
            ${items.length
                ? `<ol class="timeline comments-list">${foldRuns(items)}</ol>`
                : (commentsLoadFailed ? '' : '<div class="comments-empty">No comments yet</div>')}
        </section>`;
}

