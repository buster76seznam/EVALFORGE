import { describe, it, expect } from 'vitest';
import { evaluateRequiredKeywords } from '@/domain/metrics/required-keywords';

const norm = { caseSensitive: false, whitespaceNormalize: true };
const normCS = { caseSensitive: true, whitespaceNormalize: true };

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

  // Keywords with special characters
  it('handles keywords with special characters that survive tokenization', () => {
    const r = evaluateRequiredKeywords('test_example price_100', { threshold: 0.8, keywords: ['test_example', 'price_100'], normalization: norm });
    expect(r.score).toBe(1);
  });

  it('handles keywords with hyphens', () => {
    const r = evaluateRequiredKeywords('hello-world foo-bar', { threshold: 0.8, keywords: ['hello-world', 'foo-bar'], normalization: norm });
    expect(r.score).toBe(1);
  });

  it('handles keywords with punctuation as separate tokens', () => {
    const r = evaluateRequiredKeywords('hello , world !', { threshold: 0.8, keywords: ['hello', 'world'], normalization: norm });
    expect(r.score).toBe(1);
  });

  it('handles keywords with parentheses as separate tokens', () => {
    const r = evaluateRequiredKeywords('function foo ( )', { threshold: 0.8, keywords: ['function', 'foo'], normalization: norm });
    expect(r.score).toBe(1);
  });

  it('handles keywords with unicode', () => {
    const r = evaluateRequiredKeywords('café résumé', { threshold: 0.8, keywords: ['café', 'résumé'], normalization: norm });
    expect(r.score).toBe(1);
  });

  it('handles keywords with emoji', () => {
    const r = evaluateRequiredKeywords('hello ?? world', { threshold: 0.8, keywords: ['??'], normalization: norm });
    expect(r.score).toBe(1);
  });

  // Case sensitivity edge cases
  it('matches case-sensitively when caseSensitive true', () => {
    const r = evaluateRequiredKeywords('ALPHA BETA', { threshold: 0.8, keywords: ['ALPHA', 'BETA'], normalization: normCS });
    expect(r.score).toBe(1);
  });

  it('does not match different case when caseSensitive true', () => {
    const r = evaluateRequiredKeywords('ALPHA beta', { threshold: 0.8, keywords: ['ALPHA', 'BETA'], normalization: normCS });
    expect(r.score).toBeCloseTo(0.5);
  });

  it('handles mixed case keywords array', () => {
    const r = evaluateRequiredKeywords('Alpha Beta Gamma', { threshold: 0.8, keywords: ['ALPHA', 'beta', 'Gamma'], normalization: norm });
    expect(r.score).toBe(1);
  });

  it('preserves original keyword casing in missing list', () => {
    const r = evaluateRequiredKeywords('alpha', { threshold: 0.8, keywords: ['Alpha', 'BETA', 'gamma'], normalization: norm });
    const details = r.details as { missing: string[] };
    expect(details.missing).toEqual(['BETA', 'gamma']);
  });

  // Empty keyword array (already tested vacuously)
  it('handles empty keywords with empty actual', () => {
    const r = evaluateRequiredKeywords('', { threshold: 0.8, keywords: [], normalization: norm });
    expect(r.score).toBe(1);
  });

  // Keywords appearing multiple times
  it('counts keyword only once even if appears multiple times', () => {
    const r = evaluateRequiredKeywords('alpha alpha alpha', { threshold: 0.8, keywords: ['alpha'], normalization: norm });
    expect(r.score).toBe(1);
    const details = r.details as { matched: number; matchedKeywords: string[] };
    expect(details.matched).toBe(1);
    expect(details.matchedKeywords).toEqual(['alpha']);
  });

  it('handles multiple keywords each appearing multiple times', () => {
    const r = evaluateRequiredKeywords('alpha beta alpha beta', { threshold: 0.8, keywords: ['alpha', 'beta'], normalization: norm });
    expect(r.score).toBe(1);
    const details = r.details as { matched: number };
    expect(details.matched).toBe(2);
  });

  it('partial match when keyword appears multiple times but other missing', () => {
    const r = evaluateRequiredKeywords('alpha alpha alpha', { threshold: 0.8, keywords: ['alpha', 'beta'], normalization: norm });
    expect(r.score).toBeCloseTo(0.5);
    const details = r.details as { missing: string[] };
    expect(details.missing).toEqual(['beta']);
  });

  it('handles keyword that is substring of another token', () => {
    const r = evaluateRequiredKeywords('alphabet', { threshold: 0.8, keywords: ['alpha'], normalization: norm });
    expect(r.score).toBe(0); // 'alpha' != 'alphabet' as tokens
  });

  it('handles keyword with whitespace (split into multiple tokens)', () => {
    const r = evaluateRequiredKeywords('hello world', { threshold: 0.8, keywords: ['hello', 'world'], normalization: norm });
    expect(r.score).toBe(1);
  });

  it('handles keywords that normalize to same token', () => {
    const r = evaluateRequiredKeywords('Alpha', { threshold: 0.8, keywords: ['Alpha', 'alpha'], normalization: norm });
    expect(r.score).toBe(1);
    const details = r.details as { matched: number; matchedKeywords: string[] };
    expect(details.matched).toBe(2);
    expect(details.matchedKeywords).toEqual(['Alpha', 'alpha']);
  });

  it('details contain matched, missing, matchedKeywords, totalKeywords', () => {
    const r = evaluateRequiredKeywords('alpha beta', { threshold: 0.8, keywords: ['alpha', 'beta', 'gamma'], normalization: norm });
    const details = r.details as { matched: number; missing: string[]; matchedKeywords: string[]; totalKeywords: number };
    expect(details.matched).toBe(2);
    expect(details.missing).toEqual(['gamma']);
    expect(details.matchedKeywords).toEqual(['alpha', 'beta']);
    expect(details.totalKeywords).toBe(3);
  });

  it('threshold edge cases', () => {
    const r = evaluateRequiredKeywords('alpha', { threshold: 1, keywords: ['alpha', 'beta'], normalization: norm });
    expect(r.score).toBeCloseTo(0.5);
    expect(r.passed).toBe(false);

    const r2 = evaluateRequiredKeywords('alpha beta', { threshold: 0, keywords: ['alpha', 'beta'], normalization: norm });
    expect(r2.passed).toBe(true);
  });

  it('explanation contains matched/missing info', () => {
    const r = evaluateRequiredKeywords('alpha', { threshold: 0.8, keywords: ['alpha', 'beta', 'gamma'], normalization: norm });
    expect(r.explanation).toContain('1/3');
    expect(r.explanation).toContain('beta');
    expect(r.explanation).toContain('gamma');
  });
});
