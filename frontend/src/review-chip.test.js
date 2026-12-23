import { describe, it, expect } from 'vitest';
import { reviewChip } from './review-chip.js';

describe('reviewChip', () => {
    it('marks only a ticket whose review is still waiting', () => {
        expect(reviewChip({ claim_pending_review: true })).toContain('Needs approval');
        expect(reviewChip({ claim_pending_review: false })).toBe('');
        expect(reviewChip({})).toBe('');
        expect(reviewChip(null)).toBe('');
    });
});
