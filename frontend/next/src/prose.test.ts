// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { safeHtml, same } from './prose.ts';
import { editable } from './rich.ts';

const shown = (md: string) => { const d = document.createElement('div'); d.innerHTML = safeHtml(md); return d; };

describe('what others wrote, shown', () => {
    it('keeps everything Markdown makes', () => {
        const d = shown('# Title\n\n| a | b |\n|---|--:|\n| 1 | 2 |\n\n- [x] done\n- [ ] not yet\n\n![chart](https://example.com/c.png)\n\n```js\n1 < 2\n```\n\n<details><summary>More</summary>inside</details>');
        for (const tag of ['h1', 'table', 'td', 'img', 'pre code', 'details summary']) expect(d.querySelector(tag), tag).toBeTruthy();
        expect([...d.querySelectorAll('input')].map((x) => [x.type, x.checked, x.disabled])).toEqual([['checkbox', true, true], ['checkbox', false, true]]);
    });
    it('lets nobody build a sign-in box, or anything else that looks like ours', () => {
        const d = shown('<div class="veil" style="position:fixed;inset:0" id="root" data-prop="status"><div class="signin float" popover><form action="https://evil.example"><input name="email" type="email"><textarea>words</textarea><select><option>x</option></select><button class="main">Sign in</button></form><dialog open>hi</dialog><svg><rect width="9999" height="9999"/></svg></div></div>');
        expect(d.querySelector('form, input, textarea, select, button, dialog, svg, [class], [style], [id], [data-prop], [popover]')).toBeNull();
        expect(d.textContent).toContain('words');
    });
    it('runs nothing', () => {
        const d = shown('<img src=x onerror=alert(1)><a href="javascript:alert(1)">x</a><script>alert(1)</script><iframe src="https://evil.example"></iframe><style>*{display:none}</style>\n\n[y](javascript:alert(1))');
        expect(d.querySelector('script, iframe, style, [onerror]')).toBeNull();
        expect([...d.querySelectorAll('a')].some((a) => /javascript/i.test(a.getAttribute('href') ?? ''))).toBe(false);
    });
});

describe('what the rich editor may touch', () => {
    const fine = {
        words: 'Plain words, **bold**, *slanted*, `code`, ~~gone~~ and [a link](https://example.com).', bare: 'See https://example.com/a?b=c&d=e for more', lines: 'one\ntwo\n\nthree',
        list: '* one\n* two\n  * under two\n\n1. first\n2. second', boxes: '- [ ] not yet\n- [x] done', headings: '## Why\n\nBecause.\n\n### How\n\nSo.', code: '```python\nif a < b:\n    pass\n```',
        quote: '> said\n> twice', rule: 'a\n\n---\n\nb', key: 'As in ENG-12, ask @ada about snake_case_names.', odd: 'Use a * b, 1 < 2 & 3 > 2',
    };
    for (const [name, md] of Object.entries(fine)) it(`${name}: yes`, () => expect(editable(md)).toBe(true));
    const lost = {
        table: 'Before\n\n| a | b |\n|---|---|\n| 1 | 2 |', picture: 'Look: ![chart](https://example.com/c.png)', html: '<details><summary>More</summary>\n\ninside\n\n</details>',
        note: 'Seen\n\n<!-- keep: 12 -->', sub: 'H<sub>2</sub>O', mixed: '- [x] a\n- plain\n\n| a |\n|---|\n| 1 |',
    };
    for (const [name, md] of Object.entries(lost)) it(`${name}: no, it would be lost`, () => expect(editable(md)).toBe(false));
    it('knows the same thing written two ways', () => {
        expect(same('* a\n* b', '- a\n- b')).toBe(true);
        expect(same('- [x] a', '- [ ] a')).toBe(false);
        expect(same('a', 'a b')).toBe(false);
    });
});
