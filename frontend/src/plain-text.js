/**
 * Markdown to one line of plain text, for previews that show a snippet
 * rather than the rendered body: document cards and inbox rows
 * (CHT-2048). Not a parser: it drops the common syntax so a preview reads
 * as words, and never produces markup (callers still escape it).
 */
export function stripMarkdown(text) {
  if (!text) return '';
  return String(text)
    .replace(/```[^\n]*\n([\s\S]*?)```/g, '$1')  // Fenced code: keep the code
    .replace(/```/g, '')  // An unclosed fence
    .replace(/^#{1,6}\s+/gm, '')  // Headers
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')  // Images: their alt text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')  // Links
    .replace(/\*\*([^*]+)\*\*/g, '$1')  // Bold
    .replace(/\*([^*\s][^*]*)\*/g, '$1')  // Italic
    .replace(/__([^_]+)__/g, '$1')  // Bold alt
    .replace(/(^|\W)_([^_]+)_(?=\W|$)/g, '$1$2')  // Italic alt, not snake_case
    .replace(/~~([^~]+)~~/g, '$1')  // Strikethrough
    .replace(/`([^`]+)`/g, '$1')  // Inline code
    .replace(/^\s*[-*+]\s+\[[ xX]\]\s+/gm, '')  // Task list items
    .replace(/^\s*[-*+]\s+/gm, '')  // Unordered lists
    .replace(/^\s*\d+\.\s+/gm, '')  // Ordered lists
    .replace(/^\s*>\s?/gm, '')  // Blockquotes
    .replace(/^\s*([-*_])(\s*\1){2,}\s*$/gm, '')  // Horizontal rules
    .replace(/\s+/g, ' ')  // Collapse whitespace and newlines
    .trim();
}
