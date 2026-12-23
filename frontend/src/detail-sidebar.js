/**
 * Where a ticket's or an epic's side column goes (CHT-1773). In a wide
 * window it stands beside the page. In a narrow one it used to come after
 * everything, comments included; there it moves up under the title, with its
 * fields folded into one line that says the main ones.
 */

const narrow = () => !!window.matchMedia?.('(max-width: 900px)').matches;

// The ticket whose fields you unfolded, so a live redraw keeps them open.
let openedFor = null;

/**
 * The set fields as a line: "Feature · Sprint 4 · 2 points". `data-row`
 * marks them in the first paint from a list row, where no field opens yet.
 */
function summaryText(part) {
    return ['type', 'sprint', 'labels', 'estimate']
        .map(f => part.querySelector(`:is([data-field="${f}"], [data-row="${f}"]) .property-value`))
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
 * @param {{under: string, fold: string, id: string}} options - under: the
 *   element it goes below in a narrow window; fold: the part of the column
 *   that folds there; id: the issue's
 * @param {HTMLElement} [root] - the new content, when it isn't in the view yet
 */
export function placeSidebar(view, options, root = view) {
    const layout = root.querySelector('.detail-layout');
    const aside = layout?.querySelector('.detail-sidebar');
    const under = layout?.querySelector(options.under);
    const part = aside?.querySelector(options.fold);
    if (!part || !under) return;
    view._placeSidebar = () => placeSidebar(view, options);

    const old = aside.querySelector('.detail-fold');
    if (!narrow()) {
        old?.replaceWith(part);
        if (aside.parentElement !== layout) layout.append(aside);
        return;
    }
    if (old) return;
    const fold = document.createElement('details');
    fold.className = 'detail-fold';
    fold.innerHTML = '<summary>Details<span class="detail-fold-line"></span></summary>';
    const line = fold.querySelector('.detail-fold-line');
    const describe = () => { line.textContent = fold.open ? '' : summaryText(part); };
    fold.open = openedFor === options.id;
    fold.querySelector('summary').addEventListener('click', () => { openedFor = fold.open ? null : options.id; });
    fold.addEventListener('toggle', describe);
    part.replaceWith(fold);
    fold.append(part);
    describe();
    under.after(aside);
}

/** Open the fold a field is in, before a menu is placed by it. */
export function unfoldFor(element) {
    const fold = element?.closest?.('.detail-fold:not([open])');
    if (fold) fold.querySelector('summary').click();
}

// Turning the phone, or resizing the window.
window.matchMedia?.('(max-width: 900px)').addEventListener?.('change', () => {
    document.querySelectorAll('#issue-detail-view, #epic-detail-view').forEach(v => v._placeSidebar?.());
});
