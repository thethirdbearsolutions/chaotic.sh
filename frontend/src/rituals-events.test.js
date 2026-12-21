/**
 * The condition builder through the app's real event wiring (CHT-2189,
 * PR #723 re-review): opening a select or focusing a box is not an edit.
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { initEventDelegation } from './event-delegation.js';
import { renderConditionBuilder, collectConditions } from './rituals.js';

function fire(el, type, init = {}) {
    const Ctor = type === 'keydown' ? KeyboardEvent : Event;
    el.dispatchEvent(new Ctor(type, { bubbles: true, ...init }));
}

describe('condition rows through event delegation', () => {
    beforeAll(() => initEventDelegation());
    beforeEach(() => { document.body.innerHTML = ''; });

    it.each([
        ['click', {}],
        ['keydown', { key: ' ' }],
        ['keydown', { key: 'Enter' }],
    ])('a %s on any control keeps the stored row as stored', (type, init) => {
        const stored = { priority__eq: 'High', status__in: ['done', 'todo'], estimate__isnull: 'false', labels__contains: ['x', 'Highest'] };
        document.body.innerHTML = renderConditionBuilder(stored);
        for (const el of document.querySelectorAll('.condition-field, .condition-operator, .condition-value, .condition-bool')) {
            fire(el, type, init);
        }
        expect(collectConditions()).toEqual(stored);
    });

    it('a change of the value is an edit', () => {
        document.body.innerHTML = renderConditionBuilder({ priority__eq: 'High' });
        const select = document.querySelector('select.condition-value');
        select.value = 'low';
        fire(select, 'change');
        expect(collectConditions()).toEqual({ priority__eq: 'low' });
    });

    it('typing in a text box is an edit', () => {
        document.body.innerHTML = renderConditionBuilder({ status__in: ['done'] });
        const input = document.querySelector('input.condition-value');
        input.value = 'done, Highest';
        fire(input, 'input');
        expect(() => collectConditions()).toThrow('Unknown status');
    });

    it('changing the field and back brings the stored condition back', () => {
        document.body.innerHTML = renderConditionBuilder({ priority__gte: 2, status__eq: 'shipped' });
        const field = document.querySelector('.condition-field');
        field.value = 'labels';
        fire(field, 'change');
        field.value = 'priority';
        fire(field, 'change');
        expect(document.querySelector('.condition-operator').value).toBe('gte');
        expect(document.querySelector('.condition-value').value).toBe('2');
        expect(collectConditions()).toEqual({ priority__gte: 2, status__eq: 'shipped' });
    });

    it('changing the operator and back brings the stored value back', () => {
        document.body.innerHTML = renderConditionBuilder({ priority__eq: 'High' });
        const op = document.querySelector('.condition-operator');
        op.value = 'in';
        fire(op, 'change');
        op.value = 'eq';
        fire(op, 'change');
        expect(document.querySelector('select.condition-value').value).toBe('High');
        expect(collectConditions()).toEqual({ priority__eq: 'High' });
    });

    it('an untouched row with a field the app does not know is kept', () => {
        document.body.innerHTML = renderConditionBuilder({ milestone__eq: 'v2' });
        expect(collectConditions()).toEqual({ milestone__eq: 'v2' });
    });

    it('an added row left alone does not block saving', () => {
        document.body.innerHTML = renderConditionBuilder({ priority__eq: 'high' });
        document.querySelector('[data-action="add-condition-row"]').click();
        expect(document.querySelectorAll('.condition-row')).toHaveLength(2);
        expect(collectConditions()).toEqual({ priority__eq: 'high' });
    });

    it('blanking a stored row\'s field is refused, not silently dropped', () => {
        document.body.innerHTML = renderConditionBuilder({ priority__eq: 'high', status__eq: 'done' });
        const field = document.querySelector('.condition-field');
        field.value = '';
        fire(field, 'change');
        expect(() => collectConditions()).toThrow('missing field');
        expect(document.getElementById('condition-error').textContent).toContain('Choose a field');
    });
});
