import { getRuns } from "@/server/queries"
import { formatDistanceToNow } from "date-fns"
import Link from "next/link"
import { Card, CardHeader, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, SortableHead } from "@/components/ui/table"
import { RunsFilterBar } from "@/components/evaluations/runs-filter-bar"
import { RunStatusBadge } from "@/components/evaluations/run-status-badge"

const countFormat = new Intl.NumberFormat("en-US")
const percentFormat = new Intl.NumberFormat("en-US", { style: "percent", minimumFractionDigits: 0, maximumFractionDigits: 1 })
const scoreFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

interface PageParams {
  datasetId?: string
  status?: string
  search?: string
  sort?: string
  dir?: string
  page?: string
  pageSize?: string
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

function overallScore(run: any): number | null {
  try {
    const aggregate = run.aggregateMetrics
    return typeof aggregate.meanScore === "number" ? aggregate.meanScore : null
  } catch {
    return null
  }
}

export default async function EvaluationsPage({ searchParams }: { searchParams: Promise<PageParams> }) {
  const params = await searchParams
  const datasetId = params.datasetId ?? ""
  const status = params.status ?? ""
  const search = params.search ?? ""
  const sort = params.sort ?? "createdAt"
  const dir = params.dir ?? "desc"
  const page = Math.max(1, Number(params.page ?? "1") || 1)
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize ?? "20") || 20))

  const { runs, total, pageCount } = await getRuns({ datasetId, status, search, sort, dir, page, pageSize })

  const currentPage = Math.min(page, pageCount)

  const sortUrl = (column: string) => {
    const nextDir = sort === column && dir === "asc" ? "desc" : "asc"
    return "?" + queryString(params, { sort: column, dir: nextDir })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Evaluations</h1>
          <p className="text-sm text-text-muted">{total} runs</p>
        </div>
        <div className="flex flex-col md:flex-row gap-3">
          <RunsFilterBar
            datasetId={datasetId || undefined}
            status={status || undefined}
            search={search || undefined}
            sort={sort}
            dir={dir}
            page={String(page)}
            pageSize={String(pageSize)}
          />
          <Link href="/evaluations/new" className="px-3 py-2 text-sm rounded-md bg-accent text-white hover:bg-accent-hover">
            Create evaluation
          </Link>
        </div>
      </div>

      {runs.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <p className="text-sm text-text-muted">No evaluation runs found.</p>
            <div className="flex justify-center gap-3 mt-6">
              <Link href="/evaluations/new" className="px-3 py-2 text-sm rounded-md border border-border text-text hover:bg-surface-2">
                Create evaluation
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableHead active={sort === "name"} direction={dir as "asc" | "desc"} href={sortUrl("name")}>
                    Name
                  </SortableHead>
                  <TableHead>Dataset</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Overall Score</TableHead>
                  <TableHead className="text-right">Pass Rate</TableHead>
                  <TableHead className="text-right">Samples</TableHead>
                  <SortableHead active={sort === "createdAt"} direction={dir as "asc" | "desc"} className="text-right" href={sortUrl("createdAt")}>
                    Created At
                  </SortableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.map((run) => {
                  const score = overallScore(run)
                  const passRate = run.sampleCount > 0 ? run.passedCount / run.sampleCount : null
                  return (
                    <TableRow key={run.id}>
                      <TableCell>
                        <Link href={"/evaluations/" + run.id} className="text-text hover:text-accent">
                          {run.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        {run.dataset ? (
                          <Link href={"/datasets/" + run.dataset.id} className="text-text-muted hover:text-text">
                            {run.dataset.name}
                          </Link>
                        ) : (
                          <span className="text-text-muted">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <RunStatusBadge status={run.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        {score === null ? "-" : scoreFormat.format(score)}
                      </TableCell>
                      <TableCell className="text-right">
                        {passRate === null ? "-" : percentFormat.format(passRate)}
                      </TableCell>
                      <TableCell className="text-right">{countFormat.format(run.sampleCount)}</TableCell>
                      <TableCell className="text-right text-text-muted">
                        {formatDistanceToNow(new Date(run.createdAt), { addSuffix: true })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-col gap-1 text-right">
                          <Link href={"/evaluations/" + run.id} className="text-xs underline text-text-muted hover:text-text">
                            View run
                          </Link>
                          <a href={"/api/runs/" + run.id + "/export"} className="text-xs underline text-text-muted hover:text-text">
                            Export report
                          </a>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardHeader>
        </Card>
      )}

      {total > 0 && pageCount > 1 && (
        <div className="flex items-center justify-between text-sm text-text-muted mt-4">
          <p>
            Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, total)} of {total}
          </p>
          <div className="flex gap-2">
            {currentPage > 1 && (
              <Link
                href={"?" + queryString(params, { page: String(currentPage - 1) })}
                className="px-3 py-1.5 rounded-md border border-border text-text hover:bg-surface-2"
              >
                Prev
              </Link>
            )}
            {currentPage < pageCount && (
              <Link
                href={"?" + queryString(params, { page: String(currentPage + 1) })}
                className="px-3 py-1.5 rounded-md border border-border text-text hover:bg-surface-2"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
