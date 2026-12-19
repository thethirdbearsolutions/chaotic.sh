import { describe, it, expect, beforeEach } from 'vitest';
import { captureFieldFocus, restoreFieldFocus } from './focus-keep.js';

describe('captureFieldFocus / restoreFieldFocus (CHT-2157)', () => {
    beforeEach(() => {
        document.body.innerHTML = `
            <div id="page"><textarea id="box"></textarea><input id="check" type="checkbox"><button>no id</button></div>
            <input id="outside">
        `;
    });

    const rerender = () => {
        document.getElementById('page').innerHTML =
            '<textarea id="box"></textarea><input id="check" type="checkbox"><button>no id</button>';
    };

    it('puts focus and the selection back on the re-rendered field', () => {
        const box = document.getElementById('box');
        box.value = 'hello world';
        box.focus();
        box.setSelectionRange(3, 8);
        const snap = captureFieldFocus(document.getElementById('page'));
        rerender();
        expect(document.activeElement).toBe(document.body);

        const after = document.getElementById('box');
        after.value = 'hello world';
        expect(restoreFieldFocus(snap)).toBe(true);
        expect(document.activeElement).toBe(after);
        expect(after.selectionStart).toBe(3);
        expect(after.selectionEnd).toBe(8);
    });

    it('keeps focus on a field without a selection', () => {
        document.getElementById('check').focus();
        const snap = captureFieldFocus(document.getElementById('page'));
        expect(snap).toEqual({ id: 'check', start: null, end: null });
        rerender();
        expect(restoreFieldFocus(snap)).toBe(true);
        expect(document.activeElement.id).toBe('check');
    });

    it('captures nothing when focus is outside the container or on an element without an id', () => {
        document.getElementById('outside').focus();
        expect(captureFieldFocus(document.getElementById('page'))).toBeNull();
        document.querySelector('#page button').focus();
        expect(captureFieldFocus(document.getElementById('page'))).toBeNull();
        document.activeElement.blur();
        expect(captureFieldFocus(document.getElementById('page'))).toBeNull();
        expect(captureFieldFocus(null)).toBeNull();
    });

    it('does nothing when the field is gone after the re-render', () => {
        document.getElementById('box').focus();
        const snap = captureFieldFocus(document.getElementById('page'));
        document.getElementById('page').innerHTML = '';
        expect(restoreFieldFocus(snap)).toBe(false);
        expect(restoreFieldFocus(null)).toBe(false);
        expect(document.activeElement).toBe(document.body);
    });
});
