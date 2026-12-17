/**
 * The letters a letter avatar shows (CHT-2005). Raw text: escape it
 * before putting it in markup, or set it as textContent.
 */

// Invisible characters (zero-width and direction marks) and spaces a name
// may start with. Only leading ones: a zero-width joiner inside an emoji
// sequence is part of it.
const LEADING = /^[\s\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]+/;

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

/** The first user-perceived character (grapheme) of `text`, or ''. A
 * flag, a ZWJ family, a skin tone or an accent stays whole. */
export function firstGrapheme(text) {
    const clean = String(text ?? '').replace(LEADING, '').trim().normalize('NFC');
    if (!clean) return '';
    if (segmenter) {
        for (const { segment } of segmenter.segment(clean)) return segment;
    }
    return Array.from(clean)[0];
}

/** Upper-case one grapheme, unless that would make it longer (ß → SS). */
function upperOne(g) {
    const up = g.toUpperCase();
    return up.length > g.length ? g : up;
}

/** One letter for `name`, or `fallback` when it has none. */
export function initialOf(name, fallback = 'U') {
    const g = firstGrapheme(name);
    return g ? upperOne(g) : fallback;
}

/** First and last words' letters ("Ada Lovelace" → "AL"), for the chat
 * and Logbook avatars. */
export function initialsOf(name, fallback = '?') {
    const words = String(name ?? '').replace(LEADING, '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return fallback;
    const first = upperOne(firstGrapheme(words[0]));
    return words.length > 1 ? first + upperOne(firstGrapheme(words[words.length - 1])) : first;
}
