/**
 * "Reassign back to ___": who gave you the ticket (CHT-2145).
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('./api.js', () => ({ api: {} }));
vi.mock('./ui.js', () => ({}));

import { initEventDelegation } from './event-delegation.js';
import { assignedToMeBy, askWith, askedFrom, fitAsk, renderAsk } from './reassign-back.js';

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
    const issue = { id: 'i-1', identifier: 'ENG-1', created_at: '2026-01-01T09:00:00Z' };
    const said = (id, author_id, time, day = '02') => ({ id, author_id, created_at: `2026-01-${day}T${time}Z`, content: id });
    const ask = (comments, who = giver) => askWith(who, issue, comments, 'u-me')?.id;

    it.each([
        ['just after the assignment', [said('ask', 'a-wren', '12:00:01')], 'ask'],
        ['just before it, as two steps', [said('ask', 'a-wren', '11:55:00')], 'ask'],
        ['not what they say later', [said('ask', 'a-wren', '12:00:01'), said('thanks', 'a-wren', '12:05:00'), said('note', 'a-wren', '15:00:00')], 'ask'],
        ['not your own or anyone else\'s', [said('x', 'u-bob', '12:00:01'), said('ask', 'a-wren', '12:01:00')], 'ask'],
        ['nothing once you have replied', [said('ask', 'a-wren', '12:00:01'), said('agree', 'u-me', '12:30:00')], undefined],
        ['not a "thanks" after your reply', [said('ask', 'a-wren', '12:00:01'), said('agree', 'u-me', '12:03:00'), said('thanks', 'a-wren', '12:04:00')], undefined],
        ['the new one, when they asked just before too', [said('ask', 'a-wren', '11:59:30'), said('agree', 'u-me', '11:59:40'), said('ask 2', 'a-wren', '12:00:50')], 'ask 2'],
        ['not one answered before they gave it back without a word', [said('ask', 'a-wren', '11:52:00'), said('agree', 'u-me', '11:55:00')], undefined],
        ['the new one, after an earlier round', [said('ask', 'a-wren', '11:52:00'), said('agree', 'u-me', '11:55:00'), said('ask 2', 'a-wren', '12:00:01')], 'ask 2'],
        ['nothing when they said nothing then', [said('old', 'a-wren', '12:00:00', '01'), said('note', 'a-wren', '15:00:00')], undefined],
    ])('is the comment that came with the assignment: %s', (_why, comments, id) => {
        expect(ask(comments)).toBe(id);
    });

    it('goes by when the ticket was created, if it was yours from the start', () => {
        const creator = { ...giver, since: undefined };
        expect(ask([said('ask', 'a-wren', '09:01:00', '01'), said('note', 'a-wren', '12:00:00')], creator)).toBe('ask');
        expect(ask([said('note', 'a-wren', '12:00:00')], creator)).toBeUndefined();
        expect(askedFrom(creator, issue)).toBe('2026-01-01T08:50:00.000Z');
    });

    it('is nothing when nobody gave it to you', () => {
        expect(ask([said('x', 'a-wren', '12:00:01')], null)).toBeUndefined();
    });
});

describe('renderAsk', () => {
    const draw = (ask) => {
        document.body.innerHTML = renderAsk({ id: 'i-1', identifier: 'ENG-1' }, { id: 'a-wren', name: 'W<b>', since: '2026-01-02T12:00:00Z' },
            { id: 'c-1', content: '**A or B?** <img src=x onerror=alert(1)>', created_at: '2026-01-02T12:00:00Z', updated_at: '2026-01-02T12:00:00Z', ...ask });
        return document.querySelector('.ticket-ask');
    };

    it('shows the question as text, with a button that answers it', () => {
        const box = draw();
        expect(box.querySelector('h2').textContent).toContain('W<b> asks you');
        expect(box.querySelector('h2').textContent).not.toContain('edited');
        expect(box.querySelector('.ticket-gate-note strong').textContent).toBe('A or B?');
        expect(box.querySelector('[onerror]')).toBeNull();
        expect(box.querySelector('.reassign-back-btn').textContent).toBe('Answer and reassign to W<b>');
        expect(box.querySelector('.reassign-back-btn').dataset.userId).toBe('a-wren');
    });

    it('says when it was edited', () => {
        expect(draw({ updated_at: '2026-01-02T13:00:00Z' }).querySelector('h2').textContent).toContain('edited');
    });

    it('offers the rest of a long one, and keeps it open when redrawn', () => {
        initEventDelegation();
        const box = draw();
        fitAsk();
        expect(box.classList.contains('is-cut')).toBe(false);
        Object.defineProperty(box.querySelector('.ticket-gate-note'), 'scrollHeight', { value: 900 });
        fitAsk();
        expect(box.classList.contains('is-cut')).toBe(true);
        box.querySelector('.ticket-ask-more').click();
        expect(box.classList.contains('is-expanded')).toBe(true);
        expect(document.activeElement.className).toContain('reassign-back-btn');
        expect(draw().classList.contains('is-expanded')).toBe(true);
        expect(draw({ id: 'c-2' }).classList.contains('is-expanded')).toBe(false);
    });
});
