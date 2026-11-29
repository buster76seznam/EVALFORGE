import { describe, it, expect } from 'vitest';
import { evaluateJsonValidity } from '@/domain/metrics/json-validity';

describe('evaluateJsonValidity', () => {
  it('returns score 1 for valid JSON', () => {
    const r = evaluateJsonValidity('{"a":1}', { threshold: 0.8 });
    expect(r.score).toBe(1);
    expect(r.passed).toBe(true);
  });

  it('returns score 0 and sets parseError for invalid JSON', () => {
    const r = evaluateJsonValidity('{bad json', { threshold: 0.8 });
    expect(r.score).toBe(0);
    const details = r.details as { parseError: string | null };
    expect(details.parseError).not.toBeNull();
  });

  it('returns score 0 when valid JSON but schema mismatch', () => {
    const r = evaluateJsonValidity('{"a":1}', { threshold: 0.8, schema: { type: 'string' } });
    expect(r.score).toBe(0);
    expect(r.passed).toBe(false);
  });

  it('passes schema type string check when value is a string', () => {
    const r = evaluateJsonValidity('"hello"', { threshold: 0.8, schema: { type: 'string' } });
    expect(r.score).toBe(1);
  });

  it('returns score 0 for empty string (invalid JSON)', () => {
    const r = evaluateJsonValidity('', { threshold: 0.8 });
    expect(r.score).toBe(0);
  });
});
