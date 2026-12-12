/**
 * A ticket's claim lease, as the web shows it (CHT-1246).
 *
 * `chaotic issue claim` (or `issue start`) puts a ticket in progress for
 * the claimer and leases it, two hours by default; claiming again renews
 * it. A lease that runs out sends the ticket back to todo, assignee kept,
 * with a `lease_expired` activity. So, for a ticket:
 *
 * - held: a live lease (`lease_expires_at` in the future);
 * - unheld: an agent's ticket in progress without a live lease (set by
 *   hand, or the lease ran out and nothing has read the ticket since);
 * - otherwise nothing to say. People do not take leases, so their tickets
 *   are never "unheld".
 */

import { escapeHtml, escapeAttr } from './utils.js';

/** {kind: 'held', leftMs} | {kind: 'unheld'} | null */
export function leaseState(issue, now = Date.now()) {
    if (!issue) return null;
    if (issue.lease_expires_at) {
        const left = new Date(issue.lease_expires_at) - now;
        if (left > 0) return { kind: 'held', leftMs: left };
    }
    if (issue.status === 'in_progress' && issue.assignee?.is_agent) return { kind: 'unheld' };
    return null;
}

/** "1h 12m", "4m", "under a minute". */
export function formatLeft(ms) {
    const minutes = Math.floor(ms / 60000);
    if (minutes < 1) return 'under a minute';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`;
}

/** A small chip for a ticket's lease, or '' when there is nothing to say. */
export function leaseChip(issue, { now = Date.now(), lapsedAt = null } = {}) {
    const state = leaseState(issue, now);
    if (state?.kind === 'held') {
        const until = new Date(issue.lease_expires_at).toLocaleString();
        return `<span class="lease-chip lease-held" title="${escapeAttr(`Claimed until ${until}`)}">${escapeHtml(formatLeft(state.leftMs))} left</span>`;
    }
    if (lapsedAt) {
        return `<span class="lease-chip lease-lapsed" title="${escapeAttr(`Lease ran out ${new Date(lapsedAt).toLocaleString()}`)}">Lease lapsed</span>`;
    }
    if (state?.kind === 'unheld') {
        return '<span class="lease-chip lease-unheld" title="In progress with no live claim">Not claimed</span>';
    }
    return '';
}
