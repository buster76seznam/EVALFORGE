import { describe, it, expect } from 'vitest';
import { normalize, tokenize, countTokens } from '@/domain/normalization';

const ci = { caseSensitive: false, whitespaceNormalize: true };
const cs = { caseSensitive: true, whitespaceNormalize: true };
const noWs = { caseSensitive: false, whitespaceNormalize: false };

describe('normalize', () => {
  it('lowercases when caseSensitive is false', () => {
    expect(normalize('Hello WORLD', ci)).toBe('hello world');
  });

  it('preserves case when caseSensitive is true', () => {
    expect(normalize('Hello WORLD', cs)).toBe('Hello WORLD');
  });

  it('collapses multiple spaces and trims when whitespaceNormalize is true', () => {
    expect(normalize('  a   b    c  ', ci)).toBe('a b c');
  });

  it('only trims when whitespaceNormalize is false', () => {
    expect(normalize('  a   b  ', noWs)).toBe('a   b');
  });

  // Unicode normalization tests
  it('handles Unicode characters without normalization', () => {
    expect(normalize('café', ci)).toBe('café');
  });

  it('handles Unicode case folding', () => {
    expect(normalize('CAFÉ', ci)).toBe('café');
  });

  it('handles Greek sigma case folding', () => {
    // ? (uppercase) -> ? (lowercase) or ? (final sigma)
    expect(normalize('?', ci)).toBe('?');
  });

  it('handles German sharp S', () => {
    // ß -> ss in lowercase (but JS toLowerCase keeps ß)
    expect(normalize('ß', ci)).toBe('ß');
  });

  it('handles Turkish I dotless', () => {
    // JS toLowerCase doesn't handle Turkish locale
    expect(normalize('I', ci)).toBe('i');
  });

  it('handles emoji', () => {
    expect(normalize('Hello ?? World', ci)).toBe('hello ?? world');
  });

  it('handles Chinese characters', () => {
    expect(normalize('?? ??', ci)).toBe('?? ??');
  });

  it('handles mixed scripts', () => {
    expect(normalize('Hello ??', ci)).toBe('hello ??');
  });

  it('handles right-to-left text', () => {
    expect(normalize('?????', ci)).toBe('?????');
  });

  // Various whitespace characters tests
  it('handles tabs', () => {
    expect(normalize('a\tb', ci)).toBe('a b');
  });

  it('handles newlines', () => {
    expect(normalize('a\nb', ci)).toBe('a b');
  });

  it('handles carriage returns', () => {
    expect(normalize('a\rb', ci)).toBe('a b');
  });

  it('handles form feeds', () => {
    expect(normalize('a\fb', ci)).toBe('a b');
  });

  it('handles vertical tabs', () => {
    expect(normalize('a\vb', ci)).toBe('a b');
  });

  it('handles non-breaking space', () => {
    expect(normalize('a\u00A0b', ci)).toBe('a b');
  });

  it('handles zero-width space (not matched by \\s)', () => {
    expect(normalize('a\u200Bb', ci)).toBe('a\u200Bb'); // ZWSP not collapsed
  });

  it('handles multiple whitespace types together', () => {
    expect(normalize('a \t\n b', ci)).toBe('a b');
  });

  // Edge case empty strings tests
  it('handles empty string', () => {
    expect(normalize('', ci)).toBe('');
  });

  it('handles only whitespace', () => {
    expect(normalize('   ', ci)).toBe('');
  });

  it('handles only tabs and newlines', () => {
    expect(normalize('\t\n\r', ci)).toBe('');
  });

  it('handles string with only non-breaking spaces', () => {
    expect(normalize('\u00A0\u00A0', ci)).toBe('');
  });

  it('preserves empty string with whitespaceNormalize false', () => {
    expect(normalize('', noWs)).toBe('');
  });

  it('preserves whitespace-only string with whitespaceNormalize false', () => {
    expect(normalize('   ', noWs)).toBe('');
  });

  // Additional edge cases
  it('handles leading/trailing whitespace with whitespaceNormalize false', () => {
    expect(normalize('  hello  ', noWs)).toBe('hello');
  });

  it('handles case sensitive with whitespace normalize', () => {
    const csWs = { caseSensitive: true, whitespaceNormalize: true };
    expect(normalize('  Hello  ', csWs)).toBe('Hello');
  });

  it('handles very long string', () => {
    const long = 'x'.repeat(10000);
    expect(normalize(long, ci)).toBe(long);
  });

  it('handles string with only case difference', () => {
    expect(normalize('TEST', ci)).toBe('test');
    expect(normalize('TEST', cs)).toBe('TEST');
  });
});

describe('tokenize', () => {
  it('splits on whitespace and filters empties', () => {
    expect(tokenize('  a  b   c ', ci)).toEqual(['a', 'b', 'c']);
  });

  it('returns empty array for empty string', () => {
    expect(tokenize('   ', ci)).toEqual([]);
  });

  it('handles tabs and newlines as separators', () => {
    expect(tokenize('a\tb\nc', ci)).toEqual(['a', 'b', 'c']);
  });

  it('handles non-breaking space as separator', () => {
    expect(tokenize('a\u00A0b', ci)).toEqual(['a', 'b']);
  });

  it('does not split on zero-width space', () => {
    expect(tokenize('a\u200Bb', ci)).toEqual(['a\u200Bb']);
  });

  it('handles Unicode tokens', () => {
    expect(tokenize('café monde', ci)).toEqual(['café', 'monde']);
  });

  it('handles emoji tokens', () => {
    expect(tokenize('hello ?? world', ci)).toEqual(['hello', '??', 'world']);
  });

  it('handles Chinese tokens', () => {
    expect(tokenize('?? ??', ci)).toEqual(['??', '??']);
  });

  it('preserves case when caseSensitive true', () => {
    expect(tokenize('Hello WORLD', cs)).toEqual(['Hello', 'WORLD']);
  });

  it('lowercases when caseSensitive false', () => {
    expect(tokenize('Hello WORLD', ci)).toEqual(['hello', 'world']);
  });

  it('handles single character tokens', () => {
    expect(tokenize('a b c', ci)).toEqual(['a', 'b', 'c']);
  });

  it('handles tokens with punctuation', () => {
    expect(tokenize('hello, world!', ci)).toEqual(['hello,', 'world!']);
  });

  it('handles tokens with numbers', () => {
    expect(tokenize('version 1.0.0', ci)).toEqual(['version', '1.0.0']);
  });

  it('handles tokens with special characters', () => {
    expect(tokenize('test@example.com', ci)).toEqual(['test@example.com']);
  });

  it('handles very long text', () => {
    const long = 'word '.repeat(5000).trim();
    const tokens = tokenize(long, ci);
    expect(tokens.length).toBe(5000);
    expect(tokens[0]).toBe('word');
  });
});

describe('countTokens', () => {
  it('counts repeated tokens correctly', () => {
    const counts = countTokens(['a', 'b', 'a', 'a']);
    expect(counts.get('a')).toBe(3);
    expect(counts.get('b')).toBe(1);
    expect(counts.get('c')).toBeUndefined();
  });

  it('handles empty array', () => {
    const counts = countTokens([]);
    expect(counts.size).toBe(0);
  });

  it('handles single token', () => {
    const counts = countTokens(['a']);
    expect(counts.get('a')).toBe(1);
  });

  it('handles Unicode tokens', () => {
    const counts = countTokens(['café', 'café', 'monde']);
    expect(counts.get('café')).toBe(2);
    expect(counts.get('monde')).toBe(1);
  });

  it('handles emoji tokens', () => {
    const counts = countTokens(['??', '??', 'world']);
    expect(counts.get('??')).toBe(2);
    expect(counts.get('world')).toBe(1);
  });

  it('handles case sensitivity based on input', () => {
    const counts = countTokens(['A', 'a', 'A']);
    expect(counts.get('A')).toBe(2);
    expect(counts.get('a')).toBe(1);
  });

  it('returns new Map each call', () => {
    const counts1 = countTokens(['a']);
    const counts2 = countTokens(['b']);
    expect(counts1).not.toBe(counts2);
  });
});
