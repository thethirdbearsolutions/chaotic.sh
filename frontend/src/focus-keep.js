/**
 * Keep the viewer's place across a background re-render of a detail page
 * (CHT-2157). A live refresh replaces the page's HTML wholesale, so the
 * field the viewer was typing in is a new element afterwards: without this,
 * focus drops to <body> and the next keystrokes go nowhere.
 *
 * Only a focused element with an id inside `container` is kept: the id is
 * what finds its replacement. The text itself is the page's business (the
 * comment boxes restore it from their saved draft), so restore after that.
 */

/**
 * Where focus and the caret are, if focus is on an id'd element inside
 * `container`; null otherwise.
 * @param {Element|null} container
 * @returns {{id: string, start: number|null, end: number|null}|null}
 */
export function captureFieldFocus(container) {
    const active = document.activeElement;
    if (!container || !active?.id || active === container || !container.contains(active)) return null;
    let start = null;
    let end = null;
    try {
        // Inputs without a selection (checkbox, number) throw or give null.
        if (typeof active.selectionStart === 'number') {
            start = active.selectionStart;
            end = active.selectionEnd;
        }
    } catch {
        // No selection to keep.
    }
    return { id: active.id, start, end };
}

/**
 * Put focus and the caret back on the element that now has the captured id,
 * without scrolling. Call it synchronously after the re-render. Does nothing
 * if no element has that id any more.
 * @param {{id: string, start: number|null, end: number|null}|null} snapshot
 * @returns {boolean} true if focus was restored
 */
export function restoreFieldFocus(snapshot) {
    if (!snapshot) return false;
    const el = document.getElementById(snapshot.id);
    if (!el) return false;
    el.focus({ preventScroll: true });
    if (typeof snapshot.start === 'number' && typeof el.setSelectionRange === 'function') {
        try {
            el.setSelectionRange(snapshot.start, snapshot.end ?? snapshot.start);
        } catch {
            // Input types without selection support.
        }
    }
    return document.activeElement === el;
}
