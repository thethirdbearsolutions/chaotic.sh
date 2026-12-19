/**
 * Keep the viewer's place across a background re-render of a detail page
 * (CHT-2157). A live refresh replaces the page's HTML wholesale, so the
 * field the viewer was typing in is a new element afterwards: without this,
 * focus drops to <body> and the next keystrokes go nowhere.
 *
 * Only a focused element with an id inside `container` is kept: the id is
 * what finds its replacement. The comment boxes restore their text from a
 * saved draft; the text captured here is the fallback for when that draft
 * could not be saved (storage blocked), so restore after the page's own.
 *
 * Some moments must not be re-rendered at all: see commentBoxBusy().
 */

/**
 * @typedef {{id: string, start: number|null, end: number|null, value: string|null}} FieldFocus
 */

/**
 * Where focus and the caret are, and the field's text, if focus is on an
 * id'd element inside `container`; null otherwise.
 * @param {Element|null} container
 * @returns {FieldFocus|null}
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
    // Only text the viewer types (a field with a caret) is worth keeping.
    const value = start !== null && typeof active.value === 'string' ? active.value : null;
    return { id: active.id, start, end, value };
}

/**
 * Put focus, the text and the caret back on the element that now has the
 * captured id, without scrolling. Call it synchronously after the
 * re-render. Does nothing if no element has that id any more.
 * @param {FieldFocus|null} snapshot
 * @returns {boolean} true if focus was restored
 */
export function restoreFieldFocus(snapshot) {
    if (!snapshot) return false;
    const el = document.getElementById(snapshot.id);
    if (!el) return false;
    // The rebuilt field lost what was typed (no saved draft): put it back.
    // No input event: that would reopen @mention suggestions.
    if (snapshot.value !== null && typeof el.value === 'string' && el.value !== snapshot.value) {
        el.value = snapshot.value;
    }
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

/**
 * Mark `textarea` as mid-composition while an IME composition is in
 * progress, for commentBoxBusy(). Dies with the element on a re-render.
 * @param {HTMLElement} textarea
 * @param {AbortSignal} [signal]
 */
export function trackComposition(textarea, signal) {
    textarea.addEventListener('compositionstart', () => { textarea.dataset.composing = 'true'; }, { signal });
    textarea.addEventListener('compositionend', () => { delete textarea.dataset.composing; }, { signal });
}

/**
 * True while a re-render would interrupt typing in a comment box: its
 * @mention list is open (the re-render would wipe it) or an IME
 * composition is in progress (it would be aborted). A refresh should wait
 * and try again shortly; both end on their own.
 * @param {string} textareaId
 * @param {string} suggestionsId - the box's @mention list
 */
export function commentBoxBusy(textareaId, suggestionsId) {
    const list = document.getElementById(suggestionsId);
    if (list && !list.classList.contains('hidden')) return true;
    return document.getElementById(textareaId)?.dataset.composing === 'true';
}

/**
 * Put a comment whose post failed back in its box. The box is looked up
 * again (a refresh may have replaced it meanwhile), and is left alone if
 * the viewer has already typed something new there.
 * @param {string} textareaId
 * @param {string} text
 * @returns {boolean} false when newer text was left in place: the caller
 *   must not then overwrite that text's saved draft with the old comment.
 */
export function restoreUnsentComment(textareaId, text) {
    const box = document.getElementById(textareaId);
    if (box && box.value) return false;
    if (box) box.value = text;
    return true;
}
