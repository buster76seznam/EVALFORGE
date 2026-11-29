import { getDataset, getDatasetSamples } from "@/server/queries"
import { format, formatDistanceToNow } from "date-fns"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DatasetImportDialog } from "@/components/datasets/dataset-import-dialog"
import { DatasetDeleteButton } from "@/components/datasets/dataset-delete-button"
import { SampleDetailDialog } from "@/components/datasets/sample-detail-dialog"

const countFormat = new Intl.NumberFormat("en-US")

interface PageParams {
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

function truncate(value: string, length = 100): string {
  return value.length > length ? value.slice(0, length) + "..." : value
}

export default async function DatasetDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<PageParams> }) {
  const { id } = await params
  const { page: pageParam = "1", pageSize: pageSizeParam = "20" } = await searchParams
  const page = Math.max(1, Number(pageParam) || 1)
  const pageSize = Math.min(100, Math.max(1, Number(pageSizeParam) || 20))

  const [dataset, samplesResult] = await Promise.all([
    getDataset(id),
    getDatasetSamples(id, { page, pageSize }),
  ])

  if (!dataset) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-text">Dataset not found</h1>
          <Link href="/datasets" className="px-3 py-2 text-sm rounded-md border border-border text-text hover:bg-surface-2">
            Back to datasets
          </Link>
        </div>
        <Card>
          <CardContent>
            <p className="text-sm text-text-muted">The dataset you are looking for does not exist.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const pageCount = Math.max(1, Math.ceil(samplesResult.total / pageSize))
  const currentPage = Math.min(page, pageCount)

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">{dataset.name}</h1>
          {dataset.description && <p className="text-sm text-text-muted">{dataset.description}</p>}
          <div className="flex items-center gap-3 mt-2">
            {dataset.category && <Badge variant="default">{dataset.category}</Badge>}
            <span className="text-xs text-text-muted">Created {formatDistanceToNow(new Date(dataset.createdAt), { addSuffix: true })}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <DatasetImportDialog datasetId={id} />
          <Link href={"/api/datasets/" + id + "/export"} download className="px-3 py-2 text-sm rounded-md border border-border text-text hover:bg-surface-2">
            Export
          </Link>
          <DatasetDeleteButton id={id} name={dataset.name} />
          <Link href="/datasets" className="px-3 py-2 text-sm rounded-md border border-border text-text hover:bg-surface-2">
            Back to datasets
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Samples ({countFormat.format(dataset._count.samples)})</CardTitle>
        </CardHeader>
        <CardContent>
          {samplesResult.samples.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-sm text-text-muted">No samples found.</p>
              <p className="text-sm text-text-muted mt-2">Use Import to add samples to this dataset.</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>External ID</TableHead>
                    <TableHead>Prompt</TableHead>
                    <TableHead>Expected Answer</TableHead>
                    <TableHead>Actual Answer</TableHead>
                    <TableHead>Model</TableHead>
                    <TableHead className="text-right">Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {samplesResult.samples.map((sample) => (
                    <TableRow key={sample.id}>
                      <TableCell className="text-text-muted">{sample.externalId}</TableCell>
                      <TableCell className="max-w-[260px] truncate">{truncate(sample.prompt)}</TableCell>
                      <TableCell className="max-w-[200px] truncate">{truncate(sample.expectedAnswer)}</TableCell>
                      <TableCell className="max-w-[200px] truncate">{truncate(sample.actualAnswer)}</TableCell>
                      <TableCell>
                        <Badge variant="default">{sample.modelName}</Badge>
                      </TableCell>
                      <TableCell className="text-right text-text-muted">
                        {format(new Date(sample.createdAt), "MMM d, yyyy HH:mm")}
                      </TableCell>
                      <TableCell className="text-right">
                        <SampleDetailDialog sample={sample} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {pageCount > 1 && (
                <div className="flex items-center justify-between text-sm text-text-muted mt-4">
                  <p>
                    Showing {countFormat.format(((currentPage - 1) * pageSize) + 1)} to {countFormat.format(Math.min(currentPage * pageSize, samplesResult.total))} of {countFormat.format(samplesResult.total)}
                  </p>
                  <div className="flex gap-2">
                    {currentPage > 1 && (
                      <Link
                        href={"?" + queryString({ page: String(page), pageSize: String(pageSize) }, { page: String(currentPage - 1) })}
                        className="px-3 py-1.5 rounded-md border border-border text-text hover:bg-surface-2"
                      >
                        Prev
                      </Link>
                    )}
                    {currentPage < pageCount && (
                      <Link
                        href={"?" + queryString({ page: String(page), pageSize: String(pageSize) }, { page: String(currentPage + 1) })}
                        className="px-3 py-1.5 rounded-md border border-border text-text hover:bg-surface-2"
                      >
                        Next
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
