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
});
