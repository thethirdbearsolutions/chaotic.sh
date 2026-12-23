/** What the rich editor understands, and whether that's enough for a given text. */
import { getSchema } from '@tiptap/core';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Markdown, MarkdownManager } from '@tiptap/markdown';
import StarterKit from '@tiptap/starter-kit';
import { same } from './prose.ts';

// Underline has no Markdown of its own, so everybody else would read plus signs.
export const RICH = [StarterKit.configure({ underline: false, link: { openOnClick: true } }), TaskList, TaskItem.configure({ nested: true }), Markdown];

let tools: { schema: ReturnType<typeof getSchema>; manager: MarkdownManager } | undefined;
let last: { md: string; ok: boolean } | undefined;
/**
 * Does this text come out of the editor meaning what it did going in? The
 * editor writes the whole text back, so what it doesn't know (a table, a
 * picture, HTML) would be gone for everybody at the first letter typed.
 */
export function editable(md: string): boolean {
    if (!md.trim()) return true;
    if (last?.md === md) return last.ok;
    let ok = false;
    try {
        tools ??= { schema: getSchema(RICH), manager: new MarkdownManager({ extensions: RICH }) };
        const doc = tools.schema.nodeFromJSON(tools.manager.parse(md));
        doc.check();
        ok = same(md, tools.manager.serialize(doc.toJSON()));
    } catch { /* It can't be read at all: edit it as it's written. */ }
    last = { md, ok };
    return ok;
}
