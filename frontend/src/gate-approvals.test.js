/**
 * The shared helpers left in gate-approvals.js once the Approvals tab
 * folded into the Inbox (CHT-2032).
 */
import { describe, it, expect, vi } from 'vitest';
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
            '<div id="modal-content">x</div> <img name="avatar" src="x.png">'
            + ' <svg><a id="app"><text>t</text></a></svg> <math><mi id="sidebar">x</mi></math>'
        );
        expect(html).toContain('id="user-content-modal-content"');
        expect(html).toContain('name="user-content-avatar"');
        expect(html).not.toMatch(/id="(modal-content|app|sidebar)"/);
        expect(html).not.toMatch(/name="avatar"/);
    });

    it('drops attributes that point at another element by id (PR #576 review)', () => {
        const html = renderMarkdown(
            '<label for="btn-create-issue">click</label> <button form="login-form">go</button>'
            + ' <input list="x"> <td headers="h"></td> <img usemap="#m" src="x.png">'
            + ' <span aria-labelledby="a" aria-controls="b" aria-describedby="c">s</span>'
            + ' <button popovertarget="p">p</button>'
        );
        for (const attr of ['for=', 'form=', 'list=', 'headers=', 'usemap=', 'aria-labelledby=',
            'aria-controls=', 'aria-describedby=', 'popovertarget=']) {
            expect(html).not.toContain(attr);
        }
        expect(html).toContain('click');
    });

    it('a rendered comment cannot hijack getElementById or click an app button', () => {
        document.body.innerHTML = '<div id="modal-content">app</div><button id="btn-create-issue"></button><div id="comment"></div>';
        try {
            const clicked = vi.fn();
            document.getElementById('btn-create-issue').addEventListener('click', clicked);
            document.getElementById('comment').innerHTML = renderMarkdown(
                '<p id="modal-content">evil</p><label for="btn-create-issue">here</label>'
            );
            expect(document.getElementById('modal-content').textContent).toBe('app');
            expect(document.querySelectorAll('[id="modal-content"]')).toHaveLength(1);
            document.querySelector('#comment label').click();
            expect(clicked).not.toHaveBeenCalled();
        } finally {
            document.body.innerHTML = '';
        }
    });

    it('drops a form so a comment cannot post what is typed to another site (CHT-2174)', () => {
        const html = renderMarkdown(
            '<form action="https://evil.example/" method="post"><input type="password" name="pw">'
            + '<button>Sign in</button></form>'
        );
        expect(html).not.toContain('<form');
        expect(html).not.toContain('evil.example');
        expect(html).not.toMatch(/method=/);
        // Nor do its fields survive to look like a sign-in box.
        expect(html).not.toMatch(/<(input|button)/);
        expect(html).toContain('Sign in');
    });

    it('drops other form controls but keeps their text (CHT-2174)', () => {
        const html = renderMarkdown(
            '<input type="text" value="x"><input type="CHECKBOX" checked>'
            + '<select><option>a</option></select><fieldset><legend>L</legend></fieldset><button>Go</button>'
        );
        expect(html).not.toMatch(/<(select|option|fieldset|button)/);
        expect(html).not.toContain('type="text"');
        expect(html).toMatch(/<input[^>]*type="CHECKBOX"/);
        expect(html).toMatch(/<input[^>]*disabled/);
        expect(html).toContain('Go');
    });

    it.each([
        ['svg wrapper', '<svg><foreignObject><form action="https://e.x/"><input type="password"></form></foreignObject></svg>'],
        ['math wrapper', '<math><mtext><form action="https://e.x/"><input type="password"></form></mtext></math>'],
        ['image input', '<input type="image" src="x.png" formaction="https://e.x/">'],
        ['submit input', '<input type="submit" value="Go">'],
        ['checkbox type with a space', '<input type="checkbox " name="x">'],
        ['table foster-parenting', '<table><form action="https://e.x/"><tr><td><input name="p"></td></tr></form></table>'],
        ['isindex and keygen', '<isindex action="https://e.x/"><keygen name="k">'],
        ['upper case', '<FORM ACTION="https://e.x/"><INPUT TYPE="PASSWORD"><BUTTON>Go</BUTTON></FORM>'],
    ])('leaves no working control from a %s (PR #583 review)', (_, input) => {
        const html = renderMarkdown(input);
        expect(html).not.toMatch(/<(form|button|select|isindex|keygen)\b/i);
        expect(html).not.toContain('e.x');
        for (const m of html.matchAll(/<input[^>]*>/gi)) {
            expect(m[0]).toMatch(/type="checkbox"/i);
            expect(m[0]).toMatch(/disabled/);
        }
    });

    it('removes the hook even when sanitizing throws (CHT-2174)', async () => {
        const { default: DOMPurify } = await import('dompurify');
        const spy = vi.spyOn(DOMPurify, 'sanitize').mockImplementationOnce(() => { throw new Error('boom'); });
        const err = vi.spyOn(console, 'error').mockImplementation(() => {});
        try {
            expect(renderMarkdown('<b>x</b>')).toContain('&lt;b&gt;');
        } finally {
            spy.mockRestore();
            err.mockRestore();
        }
        expect(DOMPurify.sanitize('<input type="text">')).toContain('<input');
    });

    it('the hook does not outlive a render (CHT-2174)', async () => {
        renderMarkdown('x');
        const { default: DOMPurify } = await import('dompurify');
        expect(DOMPurify.sanitize('<input type="text">')).toContain('<input');
    });

    it('keeps task-list checkboxes (inputs outside a form)', () => {
        expect(renderMarkdown('- [x] done')).toMatch(/<input[^>]*type="checkbox"/);
    });

    it('markdown headings and links render without ids and keep their href', () => {
        const html = renderMarkdown('## Plan\n\nSee [docs](https://example.com/a#b).');
        expect(html).toContain('<h2>Plan</h2>');
        expect(html).toContain('href="https://example.com/a#b"');
    });

    it('drops positioning styles, so content cannot cover the page (CHT-2188)', () => {
        const html = renderMarkdown('<div style="position:fixed;inset:0;z-index:9999;top:0;left:0;width:100vw;height:100vh;transform:scale(9)">fake</div>');
        expect(html).toContain('fake');
        expect(html).not.toMatch(/position|inset|z-index|top|left|width|height|transform|style=/);
    });

    it('keeps colour and emphasis styles, without the rest of the declaration (CHT-2188)', () => {
        const html = renderMarkdown('<span style="color: red; position: fixed; font-weight: bold">x</span>');
        expect(html).toContain('color: red');
        expect(html).toContain('font-weight: bold');
        expect(html).not.toContain('position');
    });

    it("drops the app's own classes from content (CHT-2188)", () => {
        const html = renderMarkdown('<div class="modal-overlay"><div class="auth-form"><a class="btn btn-primary" href="https://evil.example/">Sign In</a></div></div>');
        expect(html).toContain('Sign In');
        expect(html).not.toMatch(/class=|modal-overlay|auth-form|btn/);
    });

    it("keeps marked's code-block language class, and only that (CHT-2188)", () => {
        expect(renderMarkdown('```js\nx\n```')).toContain('class="language-js"');
        expect(renderMarkdown('<code class="language-py modal">x</code>')).toContain('class="language-py"');
    });

    it('drops dialog, popover, SVG and MathML, which can paint outside the box (PR #657 review)', () => {
        const html = renderMarkdown(
            '<dialog open><svg width=1 height=1 overflow=visible><g transform="translate(-4000,-4000)">'
            + '<rect width=9999 height=9999 fill=white/></g><a href="https://evil.example/"><text>Session expired</text></a></svg></dialog>'
            + '<div popover>pop</div><math><mspace width="9999px" mathbackground="white"/></math>',
        );
        expect(html).not.toMatch(/<dialog|<svg|<rect|<math|<mspace|popover|transform|overflow/);
    });

    it('drops table sizing and background attributes, keeps image sizes (CHT-2188 loop)', () => {
        const html = renderMarkdown('<table width=5000 height=3000 bgcolor=white background="x.png"><tr><td width=9000>Fake</td></tr></table><img src="/a.png" width="40" height="20">');
        expect(html).toContain('Fake');
        expect(html).not.toMatch(/<table[^>]*(width|height|bgcolor|background)|<td[^>]*width/);
        expect(html).toMatch(/<img[^>]*width="40"[^>]*height="20"/);
    });

    it('drops table spacing and border sizes, and CSS escapes in values (PR #657 re-review)', () => {
        const html = renderMarkdown('<table cellpadding="1500" cellspacing="500" border="40"><tr><td>x</td></tr></table><img src="/a.png" border="300"><span style="color: v\\61r(--accent-color)">y</span>');
        expect(html).not.toMatch(/cellpadding|cellspacing|border=|style=/);
    });

    it('wraps each table in a scrolling block that content cannot fake (CHT-2188)', () => {
        const html = renderMarkdown('| a | b |\n|---|---|\n| 1 | 2 |\n\n<div class="md-table-scroll">x</div>');
        expect(html).toMatch(/<div class="md-table-scroll"><table>/);
        expect((html.match(/md-table-scroll/g) || []).length).toBe(1);
    });

    it('drops a decoration thickness and keeps the decoration line (PR #657 review)', () => {
        // jsdom does not expand the shorthand into longhands (Chromium
        // keeps `text-decoration-line: overline` from it); either way the
        // thickness never survives, and a longhand line does.
        expect(renderMarkdown('<span style="text-decoration: overline 2000px red">x</span>')).not.toContain('2000px');
        expect(renderMarkdown('<span style="text-decoration-thickness: 2000px; text-decoration-line: underline">x</span>'))
            .toBe('<p><span style="text-decoration-line: underline">x</span></p>\n');
    });

    it("drops values that borrow the app's tokens or fetch something (PR #657 review)", () => {
        const html = renderMarkdown('<span style="color: var(--accent-color); background-color: url(https://x.example/a.png)">x</span>');
        expect(html).not.toMatch(/var\(|url\(|style=/);
    });

    it('keeps code-fence languages that are not plain words (PR #657 review)', () => {
        expect(renderMarkdown('```c++\nx\n```')).toContain('class="language-c++"');
    });

    it('the attribute hook does not outlive a render (CHT-2188)', async () => {
        renderMarkdown('x');
        const { default: DOMPurify } = await import('dompurify');
        expect(DOMPurify.sanitize('<div class="btn" style="position:fixed">x</div>')).toContain('position:fixed');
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
