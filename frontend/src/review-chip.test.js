import { describe, it, expect } from 'vitest';
import { reviewChip } from './review-chip.js';
import { renderStateRows } from './issue-fields.js';

describe('reviewChip', () => {
    it('marks only a ticket whose review is still waiting', () => {
        expect(reviewChip({ claim_pending_review: true })).toContain('Needs approval');
        expect(reviewChip({ claim_pending_review: false })).toBe('');
        expect(reviewChip({})).toBe('');
        expect(reviewChip(null)).toBe('');
    });

    it('is beside the status on the ticket and epic pages', () => {
        const issue = { id: 'i', status: 'in_progress', priority: 'low' };
        expect(renderStateRows({ ...issue, claim_pending_review: true }, 'p')).toContain('review-chip');
        expect(renderStateRows(issue, 'p')).not.toContain('review-chip');
    });
});
