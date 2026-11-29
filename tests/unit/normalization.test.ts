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
});

describe('tokenize', () => {
  it('splits on whitespace and filters empties', () => {
    expect(tokenize('  a  b   c ', ci)).toEqual(['a', 'b', 'c']);
  });

  it('returns empty array for empty string', () => {
    expect(tokenize('   ', ci)).toEqual([]);
  });
});

describe('countTokens', () => {
  it('counts repeated tokens correctly', () => {
    const counts = countTokens(['a', 'b', 'a', 'a']);
    expect(counts.get('a')).toBe(3);
    expect(counts.get('b')).toBe(1);
    expect(counts.get('c')).toBeUndefined();
  });
});
