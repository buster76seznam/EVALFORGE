import { cn } from '@/lib/cn'
import { Card, CardHeader, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export interface StatCardProps {
  title: string
  value: React.ReactNode
  subtitle?: string
  trend?: { direction: 'up' | 'down' | 'neutral'; label: string }
}

export function StatCard({ title, value, subtitle, trend }: StatCardProps) {
  const trendVariant = trend?.direction === 'up' ? 'success' : trend?.direction === 'down' ? 'danger' : 'default'
  const trendIcon = trend?.direction === 'up' ? '^' : trend?.direction === 'down' ? 'v' : '-'

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm text-text-muted">{title}</p>
          {trend && (
            <Badge variant={trendVariant} className="text-xs">
              {trendIcon} {trend.label}
            </Badge>
          )}
        </div>
        <div className="text-2xl font-semibold text-text tracking-tight">{value}</div>
      </CardHeader>
      {subtitle && (
        <CardContent className="pt-0">
          <p className="text-sm text-text-muted">{subtitle}</p>
        </CardContent>
      )}
    </Card>
  )
}