import { describe, it, expect } from 'vitest';
import { aggregateResults } from '@/domain/aggregate';
import type { SampleEvaluation, MetricResult } from '@/domain/types';

function mr(kind: MetricResult['kind'], score: number): MetricResult {
  return { kind, score, passed: score >= 0.5, threshold: 0.5, explanation: '', details: {} };
}

function sample(id: string, overallScore: number, passed: boolean, scores: Partial<Record<MetricResult['kind'], number>>): SampleEvaluation {
  const metricResults: MetricResult[] = Object.entries(scores).map(([k, s]) => mr(k as MetricResult['kind'], s as number));
  return { sampleId: id, overallScore, passed, metricResults, failureReasons: [] };
}

describe('aggregateResults', () => {
  it('returns zeros for empty results', () => {
    const a = aggregateResults([]);
    expect(a.totalSamples).toBe(0);
    expect(a.passRate).toBe(0);
    expect(a.meanScore).toBe(0);
    expect(a.passedCount).toBe(0);
    expect(a.failedCount).toBe(0);
  });

  it('computes passRate, meanScore and perMetricMean for known results', () => {
    const results: SampleEvaluation[] = [
      sample('a', 0.9, true, { exactMatch: 0.9 }),
      sample('b', 0.4, false, { exactMatch: 0.4 }),
      sample('c', 0.2, false, { exactMatch: 0.2 }),
    ];
    const a = aggregateResults(results);
    expect(a.totalSamples).toBe(3);
    expect(a.passedCount).toBe(1);
    expect(a.failedCount).toBe(2);
    expect(a.passRate).toBeCloseTo(1 / 3);
    expect(a.meanScore).toBeCloseTo(0.5);
    expect(a.perMetricMean.exactMatch).toBeCloseTo(0.5);
    expect(a.perMetricMean.tokenF1).toBe(0);
  });

  it('buckets scoreDistribution correctly', () => {
    const results: SampleEvaluation[] = [
      sample('a', 0.9, true, {}),
      sample('b', 0.4, false, {}),
      sample('c', 0.2, false, {}),
    ];
    const a = aggregateResults(results);
    const byBucket = Object.fromEntries(a.scoreDistribution.map((b) => [b.bucket, b.count]));
    expect(byBucket['0.00-0.19']).toBe(0);
    expect(byBucket['0.20-0.39']).toBe(1);
    expect(byBucket['0.40-0.59']).toBe(1);
    expect(byBucket['0.60-0.79']).toBe(0);
    expect(byBucket['0.80-1.00']).toBe(1);
  });

  it('reports passed and failed counts', () => {
    const results: SampleEvaluation[] = [
      sample('a', 0.9, true, {}),
      sample('b', 0.1, false, {}),
    ];
    const a = aggregateResults(results);
    expect(a.passedCount).toBe(1);
    expect(a.failedCount).toBe(1);
  });
});
