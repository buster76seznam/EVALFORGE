'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Input } from '@/components/ui/input'

export function DatasetSearchBar({ className }: { className?: string } = {}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const initialSearch = useRef(searchParams.get('search') ?? '')
  const [value, setValue] = useState(initialSearch.current)

  useEffect(() => {
    if (value === initialSearch.current) return
    const timer = setTimeout(() => {
      initialSearch.current = value
      const params = new URLSearchParams(searchParams.toString())
      if (value) {
        params.set('search', value)
      } else {
        params.delete('search')
      }
      params.set('page', '1')
      router.replace(`${pathname}?${params.toString()}`)
    }, 300)
    return () => clearTimeout(timer)
  }, [value, pathname, router, searchParams])

  const navigateNow = () => {
    initialSearch.current = value
    const params = new URLSearchParams(searchParams.toString())
    if (value) {
      params.set('search', value)
    } else {
      params.delete('search')
    }
    params.set('page', '1')
    router.replace(`${pathname}?${params.toString()}`)
  }

  return (
    <Input
      placeholder="Search datasets"
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={(event) => { if (event.key === 'Enter') navigateNow() }}
      className={className}
    />
  )
}