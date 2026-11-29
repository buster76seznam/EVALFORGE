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
});
