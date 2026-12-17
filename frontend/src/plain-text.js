/**
 * Markdown to one line of plain text, for previews that show a snippet
 * rather than the rendered body: document cards and inbox rows
 * (CHT-2048). Not a parser: it drops the common syntax so a preview reads
 * as words, and never produces markup (callers still escape it).
 */

// A preview shows a line or two: only the start of a long body is read,
// which also bounds the regexes' work on adversarial input (PR #688 review).
const READ_AT_MOST = 2000;
// Private-use marker for text set aside (code, escaped characters).
const MARK = '\uE000';

export function stripMarkdown(text, { maxLength = READ_AT_MOST } = {}) {
  if (!text) return '';
  const kept = [];
  const keep = (_m, inner) => `${MARK}${kept.push(inner) - 1}${MARK}`;
  return String(text)
    .slice(0, maxLength)
    .replaceAll(MARK, '')  // the marker can't be in the text itself
    // Set aside first, so no rule below eats a `*` or `_` inside them:
    .replace(/```[^\n]*\n([\s\S]*?)```/g, keep)  // fenced code: keep the code
    .replace(/```/g, '')  // an unclosed fence
    .replace(/``([^\n]+?)``/g, keep)  // double-backtick code (may hold a backtick)
    .replace(/`([^`\n]+)`/g, keep)  // inline code
    .replace(/\\([\\`*_{}[\]()#+\-.!~>|])/g, keep)  // backslash escapes
    .replace(/^[ \t]*([-*_])([ \t]*\1){2,}[ \t]*$/gm, '')  // horizontal rules, before lists
    .replace(/^[ \t]*(=+|-+)[ \t]*$/gm, '')  // setext underlines
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')  // headings
    .replace(/!\[([^\]\n]*)\]\([^)\n]*\)/g, '$1')  // images: their alt text
    .replace(/\[([^\]\n]+)\]\([^)\n]+\)/g, '$1')  // links
    .replace(/\*\*([^\n]+?)\*\*/g, '$1')  // bold (may hold italic)
    .replace(/__([^\n]+?)__/g, '$1')  // bold alt
    .replace(/(^|[^\w*])\*(\S(?:[^*\n]*\S)?)\*(?![\w*])/g, '$1$2')  // italic, not a glob like *.log
    .replace(/(^|[^\w@])_(\S(?:[^_\n]*\S)?)_(?!\w)/g, '$1$2')  // italic alt, not snake_case or @_handle_
    .replace(/~~([^~\n]+)~~/g, '$1')  // strikethrough
    .replace(/^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]+/gm, '')  // task list items
    .replace(/^[ \t]*[-*+][ \t]+/gm, '')  // unordered lists
    .replace(/^[ \t]*\d{1,9}[.)][ \t]+/gm, '')  // ordered lists
    .replace(/^[ \t]*>[ \t]?/gm, '')  // blockquotes
    .replace(new RegExp(`${MARK}(\\d+)${MARK}`, 'g'), (_m, i) => kept[Number(i)] ?? '')
    .replace(/\s+/g, ' ')  // collapse whitespace and newlines
    .trim();
}
