import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
import { setupTestDb, teardownTestDb } from './setup';
import { evaluateSampleWithId, validateConfig, EvaluationConfigError } from '@/domain/evaluate';
import { aggregateResults } from '@/domain/aggregate';
import type { EvaluationConfig, SampleEvaluation, MetricResult, AggregateMetrics } from '@/domain/types';
import { PrismaClient } from '@prisma/client';

const norm = { caseSensitive: false, whitespaceNormalize: true };

function fullConfig(overrides: Partial<EvaluationConfig> = {}): EvaluationConfig {
  return {
    metrics: [
      { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
      { kind: 'tokenF1', config: { threshold: 0.5, normalization: norm } },
      { kind: 'requiredKeywords', config: { threshold: 0.5, keywords: ['cat'], normalization: norm } },
      { kind: 'maxLength', config: { threshold: 0.5, limit: 100, unit: 'char' } },
      { kind: 'jsonValidity', config: { threshold: 0.5 } },
    ],
    weights: {
      exactMatch: 0.2,
      tokenF1: 0.2,
      requiredKeywords: 0.2,
      maxLength: 0.2,
      jsonValidity: 0.2,
    },
    overallThreshold: 0.7,
    ...overrides,
  };
}

let prisma: PrismaClient;

beforeAll(() => {
  prisma = setupTestDb();
});

afterAll(async () => {
  await teardownTestDb(prisma);
});

beforeEach(async () => {
  await prisma.evaluationResult.deleteMany();
  await prisma.evaluationRun.deleteMany();
  await prisma.datasetSample.deleteMany();
  await prisma.dataset.deleteMany();
});

describe('validateConfig', () => {
  it('accepts a valid 5-metric config with weights summing to 1', () => {
    expect(() => validateConfig(fullConfig())).not.toThrow();
  });

  it('rejects weights that do not sum to 1', () => {
    const cfg = fullConfig();
    cfg.weights = { ...cfg.weights, exactMatch: 0.5 };
    expect(() => validateConfig(cfg)).toThrow(EvaluationConfigError);
  });

  it('rejects a missing metric weight', () => {
    const cfg = fullConfig();
    const w = { ...cfg.weights } as Record<string, number>;
    delete w.tokenF1;
    cfg.weights = w as EvaluationConfig['weights'];
    expect(() => validateConfig(cfg)).toThrow(EvaluationConfigError);
  });

  it('rejects duplicate metric kinds', () => {
    const cfg = fullConfig();
    cfg.metrics = [
      { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
      { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
    ];
    expect(() => validateConfig(cfg)).toThrow(EvaluationConfigError);
  });

  it('rejects an invalid threshold', () => {
    const cfg = fullConfig();
    cfg.metrics = [{ kind: 'exactMatch', config: { threshold: 1.5, normalization: norm } }];
    expect(() => validateConfig(cfg)).toThrow(EvaluationConfigError);
  });

  it('rejects empty metrics', () => {
    const cfg = fullConfig({ metrics: [] });
    expect(() => validateConfig(cfg)).toThrow(EvaluationConfigError);
  });
});

describe('evaluateSampleWithId against DB samples', () => {
  it('evaluates each sample: overallScore in [0,1] as weighted sum, boolean passed, failureReasons array', async () => {
    const ds = await prisma.dataset.create({ data: { name: 'Eval DS' } });
    await prisma.datasetSample.createMany({
      data: [
        { datasetId: ds.id, externalId: 'e1', prompt: 'q', expectedAnswer: 'cat dog', actualAnswer: 'cat dog', modelName: 'm', metadata: '{}' },
        { datasetId: ds.id, externalId: 'e2', prompt: 'q', expectedAnswer: 'cat dog', actualAnswer: 'bird', modelName: 'm', metadata: '{}' },
      ],
    });

    const samples = await prisma.datasetSample.findMany({ where: { datasetId: ds.id } });
    expect(samples).toHaveLength(2);
    const config = fullConfig();

    for (const s of samples) {
      const r = evaluateSampleWithId(s.id, s.expectedAnswer, s.actualAnswer, config);
      expect(r.sampleId).toBe(s.id);
      expect(r.overallScore).toBeGreaterThanOrEqual(0);
      expect(r.overallScore).toBeLessThanOrEqual(1);
      expect(typeof r.passed).toBe('boolean');
      expect(Array.isArray(r.failureReasons)).toBe(true);

      const expectedScore = r.metricResults.reduce(
        (acc, m) => acc + m.score * (config.weights[m.kind] ?? 0),
        0,
      );
      expect(r.overallScore).toBeCloseTo(expectedScore, 10);
    }
  });
});

describe('persist run + results and verify aggregates', () => {
  it('passedCount + failedCount = sampleCount and passRate is correct', async () => {
    const ds = await prisma.dataset.create({ data: { name: 'Run DS' } });
    await prisma.datasetSample.createMany({
      data: [
        { datasetId: ds.id, externalId: 'e1', prompt: 'q', expectedAnswer: 'cat dog', actualAnswer: 'cat dog', modelName: 'm', metadata: '{}' },
        { datasetId: ds.id, externalId: 'e2', prompt: 'q', expectedAnswer: 'cat dog', actualAnswer: 'bird', modelName: 'm', metadata: '{}' },
        { datasetId: ds.id, externalId: 'e3', prompt: 'q', expectedAnswer: 'cat dog', actualAnswer: 'cat', modelName: 'm', metadata: '{}' },
      ],
    });

    const samples = await prisma.datasetSample.findMany({ where: { datasetId: ds.id } });
    const config = fullConfig();
    const evals = samples.map((s) => evaluateSampleWithId(s.id, s.expectedAnswer, s.actualAnswer, config));

    const sampleCount = evals.length;
    const passedCount = evals.filter((e) => e.passed).length;
    const failedCount = sampleCount - passedCount;
    const passRate = passedCount / sampleCount;

    const run = await prisma.evaluationRun.create({
      data: {
        name: 'run-1',
        datasetId: ds.id,
        status: 'completed',
        configuration: JSON.stringify(config),
        aggregateMetrics: JSON.stringify({ sampleCount, passedCount, failedCount, passRate }),
        sampleCount,
        passedCount,
        failedCount,
        startedAt: new Date(),
        completedAt: new Date(),
      },
    });

    for (const e of evals) {
      await prisma.evaluationResult.create({
        data: {
          runId: run.id,
          sampleId: e.sampleId,
          metricScores: JSON.stringify(e.metricResults),
          overallScore: e.overallScore,
          passed: e.passed,
          failureReasons: JSON.stringify(e.failureReasons),
        },
      });
    }

    const stored = await prisma.evaluationRun.findUnique({
      where: { id: run.id },
      include: { results: true },
    });
    expect(stored).not.toBeNull();
    expect(stored!.results).toHaveLength(sampleCount);
    expect(stored!.passedCount + stored!.failedCount).toBe(stored!.sampleCount);
    expect(stored!.passedCount).toBe(passedCount);
    expect(stored!.failedCount).toBe(failedCount);
    expect(stored!.passedCount / stored!.sampleCount).toBeCloseTo(passRate, 10);
  });
});

describe('aggregateResults on known results', () => {
  function mr(kind: MetricResult['kind'], score: number): MetricResult {
    return { kind, score, passed: score >= 0.5, threshold: 0.5, explanation: '', details: {} };
  }
  function sample(
    id: string,
    overallScore: number,
    passed: boolean,
    scores: Partial<Record<MetricResult['kind'], number>>,
  ): SampleEvaluation {
    const metricResults = Object.entries(scores).map(([k, s]) => mr(k as MetricResult['kind'], s as number));
    return { sampleId: id, overallScore, passed, metricResults, failureReasons: [] };
  }

  it('produces correct meanScore, passRate, perMetricMean and scoreDistribution buckets', () => {
    const results: SampleEvaluation[] = [
      sample('a', 0.9, true, { exactMatch: 0.9 }),
      sample('b', 0.4, false, { exactMatch: 0.4 }),
      sample('c', 0.2, false, { exactMatch: 0.2 }),
    ];
    const a = aggregateResults(results);

    expect(a.totalSamples).toBe(3);
    expect(a.passedCount).toBe(1);
    expect(a.failedCount).toBe(2);
    expect(a.passRate).toBeCloseTo(1 / 3, 10);
    expect(a.meanScore).toBeCloseTo(0.5, 10);
    expect(a.perMetricMean.exactMatch).toBeCloseTo(0.5, 10);
    expect(a.perMetricMean.tokenF1).toBe(0);

    const byBucket = Object.fromEntries(a.scoreDistribution.map((b) => [b.bucket, b.count]));
    expect(byBucket['0.00-0.19']).toBe(0);
    expect(byBucket['0.20-0.39']).toBe(1);
    expect(byBucket['0.40-0.59']).toBe(1);
    expect(byBucket['0.60-0.79']).toBe(0);
    expect(byBucket['0.80-1.00']).toBe(1);
  });
});

describe('persistence across application restart', () => {
  it('re-loads datasets, samples, runs, results and aggregates from a fresh PrismaClient', async () => {
    const ds = await prisma.dataset.create({ data: { name: 'Restart DS', category: 'qa' } });
    await prisma.datasetSample.createMany({
      data: [
        { datasetId: ds.id, externalId: 'e1', prompt: 'q', expectedAnswer: 'cat dog', actualAnswer: 'cat dog', modelName: 'm', metadata: '{"k":1}' },
        { datasetId: ds.id, externalId: 'e2', prompt: 'q', expectedAnswer: 'cat dog', actualAnswer: 'bird', modelName: 'm', metadata: '{}' },
        { datasetId: ds.id, externalId: 'e3', prompt: 'q', expectedAnswer: 'cat dog', actualAnswer: 'cat', modelName: 'm', metadata: '{}' },
      ],
    });

    const samples = await prisma.datasetSample.findMany({ where: { datasetId: ds.id }, orderBy: { createdAt: 'asc' } });
    const config = fullConfig();
    const evals = samples.map((s) => evaluateSampleWithId(s.id, s.expectedAnswer, s.actualAnswer, config));
    const agg = aggregateResults(evals);

    const run = await prisma.evaluationRun.create({
      data: {
        name: 'restart-run',
        datasetId: ds.id,
        status: 'completed',
        configuration: JSON.stringify(config),
        aggregateMetrics: JSON.stringify(agg),
        sampleCount: agg.totalSamples,
        passedCount: agg.passedCount,
        failedCount: agg.failedCount,
        startedAt: new Date(),
        completedAt: new Date(),
      },
    });

    for (const e of evals) {
      await prisma.evaluationResult.create({
        data: {
          runId: run.id,
          sampleId: e.sampleId,
          metricScores: JSON.stringify(e.metricResults),
          overallScore: e.overallScore,
          passed: e.passed,
          failureReasons: JSON.stringify(e.failureReasons),
        },
      });
    }

    const originalResults = await prisma.evaluationResult.findMany({ where: { runId: run.id } });

    // Simulate an application restart: a brand-new PrismaClient against the same DB file.
    const restarted = new PrismaClient();
    try {
      const reloadedDataset = await restarted.dataset.findUnique({
        where: { id: ds.id },
        include: { samples: { orderBy: { createdAt: 'asc' } } },
      });
      expect(reloadedDataset).not.toBeNull();
      expect(reloadedDataset!.name).toBe('Restart DS');
      expect(reloadedDataset!.category).toBe('qa');
      expect(reloadedDataset!.samples).toHaveLength(3);
      expect(reloadedDataset!.samples.map((s) => s.externalId)).toEqual(['e1', 'e2', 'e3']);

      const reloadedRun = await restarted.evaluationRun.findUnique({
        where: { id: run.id },
        include: { results: true },
      });
      expect(reloadedRun).not.toBeNull();
      expect(reloadedRun!.name).toBe('restart-run');
      expect(reloadedRun!.status).toBe('completed');
      expect(reloadedRun!.sampleCount).toBe(agg.totalSamples);
      expect(reloadedRun!.passedCount).toBe(agg.passedCount);
      expect(reloadedRun!.failedCount).toBe(agg.failedCount);
      expect(reloadedRun!.results).toHaveLength(evals.length);

      // Configuration and aggregate must round-trip through JSON.
      const reloadedConfig = JSON.parse(reloadedRun!.configuration) as EvaluationConfig;
      expect(reloadedConfig).toEqual(config);
      const reloadedAgg = JSON.parse(reloadedRun!.aggregateMetrics) as AggregateMetrics;
      expect(reloadedAgg.totalSamples).toBe(agg.totalSamples);
      expect(reloadedAgg.passedCount).toBe(agg.passedCount);
      expect(reloadedAgg.passRate).toBeCloseTo(agg.passRate, 10);
      expect(reloadedAgg.meanScore).toBeCloseTo(agg.meanScore, 10);

      // Re-loaded results can be compared against the originals.
      const reloadedResults = await restarted.evaluationResult.findMany({ where: { runId: run.id } });
      expect(reloadedResults).toHaveLength(originalResults.length);
      const bySample = new Map(reloadedResults.map((r) => [r.sampleId, r]));
      for (const e of evals) {
        const r = bySample.get(e.sampleId)!;
        expect(r.overallScore).toBeCloseTo(e.overallScore, 10);
        expect(r.passed).toBe(e.passed);
        expect(JSON.parse(r.metricScores)).toEqual(e.metricResults);
        expect(JSON.parse(r.failureReasons)).toEqual(e.failureReasons);
      }
    } finally {
      await restarted.$disconnect();
    }
  });
});
