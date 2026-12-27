/** A file is built only on files that aren't built on it. In a circle, what's there yet depends on who was asked for first. */
import { expect, it } from 'vitest';
import readme from '../README.md?raw';

const files = import.meta.glob('./*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
/** What it needs to run. Types are gone by then. */
export const needs = (text: string) => [...text.replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*/g, '').replace(/\b(import|export)\s+type\b[^'"]*['"][^'"]*['"]/g, '')
    .matchAll(/\b(?:from|import)\s*\(?\s*['"](\.\/[^'"]+)['"]/g)].map((m) => m[1]);

it('sees every way to ask for a file', () => {
    expect(needs(`import { a } from './a.ts';\nimport './b.ts'\nimport {\n  c, // it's c; really\n  type D,\n} from "./c-c.ts";\nexport { e } from './e.ts';\nconst f = await import('./f.ts');\nimport type { G } from './g.ts';`)).toEqual(['./a.ts', './b.ts', './c-c.ts', './e.ts', './f.ts']);
});
it('no import goes round in a circle', () => {
    const done = new Set<string>(), circles: string[] = [];
    const go = (file: string, path: string[]) => {
        if (path.includes(file)) return void circles.push([...path.slice(path.indexOf(file)), file].join(' > '));
        if (done.has(file)) return;
        for (const next of needs(files[file] ?? '')) go(next, [...path, file]);
        done.add(file);
    };
    Object.keys(files).filter((f) => !f.includes('.test.')).forEach((f) => go(f, []));
    expect(done.size).toBeGreaterThan(20);
    expect(circles).toEqual([]);
});
it('what holds the data is built in the order the README gives', () => {
    const order = [...readme.split('## Where the data lives')[1].split('\n## ')[0].matchAll(/^\| `(\w+\.ts)` \|/gm)].map((m) => `./${m[1]}`);
    expect(order).toHaveLength(11);
    expect(order.flatMap((f, n) => needs(files[f]).filter((x) => order.indexOf(x) > n).map((x) => `${f} needs ${x}`))).toEqual([]);
});
