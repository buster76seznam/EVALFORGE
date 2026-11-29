'use client'
import { useState, useCallback } from 'react'

export type ToastVariant = 'default' | 'destructive'
export interface Toast { id: string; title?: string; description?: string; variant?: ToastVariant }
let listeners: ((t: Toast[]) => void)[] = []
let toasts: Toast[] = []
function emit() { listeners.forEach((l) => l([...toasts])) }
export function toast(opts: Omit<Toast, 'id'>) {
  const id = Math.random().toString(36).slice(2)
  toasts = [...toasts, { id, ...opts }]
  emit()
  setTimeout(() => { toasts = toasts.filter((t) => t.id !== id); emit() }, 4000)
}
export function useToast() {
  const [state, setState] = useState<Toast[]>(toasts)
  const subscribe = useCallback(() => {
    listeners.push(setState)
    return () => { listeners = listeners.filter((l) => l !== setState) }
  }, [])
  useState(() => { subscribe() })
  return { toasts: state, toast }
}