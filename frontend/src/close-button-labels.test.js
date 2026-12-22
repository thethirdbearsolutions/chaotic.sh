// CHT-2197: a button whose only text is "×" is announced by a screen reader
// as "times" or just "button". Every such button, in the page template and
// in the markup the modules render, carries an aria-label saying what it
// does ("Close dialog", "Remove filter", ...).
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '..');

// Every module, subfolders included (components/, editor/: PR #728 review, F5).
function modules(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return modules(full);
        return entry.name.endsWith('.js') && !entry.name.endsWith('.test.js') ? [full] : [];
    });
}

const sources = [path.join(root, 'templates', 'index.html'), ...modules(path.join(root, 'src'))];

// A <button ...> whose content is only a multiplication or cross sign, in
// any spelling (PR #728 review, F1 and F5). Quoted attribute values may
// hold `>` (an arrow function in a handler), so they are skipped whole.
const CROSS = '(?:×|&times;|&#0*215;|&#[xX]0*[dD]7;|✕|✖|⨯)\\uFE0F?';
const ICON_ONLY_CLOSE = new RegExp(`<button\\b((?:[^>"']|"[^"]*"|'[^']*')*)>\\s*${CROSS}\\s*</button>`, 'g');

function iconOnlyCloseButtons(text) {
    return [...text.matchAll(ICON_ONLY_CLOSE)].map((m) => m[0]);
}

describe('icon-only × buttons have an accessible name (CHT-2197)', () => {
    it('finds the buttons it checks (the scan is not vacuous)', () => {
        const all = sources.flatMap((file) => iconOnlyCloseButtons(fs.readFileSync(file, 'utf-8')));
        expect(all.length).toBeGreaterThanOrEqual(5);
    });

    for (const file of sources) {
        it(`${path.relative(root, file)}`, () => {
            const missing = iconOnlyCloseButtons(fs.readFileSync(file, 'utf-8'))
                .filter((tag) => !/\saria-label="\s*[^"\s][^"]*"/.test(tag));
            expect(missing).toEqual([]);
        });
    }

    it('each filter chip\'s × names the filter it removes', () => {
        const src = fs.readFileSync(path.join(root, 'src', 'issues-render.js'), 'utf-8');
        const [chipButton] = iconOnlyCloseButtons(src);
        expect(chipButton).toMatch(/aria-label="Remove filter \$\{escapeAttr\(chip\.label\)\}: \$\{escapeAttr\(chip\.value\)\}"/);
    });

    it('every icon-only × button is type="button", so none submits a form', () => {
        const all = sources.flatMap((file) => iconOnlyCloseButtons(fs.readFileSync(file, 'utf-8')));
        expect(all.filter((tag) => !/\btype="button"/.test(tag))).toEqual([]);
    });

    it('the shared dialog close button is named "Close dialog"', () => {
        const html = fs.readFileSync(path.join(root, 'templates', 'index.html'), 'utf-8');
        const [close] = iconOnlyCloseButtons(html).filter((tag) => tag.includes('modal-close'));
        expect(close).toMatch(/aria-label="Close dialog"/);
    });

    it('the scan sees the spellings and markup it claims to', () => {
        const probe = [
            '<button onclick="(e) => go(e)" aria-label="A">&#215;</button>',
            '<button type="button">&#xd7;</button>',
            '<button>✕</button>',
            '<button>&times;</button>', '<button>✖\uFE0F</button>', '<button>⨯</button>',
            '<button>&#XD7;</button>', '<button>&#0215;</button>',
        ].join('');
        expect(iconOnlyCloseButtons(probe)).toHaveLength(8);
        expect(iconOnlyCloseButtons('<button>Close</button><span>×</span>')).toHaveLength(0);
        // A data- attribute is not a name (PR #728 re-review, N2).
        expect(/\saria-label="\s*[^"\s][^"]*"/.test('<button data-aria-label="x">×</button>')).toBe(false);
    });
});
