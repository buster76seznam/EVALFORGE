import { getRun, getRunResults } from "@/server/queries"
import { format, formatDistanceToNow } from "date-fns"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { StatCard } from "@/components/stat-card"
import ResultsTable from "./ResultsTable"

const countFormat = new Intl.NumberFormat("en-US")
const percentFormat = new Intl.NumberFormat("en-US", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 })
const scoreFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

interface PageParams {
  page?: string
  pageSize?: string
  passed?: string
}

function queryString(params: PageParams, overrides: Partial<PageParams> = {}): string {
  const merged = new URLSearchParams()
  for (const [key, value] of Object.entries({ ...params, ...overrides })) {
    if (value !== undefined && value !== "") {
      merged.set(key, value)
    }
  }
  return merged.toString()
}

function truncate(value: string, length = 100): string {
  return value.length > length ? value.slice(0, length) + "..." : value
}

function getStatusVariant(status: string): "default" | "success" | "danger" {
  switch (status) {
    case "completed": return "success"
    case "failed": return "danger"
    default: return "default"
  }
}

function formatMetricKind(kind: string): string {
  return kind
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, str => str.toUpperCase())
    .trim()
}

function getMetricWeight(config: any, kind: string): number {
  return config?.weights?.[kind] ?? 0
}

function getMetricThreshold(config: any, kind: string): number {
  const metric = config?.metrics?.find((m: any) => m.kind === kind)
  return metric?.config?.threshold ?? 0
}

export default async function EvaluationDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<PageParams>
}) {
  const { id } = await params
  const { page: pageParam = "1", pageSize: pageSizeParam = "20", passed: passedParam } = await searchParams
  const page = Math.max(1, Number(pageParam) || 1)
  const pageSize = Math.min(100, Math.max(1, Number(pageSizeParam) || 20))
  const passed = passedParam === "true" ? true : passedParam === "false" ? false : undefined

  const [run, results] = await Promise.all([
    getRun(id),
    getRunResults(id, { passed, page, pageSize }),
  ])

  if (!run) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-text">Run not found</h1>
          <Link href="/evaluations" className="px-3 py-2 text-sm rounded-md border border-border text-text hover:bg-surface-2">
            Back to runs
          </Link>
        </div>
        <Card>
          <CardContent>
            <p className="text-sm text-text-muted">The evaluation run you are looking for does not exist.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const aggregate = run.aggregateMetrics
  const configuration = run.configuration
  const metrics = configuration?.metrics ?? []
  const metricKinds = metrics.map((m: any) => m.kind)

  const pageCount = Math.max(1, Math.ceil(results.total / pageSize))
  const currentPage = Math.min(page, pageCount)

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">{run.name}</h1>
          <div className="flex items-center gap-3 mt-2">
            <Badge variant={getStatusVariant(run.status)}>{run.status}</Badge>
            {run.dataset && (
              <Link href={"/datasets/" + run.dataset.id} className="text-sm text-text-muted hover:underline">
                Dataset: {run.dataset.name}
              </Link>
            )}
            <span className="text-xs text-text-muted">
              Created {formatDistanceToNow(new Date(run.createdAt), { addSuffix: true })}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={"/api/runs/" + id + "/export"}
            download
            className="px-3 py-2 text-sm rounded-md border border-border text-text hover:bg-surface-2"
          >
            Export Report
          </Link>
          <Link href="/" className="px-3 py-2 text-sm rounded-md border border-border text-text hover:bg-surface-2">
            Back to runs
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Samples"
          value={countFormat.format(run.sampleCount)}
          subtitle="Total samples evaluated"
        />
        <StatCard
          title="Passed"
          value={countFormat.format(run.passedCount)}
          subtitle={percentFormat.format(run.sampleCount > 0 ? run.passedCount / run.sampleCount : 0) + " pass rate"}
          trend={{ direction: "up", label: "passed" }}
        />
        <StatCard
          title="Failed"
          value={countFormat.format(run.failedCount)}
          subtitle={percentFormat.format(run.sampleCount > 0 ? run.failedCount / run.sampleCount : 0) + " fail rate"}
          trend={{ direction: "down", label: "failed" }}
        />
        <StatCard
          title="Mean Score"
          value={aggregate ? percentFormat.format(aggregate.meanScore) : "—"}
          subtitle="Average overall score"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {configuration && (
              <>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-text-muted">Overall Threshold</p>
                  <p className="text-lg font-semibold text-text">
                    {percentFormat.format(configuration.overallThreshold ?? 0)}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-text-muted mb-2">Metrics & Weights</p>
                  <ul className="space-y-1 text-sm">
                    {metrics.map((metric: any, index: number) => (
                      <li key={index} className="flex items-center justify-between py-1 border-b border-border last:border-0">
                        <span className="text-text">{formatMetricKind(metric.kind)}</span>
                        <div className="flex items-center gap-4 text-text-muted">
                          <span>Threshold: {percentFormat.format(getMetricThreshold(configuration, metric.kind))}</span>
                          <span>Weight: {percentFormat.format(getMetricWeight(configuration, metric.kind))}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Aggregate Metrics</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {aggregate && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-text-muted">Mean Score</p>
                    <p className="text-2xl font-semibold text-text">{percentFormat.format(aggregate.meanScore)}</p>
                  </div>
                  <div>
                    <p className="text-sm text-text-muted">Pass Rate</p>
                    <p className="text-2xl font-semibold text-text">{percentFormat.format(aggregate.passRate)}</p>
                  </div>
                  <div>
                    <p className="text-sm text-text-muted">Total Samples</p>
                    <p className="text-2xl font-semibold text-text">{countFormat.format(aggregate.totalSamples)}</p>
                  </div>
                  <div>
                    <p className="text-sm text-text-muted">Passed / Failed</p>
                    <p className="text-2xl font-semibold text-text">
                      {countFormat.format(aggregate.passedCount)} / {countFormat.format(aggregate.failedCount)}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium text-text-muted mb-2">Per-Metric Mean Scores</p>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    {metricKinds.map((kind: string) => (
                      <div key={kind} className="text-sm">
                        <span className="text-text-muted">{formatMetricKind(kind)}:</span> {" "}
                        <span className="text-text font-medium">
                          {aggregate.perMetricMean?.[kind] !== undefined
                            ? percentFormat.format(aggregate.perMetricMean[kind])
                            : "—"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Per-Metric Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          {aggregate && metricKinds.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Metric</TableHead>
                  <TableHead className="text-right">Mean Score</TableHead>
                  <TableHead className="text-right">Threshold</TableHead>
                  <TableHead className="text-right">Weight</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {metricKinds.map((kind: string) => (
                  <TableRow key={kind}>
                    <TableCell className="font-medium text-text">{formatMetricKind(kind)}</TableCell>
                    <TableCell className="text-right">
                      {aggregate.perMetricMean?.[kind] !== undefined
                        ? percentFormat.format(aggregate.perMetricMean[kind])
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      {percentFormat.format(getMetricThreshold(configuration, kind))}
                    </TableCell>
                    <TableCell className="text-right">
                      {percentFormat.format(getMetricWeight(configuration, kind))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-text-muted">No metric configuration available.</p>
          )}
        </CardContent>
      </Card>

      <ResultsTable
        runId={id}
        initialPage={currentPage}
        initialPageSize={pageSize}
        initialPassed={passed}
        total={results.total}
        metricKinds={metricKinds}
      />
    </div>
  )
}
