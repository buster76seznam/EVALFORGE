import { tokenize } from '../normalization';
import type { MaxLengthConfig, MetricResult, MetricId } from '../types';

export function evaluateMaxLength(actual: string, config: MaxLengthConfig): MetricResult {
  const measured = config.unit === 'token' ? tokenize(actual, { caseSensitive: true, whitespaceNormalize: true }).length : actual.length;
  const limit = config.limit;
  const within = measured <= limit;
  const score = within ? 1 : Math.max(0, 1 - Math.max(0, measured - limit) / Math.max(1, limit));
  const passed = score >= config.threshold;

  const explanation = within
    ? `Length ${measured} ${config.unit}(s) is within the ${limit} ${config.unit} limit.`
    : `Length ${measured} ${config.unit}(s) exceeds the ${limit} ${config.unit} limit by ${measured - limit}.`;

  return {
    kind: 'maxLength',
    score,
    passed,
    threshold: config.threshold,
    explanation,
    details: { measured, limit, unit: config.unit, within },
  };
}
