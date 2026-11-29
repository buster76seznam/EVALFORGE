'use client'
import { createContext, useContext, useState, ReactNode } from 'react'
import { cn } from '@/lib/cn'

export const Ctx = createContext<{ open: boolean; setOpen: (v: boolean) => void } | null>(null)
export function Dialog({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return <Ctx.Provider value={{ open, setOpen }}>{children}</Ctx.Provider>
}
export function DialogTrigger({ children, asChild }: { children: ReactNode; asChild?: boolean }) {
  const ctx = useContext(Ctx)!
  return <span onClick={() => ctx.setOpen(true)}>{children}</span>
}
export function DialogContent({ children, className }: { children: ReactNode; className?: string }) {
  const ctx = useContext(Ctx)!
  if (!ctx.open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={() => ctx.setOpen(false)} />
      <div className={cn('relative bg-surface border border-border rounded-lg p-6 w-full max-w-md', className)} role="dialog" aria-modal="true">
        {children}
      </div>
    </div>
  )
}
