'use client'

import { useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import { useRouter } from 'next/navigation'
import { toast } from '@/components/ui/use-toast'
import { Button } from '@/components/ui/button'

export function DeleteDatasetButton({ id, name }: { id: string; name: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await apiFetch(`/api/datasets/${id}`, { method: 'DELETE' })
      toast({ title: 'Dataset deleted', description: '{name} was deleted.' })
      router.refresh()
    } catch (err: any) {
      toast({ title: 'Delete failed', description: err?.message ?? 'Unknown error', variant: 'destructive' })
    } finally {
      setDeleting(false)
      setOpen(false)
    }
  }

  return (
    <div className="relative inline-block">
      <Button variant="danger" size="sm" onClick={() => setOpen(true)} disabled={deleting}>
        {deleting ? 'Deleting...' : 'Delete'}
      </Button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="relative bg-surface border border-border rounded-lg p-6 w-full max-w-md shadow-lg">
            <h3 className="text-base font-semibold text-text mb-2">Delete dataset?</h3>
            <p className="text-sm text-text-muted mb-6">&apos;{name}&apos; will be permanently deleted. This cannot be undone.</p>
            <div className="flex justify-end gap-2">
              <Button size="sm" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}