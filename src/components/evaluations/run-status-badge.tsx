'use client'

import { Badge } from '@/components/ui/badge'

interface RunStatusBadgeProps {
  status: string
  className?: string
}

const variantByStatus: Record<string, 'default' | 'accent' | 'success' | 'warning' | 'danger'> = {
  pending: 'warning',
  completed: 'success',
  failed: 'danger',
}

export function RunStatusBadge({ status, className }: RunStatusBadgeProps) {
  return (
    <Badge variant={variantByStatus[status] ?? 'default'} className={className}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  )
}
