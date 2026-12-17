import { describe, it, expect } from 'vitest';
import { stripMarkdown } from './plain-text.js';

describe('stripMarkdown (CHT-2048)', () => {
  it('drops emphasis, links, code and headings', () => {
    expect(stripMarkdown('## Done\n**Shipped** the [fix](https://example.com/x) in `app.js`'))
      .toBe('Done Shipped the fix in app.js');
  });

  it('keeps fenced code as text and drops the fences', () => {
    expect(stripMarkdown('Ran:\n```bash\njust ci\n```\nall green')).toBe('Ran: just ci all green');
    expect(stripMarkdown('half ```open')).toBe('half open');
  });

  it('handles lists, quotes, task items, images, strikethrough and rules', () => {
    expect(stripMarkdown('- one\n* two\n1. three\n- [x] four\n> quoted\n---\n![shot](a.png) ~~old~~ new'))
      .toBe('one two three four quoted shot old new');
  });

  it('leaves snake_case and lone asterisks alone', () => {
    expect(stripMarkdown('see test_relation_upgrade and 2 * 3')).toBe('see test_relation_upgrade and 2 * 3');
  });

  it('keeps * and _ inside inline code', () => {
    expect(stripMarkdown('Use `a*b` and `c*d`, or `snake_case_`')).toBe('Use a*b and c*d, or snake_case_');
  });

  it('is empty for nothing', () => {
    expect(stripMarkdown('')).toBe('');
    expect(stripMarkdown(null)).toBe('');
  });
});
