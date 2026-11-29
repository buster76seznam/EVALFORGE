'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { apiFetch } from '@/lib/api-client'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { toast } from '@/components/ui/use-toast'
import { cn } from '@/lib/cn'
import type { EvaluationConfig } from '@/domain/types'

interface ExecuteStepProps {
  name: string
  datasetId: string
  config: EvaluationConfig
  onBack: () => void
  disabled?: boolean
}

export function ExecuteStep({ name, datasetId, config, onBack, disabled }: ExecuteStepProps) {
  const router = useRouter()
  const [executing, setExecuting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [runId, setRunId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleExecute = async () => {
    setExecuting(true)
    setError(null)
    setProgress(0)

    try {
      const response = await apiFetch<{ run: { id: string } }>('/api/runs', {
        method: 'POST',
        body: JSON.stringify({ name, datasetId, config }),
      })

      setRunId(response.run.id)
      setProgress(100)

      toast({ title: 'Evaluation completed', description: 'Redirecting to results...', variant: 'default' })
      router.push('/evaluations/' + response.run.id)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Evaluation failed'
      setError(message)
      toast({ title: 'Evaluation failed', description: message, variant: 'destructive' })
    } finally {
      setExecuting(false)
    }
  }

  if (runId) {
    return (
      <Card className='w-full max-w-3xl'>
        <CardHeader>
          <CardTitle>Evaluation Complete</CardTitle>
        </CardHeader>
        <CardContent className='text-center py-8'>
          <div className='w-16 h-16 bg-success/10 rounded-full flex items-center justify-center mx-auto mb-4'>
            <svg className='w-8 h-8 text-success' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
              <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M5 13l4 4L19 7' />
            </svg>
          </div>
          <p className='text-lg font-medium text-text'>Evaluation completed successfully!</p>
          <p className='text-sm text-text-muted mt-2'>Redirecting to results...</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className='w-full max-w-3xl'>
      <CardHeader>
        <CardTitle>Execute Evaluation</CardTitle>
        <p className='text-sm text-text-muted mt-1'>
          Ready to run the evaluation. This will evaluate all samples in the dataset against your configured metrics.
        </p>
      </CardHeader>
      <CardContent className='space-y-6'>
        <div className='p-4 bg-surface-2 border border-border rounded-lg'>
          <h4 className='font-medium text-text mb-3'>Execution Summary</h4>
          <dl className='space-y-2 text-sm'>
            <div className='flex justify-between'>
              <dt className='text-text-muted'>Evaluation Name</dt>
              <dd className='font-medium text-text'>{name || 'Untitled Evaluation'}</dd>
            </div>
            <div className='flex justify-between'>
              <dt className='text-text-muted'>Dataset</dt>
              <dd className='font-medium text-text'>{datasetId}</dd>
            </div>
            <div className='flex justify-between'>
              <dt className='text-text-muted'>Metrics</dt>
              <dd className='font-medium text-text'>{config.metrics.length}</dd>
            </div>
            <div className='flex justify-between'>
              <dt className='text-text-muted'>Overall Threshold</dt>
              <dd className='font-medium text-text'>{(config.overallThreshold * 100).toFixed(0)}%</dd>
            </div>
          </dl>
        </div>

        {error && (
          <div className='p-4 bg-danger/10 border border-danger/20 rounded-lg text-danger'>
            <p className='font-medium'>Error: {error}</p>
            <p className='text-sm mt-1'>Please check your configuration and try again.</p>
          </div>
        )}

        {executing && (
          <div className='space-y-4'>
            <div>
              <div className='flex justify-between text-sm mb-2'>
                <span className='text-text-muted'>Progress</span>
                <span className='font-medium text-text'>{progress}%</span>
              </div>
              <div className='h-2 bg-border rounded-full overflow-hidden'>
                <div
                  className='h-full bg-accent transition-all duration-300'
                  style={{ width: progress + '%' }}
                />
              </div>
            </div>
            <p className='text-sm text-text-muted text-center'>
              Evaluating samples... This may take a moment.
            </p>
          </div>
        )}

        <div className='flex justify-between pt-4 border-t border-border'>
          <Button type='button' variant='outline' onClick={onBack} disabled={disabled || executing}>
            Back
          </Button>
          <Button
            type='button'
            onClick={handleExecute}
            disabled={disabled || executing}
            className='bg-accent text-white hover:bg-accent-hover'
          >
            {executing ? 'Executing...' : 'Execute Evaluation'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

