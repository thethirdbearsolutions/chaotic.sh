/**
 * Issue detail view module - Issue detail rendering (CHT-668)
 * Extracted from app.js for testability
 */

import { getCommentDraft, setCommentDraft, getDescriptionDraft, setDescriptionDraft, getDescriptionDraftBase } from './storage.js';
import { getCurrentUser, getCurrentTeam, getCurrentDetailIssue, setCurrentDetailIssue, setCurrentDetailSprints, getCurrentView, getDetailNavContext, getIssues, subscribe } from './state.js';
import { getStoredIssue } from './issue-store.js';
import { api } from './api.js';
import { showToast, showModal, closeModal, showApiError, showMentionWarnings, isModalOpen } from './ui.js';
import { saveScrollPosition } from './router.js';
import { getProjects, formatEstimate, isOutOfScale, followDetailProject } from './projects.js';
import { getAssigneeById, formatAssigneeName, canBeAssigned } from './assignees.js';
import { formatStatus, formatPriority, formatIssueType, escapeHtml, escapeAttr, sanitizeColor, renderAvatar, renderPrincipalBadge } from './utils.js';
import { getStatusIcon, getPriorityIcon } from './issue-list.js';
import { setupMentionAutocomplete } from './mention-autocomplete.js';
import { assignedToMeBy, askWith, askedFrom, fitAsk, renderAsk, renderReassignBack } from './reassign-back.js';
import { showDetailDropdown, isInlineDropdownOpen } from './inline-dropdown.js';
import { registerActions } from './event-delegation.js';
import { renderEmptyState, EMPTY_ICONS } from './empty-states.js';
import { showCreateSubIssueModal } from './issue-creation.js';
import { getMembers } from './teams.js';
import { renderAttachmentsSection, setupAttachmentDrop, hydrateAttachments } from './attachments.js';
import { renderTicketGatePanel, renderTicketGateStickyBar, describeTicketGate, gateFocusRitual, isAwaitingApproval } from './ticket-gate.js';
import { viewDocument } from './documents.js';
import { renderRelatedWork, renderTimeline } from './ticket-body.js';
import { showEditIssueModal, deleteIssue } from './issue-edit.js';
import { setupQuoteComment, quoteSelectionIntoComment } from './quote-comment.js';
import { attachRichComposer, focusComposer, isRichComposerBusy, captureComposerFocus } from './rich-composer.js';
import { captureFieldFocus, restoreFieldFocus, commentBoxBusy, trackComposition, restoreUnsentComment } from './focus-keep.js';
// Markdown post-processing (issue-link/mention rendering) lives in rich-text.js
// (CHT-1213) so documents.js can share it without depending on this module.
// Re-exported here too so existing imports of these from issue-detail-view.js
// (this module's own test file, epic-detail-view.js) keep working unchanged.
import { processTextNodes, addIssueLinks, addIssueLinksAndMentions, renderCommentContent, renderDescriptionContent } from './rich-text.js';

/**
 * The description Edit button's label: "Draft" while an unsaved
 * description draft exists, else "Edit".
 * @param {boolean} hasDraft
 */
function descriptionEditLabel(hasDraft) {
    return hasDraft
        ? '<span class="draft-indicator" title="Unsaved draft">Draft</span><span class="sr-only">: edit description (unsaved draft)</span>'
        : 'Edit<span class="sr-only"> description</span>';
}

/**
 * Bring an issue's description Edit/Draft button in line with its stored
 * draft, without re-rendering the page (CHT-1235). The Edit Issue modal
 * writes the same draft slot, and the page behind it used to keep showing
 * "Edit" (or a stale "Draft") until the next full render.
 * @param {string} issueId
 */
export function syncDescriptionDraftBadge(issueId) {
    const hasDraft = !!getDescriptionDraft(issueId);
    document.querySelectorAll('.description-edit-btn[data-issue-id]').forEach(btn => {
        if (btn.dataset.issueId !== issueId) return;
        if (btn.classList.contains('has-draft') === hasDraft) return;
        btn.classList.toggle('has-draft', hasDraft);
        btn.innerHTML = descriptionEditLabel(hasDraft);
    });
}

export { processTextNodes, addIssueLinks, addIssueLinksAndMentions, renderCommentContent, renderDescriptionContent };

// Module state
let commentSubmitting = false;
// The description editor (its textarea) whose Save is in flight, so a
// second click on it is ignored while another issue's editor stays free
// (PR #710 review I3).
let descriptionSubmittingFor = null;
let currentTicketRituals = null;
let detailNavPrevId = null;
let detailNavNextId = null;
let detailAbortController = null;

// Remote activity that arrived while the description editor was open
// (CHT-1214, PR #209 review finding 3). ws-handlers.js suppresses the
// destructive viewIssue() re-render while the editor is up, but records it
// here instead of dropping it: Cancel resyncs the view from the server, and
// Save checks the stashed fresh issue for a remote description change so it
// can warn instead of silently last-write-winning over someone else's edit.
let pendingRemoteRefresh = false;
let remoteIssueDuringEdit = null;
// How long Save waits for its read of the issue before saving anyway
// (CHT-2179).
export const DESCRIPTION_SAVE_READ_TIMEOUT_MS = 5000;

/**
 * Called by ws-handlers.js when a websocket event for the currently-open
 * issue was NOT allowed to re-render the detail view because the inline
 * description editor is open.
 * @param {Object|null} freshIssue - the full issue payload for issue:updated
 *   events (null for comment/relation/attestation/activity events, which
 *   carry no issue body)
 */
export function noteSkippedDetailRefresh(freshIssue = null) {
    pendingRemoteRefresh = true;
    if (freshIssue) remoteIssueDuringEdit = freshIssue;
}

/**
 * Get current ticket rituals
 * @returns {Object|null}
 */
export function getCurrentTicketRituals() {
    return currentTicketRituals;
}

/**
 * Set current ticket rituals
 * @param {Object|null} rituals
 */
export function setCurrentTicketRituals(rituals) {
    currentTicketRituals = rituals;
}

/**
 * Get activity icon for activity type
 * @param {string} type - Activity type
 * @returns {string} Emoji icon
 */
export function getActivityIcon(type) {
    const icons = {
        'created': '✨',
        'updated': '✏️',
        'status_changed': '🔄',
        'priority_changed': '⚡',
        'assigned': '👤',
        'unassigned': '👤',
        'commented': '💬',
        'labeled': '🏷️',
        'unlabeled': '🏷️',
        'moved_to_sprint': '🏃',
        'removed_from_sprint': '🏃',
        // Document activities (CHT-639)
        'doc_created': '📄',
        'doc_updated': '📝',
        'doc_deleted': '🗑️',
        'doc_commented': '💬',
        // Ritual activities (CHT-673)
        'ritual_attested': '✅',
        'ritual_rejected': '⛔',
        'ritual_approved': '✅',
        // A claim or close waiting on rituals, and its end (CHT-1484)
        'intent_opened': '🚦',
        'intent_cleared': '🔓',
        'intent_canceled': '✖️',
        'lease_expired': '⌛',
        'email_delivery_failed': '⚠️',
        'moved': '📦',
    };
    return icons[type] || '•';
}

/**
 * Format activity actor name
 * @param {Object} activity - Activity object
 * @returns {string} Actor name
 */
export function formatActivityActor(activity) {
    return activity.user_name || activity.user_email || 'Unknown';
}

// A limbo's type, as the move it held back.
const intentVerb = (v) => (String(v || '').toLowerCase() === 'claim' ? 'start' : 'close');

/**
 * An issue's identifier, bold: from the caller's `identifierOf` (the
 * epic page's tickets, the issue page's parent), else from the issues
 * this page holds; null when unknown (PR #627 review).
 */
function issueRef(id, identifierOf) {
    if (!id) return null;
    const known = identifierOf?.(id)
        || getStoredIssue(id)?.identifier
        || (getIssues() || []).find(i => i.id === id)?.identifier;
    return known ? `<strong>${escapeHtml(known)}</strong>` : null;
}

/** An estimate as the issue's project names it (a size on a t-shirt scale). */
function estimateText(value, activity) {
    const projectId = getStoredIssue(activity.issue_id)?.project_id || getCurrentDetailIssue()?.project_id;
    const number = Number(value);
    if (Number.isNaN(number)) return String(value);
    const label = formatEstimate(number, projectId);
    return label === '1 points' ? '1 point' : label;
}

/** A stored due date ("2026-12-24 00:00:00+00:00") as its calendar day. */
function dueDateText(value) {
    const day = new Date(String(value).replace(' ', 'T'));
    return Number.isNaN(day.getTime()) ? String(value) : day.toLocaleDateString(undefined, { timeZone: 'UTC' });
}

/**
 * An `updated` activity in words (CHT-1754): "Moved under ENG-19",
 * "Renamed to ...", not "Updated parent_id". A field this has no words
 * for reads "Updated <field>", without "_id" and underscores.
 */
function describeFieldUpdate(activity, fieldLabels, identifierOf) {
    const { field_name: field, old_value: oldValue, new_value: newValue } = activity;
    const has = (v) => v !== null && v !== undefined && v !== '';
    switch (field) {
        case 'parent_id': {
            if (!has(newValue)) return 'Removed from its parent issue';
            const ref = issueRef(newValue, identifierOf);
            return ref ? `Moved under ${ref}` : 'Moved under another issue';
        }
        case 'title': {
            if (!has(newValue)) return 'Renamed';
            const title = newValue.length > 100 ? `${newValue.substring(0, 100)}...` : newValue;
            return `Renamed to <strong>${escapeHtml(title)}</strong>`;
        }
        case 'description':
            if (!has(newValue)) return 'Removed the description';
            return has(oldValue) ? 'Edited the description' : 'Added a description';
        case 'estimate':
            if (!has(newValue)) return 'Removed the estimate';
            return has(oldValue)
                ? `Changed the estimate from <strong>${escapeHtml(estimateText(oldValue, activity))}</strong> to <strong>${escapeHtml(estimateText(newValue, activity))}</strong>`
                : `Estimated at <strong>${escapeHtml(estimateText(newValue, activity))}</strong>`;
        case 'due_date': {
            if (!has(newValue)) return 'Removed the due date';
            return `Set the due date to <strong>${escapeHtml(dueDateText(newValue))}</strong>`;
        }
        default: {
            const label = fieldLabels[field]
                || String(field).replace(/_id$/, '').replace(/_/g, ' ').trim();
            return `Updated ${escapeHtml(label)}`;
        }
    }
}

/**
 * Format activity text for display
 * @param {Object} activity - Activity object
 * @param {{identifierOf?: function(string): (string|undefined)}} [context]
 *   what the caller knows: an issue id's identifier (CHT-1754)
 * @returns {string} Formatted HTML text
 */
export function formatActivityText(activity, context = {}) {
    const fieldLabels = {
        'status': 'status',
        'priority': 'priority',
        'assignee_id': 'assignee',
        'sprint_id': 'sprint',
        'title': 'title',
        'description': 'description',
        'estimate': 'estimate',
    };

    switch (activity.activity_type) {
        case 'created':
            return 'Created issue';
        case 'commented': {
            const preview = activity.new_value
                ? escapeHtml(activity.new_value.substring(0, 200)) + (activity.new_value.length > 200 ? '...' : '')
                : '';
            const attrPreview = activity.new_value
                ? escapeAttr(activity.new_value.substring(0, 200)) + (activity.new_value.length > 200 ? '...' : '')
                : '';
            return preview
                ? `<a href="#comments-section" class="activity-comment-link" title="${attrPreview}" data-action="scroll-to-comments">Added a comment</a>`
                : 'Added a comment';
        }
        case 'status_changed':
            return `Changed status from <strong>${escapeHtml(formatStatus(activity.old_value))}</strong> to <strong>${escapeHtml(formatStatus(activity.new_value))}</strong>`;
        case 'priority_changed':
            return `Changed priority from <strong>${escapeHtml(formatPriority(activity.old_value))}</strong> to <strong>${escapeHtml(formatPriority(activity.new_value))}</strong>`;
        case 'assigned':
            return `Assigned to someone`;
        case 'unassigned':
            return `Removed assignee`;
        case 'moved_to_sprint':
            if (activity.sprint_name) {
                return `Moved to sprint <strong>${escapeHtml(activity.sprint_name)}</strong>`;
            }
            return `Moved to sprint`;
        case 'moved':
            // CHT-2106: old_value/new_value are the old and new identifiers.
            return activity.old_value
                ? `Moved from <strong>${escapeHtml(activity.old_value)}</strong> to <strong>${escapeHtml(activity.new_value || '')}</strong>`
                : 'Moved to another project';
        case 'removed_from_sprint':
            if (activity.sprint_name) {
                return `Removed from sprint <strong>${escapeHtml(activity.sprint_name)}</strong>`;
            }
            return `Removed from sprint`;
        // Document activities (CHT-639)
        case 'doc_created':
            return 'Created document';
        case 'doc_updated':
            return 'Updated document';
        case 'doc_deleted':
            return 'Deleted document';
        case 'doc_commented':
            return 'Commented on document';
        // Ritual activities (CHT-673)
        case 'ritual_attested': {
            const ritualName = escapeHtml(activity.field_name || 'ritual');
            const notePreview = activity.new_value
                ? escapeAttr(activity.new_value.substring(0, 200)) + (activity.new_value.length > 200 ? '...' : '')
                : '';
            return notePreview
                ? `<span class="activity-attestation-link" title="${notePreview}">Attested to <strong>${ritualName}</strong></span>`
                : `Attested to <strong>${ritualName}</strong>`;
        }
        case 'ritual_rejected': {
            // CHT-1606: the ritual in field_name, the reason in new_value.
            const ritualName = escapeHtml(activity.field_name || 'ritual');
            const reason = activity.new_value
                ? escapeAttr(activity.new_value.substring(0, 200)) + (activity.new_value.length > 200 ? '...' : '')
                : '';
            return reason
                ? `<span class="activity-attestation-link" title="${reason}">Rejected <strong>${ritualName}</strong></span>`
                : `Rejected <strong>${ritualName}</strong>`;
        }
        case 'ritual_approved':
            // The ritual's name is in new_value (ritual_service approve).
            return `Approved <strong>${escapeHtml(activity.new_value || 'a ritual')}</strong>`;
        // Ticket limbo (a claim or close waiting on rituals): new_value is the limbo type.
        case 'intent_opened':
            return `Tried to ${intentVerb(activity.new_value)} it; waiting on rituals`;
        case 'intent_cleared':
            return `No longer waiting on rituals to ${intentVerb(activity.new_value)}`;
        case 'intent_canceled': {
            // The reason, when one was recorded, is in field_name (CHT-2193);
            // rows from before kept it in new_value in place of the type.
            const type = String(activity.new_value || '').toLowerCase();
            const known = type === 'claim' || type === 'close';
            const reason = activity.field_name || (known ? '' : activity.new_value);
            const text = `Canceled the pending ${intentVerb(known ? type : 'close')}`;
            return reason ? `${text} (${escapeHtml(reason)})` : text;
        }
        case 'lease_expired':
            return 'Claim expired; moved back to <strong>Todo</strong>';
        case 'email_delivery_failed':
            return escapeHtml(activity.new_value || 'An email could not be delivered');
        case 'updated':
            // A type change carries the old and new type (CHT-1347).
            if (activity.field_name === 'issue_type' && activity.new_value) {
                return activity.old_value
                    ? `Changed type from <strong>${escapeHtml(formatIssueType(activity.old_value))}</strong> to <strong>${escapeHtml(formatIssueType(activity.new_value))}</strong>`
                    : `Changed type to <strong>${escapeHtml(formatIssueType(activity.new_value))}</strong>`;
            }
            // Say what changed in words, not the column name (CHT-1754).
            if (activity.field_name) {
                return describeFieldUpdate(activity, fieldLabels, context.identifierOf);
            }
            return 'Updated issue';
        default: {
            // A type this page has no words for yet: say what it is, not
            // that the issue was updated, which it may not have been (CHT-1484).
            const kind = String(activity.activity_type || '').replace(/_/g, ' ').trim().toLowerCase();
            if (!kind) return 'Activity';
            return escapeHtml(kind.charAt(0).toUpperCase() + kind.slice(1));
        }
    }
}

/**
 * Handle click on description content
 * @param {Event} event - Click event
 * @param {string} issueId - Issue ID
 */
/**
 * Load ticket rituals for an issue
 * @param {string} issueId - Issue ID
 */
export async function loadTicketRituals(issueId) {
    // A reload (after approve/reject) that lands once another ticket is
    // open must not paint this ticket's rituals onto it (CHT-2018 review).
    const stillShowing = () => {
        const shown = getCurrentDetailIssue()?.id;
        return !shown || shown === issueId;
    };
    try {
        const status = await api.getTicketRitualsStatus(issueId);
        if (!stillShowing()) return;
        currentTicketRituals = status;
        renderTicketRituals(issueId);
    } catch (e) {
        console.error('Failed to load ticket rituals:', e);
        if (!stillShowing()) return;
        currentTicketRituals = null;
        renderTicketRituals(issueId);
    }
}

/**
 * Pending ticket rituals whose attestation is waiting on a human's approval
 * (CHT-2018): someone attested a REVIEW ritual and nobody approved it yet,
 * so the ticket cannot move until a human does.
 * @param {Array} pendingRituals
 * @returns {Array}
 */
export function ritualsAwaitingApproval(pendingRituals) {
    return (pendingRituals || []).filter(isAwaitingApproval);
}

/**
 * Whether the viewer can pass a human step (approve an attestation, complete
 * a gate): a human team admin (the server refuses agents and non-admins).
 * When the member list is not loaded yet we cannot tell, and show the step
 * rather than bury it again.
 * @returns {boolean}
 */
function canApproveAttestations() {
    const user = getCurrentUser();
    if (!user || user.is_agent) return false;
    const members = getMembers();
    if (!members || members.length === 0) return true;
    const self = members.find(m => m.user_id === user.id);
    // Loaded and not on the list: not a member here, so not an admin.
    return !!self && (self.role === 'admin' || self.role === 'owner');
}

/**
 * Who is looking, for the Attachments strip: an attachment's uploader or
 * a team admin may delete it (the server decides; this only hides the
 * button from everyone else).
 */
export function attachmentViewer(issue) {
    const user = getCurrentUser();
    const project = getProjects().find(p => p.id === issue?.project_id);
    const team = getCurrentTeam();
    const members = getMembers() || [];
    // The server checks the issue's team. Only the loaded members of that
    // same team can answer here; otherwise null (unknown): Delete is
    // offered and a 403 explains.
    if (!project || !team || project.team_id !== team.id || members.length === 0) {
        return { userId: user?.id || null, isAdmin: null };
    }
    const self = members.find(m => m.user_id === user?.id);
    return { userId: user?.id || null, isAdmin: !!self && (self.role === 'admin' || self.role === 'owner') };
}

// Watches the gate panel so the sticky bar shows only once it has scrolled
// out of view (CHT-2020).
let gateObserver = null;
let gatePanelVisible = true;

function updateGateStickyVisibility() {
    const bar = document.getElementById('ticket-gate-sticky');
    if (!bar) return;
    const hasContent = bar.innerHTML.trim() !== '';
    const show = hasContent && !gatePanelVisible;
    bar.classList.toggle('hidden', !show);
    // Sticky section headers sit under the bar, not behind it.
    const view = document.getElementById('issue-detail-view');
    const height = show ? (bar.firstElementChild?.offsetHeight || 0) : 0;
    if (view) view.style.setProperty('--gate-bar-h', `${height}px`);
}

/** Stop watching the gate panel: the ticket it belonged to is going away. */
function disconnectGatePanel() {
    if (gateObserver) { gateObserver.disconnect(); gateObserver = null; }
    gatePanelVisible = true;
    updateGateStickyVisibility();
}

// The bar only sticks where :has() lets the detail view drop its
// non-scrolling scroll containers (style.css); elsewhere it stays hidden.
const canStick = () => typeof CSS === 'undefined' || typeof CSS.supports !== 'function'
    || CSS.supports('selector(:has(*))');

function observeGatePanel() {
    disconnectGatePanel();
    const panel = document.getElementById('ticket-gate');
    if (!panel || typeof IntersectionObserver === 'undefined' || !canStick()) return;
    gateObserver = new IntersectionObserver((entries) => {
        const entry = entries[entries.length - 1];
        // Below the fold is not scrolled past: a question can sit above it.
        gatePanelVisible = entry.isIntersecting || entry.boundingClientRect?.top > 0;
        updateGateStickyVisibility();
    });
    gateObserver.observe(panel);
}

/** Bring the gate panel into view (the sticky bar's and sidebar's links). */
export function scrollToTicketGate() {
    const panel = document.getElementById('ticket-gate');
    if (!panel || panel.classList.contains('hidden')) return;
    panel.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    const first = panel.querySelector('.ticket-gate-actions .btn-primary');
    first?.focus?.({ preventScroll: true });
}

/**
 * Render what this ticket's rituals are waiting on (CHT-2020): the gate
 * block under the title and the sticky "waiting on you" bar. Replaces the
 * collapsed Ticket Rituals section and the CHT-2018 approval banner.
 * @param {string} issueId - Issue ID
 */
// The ticket whose gate is painted now, so a re-render after the viewer
// acts (approve, sign off, send back) can be told from a first paint.
let paintedGateIssueId = null;
// Whether that paint offered the viewer the human step (CHT-2024).
let paintedGateCanAct = null;

// The member list decides whether the viewer may approve (an empty list
// shows the step to any human): repaint the open ticket's gate when it
// loads, so a non-admin on a deep link stops seeing an Approve button the
// server would refuse (CHT-2024).
function onMembersLoaded() {
    const shown = getCurrentDetailIssue()?.id;
    if (!shown || paintedGateIssueId !== shown) return;
    // Only when the answer changed, and quietly: the viewer did nothing,
    // so focus stays where it is and nothing is announced (PR loop).
    if (canApproveAttestations() === paintedGateCanAct) return;
    renderTicketRituals(shown, { quiet: true });
}

if (typeof window !== 'undefined') {
    window.addEventListener('chaotic:members-loaded', onMembersLoaded);
}

export function renderTicketRituals(issueId, { quiet = false } = {}) {
    const panel = document.getElementById('ticket-gate');
    const bar = document.getElementById('ticket-gate-sticky');
    const active = document.activeElement;
    // Focus inside the gate or its sticky bar: a quiet repaint (members
    // loaded) must still put it back and say what changed, or it would
    // drop to <body> with nothing announced (PR #686 review).
    const focusInside = !!active && ((!!panel && panel.contains(active)) || (!!bar && bar.contains(active)));
    const repaint = (!quiet || focusInside) && !!panel && panel.dataset.issueId === issueId && paintedGateIssueId === issueId;
    const focusWasHere = !!panel && !!active && (focusInside || active === document.body);
    const status = currentTicketRituals;
    const canAct = canApproveAttestations();
    paintedGateCanAct = canAct;
    const issue = getCurrentDetailIssue();
    const shown = issue && issue.id === issueId ? issue : null;
    const assignee = shown?.assignee_id ? getAssigneeById(shown.assignee_id) : null;
    const assigneeName = assignee ? formatAssigneeName(assignee) : (shown?.assignee_name || null);

    const fill = (el, html) => {
        if (!el) return;
        el.innerHTML = html;
        el.classList.toggle('hidden', html.trim() === '');
    };
    fill(panel, status ? renderTicketGatePanel(status, issueId, { canAct, assigneeName }) : '');
    if (panel) panel.dataset.issueId = issueId;
    // One filled button on the page: the ritual's, when it is your step too.
    const answer = document.querySelector('.ticket-ask .reassign-back-btn');
    const second = Boolean(panel?.querySelector('.btn-primary'));
    answer?.classList.toggle('btn-secondary', second);
    answer?.classList.toggle('btn-primary', !second);
    paintedGateIssueId = issueId;
    if (bar) {
        const html = status ? renderTicketGateStickyBar(status, { canAct }) : '';
        bar.innerHTML = html ? `<div class="ticket-gate-sticky-bar">${html}</div>` : '';
        updateGateStickyVisibility();
    }
    if (repaint) {
        // The step the viewer acted on was replaced: say what is next, and
        // put focus back on the block rather than leaving it on <body>.
        const live = document.getElementById('ticket-gate-live');
        if (live) live.textContent = status ? describeTicketGate(status, { canAct, assigneeName }) : '';
        if (focusWasHere && panel && !panel.classList.contains('hidden')) {
            const target = panel.querySelector('.ticket-gate-actions .btn-primary') || panel.querySelector('.ticket-gate');
            target?.focus?.({ preventScroll: true });
        }
    }
}

/** Close the Related work "+ Add" menu, if open. Returns whether it was. */
function closeRelatedAddMenu({ focus = false } = {}) {
    const menu = document.querySelector('#issue-detail-view details.related-add[open]');
    if (!menu) return false;
    menu.open = false;
    if (focus) menu.querySelector('summary')?.focus();
    return true;
}

/**
 * The "+ Add" menu is a <details>: close it on Escape (before the global
 * handler would leave the ticket), on a click outside it, and once a
 * choice is made (PR #527 review I5).
 */
function setupRelatedAddMenu(signal) {
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && closeRelatedAddMenu({ focus: true })) {
            e.stopPropagation();
            e.preventDefault();
        }
    }, { capture: true, signal });
    document.addEventListener('click', (e) => {
        if (!e.target.closest?.('details.related-add')) closeRelatedAddMenu();
    }, { signal });
}

/**
 * View issue by path (identifier or ID)
 * @param {string} identifier - Issue identifier or ID
 * @returns {Promise<boolean>} true if the issue was found and shown
 */
export async function viewIssueByPath(identifier, { scrollToTop = false } = {}) {
    // A link from one issue to another (its address is already pushed):
    // dim the one on screen and go to the top now, not once the identifier
    // has been looked up. From any other page, viewIssue() goes to the top
    // when the issue renders, so that page doesn't jump first (CHT-2205).
    if (scrollToTop && isDetailOnScreen()) {
        markDetailLoading(true);
        window.scrollTo(0, 0);
    }
    // Anything the reader opens after this overtakes it, as it overtakes
    // what was loading before: a late answer paints nothing (CHT-2210).
    const navigationId = ++viewIssueNavigationId;
    // A document, epic or sprint page has its own count, but takes the address.
    const address = window.location.pathname;
    const overtaken = () => navigationId !== viewIssueNavigationId || window.location.pathname !== address;
    let issue;
    try {
        // Try to fetch by identifier first, then by ID
        if (identifier.includes('-')) {
            issue = await api.getIssueByIdentifier(identifier);
        } else {
            issue = await api.getIssue(identifier);
        }
    } catch (e) {
        if (!overtaken()) showIssueUnavailable(identifier, e);
        return false;
    }
    if (overtaken()) return false;
    if (!issue) {
        showIssueUnavailable(identifier, { status: 404 });
        return false;
    }
    // pathRef: the address may name the issue as typed, or by an
    // identifier it had before it moved (CHT-2158).
    const outcome = await viewIssue(issue.id, false, { scrollToTop, pathRef: identifier });
    return outcome !== 'dropped' && outcome !== 'unavailable';
}

// What the server answers for an issue that is not there, that the reader
// may not see, or whose name it cannot read.
const GONE_STATUSES = new Set([400, 403, 404, 422]);

/**
 * The page for an address whose issue could not be opened (CHT-2210): it
 * says so, by name, at that address. It used to show the Dashboard with
 * the address unchanged and no word of why.
 * @param {string} ref - The issue as the address names it
 * @param {{status?: number, isNetworkError?: boolean}} error
 */
function showIssueUnavailable(ref, error) {
    const gone = GONE_STATUSES.has(error?.status);
    const content = document.getElementById('issue-detail-content');
    if (!content) return;
    abandonIssueLoad();
    setCurrentDetailIssue(null);
    detailNavPrevId = null;
    detailNavNextId = null;
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    document.getElementById('issue-detail-view')?.classList.remove('hidden');
    let name = ref;
    try { name = decodeURIComponent(ref); } catch { /* shown as typed */ }
    // An id says nothing to a reader; "ENG-4" does.
    const what = /^[\w.]+-\d+$/.test(name) ? `Issue ${name.toUpperCase()}` : 'Issue';
    content.innerHTML = `<div class="issue-unavailable" role="alert">${renderEmptyState(gone ? {
        icon: EMPTY_ICONS.issues,
        heading: `${what} not found`,
        description: 'It may have been deleted, or you may not have access to it',
        cta: { label: 'Go to Issues', action: 'navigate-to', data: { view: 'issues' } },
        variant: 'error',
    } : {
        icon: EMPTY_ICONS.issues,
        heading: `Failed to load ${what === 'Issue' ? 'the issue' : what.slice('Issue '.length)}`,
        description: error?.status ? 'The server could not answer. Try again in a moment' : 'Check your connection and try again',
        cta: { label: 'Retry', action: 'retry-issue-path', data: { ref } },
        variant: 'error',
    })}</div>`;
    if (!isModalOpen()) content.querySelector('.empty-state-cta')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
}

// The issues numbered either side of the one on screen, for when it was
// opened from outside any list (a link, a reload): CHT-2206. Keyed by
// issue id so a late answer for another issue is never shown.
let numberNeighbors = { issueId: null, identifier: null, prev: null, next: null };
// The `${id}|${identifier}` whose neighbours are being looked up, so a
// render and the live refreshes after it ask once (PR #611 review M1).
let numberNeighborsLoading = null;
// The issue the user reached by stepping by number: it stays in that mode
// even if it is also in the list they first came from, so → → never
// switches between the two orders mid-walk (CHT-2206 loop finding).
let byNumberIssueId = null;

/**
 * Open an issue reached by a by-number arrow or key (CHT-2206).
 * @param {string} issueId
 */
function viewIssueByNumber(issueId) {
    steppingByNumber = true;
    return viewIssue(issueId);
}
// Set by viewIssueByNumber() for the viewIssue() call it makes, which
// reads and clears it synchronously.
let steppingByNumber = false;

/**
 * Compute prev/next navigation for an issue from the detail nav context.
 * When the issue is not in that list, prev/next are its neighbours by
 * number in its project, once loadNumberNeighbors() has found them
 * (`byNumber` is then true).
 * @param {string} issueId - Issue ID
 * @returns {{issueList: Array, currentIndex: number, prevIssue: Object|null, nextIssue: Object|null, inList: boolean, byNumber: boolean}}
 */
function computeDetailNav(issueId) {
    const issueList = getDetailNavContext();
    const currentIndex = byNumberIssueId === issueId ? -1 : issueList.findIndex(i => i.id === issueId);
    if (currentIndex < 0) {
        // Until loadNumberNeighbors() answers, both arrows show disabled,
        // so the strip holds its place and nothing beside it moves.
        const known = numberNeighbors.issueId === issueId;
        return {
            issueList, currentIndex, inList: false, byNumber: true, loading: !known,
            prevIssue: known ? numberNeighbors.prev : null,
            nextIssue: known ? numberNeighbors.next : null,
        };
    }
    return {
        issueList,
        currentIndex,
        prevIssue: currentIndex > 0 ? issueList[currentIndex - 1] : null,
        nextIssue: currentIndex >= 0 && currentIndex < issueList.length - 1 ? issueList[currentIndex + 1] : null,
        inList: currentIndex >= 0,
        byNumber: false,
    };
}

// How far either side loadNumberNeighbors() looks: a gap of deleted or
// moved-away numbers wider than this shows no arrow that way (the arrow
// says so in its tooltip). The query language takes at most 100 values in
// one row; a numeric range would need a new `number` field in it.
const NUMBER_NEIGHBOR_WINDOW = 50;

/**
 * Find the issues numbered just below and just above `issue` in its
 * project (skipping numbers that were deleted or moved away) and show
 * them as the prev/next arrows and ←/→, when the issue is not in the list
 * the user came from (CHT-2206). One query each way, naming the
 * identifiers in a window either side; a failure leaves both arrows
 * disabled.
 *
 * The answer is kept for this issue and identifier until the issue page
 * is left, or `force` (a create or delete in the project, see
 * refreshNumberNeighbors()) asks again (PR #611 review I1).
 * @param {Object} issue - needs id, project_id and identifier (KEY-N)
 * @param {{force?: boolean}} [options]
 */
async function loadNumberNeighbors(issue, { force = false } = {}) {
    if (!issue?.id || !issue.project_id || typeof issue.identifier !== 'string') return;
    const cacheKey = `${issue.id}|${issue.identifier}`;
    if (numberNeighborsLoading === cacheKey) return;
    if (!force && numberNeighbors.issueId === issue.id && numberNeighbors.identifier === issue.identifier) return;
    if (!computeDetailNav(issue.id).byNumber) return;
    const dash = issue.identifier.lastIndexOf('-');
    const key = issue.identifier.slice(0, dash);
    const number = Number.isInteger(issue.number) ? issue.number : Number(issue.identifier.slice(dash + 1));
    if (dash < 1 || !Number.isInteger(number) || number < 1) return;
    const window = (from, step) => {
        const ids = [];
        for (let n = from; n >= 1 && ids.length < NUMBER_NEIGHBOR_WINDOW; n += step) ids.push(`${key}-${n}`);
        return ids;
    };
    const nearest = (ids, order) => (ids.length
        ? api.queryIssues({ projectId: issue.project_id, where: `identifier=${ids.join(',')}`, order, limit: 1 })
        : null);
    const pick = (res) => {
        const row = res?.issues?.[0];
        return row ? { id: row.id, identifier: row.identifier, title: row.title } : null;
    };
    numberNeighborsLoading = cacheKey;
    try {
        const [before, after] = await Promise.all([
            nearest(window(number - 1, -1), '-identifier'),
            nearest(window(number + 1, 1), 'identifier'),
        ]);
        if (getCurrentDetailIssue()?.id !== issue.id) return;
        numberNeighbors = { issueId: issue.id, identifier: issue.identifier, prev: pick(before), next: pick(after) };
        refreshDetailNavArrows();
    } catch (err) {
        console.error('Failed to load adjacent issues:', err);
        // Settled, with nothing found: the strip stops saying it is busy.
        if (getCurrentDetailIssue()?.id === issue.id) {
            numberNeighbors = { issueId: issue.id, identifier: issue.identifier, prev: null, next: null };
            refreshDetailNavArrows();
        }
    } finally {
        if (numberNeighborsLoading === cacheKey) numberNeighborsLoading = null;
    }
}

/**
 * An issue was created in, deleted from or moved within a project: if the
 * issue page on screen steps by number through that project, look its
 * neighbours up again (PR #611 review I1). ws-handlers.js calls this.
 * @param {{project_id?: string}} [changed] - the issue that changed
 */
export function refreshNumberNeighbors(changed) {
    const current = getCurrentDetailIssue();
    const view = document.getElementById('issue-detail-view');
    if (!current || !view || view.classList.contains('hidden')) return;
    if (numberNeighbors.issueId !== current.id) return;
    if (changed?.project_id && changed.project_id !== current.project_id) return;
    loadNumberNeighbors(current, { force: true });
}

/**
 * Render the prev/next arrows + counter strip, or '' when the issue isn't in
 * the nav context list and has no neighbours by number.
 */
function renderDetailNavArrows({ issueList, currentIndex, prevIssue, nextIssue, inList, byNumber, loading }) {
    if (!inList && !byNumber) return '';
    // By number the arrows say where they go, since no list is on show.
    const label = (which, row) => {
        if (!byNumber) return `${which} issue`;
        if (row) return `${which} issue (${row.identifier})`;
        return loading ? `${which} issue (loading)` : `${which} issue (none within ${NUMBER_NEIGHBOR_WINDOW} numbers)`;
    };
    const counter = byNumber
        ? '<span class="issue-nav-counter" title="Not opened from a list: the arrows step through this project by issue number">by number</span>'
        : `<span class="issue-nav-counter">${currentIndex + 1} / ${issueList.length}</span>`;
    return `
                        <div class="issue-nav-arrows"${byNumber && loading ? ' aria-busy="true"' : ''}>
                            <button class="issue-nav-btn" ${prevIssue ? `data-action="${byNumber ? 'navigate-issue-by-number' : 'navigate-issue'}" data-issue-id="${escapeAttr(prevIssue.id)}" data-identifier="${escapeAttr(prevIssue.identifier)}"` : 'disabled'} title="${escapeAttr(label('Previous', prevIssue))}" aria-label="${escapeAttr(label('Previous', prevIssue))}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
                            </button>
                            ${counter}
                            <button class="issue-nav-btn" ${nextIssue ? `data-action="${byNumber ? 'navigate-issue-by-number' : 'navigate-issue'}" data-issue-id="${escapeAttr(nextIssue.id)}" data-identifier="${escapeAttr(nextIssue.identifier)}"` : 'disabled'} title="${escapeAttr(label('Next', nextIssue))}" aria-label="${escapeAttr(label('Next', nextIssue))}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                            </button>
                        </div>`;
}

/**
 * Re-sync the prev/next strip after the detail nav context changes under an
 * open detail view — ws-handlers.js patches the context on remote
 * issue:updated/issue:deleted events, and without this the arrows keep
 * pointing at (possibly deleted) snapshot entries (CHT-1211 review #1).
 */
function refreshDetailNavArrows() {
    const detailView = document.getElementById('issue-detail-view');
    if (!detailView || detailView.classList.contains('hidden')) return;
    const issue = getCurrentDetailIssue();
    if (!issue) return;

    const nav = computeDetailNav(issue.id);
    detailNavPrevId = nav.prevIssue ? nav.prevIssue.id : null;
    detailNavNextId = nav.nextIssue ? nav.nextIssue.id : null;

    const navContainer = detailView.querySelector('.issue-detail-nav');
    if (!navContainer) return;
    const existing = navContainer.querySelector('.issue-nav-arrows');
    const html = renderDetailNavArrows(nav);
    if (existing) {
        if (html) {
            existing.outerHTML = html;
        } else {
            existing.remove();
        }
    } else if (html) {
        navContainer.querySelector('.back-link')?.insertAdjacentHTML('afterend', html);
    }
}

subscribe((key) => {
    if (key !== 'detailNavContext') return;
    refreshDetailNavArrows();
});

/**
 * View issue detail
 * @param {string} issueId - Issue ID
 * @param {boolean} pushHistory - Whether to push to browser history
 */
// Bumped by every navigating viewIssue() call -- not by background
// refreshes (see `refresh` below).
let viewIssueNavigationId = 0;
// How much of an issue's activity the timeline loads (newest first). The
// endpoint defaults to 50, which dropped older events once comments and
// attestations went into one stream (PR #527 review I1).
const ACTIVITY_PAGE = 500;
// How many of the newest comments a ticket opens with, and how many more
// each "Show earlier comments" adds (CHT-2388).
const COMMENT_PAGE = 100;
const EARLIER_PAGE = 400;
// Asked for on top of what is shown when the page is drawn again, for what
// has arrived meanwhile.
const COMMENT_SLACK = 50;
// The most the server gives from a point in time on.
const COMMENTS_SINCE_MAX = 1000;
// The timeline on the page: its issue, the comments it shows, whether there
// are older ones, and how to draw it with others.
let timelineShown = { issueId: null, comments: [], more: false, draw: null };
let loadingEarlierFor = null;

/**
 * The newest `limit` comments in time order, and whether there are older
 * ones. With `from`, they start at that comment instead: the page keeps its
 * first comment while new ones arrive, so nothing you read moves.
 */
async function loadComments(issueId, limit, from = null) {
    // One more than is shown tells whether there are any.
    const page = await api.getComments(issueId, limit + 1);
    // Attestations reach the timeline as activity events (CHT-2021), so
    // their notes are not merged in here.
    const sorted = [...page].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const over = sorted.length > limit;
    const first = from ? sorted.findIndex(c => c.id === from) : -1;
    if (first >= 0) return { comments: sorted.slice(first), more: first > 0 || over };
    return { comments: over ? sorted.slice(-limit) : sorted, more: over };
}

/** `newer`, preceded by what `older` has from before it. */
function joinComments(older, newer) {
    const at = older.comments.findIndex(c => c.id === newer.comments[0]?.id);
    return at > 0
        ? { comments: [...older.comments.slice(0, at), ...newer.comments], more: older.more }
        : newer;
}

/** Add older comments above the ones shown, which stay where they are. */
async function showEarlierComments(issueId) {
    if (timelineShown.issueId !== issueId || loadingEarlierFor === issueId) return;
    loadingEarlierFor = issueId;
    const open = () => timelineShown.issueId === issueId && isDetailOnScreen() && !!document.querySelector('.timeline-earlier');
    const button = document.querySelector('.timeline-earlier');
    const pressedFocused = !!button?.contains(document.activeElement);
    button?.setAttribute('aria-busy', 'true');
    try {
        const older = await loadComments(issueId, timelineShown.comments.length + EARLIER_PAGE);
        if (!open()) return;
        // The page may have been drawn again meanwhile: add to what it
        // shows now.
        const before = timelineShown.comments;
        const joined = joinComments(older, timelineShown);
        Object.assign(timelineShown, joined);
        const section = document.getElementById('comments-section');
        // On the button still, or dropped by a redraw that replaced it.
        const hadFocus = section.querySelector('.timeline-earlier').contains(document.activeElement)
            || (pressedFocused && document.activeElement === document.body);
        // What you opened stays open. Older items only come before the ones
        // shown, so count from the end.
        const folds = () => [...document.querySelectorAll('#comments-section details')].reverse();
        const opened = folds().map(d => d.open);
        const fromEnd = document.documentElement.scrollHeight - window.scrollY;
        section.outerHTML = timelineShown.draw(joined);
        folds().forEach((d, i) => { if (i < opened.length) d.open = opened[i]; });
        window.scrollTo(0, document.documentElement.scrollHeight - fromEnd);
        const added = joined.comments.length - before.length;
        const live = document.getElementById('timeline-live');
        if (live) live.textContent = `${added} earlier ${added === 1 ? 'comment' : 'comments'} loaded above`;
        // Only the button's own focus moves: to the comment you were at.
        if (hadFocus) {
            const at = [...document.querySelectorAll('#comments-section .timeline-comment')].at(-before.length);
            if (at) {
                at.tabIndex = -1;
                at.focus({ preventScroll: true });
            }
        }
    } catch (e) {
        if (open()) showApiError('load earlier comments', e);
        else console.error('Failed to load earlier comments:', e);
    } finally {
        loadingEarlierFor = null;
        document.querySelector('.timeline-earlier')?.removeAttribute('aria-busy');
    }
}

/**
 * Leaving the detail (the router calls this before every view change)
 * drops any load still in flight, so it can't paint the issue back over
 * the view the user went to (CHT-1899 review I3: Back is pressable while
 * the detail loads, since its history entry is pushed at once).
 */
export function abandonIssueLoad() {
    viewIssueNavigationId++;
    markDetailLoading(false);
}
// Bumped by every viewIssue() call, refresh or navigation: a refresh renders
// only if no later call of either kind started while it was fetching, so two
// overlapping refreshes can never land oldest-last (PR #318 review 1).
let viewIssueRefreshSeq = 0;
// The newest refresh that rendered: its sequence number and issue. A
// navigation to that issue which started before it holds older data, so it
// renders nothing over it (CHT-1492).
let lastRefreshRender = { seq: 0, issueId: null };

/**
 * Why a background refresh of the open issue must wait right now, or null.
 *  - 'editor': the inline description editor is open. The refresh is noted
 *    and resolved by the editor's Cancel/Save (CHT-1214); nothing retries.
 *  - 'transient': an inline field dropdown, the related-work menu, an
 *    opened "N updates" run, or the
 *    @mention list is open, or an IME composition is in progress in the
 *    comment box. A re-render would orphan the dropdown on a replaced row
 *    (the CHT-1290 bug class), wipe the mention list, or abort the IME
 *    input. These close on their own, so the caller retries shortly.
 * @returns {'editor'|'transient'|null}
 */
export function detailRefreshBlocker() {
    if (document.querySelector('.description-inline-editor')) return 'editor';
    if (isInlineDropdownOpen()) return 'transient';
    const detailView = document.getElementById('issue-detail-view');
    if (detailView?.querySelector('details.related-add[open]')) return 'transient';
    // An opened "N updates" run would re-render closed (CHT-2093).
    if (detailView?.querySelector('.timeline-run details[open]')) return 'transient';
    // Shared with the document page (CHT-2157). Replacing the textarea
    // mid-composition aborts the IME input (PR #318 review 5).
    if (commentBoxBusy('new-comment', 'mention-suggestions')) return 'transient';
    if (isRichComposerBusy()) return 'transient';
    return null;
}

function deferRefresh(blocker) {
    noteSkippedDetailRefresh();
    return blocker === 'editor' ? 'deferred' : 'retry';
}

/**
 * True while issueId's detail is the one on screen.
 * @param {string} issueId
 */
function isShowingIssueDetail(issueId) {
    const el = document.getElementById('issue-detail-view');
    return !!el && !el.classList.contains('hidden') && getCurrentDetailIssue()?.id === issueId;
}

/**
 * The row a list already loaded for this issue, if any, newest source
 * first: the Issues view's list (it carries in-flight edits), the issue
 * store (kept current by /ws), then the list the user opened it from,
 * which is a snapshot (CHT-1899).
 */
function findLoadedIssue(issueId) {
    return getIssues().find(i => i.id === issueId)
        || getStoredIssue(issueId)
        || getDetailNavContext().find(i => i.id === issueId)
        || null;
}

/** True while the issue page is the view on screen. */
function isDetailOnScreen() {
    const el = document.getElementById('issue-detail-view');
    return !!el && !el.classList.contains('hidden');
}

/**
 * Dim the detail content while another issue loads in its place, or undim
 * it (CHT-2205). The first paint from a row and the full render clear it.
 * @param {boolean} on
 */
function markDetailLoading(on) {
    // Only an issue on screen is dimmed; clearing works on a hidden one too,
    // so a dim left by a dropped load never greets the next issue.
    const content = on
        ? document.querySelector('#issue-detail-view:not(.hidden) #issue-detail-content')
        : document.getElementById('issue-detail-content');
    if (!content) return;
    content.classList.toggle('detail-loading', on);
    if (on) content.setAttribute('aria-busy', 'true');
    else content.removeAttribute('aria-busy');
}

/**
 * Paint the issue from the row a list already loaded, at once, while the
 * full detail (description, comments, activity) loads (CHT-1899). VISION.md:
 * opening an issue from a list shows something within 100 ms.
 *
 * It has the full page's shape (CHT-2205): the status row under the title,
 * a description placeholder of fixed height, the "Details" sidebar in the
 * same order, so the full render fills it in rather than rearranging it.
 *
 * Deliberately inert: its property rows have no data-field or action and
 * there are no editors, so no shortcut or dropdown can act on a partial
 * row. It does become the current detail issue, so j/k and
 * the arrows move on from this issue rather than the one before it.
 */
function paintDetailFromRow(row) {
    const detailView = document.getElementById('issue-detail-view');
    const content = detailView?.querySelector('#issue-detail-content');
    if (!content) return;
    disconnectGatePanel();
    paintedGateIssueId = null;
    paintedGateCanAct = null;
    setCurrentDetailIssue(row);
    const nav = computeDetailNav(row.id);
    detailNavPrevId = nav.prevIssue ? nav.prevIssue.id : null;
    detailNavNextId = nav.nextIssue ? nav.nextIssue.id : null;
    const project = getProjects().find(p => p.id === row.project_id);
    const assignee = row.assignee_id ? getAssigneeById(row.assignee_id) : null;
    const backView = getCurrentView() || 'my-issues';

    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    detailView.classList.remove('hidden');
    markDetailLoading(false);
    content.innerHTML = `
            <div class="detail-layout detail-from-row" aria-busy="true">
                <div class="detail-main">
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${escapeAttr(backView)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${renderDetailNavArrows(nav)}
                        <span class="issue-detail-breadcrumb">${project ? escapeHtml(project.name) : 'Project'} › ${escapeHtml(row.identifier)}</span>
                    </div>
                    <h1 class="issue-detail-title">${escapeHtml(row.title)}</h1>
                    <div class="issue-state" role="group" aria-label="Status, assignee and priority">
                        <div class="property-row"><span class="property-label sr-only">Status</span><span class="property-value">${getStatusIcon(row.status)}<span>${formatStatus(row.status)}</span></span></div>
                        <div class="property-row"><span class="property-label sr-only">Assignee</span><span class="property-value">${assignee ? `${renderAvatar(assignee, 'avatar-small')}<span>${escapeHtml(formatAssigneeName(assignee))}</span>` : '<span class="text-muted">Unassigned</span>'}</span></div>
                        <div class="property-row"><span class="property-label sr-only">Priority</span><span class="property-value">${getPriorityIcon(row.priority)}<span>${formatPriority(row.priority)}</span></span></div>
                    </div>
                    ${row.parent_id ? '<div class="parent-issue-link"><span class="skeleton skeleton-line" style="width: 16em"></span></div>' : ''}
                    <div class="issue-detail-description">
                        <div class="section-header description-edit-row"></div>
                        <div class="description-content">
                            <div class="skeleton skeleton-line"></div>
                            <div class="skeleton skeleton-line" style="width: 85%"></div>
                            <div class="skeleton skeleton-line" style="width: 60%"></div>
                        </div>
                    </div>
                </div>
                <aside class="detail-sidebar">
                    <div class="detail-sidebar-inner">
                    <div class="sidebar-section">
                        <h4>Details</h4>
                        <div class="property-row"><span class="property-label">Type</span><span class="property-value"><span class="issue-type-badge type-${escapeAttr(row.issue_type || 'task')}">${formatIssueType(row.issue_type)}</span></span></div>
                        <div class="property-row"><span class="property-label">Sprint</span><span class="property-value"><span class="skeleton skeleton-line" style="width: 6em"></span></span></div>
                        <div class="property-row"><span class="property-label">Labels</span><span class="property-value property-labels-btn">${Array.isArray(row.labels) && row.labels.length > 0
                            ? row.labels.map(label => `<span class="issue-label" style="background: ${sanitizeColor(label.color)}20; color: ${sanitizeColor(label.color)}">${escapeHtml(label.name)}</span>`).join('')
                            : '<span class="text-muted">No Labels</span>'}</span></div>
                        ${project ? `<div class="property-row"><span class="property-label">Project</span><span class="property-value-static">${escapeHtml(project.name)}</span></div>` : ''}
                        <div class="property-row"><span class="property-label">Estimate</span><span class="property-value"><span>${formatEstimate(row.estimate, row.project_id)}</span></span></div>
                    </div>
                    </div>
                </aside>
            </div>`;
}

/**
 * @param {string} issueId
 * @param {boolean} [pushHistory=true]
 * @param {{refresh?: boolean, scrollToTop?: boolean, pathRef?: string|null}} [options]
 *   pathRef: the ref the address names the issue by, when opened from it
 *   (CHT-2158). refresh: a background re-render of
 *   the issue already on screen, triggered by a websocket event
 *   (ws-handlers.js). Remote refreshes became live with CHT-1237, which
 *   exposed two things this guards against:
 *   - Stale responses. Only navigating calls bump viewIssueNavigationId, so
 *     a refresh never cancels a navigation the user already started, and a
 *     refresh whose fetch resolves after a newer navigation, or after the
 *     user left the detail, or after they opened the description editor,
 *     renders nothing instead of yanking them back to this issue.
 *   - Focus loss. Typing a comment while a teammate or agent comments
 *     would otherwise lose the caret mid-word: the text survives via the
 *     CHT-1041 draft, but the textarea is replaced. Focus, selection and
 *     the page scroll position are restored after the re-render.
 *   - Transient UI. See detailRefreshBlocker(); checked before fetching and
 *     again before rendering.
 * @returns {Promise<'rendered'|'dropped'|'deferred'|'retry'|'failed'>} what
 *   happened; ws-handlers.js retries a refresh that returns 'retry'.
 */
export async function viewIssue(issueId, pushHistory = true, { refresh = false, scrollToTop = false, pathRef = null } = {}) {
    const navigationId = refresh ? viewIssueNavigationId : ++viewIssueNavigationId;
    // A different issue from the one on screen opens at its top, once its
    // own history entry exists, so the scroll recorded for the page being
    // left stays its own (PR #612 review C1). Re-rendering the issue on
    // screen (after a comment, say) neither scrolls nor dims (review I1).
    const shownIssueId = isDetailOnScreen() ? getCurrentDetailIssue()?.id : null;
    const switching = !refresh && shownIssueId !== issueId;
    let wentToTop = false;
    const goToTop = () => {
        if (switching && (pushHistory || scrollToTop) && !wentToTop) {
            wentToTop = true;
            window.scrollTo(0, 0);
        }
    };
    const refreshSeq = ++viewIssueRefreshSeq;
    let painted = false; // this issue's row, by this call
    if (refresh) {
        const blocker = detailRefreshBlocker();
        if (blocker) return deferRefresh(blocker);
    }
    try {
        // Record the list's scroll position before we replace it with detail
        // content, so Back can restore it (CHT-1211 item 1).
        if (pushHistory) saveScrollPosition();

        // Paint what a list already loaded at once (CHT-1899), and take the
        // history entry now, so Back works while the rest loads.
        let historyPushed = false;
        // Any other way in (a list, a link, Back) leaves by-number mode.
        // Back/Forward to an entry stepped to by number keeps that mode,
        // which its history state records.
        // Neighbours are looked up again on each visit, never carried over
        // from an earlier one (PR #611 review I1).
        if (!refresh && numberNeighbors.issueId !== null) {
            numberNeighbors = { issueId: null, identifier: null, prev: null, next: null };
        }
        if (!refresh) {
            const backToByNumber = !pushHistory && history.state?.byNumber && history.state.issueId === issueId;
            byNumberIssueId = (steppingByNumber || backToByNumber) ? issueId : null;
            steppingByNumber = false;
        }
        if (!refresh) {
            const row = findLoadedIssue(issueId);
            if (row) {
                paintDetailFromRow(row);
                painted = true;
            } else if (switching && shownIssueId) {
                // No row to paint: dim the issue on screen, so it does not
                // pass for this one while it loads (CHT-2205).
                markDetailLoading(true);
            }
            if (row) {
                if (pushHistory) {
                    history.pushState({ issueId, view: getCurrentView(), ...(byNumberIssueId === issueId ? { byNumber: true } : {}) }, '', `/issue/${row.identifier}`);
                    historyPushed = true;
                }
                // At its top, not at the last page's offset (CHT-2205).
                goToTop();
            }
        }
        // CHT-1224: comments used to be the one fetch in this Promise.all with
        // no per-call .catch (unlike ritual status/sprints below), so a single
        // comments-endpoint failure discarded 4 successful fetches and failed
        // the whole detail view. Isolate it like documents.js's viewDocument()
        // does, and surface a small notice in the comments section instead.
        let commentsLoadFailed = false;
        // Redrawing the page starts at the same comment as before.
        const kept = !switching && timelineShown.issueId === issueId ? timelineShown : null;
        const [issue, loadedComments, activities, subIssues, relations, ritualStatus, attachments, linkedDocuments] = await Promise.all([
            api.getIssue(issueId),
            loadComments(issueId, kept?.comments.length ? kept.comments.length + COMMENT_SLACK : COMMENT_PAGE, kept?.comments[0]?.id).catch(e => { console.error('Failed to load comments:', e); commentsLoadFailed = true; return { comments: [], more: false }; }),
            api.getActivities(issueId, 0, ACTIVITY_PAGE),
            api.getSubIssues(issueId),
            api.getRelations(issueId),
            api.getTicketRitualsStatus(issueId).catch(() => ({ pending_rituals: [], completed_rituals: [] })),
            // A failed list shows a notice in its section, not a failed page.
            api.getAttachments(issueId).catch(e => { console.error('Failed to load attachments:', e); return null; }),
            // Linked documents (CHT-2121). A failure shows a note under
            // Related work rather than failing the page.
            api.getIssueDocuments(issueId).catch(e => { console.error('Failed to load linked documents:', e); return null; }),
        ]);

        const assigner = assignedToMeBy(issue, activities, getCurrentUser()?.id, activities.length >= ACTIVITY_PAGE);
        // Fetch parent issue and sprints in parallel (both depend on issue data)
        const secondaryFetches = [
            issue.parent_id ? api.getIssue(issue.parent_id) : Promise.resolve(null),
            api.getSprints(issue.project_id).catch(e => { console.error('Failed to load sprints:', e); return []; }),
            // The question can be older than the comments shown: get those
            // around the assignment. Your answer can be in either.
            assigner && loadedComments.more
                ? api.getCommentsPage(issueId, { since: askedFrom(assigner, issue), limit: COMMENTS_SINCE_MAX })
                    .then(around => [...around, ...loadedComments.comments])
                    .catch(e => { console.error('Failed to load the question:', e); return loadedComments.comments; })
                : Promise.resolve(loadedComments.comments),
        ];
        const [parentIssue, projectSprints, recentComments] = await Promise.all(secondaryFetches);

        // Last await above: from here to the end of the try, rendering is
        // synchronous, so these checks cannot go stale before it finishes.
        if (navigationId !== viewIssueNavigationId) return 'dropped';
        // A live refresh of this issue that started after this navigation
        // has already rendered newer data: keep it (CHT-1492). Take the
        // history entry this navigation owes, so Back still works.
        if (!refresh && lastRefreshRender.issueId === issueId && lastRefreshRender.seq > refreshSeq) {
            if (pushHistory && !historyPushed) {
                // The identifier on screen is the newer one (the issue may
                // have moved project since this fetch).
                const shown = getCurrentDetailIssue()?.identifier || issue.identifier;
                history.pushState({ issueId, view: getCurrentView(), ...(byNumberIssueId === issueId ? { byNumber: true } : {}) }, '', `/issue/${shown}`);
            }
            return 'dropped';
        }
        let restoreFocus = null;
        // The rich editor has no id; where its caret was (CHT-2028).
        let restoreComposer = null;
        let restoreScrollY = null;
        let restoreAnswerFocus = false;
        if (refresh) {
            if (refreshSeq !== viewIssueRefreshSeq) return 'dropped';
            if (!isShowingIssueDetail(issueId)) return 'dropped';
            const blocker = detailRefreshBlocker();
            if (blocker) return deferRefresh(blocker);
            restoreScrollY = window.scrollY;
            restoreComposer = captureComposerFocus('new-comment');
            restoreAnswerFocus = Boolean(document.activeElement?.classList.contains('reassign-back-btn'));
            restoreFocus = captureFieldFocus(document.getElementById('issue-detail-view'));
        }

        // Store ritual status for renderTicketRituals (avoids duplicate API call)
        currentTicketRituals = ritualStatus;

        // Update URL
        if (pushHistory && !historyPushed) {
            history.pushState({ issueId, view: getCurrentView(), ...(byNumberIssueId === issueId ? { byNumber: true } : {}) }, '', `/issue/${issue.identifier}`);
        }

        // Store current issue for inline editing
        setCurrentDetailIssue(issue);
        setCurrentDetailSprints(projectSprints);
        // This issue's project becomes the current one, which Back to its
        // address (no ?project=) cannot restore (CHT-2158). Only here,
        // once the load is known current, never on the row paint (PR #703
        // review I2). Also on a live refresh: an issue moved to another
        // project takes the switcher with it.
        followDetailProject(issue.project_id, { kind: 'issue', refs: [issue.identifier, issue.id, pathRef] });

        // A full render is by definition up to date — clear any remote
        // activity stashed while an editor was open (CHT-1214).
        pendingRemoteRefresh = false;
        remoteIssueDuringEdit = null;

        document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
        const detailView = document.getElementById('issue-detail-view');
        detailView.classList.remove('hidden');

        const backView = getCurrentView() || 'my-issues';
        const project = getProjects().find(p => p.id === issue.project_id);
        const assignee = issue.assignee_id ? getAssigneeById(issue.assignee_id) : null;
        const assigneeName = assignee ? formatAssigneeName(assignee) : null;
        // Not to someone who can no longer take it. The list is this team's:
        // for another team's issue, let the server say.
        const giver = assigner && (!project || canBeAssigned(assigner.id)) ? assigner : null;
        const ask = askWith(giver, issue, recentComments, getCurrentUser()?.id);
        const drawTimeline = (loaded) => renderTimeline({
            comments: loaded.comments, moreComments: loaded.more, activities, ritualStatus, commentsLoadFailed, issueId: issue.id,
            gateRitualName: gateFocusRitual(ritualStatus, { canAct: canApproveAttestations() })?.name || null,
            activitiesTruncated: activities.length >= ACTIVITY_PAGE,
        }, {
            formatText: (a) => formatActivityText(a, {
                identifierOf: (id) => (id === issue.parent_id ? issue.parent_identifier : undefined),
            }),
            formatActor: formatActivityActor,
        });
        // Earlier comments may have been added while this was loading.
        const shownComments = kept && timelineShown === kept ? joinComments(kept, loadedComments) : loadedComments;
        timelineShown = { issueId: issue.id, ...shownComments, draw: drawTimeline };
        const currentSprint = issue.sprint_id ? projectSprints.find(s => s.id === issue.sprint_id) : null;

        // Compute prev/next navigation from the list the user actually
        // navigated from (Issues/Board/Dashboard/Sprint each set this before
        // routing into an issue) rather than the Issues-view-only global
        // issues array, which was stale or empty when arriving from Board,
        // Dashboard, or a Sprint (CHT-1211 item 2).
        const nav = computeDetailNav(issue.id);
        const { prevIssue, nextIssue } = nav;

        goToTop();
        markDetailLoading(false);
        detailView.querySelector('#issue-detail-content').innerHTML = `
            <div class="detail-layout">
                <div class="detail-main">
                    <div id="ticket-gate-sticky" class="ticket-gate-sticky hidden" role="region" aria-label="Rituals waiting on you"></div>
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${escapeAttr(backView)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${renderDetailNavArrows(nav)}
                        <span class="issue-detail-breadcrumb">${project ? escapeHtml(project.name) : 'Project'} › ${escapeHtml(issue.identifier)}</span>
                        <a class="issue-chat-link" href="/issue/${encodeURIComponent(issue.identifier)}/chat" data-action="open-channel" data-kind="issue" data-ref="${escapeAttr(issue.identifier)}" title="This ticket's comments as a live chat">Chat</a>
                    </div>

                    <h1 class="issue-detail-title">${escapeHtml(issue.title)}</h1>
                    <div class="issue-state" role="group" aria-label="Status, assignee and priority">
                    <div class="property-row" data-field="status" data-action="show-detail-dropdown" data-dropdown-type="status" data-issue-id="${escapeAttr(issue.id)}">
                        <span class="property-label sr-only" id="issue-state-status-label">Status</span>
                        <button class="property-value" id="issue-state-status" aria-labelledby="issue-state-status-label issue-state-status">
                            ${getStatusIcon(issue.status)}
                            <span>${formatStatus(issue.status)}</span>
                        </button>
                    </div>
                    <div class="property-row" data-field="assignee" data-action="show-detail-dropdown" data-dropdown-type="assignee" data-issue-id="${escapeAttr(issue.id)}">
                        <span class="property-label sr-only" id="issue-state-assignee-label">Assignee</span>
                        <button class="property-value" id="issue-state-assignee" aria-labelledby="issue-state-assignee-label issue-state-assignee">
                            ${assigneeName ? `${renderAvatar(assignee, 'avatar-small')}<span>${escapeHtml(assigneeName)}</span>` : `<span class="text-muted">Unassigned</span>`}
                        </button>
                    </div>
                    <div class="property-row" data-field="priority" data-action="show-detail-dropdown" data-dropdown-type="priority" data-issue-id="${escapeAttr(issue.id)}">
                        <span class="property-label sr-only" id="issue-state-priority-label">Priority</span>
                        <button class="property-value" id="issue-state-priority" aria-labelledby="issue-state-priority-label issue-state-priority">
                            ${getPriorityIcon(issue.priority)}
                            <span>${formatPriority(issue.priority)}</span>
                        </button>
                    </div>
                    ${giver && !ask ? renderReassignBack(issue, giver) : ''}
                    </div>

                    ${parentIssue ? `
                    <div class="parent-issue-link">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                        Sub-issue of <a href="/issue/${encodeURIComponent(parentIssue.identifier)}" data-action="navigate-issue" data-issue-id="${escapeAttr(parentIssue.id)}" data-identifier="${escapeAttr(parentIssue.identifier)}">${parentIssue.identifier}: ${escapeHtml(parentIssue.title)}</a>
                    </div>
                    ` : ''}

                    ${ask ? renderAsk(issue, giver, ask) : ''}
                    <div id="ticket-gate" class="ticket-gate-slot hidden"></div>
                    <div id="ticket-gate-live" class="sr-only" role="status" aria-live="polite"></div>

                    <div class="issue-detail-description">
                        <div class="section-header description-edit-row">
                            <button type="button" class="description-edit-btn${getDescriptionDraft(issue.id) ? ' has-draft' : ''}" data-action="edit-description" data-issue-id="${escapeAttr(issue.id)}">
                                ${descriptionEditLabel(!!getDescriptionDraft(issue.id))}
                            </button>
                        </div>
                        <div class="description-content markdown-body ${!issue.description ? 'empty' : ''}" data-action="edit-description" data-issue-id="${escapeAttr(issue.id)}">
                            ${issue.description ? renderDescriptionContent(issue.description) : '<span class="add-description-link">Add description...</span>'}
                        </div>
                    </div>

                    ${renderAttachmentsSection(issue.id, attachments, attachmentViewer(issue))}

                    ${renderRelatedWork(issue, subIssues, relations, { formatEstimate, documents: linkedDocuments })}

                    ${drawTimeline(shownComments)}
                    <div id="timeline-live" class="sr-only" role="status" aria-live="polite"></div>

                    <form class="comment-form comment-form-sticky" data-action="save-comment" data-issue-id="${escapeAttr(issue.id)}">
                        <div class="comment-box">
                            <textarea id="new-comment" placeholder="Add a comment…" aria-label="Add a comment" rows="1"></textarea>
                            <div id="mention-suggestions" class="mention-suggestions hidden"></div>
                            <div class="comment-box-foot">
                                <span class="toolbar-spacer"></span>
                                <button type="submit" class="icon-btn comment-submit-btn" aria-label="Comment" title="Comment (${/Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl'}+Enter)">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
                                </button>
                            </div>
                        </div>
                    </form>
                </div>

                <aside class="detail-sidebar">
                    <div class="detail-sidebar-inner">
                    <div class="sidebar-section">
                        <h4>Details</h4>

                        <div class="property-row" data-field="type" data-action="show-detail-dropdown" data-dropdown-type="type" data-issue-id="${escapeAttr(issue.id)}">
                            <span class="property-label">Type</span>
                            <button class="property-value">
                                <span class="issue-type-badge type-${issue.issue_type || 'task'}">${formatIssueType(issue.issue_type)}</span>
                            </button>
                        </div>

                        <div class="property-row" data-field="sprint" data-action="show-detail-dropdown" data-dropdown-type="sprint" data-issue-id="${escapeAttr(issue.id)}">
                            <span class="property-label">Sprint</span>
                            <button class="property-value">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                                <span>${currentSprint ? escapeHtml(currentSprint.name) : '<span class="text-muted">No Sprint</span>'}</span>
                            </button>
                        </div>

                        <div class="property-row" data-field="labels" data-action="show-detail-dropdown" data-dropdown-type="labels" data-issue-id="${escapeAttr(issue.id)}">
                            <span class="property-label">Labels</span>
                            <button class="property-value property-labels-btn">
                                ${issue.labels && issue.labels.length > 0
                                    ? issue.labels.map(label => `
                                        <span class="issue-label" style="background: ${sanitizeColor(label.color)}20; color: ${sanitizeColor(label.color)}">${escapeHtml(label.name)}</span>
                                    `).join('')
                                    : '<span class="text-muted">No Labels</span>'
                                }
                            </button>
                        </div>

                        ${project ? `
                        <div class="property-row">
                            <span class="property-label">Project</span>
                            <span class="property-value-static">${escapeHtml(project.name)}</span>
                        </div>
                        ` : ''}

                        <div class="property-row" data-field="estimate" data-action="show-detail-dropdown" data-dropdown-type="estimate" data-issue-id="${escapeAttr(issue.id)}">
                            <span class="property-label">Estimate</span>
                            <button class="property-value${isOutOfScale(issue.estimate, issue.project_id) ? ' out-of-scale' : ''}" ${isOutOfScale(issue.estimate, issue.project_id) ? 'title="Estimate outside current scale"' : ''}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                                <span>${formatEstimate(issue.estimate, issue.project_id)}</span>
                            </button>
                        </div>

                        ${issue.due_date ? `
                        <div class="property-row">
                            <span class="property-label">Due date</span>
                            <span class="property-value-static">${new Date(issue.due_date).toLocaleDateString()}</span>
                        </div>
                        ` : ''}

                        <div class="property-row">
                            <span class="property-label">Created by</span>
                            <span class="property-value-static">${issue.creator ? renderAvatar(issue.creator, 'avatar-small') : ''}<span>${escapeHtml(issue.creator_name || 'Unknown')}</span> ${renderPrincipalBadge(issue.creator)}</span>
                        </div>

                        <div class="property-row">
                            <span class="property-label">Created</span>
                            <span class="property-value-static">${new Date(issue.created_at).toLocaleDateString()}</span>
                        </div>
                    </div>

                    <div class="sidebar-section sidebar-actions toolbar" aria-label="Issue actions">
                        <button class="icon-btn" data-action="edit" data-issue-id="${escapeAttr(issue.id)}" title="Edit all fields" aria-label="Edit all fields">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <label class="icon-btn" title="Attach files">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
                            <input type="file" multiple class="sr-only" data-action="pick-attachments" data-issue-id="${escapeAttr(issue.id)}" aria-label="Attach files">
                        </label>
                        <button class="icon-btn" data-action="show-issue-description-revisions" data-issue-id="${escapeAttr(issue.id)}" title="Description history" aria-label="Description history">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                        </button>
                        <button class="icon-btn icon-btn-danger" data-action="delete" data-issue-id="${escapeAttr(issue.id)}" title="Delete issue" aria-label="Delete issue">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                        </button>
                    </div>
                    </div>
                </aside>
            </div>
        `;

        // Clean up previous detail view listeners (CHT-1102)
        if (detailAbortController) detailAbortController.abort();
        detailAbortController = new AbortController();
        const { signal: detailSignal } = detailAbortController;

        // Render ticket rituals (data already fetched in Promise.all above)
        // Watch first, so the previous ticket's scroll state can't show
        // this ticket's bar over its own panel.
        observeGatePanel();
        renderTicketRituals(issue.id);
        setupMentionAutocomplete('new-comment', 'mention-suggestions', { projectId: issue.project_id });
        setupQuoteComment({ signal: detailSignal });
        setupRelatedAddMenu(detailSignal);
        setupAttachmentDrop(detailView.querySelector('.detail-main'), issue.id, detailSignal);
        hydrateAttachments(detailView);

        // Cmd/Ctrl+Enter to submit comment + draft persistence (CHT-1041)
        const commentTextarea = document.getElementById('new-comment');
        if (commentTextarea) {
            trackComposition(commentTextarea, detailSignal);
            // Restore draft comment if available
            const savedDraft = getCommentDraft(issue.id);
            if (savedDraft) {
                commentTextarea.value = savedDraft;
            }
            // Save draft on input
            commentTextarea.addEventListener('input', () => {
                setCommentDraft(issue.id, commentTextarea.value);
            });
            commentTextarea.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    commentTextarea.closest('form')?.requestSubmit();
                }
            });
            // The rich editor over the textarea (CHT-2028), after the draft
            // is restored so it opens with it.
            attachRichComposer('new-comment', {
                signal: detailSignal,
                mentionContext: { projectId: issue.project_id },
                placeholder: 'Add a comment…',
                restore: restoreComposer,
            });
        }

        // Set up prev/next keyboard navigation
        detailNavPrevId = prevIssue ? prevIssue.id : null;
        detailNavNextId = nextIssue ? nextIssue.id : null;
        // Opened from outside any list: find its neighbours by number, which
        // refreshDetailNavArrows() then shows (CHT-2206). Not awaited.
        loadNumberNeighbors(issue);
        const detailKeyHandler = (e) => {
            // Quote selected text into comment (CHT-1173)
            if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === '>' || e.key === '.' || e.code === 'Period')) {
                if (quoteSelectionIntoComment()) {
                    e.preventDefault();
                    return;
                }
            }
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            if (document.getElementById('issue-detail-view').classList.contains('hidden')) return;
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT' || e.target.isContentEditable) return;
            if (document.querySelector('.modal-overlay:not(.hidden)')) return;
            if (document.querySelector('.description-inline-editor')) return;
            // An open inline field dropdown (opened here via s/p/a/l/e/t) owns
            // the keyboard — yield so prev/next nav or a metadata shortcut can't
            // fire underneath it and leave the dropdown floating over a
            // different issue, whose baked-in issue-id a later Enter would then
            // wrongly update (CHT-1290 review finding 1).
            if (isInlineDropdownOpen()) return;
            const step = computeDetailNav(getCurrentDetailIssue()?.id).byNumber ? viewIssueByNumber : viewIssue;
            if (e.key === 'ArrowLeft' && detailNavPrevId) {
                e.preventDefault();
                step(detailNavPrevId);
            } else if (e.key === 'ArrowRight' && detailNavNextId) {
                e.preventDefault();
                step(detailNavNextId);
            } else if (e.key === 'c') {
                e.preventDefault();
                e.stopImmediatePropagation();
                focusComposer('new-comment');
            } else if (e.key === 'j') {
                e.preventDefault();
                e.stopImmediatePropagation();
                navigateAdjacentIssue(1);
            } else if (e.key === 'k') {
                e.preventDefault();
                e.stopImmediatePropagation();
                navigateAdjacentIssue(-1);
            } else if (e.key === 'd') {
                // Keyboard path into description editing (CHT-1214). 'e' is
                // deliberately left alone here — it's parked as a product
                // decision (CHT-1215) since it already means Estimate on this
                // view vs. Edit Issue on the list. This reuses the existing
                // edit-description click wiring rather than inventing a new
                // entry point.
                e.preventDefault();
                document.querySelector('[data-action="edit-description"]')?.click();
            }

            // Metadata keyboard shortcuts — click the property row to open its dropdown
            const shortcuts = { s: 'status', p: 'priority', a: 'assignee', l: 'labels', e: 'estimate', t: 'type' };
            const field = shortcuts[e.key];
            if (field) {
                const row = document.querySelector(`.property-row[data-field="${field}"]`);
                if (row) {
                    e.preventDefault();
                    row.click();
                }
            }
        };
        document.addEventListener('keydown', detailKeyHandler, { signal: detailSignal });

        fitAsk();
        restoreFieldFocus(restoreFocus);
        if (restoreAnswerFocus) document.querySelector('.reassign-back-btn')?.focus({ preventScroll: true });
        // The innerHTML swap can collapse and regrow the page; put the
        // reader back where they were.
        if (restoreScrollY !== null) {
            window.scrollTo(0, restoreScrollY);
        }
        // Recorded only once a refresh has rendered (CHT-1492).
        if (refresh) lastRefreshRender = { seq: refreshSeq, issueId };
        return 'rendered';
    } catch (e) {
        if (refresh) {
            // A failed background refresh leaves the current render in
            // place; an error toast for an action the user never took is
            // noise (and an issue:deleted handler covers the 404 case).
            console.error('Failed to refresh issue detail:', e);
        } else {
            // A load the user already left (opened another issue, went Back)
            // says nothing (CHT-1899 review M4).
            if (navigationId !== viewIssueNavigationId) return 'dropped';
            markDetailLoading(false);
            // Its address is up already (a link, Back) and nothing of it is
            // on screen: the page says so, where the last one stood (CHT-2210).
            if (!pushHistory && switching && !painted) {
                showIssueUnavailable(pathRef || window.location.pathname.split('/')[2] || issueId, e);
                return 'unavailable';
            }
            showApiError('load issue', e);
            // The row painted at once must not sit there loading forever.
            const fromRow = document.querySelector('#issue-detail-content .detail-from-row .issue-detail-description');
            if (fromRow) {
                const gone = GONE_STATUSES.has(e?.status);
                fromRow.innerHTML = renderEmptyState(gone ? {
                    icon: EMPTY_ICONS.issues,
                    heading: 'Issue not found',
                    description: 'It may have been deleted, or you no longer have access to it',
                    variant: 'error',
                } : {
                    icon: EMPTY_ICONS.issues,
                    heading: 'Failed to load issue',
                    description: 'Check your connection and try again',
                    cta: { label: 'Retry', action: 'retry-issue-comments', data: { 'issue-id': issueId } },
                    variant: 'error',
                });
            }
        }
        return 'failed';
    }
}


// ============================================================================
// Issue Detail Actions (CHT-666)
// Extracted from app.js: comments, description editing, relations
// ============================================================================

/**
 * Add a comment to an issue.
 */
export async function handleAddComment(event, issueId) {
    event.preventDefault();
    if (commentSubmitting) return false;

    const content = document.getElementById('new-comment').value;

    // Clear draft and box early, so a re-render while the post is in
    // flight (a live refresh) restores neither: not from the draft
    // (CHT-1041), nor as typed text kept across the refresh (CHT-2157).
    setCommentDraft(issueId, null);
    document.getElementById('new-comment').value = '';
    commentSubmitting = true;
    try {
        const created = await api.createComment(issueId, content);
        // Toasts before the refresh, as on documents, so a slow refresh
        // does not hold back the @mention warnings (CHT-1743).
        showToast('Comment added!', 'success');
        // @handles that reached nobody (CHT-1743)
        showMentionWarnings(created);
        await viewIssue(issueId);
    } catch (e) {
        // Restore draft and box on failure so user doesn't lose their comment
        // (unless the viewer has typed something newer meanwhile, CHT-2157)
        if (restoreUnsentComment('new-comment', content)) setCommentDraft(issueId, content);
        showApiError('add comment', e);
    } finally {
        commentSubmitting = false;
    }
    return false;
}

/**
 * Inline description editing — replaces description content in-place.
 */
export async function editDescription(issueId) {
    const issue = getCurrentDetailIssue() || await api.getIssue(issueId);
    const section = document.querySelector('.issue-detail-description');
    if (!section) return;
    // Prevent double-click from creating duplicate editors
    if (section.querySelector('.description-inline-editor')) return;

    // Hide the section header (Edit button) while editing
    const header = section.querySelector('.section-header');
    if (header) header.style.display = 'none';

    const contentDiv = section.querySelector('.description-content');
    if (!contentDiv) return;

    // Replace content with inline editor
    contentDiv.innerHTML = `
        <div class="description-inline-editor">
            <div class="editor-tabs">
                <button type="button" class="editor-tab active" id="edit-description-tab-write" data-action="set-description-editor-mode" data-mode="write">Write</button>
                <button type="button" class="editor-tab" id="edit-description-tab-preview" data-action="set-description-editor-mode" data-mode="preview">Preview</button>
            </div>
            <div id="description-draft-warning" class="description-draft-warning hidden"></div>
            <textarea id="edit-description" rows="8" placeholder="Add a description...">${escapeHtml(issue.description || '')}</textarea>
            <div id="edit-description-mention-suggestions" class="mention-suggestions hidden"></div>
            <div id="edit-description-preview" class="markdown-body editor-preview" style="display: none;"></div>
            <div class="description-inline-actions">
                <button type="button" class="btn btn-secondary btn-sm" id="cancel-description-edit">Cancel</button>
                <button type="button" class="btn btn-primary btn-sm" id="save-description-edit">Save</button>
            </div>
        </div>
    `;
    contentDiv.classList.remove('empty');

    const textarea = document.getElementById('edit-description');
    // Restore description draft if available (CHT-1041). If the draft was
    // captured against a description the server no longer has (someone else
    // saved changes since, or this draft is from a previous session), warn
    // instead of silently loading it over the current content (CHT-1214) —
    // a legacy draft with no recorded snapshot (basedOn === null) is treated
    // the same conservative way, since we can't rule out staleness.
    const savedDescDraft = getDescriptionDraft(issueId);
    const draftWarning = document.getElementById('description-draft-warning');
    if (savedDescDraft) {
        textarea.value = savedDescDraft;
        const draftBase = getDescriptionDraftBase(issueId);
        if (draftWarning && (draftBase === null || draftBase !== (issue.description || ''))) {
            draftWarning.textContent = 'This description has changed since your draft — review before saving. If you overwrite it, the current version stays recoverable via Description history.';
            draftWarning.classList.remove('hidden');
        }
    }
    setupMentionAutocomplete('edit-description', 'edit-description-mention-suggestions', { projectId: issue.project_id });
    textarea.addEventListener('input', () => {
        // Save description draft, snapshotted against the description as of
        // when this edit session opened (CHT-1214).
        const val = textarea.value;
        if (val !== (issue.description || '')) {
            setDescriptionDraft(issueId, val, issue.description || '');
        } else {
            setDescriptionDraft(issueId, null);
        }
        const preview = document.getElementById('edit-description-preview');
        if (preview && preview.style.display !== 'none') {
            updateDescriptionPreview();
        }
    });
    // Cmd/Ctrl+Enter to save
    textarea.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            document.getElementById('save-description-edit')?.click();
        }
        if (e.key === 'Escape') {
            e.preventDefault();
            // Don't let the keydown continue to keyboard.js's document-level
            // handler, whose input-field branch blurs the textarea on Escape
            // — after a declined discard-confirm ("keep editing") that blur
            // would leave an open editor with no focus (PR #209 review
            // finding 4).
            e.stopPropagation();
            document.getElementById('cancel-description-edit')?.click();
        }
    });
    textarea.focus();

    // Cancel — restore the read-only view, but only silently discard when
    // there's nothing to lose. If the textarea differs from the saved
    // description, confirm before wiping it (and the recovery draft) —
    // mirroring the confirm() gate deleteIssue already uses for destructive
    // actions. Escape routes through this same handler (CHT-1214).
    document.getElementById('cancel-description-edit').addEventListener('click', () => {
        const currentValue = document.getElementById('edit-description')?.value ?? '';
        const isDirty = currentValue !== (issue.description || '');
        if (isDirty && !confirm('Discard your unsaved description changes?')) {
            return;
        }
        setDescriptionDraft(issueId, null);
        // Remote activity (comments, attestations, an issue:updated) may
        // have been suppressed while this editor was open — resync the whole
        // view from the server instead of restoring the pre-edit snapshot,
        // which would leave that activity invisible indefinitely (PR #209
        // review finding 3).
        if (pendingRemoteRefresh) {
            viewIssue(issueId, false);
            return;
        }
        if (header) header.style.display = '';
        // The header's Edit button still says "Draft" if one existed when
        // the editor opened (PR #570 review).
        syncDescriptionDraftBadge(issueId);
        contentDiv.className = `description-content markdown-body ${!issue.description ? 'empty' : ''}`;
        contentDiv.setAttribute('data-action', 'edit-description');
        contentDiv.setAttribute('data-issue-id', issue.id);
        contentDiv.innerHTML = issue.description
            ? renderDescriptionContent(issue.description)
            : '<span class="add-description-link">Add description...</span>';
        // Restore focus to something sensible instead of leaving it on the
        // removed textarea/button (CHT-1214) — no full re-render happens on
        // Cancel, so scroll position is untouched.
        section.querySelector('[data-action="edit-description"]')?.focus();
    });

    // Save — guarded against double-submit (CHT-1214; CHT-1101 only covered
    // the comment form). Scroll position and focus are restored after
    // viewIssue()'s full re-render, which would otherwise drop both.
    //
    // If a remote issue:updated arrived while this editor was open and it
    // changed the description, the first Save is intercepted with the same
    // conflict warning the stale-draft path uses — this is the live-session
    // variant of exactly that scenario, which would otherwise silently
    // last-write-win over the other person's edit (PR #209 review finding 3).
    // Saving again proceeds as an explicit overwrite — safe because every
    // description edit is snapshotted into the revision history (CHT-1243),
    // so the overwritten version stays recoverable via Description history.
    // The remote description the conflict warning was shown for: Save
    // again overwrites only while the remote still matches it, so a third
    // writer after the warning warns again (CHT-1268).
    let remoteConflictWarnedFor = null;
    document.getElementById('save-description-edit').addEventListener('click', async () => {
        const textarea = document.getElementById('edit-description');
        if (!textarea || descriptionSubmittingFor === textarea) return;
        const saveBtn = document.getElementById('save-description-edit');
        descriptionSubmittingFor = textarea;
        if (saveBtn) saveBtn.disabled = true;
        const release = () => {
            if (descriptionSubmittingFor === textarea) descriptionSubmittingFor = null;
            if (saveBtn) saveBtn.disabled = false;
        };
        // Read the issue now rather than trusting live updates alone: a
        // change saved while the socket was down, or with websockets
        // blocked, never reaches remoteIssueDuringEdit (CHT-2179). If the
        // read fails, the last live update is what we have; a read that
        // hangs does not hold Save: after the timeout the save goes on
        // with the live update.
        let remote = remoteIssueDuringEdit;
        let timer;
        try {
            remote = await Promise.race([
                api.getIssue(issueId),
                new Promise(resolve => { timer = setTimeout(() => resolve(null), DESCRIPTION_SAVE_READ_TIMEOUT_MS); }),
            ]) || remote;
        } catch {
            // keep the live update
        } finally {
            clearTimeout(timer);
        }
        // Canceled, or navigated away, while the read was out: this save
        // is abandoned rather than written from an editor that is gone
        // (PR #710 review I2, I3).
        if (!textarea.isConnected) {
            release();
            return;
        }
        // What is in the box now, including anything typed during the
        // read (PR #710 review I4).
        const description = textarea.value;
        const remoteDescription = remote ? (remote.description || '') : null;
        // The remote already holding exactly this text is no conflict
        // (PR #580 review I2).
        if (remoteDescription !== null && remoteDescription !== (issue.description || '')
            && remoteDescription !== description && remoteDescription !== remoteConflictWarnedFor) {
            release();
            const again = remoteConflictWarnedFor !== null;
            remoteConflictWarnedFor = remoteDescription;
            const warnEl = document.getElementById('description-draft-warning');
            if (warnEl) {
                warnEl.textContent = again
                    ? 'This description was changed AGAIN by someone else since the last warning, so nothing was saved. Review your text, then Save again to overwrite their newer version. It will stay recoverable via Description history.'
                    : 'This description was changed by someone else while you were editing, so nothing was saved. Review your text, then Save again to overwrite their version. It will stay recoverable via Description history.';
                warnEl.scrollIntoView?.({ block: 'nearest' });
                warnEl.classList.remove('hidden');
            }
            return;
        }
        const scrollY = window.scrollY;
        try {
            const saved = await api.updateIssue(issueId, { description });
            // Text typed during the request stays a draft, now based on the
            // description just saved, so the next Edit does not take this
            // save for someone else's change (PR #710 re-review N1, N2).
            const stored = getDescriptionDraft(issueId);
            if (!stored || stored === description) {
                setDescriptionDraft(issueId, null);
            } else {
                setDescriptionDraft(issueId, stored, description);
            }
            showToast('Description updated', 'success');
            showMentionWarnings(saved);
            // Re-render only while this editor is still the one on screen:
            // someone who moved on meanwhile, to another issue or to a list
            // (which only hides the detail view), is not pulled back
            // (PR #710 review I3).
            const detailView = document.getElementById('issue-detail-view');
            if (textarea.isConnected && !detailView?.classList.contains('hidden')
                && getCurrentDetailIssue()?.id === issueId) {
                await viewIssue(issueId, false);
                window.scrollTo(0, scrollY);
                document.querySelector('.issue-detail-description [data-action="edit-description"]')?.focus();
            }
        } catch (e) {
            showApiError('update description', e);
        } finally {
            // On success this button no longer exists (viewIssue replaced
            // it); on failure the editor stays open with this same button,
            // and it must not be left permanently disabled after a retry-able
            // failure.
            release();
        }
    });
}

function updateDescriptionPreview() {
    const textarea = document.getElementById('edit-description');
    const preview = document.getElementById('edit-description-preview');
    if (!textarea || !preview) return;
    const value = textarea.value.trim();
    preview.innerHTML = value
        ? renderDescriptionContent(value)
        : '<span class="text-muted">Nothing to preview.</span>';
}

/**
 * Switch description editor between write and preview modes.
 */
export function setDescriptionEditorMode(mode) {
    const writeTab = document.getElementById('edit-description-tab-write');
    const previewTab = document.getElementById('edit-description-tab-preview');
    const textarea = document.getElementById('edit-description');
    const preview = document.getElementById('edit-description-preview');
    if (!writeTab || !previewTab || !textarea || !preview) return;

    const isPreview = mode === 'preview';
    writeTab.classList.toggle('active', !isPreview);
    previewTab.classList.toggle('active', isPreview);
    textarea.style.display = isPreview ? 'none' : 'block';
    preview.style.display = isPreview ? 'block' : 'none';

    if (isPreview) {
        updateDescriptionPreview();
    } else {
        textarea.focus();
    }
}

/**
 * Show modal to add a relation to an issue.
 */
export function showAddRelationModal(issueId) {
    document.getElementById('modal-title').textContent = 'Add Relation';
    document.getElementById('modal-content').innerHTML = `
        <form data-action="handle-add-relation" data-issue-id="${escapeAttr(issueId)}">
            <div class="form-group">
                <label for="relation-type">Relation Type</label>
                <select id="relation-type" required>
                    <option value="blocks">Blocks</option>
                    <option value="blocked_by">Blocked by</option>
                    <option value="relates_to">Relates to</option>
                </select>
            </div>
            <div class="form-group">
                <label for="relation-issue-search">Search Issues</label>
                <input type="text" id="relation-issue-search" placeholder="Search by title or ID..." data-action="search-issues-to-relate" data-issue-id="${escapeAttr(issueId)}">
                <input type="hidden" id="selected-related-issue-id">
            </div>
            <div id="relation-search-results" class="link-results">
                <p class="empty-state-small">Enter a search term to find issues</p>
            </div>
            <div id="selected-issue-display" class="selected-issue-display" style="display: none;">
                <span class="selected-issue-label">Selected:</span>
                <span id="selected-issue-info"></span>
                <button type="button" class="btn btn-danger btn-tiny" data-action="clear-selected-relation" aria-label="Clear the selected issue" title="Clear the selected issue">&#215;</button>
            </div>
            <button type="submit" class="btn btn-primary" id="add-relation-btn" disabled>Add Relation</button>
        </form>
    `;
    showModal();
    document.getElementById('relation-issue-search').focus();
}

/**
 * Search for issues to add as a relation.
 */
export async function searchIssuesToRelate(query, currentIssueId) {
    const resultsDiv = document.getElementById('relation-search-results');
    if (!query || query.length < 2) {
        resultsDiv.innerHTML = '<p class="empty-state-small">Enter a search term to find issues</p>';
        return;
    }

    try {
        const teamId = getCurrentTeam()?.id;
        const issues = await api.searchIssues(teamId, query);
        const filteredIssues = issues.filter(issue => issue.id !== currentIssueId);

        if (filteredIssues.length === 0) {
            resultsDiv.innerHTML = '<p class="empty-state-small">No issues found</p>';
            return;
        }

        resultsDiv.innerHTML = filteredIssues.map(issue => `
            <div class="link-result-item" data-action="select-issue-for-relation" data-issue-id="${escapeAttr(issue.id)}" data-identifier="${escapeAttr(issue.identifier)}" data-title="${escapeAttr(issue.title)}">
                <span class="link-result-id">${escapeHtml(issue.identifier)}</span>
                <span class="link-result-title">${escapeHtml(issue.title)}</span>
            </div>
        `).join('');
    } catch {
        resultsDiv.innerHTML = '<p class="empty-state-small error">Error searching issues</p>';
    }
}

/**
 * Select an issue from relation search results.
 */
export function selectIssueForRelation(issueId, identifier, title) {
    document.getElementById('selected-related-issue-id').value = issueId;
    document.getElementById('selected-issue-info').textContent = `${identifier}: ${title}`;
    document.getElementById('selected-issue-display').style.display = 'flex';
    document.getElementById('relation-search-results').style.display = 'none';
    document.getElementById('relation-issue-search').value = identifier;
    document.getElementById('add-relation-btn').disabled = false;
}

/**
 * Clear the selected relation issue.
 */
export function clearSelectedRelation() {
    document.getElementById('selected-related-issue-id').value = '';
    document.getElementById('selected-issue-display').style.display = 'none';
    document.getElementById('relation-search-results').style.display = 'block';
    document.getElementById('relation-issue-search').value = '';
    document.getElementById('add-relation-btn').disabled = true;
    document.getElementById('relation-issue-search').focus();
}

/**
 * Add a relation between two issues.
 */
export async function handleAddRelation(event, issueId) {
    event.preventDefault();
    const relationType = document.getElementById('relation-type').value;
    const relatedIssueId = document.getElementById('selected-related-issue-id').value;

    if (!relatedIssueId) {
        showToast('Please select an issue', 'error');
        return false;
    }

    try {
        if (relationType === 'blocked_by') {
            await api.createRelation(relatedIssueId, issueId, 'blocks');
        } else {
            await api.createRelation(issueId, relatedIssueId, relationType);
        }

        closeModal();
        showToast('Relation added', 'success');
        viewIssue(issueId);
    } catch (e) {
        showApiError('add relation', e);
    }
    return false;
}

/**
 * Delete a relation from an issue.
 */
export async function deleteRelation(issueId, relationId) {
    try {
        await api.deleteRelation(issueId, relationId);
        showToast('Relation removed', 'success');
        viewIssue(issueId);
    } catch (e) {
        showApiError('remove relation', e);
    }
}

// ============================================================================
// Issue detail hotkeys (CHT-1087)
// ============================================================================

/**
 * Navigate to the next or previous issue in the current list.
 * @param {number} direction - 1 for next, -1 for previous
 */
function navigateAdjacentIssue(direction) {
    const currentIssue = getCurrentDetailIssue();
    if (!currentIssue) return;

    // Navigate within the list the user actually arrived from (CHT-1211 item 2)
    const issues = getDetailNavContext() || [];
    const currentIndex = byNumberIssueId === currentIssue.id ? -1 : issues.findIndex(i => i.id === currentIssue.id);
    if (currentIndex === -1) {
        // Opened from a link: step by issue number instead (CHT-2206).
        const nav = computeDetailNav(currentIssue.id);
        const target = direction > 0 ? nav.nextIssue : nav.prevIssue;
        if (nav.byNumber && target) viewIssueByNumber(target.id);
        return;
    }

    const nextIndex = currentIndex + direction;
    if (nextIndex < 0 || nextIndex >= issues.length) return;

    viewIssue(issues[nextIndex].id);
}


// ============================================================================
// Event delegation actions
// ============================================================================

/**
 * A plain click opens the document in the app; a modified click keeps the
 * link's own new-tab behaviour.
 */
function openDocumentLink(event, documentId) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button === 1) return;
    event.preventDefault();
    viewDocument(documentId);
}

registerActions({
    // A by-number arrow (CHT-2206). Modified clicks are ignored, as on
    // the list arrows (navigate-issue), which are buttons too.
    'navigate-issue-by-number': (event, data) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1) return;
        event.preventDefault();
        viewIssueByNumber(data.issueId);
    },
    'retry-issue-path': (_event, data) => {
        const btn = document.querySelector('.issue-unavailable .empty-state-cta');
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Retrying…';
        }
        viewIssueByPath(data.ref);
    },
    'show-earlier-comments': (event, data) => {
        if (event.type === 'click') showEarlierComments(data.issueId);
    },
    'retry-issue-comments': (_event, data) => {
        // Simplest correct fix (CHT-1224, mirrors documents.js's
        // retry-document-comments): re-run the whole detail-view load rather
        // than surgically re-fetching just comments and re-wiring whatever
        // that section's own listeners would need.
        viewIssue(data.issueId, false);
    },
    'show-detail-dropdown': (event, data, target) => {
        showDetailDropdown(event, data.dropdownType, data.issueId, target);
    },
    'edit-description': (event, data) => {
        // The click-to-edit affordance now covers the populated-description
        // case too (CHT-1214), not just the empty state — guard against two
        // things that would otherwise misfire as "open the editor":
        // (1) clicking an issue-ref <a> inside the rendered markdown, which
        // should navigate instead, and (2) the click that ends a text
        // selection (e.g. before using the quote-comment tooltip), which
        // would otherwise destroy the very selection the user just made.
        if (event.target.closest('a')) return;
        const selection = window.getSelection();
        if (selection && !selection.isCollapsed && selection.toString().trim()) return;
        editDescription(data.issueId);
    },
    'open-gate-document': (event, data) => openDocumentLink(event, data.documentId),
    'open-linked-document': (event, data) => openDocumentLink(event, data.documentId),
    'scroll-to-ticket-gate': () => {
        scrollToTicketGate();
    },
    'save-comment': (event, data) => {
        handleAddComment(event, data.issueId);
    },
    'show-add-relation-modal': (_event, data) => {
        closeRelatedAddMenu();
        showAddRelationModal(data.issueId);
    },
    'remove-relation': (_event, data) => {
        deleteRelation(data.issueId, data.relationId);
    },
    'show-create-sub-issue-modal': (_event, data) => {
        closeRelatedAddMenu();
        showCreateSubIssueModal(data.issueId, data.projectId);
    },
    'handle-add-relation': (event, data) => {
        handleAddRelation(event, data.issueId);
    },
    'search-issues-to-relate': (_event, data, target) => {
        searchIssuesToRelate(target.value, data.issueId);
    },
    'select-issue-for-relation': (_event, data) => {
        selectIssueForRelation(data.issueId, data.identifier, data.title);
    },
    'clear-selected-relation': () => {
        clearSelectedRelation();
    },
    'set-description-editor-mode': (_event, data) => {
        setDescriptionEditorMode(data.mode);
    },
    'scroll-to-comments': (event) => {
        event.preventDefault();
        document.getElementById('comments-section')?.scrollIntoView({ behavior: 'smooth' });
    },
    'navigate-prev-issue': () => navigateAdjacentIssue(-1),
    'navigate-next-issue': () => navigateAdjacentIssue(1),
    'edit': (_event, data) => showEditIssueModal(data.issueId),
    'delete': (_event, data) => deleteIssue(data.issueId),
});
