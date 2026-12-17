import { describe, it, expect } from 'vitest';
import { firstGrapheme, initialOf, initialsOf } from './initials.js';

describe('initials (CHT-2005, PR #682 review)', () => {
  it('keeps a whole grapheme: flags, ZWJ sequences, skin tones, keycaps, accents', () => {
    expect(firstGrapheme('🇬🇧 Team')).toBe('🇬🇧');
    expect(firstGrapheme('👨‍👩‍👧 Family')).toBe('👨‍👩‍👧');
    expect(firstGrapheme('👍🏽 ok')).toBe('👍🏽');
    expect(firstGrapheme('1️⃣ first')).toBe('1️⃣');
    expect(initialOf('E\u0301lise')).toBe('É');
  });

  it('skips leading space and invisible marks, and falls back', () => {
    expect(initialOf('  zed')).toBe('Z');
    expect(initialOf('\u200Bzed')).toBe('Z');
    expect(initialOf('\u200E')).toBe('U');
    expect(initialOf('', '•')).toBe('•');
    expect(initialOf(null)).toBe('U');
  });

  it('does not let upper-casing grow a letter', () => {
    expect(initialOf('ßeta')).toBe('ß');
    expect(initialOf('ada')).toBe('A');
  });

  it('gives first and last initials', () => {
    expect(initialsOf('Ada Lovelace')).toBe('AL');
    expect(initialsOf('🦊 Fox')).toBe('🦊F');
    expect(initialsOf('')).toBe('?');
  });
});
