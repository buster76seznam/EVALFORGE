import { describe, it, expect } from 'vitest';
import { evaluateTokenF1 } from '@/domain/metrics/token-f1';

const norm = { caseSensitive: false, whitespaceNormalize: true };

describe('evaluateTokenF1', () => {
  it('returns f1 1 for identical text', () => {
    const r = evaluateTokenF1('the cat sat', 'the cat sat', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(1);
  });

  it('returns f1 0 for completely different text', () => {
    const r = evaluateTokenF1('aa bb', 'cc dd', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(0);
  });

  it('handles repeated tokens (cat cat dog vs cat dog => 0.8)', () => {
    const r = evaluateTokenF1('cat cat dog', 'cat dog', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(0.8);
  });

  it('returns f1 1 when both empty (vacuous)', () => {
    const r = evaluateTokenF1('', '', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(1);
  });

  it('returns f1 0 when expected empty and actual non-empty', () => {
    const r = evaluateTokenF1('', 'a b', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(0);
  });

  it('returns f1 0 when actual empty and expected non-empty', () => {
    const r = evaluateTokenF1('a b', '', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(0);
  });

  it('explanation mentions lexical overlap, not semantic', () => {
    const r = evaluateTokenF1('a b', 'a c', { threshold: 0.5, normalization: norm });
    expect(r.explanation.toLowerCase()).toContain('lexical');
    expect(r.explanation.toLowerCase()).toContain('not semantic');
  });

  // Unicode tokens tests
  it('handles Unicode tokens', () => {
    const r = evaluateTokenF1('café monde', 'café monde', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(1);
  });

  it('handles emoji tokens', () => {
    const r = evaluateTokenF1('hello ?? world', 'hello ?? world', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(1);
  });

  it('handles Chinese tokens', () => {
    const r = evaluateTokenF1('?? ??', '?? ??', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(1);
  });

  it('handles mixed script tokens', () => {
    const r = evaluateTokenF1('hello ??', 'hello ??', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(1);
  });

  it('handles right-to-left tokens', () => {
    const r = evaluateTokenF1('????? ???????', '????? ???????', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(1);
  });

  it('handles Unicode normalization differences (NFC vs NFD)', () => {
    const r = evaluateTokenF1('café', 'cafe\u0301', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(0); // Different code points
  });

  // Single character tokens tests
  it('handles single character tokens', () => {
    const r = evaluateTokenF1('a b c', 'a b c', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(1);
  });

  it('handles single character partial match', () => {
    const r = evaluateTokenF1('a b c', 'a b d', { threshold: 0.5, normalization: norm });
    // common=2, expected=3, actual=3 => precision=2/3, recall=2/3, f1=2/3
    expect(r.score).toBeCloseTo(2/3);
  });

  it('handles single character repeated', () => {
    const r = evaluateTokenF1('a a a', 'a a', { threshold: 0.5, normalization: norm });
    // common=2 (min of 3 and 2), expected=3, actual=2 => p=1, r=2/3, f1=0.8
    expect(r.score).toBeCloseTo(0.8);
  });

  // Very long texts tests
  it('handles very long identical texts', () => {
    const longText = 'word '.repeat(5000).trim();
    const r = evaluateTokenF1(longText, longText, { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(1);
  });

  it('handles very long different texts', () => {
    const longText1 = 'a '.repeat(5000).trim();
    const longText2 = 'b '.repeat(5000).trim();
    const r = evaluateTokenF1(longText1, longText2, { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(0);
  });

  it('handles very long text with small difference', () => {
    const longText = 'x '.repeat(5000).trim();
    const r = evaluateTokenF1(longText + ' a', longText + ' b', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(5000/5001); // 5000 common out of 5001
  });

  it('handles large number of repeated tokens', () => {
    const r = evaluateTokenF1('a '.repeat(1000).trim(), 'a '.repeat(500).trim(), { threshold: 0.5, normalization: norm });
    // common=500, expected=1000, actual=500 => p=1, r=0.5, f1=2/3
    expect(r.score).toBeCloseTo(2/3);
  });

  // Additional edge cases
  it('handles case sensitivity with single characters', () => {
    const csNorm = { caseSensitive: true, whitespaceNormalize: true };
    const r = evaluateTokenF1('A B', 'a b', { threshold: 0.5, normalization: csNorm });
    expect(r.score).toBeCloseTo(0);
  });

  it('handles punctuation as part of tokens', () => {
    const r = evaluateTokenF1('hello, world!', 'hello world', { threshold: 0.5, normalization: norm });
    // 'hello,' != 'hello', 'world!' != 'world'
    expect(r.score).toBeCloseTo(0);
  });

  it('handles tokens with numbers', () => {
    const r = evaluateTokenF1('version 1.0.0', 'version 1.0.0', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(1);
  });

  it('handles tokens with special characters', () => {
    const r = evaluateTokenF1('test@example.com', 'test@example.com', { threshold: 0.5, normalization: norm });
    expect(r.score).toBeCloseTo(1);
  });

  it('details contain precision, recall, f1, token counts', () => {
    const r = evaluateTokenF1('a b c', 'a b d', { threshold: 0.5, normalization: norm });
    const details = r.details as { precision: number; recall: number; f1: number; expectedTokenCount: number; actualTokenCount: number; commonTokenCount: number };
    expect(details.precision).toBeCloseTo(2/3);
    expect(details.recall).toBeCloseTo(2/3);
    expect(details.f1).toBeCloseTo(2/3);
    expect(details.expectedTokenCount).toBe(3);
    expect(details.actualTokenCount).toBe(3);
    expect(details.commonTokenCount).toBe(2);
  });

  it('threshold edge cases', () => {
    const r = evaluateTokenF1('a b', 'a b', { threshold: 1, normalization: norm });
    expect(r.score).toBeCloseTo(1);
    expect(r.passed).toBe(true);

    const r2 = evaluateTokenF1('a b', 'a c', { threshold: 0, normalization: norm });
    expect(r2.passed).toBe(true);
  });
});
