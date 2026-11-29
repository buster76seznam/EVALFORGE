'use client'
import { useToast } from './use-toast'
import { cn } from '@/lib/cn'
export function Toaster() {
  const { toasts } = useToast()
  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className={cn('bg-surface border border-border rounded-md p-4 shadow-md min-w-[240px]', t.variant === 'destructive' && 'border-danger')}>
          {t.title && <div className="font-semibold text-text">{t.title}</div>}
          {t.description && <div className="text-sm text-text-muted">{t.description}</div>}
        </div>
      ))}
    </div>
  )
}