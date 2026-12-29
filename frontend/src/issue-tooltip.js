/**
 * Issue tooltip module - shows preview microcard on hover over issue links
 */

import { escapeHtml } from './utils.js';
import { fieldShown, typeIsSet } from './hidden-fields.js';

// Cache for fetched issues to avoid repeated API calls
const issueCache = new Map();
const CACHE_TTL = 60000; // 1 minute
const MAX_CACHE_SIZE = 100; // Prevent unbounded growth

// Current tooltip element
let tooltipEl = null;
let hideTimeout = null;
let showTimeout = null;
let currentIdentifier = null;
let currentLink = null;
let listenersRegistered = false;
// Bumped for an identifier by every live update about it, so a fetch that
// started before the update is neither cached nor shown (PR #718 review 1).
const generations = new Map();
class StaleIssueError extends Error {}

// Watches the page while a card is open, so a card whose link was
// re-rendered away is hidden instead of floating on (CHT-2191).
let anchorObserver = null;

// Status and priority colours come from the CSS tokens (CHT-2042), so the
// tooltip matches every other status mark in both themes.
const STATUS_COLORS = {
    backlog: 'var(--status-backlog)',
    todo: 'var(--status-todo)',
    in_progress: 'var(--status-in-progress)',
    in_review: 'var(--status-in-review)',
    done: 'var(--status-done)',
    canceled: 'var(--status-canceled)',
};

const PRIORITY_COLORS = {
    urgent: 'var(--priority-urgent)',
    high: 'var(--priority-high)',
    medium: 'var(--priority-medium)',
    low: 'var(--priority-low)',
    no_priority: 'var(--priority-none)',
};

// Default dependencies (can be overridden for testing)
const defaultDeps = {
    api: null,
};

let deps = { ...defaultDeps };

/**
 * Initialize the tooltip system
 * @param {Object} dependencies - { api, getStatusColor, getPriorityColor }
 */
export function initIssueTooltip(dependencies = {}) {
    deps = { ...defaultDeps, ...dependencies };

    // Create tooltip element if it doesn't exist
    if (!tooltipEl) {
        tooltipEl = document.createElement('div');
        tooltipEl.className = 'issue-tooltip';
        tooltipEl.style.display = 'none';
        document.body.appendChild(tooltipEl);

        // Keep tooltip visible when hovering over it
        tooltipEl.addEventListener('mouseenter', () => {
            clearTimeout(hideTimeout);
        });
        tooltipEl.addEventListener('mouseleave', () => {
            hideTooltip();
        });
    }

    // Use event delegation on document for all issue links (only register once)
    if (!listenersRegistered) {
        document.addEventListener('mouseover', handleMouseOver);
        document.addEventListener('mouseout', handleMouseOut);
        listenersRegistered = true;
    }
}

/**
 * Handle mouseover events
 */
function handleMouseOver(e) {
    const link = e.target.closest('.issue-link, .activity-issue-link');
    if (!link) return;

    // Extract identifier from href or text content
    const identifier = extractIdentifier(link);
    if (!identifier) return;

    // Don't re-show tooltip for same issue
    if (identifier === currentIdentifier && tooltipEl.style.display !== 'none') {
        clearTimeout(hideTimeout);
        currentLink = link; // the link the pointer is on now (review 5)
        return;
    }

    // Delay showing tooltip slightly to avoid flicker
    clearTimeout(showTimeout);
    showTimeout = setTimeout(() => {
        showTooltip(link, identifier);
    }, 200);
}

/**
 * Handle mouseout events
 */
function handleMouseOut(e) {
    const link = e.target.closest('.issue-link, .activity-issue-link');
    if (!link) return;

    clearTimeout(showTimeout);

    // Delay hiding to allow moving to tooltip
    hideTimeout = setTimeout(() => {
        hideTooltip();
    }, 150);
}

/**
 * Extract issue identifier from link
 */
function extractIdentifier(link) {
    // Try href first (format: #/issue/CHT-123 or /issue/CHT-123)
    const href = link.getAttribute('href') || '';
    const hrefMatch = href.match(/\/issue\/([A-Z]{2,10}-\d+)/);
    if (hrefMatch) return hrefMatch[1];

    // Fall back to text content
    const text = link.textContent.trim();
    const textMatch = text.match(/^([A-Z]{2,10}-\d+)$/);
    if (textMatch) return textMatch[1];

    return null;
}

/**
 * Show tooltip for an issue link
 */
async function showTooltip(link, identifier) {
    if (!link.isConnected) return; // re-rendered away during the delay
    currentIdentifier = identifier;
    currentLink = link;
    watchAnchor();

    // Position tooltip near the link
    placeAt(link);

    // Show loading state
    tooltipEl.innerHTML = `<div class="issue-tooltip-loading">Loading...</div>`;
    tooltipEl.style.display = 'block';

    try {
        const issue = await fetchIssue(identifier);

        // Check if we're still showing this tooltip
        if (currentIdentifier !== identifier) return;
        if (!currentLink?.isConnected) {
            hideTooltip();
            return;
        }

        renderTooltip(issue);
    } catch (e) {
        // Check if we're still showing this tooltip
        if (currentIdentifier !== identifier) return;
        if (!currentLink?.isConnected) {
            hideTooltip();
            return;
        }
        // Changing faster than it loads: keep what is shown (the latest
        // update drew it), never an error over it (PR #718 re-review A).
        if (e instanceof StaleIssueError) {
            if (tooltipEl.querySelector('.issue-tooltip-loading')) hideTooltip();
            return;
        }

        tooltipEl.innerHTML = `<div class="issue-tooltip-error">Could not load issue</div>`;
    }
}

/**
 * Hide the tooltip
 */
export function hideTooltip() {
    clearTimeout(showTimeout);
    clearTimeout(hideTimeout);
    if (tooltipEl) {
        tooltipEl.style.display = 'none';
    }
    currentIdentifier = null;
    currentLink = null;
    if (anchorObserver) {
        anchorObserver.disconnect();
        anchorObserver = null;
    }
}

// Where the tracked link was last placed, in viewport coordinates.
let anchorPoint = null;

/**
 * The link for `identifier` now at the spot the old one occupied, if the
 * redraw put one there; never a hidden link or one elsewhere on the page
 * (PR #718 re-review B).
 */
function findLinkFor(identifier) {
    if (!anchorPoint || typeof document.elementFromPoint !== 'function') return null;
    const el = document.elementFromPoint(anchorPoint.x, anchorPoint.y)?.closest?.('.issue-link, .activity-issue-link');
    return el && extractIdentifier(el) === identifier ? el : null;
}

function placeAt(link) {
    const rect = link.getBoundingClientRect();
    anchorPoint = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    tooltipEl.style.left = `${rect.left + window.scrollX}px`;
    tooltipEl.style.top = `${rect.bottom + window.scrollY + 8}px`;
}

function watchAnchor() {
    if (anchorObserver || typeof MutationObserver === 'undefined') return;
    anchorObserver = new MutationObserver(() => {
        if (!currentLink || currentLink.isConnected) return;
        // A redraw (a feed reloading) usually puts the same link back: the
        // card moves to it. Left open while the pointer is in the card
        // (PR #718 review 2); closed when its issue is gone from the page.
        const replacement = findLinkFor(currentIdentifier);
        if (replacement) {
            currentLink = replacement;
            placeAt(replacement);
        } else if (tooltipEl?.matches?.(':hover')) {
            // Left for the pointer to leave (mouseleave closes it); stop
            // looking for a link on every change meanwhile (review C).
            currentLink = null;
        } else {
            hideTooltip();
        }
    });
    anchorObserver.observe(document.body, { childList: true, subtree: true });
}

/**
 * An issue changed or was deleted (a live update, CHT-2191): drop what
 * the cache holds for it, under its identifier and under any old one
 * (an issue moved within the team keeps its id), and redraw or hide an open card about it.
 * @param {{id?: string, identifier?: string}} issue - the event payload
 * @param {{deleted?: boolean}} [options]
 */
export function forgetCachedIssue(issue, { deleted = false } = {}) {
    if (!issue) return;
    for (const key of [issue.identifier, ...[...issueCache.entries()]
        .filter(([, v]) => issue.id && v.issue?.id === issue.id).map(([k]) => k)]) {
        if (key) generations.set(key, (generations.get(key) || 0) + 1);
        if (generations.size > MAX_CACHE_SIZE * 5) generations.clear();
    }
    const shown = currentIdentifier;
    let shownChanged = false;
    for (const [key, value] of issueCache.entries()) {
        if (key === issue.identifier || (issue.id && value.issue?.id === issue.id)) {
            issueCache.delete(key);
            if (key === shown) shownChanged = true;
        }
    }
    if (shown && shown === issue.identifier) shownChanged = true;
    if (!shownChanged || !tooltipEl || tooltipEl.style.display === 'none') return;
    if (deleted || issue.identifier !== shown) {
        hideTooltip();
    } else if (!issue.title || !issue.status || !issue.priority) {
        // Not the whole issue: load it rather than show gaps (review 3).
        fetchIssue(shown).then(fresh => {
            if (currentIdentifier === shown && tooltipEl.style.display !== 'none') renderTooltip(fresh);
        }).catch(() => {});
    } else {
        // The payload is the whole issue: show it at once.
        issueCache.set(shown, { issue, timestamp: Date.now() });
        renderTooltip(issue);
    }
}

/**
 * Evict expired entries from cache
 */
function evictExpiredCache() {
    const now = Date.now();
    for (const [key, value] of issueCache.entries()) {
        if (now - value.timestamp >= CACHE_TTL) {
            issueCache.delete(key);
        }
    }
}

/**
 * Fetch issue from cache or API
 */
async function fetchIssue(identifier) {
    // Periodically evict expired entries to prevent memory leaks
    if (issueCache.size > MAX_CACHE_SIZE / 2) {
        evictExpiredCache();
    }

    const cached = issueCache.get(identifier);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        return cached.issue;
    }

    if (!deps.api) {
        throw new Error('API not initialized');
    }

    const generation = generations.get(identifier) || 0;
    let issue = await deps.api.getIssueByIdentifier(identifier);
    if ((generations.get(identifier) || 0) !== generation) {
        // A live update arrived while this request was out: its answer may
        // predate it. Ask again; a second update meanwhile means show
        // nothing rather than something old.
        // An update that carried the whole issue cached it: use that.
        const fresh = issueCache.get(identifier);
        if (fresh) return fresh.issue;
        const again = generations.get(identifier);
        issue = await deps.api.getIssueByIdentifier(identifier);
        if (generations.get(identifier) !== again) {
            const latest = issueCache.get(identifier);
            if (latest) return latest.issue;
            throw new StaleIssueError();
        }
    }

    // Enforce cache size limit (LRU-like: just clear oldest half if full)
    if (issueCache.size >= MAX_CACHE_SIZE) {
        const entries = Array.from(issueCache.entries());
        entries.sort((a, b) => a[1].timestamp - b[1].timestamp);
        const toDelete = entries.slice(0, MAX_CACHE_SIZE / 2);
        for (const [key] of toDelete) {
            issueCache.delete(key);
        }
    }

    issueCache.set(identifier, { issue, timestamp: Date.now() });
    return issue;
}

/**
 * Render the tooltip content
 */
function renderTooltip(issue) {
    tooltipEl.innerHTML = tooltipHtml(issue);
}

/** The tooltip's content for an issue (exported for hidden-fields-lists.test.js). */
export function tooltipHtml(issue) {
    const statusColor = STATUS_COLORS[issue.status] || STATUS_COLORS.backlog;
    const priorityColor = PRIORITY_COLORS[issue.priority] || PRIORITY_COLORS.no_priority;
    const typeLabel = (issue.issue_type || 'task').replace(/_/g, ' ');
    // A team that hides types sees a type only when it is not task; a set
    // estimate shows either way, as it does everywhere read-only (CHT-2791).
    const estimateText = issue.estimate != null ? escapeHtml(`${issue.estimate}pt`) : '';

    return `
        <div class="issue-tooltip-header">
            <span class="issue-tooltip-id">${escapeHtml(issue.identifier)}</span>
            ${fieldShown('issue_type') || typeIsSet(issue.issue_type) ? `<span class="issue-tooltip-type">${escapeHtml(typeLabel)}</span>` : ''}
            ${estimateText ? `<span class="issue-tooltip-estimate">${estimateText}</span>` : ''}
        </div>
        <div class="issue-tooltip-title">${escapeHtml(issue.title)}</div>
        <div class="issue-tooltip-meta">
            <span class="issue-tooltip-status" style="color: ${statusColor}">${escapeHtml(formatStatus(issue.status))}</span>
            <span class="issue-tooltip-priority" style="color: ${priorityColor}">${escapeHtml(formatPriority(issue.priority))}</span>
        </div>
    `;
}

/**
 * Format status for display
 */
function formatStatus(status) {
    return (status || 'backlog').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * Format priority for display
 */
function formatPriority(priority) {
    return (priority || 'no_priority').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * Clear the issue cache (useful for testing or after updates)
 */
export function clearIssueCache() {
    issueCache.clear();
    generations.clear();
}

/**
 * Clean up tooltip (for testing)
 */
export function destroyIssueTooltip() {
    hideTooltip();
    document.removeEventListener('mouseover', handleMouseOver);
    document.removeEventListener('mouseout', handleMouseOut);
    if (tooltipEl && tooltipEl.parentNode) {
        tooltipEl.parentNode.removeChild(tooltipEl);
    }
    tooltipEl = null;
    listenersRegistered = false;
    issueCache.clear();
    generations.clear();
    anchorPoint = null;
}
