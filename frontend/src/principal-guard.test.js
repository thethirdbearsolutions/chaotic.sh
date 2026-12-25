/**
 * People and agents are told apart by one primitive, principal.js
 * (CHT-1429). This test reads every module and fails when one renders a
 * principal's avatar or name itself, so a new screen cannot quietly show
 * an agent as a person.
 *
 * What it catches:
 * - a call to the avatar and badge helpers (`renderAvatar`,
 *   `avatarInitial`, `renderAgentBadge`, `renderPrincipalBadge`) outside
 *   principal.js and utils.js, where they are defined;
 * - a `*_name` field of an actor (author_name, assignee_name, ...) put
 *   into a template (`${...}`) anywhere else.
 *
 * What it cannot see, being a line-by-line reading: a name copied into a
 * local variable first, names joined with `+`, a principal's `.name`, or
 * a call to principal.js without the summary (`principalLabel(null, ...)`).
 * Those are for review; this catches the common way a screen goes wrong.
 *
 * A line may opt out with a `principal-ok:` comment saying why it is
 * right as it is. Each one is listed in OPT_OUTS below, so adding one is a
 * visible change to this test.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = dirname(fileURLToPath(import.meta.url));
const HOME = new Set(['principal.js', 'utils.js']);
const HELPERS = /\b(renderAvatar|avatarInitial|renderAgentBadge|renderPrincipalBadge)\s*\(/;
const ACTORS = '(?:author|assignee|creator|actor|attested_by|approved_by|requested_by|rejected_by|claimed_by|'
    + 'source_user|target_user|user|uploader|opened_by|ended_by|set_by|deleted_by)';
const NAME_IN_TEMPLATE = new RegExp(`\\$\\{[^}]*\\b(?:\\w+\\.)*${ACTORS}_name\\b`);

// Every line that opts out, as `file: count`. Change it on purpose.
const OPT_OUTS = {
    'channel-view.js': 2,
};

function modules() {
    // The subfolders too (components/, editor/), by their path from src.
    return readdirSync(SRC, { recursive: true })
        .map(f => String(f))
        .filter(f => f.endsWith('.js') && !f.endsWith('.test.js') && !HOME.has(f) && !f.includes('node_modules'));
}

function strip(line) {
    // A name handed to principal.js is what it should be...
    return line.replace(/^\s*(\/\/|\*).*$/, '')
        // ...and one only asked whether it is there decides nothing shown.
        .replace(/(?:\w+\.)*\w+_name\s*\?(?![?.])/g, '')
        .replace(/\b(renderPrincipal|principalLabel|principalAvatar|principalInitial|principalBadge)\([^()]*(\([^()]*\)[^()]*)*\)/g, '');
}

const offencesIn = (line) => HELPERS.test(strip(line)) || NAME_IN_TEMPLATE.test(strip(line));

function offences(file) {
    const found = [];
    readFileSync(join(SRC, file), 'utf8').split('\n').forEach((line, i) => {
        if (line.includes('principal-ok:')) return;
        const code = strip(line);
        if (HELPERS.test(code)) found.push(`${file}:${i + 1}: calls an avatar or badge helper: ${line.trim()}`);
        else if (NAME_IN_TEMPLATE.test(code)) found.push(`${file}:${i + 1}: renders an actor's name: ${line.trim()}`);
    });
    return found;
}

describe('principals are rendered only by principal.js (CHT-1429)', () => {
    it('no module renders an avatar, a badge or an actor name itself', () => {
        const found = modules().flatMap(offences);
        expect(found, 'Use renderPrincipal / principalAvatar / principalInitial / principalLabel from principal.js').toEqual([]);
    });

    it('opt-outs are only the listed ones', () => {
        const counts = {};
        for (const f of modules()) {
            const n = readFileSync(join(SRC, f), 'utf8').split('\n').filter(l => l.includes('principal-ok:')).length;
            if (n) counts[f] = n;
        }
        expect(counts).toEqual(OPT_OUTS);
    });

    it('catches what it is meant to catch', () => {
        expect(NAME_IN_TEMPLATE.test('<b>${escapeHtml(comment.author_name)}</b>')).toBe(true);
        expect(NAME_IN_TEMPLATE.test('by ${att.attested_by_name || "x"}')).toBe(true);
        expect(NAME_IN_TEMPLATE.test('${issue.project_name}')).toBe(false);
        expect(HELPERS.test('${renderAvatar(a)}')).toBe(true);
        expect(offencesIn('${c.author_name ? renderPrincipal(c.author, { name: c.author_name }) : ""}')).toBe(false);
        expect(offencesIn('${c.author_name ? c.author_name : ""}')).toBe(true);
    });
});
