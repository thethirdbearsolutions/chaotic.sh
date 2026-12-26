import { describe, expect, it } from 'vitest';
import { needed, turned } from './words.ts';

it('says undone only when all of it was, and never of doing it again', () => {
    expect(['all', 'some', 'none'].map((d) => turned(true, d as 'all'))).toEqual(['Undone', 'Only partly undone', 'Could not undo']);
    expect(['all', 'some', 'none'].map((d) => turned(false, d as 'all'))).toEqual(['Done again', 'Only partly done again', 'Could not do again']);
});

describe('what a ritual of a sprint in limbo needs (CHT-2669)', () => {
    const r = { id: 'r', name: 'retro', approval_mode: 'auto' as const, who_may_answer: 'anyone on the team can answer', attestation: null, claim: null };
    it('says who may answer, who is, or what comes after an answer', () => {
        expect(needed(r)).toBe('anyone on the team can answer');
        expect(needed({ ...r, claim: { user: { name: 'Wren' } } })).toBe('Wren is answering it');
        const answered = { ...r, attestation: { approved_at: null } };
        expect(needed({ ...answered, approval_mode: 'review' })).toBe('answered; a team admin approves it next');
        // Answered as a review, and made a gate since.
        expect(needed({ ...answered, approval_mode: 'gate' })).toBe('answered; a team admin completes it next');
    });
    it('makes nothing up when an older server doesn’t say', () => {
        expect(needed({ id: 'r', name: 'retro', approval_mode: 'gate', attestation: null })).toBe('not answered yet');
    });
});
