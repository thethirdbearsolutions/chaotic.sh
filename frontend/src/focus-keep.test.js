import { describe, it, expect, beforeEach } from 'vitest';
import { captureFieldFocus, restoreFieldFocus, commentBoxBusy, trackComposition, restoreUnsentComment } from './focus-keep.js';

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
        expect(snap).toEqual({ id: 'check', start: null, end: null, value: null });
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

describe('the typed text and a busy comment box (CHT-2157 review)', () => {
    beforeEach(() => {
        document.body.innerHTML = `
            <div id="page"><textarea id="box"></textarea><div id="list" class="hidden"></div></div>
        `;
    });

    it('puts the typed text back when the rebuilt field came back without it', () => {
        const box = document.getElementById('box');
        box.value = 'typed, not saved';
        box.focus();
        box.setSelectionRange(5, 5);
        const snap = captureFieldFocus(document.getElementById('page'));
        document.getElementById('page').innerHTML = '<textarea id="box"></textarea>';

        restoreFieldFocus(snap);

        const after = document.getElementById('box');
        expect(after.value).toBe('typed, not saved');
        expect(after.selectionStart).toBe(5);
    });

    it('is busy while the @mention list is open or an IME composition runs', () => {
        const box = document.getElementById('box');
        trackComposition(box);
        expect(commentBoxBusy('box', 'list')).toBe(false);

        document.getElementById('list').classList.remove('hidden');
        expect(commentBoxBusy('box', 'list')).toBe(true);
        document.getElementById('list').classList.add('hidden');

        box.dispatchEvent(new Event('compositionstart'));
        expect(commentBoxBusy('box', 'list')).toBe(true);
        box.dispatchEvent(new Event('compositionend'));
        expect(commentBoxBusy('box', 'list')).toBe(false);
        expect(commentBoxBusy('missing', 'missing')).toBe(false);
    });
});

describe('restoreUnsentComment (CHT-2157)', () => {
    it('fills an empty box, leaves newer text alone, and says which', () => {
        document.body.innerHTML = '<textarea id="box"></textarea>';
        const box = document.getElementById('box');
        expect(restoreUnsentComment('box', 'old')).toBe(true);
        expect(box.value).toBe('old');
        box.value = 'newer';
        expect(restoreUnsentComment('box', 'old')).toBe(false);
        expect(box.value).toBe('newer');
        expect(restoreUnsentComment('missing', 'old')).toBe(true);
    });
});
