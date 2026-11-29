'use client'

import { useState, useCallback, FormEvent } from 'react'
import type { MetricId } from '@/domain/types'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/cn'

interface WeightsStepProps {
  selectedMetrics: MetricId[]
  onNext: (data: { weights: Record<MetricId, number>; overallThreshold: number }) => void
  onBack: () => void
  disabled?: boolean
}

const allMetricIds: MetricId[] = ['exactMatch', 'tokenF1', 'requiredKeywords', 'maxLength', 'jsonValidity']

export function WeightsStep({ selectedMetrics, onNext, onBack, disabled }: WeightsStepProps) {
  const initialWeights: Record<MetricId, number> = {
    exactMatch: 0,
    tokenF1: 0,
    requiredKeywords: 0,
    maxLength: 0,
    jsonValidity: 0,
  }
  if (selectedMetrics.length > 0) {
    const share = 1 / selectedMetrics.length
    for (const metric of selectedMetrics) {
      initialWeights[metric] = share
    }
  }

  const [weights, setWeights] = useState<Record<MetricId, number>>(initialWeights)
  const [overallThreshold, setOverallThreshold] = useState(0.7)
  const [submitErrors, setSubmitErrors] = useState<string[]>([])

  const weightSum = selectedMetrics.reduce((sum, metric) => sum + (weights[metric] ?? 0), 0)
  const isSumValid = Math.abs(weightSum - 1) < 1e-9

  const handleWeightChange = useCallback((metric: MetricId, value: string) => {
    const v = Math.min(1, Math.max(0, parseFloat(value) || 0))
    setWeights((prev) => ({ ...prev, [metric]: v }))
  }, [])

  const validate = useCallback((): string[] => {
    const errors: string[] = []
    for (const metric of selectedMetrics) {
      const v = weights[metric]
      if (typeof v !== 'number' || Number.isNaN(v) || v < 0 || v > 1) {
        errors.push(`${metric}: weight must be between 0 and 1`)
      }
    }
    if (!isSumValid) {
      errors.push('Weights must sum to exactly 1.0')
    }
    const t = overallThreshold
    if (typeof t !== 'number' || Number.isNaN(t) || t < 0 || t > 1) {
      errors.push('Overall threshold must be between 0 and 1')
    }
    return errors
  }, [selectedMetrics, weights, overallThreshold, isSumValid])

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const errors = validate()
    if (errors.length > 0) {
      setSubmitErrors(errors)
      return
    }
    setSubmitErrors([])
    onNext({ weights, overallThreshold })
  }

  return (
    <Card className='w-full max-w-3xl'>
      <CardHeader>
        <CardTitle>Configure Metric Weights</CardTitle>
        <p className='text-sm text-text-muted mt-1'>
          Assign weights to each selected metric. The weights must sum to 1.0. The overall threshold determines the minimum weighted score to pass.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit}>
          <div className='space-y-4 mb-6'>
            {selectedMetrics.map((metric) => {
              const value = weights[metric] ?? 0
              return (
                <div key={metric} className='flex items-center gap-4 p-3 bg-surface-2 border border-border rounded-lg'>
                  <div className='w-32 flex-shrink-0'>
                    <Badge variant='accent' className='text-xs'>{metric}</Badge>
                  </div>
                  <div className='flex-1'>
                    <input
                      type='range'
                      min={0}
                      max={1}
                      step={0.01}
                      value={value}
                      onChange={(e) => handleWeightChange(metric, e.target.value)}
                      disabled={disabled}
                      className='w-full h-2 bg-border rounded-lg appearance-none accent-accent'
                    />
                  </div>
                  <div className='w-16 text-right'>
                    <Input
                      type='number'
                      value={value}
                      onChange={(e) => handleWeightChange(metric, e.target.value)}
                      step={0.01}
                      min={0}
                      max={1}
                      className='w-full text-right'
                      disabled={disabled}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <div className={cn('mb-6 p-4 rounded-lg', isSumValid ? 'bg-success/10 border border-success/20' : 'bg-warning/10 border border-warning/20')}>
            <div className='flex items-center justify-between'>
              <span className='font-medium text-text'>Weight Sum</span>
              <span className={cn('font-mono text-lg', isSumValid ? 'text-success' : 'text-warning')}>
                {weightSum.toFixed(4)}
              </span>
            </div>
            <div className='mt-2 h-2 bg-border rounded-full overflow-hidden'>
              <div
                className={cn('h-full transition-all', isSumValid ? 'bg-success' : 'bg-warning')}
                style={{ width: Math.min(weightSum, 1) * 100 + '%' }}
              />
            </div>
            {!isSumValid && (
              <p className='text-sm text-warning mt-2'>Weights must sum to exactly 1.0</p>
            )}
          </div>

          <div className='mb-6'>
            <label className='block text-sm font-medium text-text mb-2'>Overall Threshold (0-1)</label>
            <div className='flex items-center gap-4'>
              <input
                type='range'
                min={0}
                max={1}
                step={0.01}
                value={overallThreshold}
                onChange={(e) => setOverallThreshold(Math.min(1, Math.max(0, parseFloat(e.target.value) || 0)))}
                disabled={disabled}
                className='flex-1 h-2 bg-border rounded-lg appearance-none accent-accent'
              />
              <Input
                type='number'
                value={overallThreshold}
                onChange={(e) => setOverallThreshold(Math.min(1, Math.max(0, parseFloat(e.target.value) || 0)))}
                step={0.01}
                min={0}
                max={1}
                className='w-20 text-right'
                disabled={disabled}
              />
              <span className='text-sm text-text-muted'>{(overallThreshold * 100).toFixed(0)}%</span>
            </div>
          </div>

          {submitErrors.length > 0 && (
            <div className='mb-4 p-3 bg-danger/10 border border-danger/20 rounded-md text-sm text-danger'>
              {submitErrors.map((err, i) => (
                <div key={i}>{err}</div>
              ))}
            </div>
          )}

          <div className='flex justify-between'>
            <Button type='button' variant='outline' onClick={onBack} disabled={disabled}>
              Back
            </Button>
            <Button type='submit' disabled={disabled || !isSumValid}>
              Next: Review
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
