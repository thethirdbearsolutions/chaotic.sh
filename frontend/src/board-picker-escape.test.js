/**
 * The Board's sprint picker escapes sprint names and ids with the real
 * helpers (CHT-467 review): board.test.js replaces them with pass-throughs.
 */
import { describe, it, expect } from 'vitest';
import { fillSprintPicker } from './board.js';

describe('fillSprintPicker escaping', () => {
    it('puts a hostile name and id into the options as text', () => {
        document.body.innerHTML = '<select id="p"></select>';
        const select = document.getElementById('p');
        const evil = { id: '"><img src=x onerror=alert(1)>', name: '<img src=x onerror=alert(2)>', status: 'planned' };
        fillSprintPicker(select, [evil], '');
        expect(select.querySelector('img')).toBeNull();
        const option = [...select.options].find(o => o.value === evil.id);
        expect(option.textContent).toBe(evil.name);
    });
});
