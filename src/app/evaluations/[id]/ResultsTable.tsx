'use client'

import { useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import { format, formatDistanceToNow } from 'date-fns'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const countFormat = new Intl.NumberFormat('en-US')
const percentFormat = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })
const scoreFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function truncate(value: string, length = 100): string {
  return value.length > length ? value.slice(0, length) + '...' : value
}

function formatMetricKind(kind: string): string {
  return kind
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, str => str.toUpperCase())
    .trim()
}

interface ResultsTableProps {
  runId: string
  initialPage: number
  initialPageSize: number
  initialPassed: boolean | undefined
  total: number
  metricKinds: string[]
}

export default function ResultsTable({
  runId,
  initialPage,
  initialPageSize,
  initialPassed,
  total,
  metricKinds,
}: ResultsTableProps) {
  const [page, setPage] = useState(initialPage)
  const [pageSize, setPageSize] = useState(initialPageSize)
  const [passed, setPassed] = useState<boolean | undefined>(initialPassed)
  const [results, setResults] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchResults = async () => {
    setLoading(true)
    setError(null)
    try {
      const url = '/api/runs/' + runId + '/results?page=' + page + '&pageSize=' + pageSize + (passed !== undefined ? '&passed=' + passed : '')
      const data = await apiFetch<any>(url)
      setResults(data.results)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const [prevParams, setPrevParams] = useState<string>('')
  const currentParams = page + '|' + pageSize + '|' + (passed ?? '')
  if (currentParams !== prevParams) {
    setPrevParams(currentParams)
    fetchResults()
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const currentPage = Math.min(page, pageCount)

  const handlePageChange = (newPage: number) => {
    setPage(Math.max(1, Math.min(newPage, pageCount)))
  }

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(Math.min(100, Math.max(1, newSize)))
    setPage(1)
  }

  const handlePassedToggle = (value: boolean | undefined) => {
    setPassed(value)
    setPage(1)
  }

  if (error) {
    return (
      <Card className='border-danger'>
        <CardContent className='py-4'>
          <p className='text-sm text-danger'>Error loading results: {error}</p>
          <Button onClick={fetchResults} variant='outline' size='sm' className='mt-2'>
            Retry
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className='flex flex-col md:flex-row md:items-center md:justify-between gap-4'>
          <CardTitle>Sample Results ({countFormat.format(total)})</CardTitle>
          <div className='flex items-center gap-4'>
            <label className='flex items-center gap-2 text-sm'>
              <input
                type='checkbox'
                checked={passed === false}
                onChange={(e) => handlePassedToggle(e.target.checked ? false : undefined)}
              />
              Filter failed samples
            </label>
            <select
              value={pageSize}
              onChange={(e) => handlePageSizeChange(Number(e.target.value))}
              className='px-2 py-1 text-sm border border-border rounded'
            >
              <option value='10'>10 per page</option>
              <option value='20'>20 per page</option>
              <option value='50'>50 per page</option>
              <option value='100'>100 per page</option>
            </select>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className='flex justify-center py-8'>
            <div className='h-6 w-6 animate-spin rounded-full border-2 border-accent border-t-transparent' />
          </div>
        ) : results.length === 0 ? (
          <div className='text-center py-8 text-text-muted'>
            No results found.
          </div>
        ) : (
          <>
            <div className='overflow-x-auto'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>External ID</TableHead>
                    <TableHead>Prompt</TableHead>
                    <TableHead className='text-right'>Overall Score</TableHead>
                    <TableHead className='text-center'>Passed</TableHead>
                    <TableHead>Failure Reasons</TableHead>
                    {metricKinds.map((kind) => (
                      <TableHead key={kind} className='text-right'>
                        {formatMetricKind(kind)}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((result) => (
                    <TableRow key={result.id}>
                      <TableCell className='text-text-muted'>{result.sample.externalId}</TableCell>
                      <TableCell className='max-w-[300px] truncate'>{truncate(result.sample.prompt)}</TableCell>
                      <TableCell className='text-right font-mono'>{scoreFormat.format(result.overallScore)}</TableCell>
                      <TableCell className='text-center'>
                        <Badge variant={result.passed ? 'success' : 'danger'}>
                          {result.passed ? 'Pass' : 'Fail'}
                        </Badge>
                      </TableCell>
                      <TableCell className='text-text-muted max-w-[200px] truncate'>
                        {result.failureReasons.join(', ') || '—'}
                      </TableCell>
                      {metricKinds.map((kind) => (
                        <TableCell key={kind} className='text-right font-mono'>
                          {result.metricScores[kind] !== undefined
                            ? scoreFormat.format(result.metricScores[kind])
                            : '—'}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {pageCount > 1 && (
              <div className='flex items-center justify-between text-sm text-text-muted mt-4'>
                <p>
                  Showing {countFormat.format(((currentPage - 1) * pageSize) + 1)} to {countFormat.format(Math.min(currentPage * pageSize, total))} of {countFormat.format(total)}
                </p>
                <div className='flex gap-2'>
                  <Button
                    variant='outline'
                    size='sm'
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage <= 1}
                  >
                    Prev
                  </Button>
                  <Button
                    variant='outline'
                    size='sm'
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage >= pageCount}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
