/**
 * The shared helpers left in gate-approvals.js once the Approvals tab
 * folded into the Inbox (CHT-2032).
 */
import { describe, it, expect } from 'vitest';
import { renderMarkdown, formatRelativeTime } from './gate-approvals.js';

describe('renderMarkdown', () => {
    it('renders markdown and drops scripts and data attributes', () => {
        const html = renderMarkdown('**bold** <script>alert(1)</script><span data-action="approve">x</span>');
        expect(html).toContain('<strong>bold</strong>');
        expect(html).not.toContain('<script');
        expect(html).not.toContain('data-action');
    });

    it('prefixes ids and names from content so they cannot clobber the page (CHT-2075)', () => {
        const html = renderMarkdown(
            '<div id="modal-content">x</div> <form name="getElementById"></form> <img name="cookie" src="x.png">'
        );
        expect(html).toContain('id="user-content-modal-content"');
        expect(html).not.toMatch(/id="modal-content"/);
        expect(html).not.toMatch(/name="getElementById"/);
        expect(html).not.toMatch(/name="cookie"/);
        expect(html).toContain('name="user-content-cookie"');
    });

    it('a rendered comment does not hijack getElementById', () => {
        document.body.innerHTML = '<div id="modal-content">app</div><div id="comment"></div>';
        document.getElementById('comment').innerHTML = renderMarkdown('<p id="modal-content">evil</p>');
        expect(document.getElementById('modal-content').textContent).toBe('app');
        expect(document.querySelectorAll('[id="modal-content"]')).toHaveLength(1);
        document.body.innerHTML = '';
    });

    it('markdown headings and links render without ids and keep their href', () => {
        const html = renderMarkdown('## Plan\n\nSee [docs](https://example.com/a#b).');
        expect(html).toContain('<h2>Plan</h2>');
        expect(html).toContain('href="https://example.com/a#b"');
    });

    it('renders nothing for no content', () => {
        expect(renderMarkdown('')).toBe('');
        expect(renderMarkdown(null)).toBe('');
    });
});

describe('formatRelativeTime', () => {
    it('says how long ago', () => {
        const now = Date.now();
        expect(formatRelativeTime(new Date(now - 5 * 1000).toISOString())).toBe('just now');
        expect(formatRelativeTime(new Date(now - 5 * 60 * 1000).toISOString())).toBe('5m ago');
        expect(formatRelativeTime(new Date(now - 3 * 3600 * 1000).toISOString())).toBe('3h ago');
        expect(formatRelativeTime(new Date(now - 3 * 86400 * 1000).toISOString())).toBe('3d ago');
    });

    it('is empty for no time or a bad one', () => {
        expect(formatRelativeTime(null)).toBe('');
        expect(formatRelativeTime('not a date')).toBe('');
    });
});
