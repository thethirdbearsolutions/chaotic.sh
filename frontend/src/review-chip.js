/**
 * The mark on a ticket whose work started before a person approved it
 * (CHT-1379), on boards, in lists and on the ticket (CHT-2429). The
 * server says which (`claim_pending_review`), and drops it once someone
 * decides. Where rows are tight the stylesheet cuts it down to its "!".
 */
export function reviewChip(issue) {
    if (!issue?.claim_pending_review) return '';
    return '<span class="lease-chip review-chip" title="Work started before anyone approved it. '
        + 'It can\'t be marked done until a person approves."><span aria-hidden="true">!</span><span>Needs approval</span></span>';
}
