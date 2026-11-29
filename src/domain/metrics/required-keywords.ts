import { tokenize, normalize } from '../normalization';
import type { RequiredKeywordsConfig, MetricResult, MetricId } from '../types';

export function evaluateRequiredKeywords(actual: string, config: RequiredKeywordsConfig): MetricResult {
  const keywords = config.keywords;
  const actualTokens = tokenize(actual, config.normalization);
  const actualTokenSet = new Set(actualTokens);

  let matched = 0;
  const missing: string[] = [];
  const matchedList: string[] = [];

  for (const kw of keywords) {
    const normKw = normalize(kw, config.normalization);
    if (actualTokenSet.has(normKw)) {
      matched++;
      matchedList.push(kw);
    } else {
      missing.push(kw);
    }
  }

  const total = keywords.length;
  const score = total === 0 ? 1 : matched / total;
  const passed = score >= config.threshold;

  const explanation = total === 0
    ? 'No keywords configured; vacuously passes.'
    : matched === total
      ? `All ${total} required keyword(s) present.`
      : `${matched}/${total} required keyword(s) present. Missing: ${missing.join(', ')}.`;

  return {
    kind: 'requiredKeywords',
    score,
    passed,
    threshold: config.threshold,
    explanation,
    details: { matched, missing, matchedKeywords: matchedList, totalKeywords: total },
  };
}
