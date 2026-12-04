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
        DOMPurify.addHook('uponSanitizeElement', dropNonCheckboxInput);
        let clean;
        try {
            clean = DOMPurify.sanitize(safeHtml, {
                FORCE_BODY: true, ALLOW_DATA_ATTR: false, SANITIZE_NAMED_PROPS: true,
                FORBID_TAGS: ['form', 'button', 'select', 'option', 'optgroup', 'datalist', 'fieldset', 'output'],
                FORBID_ATTR: ID_REFERENCE_ATTRS,
                // aria-* never pass FORBID_ATTR, and several (labelledby,
                // controls, owns...) name ids; content has no use for them.
                ALLOW_ARIA_ATTR: false,
            });
        } finally {
            DOMPurify.removeHook('uponSanitizeElement', dropNonCheckboxInput);
        }
        return clean.includes('/api/attachments/') ? withAttachmentRefs(clean) : clean;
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
