import { cn } from '@/lib/cn'
interface Props { variant?: 'default' | 'accent' | 'success' | 'warning' | 'danger'; children: React.ReactNode; className?: string }
export function Badge({ variant = 'default', className, children }: Props) {
  const v = { default: 'bg-surface-2 text-text-muted', accent: 'bg-accent/20 text-accent', success: 'bg-success/20 text-success', warning: 'bg-warning/20 text-warning', danger: 'bg-danger/20 text-danger' }[variant]
  return <span className={cn('inline-flex items-center px-2 py-0.5 text-xs rounded-md', v, className)}>{children}</span>
}
