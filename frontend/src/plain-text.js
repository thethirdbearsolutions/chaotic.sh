/**
 * Markdown to one line of plain text, for previews that show a snippet
 * rather than the rendered body: document cards and inbox rows
 * (CHT-2048). Not a parser: it drops the common syntax so a preview reads
 * as words, and never produces markup (callers still escape it).
 */
export function stripMarkdown(text) {
  if (!text) return '';
  // Inline code first, set aside, so emphasis rules cannot eat a `*` or
  // `_` inside it ("`a*b` and `c*d`").
  const code = [];
  const keep = (_m, inner) => `\uE000${code.push(inner) - 1}\uE000`;
  return String(text)
    .replace(/```[^\n]*\n([\s\S]*?)```/g, keep)  // Fenced code: keep the code
    .replace(/```/g, '')  // An unclosed fence
    .replace(/`([^`]+)`/g, keep)  // Inline code
    .replace(/^#{1,6}\s+/gm, '')  // Headers
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')  // Images: their alt text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')  // Links
    .replace(/\*\*([^*]+)\*\*/g, '$1')  // Bold
    .replace(/\*([^*\s][^*]*)\*/g, '$1')  // Italic
    .replace(/__([^_]+)__/g, '$1')  // Bold alt
    .replace(/(^|\W)_([^_]+)_(?=\W|$)/g, '$1$2')  // Italic alt, not snake_case
    .replace(/~~([^~]+)~~/g, '$1')  // Strikethrough
    .replace(/^\s*[-*+]\s+\[[ xX]\]\s+/gm, '')  // Task list items
    .replace(/^\s*[-*+]\s+/gm, '')  // Unordered lists
    .replace(/^\s*\d+\.\s+/gm, '')  // Ordered lists
    .replace(/^\s*>\s?/gm, '')  // Blockquotes
    .replace(/^\s*([-*_])(\s*\1){2,}\s*$/gm, '')  // Horizontal rules
    .replace(/\uE000(\d+)\uE000/g, (_m, i) => code[Number(i)])
    .replace(/\s+/g, ' ')  // Collapse whitespace and newlines
    .trim();
}
