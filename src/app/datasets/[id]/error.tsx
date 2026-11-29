'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export default function DatasetDetailError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text">Dataset</h1>
        <Link href="/datasets" className="px-3 py-2 text-sm rounded-md border border-border text-text hover:bg-surface-2">
          Back to datasets
        </Link>
      </div>
      <Card>
        <CardContent>
          <h2 className="text-base font-semibold text-text">Something went wrong</h2>
          <p className="text-sm text-text-muted">{error.message}</p>
          <Button onClick={reset}>Try again</Button>
        </CardContent>
      </Card>
    </div>
  )
}
