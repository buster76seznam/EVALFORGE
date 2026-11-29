'use client'

import { useContext, useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import { useToast } from '@/components/ui/use-toast'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTrigger, Ctx } from '@/components/ui/dialog'

interface ImportResult {
  imported: number
  errors: { row: number; field: string | null; message: string }[]
  totalRows: number
}

function CloseButton({ disabled }: { disabled: boolean }) {
  const ctx = useContext(Ctx)!
  return <Button type="button" size="sm" onClick={() => ctx.setOpen(false)} disabled={disabled}>
    Cancel
  </Button>
}

export function DatasetImportDialog({ datasetId }: { datasetId: string }) {
  const [format, setFormat] = useState<'csv' | 'json'>('json')
  const [content, setContent] = useState('')
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const { toast } = useToast()

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault()
    setImporting(true)
    setResult(null)
    try {
      const res = await apiFetch<ImportResult>(
        `/api/datasets/${datasetId}/import`,
        { method: 'POST', body: JSON.stringify({ content, format }) }
      )
      setResult(res)
      toast({ title: 'Import complete', description: `Imported ${res.imported} of ${res.totalRows} samples.` })
    } catch (err: any) {
      toast({ title: 'Import failed', description: err?.message ?? 'Unknown error', variant: 'destructive' })
    } finally {
      setImporting(false)
    }
  }

  return (
    <Dialog>
      <DialogTrigger>
        <Button variant="outline" size="sm" onClick={() => setResult(null)}>
          Import samples
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <h3 className="text-base font-semibold text-text mb-4">Import samples</h3>
        <form onSubmit={handleImport} className="space-y-3">
          <div className="flex gap-4">
            <label className="text-sm text-text-muted flex items-center gap-2 cursor-pointer select-none">
              <input type="radio" checked={format === 'json'} onChange={() => setFormat('json')} /> JSON
            </label>
            <label className="text-sm text-text-muted flex items-center gap-2 cursor-pointer select-none">
              <input type="radio" checked={format === 'csv'} onChange={() => setFormat('csv')} /> CSV
            </label>
          </div>
          <textarea
            className="bg-surface-2 border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={8}
            placeholder="Paste JSON array or CSV content here…"
          />
          {result && (
            <div className="p-3 rounded-md border border-border bg-surface-2">
              <p className="text-sm text-text">{result.imported} imported of {result.totalRows} row(s).</p>
              {result.errors.length > 0 && (
                <>
                  <p className="text-sm text-destructive font-medium mt-2">{result.errors.length} error(s):</p>
                  <ul className="text-xs text-text-muted mt-1 list-disc list-inside space-y-1">
                    {result.errors.slice(0, 10).map((e) => (
                      <li key={e.row}>{`row ${e.row}: ${e.message}`}</li>
                    ))}
                  </ul>
                  {result.errors.length > 10 && <p className="text-xs text-text-muted mt-1">…and {result.errors.length - 10} more</p>}
                </>
              )}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <CloseButton disabled={importing} />
            <Button type="submit" size="sm" disabled={importing}>
              {importing ? 'Importing…' : 'Import'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
