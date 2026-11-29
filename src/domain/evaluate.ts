import { evaluateExactMatch } from './metrics/exact-match';
import { evaluateTokenF1 } from './metrics/token-f1';
import { evaluateRequiredKeywords } from './metrics/required-keywords';
import { evaluateMaxLength } from './metrics/max-length';
import { evaluateJsonValidity } from './metrics/json-validity';
import type { EvaluationConfig, MetricConfig, MetricResult, SampleEvaluation, MetricId } from './types';

export class EvaluationConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EvaluationConfigError';
  }
}

export function validateConfig(config: EvaluationConfig): void {
  if (!config.metrics || config.metrics.length === 0) {
    throw new EvaluationConfigError('At least one metric must be configured.');
  }
  const kinds = config.metrics.map((m) => m.kind);
  if (new Set(kinds).size !== kinds.length) {
    throw new EvaluationConfigError('Duplicate metric kinds are not allowed.');
  }
  for (const m of config.metrics) {
    validateMetricConfig(m);
  }
  const weightSum = Object.values(config.weights).reduce((a, b) => a + b, 0);
  for (const k of kinds) {
    if (!(k in config.weights)) {
      throw new EvaluationConfigError(`Missing weight for metric ${k}.`);
    }
    if (typeof config.weights[k] !== 'number' || !Number.isFinite(config.weights[k])) {
      throw new EvaluationConfigError(`Weight for ${k} must be a finite number.`);
    }
    if (config.weights[k] < 0) {
      throw new EvaluationConfigError(`Weight for ${k} must be non-negative.`);
    }
  }
  if (Math.abs(weightSum - 1) > 1e-9) {
    throw new EvaluationConfigError(`Weights must sum to 1 (got ${weightSum.toFixed(6)}).`);
  }
  if (config.overallThreshold < 0 || config.overallThreshold > 1) {
    throw new EvaluationConfigError('overallThreshold must be between 0 and 1.');
  }
}

function validateMetricConfig(m: MetricConfig): void {
  const { threshold } = m.config;
  if (typeof threshold !== 'number' || !Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw new EvaluationConfigError(`${m.kind}: threshold must be between 0 and 1.`);
  }
  if (m.kind === 'maxLength') {
    if (typeof m.config.limit !== 'number' || !Number.isFinite(m.config.limit) || m.config.limit <= 0) {
      throw new EvaluationConfigError('maxLength: limit must be a positive number.');
    }
    if (m.config.unit !== 'char' && m.config.unit !== 'token') {
      throw new EvaluationConfigError("maxLength: unit must be 'char' or 'token'.");
    }
  }
  if (m.kind === 'requiredKeywords') {
    if (!Array.isArray(m.config.keywords) || m.config.keywords.length === 0) {
      throw new EvaluationConfigError('requiredKeywords: keywords must be a non-empty array.');
    }
    if (m.config.keywords.some((k) => typeof k !== 'string' || k.trim().length === 0)) {
      throw new EvaluationConfigError('requiredKeywords: keywords must be non-empty strings.');
    }
  }
}

export function evaluateSample(expected: string, actual: string, config: EvaluationConfig): SampleEvaluation {
  validateConfig(config);
  const metricResults: MetricResult[] = [];
  for (const m of config.metrics) {
    let result: MetricResult;
    switch (m.kind) {
      case 'exactMatch':
        result = evaluateExactMatch(expected, actual, m.config);
        break;
      case 'tokenF1':
        result = evaluateTokenF1(expected, actual, m.config);
        break;
      case 'requiredKeywords':
        result = evaluateRequiredKeywords(actual, m.config);
        break;
      case 'maxLength':
        result = evaluateMaxLength(actual, m.config);
        break;
      case 'jsonValidity':
        result = evaluateJsonValidity(actual, m.config);
        break;
    }
    metricResults.push(result);
  }

  const weights = config.weights;
  let overallScore = 0;
  for (const r of metricResults) {
    overallScore += r.score * (weights[r.kind] ?? 0);
  }
  overallScore = Math.max(0, Math.min(1, overallScore));
  const passed = overallScore >= config.overallThreshold;
  const failureReasons = metricResults.filter((r) => !r.passed).map((r) => `${r.kind}: ${r.explanation}`);

  return {
    sampleId: '',
    metricResults,
    overallScore,
    passed,
    failureReasons,
  };
}

export function evaluateSampleWithId(sampleId: string, expected: string, actual: string, config: EvaluationConfig): SampleEvaluation {
  const result = evaluateSample(expected, actual, config);
  return { ...result, sampleId };
}
