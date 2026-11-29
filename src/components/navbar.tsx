'use client'
import Link from 'next/link'
import { useState } from 'react'
import { ThemeToggle } from '@/components/providers/theme-provider'
import { Button } from '@/components/ui/button'
import { Sidebar } from '@/components/sidebar'

const links = [
  { href: '/', label: 'Overview' },
  { href: '/datasets', label: 'Datasets' },
  { href: '/evaluations', label: 'Evaluations' },
  { href: '/compare', label: 'Compare' },
  { href: '/settings', label: 'Settings' },
]

export function Navbar() {
  const [open, setOpen] = useState(false)
  return (
    <header className="sticky top-0 z-40 bg-surface-2 border-b border-border">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-bold text-text">EvalForge</Link>
          <nav className="hidden md:flex gap-4">
            {links.map((l) => <Link key={l.href} href={l.href} className="text-sm text-text-muted hover:text-text">{l.label}</Link>)}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" size="sm" className="md:hidden" onClick={() => setOpen(!open)} aria-label="menu">
            {open ? '?' : '?'}
          </Button>
        </div>
      </div>
      {open && <Sidebar mobile onNavigate={() => setOpen(false)} />}
    </header>
  )
}
