import { countTokens, tokenize } from '../normalization';
import type { TokenF1Config, MetricResult, MetricId } from '../types';

export function evaluateTokenF1(expected: string, actual: string, config: TokenF1Config): MetricResult {
  const expectedTokens = tokenize(expected, config.normalization);
  const actualTokens = tokenize(actual, config.normalization);
  const expectedCounts = countTokens(expectedTokens);
  const actualCounts = countTokens(actualTokens);

  let common = 0;
  for (const [token, count] of Array.from(actualCounts)) {
    common += Math.min(count, expectedCounts.get(token) ?? 0);
  }

  const expectedCount = expectedTokens.length;
  const actualCount = actualTokens.length;

  const precision = actualCount === 0 ? (expectedCount === 0 ? 1 : 0) : common / actualCount;
  const recall = expectedCount === 0 ? (actualCount === 0 ? 1 : 0) : common / expectedCount;
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);

  const score = f1;
  const passed = score >= config.threshold;

  let explanation: string;
  if (expectedCount === 0 && actualCount === 0) {
    explanation = 'Both answers are empty; token F1 is defined as 1 (vacuous match).';
  } else if (expectedCount === 0) {
    explanation = 'Expected answer is empty but actual answer has tokens; F1 is 0.';
  } else if (actualCount === 0) {
    explanation = 'Actual answer is empty; F1 is 0.';
  } else {
    explanation = `Token F1 = ${score.toFixed(3)} (precision ${precision.toFixed(3)}, recall ${recall.toFixed(3)}). Measures lexical overlap, not semantic similarity or factual correctness.`;
  }

  return {
    kind: 'tokenF1',
    score,
    passed,
    threshold: config.threshold,
    explanation,
    details: {
      precision,
      recall,
      f1,
      expectedTokenCount: expectedCount,
      actualTokenCount: actualCount,
      commonTokenCount: common,
      note: 'Lexical overlap metric; not semantic similarity or factual correctness.',
    },
  };
}

