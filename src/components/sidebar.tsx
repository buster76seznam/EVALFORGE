'use client'
import Link from 'next/link'
import { cn } from '@/lib/cn'

const links = [
  { href: '/', label: 'Overview' },
  { href: '/datasets', label: 'Datasets' },
  { href: '/evaluations', label: 'Evaluations' },
  { href: '/compare', label: 'Compare' },
  { href: '/settings', label: 'Settings' },
]

export function Sidebar({ mobile = false, onNavigate, className }: { mobile?: boolean; onNavigate?: () => void; className?: string }) {
  return (
    <aside className={cn(mobile ? 'fixed inset-0 z-50 bg-black/60' : 'hidden md:block w-56', className)}>
      <div className={cn(mobile ? 'bg-surface w-64 h-full p-4' : 'p-4')}>
        <nav className="flex flex-col gap-2">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={onNavigate} className="text-sm text-text-muted hover:text-text px-2 py-1 rounded-md hover:bg-surface-2">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </aside>
  )
}