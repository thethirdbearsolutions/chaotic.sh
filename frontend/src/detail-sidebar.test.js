/** Where the side column goes in a narrow and a wide window (CHT-1773). */
import { beforeEach, describe, it, expect, vi } from 'vitest';

let narrow;
let onChange;
vi.stubGlobal('matchMedia', () => ({
    get matches() { return narrow; },
    addEventListener: (_type, fn) => { onChange = fn; },
}));
const { placeSidebar, shortenDescription, unfoldFor } = await import('./detail-sidebar.js');

const view = () => document.getElementById('issue-detail-view');
const $ = (s) => view().querySelector(s);
const field = (name, html) => `<div class="property-row" data-field="${name}"><button class="property-value">${html}</button></div>`;
const PAGE = `
    <div class="detail-layout">
        <div class="detail-main"><h1>Title</h1><div class="issue-state"></div><div class="comments"></div></div>
        <aside class="detail-sidebar"><div class="detail-sidebar-inner">
            ${field('type', 'Feature')}
            ${field('sprint', '<span class="text-muted">No Sprint</span>')}
            ${field('labels', '<span class="issue-label">api</span><span class="issue-label">web</span>')}
            ${field('estimate', '3 points')}
        </div></aside>
    </div>`;
const draw = (id = 'a1') => {
    view().innerHTML = PAGE;
    placeSidebar(view(), { under: '.issue-state', fold: '.detail-sidebar-inner', id });
};
/** jsdom reports a fold's change later, as a browser does. */
const toggled = () => new Promise(r => $('.detail-fold').addEventListener('toggle', r, { once: true }));

describe('placeSidebar', () => {
    beforeEach(() => {
        narrow = true;
        document.body.innerHTML = '<div id="issue-detail-view"></div>';
    });

    it('stays beside the page in a wide window', () => {
        narrow = false;
        draw();
        expect($('.detail-layout > .detail-sidebar')).toBeTruthy();
        expect($('.detail-fold')).toBeNull();
    });

    it('goes above the comments in a narrow one, folded, saying the fields that are set', () => {
        draw();
        expect($('.issue-state').nextElementSibling).toBe($('.detail-sidebar'));
        expect($('.detail-fold').open).toBe(false);
        expect($('.detail-fold-line').textContent).toBe('Feature · api · web · 3 points');
    });

    it('stays open across a redraw of the same ticket, and folded for another', async () => {
        draw('b1');
        const change = toggled();
        $('.detail-fold > summary').click();
        await change;
        expect($('.detail-fold-line').textContent).toBe('');
        draw('b1');
        expect($('.detail-fold').open).toBe(true);
        draw('b2');
        expect($('.detail-fold').open).toBe(false);
    });

    it('moves when the window changes width, the same column each time', () => {
        draw();
        const inner = $('.detail-sidebar-inner');
        narrow = false;
        onChange();
        expect($('.detail-layout > .detail-sidebar > .detail-sidebar-inner')).toBe(inner);
        expect($('.detail-fold')).toBeNull();
        narrow = true;
        onChange();
        expect($('.detail-main > .detail-sidebar .detail-sidebar-inner')).toBe(inner);
    });

    it('opens the fold for a shortcut to a field inside it', () => {
        draw('c1');
        unfoldFor($('[data-field="estimate"]'));
        expect($('.detail-fold').open).toBe(true);
        unfoldFor($('[data-field="estimate"]'));
        expect($('.detail-fold').open).toBe(true);
    });

    it('keeps the line right when a field changes in place, or goes back', async () => {
        draw('d1');
        const value = $('[data-field="estimate"] .property-value');
        value.textContent = '5 points';
        await vi.waitFor(() => expect($('.detail-fold-line').textContent).toContain('5 points'));
        value.textContent = '3 points';
        await vi.waitFor(() => expect($('.detail-fold-line').textContent).toContain('3 points'));
    });

    it('keeps the focus and the cursor when the column moves', () => {
        draw('e1');
        const box = document.createElement('textarea');
        box.value = 'half a sentence';
        $('.detail-sidebar').append(box);
        box.focus();
        box.setSelectionRange(4, 6);
        narrow = false;
        onChange();
        expect($('.detail-layout > .detail-sidebar')).toBeTruthy();
        expect(document.activeElement).toBe(box);
        expect([box.selectionStart, box.selectionEnd]).toEqual([4, 6]);
    });

    it('opens the fold when the focused field goes into it', () => {
        narrow = false;
        draw('e2');
        const field = $('[data-field="estimate"] .property-value');
        field.focus();
        narrow = true;
        onChange();
        expect($('.detail-fold').open).toBe(true);
        expect(document.activeElement).toBe(field);
    });

    it('shows the start of a long description, and all of it once asked', () => {
        const long = () => {
            draw('f1');
            $('.detail-sidebar').insertAdjacentHTML('afterbegin', '<div class="issue-detail-description"><div class="description-content"></div></div>');
            Object.defineProperty($('.description-content'), 'scrollHeight', { value: 2000 });
            shortenDescription(view(), 'f1');
        };
        long();
        expect($('.is-shortened')).toBeTruthy();
        $('.description-more').click();
        expect($('.is-shortened')).toBeNull();
        expect($('.description-more')).toBeNull();
        long(); // a live update
        expect($('.is-shortened')).toBeNull();
        narrow = false;
        shortenDescription(view(), 'f2');
        expect($('.is-shortened')).toBeNull();
    });
});
