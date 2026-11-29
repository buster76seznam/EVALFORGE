import type { NormalizationConfig } from './types';
export function normalize(text: string, config: NormalizationConfig): string {
  let result = text;
  if (config.whitespaceNormalize) {
    result = result.replace(/\s+/g, ' ').trim();
  } else {
    result = result.trim();
  }
  if (!config.caseSensitive) {
    result = result.toLowerCase();
  }
  return result;
}

export function tokenize(text: string, config: NormalizationConfig): string[] {
  const normalized = normalize(text, config);
  if (normalized.length === 0) return [];
  return normalized.split(/\s+/).filter((t) => t.length > 0);
}

export function countTokens(tokens: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const t of tokens) {
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return counts;
}

