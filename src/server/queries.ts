import { prisma } from "@/lib/prisma"

function parseJson<T>(value: string | null): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

export interface DatasetWithCounts {
  id: string
  name: string
  description: string
  category: string
  createdAt: string
  updatedAt: string
  _count: {
    samples: number
    runs: number
  }
}

export interface DatasetsResult {
  datasets: DatasetWithCounts[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export interface DatasetDetail {
  id: string
  name: string
  description: string
  category: string
  createdAt: string
  updatedAt: string
  _count: {
    samples: number
    runs: number
  }
}

export interface DatasetSample {
  id: string
  datasetId: string
  externalId: string
  prompt: string
  expectedAnswer: string
  actualAnswer: string
  modelName: string
  metadata: string
  createdAt: string
}

export interface SamplesResult {
  samples: DatasetSample[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export interface RunListItem {
  id: string
  name: string
  datasetId: string
  status: string
  configuration: Record<string, any>
  aggregateMetrics: Record<string, any>
  sampleCount: number
  passedCount: number
  failedCount: number
  startedAt: string | null
  completedAt: string | null
  createdAt: string
  dataset?: {
    id: string
    name: string
  }
}

export interface RunsResult {
  runs: RunListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export interface RunDetail {
  id: string
  name: string
  datasetId: string
  status: string
  configuration: Record<string, any>
  aggregateMetrics: Record<string, any>
  sampleCount: number
  passedCount: number
  failedCount: number
  startedAt: string | null
  completedAt: string | null
  createdAt: string
  dataset?: {
    id: string
    name: string
  }
}

export interface EvaluationResultItem {
  id: string
  sampleId: string
  metricScores: Record<string, number>
  overallScore: number
  passed: boolean
  failureReasons: string[]
  createdAt: string
  sample: {
    id: string
    externalId: string
    prompt: string
    expectedAnswer: string
    actualAnswer: string
    modelName: string
  }
}

export interface ResultsResult {
  results: EvaluationResultItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export interface DashboardStats {
  datasetCount: number
  runCount: number
  averageScore: number
  passRate: number
  recentRuns: Array<{ id: string; name: string; status: string; createdAt: string; meanScore: number; dataset?: { id: string; name: string } }>
  scoreTrend: Array<{ createdAt: string; meanScore: number }>
}

function toISO(date: Date | null): string | null {
  return date ? date.toISOString() : null
}

export async function getDatasets({
  search = "",
  sort = "name",
  dir = "asc",
  page = 1,
  pageSize = 25,
}: {
  search?: string
  sort?: string
  dir?: string
  page?: number
  pageSize?: number
} = {}): Promise<DatasetsResult> {
  const where = search
    ? {
        OR: [
          { name: { contains: search, mode: "insensitive" as const } },
          { description: { contains: search, mode: "insensitive" as const } },
          { category: { contains: search, mode: "insensitive" as const } },
        ],
      }
    : {}

  const orderBy = { [sort]: dir }

  const [datasets, total] = await Promise.all([
    prisma.dataset.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        _count: {
          select: { samples: true, runs: true },
        },
      },
    }),
    prisma.dataset.count({ where }),
  ])

  return {
    datasets: datasets.map((d) => ({
      id: d.id,
      name: d.name,
      description: d.description,
      category: d.category,
      createdAt: d.createdAt.toISOString(),
      updatedAt: d.updatedAt.toISOString(),
      _count: {
        samples: d._count.samples,
        runs: d._count.runs,
      },
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  }
}

export async function getDataset(id: string): Promise<DatasetDetail | null> {
  const dataset = await prisma.dataset.findUnique({
    where: { id },
    include: {
      _count: {
        select: { samples: true, runs: true },
      },
    },
  })

  if (!dataset) return null

  return {
    id: dataset.id,
    name: dataset.name,
    description: dataset.description,
    category: dataset.category,
    createdAt: dataset.createdAt.toISOString(),
    updatedAt: dataset.updatedAt.toISOString(),
    _count: {
      samples: dataset._count.samples,
      runs: dataset._count.runs,
    },
  }
}

export async function getDatasetSamples(
  datasetId: string,
  { page = 1, pageSize = 20 }: { page?: number; pageSize?: number } = {}
): Promise<SamplesResult> {
  const [samples, total] = await Promise.all([
    prisma.datasetSample.findMany({
      where: { datasetId },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.datasetSample.count({ where: { datasetId } }),
  ])

  return {
    samples: samples.map((s) => ({
      id: s.id,
      datasetId: s.datasetId,
      externalId: s.externalId,
      prompt: s.prompt,
      expectedAnswer: s.expectedAnswer,
      actualAnswer: s.actualAnswer,
      modelName: s.modelName,
      metadata: s.metadata,
      createdAt: s.createdAt.toISOString(),
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  }
}

export async function getRuns({
  datasetId,
  status,
  search = "",
  sort = "createdAt",
  dir = "desc",
  page = 1,
  pageSize = 20,
}: {
  datasetId?: string
  status?: string
  search?: string
  sort?: string
  dir?: string
  page?: number
  pageSize?: number
} = {}): Promise<RunsResult> {
  const where: any = {}

  if (datasetId) where.datasetId = datasetId
  if (status) where.status = status

  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { dataset: { name: { contains: search, mode: "insensitive" } } },
    ]
  }

  const orderBy = { [sort]: dir }

  const [runs, total] = await Promise.all([
    prisma.evaluationRun.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        dataset: {
          select: { id: true, name: true },
        },
      },
    }),
    prisma.evaluationRun.count({ where }),
  ])

  return {
    runs: runs.map((r) => ({
      id: r.id,
      name: r.name,
      datasetId: r.datasetId,
      status: r.status,
      configuration: parseJson(r.configuration) ?? {},
      aggregateMetrics: parseJson(r.aggregateMetrics) ?? {},
      sampleCount: r.sampleCount,
      passedCount: r.passedCount,
      failedCount: r.failedCount,
      startedAt: toISO(r.startedAt),
      completedAt: toISO(r.completedAt),
      createdAt: r.createdAt.toISOString(),
      dataset: r.dataset ? { id: r.dataset.id, name: r.dataset.name } : undefined,
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  }
}

export async function getRun(id: string): Promise<RunDetail | null> {
  const run = await prisma.evaluationRun.findUnique({
    where: { id },
    include: {
      dataset: {
        select: { id: true, name: true },
      },
    },
  })

  if (!run) return null

  return {
    id: run.id,
    name: run.name,
    datasetId: run.datasetId,
    status: run.status,
    configuration: parseJson(run.configuration) ?? {},
    aggregateMetrics: parseJson(run.aggregateMetrics) ?? {},
    sampleCount: run.sampleCount,
    passedCount: run.passedCount,
    failedCount: run.failedCount,
    startedAt: toISO(run.startedAt),
    completedAt: toISO(run.completedAt),
    createdAt: run.createdAt.toISOString(),
    dataset: run.dataset ? { id: run.dataset.id, name: run.dataset.name } : undefined,
  }
}

export async function getRunResults(
  runId: string,
  { passed, page = 1, pageSize = 20 }: { passed?: boolean; page?: number; pageSize?: number } = {}
): Promise<ResultsResult> {
  const where: any = { runId }
  if (passed !== undefined) where.passed = passed

  const [results, total] = await Promise.all([
    prisma.evaluationResult.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        sample: {
          select: {
            id: true,
            externalId: true,
            prompt: true,
            expectedAnswer: true,
            actualAnswer: true,
            modelName: true,
          },
        },
      },
    }),
    prisma.evaluationResult.count({ where }),
  ])

  return {
    results: results.map((r) => ({
      id: r.id,
      sampleId: r.sampleId,
      metricScores: parseJson(r.metricScores) ?? {},
      overallScore: r.overallScore,
      passed: r.passed,
      failureReasons: parseJson(r.failureReasons) ?? [],
      createdAt: r.createdAt.toISOString(),
      sample: {
        id: r.sample.id,
        externalId: r.sample.externalId,
        prompt: r.sample.prompt,
        expectedAnswer: r.sample.expectedAnswer,
        actualAnswer: r.sample.actualAnswer,
        modelName: r.sample.modelName,
      },
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  }
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const [datasetCount, runCount, runs] = await Promise.all([
    prisma.dataset.count(),
    prisma.evaluationRun.count(),
    prisma.evaluationRun.findMany({
      where: { status: "completed" },
      orderBy: { createdAt: "asc" },
      select: {
        aggregateMetrics: true,
        createdAt: true,
        passedCount: true,
        sampleCount: true,
      },
    }),
  ])

  const completedRuns = runs
  const averageScore =
    completedRuns.length > 0
      ? completedRuns.reduce((sum, run) => {
          const metrics = parseJson<{ meanScore?: number }>(run.aggregateMetrics)
          return sum + (metrics?.meanScore ?? 0)
        }, 0) / completedRuns.length
      : 0

  const totalPassed = completedRuns.reduce((sum, run) => sum + run.passedCount, 0)
  const totalSamples = completedRuns.reduce((sum, run) => sum + run.sampleCount, 0)
  const passRate = totalSamples > 0 ? totalPassed / totalSamples : 0

  const recentRuns = await prisma.evaluationRun.findMany({
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
      id: true,
      name: true,
      status: true,
      createdAt: true,
      aggregateMetrics: true,
      dataset: { select: { id: true, name: true } },
    },
  })

  const scoreTrend = completedRuns
    .slice()
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .slice(0, 10)
    .map((run) => ({
      createdAt: run.createdAt.toISOString(),
      meanScore: parseJson<{ meanScore?: number }>(run.aggregateMetrics)?.meanScore ?? 0,
    }))

  return {
    datasetCount,
    runCount,
    averageScore,
    passRate,
    recentRuns: recentRuns.map((run) => ({
      id: run.id,
      name: run.name,
      status: run.status,
      createdAt: run.createdAt.toISOString(),
      meanScore: parseJson<{ meanScore?: number }>(run.aggregateMetrics)?.meanScore ?? 0,
      dataset: run.dataset ? { id: run.dataset.id, name: run.dataset.name } : undefined,
    })),
    scoreTrend,
  }
}
