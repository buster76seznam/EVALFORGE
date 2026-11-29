'use client'

import { useState } from 'react'
import { format } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'

export interface SampleView {
  id: string
  externalId: string
  prompt: string
  expectedAnswer: string
  actualAnswer: string
  modelName: string
  metadata: string
  createdAt: string
}

export function SampleDetailDialog({ sample }: { sample: SampleView }) {
  const [open, setOpen] = useState(false)
  let metadata: unknown = {}
  try {
    metadata = sample.metadata ? JSON.parse(sample.metadata) : {}
  } catch {
    metadata = { __parse_error__: 'metadata is not valid JSON' }
  }

  return (
    <Dialog>
      <DialogTrigger>
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
          View detail
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl p-6">
        <div className="flex justify-between items-start mb-4">
          <h3 className="text-base font-semibold text-text">Sample detail</h3>
          <Button size="sm" onClick={() => setOpen(false)}>Close</Button>
        </div>
        <div className="space-y-4">
          <div>
            <p className="text-xs text-text-muted uppercase">External ID</p>
            <p className="text-text">{sample.externalId}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted uppercase">Model</p>
            <p className="text-text">{sample.modelName}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted uppercase">Created</p>
            <p className="text-text text-text-muted">{format(new Date(sample.createdAt), 'MMM d, yyyy HH:mm:ss')}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted uppercase">Prompt</p>
            <p className="text-text whitespace-pre-wrap break-words">{sample.prompt}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted uppercase">Expected Answer</p>
            <p className="text-text whitespace-pre-wrap break-words">{sample.expectedAnswer}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted uppercase">Actual Answer</p>
            <p className="text-text whitespace-pre-wrap break-words">{sample.actualAnswer}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted uppercase">Metadata</p>
            <pre className="bg-surface-2 border border-border rounded p-3 text-xs text-text-muted overflow-auto">{JSON.stringify(metadata, null, 2)}</pre>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
