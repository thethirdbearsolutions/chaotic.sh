/** Markdown to HTML that is safe to show, whoever wrote it. */
import DOMPurify from 'dompurify';
import { marked } from 'marked';

/**
 * What Markdown makes, and nothing else. The current app lists what it
 * refuses (CHT-1996, CHT-2174, CHT-2188), as it lets more HTML through; this
 * page is new and can say what it takes. No class, style, id or data-*: any
 * of them could borrow this page's own looks or controls for a fake dialog.
 */
const TAGS = ['p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b', 'em', 'i', 'del', 's', 'ins', 'u', 'mark', 'sub', 'sup', 'kbd', 'code', 'pre',
    'blockquote', 'ul', 'ol', 'li', 'a', 'img', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'details', 'summary', 'input', 'div', 'span'];
const ATTRS = ['href', 'title', 'src', 'alt', 'align', 'start', 'colspan', 'rowspan', 'open', 'type', 'checked', 'disabled'];

const html = (md: string) => marked.parse(md, { async: false, breaks: true, gfm: true });

/** The ticked boxes of a list are the only control. */
function onlyBoxes(node: Node, d: { tagName: string }) {
    if (d.tagName !== 'input') return;
    const el = node as HTMLElement;
    if (el.getAttribute('type')?.toLowerCase() === 'checkbox') el.setAttribute('disabled', ''); else el.remove();
}
export function safeHtml(md: string): string {
    // The purifier throws away what's inside these, words and all. Show them as they were typed.
    const typed = html(md).replace(/<(\/?)(?:title|style|textarea|xmp|script|noscript|iframe|noembed|noframes|plaintext)\b[^>]*>/gi, (m) => m.replace(/</g, '&lt;').replace(/>/g, '&gt;'));
    DOMPurify.addHook('uponSanitizeElement', onlyBoxes);
    try {
        return DOMPurify.sanitize(typed, { FORCE_BODY: true, ALLOWED_TAGS: TAGS, ALLOWED_ATTR: ATTRS, ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false });
    } finally { DOMPurify.removeHook('uponSanitizeElement', onlyBoxes); }
}

const bare = (md: string) => html(md).replace(/\s+/g, ' ').replace(/> /g, '>').replace(/ </g, '<').trim();
/** Would these two be shown the same? They may be written differently: `*` or `-` for a list, say. */
export const same = (a: string, b: string) => a.trim() === b.trim() || bare(a) === bare(b);
