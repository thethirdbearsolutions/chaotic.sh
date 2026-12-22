// CHT-2197: a button whose only text is "×" is announced by a screen reader
// as "times" or just "button". Every such button, in the page template and
// in the markup the modules render, carries an aria-label saying what it
// does ("Close dialog", "Remove filter", ...).
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '..');
const sources = [
    path.join(root, 'templates', 'index.html'),
    ...fs.readdirSync(path.join(root, 'src'))
        .filter((name) => name.endsWith('.js') && !name.endsWith('.test.js'))
        .map((name) => path.join(root, 'src', name)),
];

// A <button ...> whose content is only a multiplication sign.
const ICON_ONLY_CLOSE = /<button\b([^>]*)>\s*(?:×|&times;)\s*<\/button>/g;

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
                .filter((tag) => !/\baria-label="[^"]+"/.test(tag));
            expect(missing).toEqual([]);
        });
    }

    it('the shared dialog close button is named "Close dialog"', () => {
        const html = fs.readFileSync(path.join(root, 'templates', 'index.html'), 'utf-8');
        expect(html).toMatch(/<button type="button" class="modal-close" aria-label="Close dialog">/);
    });
});
