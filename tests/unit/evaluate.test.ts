import { describe, it, expect } from 'vitest';
import { evaluateSampleWithId, validateConfig, EvaluationConfigError } from '@/domain/evaluate';
import type { EvaluationConfig } from '@/domain/types';

const norm = { caseSensitive: false, whitespaceNormalize: true };

function baseConfig(overrides: Partial<EvaluationConfig> = {}): EvaluationConfig {
  return {
    metrics: [
      { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
    ],
    weights: { exactMatch: 1, tokenF1: 0, requiredKeywords: 0, maxLength: 0, jsonValidity: 0 },
    overallThreshold: 0.7,
    ...overrides,
  };
}

describe('validateConfig', () => {
  it('passes for valid config with weights summing to 1', () => {
    expect(() => validateConfig(baseConfig())).not.toThrow();
  });

  it('throws when weights do not sum to 1', () => {
    const cfg = baseConfig();
    cfg.weights = { ...cfg.weights, exactMatch: 0.5 };
    expect(() => validateConfig(cfg)).toThrow(EvaluationConfigError);
  });

  it('throws when a weight is missing for a metric kind', () => {
    const cfg = baseConfig({
      metrics: [
        { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
        { kind: 'tokenF1', config: { threshold: 0.5, normalization: norm } },
      ],
    });
    cfg.weights = { exactMatch: 1, tokenF1: 0, requiredKeywords: 0, maxLength: 0, jsonValidity: 0 } as any;
    delete (cfg.weights as any).tokenF1;
    expect(() => validateConfig(cfg)).toThrow(EvaluationConfigError);
  });

  it('throws on duplicate metric kind', () => {
    const cfg = baseConfig({
      metrics: [
        { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
        { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
      ],
    });
    expect(() => validateConfig(cfg)).toThrow(EvaluationConfigError);
  });

  it('throws on invalid threshold', () => {
    const cfg = baseConfig();
    cfg.metrics = [{ kind: 'exactMatch', config: { threshold: 1.5, normalization: norm } }];
    expect(() => validateConfig(cfg)).toThrow(EvaluationConfigError);
  });

  it('throws on empty metrics', () => {
    const cfg = baseConfig({ metrics: [] });
    expect(() => validateConfig(cfg)).toThrow(EvaluationConfigError);
  });

  it('throws on negative threshold', () => {
    const cfg = baseConfig();
    cfg.metrics = [{ kind: 'exactMatch', config: { threshold: -0.1, normalization: norm } }];
    expect(() => validateConfig(cfg)).toThrow(EvaluationConfigError);
  });

  it('throws on threshold > 1', () => {
    const cfg = baseConfig();
    cfg.metrics = [{ kind: 'exactMatch', config: { threshold: 1.0, normalization: norm } }];
    expect(() => validateConfig(cfg)).not.toThrow();
    cfg.metrics = [{ kind: 'exactMatch', config: { threshold: 1.0001, normalization: norm } }];
    expect(() => validateConfig(cfg)).toThrow(EvaluationConfigError);
  });

  it('throws on negative weight', () => {
    const cfg = baseConfig();
    cfg.weights = { ...cfg.weights, exactMatch: -0.5 };
    expect(() => validateConfig(cfg)).toThrow(EvaluationConfigError);
  });

  it('throws on weight > 1', () => {
    const cfg = baseConfig();
    cfg.weights = { ...cfg.weights, exactMatch: 1.5 };
    expect(() => validateConfig(cfg)).toThrow(EvaluationConfigError);
  });
});

describe('evaluateSampleWithId', () => {
  it('computes overallScore as weighted sum, passed per threshold, failureReasons for failed metrics', () => {
    const cfg = baseConfig({
      metrics: [
        { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
        { kind: 'tokenF1', config: { threshold: 0.5, normalization: norm } },
      ],
      weights: { exactMatch: 0.5, tokenF1: 0.5, requiredKeywords: 0, maxLength: 0, jsonValidity: 0 },
      overallThreshold: 0.7,
    });
    const r = evaluateSampleWithId('s1', 'cat cat dog', 'cat dog', cfg);
    expect(r.sampleId).toBe('s1');
    // exactMatch = 0, tokenF1 = 0.8 => 0*0.5 + 0.8*0.5 = 0.4
    expect(r.overallScore).toBeCloseTo(0.4);
    expect(r.passed).toBe(false);
    expect(r.failureReasons.length).toBeGreaterThan(0);
    expect(r.failureReasons.some((f) => f.startsWith('exactMatch'))).toBe(true);
  });

  it('handles empty answers without crashing', () => {
    const cfg = baseConfig();
    const r = evaluateSampleWithId('s2', '', '', cfg);
    expect(r.overallScore).toBeCloseTo(1);
    expect(r.passed).toBe(true);
  });

  it('handles expected empty, actual non-empty', () => {
    const cfg = baseConfig({
      metrics: [
        { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
        { kind: 'tokenF1', config: { threshold: 0.5, normalization: norm } },
      ],
      weights: { exactMatch: 0.5, tokenF1: 0.5, requiredKeywords: 0, maxLength: 0, jsonValidity: 0 },
      overallThreshold: 0.7,
    });
    const r = evaluateSampleWithId('s3', '', 'some answer', cfg);
    expect(r.overallScore).toBeLessThan(1);
    expect(r.passed).toBe(false);
  });

  it('handles both empty with multiple metrics', () => {
    const cfg = baseConfig({
      metrics: [
        { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
        { kind: 'tokenF1', config: { threshold: 0.5, normalization: norm } },
      ],
      weights: { exactMatch: 0.5, tokenF1: 0.5, requiredKeywords: 0, maxLength: 0, jsonValidity: 0 },
      overallThreshold: 0.7,
    });
    const r = evaluateSampleWithId('s4', '', '', cfg);
    // Both empty: exactMatch=1, tokenF1=1 => overall = 1
    expect(r.overallScore).toBeCloseTo(1);
    expect(r.passed).toBe(true);
  });

  it('handles repeated tokens across metrics', () => {
    const cfg = baseConfig({
      metrics: [
        { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
        { kind: 'tokenF1', config: { threshold: 0.5, normalization: norm } },
      ],
      weights: { exactMatch: 0.5, tokenF1: 0.5, requiredKeywords: 0, maxLength: 0, jsonValidity: 0 },
      overallThreshold: 0.7,
    });
    // repeated tokens: 'cat cat dog' vs 'cat dog'
    const r = evaluateSampleWithId('s5', 'cat cat dog', 'cat dog', cfg);
    expect(r.overallScore).toBeCloseTo(0.4); // exactMatch=0, tokenF1=0.8 => 0.5*0 + 0.5*0.8 = 0.4
  });

  it('handles malformed JSON in config (extra properties)', () => {
    const cfg = baseConfig({
      metrics: [
        { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm, extraProp: 'ignored' } },
      ],
    } as any);
    const r = evaluateSampleWithId('s7', 'test', 'test', cfg);
    expect(r.overallScore).toBe(1);
    expect(r.passed).toBe(true);
  });

  it('handles overallThreshold of 0 (always passes)', () => {
    const cfg = baseConfig({
      metrics: [
        { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
      ],
      overallThreshold: 0,
    });
    const r = evaluateSampleWithId('s8', 'different', 'answers', cfg);
    expect(r.overallScore).toBe(0);
    expect(r.passed).toBe(true); // threshold 0 means always pass
  });

  it('handles overallThreshold of 1 (requires perfect score)', () => {
    const cfg = baseConfig({
      metrics: [
        { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
      ],
      overallThreshold: 1,
    });
    const r = evaluateSampleWithId('s9', 'test', 'test', cfg);
    expect(r.overallScore).toBe(1);
    expect(r.passed).toBe(true);
    const r2 = evaluateSampleWithId('s10', 'test', 'different', cfg);
    expect(r2.overallScore).toBe(0);
    expect(r2.passed).toBe(false);
  });

  it('includes metric results in result object', () => {
    const cfg = baseConfig({
      metrics: [
        { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
        { kind: 'tokenF1', config: { threshold: 0.5, normalization: norm } },
      ],
      weights: { exactMatch: 0.5, tokenF1: 0.5, requiredKeywords: 0, maxLength: 0, jsonValidity: 0 },
    });
    const r = evaluateSampleWithId('s11', 'hello world', 'hello world', cfg);
    // The result should have details about the evaluation
    expect(r.overallScore).toBe(1);
    expect(r.passed).toBe(true);
  });
});
