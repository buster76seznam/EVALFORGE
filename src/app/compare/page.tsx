'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { apiFetch, RunsResponse } from '@/lib/api-client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { toast } from '@/components/ui/use-toast'

const scoreFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const percentFormat = new Intl.NumberFormat('en-US', {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

const METRICS = [
  'exactMatch',
  'tokenF1',
  'requiredKeywords',
  'maxLength',
  'jsonValidity',
] as const
type MetricKey = (typeof METRICS)[number]

const METRIC_LABELS: Record<MetricKey, string> = {
  exactMatch: 'Exact Match',
  tokenF1: 'Token F1',
  requiredKeywords: 'Required Keywords',
  maxLength: 'Max Length',
  jsonValidity: 'JSON Validity',
}

const BAR_COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#a855f7']

interface RunListItem {
  id: string
  name: string
  datasetName: string | null
  overallScore: number | null
  passRate: number | null
  createdAt: string
}

interface RawCompareRun {
  id?: string
  runId?: string
  name?: string
  datasetId?: string
  dataset?: { id: string; name: string } | string | null
  datasetName?: string
  overallScore?: number
  passRate?: number
  perMetricMean?: Record<string, number> | null
  configuration?: unknown
}

interface CompareResponse {
  runs?: RawCompareRun[]
  comparison?: RawCompareRun[]
  warnings?: string[]
  comparable?: boolean
}

interface NormalizedRun {
  id: string
  name: string
  datasetId: string | null
  datasetName: string | null
  overallScore: number | null
  passRate: number | null
  perMetricMean: Partial<Record<MetricKey, number>>
  configurationKey: string | null
}

type CellRank = 'best' | 'worst' | 'neutral'

function parseAggregate(raw: string | null | undefined): { meanScore?: number; passRate?: number } {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw) as { meanScore?: unknown; passRate?: unknown }
    return {
      meanScore: typeof parsed.meanScore === 'number' ? parsed.meanScore : undefined,
      passRate: typeof parsed.passRate === 'number' ? parsed.passRate : undefined,
    }
  } catch {
    return {}
  }
}

function toNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function normalizeRun(raw: RawCompareRun, index: number): NormalizedRun {
  const datasetName =
    (typeof raw.dataset === 'object' && raw.dataset !== null ? raw.dataset.name : null) ??
    (typeof raw.dataset === 'string' ? raw.dataset : null) ??
    raw.datasetName ??
    null
  const perMetricMean: Partial<Record<MetricKey, number>> = {}
  if (raw.perMetricMean && typeof raw.perMetricMean === 'object') {
    for (const metric of METRICS) {
      const value = toNumber(raw.perMetricMean[metric])
      if (value !== null) perMetricMean[metric] = value
    }
  }
  const configurationKey =
    raw.configuration === undefined || raw.configuration === null
      ? null
      : JSON.stringify(raw.configuration)
  return {
    id: raw.id ?? raw.runId ?? `run-${index}`,
    name: raw.name ?? `Run ${index + 1}`,
    datasetId: raw.datasetId ?? (typeof raw.dataset === 'object' && raw.dataset !== null ? raw.dataset.id : null),
    datasetName,
    overallScore: toNumber(raw.overallScore),
    passRate: toNumber(raw.passRate),
    perMetricMean,
    configurationKey,
  }
}

function rankCells(values: (number | null)[]): CellRank[] {
  const present = values.filter((v): v is number => v !== null)
  if (present.length < 2) return values.map(() => 'neutral')
  const max = Math.max(...present)
  const min = Math.min(...present)
  if (max === min) return values.map(() => 'neutral')
  return values.map((v) => {
    if (v === null) return 'neutral'
    if (v === max) return 'best'
    if (v === min) return 'worst'
    return 'neutral'
  })
}

interface Row {
  key: string
  label: string
  format: 'score' | 'percent'
  values: (number | null)[]
}

function formatValue(value: number | null, format: 'score' | 'percent'): string {
  if (value === null) return '-'
  return format === 'percent' ? percentFormat.format(value) : scoreFormat.format(value)
}

function rankClass(rank: CellRank): string {
  if (rank === 'best') return 'text-success font-medium'
  if (rank === 'worst') return 'text-danger font-medium'
  return ''
}

export default function ComparePage() {
  const [runs, setRuns] = useState<RunListItem[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [loadingRuns, setLoadingRuns] = useState(true)
  const [comparing, setComparing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [compareError, setCompareError] = useState<string | null>(null)
  const [comparison, setComparison] = useState<CompareResponse | null>(null)

  useEffect(() => {
    let active = true
    setLoadingRuns(true)
    setLoadError(null)
    apiFetch<RunsResponse>('/api/runs?status=completed&pageSize=100')
      .then((res) => {
        if (!active) return
        const items: RunListItem[] = (res.runs ?? []).map((run) => {
          const agg = parseAggregate(run.aggregateMetrics)
          const passRate =
            agg.passRate ?? (run.sampleCount > 0 ? run.passedCount / run.sampleCount : null)
          return {
            id: run.id,
            name: run.name,
            datasetName: run.dataset?.name ?? null,
            overallScore: agg.meanScore ?? null,
            passRate,
            createdAt: run.createdAt,
          }
        })
        setRuns(items)
      })
      .catch((err: unknown) => {
        if (!active) return
        const message = err instanceof Error ? err.message : 'Failed to load runs'
        setLoadError(message)
      })
      .finally(() => {
        if (active) setLoadingRuns(false)
      })
    return () => {
      active = false
    }
  }, [])

  const toggle = useCallback((id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }, [])

  const normalizedRuns = useMemo<NormalizedRun[]>(() => {
    if (!comparison) return []
    const raw = comparison.runs ?? comparison.comparison ?? []
    return raw.map((r, i) => normalizeRun(r, i))
  }, [comparison])

  const rows = useMemo<Row[]>(() => {
    const metricRows: Row[] = METRICS.map((metric) => ({
      key: metric,
      label: METRIC_LABELS[metric],
      format: 'score',
      values: normalizedRuns.map((r) => r.perMetricMean[metric] ?? null),
    }))
    return [
      ...metricRows,
      {
        key: 'overallScore',
        label: 'Overall Score',
        format: 'score',
        values: normalizedRuns.map((r) => r.overallScore),
      },
      {
        key: 'passRate',
        label: 'Pass Rate',
        format: 'percent',
        values: normalizedRuns.map((r) => r.passRate),
      },
    ]
  }, [normalizedRuns])

  const warningMessages = useMemo<string[]>(() => {
    const messages: string[] = []
    const datasetIds = new Set(normalizedRuns.map((r) => r.datasetId ?? r.datasetName))
    if (datasetIds.size > 1) {
      messages.push('Runs use different datasets — results may not be directly comparable')
    }
    const configs = new Set(normalizedRuns.map((r) => r.configurationKey))
    const presentConfigs = new Set(Array.from(configs).filter((c): c is string => c !== null))
    if (presentConfigs.size > 1) {
      messages.push('Runs use different evaluation configurations — results may not be directly comparable')
    }
    for (const warning of comparison?.warnings ?? []) {
      if (!messages.some((m) => m.toLowerCase().includes(warning.toLowerCase()))) {
        messages.push(warning)
      }
    }
    return messages
  }, [comparison, normalizedRuns])

  const chartData = useMemo(
    () =>
      normalizedRuns.map((r) => ({
        name: r.name,
        overallScore: r.overallScore ?? 0,
      })),
    [normalizedRuns]
  )

  const handleCompare = useCallback(async () => {
    if (selected.length < 2) {
      toast({ title: 'Select at least two runs', variant: 'destructive' })
      return
    }
    setComparing(true)
    setCompareError(null)
    setComparison(null)
    try {
      const res = await apiFetch<CompareResponse>('/api/runs/compare', {
        method: 'POST',
        body: JSON.stringify({ runIds: selected }),
      })
      setComparison(res)
      if (res.comparable === false) {
        toast({ title: 'Runs may not be directly comparable', variant: 'destructive' })
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Comparison failed'
      setCompareError(message)
      toast({ title: 'Comparison failed', description: message, variant: 'destructive' })
    } finally {
      setComparing(false)
    }
  }, [selected])

  const hasSelection = selected.length >= 2

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Compare Runs</h1>
          <p className="text-sm text-text-muted">
            Select two or more completed runs to compare their metrics side by side.
          </p>
        </div>
        <Link
          href="/evaluations"
          className="px-3 py-2 text-sm rounded-md border border-border text-text hover:bg-surface-2"
        >
          Back to runs
        </Link>
      </div>

      <Card>
        <CardHeader className="flex items-center justify-between">
          <CardTitle>Completed runs</CardTitle>
          <Badge variant="accent">{selected.length} selected</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          {loadingRuns ? (
            <p className="text-sm text-text-muted">Loading runs...</p>
          ) : loadError ? (
            <div className="text-sm text-danger">
              <p>Failed to load runs: {loadError}</p>
              <button
                type="button"
                className="mt-2 underline text-text-muted hover:text-text"
                onClick={() => window.location.reload()}
              >
                Retry
              </button>
            </div>
          ) : runs.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-sm text-text-muted">No completed runs available to compare.</p>
              <Link
                href="/evaluations/new"
                className="inline-block mt-4 px-3 py-2 text-sm rounded-md bg-accent text-white hover:bg-accent-hover"
              >
                Create evaluation
              </Link>
            </div>
          ) : (
            <>
              <div className="max-h-80 overflow-y-auto border border-border rounded-md">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10"></TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Dataset</TableHead>
                      <TableHead className="text-right">Overall</TableHead>
                      <TableHead className="text-right">Pass Rate</TableHead>
                      <TableHead className="text-right">Created</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {runs.map((run) => {
                      const checked = selected.includes(run.id)
                      return (
                        <TableRow key={run.id} className={checked ? 'bg-surface-2' : undefined}>
                          <TableCell>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggle(run.id)}
                              aria-label={`Select ${run.name}`}
                              className="h-4 w-4"
                            />
                          </TableCell>
                          <TableCell className="text-text">{run.name}</TableCell>
                          <TableCell className="text-text-muted">{run.datasetName ?? '-'}</TableCell>
                          <TableCell className="text-right">
                            {run.overallScore === null ? '-' : scoreFormat.format(run.overallScore)}
                          </TableCell>
                          <TableCell className="text-right">
                            {run.passRate === null ? '-' : percentFormat.format(run.passRate)}
                          </TableCell>
                          <TableCell className="text-right text-text-muted">
                            {formatDistanceToNow(new Date(run.createdAt), { addSuffix: true })}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-center gap-3">
                <Button onClick={handleCompare} disabled={!hasSelection || comparing}>
                  {comparing ? 'Comparing...' : 'Compare selected'}
                </Button>
                {!hasSelection && (
                  <span className="text-xs text-text-muted">Select at least two runs to compare.</span>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {compareError && (
        <Card className="border-danger">
          <CardContent className="text-sm text-danger">Comparison failed: {compareError}</CardContent>
        </Card>
      )}

      {comparison && normalizedRuns.length > 0 && (
        <div className="space-y-6">
          {warningMessages.length > 0 && (
            <Card className="border-warning">
              <CardHeader>
                <CardTitle>Warnings</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc pl-5 space-y-1 text-sm text-warning">
                  {warningMessages.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Metric comparison</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Metric</TableHead>
                    {normalizedRuns.map((run) => (
                      <TableHead key={run.id} className="text-right">
                        {run.name}
                      </TableHead>
                    ))}
                    <TableHead className="text-right">Difference</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => {
                    const ranks = rankCells(row.values)
                    const present = row.values.filter((v): v is number => v !== null)
                    const spread =
                      present.length >= 2 ? Math.max(...present) - Math.min(...present) : null
                    return (
                      <TableRow key={row.key}>
                        <TableCell className="text-text font-medium">{row.label}</TableCell>
                        {row.values.map((value, i) => (
                          <TableCell
                            key={`${row.key}-${normalizedRuns[i]?.id ?? i}`}
                            className={`text-right ${rankClass(ranks[i] ?? 'neutral')}`}
                          >
                            {formatValue(value, row.format)}
                          </TableCell>
                        ))}
                        <TableCell
                          className={`text-right ${
                            spread !== null && spread > 0 ? 'text-warning font-medium' : 'text-text-muted'
                          }`}
                        >
                          {spread === null ? '-' : formatValue(spread, row.format)}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Overall score by run</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 1]} tick={{ fontSize: 12 }} />
                    <Tooltip
                      formatter={(value: number) => scoreFormat.format(value)}
                      labelFormatter={(label: string) => label}
                    />
                    <Bar dataKey="overallScore" name="Overall score">
                      {chartData.map((entry, i) => (
                        <Cell key={entry.name} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <p className="text-xs text-text-muted">
            Differences reflect metric results on each run&apos;s dataset and configuration. A higher score
            in one comparison does not mean a model is universally better.
          </p>
        </div>
      )}
    </div>
  )
}

