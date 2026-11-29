const baseUrl = typeof window !== 'undefined' ? '' : (process.env.EVALFORGE_API_BASE ?? 'http://localhost:3000')

export async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(baseUrl + input, { headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) }, ...init })
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const err = body?.error ?? { code: 'UNKNOWN', message: `Request failed (${res.status})` }
    const e: any = new Error(err.message)
    e.status = res.status
    e.code = err.code
    e.details = err.details
    throw e
  }
  return (body?.data ?? body) as T
}

export interface Dataset {
  id: string
  name: string
  description: string
  category: string
  createdAt: string
  updatedAt: string
  _count?: { samples: number; runs: number }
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

export interface DatasetDetailResponse {
  id: string
  name: string
  description: string
  category: string
  createdAt: string
  updatedAt: string
  _count?: { samples: number; runs: number }
  samples: DatasetSample[]
  page: number
  pageSize: number
  total: number
  pageCount: number
}

export interface EvaluationRun {
  id: string
  name: string
  datasetId: string
  status: string
  aggregateMetrics: string
  sampleCount: number
  passedCount: number
  failedCount: number
  startedAt?: string | null
  completedAt?: string | null
  createdAt: string
  dataset?: { id: string; name: string }
}

export interface AggregateMetrics {
  totalSamples: number
  passedCount: number
  failedCount: number
  passRate: number
  meanScore: number
  perMetricMean: Record<string, number>
  scoreDistribution: { bucket: string; count: number }[]
}

export interface DatasetsResponse {
  datasets: Dataset[]
  total: number
  page: number
  pageSize: number
}

export interface RunsResponse {
  runs: EvaluationRun[]
  total: number
  page: number
  pageSize: number
}

