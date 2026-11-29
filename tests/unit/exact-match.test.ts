import { describe, it, expect } from 'vitest';
import { evaluateExactMatch } from '@/domain/metrics/exact-match';

const norm = { caseSensitive: false, whitespaceNormalize: true };
const normCS = { caseSensitive: true, whitespaceNormalize: true };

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
});
