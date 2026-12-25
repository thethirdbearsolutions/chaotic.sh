/** A file is built only on files that aren't built on it. In a circle, what's there yet depends on who was asked for first. */
import { expect, it } from 'vitest';

const files = import.meta.glob('./*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const from = (file: string) => [...(files[file] ?? '').matchAll(/^(?:import|export) (?!type )(?:[^;']*? from )?'(\.\/[\w.]+)';/gm)].map((m) => m[1]);

it('no import goes round in a circle', () => {
    const done = new Set<string>(), circles: string[] = [];
    const go = (file: string, path: string[]) => {
        if (path.includes(file)) return void circles.push([...path.slice(path.indexOf(file)), file].join(' > '));
        if (done.has(file)) return;
        for (const next of from(file)) go(next, [...path, file]);
        done.add(file);
    };
    Object.keys(files).forEach((f) => go(f, []));
    expect(from('./main.tsx')).toContain('./data.ts');
    expect(circles).toEqual([]);
});
