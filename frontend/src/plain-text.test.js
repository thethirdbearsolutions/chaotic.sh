import { describe, it, expect } from 'vitest';
import { expectKeepsPace } from '../../testdata/run-away.ts';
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

describe('stripMarkdown review cases (PR #688)', () => {
  it.each(['\n', ' \n', '`', '*a', '[', '- '])('stays fast on a body of nothing but %j', (unit) => {
    // Some rules look ahead to the end of a line from every mark on it, which
    // is n * n at worst and fine for 2,000 characters. n * n * n is not.
    expectKeepsPace((length) => () => {
      for (let n = 0; n < 10; n++) stripMarkdown(unit.repeat(length / unit.length));
    }, 120, 1920, { power: 2 });
  });

  it('reads only the start of a long body', () => {
    expect(stripMarkdown('a'.repeat(5000)).length).toBe(2000);
  });

  it('strips nested emphasis', () => {
    expect(stripMarkdown('**bold *nested* text**')).toBe('bold nested text');
  });

  it('leaves globs, handles and escaped characters as written', () => {
    expect(stripMarkdown('*.log and *.tmp')).toBe('*.log and *.tmp');
    expect(stripMarkdown('ping @_bot_ now')).toBe('ping @_bot_ now');
    expect(stripMarkdown('\\*not italic\\*')).toBe('*not italic*');
  });

  it('drops rules made of spaced markers and setext underlines', () => {
    expect(stripMarkdown('above\n- - -\nbelow')).toBe('above below');
    expect(stripMarkdown('Title\n=====\nbody')).toBe('Title body');
  });

  it('does not join emphasis across paragraphs', () => {
    expect(stripMarkdown('a *b\n\nc* d')).toBe('a *b c* d');
  });

  it('handles double-backtick code and a marker character already in the text', () => {
    expect(stripMarkdown('use ``a `b` c`` here')).toBe('use a `b` c here');
    expect(stripMarkdown('x\uE0000\uE000y')).toBe('x0y');
  });
});
