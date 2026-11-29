import Link from 'next/link'
import { cn } from '@/lib/cn'

export interface SortableHeadProps extends React.HTMLAttributes<HTMLTableCellElement> {
  active?: boolean
  direction?: 'asc' | 'desc'
  href?: string
  children: React.ReactNode
  className?: string
}

export function Table({ className, ...props }: React.HTMLAttributes<HTMLTableElement>) {
  return <table className={cn('w-full text-sm text-left border-collapse', className)} {...props} />
}

export function TableHeader({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn(className)} {...props} />
}

export function TableBody({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn(className)} {...props} />
}

export function TableRow({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn('border-b border-border last:border-b-0', className)} {...props} />
}

export function TableHead({ className, ...props }: React.HTMLAttributes<HTMLTableCellElement>) {
  return <th className={cn('text-xs font-medium text-text-muted uppercase tracking-wider px-4 py-3', className)} {...props} />
}

export function TableCell({ className, ...props }: React.HTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn('p-4 align-middle border-t border-border text-text', className)} {...props} />
}

export function SortableHead({ active = false, direction = 'asc', href, children, className, ...props }: SortableHeadProps) {
  return (
    <TableHead
      className={cn('select-none hover:bg-surface-2', active && 'bg-surface-2', className)}
      {...props}
    >
      <div className="flex items-center gap-1">
        {href ? (
          <Link href={href} className="text-text hover:text-accent">
            {children}
          </Link>
        ) : (
          children
        )}
        {active ? (direction === 'asc' ? ' ^' : ' v') : null}
      </div>
    </TableHead>
  )
}
