/**
 * Markdown and relative-time helpers, from the former Approvals tab
 * (CHT-1040). The tab folded into the Inbox's Approvals filter (CHT-2032),
 * which decides reviews, gates and sprint rituals in place; what stays
 * here is shared by every markdown surface.
 */

import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { markAttachmentRefs } from './attachment-refs.js';


/**
 * Mark attachment images and links in sanitized HTML (CHT-1996), so every
 * markdown surface loads them with the token instead of a bare <img src>.
 * A <template> is inert: nothing in it is fetched.
 */
function withAttachmentRefs(html) {
    const template = document.createElement('template');
    template.innerHTML = html;
    markAttachmentRefs(template.content);
    return template.innerHTML;
}

/**
 * Wrap each table in a block that scrolls sideways (CHT-2188), so a wide
 * table stays reachable inside the contained markdown box while the table
 * itself keeps its normal layout (a document's tables span the column).
 * Content cannot fake the wrapper: its classes are stripped before this.
 */
function withScrollingTables(html) {
    const template = document.createElement('template');
    template.innerHTML = html;
    for (const table of template.content.querySelectorAll('table')) {
        const wrap = document.createElement('div');
        wrap.className = 'md-table-scroll';
        table.replaceWith(wrap);
        wrap.appendChild(table);
    }
    return template.innerHTML;
}

// Attributes whose value names another element's id (CHT-2075).
const ID_REFERENCE_ATTRS = [
    'for', 'form', 'formaction', 'list', 'headers', 'usemap', 'popovertarget', 'popovertargetaction',
    'commandfor', 'command', 'anchor', 'itemref',
];

/**
 * DOMPurify hook: remove every <input> but a checkbox (CHT-2174), the one
 * control rendered markdown needs (GFM task lists).
 */
function dropNonCheckboxInput(node, data) {
    if (data.tagName !== 'input') return;
    if ((node.getAttribute('type') || '').toLowerCase() !== 'checkbox') {
        node.remove();
    } else {
        // Read-only, like the task-list boxes marked renders.
        node.setAttribute('disabled', '');
    }
}

// The only inline styles content keeps (CHT-2188): colour and text
// emphasis. Anything that places or sizes a box (position, inset, z-index,
// transform, width/height, margins...) could paint a full-page fake screen
// over the app, so every other property is dropped.
// The text-decoration shorthand is left out on purpose: it carries a line
// thickness (`overline 2000px`) that paints far outside the text (PR #657
// review), so only its line, colour and style longhands are kept.
const CONTENT_STYLE_PROPS = [
    'color', 'background-color', 'font-weight', 'font-style',
    'text-decoration-line', 'text-decoration-color', 'text-decoration-style',
    'text-align',
];

// Values that could borrow the app's own tokens (var(--…)) or fetch
// something are dropped whatever the property.
// A backslash is a CSS escape (`v\\61r(`), which would spell any of them.
const UNSAFE_STYLE_VALUE = /\\|var\(|url\(|expression|image-set|-webkit-/i;

// Presentational attributes that size or paint a box (CHT-2188 loop).
const SIZING_ATTRS = new Set(['width', 'height']);
// Spacing and border sizes, on any element (PR #657 re-review).
const SPACING_ATTRS = ['border', 'cellpadding', 'cellspacing', 'hspace', 'vspace'];

// The only classes content keeps (CHT-2188): marked's code-block language.
// Any other class could borrow the app's own styling (modal-overlay,
// auth-form, btn-primary) to imitate a dialog or a sign-in screen.
const CONTENT_CLASS = /^language-[^\s"'<>`=]+$/;

/**
 * DOMPurify hook: narrow `style` and `class` from content to the allowlists
 * above (CHT-2188).
 */
function narrowStyleAndClass(node, data) {
    if (SIZING_ATTRS.has(data.attrName) && node.nodeName !== 'IMG') {
        // A table or cell sized 5000x3000 with a white bgcolor paints a
        // fake screen down the whole column (CHT-2188 loop). Images keep
        // their size; the stylesheet caps them at the column's width.
        data.keepAttr = false;
    } else if (data.attrName === 'class') {
        const kept = data.attrValue.split(/\s+/).filter(c => CONTENT_CLASS.test(c));
        if (kept.length) data.attrValue = kept.join(' ');
        else data.keepAttr = false;
    } else if (data.attrName === 'style') {
        const parsed = document.createElement('span').style;
        parsed.cssText = data.attrValue;
        const kept = [];
        for (const prop of CONTENT_STYLE_PROPS) {
            const value = parsed.getPropertyValue(prop);
            if (value && !UNSAFE_STYLE_VALUE.test(value)) kept.push(`${prop}: ${value}`);
        }
        if (kept.length) data.attrValue = kept.join('; ');
        else data.keepAttr = false;
    }
}

/**
 * Render markdown content safely using marked + DOMPurify.
 */
export function renderMarkdown(content) {
    if (!content) return '';
    try {
        marked.setOptions({ breaks: true, gfm: true });
        const rawHtml = marked.parse(content);
        // Escape raw-text HTML elements (title, style, textarea, xmp) whose
        // content gets silently destroyed by DOMPurify since it treats their
        // children as raw text, not DOM nodes (CHT-829)
        const safeHtml = rawHtml.replace(/<(\/?)(?:title|style|textarea|xmp)\b[^>]*>/gi,
            (match) => match.replace(/</g, '&lt;').replace(/>/g, '&gt;'));
        // No data-* attributes from content (CHT-1996 review): event
        // delegation dispatches any [data-action] click, so markup in a
        // comment could otherwise plant a working control (delete an
        // attachment, approve a ritual). Every data-* the app needs is
        // added after sanitising (attachment refs, issue links, mentions).
        // SANITIZE_NAMED_PROPS prefixes every id and name from content with
        // "user-content-" (CHT-2075): an element in a comment with
        // id="modal-content" would otherwise win getElementById over the
        // app's own, and name="..." could shadow document properties (DOM
        // clobbering). Markdown headings carry no ids (marked >= 5), so no
        // generated anchor depends on the original value.
        // Attributes that point at another element by id are dropped too
        // (PR #576 review): with content ids prefixed, they could only
        // reach the app's own elements, e.g. <label for="btn-create-issue">
        // clicks that button, and <button form="..."> submits an app form.
        // No form controls from content (CHT-2174): a <form> could post
        // what is typed into it (a fake sign-in box) to another site, and
        // even inert fields and buttons still look like one. The only
        // control kept is the task-list checkbox that marked renders.
        // Inline styles and classes are narrowed to allowlists (CHT-2188),
        // so content cannot position a box over the page or reuse the app's
        // own classes to look like one of its screens.
        DOMPurify.addHook('uponSanitizeElement', dropNonCheckboxInput);
        DOMPurify.addHook('uponSanitizeAttribute', narrowStyleAndClass);
        let clean;
        try {
            clean = DOMPurify.sanitize(safeHtml, {
                FORCE_BODY: true, ALLOW_DATA_ATTR: false, SANITIZE_NAMED_PROPS: true,
                FORBID_TAGS: [
                    'form', 'button', 'select', 'option', 'optgroup', 'datalist', 'fieldset', 'output',
                    // Ways out of the comment's box (PR #657 review): a
                    // <dialog open> and a [popover] paint in the top layer,
                    // and SVG/MathML size and move themselves with their own
                    // attributes (overflow, transform, width) where the style
                    // allowlist never looks. Markdown renders none of them.
                    'dialog', 'svg', 'math',
                ],
                FORBID_ATTR: [...ID_REFERENCE_ATTRS, ...SPACING_ATTRS, 'popover', 'bgcolor', 'background'],
                // aria-* never pass FORBID_ATTR, and several (labelledby,
                // controls, owns...) name ids; content has no use for them.
                ALLOW_ARIA_ATTR: false,
            });
        } finally {
            DOMPurify.removeHook('uponSanitizeElement', dropNonCheckboxInput);
            DOMPurify.removeHook('uponSanitizeAttribute', narrowStyleAndClass);
        }
        const wrapped = clean.includes('<table') ? withScrollingTables(clean) : clean;
        return wrapped.includes('/api/attachments/') ? withAttachmentRefs(wrapped) : wrapped;
    } catch (e) {
        console.error('Markdown parsing error:', e);
        return content.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
    }
}


/**
 * Format ISO timestamp to relative time (e.g., "2 hours ago")
 */
function formatRelativeTime(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    const now = new Date();
    const diffMs = now - date;
    if (diffMs < 0) return 'just now';
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffSecs < 60) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
}

export { formatRelativeTime };
