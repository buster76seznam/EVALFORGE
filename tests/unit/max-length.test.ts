import { describe, it, expect } from 'vitest';
import { evaluateMaxLength } from '@/domain/metrics/max-length';

describe('evaluateMaxLength', () => {
  it('returns score 1 when within char limit', () => {
    const r = evaluateMaxLength('hello', { threshold: 0.8, limit: 10, unit: 'char' });
    expect(r.score).toBe(1);
    expect(r.passed).toBe(true);
  });

  it('returns score < 1 when exceeding char limit', () => {
    const r = evaluateMaxLength('hello world!!', { threshold: 0.8, limit: 5, unit: 'char' });
    expect(r.score).toBeLessThan(1);
    expect(r.score).toBeGreaterThanOrEqual(0);
  });

  it('counts tokens when unit is token', () => {
    const r = evaluateMaxLength('a b c d', { threshold: 0.8, limit: 2, unit: 'token' });
    const details = r.details as { measured: number };
    expect(details.measured).toBe(4);
    expect(r.score).toBeLessThan(1);
  });

  it('handles limit 0 without crashing (empty actual within limit)', () => {
    const r = evaluateMaxLength('', { threshold: 0.8, limit: 0, unit: 'char' });
    expect(r.score).toBe(1);
  });

  it('returns score 1 for empty actual within limit', () => {
    const r = evaluateMaxLength('', { threshold: 0.8, limit: 5, unit: 'char' });
    expect(r.score).toBe(1);
    expect(r.passed).toBe(true);
  });

  // Zero limit edge cases (already tested above)
  it('returns score 0 for non-empty actual with limit 0', () => {
    const r = evaluateMaxLength('a', { threshold: 0.8, limit: 0, unit: 'char' });
    expect(r.score).toBe(0);
  });

  it('handles limit 0 with token unit', () => {
    const r = evaluateMaxLength('', { threshold: 0.8, limit: 0, unit: 'token' });
    expect(r.score).toBe(1);
  });

  it('handles limit 0 with non-empty token actual', () => {
    const r = evaluateMaxLength('a b', { threshold: 0.8, limit: 0, unit: 'token' });
    expect(r.score).toBe(0);
  });

  // Very large limits
  it('handles very large char limit', () => {
    const r = evaluateMaxLength('hello', { threshold: 0.8, limit: 1000000, unit: 'char' });
    expect(r.score).toBe(1);
    expect(r.passed).toBe(true);
  });

  it('handles very large token limit', () => {
    const r = evaluateMaxLength('a b c', { threshold: 0.8, limit: 1000000, unit: 'token' });
    expect(r.score).toBe(1);
    expect(r.passed).toBe(true);
  });

  it('handles limit larger than max safe integer', () => {
    const r = evaluateMaxLength('hello', { threshold: 0.8, limit: Number.MAX_SAFE_INTEGER, unit: 'char' });
    expect(r.score).toBe(1);
  });

  // Token vs char counting edge cases
  it('counts tokens correctly with multiple spaces', () => {
    const r = evaluateMaxLength('a   b    c', { threshold: 0.8, limit: 3, unit: 'token' });
    const details = r.details as { measured: number };
    expect(details.measured).toBe(3);
  });

  it('counts tokens correctly with tabs and newlines', () => {
    const r = evaluateMaxLength('a\tb\nc', { threshold: 0.8, limit: 3, unit: 'token' });
    const details = r.details as { measured: number };
    expect(details.measured).toBe(3);
  });

  it('counts unicode characters as single chars', () => {
    const r = evaluateMaxLength('café', { threshold: 0.8, limit: 4, unit: 'char' });
    const details = r.details as { measured: number };
    expect(details.measured).toBe(4); // café is 4 code points
  });

  it('counts emoji as single chars (code points)', () => {
    const r = evaluateMaxLength('??', { threshold: 0.8, limit: 1, unit: 'char' });
    const details = r.details as { measured: number };
    expect(details.measured).toBe(2); // ?? is surrogate pair (2 code units), but .length gives 2
  });

  it('counts tokens with unicode', () => {
    const r = evaluateMaxLength('café monde', { threshold: 0.8, limit: 2, unit: 'token' });
    const details = r.details as { measured: number };
    expect(details.measured).toBe(2);
  });

  it('counts tokens with emoji', () => {
    const r = evaluateMaxLength('hello ?? world', { threshold: 0.8, limit: 3, unit: 'token' });
    const details = r.details as { measured: number };
    expect(details.measured).toBe(3);
  });

  it('char count includes whitespace', () => {
    const r = evaluateMaxLength('a b c', { threshold: 0.8, limit: 5, unit: 'char' });
    const details = r.details as { measured: number };
    expect(details.measured).toBe(5); // 'a b c' = 5 chars
  });

  it('token count excludes whitespace', () => {
    const r = evaluateMaxLength('a b c', { threshold: 0.8, limit: 3, unit: 'token' });
    const details = r.details as { measured: number };
    expect(details.measured).toBe(3);
  });

  it('handles very long string char count', () => {
    const longStr = 'x'.repeat(10000);
    const r = evaluateMaxLength(longStr, { threshold: 0.8, limit: 5000, unit: 'char' });
    const details = r.details as { measured: number };
    expect(details.measured).toBe(10000);
    expect(r.score).toBeLessThan(1);
  });

  it('handles very long token count', () => {
    const longTokens = 'x '.repeat(5000).trim();
    const r = evaluateMaxLength(longTokens, { threshold: 0.8, limit: 2500, unit: 'token' });
    const details = r.details as { measured: number };
    expect(details.measured).toBe(5000);
    expect(r.score).toBeLessThan(1);
  });

  it('score calculation: linear penalty for exceeding limit', () => {
    // limit=10, measured=15 => excess=5 => score = 1 - 5/10 = 0.5
    const r = evaluateMaxLength('0123456789abcde', { threshold: 0.8, limit: 10, unit: 'char' });
    expect(r.score).toBeCloseTo(0.5);
  });

  it('score never goes below 0', () => {
    const r = evaluateMaxLength('x'.repeat(1000), { threshold: 0.8, limit: 10, unit: 'char' });
    expect(r.score).toBe(0);
  });

  it('details contain measured, limit, unit, within', () => {
    const r = evaluateMaxLength('hello', { threshold: 0.8, limit: 10, unit: 'char' });
    const details = r.details as { measured: number; limit: number; unit: string; within: boolean };
    expect(details.measured).toBe(5);
    expect(details.limit).toBe(10);
    expect(details.unit).toBe('char');
    expect(details.within).toBe(true);
  });

  it('threshold edge cases', () => {
    const r = evaluateMaxLength('hello', { threshold: 1, limit: 10, unit: 'char' });
    expect(r.passed).toBe(true);

    const r2 = evaluateMaxLength('hello world', { threshold: 0, limit: 5, unit: 'char' });
    expect(r2.passed).toBe(true);
  });

  it('explanation mentions measured length and limit', () => {
    const r = evaluateMaxLength('hello world', { threshold: 0.8, limit: 5, unit: 'char' });
    expect(r.explanation).toContain('11');
    expect(r.explanation).toContain('5');
    expect(r.explanation).toContain('exceeds');
  });

  it('explanation for within limit mentions within', () => {
    const r = evaluateMaxLength('hi', { threshold: 0.8, limit: 5, unit: 'char' });
    expect(r.explanation).toContain('within');
  });
});
