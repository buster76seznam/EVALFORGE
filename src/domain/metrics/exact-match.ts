import { normalize } from '../normalization';
import type { ExactMatchConfig, MetricResult, MetricId } from '../types';

function truncate(s: string, n = 60): string {
  return s.length > n ? s.slice(0, n - 1) + '\u2026' : s;
}

export function evaluateExactMatch(expected: string, actual: string, config: ExactMatchConfig): MetricResult {
  const normExpected = normalize(expected, config.normalization);
  const normActual = normalize(actual, config.normalization);
  const score = normExpected === normActual ? 1 : 0;
  const passed = score >= config.threshold;
  const explanation = passed
    ? 'Answers match exactly after normalization.'
    : `Answers differ after normalization (expected: ${truncate(normExpected)}, actual: ${truncate(normActual)}).`;
  return {
    kind: 'exactMatch',
    score,
    passed,
    threshold: config.threshold,
    explanation,
    details: { normalizedExpected: normExpected, normalizedActual: normActual, match: score === 1 },
  };
}
