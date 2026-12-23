/**
 * The mark on a ticket whose work started before a person approved it
 * (CHT-1379), on boards, in lists and on the ticket (CHT-2429). The
 * server says which (`claim_pending_review`), and drops it once someone
 * decides. Where a list row is tight, the stylesheet shows "!" for it.
 */
export function reviewChip(issue) {
    if (!issue?.claim_pending_review) return '';
    const why = "Work started before anyone approved it. It can't be marked done until a person approves.";
    return `<span class="lease-chip review-chip" title="${why}"><span class="review-chip-text">Needs approval</span><span class="sr-only">. ${why}</span></span>`;
}
