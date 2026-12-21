import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { JSDOM } from 'jsdom';

// Set up DOM environment
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
global.document = dom.window.document;
global.window = dom.window;

vi.mock('./event-delegation.js', () => ({
    registerActions: vi.fn(),
}));

// Import module (will attach to window)
import {
    renderConditionBuilder,
    collectConditions,
    FIELD_OPERATORS,
    OPERATOR_LABELS,
    ENUM_VALUES,
    toggleValueInput,
    updateOperatorOptions,
} from './rituals.js';

describe('rituals.js', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
    });

    describe('FIELD_OPERATORS', () => {
        it('should have correct operators for estimate field', () => {
            expect(FIELD_OPERATORS.estimate).toEqual(['gte', 'lte', 'eq', 'isnull']);
        });

        it('should have correct operators for priority field', () => {
            expect(FIELD_OPERATORS.priority).toEqual(['eq', 'in', 'isnull']);
        });

        it('should have correct operators for labels field', () => {
            expect(FIELD_OPERATORS.labels).toEqual(['contains', 'isnull']);
        });
    });

    describe('OPERATOR_LABELS', () => {
        it('should have human-readable labels for all operators', () => {
            expect(OPERATOR_LABELS.gte).toBe('>=');
            expect(OPERATOR_LABELS.lte).toBe('<=');
            expect(OPERATOR_LABELS.eq).toBe('equals');
            expect(OPERATOR_LABELS.in).toBe('is any of');
            expect(OPERATOR_LABELS.contains).toBe('has all of');
            expect(OPERATOR_LABELS.isnull).toBe('is empty');
        });
    });

    describe('renderConditionBuilder', () => {
        it('should render empty builder when conditions is null', () => {
            const html = renderConditionBuilder(null);
            expect(html).toContain('Conditions (optional)');
            expect(html).toContain('id="condition-rows"');
            expect(html).toContain('+ Add Condition');
        });

        it('should render empty builder when conditions is empty object', () => {
            const html = renderConditionBuilder({});
            expect(html).toContain('id="condition-rows"');
        });

        it('should render existing conditions', () => {
            const conditions = {
                'estimate__gte': 3,
                'priority__eq': 'high'
            };
            const html = renderConditionBuilder(conditions);
            expect(html).toContain('condition-row');
            // Should have rows for both conditions
            expect(html.match(/condition-row/g).length).toBeGreaterThanOrEqual(2);
        });

        it('should include error placeholder element', () => {
            const html = renderConditionBuilder(null);
            expect(html).toContain('id="condition-error"');
        });
    });

    describe('collectConditions', () => {
        beforeEach(() => {
            // Set up a basic form structure
            document.body.innerHTML = `
                <div id="condition-rows"></div>
                <p id="condition-error" style="display: none;"></p>
            `;
        });

        it('should return null when no condition rows exist', () => {
            const result = collectConditions();
            expect(result).toBeNull();
        });

        it('should collect a simple equality condition', () => {
            document.getElementById('condition-rows').innerHTML = `
                <div class="condition-row">
                    <select class="condition-field"><option value="priority" selected>priority</option></select>
                    <select class="condition-operator"><option value="eq" selected>equals</option></select>
                    <input class="condition-value" value="high">
                </div>
            `;

            const result = collectConditions();
            expect(result).toEqual({ 'priority__eq': 'high' });
        });

        it('should parse numeric values for gte/lte operators', () => {
            document.getElementById('condition-rows').innerHTML = `
                <div class="condition-row">
                    <select class="condition-field"><option value="estimate" selected>estimate</option></select>
                    <select class="condition-operator"><option value="gte" selected>>=</option></select>
                    <input class="condition-value" value="5">
                </div>
            `;

            const result = collectConditions();
            expect(result).toEqual({ 'estimate__gte': 5 });
            expect(typeof result['estimate__gte']).toBe('number');
        });

        it('sends estimate equals as a number, as the server compares it (CHT-1459)', () => {
            document.getElementById('condition-rows').innerHTML = `
                <div class="condition-row">
                    <select class="condition-field"><option value="estimate" selected>estimate</option></select>
                    <select class="condition-operator"><option value="eq" selected>equals</option></select>
                    <input class="condition-value" value="3">
                </div>
            `;
            expect(collectConditions()).toEqual({ 'estimate__eq': 3 });
        });

        it('should parse comma-separated values for in operator', () => {
            document.getElementById('condition-rows').innerHTML = `
                <div class="condition-row">
                    <select class="condition-field"><option value="priority" selected>priority</option></select>
                    <select class="condition-operator"><option value="in" selected>in</option></select>
                    <input class="condition-value" value="high, urgent, medium">
                </div>
            `;

            const result = collectConditions();
            expect(result).toEqual({ 'priority__in': ['high', 'urgent', 'medium'] });
        });

        it('should set isnull to true', () => {
            document.getElementById('condition-rows').innerHTML = `
                <div class="condition-row">
                    <select class="condition-field"><option value="estimate" selected>estimate</option></select>
                    <select class="condition-operator"><option value="isnull" selected>is empty</option></select>
                    <input class="condition-value" value="">
                </div>
            `;

            const result = collectConditions();
            expect(result).toEqual({ 'estimate__isnull': true });
        });

        it('should skip completely empty rows', () => {
            document.getElementById('condition-rows').innerHTML = `
                <div class="condition-row">
                    <select class="condition-field"><option value="" selected>Select field...</option></select>
                    <select class="condition-operator"><option value="" selected></option></select>
                    <input class="condition-value" value="">
                </div>
            `;

            const result = collectConditions();
            expect(result).toBeNull();
        });

        it('should throw error for incomplete rows (field selected, no operator)', () => {
            document.getElementById('condition-rows').innerHTML = `
                <div class="condition-row">
                    <select class="condition-field"><option value="priority" selected>priority</option></select>
                    <select class="condition-operator"><option value="" selected></option></select>
                    <input class="condition-value" value="high">
                </div>
            `;

            expect(() => collectConditions()).toThrow('missing operator');
        });

        it('should throw error for duplicate condition keys', () => {
            document.getElementById('condition-rows').innerHTML = `
                <div class="condition-row">
                    <select class="condition-field"><option value="priority" selected>priority</option></select>
                    <select class="condition-operator"><option value="eq" selected>equals</option></select>
                    <input class="condition-value" value="high">
                </div>
                <div class="condition-row">
                    <select class="condition-field"><option value="priority" selected>priority</option></select>
                    <select class="condition-operator"><option value="eq" selected>equals</option></select>
                    <input class="condition-value" value="low">
                </div>
            `;

            expect(() => collectConditions()).toThrow('Duplicate condition key');
        });

        it('should throw error for invalid numeric value', () => {
            document.getElementById('condition-rows').innerHTML = `
                <div class="condition-row">
                    <select class="condition-field"><option value="estimate" selected>estimate</option></select>
                    <select class="condition-operator"><option value="gte" selected>>=</option></select>
                    <input class="condition-value" value="abc">
                </div>
            `;

            expect(() => collectConditions()).toThrow('Invalid numeric value');
        });

        it('should throw error for missing numeric value', () => {
            document.getElementById('condition-rows').innerHTML = `
                <div class="condition-row">
                    <select class="condition-field"><option value="estimate" selected>estimate</option></select>
                    <select class="condition-operator"><option value="gte" selected>>=</option></select>
                    <input class="condition-value" value="">
                </div>
            `;

            expect(() => collectConditions()).toThrow('Missing numeric value');
        });

        it('should collect multiple valid conditions', () => {
            document.getElementById('condition-rows').innerHTML = `
                <div class="condition-row">
                    <select class="condition-field"><option value="estimate" selected>estimate</option></select>
                    <select class="condition-operator"><option value="gte" selected>>=</option></select>
                    <input class="condition-value" value="3">
                </div>
                <div class="condition-row">
                    <select class="condition-field"><option value="priority" selected>priority</option></select>
                    <select class="condition-operator"><option value="in" selected>in</option></select>
                    <input class="condition-value" value="high,urgent">
                </div>
            `;

            const result = collectConditions();
            expect(result).toEqual({
                'estimate__gte': 3,
                'priority__in': ['high', 'urgent']
            });
        });
    });

    describe('value controls (CHT-2189)', () => {
        afterEach(() => { document.body.innerHTML = ''; });

        it('keeps a stored "is empty: false" through an edit and save', () => {
            document.body.innerHTML = renderConditionBuilder({ estimate__isnull: false });
            expect(document.querySelector('.condition-bool').value).toBe('false');
            expect(collectConditions()).toEqual({ estimate__isnull: false });
        });

        it('saves true for "is empty: yes"', () => {
            document.body.innerHTML = renderConditionBuilder({ estimate__isnull: true });
            expect(document.querySelector('.condition-bool').value).toBe('true');
            expect(collectConditions()).toEqual({ estimate__isnull: true });
        });

        it.each([
            ['priority', 'high', 'urgent'],
            ['status', 'in_review', 'done'],
            ['issue_type', 'tech_debt', 'bug'],
        ])('offers the real %s values for equals', (field, stored, other) => {
            document.body.innerHTML = renderConditionBuilder({ [`${field}__eq`]: stored });
            const select = document.querySelector('select.condition-value');
            const values = [...select.options].map(o => o.value);
            expect(values).toEqual(ENUM_VALUES[field].values);
            expect(select.value).toBe(stored);
            select.value = other;
            expect(collectConditions()).toEqual({ [`${field}__eq`]: other });
        });

        it('shows a stored value it does not know instead of replacing it', () => {
            document.body.innerHTML = renderConditionBuilder({ priority__eq: 'critical' });
            const select = document.querySelector('select.condition-value');
            expect(select.value).toBe('critical');
            expect(select.options[0].textContent).toContain('unknown');
        });

        it('keeps a stored unknown value when left alone, so other edits still save', () => {
            document.body.innerHTML = renderConditionBuilder({ priority__eq: 'critical' });
            expect(collectConditions()).toEqual({ priority__eq: 'critical' });
        });

        it('saves untouched stored values back exactly, so nothing looks edited', () => {
            document.body.innerHTML = renderConditionBuilder({ status__eq: 'shipped', priority__eq: 'High' });
            expect(collectConditions()).toEqual({ status__eq: 'shipped', priority__eq: 'High' });
        });

        it('a changed case-only value saves the real value', () => {
            document.body.innerHTML = renderConditionBuilder({ priority__eq: 'High' });
            document.querySelectorAll('select.condition-value')[0].value = 'low';
            expect(collectConditions()).toEqual({ priority__eq: 'low' });
        });

        it('selects the real option for a stored value differing only in case', () => {
            document.body.innerHTML = renderConditionBuilder({ priority__eq: 'High' });
            const select = document.querySelector('select.condition-value');
            expect(select.value).toBe('high');
            expect([...select.options].some(o => o.textContent.includes('unknown'))).toBe(false);
        });

        it('refuses an unknown value in an "is any of" list before saving', () => {
            document.body.innerHTML = renderConditionBuilder({ priority__in: ['high'] });
            document.querySelector('.condition-value').value = 'high, Highest';
            expect(() => collectConditions()).toThrow('Unknown priority');
            expect(document.getElementById('condition-error').textContent).toContain('"Highest"');
        });

        it('swaps the value control when the operator changes', () => {
            document.body.innerHTML = renderConditionBuilder({ priority__eq: 'high' });
            const op = document.querySelector('.condition-operator');
            op.value = 'isnull';
            toggleValueInput(0);
            expect(document.querySelector('.condition-bool')).not.toBeNull();
            expect(document.querySelector('.condition-value')).toBeNull();
            op.value = 'in';
            toggleValueInput(0);
            expect(document.querySelector('input.condition-value')).not.toBeNull();
        });

        it('switching field to priority offers its list', () => {
            document.body.innerHTML = renderConditionBuilder({ estimate__eq: 3 });
            document.querySelector('.condition-field').value = 'priority';
            updateOperatorOptions(0);
            expect(document.querySelector('select.condition-value')).not.toBeNull();
        });

        it('reads values as the lists show them: any case, spaces for underscores', () => {
            document.body.innerHTML = renderConditionBuilder({ status__in: ['done'] });
            document.querySelector('.condition-value').value = 'Done, In Progress';
            expect(collectConditions()).toEqual({ status__in: ['done', 'in_progress'] });
        });

        it('refuses an unknown "equals" value typed into the row before saving', () => {
            document.body.innerHTML = renderConditionBuilder({ status__eq: 'done' });
            const select = document.querySelector('select.condition-value');
            select.insertAdjacentHTML('beforeend', '<option value="done, in_review">x</option>');
            select.value = 'done, in_review';
            expect(() => collectConditions()).toThrow('Unknown status');
            expect(document.getElementById('condition-error').textContent).toContain('status equals row');
        });

        it('does not carry a picked value into a text box', () => {
            document.body.innerHTML = renderConditionBuilder({ status__eq: 'backlog' });
            document.querySelector('.condition-operator').value = 'in';
            toggleValueInput(0);
            expect(document.querySelector('input.condition-value').value).toBe('');
        });

        it('carries typed text between text boxes', () => {
            document.body.innerHTML = renderConditionBuilder({ labels__contains: ['a', 'b'] });
            const field = document.querySelector('.condition-field');
            field.value = 'priority';
            updateOperatorOptions(0);
            document.querySelector('.condition-operator').value = 'in';
            toggleValueInput(0);
            document.querySelector('input.condition-value').value = 'high';
            document.querySelector('.condition-operator').value = 'in';
            toggleValueInput(0);
            expect(document.querySelector('input.condition-value').value).toBe('high');
        });

        it('explains "is any of" and "has all of"', () => {
            expect(renderConditionBuilder(null)).toContain('needs every listed label');
        });
    });
});
