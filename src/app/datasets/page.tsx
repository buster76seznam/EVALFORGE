import { getDatasets } from '@/server/queries'
import { formatDistanceToNow } from 'date-fns'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, SortableHead } from '@/components/ui/table'
import { DatasetSearchBar } from '@/components/datasets/search-bar'
import { DeleteDatasetButton } from '@/components/datasets/delete-button'

const countFormat = new Intl.NumberFormat('en-US')

interface PageParams {
  search?: string
  sort?: string
  dir?: string
  page?: string
  pageSize?: string
}

function queryString(params: PageParams, overrides: Partial<PageParams> = {}): string {
  const merged = new URLSearchParams()
  for (const [key, value] of Object.entries({ ...params, ...overrides })) {
    if (value !== undefined && value !== '') {
      merged.set(key, value)
    }
  }
  return merged.toString()
}

export default async function DatasetsPage({ searchParams }: { searchParams: Promise<PageParams> }) {
  const params = await searchParams
  const search = params.search ?? ''
  const sort = params.sort ?? 'name'
  const dir = params.dir ?? 'asc'
  const orderDir = dir === 'desc' ? 'desc' : 'asc'
  const page = Math.max(1, Number(params.page ?? '1') || 1)
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize ?? '25') || 25))

  const { datasets, total, pageCount } = await getDatasets({ search, sort, dir: orderDir, page, pageSize })

  const currentPage = Math.min(page, pageCount)

  const sortUrl = (column: string) => {
    const nextDir = sort === column && orderDir === 'asc' ? 'desc' : 'asc'
    return "?" + queryString(params, { sort: column, dir: nextDir })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Datasets</h1>
          <p className="text-sm text-text-muted">{total} datasets</p>
        </div>
        <div className="flex flex-col md:flex-row gap-3">
          <DatasetSearchBar className="w-full md:w-80" />
          <div className="flex gap-2">
            <Link href="/datasets/new" className="px-3 py-2 text-sm rounded-md border border-border text-text hover:bg-surface-2">
              Create dataset
            </Link>
            <Link href="/datasets/new" className="px-3 py-2 text-sm rounded-md bg-accent text-white hover:bg-accent-hover">
              Import dataset
            </Link>
          </div>
        </div>
      </div>

      {datasets.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <p className="text-sm text-text-muted">No datasets found.</p>
            <div className="flex justify-center gap-3 mt-6">
              <Link href="/datasets/new" className="px-3 py-2 text-sm rounded-md border border-border text-text hover:bg-surface-2">
                Create dataset
              </Link>
              <Link href="/datasets/new" className="px-3 py-2 text-sm rounded-md bg-accent text-white hover:bg-accent-hover">
                Import dataset
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortableHead active={sort === "name"} direction={orderDir} href={sortUrl("name")}>
                      Name
                    </SortableHead>
                    <SortableHead active={sort === "category"} direction={orderDir} href={sortUrl("category")}>
                      Category
                    </SortableHead>
                    <TableHead className="text-right">Samples</TableHead>
                    <TableHead className="text-right">Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {datasets.map((dataset) => (
                    <TableRow key={dataset.id}>
                      <TableCell>
                        <Link href={"/datasets/" + dataset.id} className="text-text hover:text-accent">
                          {dataset.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        {dataset.category ? (
                          <Badge variant="default">{dataset.category}</Badge>
                        ) : (
                          <span className="text-text-muted">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">{countFormat.format(dataset._count.samples)}</TableCell>
                      <TableCell className="text-right text-text-muted">
                        {formatDistanceToNow(new Date(dataset.createdAt), { addSuffix: true })}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link href={"/api/datasets/" + dataset.id + "/export"} className="text-xs underline text-text-muted">
                          Export
                        </Link>
                        <DeleteDatasetButton id={dataset.id} name={dataset.name} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardHeader>
          </Card>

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
        </>
      )}
    </div>
  )
}
