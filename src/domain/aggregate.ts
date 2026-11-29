import type { SampleEvaluation, AggregateMetrics, MetricId, MetricResult } from './types';

export function aggregateResults(results: SampleEvaluation[]): AggregateMetrics {
  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = total - passed;
  const passRate = total === 0 ? 0 : passed / total;
  const meanScore = total === 0 ? 0 : results.reduce((a, b) => a + b.overallScore, 0) / total;

  const metricIds: MetricId[] = ['exactMatch', 'tokenF1', 'requiredKeywords', 'maxLength', 'jsonValidity'];
  const perMetricMean: Record<MetricId, number> = {} as Record<MetricId, number>;
  for (const id of metricIds) {
    const scores = results.flatMap((r) => r.metricResults.filter((m) => m.kind === id).map((m) => m.score));
    perMetricMean[id] = scores.length === 0 ? 0 : scores.reduce((a, b) => a + b, 0) / scores.length;
  }

  const buckets = ['0.00-0.19', '0.20-0.39', '0.40-0.59', '0.60-0.79', '0.80-1.00'];
  const scoreDistribution = buckets.map((bucket) => {
    const [lo, hi] = bucket.split('-').map(Number);
    let count = 0;
    for (const r of results) {
      const s = r.overallScore;
      if (bucket === '0.80-1.00') {
        if (s >= lo && s <= hi) count++;
      } else {
        if (s >= lo && s < hi) count++;
      }
    }
    return { bucket, count };
  });

  return { totalSamples: total, passedCount: passed, failedCount: failed, passRate, meanScore, perMetricMean, scoreDistribution };
}

export function metricResultsByKind(results: SampleEvaluation[]): Record<MetricId, MetricResult[]> {
  const metricIds: MetricId[] = ['exactMatch', 'tokenF1', 'requiredKeywords', 'maxLength', 'jsonValidity'];
  const out: Record<MetricId, MetricResult[]> = {} as Record<MetricId, MetricResult[]>;
  for (const id of metricIds) out[id] = [];
  for (const r of results) {
    for (const m of r.metricResults) {
      out[m.kind].push(m);
    }
  }
  return out;
}
