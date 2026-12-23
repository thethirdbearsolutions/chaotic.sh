/**
 * "Reassign back to ___": who gave you the ticket (CHT-2145).
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('./api.js', () => ({ api: {} }));
vi.mock('./ui.js', () => ({}));

import { assignedToMeBy, askWith, renderAsk } from './reassign-back.js';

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

// CHT-2146: the question goes to the top of the page
describe('askWith', () => {
    const giver = { id: 'a-wren', name: 'Wren', since: '2026-01-02T12:00:00Z' };
    const said = (id, author_id, created_at) => ({ id, author_id, created_at, content: id });

    it('is their newest comment since they gave it to you', () => {
        const comments = [said('ask', 'a-wren', '2026-01-02T12:00:01Z'), said('more', 'a-wren', '2026-01-02T13:00:00Z'), said('mine', 'u-me', '2026-01-02T14:00:00Z')];
        expect(askWith(giver, comments).id).toBe('more');
    });

    it('can come just before the assignment, when asking and assigning were two steps', () => {
        expect(askWith(giver, [said('ask', 'a-wren', '2026-01-02T11:55:00Z')]).id).toBe('ask');
    });

    it.each([
        ['nobody gave it to you', null, [said('x', 'a-wren', '2026-01-02T12:00:01Z')]],
        ['they said nothing', giver, [said('x', 'u-bob', '2026-01-02T12:00:01Z')]],
        ['what they said is from long before', giver, [said('x', 'a-wren', '2026-01-01T12:00:00Z')]],
    ])('is nothing when %s', (_why, who, comments) => {
        expect(askWith(who, comments)).toBeNull();
    });

    it('counts any comment of the creator\'s when the ticket was yours from the start', () => {
        expect(askWith({ ...giver, since: undefined }, [said('x', 'a-wren', '2026-01-01T12:00:00Z')]).id).toBe('x');
    });

    it('shows the question as text, with a button that answers it', () => {
        const box = document.createElement('div');
        box.innerHTML = renderAsk({ id: 'i-1', identifier: 'ENG-1' }, { ...giver, name: 'W<b>' }, { content: '**A or B?** <img src=x onerror=alert(1)>', created_at: '2026-01-02T12:00:00Z' });
        expect(box.querySelector('.ticket-gate-note strong').textContent).toBe('A or B?');
        expect(box.querySelector('[onerror]')).toBeNull();
        expect(box.querySelector('.reassign-back-btn').textContent).toBe('Answer and reassign to W<b>');
        expect(box.querySelector('.reassign-back-btn').dataset.userId).toBe('a-wren');
    });
});
