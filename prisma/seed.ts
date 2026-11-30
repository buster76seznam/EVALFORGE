import { PrismaClient } from '@prisma/client';
import { evaluateSampleWithId, validateConfig, EvaluationConfigError } from '../src/domain/evaluate';
import { aggregateResults } from '../src/domain/aggregate';
import type {
  EvaluationConfig,
  MetricConfig,
  MetricId,
  NormalizationConfig,
  SampleEvaluation,
} from '../src/domain/types';

const prisma = new PrismaClient();

const MODELS = ['gpt-4o', 'claude-3-5-sonnet', 'llama-3.1-70b', 'mixtral-8x22b'];

const NORM: NormalizationConfig = { caseSensitive: false, whitespaceNormalize: true };

type Scenario = 'exact' | 'diverge' | 'empty' | 'wrong' | 'variant';

interface SampleSeed {
  externalId: string;
  prompt: string;
  expectedAnswer: string;
  actualAnswer: string;
  modelName: string;
  metadata: { topic: string; difficulty: string };
}

interface DatasetDef {
  name: string;
  description: string;
  category: string;
  bank: Array<[string, string]>;
}

interface RunDef {
  name: string;
  datasetName: string;
  config: EvaluationConfig;
}

function scenarioFor(i: number): Scenario {
  switch (i % 5) {
    case 0:
      return 'exact';
    case 1:
      return 'diverge';
    case 2:
      return 'empty';
    case 3:
      return 'wrong';
    default:
      return 'variant';
  }
}

function buildActual(scenario: Scenario, expected: string, category: string, i: number): string {
  switch (scenario) {
    case 'exact':
      return expected;
    case 'diverge':
      if (expected === 'Tokyo') {
        return 'Tokyo is the capital city of Japan.';
      }
      return expected + ' This is the accurate answer.';
    case 'empty':
      return '';
    case 'wrong':
      return 'I do not know.';
    case 'variant':
      if (category === 'structured') {
        return i % 2 === 0 ? expected : '{ this is not valid json ';
      }
      return expected.toUpperCase();
    default:
      return expected;
  }
}

function generateSamples(category: string, bank: Array<[string, string]>, count: number): SampleSeed[] {
  const out: SampleSeed[] = [];
  for (let i = 0; i < count; i++) {
    const pair = bank[i % bank.length];
    const prompt = pair[0];
    const expected = pair[1];
    const scenario = scenarioFor(i);
    const actual = buildActual(scenario, expected, category, i);
    const difficulty = i % 3 === 0 ? 'easy' : i % 3 === 1 ? 'medium' : 'hard';
    out.push({
      externalId: category + '-' + String(i + 1).padStart(3, '0'),
      prompt: prompt,
      expectedAnswer: expected,
      actualAnswer: actual,
      modelName: MODELS[i % MODELS.length],
      metadata: { topic: category, difficulty: difficulty },
    });
  }
  return out;
}

function makeWeights(
  exactMatch: number,
  tokenF1: number,
  requiredKeywords: number,
  maxLength: number,
  jsonValidity: number,
): Record<MetricId, number> {
  return { exactMatch, tokenF1, requiredKeywords, maxLength, jsonValidity };
}

const DATASET_DEFS: DatasetDef[] = [
  {
    name: 'General Knowledge QA',
    description: 'Factual general-knowledge questions.',
    category: 'general',
    bank: [
      ['What is the capital of France?', 'Paris'],
      ['What is the capital of Japan?', 'Tokyo'],
      ['What is the largest planet in the solar system?', 'Jupiter'],
      ['Who wrote the play Hamlet?', 'William Shakespeare'],
      ['What is the chemical symbol for gold?', 'Au'],
      ['How many continents are there?', '7'],
      ['What is the capital of Italy?', 'Rome'],
    ],
  },
  {
    name: 'Mathematical Reasoning',
    description: 'Word problems and arithmetic.',
    category: 'math',
    bank: [
      ['What is 15% of 200?', '30'],
      ['What is the square root of 144?', '12'],
      ['What is 7 times 8?', '56'],
      ['What is the sum of the first 10 positive integers?', '55'],
      ['What is 100 divided by 4?', '25'],
    ],
  },
  {
    name: 'Instruction Following',
    description: 'Tests ability to follow formatting constraints.',
    category: 'instruction',
    bank: [
      ['Respond with exactly one word: yes or no. Is the sky blue?', 'yes'],
      ['Output only the number 42.', '42'],
      ['List three primary colors, comma-separated.', 'red, green, blue'],
      ['Write a single sentence about rain.', 'Rain falls from clouds.'],
      ['Reply with the single word OK.', 'OK'],
    ],
  },
  {
    name: 'Structured JSON Output',
    description: 'Tests valid JSON production.',
    category: 'structured',
    bank: [
      ['Return a JSON object with keys name and age for Ada, age 36.', '{"name":"Ada","age":36}'],
      ['Return a JSON array of the first three prime numbers.', '[2,3,5]'],
      ['Return a JSON object with a boolean field ok set to true.', '{"ok":true}'],
      ['Return a JSON string containing the word hello.', '"hello"'],
      ['Return a JSON number for the value ten.', '10'],
    ],
  },
  {
    name: 'Code Generation',
    description: 'Tests code snippets and docstrings.',
    category: 'code',
    bank: [
      ['Write a Python function add(a, b) that returns the sum.', 'def add(a, b):\n    return a + b'],
      ['Write a JavaScript arrow function double that returns n times 2.', 'const double = (n) => n * 2;'],
      ['Write a Python docstring for a function that sorts a list.', '"""Return a new sorted list."""'],
      ['Write a JavaScript function square that returns n squared.', 'function square(n) { return n * n; }'],
      ['Write a Python one-liner that reverses a string s.', 's[::-1]'],
    ],
  },
];

const configExact: EvaluationConfig = {
  metrics: [{ kind: 'exactMatch', config: { threshold: 0.8, normalization: NORM } }],
  weights: makeWeights(1, 0, 0, 0, 0),
  overallThreshold: 0.5,
};

const configToken: EvaluationConfig = {
  metrics: [{ kind: 'tokenF1', config: { threshold: 0.5, normalization: NORM } }],
  weights: makeWeights(0, 1, 0, 0, 0),
  overallThreshold: 0.5,
};

const configMaxLen: EvaluationConfig = {
  metrics: [{ kind: 'maxLength', config: { threshold: 0.5, limit: 200, unit: 'char' } }],
  weights: makeWeights(0, 0, 0, 1, 0),
  overallThreshold: 0.5,
};

const configJson: EvaluationConfig = {
  metrics: [{ kind: 'jsonValidity', config: { threshold: 0.8 } }],
  weights: makeWeights(0, 0, 0, 0, 1),
  overallThreshold: 0.5,
};

const balancedMetrics: MetricConfig[] = [
  { kind: 'exactMatch', config: { threshold: 0.8, normalization: NORM } },
  { kind: 'tokenF1', config: { threshold: 0.5, normalization: NORM } },
  { kind: 'requiredKeywords', config: { threshold: 0.5, keywords: ['the', 'is', 'a'], normalization: NORM } },
  { kind: 'maxLength', config: { threshold: 0.5, limit: 60, unit: 'char' } },
  { kind: 'jsonValidity', config: { threshold: 0.8 } },
];

const configBalanced: EvaluationConfig = {
  metrics: balancedMetrics,
  weights: makeWeights(0.2, 0.2, 0.2, 0.2, 0.2),
  overallThreshold: 0.5,
};

const RUN_DEFS: RunDef[] = [
  { name: 'General QA - Exact Match', datasetName: 'General Knowledge QA', config: configExact },
  { name: 'General QA - Token F1', datasetName: 'General Knowledge QA', config: configToken },
  { name: 'Math Reasoning - Exact Match', datasetName: 'Mathematical Reasoning', config: configExact },
  { name: 'Instruction Following - Max Length', datasetName: 'Instruction Following', config: configMaxLen },
  { name: 'Structured JSON - Validity', datasetName: 'Structured JSON Output', config: configJson },
  { name: 'Code Generation - Balanced Metrics', datasetName: 'Code Generation', config: configBalanced },
];

async function main(): Promise<void> {
  const force = process.argv.includes('--force') || process.env.SEED_FORCE === 'true';
  const seedNames = new Set(DATASET_DEFS.map((d) => d.name));
  const existing = await prisma.dataset.findMany({ select: { name: true } });
  const nonSeed = existing.filter((d) => !seedNames.has(d.name));
  if (nonSeed.length > 0 && !force) {
    console.error('WARNING: Database contains non-seed datasets: ' + nonSeed.map((d) => d.name).join(', '));
    console.error('Refusing to seed. Re-run with --force or SEED_FORCE=true to proceed (this will delete all data).');
    process.exit(1);
  }
  if (force) {
    console.log('WARNING: --force provided. All existing data will be deleted.');
  }
  console.log('Starting database seed...');

  console.log('Clearing existing data...');
  await prisma.evaluationResult.deleteMany();
  await prisma.evaluationRun.deleteMany();
  await prisma.datasetSample.deleteMany();
  await prisma.dataset.deleteMany();
  await prisma.workspaceSetting.deleteMany();

  console.log('Creating WorkspaceSetting...');
  await prisma.workspaceSetting.create({ data: { name: 'EvalForge', theme: 'system' } });

  console.log('Creating datasets and samples...');
  const createdDatasets = new Map<string, string>();
  let totalSamples = 0;

  for (const def of DATASET_DEFS) {
    const dataset = await prisma.dataset.create({
      data: { name: def.name, description: def.description, category: def.category },
    });
    createdDatasets.set(def.name, dataset.id);

    const seeds = generateSamples(def.category, def.bank, 25);
    if (def.category === 'general') {
      seeds[1] = {
        ...seeds[1],
        prompt: 'What is the capital of Japan?',
        expectedAnswer: 'Tokyo',
        actualAnswer: 'Tokyo is the capital city of Japan.',
      };
    }

    await prisma.datasetSample.createMany({
      data: seeds.map((s) => ({
        datasetId: dataset.id,
        externalId: s.externalId,
        prompt: s.prompt,
        expectedAnswer: s.expectedAnswer,
        actualAnswer: s.actualAnswer,
        modelName: s.modelName,
        metadata: JSON.stringify(s.metadata),
      })),
    });

    totalSamples += seeds.length;
    console.log('  ' + def.name + ': ' + seeds.length + ' samples');
  }

  console.log('Creating evaluation runs...');
  let totalRuns = 0;

  for (const runDef of RUN_DEFS) {
    const datasetId = createdDatasets.get(runDef.datasetName);
    if (!datasetId) {
      continue;
    }

    const samples = await prisma.datasetSample.findMany({ where: { datasetId } });
    const config = runDef.config;
    validateConfig(config);

    const startedAt = new Date();
    const evaluations: SampleEvaluation[] = [];
    for (const sample of samples) {
      const evaluation = evaluateSampleWithId(sample.id, sample.expectedAnswer, sample.actualAnswer, config);
      evaluations.push(evaluation);
    }

    const aggregate = aggregateResults(evaluations);
    const completedAt = new Date();

    const run = await prisma.evaluationRun.create({
      data: {
        name: runDef.name,
        datasetId: datasetId,
        status: 'completed',
        configuration: JSON.stringify(config),
        aggregateMetrics: JSON.stringify(aggregate),
        sampleCount: aggregate.totalSamples,
        passedCount: aggregate.passedCount,
        failedCount: aggregate.failedCount,
        startedAt,
        completedAt,
      },
    });

    const resultData = evaluations.map((ev) => ({
      runId: run.id,
      sampleId: ev.sampleId,
      metricScores: JSON.stringify(
        Object.fromEntries(ev.metricResults.map((m) => [m.kind, m.score] as [string, number])),
      ),
      overallScore: ev.overallScore,
      passed: ev.passed,
      failureReasons: JSON.stringify(ev.failureReasons),
    }));

    await prisma.evaluationResult.createMany({ data: resultData });

    totalRuns++;
    console.log('  ' + runDef.name + ': ' + aggregate.passedCount + '/' + aggregate.totalSamples + ' passed');
  }

  console.log(
    'Seed complete: ' + createdDatasets.size + ' datasets, ' + totalSamples + ' samples, ' + totalRuns + ' runs created.',
  );
}

main()
  .catch((e: unknown) => {
    if (e instanceof EvaluationConfigError) {
      console.error('Configuration error: ' + e.message);
    } else {
      console.error(e);
    }
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());