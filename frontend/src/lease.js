/**
 * A ticket's claim lease, as the web shows it (CHT-1246).
 *
 * Anyone, person or agent, who moves their own ticket into in progress
 * (`chaotic issue claim`, `issue start`, or the web) leases it, two hours
 * by default; any change they make to it while it is in progress renews
 * it. A lease that runs out sends the ticket back to todo, assignee kept,
 * with a `lease_expired` activity, the next time anything reads it. So,
 * for a ticket:
 *
 * - held: a live lease (`lease_expires_at` after the server's now);
 * - unheld: an agent's ticket in progress without a live lease (put
 *   there by someone else, or the lease ran out and nothing has read the
 *   ticket since). Not said of a person's ticket: someone else moving a
 *   person's ticket along is ordinary, and nothing is waiting on a lease.
 *
 * Times are compared against the server's clock (server-clock.js).
 */

import { escapeHtml, escapeAttr } from './utils.js';
import { serverNow } from './server-clock.js';

/** {kind: 'held', leftMs} | {kind: 'unheld'} | null */
export function leaseState(issue, now = serverNow()) {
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
export function leaseChip(issue, { now = serverNow(), lapsedAt = null } = {}) {
    const state = leaseState(issue, now);
    if (state?.kind === 'held') {
        const until = new Date(issue.lease_expires_at).toLocaleString();
        return `<span class="lease-chip lease-held" title="${escapeAttr(`Claimed until ${until}`)}">${escapeHtml(formatLeft(state.leftMs))} left</span>`;
    }
    if (lapsedAt) {
        return `<span class="lease-chip lease-lapsed" title="${escapeAttr(`Lease ran out ${new Date(lapsedAt).toLocaleString()}`)}">Lease lapsed</span>`;
    }
    if (state?.kind === 'unheld') {
        return '<span class="lease-chip lease-unheld" title="In progress with no live lease">No lease</span>';
    }
    return '';
}
