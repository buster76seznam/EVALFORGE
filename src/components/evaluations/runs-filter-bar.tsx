'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Input } from '@/components/ui/input'

interface RunsFilterBarProps {
  datasetId?: string | null
  status?: string | null
  search?: string | null
  sort?: string | null
  dir?: string | null
  page?: string | null
  pageSize?: string | null
}

export function RunsFilterBar({
  datasetId,
  status,
  search,
  sort,
  dir,
  page,
  pageSize,
}: RunsFilterBarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const initialSearch = useRef(search ?? '')
  const [value, setValue] = useState(search ?? '')

  const navigate = useCallback(
    (nextSearch: string | null, nextStatus: string | null) => {
      const params = new URLSearchParams(searchParams.toString())
      if (nextSearch) {
        params.set('search', nextSearch)
      } else {
        params.delete('search')
      }
      if (nextStatus) {
        params.set('status', nextStatus)
      } else {
        params.delete('status')
      }
      params.set('page', '1')
      router.replace(`${pathname}?${params.toString()}`)
      router.refresh()
    },
    [pathname, router, searchParams],
  )

  useEffect(() => {
    if (value === initialSearch.current) return
    const timer = setTimeout(() => {
      initialSearch.current = value
      const currentStatus = searchParams.get('status') || null
      navigate(value || null, currentStatus)
    }, 300)
    return () => clearTimeout(timer)
  }, [value, searchParams, navigate])

  const handleStatusChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const currentSearch = searchParams.get('search') || null
    navigate(currentSearch, event.target.value === 'all' ? null : event.target.value)
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
        <Input
          placeholder="Search runs"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              initialSearch.current = value
              const currentStatus = searchParams.get('status') || null
              navigate(value || null, currentStatus)
            }
          }}
        />
        <select
          value={status ?? 'all'}
          onChange={handleStatusChange}
          className="bg-surface-2 border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
        >
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </select>
      </div>
    </div>
  )
}
