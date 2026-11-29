export type MetricId = 'exactMatch' | 'tokenF1' | 'requiredKeywords' | 'maxLength' | 'jsonValidity';

export interface NormalizationConfig {
  caseSensitive: boolean;
  whitespaceNormalize: boolean;
}

export interface MetricConfigBase {
  threshold: number; // 0 to 1
}

export interface ExactMatchConfig extends MetricConfigBase {
  normalization: NormalizationConfig;
}

export interface TokenF1Config extends MetricConfigBase {
  normalization: NormalizationConfig;
}

export interface RequiredKeywordsConfig extends MetricConfigBase {
  keywords: string[];
  normalization: NormalizationConfig;
}

export interface MaxLengthConfig extends MetricConfigBase {
  limit: number; // > 0
  unit: 'char' | 'token';
}

export interface JsonValidityConfig extends MetricConfigBase {
  schema?: unknown; // JSON schema
}

export type MetricConfig =
  | { kind: 'exactMatch'; config: ExactMatchConfig }
  | { kind: 'tokenF1'; config: TokenF1Config }
  | { kind: 'requiredKeywords'; config: RequiredKeywordsConfig }
  | { kind: 'maxLength'; config: MaxLengthConfig }
  | { kind: 'jsonValidity'; config: JsonValidityConfig };

export interface EvaluationConfig {
  metrics: MetricConfig[];
  weights: Record<MetricId, number>; // must sum to 1
  overallThreshold: number; // 0 to 1
}

export interface MetricResult {
  kind: MetricId;
  score: number; // 0 to 1
  passed: boolean;
  threshold: number;
  explanation: string;
  details: Record<string, unknown>;
}

export interface SampleEvaluation {
  sampleId: string;
  metricResults: MetricResult[];
  overallScore: number; // 0 to 1
  passed: boolean;
  failureReasons: string[];
}

export interface AggregateMetrics {
  totalSamples: number;
  passedCount: number;
  failedCount: number;
  passRate: number;
  meanScore: number;
  perMetricMean: Record<MetricId, number>;
  scoreDistribution: { bucket: string; count: number }[];
}

export interface ImportedSample {
  externalId: string;
  prompt: string;
  expectedAnswer: string;
  actualAnswer: string;
  modelName: string;
  metadata: Record<string, unknown>;
}
