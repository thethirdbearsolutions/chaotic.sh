import { expect, it } from 'vitest';
import { turned } from './words.ts';

it('says undone only when all of it was, and never of doing it again', () => {
    expect(['all', 'some', 'none'].map((d) => turned(true, d as 'all'))).toEqual(['Undone', 'Only partly undone', 'Could not undo']);
    expect(['all', 'some', 'none'].map((d) => turned(false, d as 'all'))).toEqual(['Done again', 'Only partly done again', 'Could not do again']);
});
