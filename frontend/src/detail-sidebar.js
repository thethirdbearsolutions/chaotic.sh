/**
 * Where a ticket's or an epic's side column goes (CHT-1773). In a wide
 * window it stands beside the page. In a narrow one it used to come after
 * everything, comments included; there it moves up under the title, with its
 * fields folded into one line that says the main ones.
 */

// On screen: paper is narrow too, and a printed page should show the fields.
const NARROW = 'screen and (max-width: 900px)';
const narrow = () => !!window.matchMedia?.(NARROW).matches;

// The ticket whose fields you unfolded, so a live redraw keeps them open.
let openedFor = null;

/**
 * The set fields as a line: "Feature · Sprint 4 · 2 points". `data-row`
 * marks them in the first paint from a list row, where no field opens yet.
 */
function summaryText(part) {
    return ['type', 'sprint', 'labels', 'estimate']
        // -static: a field the team hides, shown read-only (CHT-2790).
        .map(f => part.querySelector(`:is([data-field="${f}"], [data-row="${f}"]) :is(.property-value, .property-value-static)`))
        .filter(v => v && !v.querySelector('.text-muted'))
        .flatMap(v => { const chips = [...v.querySelectorAll('.issue-label')]; return chips.length ? chips : [v]; })
        .map(v => v.textContent.trim())
        .filter(text => text && text !== 'No estimate')
        .join(' · ');
}

/**
 * Put the side column where this window wants it. Call after drawing the
 * page, before focusing anything in the column.
 * @param {HTMLElement} view
 * @param {{under: string, fold: string, id: string, placed?: () => void}} options - under: the
 *   element it goes below in a narrow window; fold: the part of the column
 *   that folds there; id: the issue's; placed: called after a move
 * @param {HTMLElement} [root] - the new content, when it isn't in the view yet
 */
export function placeSidebar(view, options, root = view) {
    const layout = root.querySelector('.detail-layout');
    const aside = layout?.querySelector('.detail-sidebar');
    const under = layout?.querySelector(options.under);
    const part = aside?.querySelector(options.fold);
    if (!part || !under) return;
    view._placeSidebar = () => { placeSidebar(view, options); options.placed?.(); };

    const old = aside.querySelector('.detail-fold');
    if (!narrow()) {
        old?.replaceWith(part);
        if (aside.parentElement !== layout) layout.append(aside);
        return;
    }
    if (old) return;
    const fold = document.createElement('details');
    fold.className = 'detail-fold';
    fold.innerHTML = `<summary id="${view.id}-details">Details<span class="detail-fold-line"></span></summary>`;
    const line = fold.querySelector('.detail-fold-line');
    const describe = () => { line.textContent = fold.open ? '' : summaryText(part); };
    fold.open = openedFor === options.id;
    fold.querySelector('summary').addEventListener('click', () => { openedFor = fold.open ? null : options.id; });
    fold.addEventListener('toggle', () => {
        describe();
        // Opened without a click, as find-in-page does.
        if (!fold.isConnected) return;
        if (fold.open) openedFor = options.id;
        else if (openedFor === options.id) openedFor = null;
    });
    // A field can change in place, and go back when the server refuses.
    new MutationObserver(describe).observe(part, { childList: true, subtree: true, characterData: true });
    part.replaceWith(fold);
    fold.append(part);
    describe();
    under.after(aside);
}

// The epic whose whole description you asked for.
let wholeFor = null;

/**
 * In a narrow window a long description would push the approvals and the
 * sub-issues far down: show its start, with a button for the rest. Call once
 * it is on the page, to be measured.
 */
export function shortenDescription(view, id) {
    const box = view.querySelector('.detail-sidebar .issue-detail-description');
    box?.classList.remove('is-shortened');
    view.querySelector('.description-more')?.remove();
    const text = box?.querySelector('.description-content');
    if (!text || !narrow() || wholeFor === id || text.scrollHeight <= 280) return;
    box.classList.add('is-shortened');
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'btn btn-secondary btn-small description-more';
    more.textContent = 'Show the whole description';
    more.addEventListener('click', () => {
        wholeFor = id;
        shortenDescription(view, id);
        view.querySelector('.description-edit-btn')?.focus({ preventScroll: true });
    });
    box.after(more);
}

/** Open the fold a field is in, before a menu is placed by it. */
export function unfoldFor(element) {
    const fold = element?.closest?.('.detail-fold:not([open])');
    if (fold) fold.querySelector('summary').click();
}

// Turning the phone, or resizing the window.
window.matchMedia?.(NARROW).addEventListener?.('change', () => {
    // Moving the column takes the focus from what is in it, such as an open
    // description editor.
    const focused = document.activeElement?.closest?.('.detail-sidebar') ? document.activeElement : null;
    const { selectionStart, selectionEnd } = focused || {};
    document.querySelectorAll('#issue-detail-view, #epic-detail-view').forEach(v => v._placeSidebar?.());
    if (!focused || focused === document.activeElement) return;
    unfoldFor(focused);
    focused.focus({ preventScroll: true });
    if (typeof selectionStart === 'number') focused.setSelectionRange(selectionStart, selectionEnd);
});
