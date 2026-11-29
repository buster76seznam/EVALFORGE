'use client'

import { useEffect, useState, FormEvent } from 'react'
import Link from 'next/link'
import { apiFetch, Dataset, DatasetsResponse } from '@/lib/api-client'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/cn'

interface DatasetStepProps {
  onNext: (data: { datasetId: string }) => void
  disabled?: boolean
}

export function DatasetStep({ onNext, disabled }: DatasetStepProps) {
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedDatasetId, setSelectedDatasetId] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchDatasets() {
      try {
        setLoading(true)
        const response = await apiFetch<DatasetsResponse>('/api/datasets')
        setDatasets(response.datasets)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch datasets')
      } finally {
        setLoading(false)
      }
    }
    fetchDatasets()
  }, [])

  const selectedDataset = datasets.find((d) => d.id === selectedDatasetId)

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitError(null)
    if (!selectedDatasetId) {
      setSubmitError('Please select a dataset')
      return
    }
    onNext({ datasetId: selectedDatasetId })
  }

  return (
    <Card className='w-full max-w-3xl'>
      <CardHeader>
        <CardTitle>Select Dataset</CardTitle>
        <p className='text-sm text-text-muted mt-1'>
          Choose a dataset to evaluate against. The evaluation will run on all samples in the dataset.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit}>
          {error && (
            <div className='mb-4 p-3 bg-danger/10 border border-danger/20 rounded-md text-sm text-danger'>
              {error}
            </div>
          )}
          {submitError && (
            <div className='mb-4 p-3 bg-danger/10 border border-danger/20 rounded-md text-sm text-danger'>
              {submitError}
            </div>
          )}

          {loading ? (
            <div className='flex items-center justify-center py-8'>
              <div className='animate-spin rounded-full h-8 w-8 border-b-2 border-accent'></div>
              <span className='ml-3 text-text-muted'>Loading datasets...</span>
            </div>
          ) : datasets.length === 0 ? (
            <div className='text-center py-8 text-text-muted'>
              No datasets found. <Link href="/datasets/new" className='text-accent underline'>Create one first</Link>.
            </div>
          ) : (
            <div className='space-y-3'>
              {datasets.map((dataset) => (
                <label
                  key={dataset.id}
                  className={cn(
                    'relative flex items-center p-4 border-2 rounded-lg cursor-pointer transition-colors',
                    selectedDatasetId === dataset.id
                      ? 'border-accent bg-accent/5'
                      : 'border-border hover:border-accent/50 hover:bg-surface-2'
                  )}
                >
                  <input
                    type='radio'
                    name='datasetId'
                    value={dataset.id}
                    checked={selectedDatasetId === dataset.id}
                    onChange={() => setSelectedDatasetId(dataset.id)}
                    className='sr-only'
                  />
                  <div className='flex-1'>
                    <div className='flex items-center gap-2'>
                      <span className='font-medium text-text'>{dataset.name}</span>
                      <Badge variant='default'>{dataset.category}</Badge>
                    </div>
                    <p className='text-sm text-text-muted mt-1'>{dataset.description || 'No description'}</p>
                    <div className='flex items-center gap-4 mt-2 text-xs text-text-muted'>
                      <span>{dataset._count?.samples ?? 0} samples</span>
                      <span>{dataset._count?.runs ?? 0} runs</span>
                    </div>
                  </div>
                  {selectedDatasetId === dataset.id && (
                    <div className='absolute top-2 right-2 w-5 h-5 rounded-full bg-accent flex items-center justify-center text-white text-xs'>
                      Check
                    </div>
                  )}
                </label>
              ))}
            </div>
          )}

          {selectedDataset && (
            <div className='mt-6 p-4 bg-surface-2 border border-border rounded-lg'>
              <p className='text-sm font-medium text-text'>Selected: {selectedDataset.name}</p>
              <p className='text-xs text-text-muted mt-1'>{selectedDataset.description}</p>
            </div>
          )}

          <div className='mt-6 flex justify-end'>
            <Button
              type='submit'
              disabled={disabled || loading || datasets.length === 0 || !selectedDatasetId}
            >
              Next: Metrics
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
