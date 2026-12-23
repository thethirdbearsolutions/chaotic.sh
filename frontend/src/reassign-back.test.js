/**
 * "Reassign back to ___": who gave you the ticket (CHT-2145).
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('./api.js', () => ({ api: {} }));
vi.mock('./ui.js', () => ({}));

import { assignedToMeBy } from './reassign-back.js';

const ISSUE = { id: 'i-1', assignee_id: 'u-me', creator_id: 'u-bob', creator_name: 'Bob', status: 'in_progress' };
const assigned = (by, to, name = 'Wren') => ({ activity_type: 'assigned', user_id: by, user_name: name, old_value: null, new_value: to });

describe('assignedToMeBy', () => {
    it('names whoever assigned it to you last', () => {
        const activities = [{ activity_type: 'updated' }, assigned('a-wren', 'u-me'), assigned('u-bob', 'u-me', 'Bob')];
        expect(assignedToMeBy(ISSUE, activities, 'u-me')).toEqual({ id: 'a-wren', name: 'Wren', since: undefined });
    });

    it('names the creator when it was yours from the start', () => {
        expect(assignedToMeBy(ISSUE, [{ activity_type: 'created' }], 'u-me')).toEqual({ id: 'u-bob', name: 'Bob', since: undefined });
    });

    it.each([
        ['you took it yourself', ISSUE, [assigned('u-me', 'u-me'), assigned('a-wren', 'u-me')], false],
        ['you created it for yourself', { ...ISSUE, creator_id: 'u-me' }, [], false],
        ['it is someone else\'s', { ...ISSUE, assignee_id: 'u-bob' }, [assigned('a-wren', 'u-me')], false],
        ['nobody has it', { ...ISSUE, assignee_id: null }, [], false],
        ['it is done', { ...ISSUE, status: 'done' }, [assigned('a-wren', 'u-me')], false],
        ['it is canceled', { ...ISSUE, status: 'canceled' }, [assigned('a-wren', 'u-me')], false],
        ['the assigner\'s account is gone', ISSUE, [assigned(null, 'u-me')], false],
        ['the activity that would say is not loaded', ISSUE, [{ activity_type: 'updated' }], true],
        ['the activity is behind the issue', ISSUE, [assigned('u-me', 'a-wren')], false],
    ])('offers nobody when %s', (_why, issue, activities, truncated) => {
        expect(assignedToMeBy(issue, activities, 'u-me', truncated)).toBeNull();
    });
});
