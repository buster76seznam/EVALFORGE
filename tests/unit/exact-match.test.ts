import { describe, it, expect } from 'vitest';
import { evaluateExactMatch } from '@/domain/metrics/exact-match';

const norm = { caseSensitive: false, whitespaceNormalize: true };
const normCS = { caseSensitive: true, whitespaceNormalize: true };
const noWs = { caseSensitive: false, whitespaceNormalize: false };
const noWsCS = { caseSensitive: true, whitespaceNormalize: false };

describe('evaluateExactMatch', () => {
  it('returns score 1 and passed true after normalization', () => {
    const r = evaluateExactMatch('Hello  World', 'hello world', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(1);
    expect(r.passed).toBe(true);
  });

  it('matches different case when caseSensitive is false', () => {
    const r = evaluateExactMatch('ABC', 'abc', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(1);
  });

  it('does not match different case when caseSensitive is true', () => {
    const r = evaluateExactMatch('ABC', 'abc', { threshold: 0.8, normalization: normCS });
    expect(r.score).toBe(0);
  });

  it('returns score 0 for different text', () => {
    const r = evaluateExactMatch('foo', 'bar', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(0);
    expect(r.passed).toBe(false);
  });

  it('returns score 1 when both expected and actual are empty', () => {
    const r = evaluateExactMatch('', '', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(1);
  });

  it('returns score 0 when expected non-empty and actual empty', () => {
    const r = evaluateExactMatch('something', '', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(0);
  });

  it('explanation contains expected and actual values', () => {
    const r = evaluateExactMatch('foo', 'bar', { threshold: 0.8, normalization: norm });
    expect(r.explanation).toContain('foo');
    expect(r.explanation).toContain('bar');
  });

  // Unicode handling tests
  it('handles Unicode characters correctly', () => {
    const r = evaluateExactMatch('café', 'café', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(1);
  });

  it('handles Unicode with different normalization forms', () => {
    // NFC vs NFD - é can be represented as single char or e + combining acute
    const r = evaluateExactMatch('café', 'cafe\u0301', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(0); // Different code points, no Unicode normalization applied
  });

  it('handles emoji characters', () => {
    const r = evaluateExactMatch('Hello ??', 'hello ??', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(1);
  });

  it('handles Chinese characters', () => {
    const r = evaluateExactMatch('????', '????', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(1);
  });

  it('handles mixed scripts', () => {
    const r = evaluateExactMatch('Hello ??', 'hello ??', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(1);
  });

  it('handles right-to-left text', () => {
    const r = evaluateExactMatch('?????', '?????', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(1);
  });

  // Very long strings tests
  it('handles very long matching strings', () => {
    const longStr = 'a'.repeat(10000);
    const r = evaluateExactMatch(longStr, longStr, { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(1);
  });

  it('handles very long different strings', () => {
    const longStr1 = 'a'.repeat(10000);
    const longStr2 = 'b'.repeat(10000);
    const r = evaluateExactMatch(longStr1, longStr2, { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(0);
  });

  it('handles long strings with small difference at end', () => {
    const longStr = 'x'.repeat(10000);
    const r = evaluateExactMatch(longStr + 'a', longStr + 'b', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(0);
  });

  // Whitespace normalization edge cases
  it('handles tabs and newlines with whitespaceNormalize true', () => {
    const r = evaluateExactMatch('hello\tworld\nfoo', 'hello world foo', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(1);
  });

  it('handles tabs and newlines with whitespaceNormalize false', () => {
    const r = evaluateExactMatch('hello\tworld\nfoo', 'hello world foo', { threshold: 0.8, normalization: noWsCS });
    expect(r.score).toBe(0);
  });

  it('handles multiple consecutive whitespace characters', () => {
    const r = evaluateExactMatch('a   b    c', 'a b c', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(1);
  });

  it('handles leading and trailing whitespace', () => {
    const r = evaluateExactMatch('  hello  ', 'hello', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(1);
  });

  it('handles only whitespace vs empty', () => {
    const r = evaluateExactMatch('   ', '', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(1); // Both normalize to empty
  });

  it('handles non-breaking space', () => {
    const r = evaluateExactMatch('hello\u00A0world', 'hello world', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(1); // \u00A0 is whitespace, gets normalized
  });

  it('handles zero-width space', () => {
    const r = evaluateExactMatch('hello\u200Bworld', 'hello world', { threshold: 0.8, normalization: norm });
    expect(r.score).toBe(0); // Zero-width space is not \s in JS regex
  });

  it('preserves case when caseSensitive true with unicode', () => {
    const r = evaluateExactMatch('Café', 'café', { threshold: 0.8, normalization: normCS });
    expect(r.score).toBe(0);
  });

  it('details contain normalized expected and actual', () => {
    const r = evaluateExactMatch('  Hello  ', 'hello', { threshold: 0.8, normalization: norm });
    const details = r.details as { normalizedExpected: string; normalizedActual: string; match: boolean };
    expect(details.normalizedExpected).toBe('hello');
    expect(details.normalizedActual).toBe('hello');
    expect(details.match).toBe(true);
  });

  it('threshold edge case: score 1 passes threshold 1', () => {
    const r = evaluateExactMatch('test', 'test', { threshold: 1, normalization: norm });
    expect(r.score).toBe(1);
    expect(r.passed).toBe(true);
  });

  it('threshold edge case: score 0 passes threshold 0', () => {
    const r = evaluateExactMatch('test', 'different', { threshold: 0, normalization: norm });
    expect(r.score).toBe(0);
    expect(r.passed).toBe(true); // 0 >= 0 is true
  });
});
