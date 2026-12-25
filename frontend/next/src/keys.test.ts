// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { COMMANDS, MODES, keyOf } from './commands.tsx';

it('has one meaning for a key, wherever two of them could be meant at once', () => {
    // These share a key and say themselves when each is meant. Any other pair is a mistake.
    const shared: Record<string, string[]> = { y: ['agree', 'crew-yes', 'going-yes', 'first'], n: ['crew-no', 'going-no', 'second'], p: ['going-next', 'priority'], enter: ['crew-ticket', 'going-open', 'open'], o: ['crew-ticket', 'going-open', 'open'], r: ['speak', 'crew-write', 'reply'], i: ['take', 'me'], d: ['crew-you', 'done'], down: ['line', 'down'], up: ['lineup', 'up'], 'mod+shift+c': ['copyurl', 'copypaper'] };
    const by = new Map<string, string[]>();
    for (const c of COMMANDS) for (const k of c.keys ?? []) by.set(k, [...(by.get(k) ?? []), c.id]);
    for (const [k, ids] of by) if (ids.length > 1) expect(ids, k).toEqual(shared[k]);
});
it('never puts a command under a key that waits for another', () => {
    const first = new Set(COMMANDS.flatMap((c) => c.keys ?? []).filter((k) => k.includes(' ')).map((k) => k.split(' ')[0]));
    for (const k of first) expect(COMMANDS.filter((c) => c.keys?.includes(k)).map((c) => c.id)).toEqual(['goto']);
});
it('says on the line only what has a key', () => { for (const c of COMMANDS) if (c.line) expect(c.keys?.length, c.id).toBeGreaterThan(0); });
it('knows every key that a button asks for, and no button spells one itself', () => {
    const files = import.meta.glob(['./*.tsx', './*/*.tsx', '!./ui.tsx', '!./*.test.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(Object.keys(files).length).toBeGreaterThan(5);
    for (const [f, text] of Object.entries(files)) {
        for (const [, id] of text.matchAll(/<Keys of="([^"]+)"/g)) expect(keyOf(id), `${f}: ${id}`).toBeTruthy();
        expect(text.match(/<Keys k="/g), f).toBeNull();
    }
    expect(Object.values(MODES).flat().every((m) => m.keys.length)).toBe(true);
});
it('numbers the places in the order the sidebar has them', () => {
    const ids = [...COMMANDS].map((c) => ({ id: c.id, n: c.keys?.find((k) => /^\d$/.test(k)) })).filter((c) => c.n && COMMANDS.find((x) => x.id === c.id)!.section === 'Go to').sort((a, b) => Number(a.n) - Number(b.n));
    expect(ids.map((c) => c.id)).toEqual(['desk', 'mine', 'going', 'triage', 'active', 'current', 'crew']);
});
it('goes to a place by the letter it starts with in the sidebar', () => {
    for (const [name, id] of [['Desk', 'desk'], ['My issues', 'mine'], ['How it’s going', 'going'], ['Triage', 'triage'], ['Issues', 'active'], ['Sprint', 'current'], ['Crew', 'crew']]) expect(keyOf(id), name).toBe(`g ${name[0].toLowerCase()}`);
});
