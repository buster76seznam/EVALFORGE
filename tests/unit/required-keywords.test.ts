import { describe, it, expect } from 'vitest';
import { evaluateRequiredKeywords } from '@/domain/metrics/required-keywords';

const norm = { caseSensitive: false, whitespaceNormalize: true };

describe('evaluateRequiredKeywords', () => {
  it('returns score 1 and passed when all keywords present', () => {
    const r = evaluateRequiredKeywords('alpha beta gamma', { threshold: 0.8, keywords: ['alpha', 'beta'], normalization: norm });
    expect(r.score).toBe(1);
    expect(r.passed).toBe(true);
  });

  it('returns fraction and lists missing when some missing', () => {
    const r = evaluateRequiredKeywords('alpha', { threshold: 0.8, keywords: ['alpha', 'beta', 'gamma'], normalization: norm });
    expect(r.score).toBeCloseTo(1 / 3);
    const details = r.details as { missing: string[] };
    expect(details.missing).toEqual(['beta', 'gamma']);
  });

  it('returns score 1 vacuously when no keywords', () => {
    const r = evaluateRequiredKeywords('anything', { threshold: 0.8, keywords: [], normalization: norm });
    expect(r.score).toBe(1);
  });

  it('matches case-insensitively', () => {
    const r = evaluateRequiredKeywords('ALPHA Beta', { threshold: 0.8, keywords: ['alpha', 'BETA'], normalization: norm });
    expect(r.score).toBe(1);
  });

  it('returns score 0 for empty actual with non-empty keywords', () => {
    const r = evaluateRequiredKeywords('', { threshold: 0.8, keywords: ['alpha'], normalization: norm });
    expect(r.score).toBe(0);
  });
});
