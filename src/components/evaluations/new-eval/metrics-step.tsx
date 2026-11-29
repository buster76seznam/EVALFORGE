'use client'

import { useState, useCallback, FormEvent } from 'react'
import type { MetricId, MetricConfig, ExactMatchConfig, TokenF1Config, RequiredKeywordsConfig, MaxLengthConfig, JsonValidityConfig } from '@/domain/types'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/cn'

const METRIC_KINDS: { id: MetricId; label: string; description: string }[] = [
  { id: 'exactMatch', label: 'Exact Match', description: 'Exact string match with configurable normalization' },
  { id: 'tokenF1', label: 'Token F1', description: 'Token-level F1 score for partial matches' },
  { id: 'requiredKeywords', label: 'Required Keywords', description: 'Check if all required keywords are present' },
  { id: 'maxLength', label: 'Max Length', description: 'Enforce maximum response length' },
  { id: 'jsonValidity', label: 'JSON Validity', description: 'Validate JSON structure and optional schema' },
]

const metricLabels: Record<MetricId, string> = {
  exactMatch: 'Exact Match',
  tokenF1: 'Token F1',
  requiredKeywords: 'Required Keywords',
  maxLength: 'Max Length',
  jsonValidity: 'JSON Validity',
}

const defaultConfigs: Record<MetricId, MetricConfig> = {
  exactMatch: { kind: 'exactMatch', config: { threshold: 1.0, normalization: { caseSensitive: false, whitespaceNormalize: true } } },
  tokenF1: { kind: 'tokenF1', config: { threshold: 0.8, normalization: { caseSensitive: false, whitespaceNormalize: true } } },
  requiredKeywords: { kind: 'requiredKeywords', config: { threshold: 1.0, keywords: [], normalization: { caseSensitive: false, whitespaceNormalize: true } } },
  maxLength: { kind: 'maxLength', config: { threshold: 1.0, limit: 500, unit: 'char' } },
  jsonValidity: { kind: 'jsonValidity', config: { threshold: 1.0, schema: undefined } },
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

interface MetricsStepProps {
  onNext: (data: { metrics: MetricConfig[] }) => void
  onBack: () => void
  disabled?: boolean
}

export function MetricsStep({ onNext, onBack, disabled }: MetricsStepProps) {
  const [metrics, setMetrics] = useState<MetricConfig[]>([])
  const [submitErrors, setSubmitErrors] = useState<string[]>([])

  const isMetricSelected = useCallback((kind: MetricId) => metrics.some((m) => m.kind === kind), [metrics])

  const handleAddMetric = useCallback((kind: MetricId) => {
    if (isMetricSelected(kind)) return
    setMetrics((prev) => [...prev, defaultConfigs[kind]])
  }, [isMetricSelected])

  const handleRemoveMetric = useCallback((index: number) => {
    setMetrics((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const updateMetric = useCallback((index: number, next: MetricConfig) => {
    setMetrics((prev) => prev.map((m, i) => (i === index ? next : m)))
  }, [])

  const validate = useCallback((): string[] => {
    const errors: string[] = []
    if (metrics.length === 0) {
      errors.push('Add at least one metric.')
      return errors
    }
    metrics.forEach((m, i) => {
      const n = i + 1
      const label = metricLabels[m.kind]
      const threshold = m.config.threshold
      if (typeof threshold !== 'number' || Number.isNaN(threshold) || threshold < 0 || threshold > 1) {
        errors.push(`Metric ${n} (${label}): threshold must be between 0 and 1`)
      }
      if (m.kind === 'requiredKeywords' && (!m.config.keywords || m.config.keywords.length === 0)) {
        errors.push(`Metric ${n} (${label}): at least one keyword is required`)
      }
      if (m.kind === 'maxLength' && (!m.config.limit || m.config.limit <= 0)) {
        errors.push(`Metric ${n} (${label}): limit must be positive`)
      }
    })
    return errors
  }, [metrics])

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const errors = validate()
    if (errors.length > 0) {
      setSubmitErrors(errors)
      return
    }
    setSubmitErrors([])
    onNext({ metrics })
  }

  const renderConfigBody = (metric: MetricConfig, index: number) => {
    switch (metric.kind) {
      case 'exactMatch': {
        const m = metric
        return (
          <div className='grid grid-cols-2 gap-3'>
            <div>
              <label className='block text-xs font-medium text-text-muted mb-1'>Threshold (0-1)</label>
              <Input
                type='number'
                value={m.config.threshold}
                onChange={(e) => {
                  const v = clamp01(parseFloat(e.target.value) || 0)
                  updateMetric(index, { kind: 'exactMatch', config: { ...m.config, threshold: v } })
                }}
                step={0.01}
                min={0}
                max={1}
                className='w-full'
              />
            </div>
            <div className='flex items-end'>
              <span className='text-xs text-text-muted'>{(m.config.threshold * 100).toFixed(0)}%</span>
            </div>
            <div className='col-span-2 grid grid-cols-2 gap-3'>
              <label className='flex items-center gap-2 cursor-pointer'>
                <input
                  type='checkbox'
                  checked={m.config.normalization.caseSensitive}
                  onChange={(e) =>
                    updateMetric(index, {
                      kind: 'exactMatch',
                      config: { ...m.config, normalization: { ...m.config.normalization, caseSensitive: e.target.checked } },
                    })
                  }
                  className='rounded border-border text-accent focus:ring-accent'
                />
                <span className='text-sm text-text'>Case sensitive</span>
              </label>
              <label className='flex items-center gap-2 cursor-pointer'>
                <input
                  type='checkbox'
                  checked={m.config.normalization.whitespaceNormalize}
                  onChange={(e) =>
                    updateMetric(index, {
                      kind: 'exactMatch',
                      config: { ...m.config, normalization: { ...m.config.normalization, whitespaceNormalize: e.target.checked } },
                    })
                  }
                  className='rounded border-border text-accent focus:ring-accent'
                />
                <span className='text-sm text-text'>Whitespace normalize</span>
              </label>
            </div>
          </div>
        )
      }
      case 'tokenF1': {
        const m = metric
        return (
          <div className='grid grid-cols-2 gap-3'>
            <div>
              <label className='block text-xs font-medium text-text-muted mb-1'>Threshold (0-1)</label>
              <Input
                type='number'
                value={m.config.threshold}
                onChange={(e) => {
                  const v = clamp01(parseFloat(e.target.value) || 0)
                  updateMetric(index, { kind: 'tokenF1', config: { ...m.config, threshold: v } })
                }}
                step={0.01}
                min={0}
                max={1}
                className='w-full'
              />
            </div>
            <div className='flex items-end'>
              <span className='text-xs text-text-muted'>{(m.config.threshold * 100).toFixed(0)}%</span>
            </div>
            <div className='col-span-2 grid grid-cols-2 gap-3'>
              <label className='flex items-center gap-2 cursor-pointer'>
                <input
                  type='checkbox'
                  checked={m.config.normalization.caseSensitive}
                  onChange={(e) =>
                    updateMetric(index, {
                      kind: 'tokenF1',
                      config: { ...m.config, normalization: { ...m.config.normalization, caseSensitive: e.target.checked } },
                    })
                  }
                  className='rounded border-border text-accent focus:ring-accent'
                />
                <span className='text-sm text-text'>Case sensitive</span>
              </label>
              <label className='flex items-center gap-2 cursor-pointer'>
                <input
                  type='checkbox'
                  checked={m.config.normalization.whitespaceNormalize}
                  onChange={(e) =>
                    updateMetric(index, {
                      kind: 'tokenF1',
                      config: { ...m.config, normalization: { ...m.config.normalization, whitespaceNormalize: e.target.checked } },
                    })
                  }
                  className='rounded border-border text-accent focus:ring-accent'
                />
                <span className='text-sm text-text'>Whitespace normalize</span>
              </label>
            </div>
          </div>
        )
      }
      case 'requiredKeywords': {
        const m = metric
        return (
          <div className='space-y-3'>
            <div className='grid grid-cols-2 gap-3'>
              <div>
                <label className='block text-xs font-medium text-text-muted mb-1'>Threshold (0-1)</label>
                <Input
                  type='number'
                  value={m.config.threshold}
                  onChange={(e) => {
                    const v = clamp01(parseFloat(e.target.value) || 0)
                    updateMetric(index, { kind: 'requiredKeywords', config: { ...m.config, threshold: v } })
                  }}
                  step={0.01}
                  min={0}
                  max={1}
                  className='w-full'
                />
              </div>
              <div className='flex items-end'>
                <span className='text-xs text-text-muted'>{(m.config.threshold * 100).toFixed(0)}%</span>
              </div>
            </div>
            <div>
              <label className='block text-xs font-medium text-text-muted mb-1'>Keywords (comma-separated)</label>
              <Input
                type='text'
                value={m.config.keywords.join(', ')}
                onChange={(e) => {
                  const next = e.target.value.split(',').map((k) => k.trim()).filter(Boolean)
                  updateMetric(index, { kind: 'requiredKeywords', config: { ...m.config, keywords: next } })
                }}
                placeholder='keyword1, keyword2, keyword3'
                className='w-full'
              />
              {m.config.keywords.length > 0 && (
                <div className='flex flex-wrap gap-1 mt-2'>
                  {m.config.keywords.map((k, ki) => (
                    <Badge key={ki} variant='accent' className='text-xs'>
                      {k}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
            <div className='grid grid-cols-2 gap-3'>
              <label className='flex items-center gap-2 cursor-pointer'>
                <input
                  type='checkbox'
                  checked={m.config.normalization.caseSensitive}
                  onChange={(e) =>
                    updateMetric(index, {
                      kind: 'requiredKeywords',
                      config: { ...m.config, normalization: { ...m.config.normalization, caseSensitive: e.target.checked } },
                    })
                  }
                  className='rounded border-border text-accent focus:ring-accent'
                />
                <span className='text-sm text-text'>Case sensitive</span>
              </label>
              <label className='flex items-center gap-2 cursor-pointer'>
                <input
                  type='checkbox'
                  checked={m.config.normalization.whitespaceNormalize}
                  onChange={(e) =>
                    updateMetric(index, {
                      kind: 'requiredKeywords',
                      config: { ...m.config, normalization: { ...m.config.normalization, whitespaceNormalize: e.target.checked } },
                    })
                  }
                  className='rounded border-border text-accent focus:ring-accent'
                />
                <span className='text-sm text-text'>Whitespace normalize</span>
              </label>
            </div>
          </div>
        )
      }
      case 'maxLength': {
        const m = metric
        return (
          <div className='grid grid-cols-2 gap-3'>
            <div>
              <label className='block text-xs font-medium text-text-muted mb-1'>Threshold (0-1)</label>
              <Input
                type='number'
                value={m.config.threshold}
                onChange={(e) => {
                  const v = clamp01(parseFloat(e.target.value) || 0)
                  updateMetric(index, { kind: 'maxLength', config: { ...m.config, threshold: v } })
                }}
                step={0.01}
                min={0}
                max={1}
                className='w-full'
              />
            </div>
            <div className='flex items-end'>
              <span className='text-xs text-text-muted'>{(m.config.threshold * 100).toFixed(0)}%</span>
            </div>
            <div>
              <label className='block text-xs font-medium text-text-muted mb-1'>Limit</label>
              <Input
                type='number'
                value={m.config.limit}
                onChange={(e) => {
                  const v = Math.max(1, parseFloat(e.target.value) || 1)
                  updateMetric(index, { kind: 'maxLength', config: { ...m.config, limit: v } })
                }}
                min={1}
                className='w-full'
              />
            </div>
            <div>
              <label className='block text-xs font-medium text-text-muted mb-1'>Unit</label>
              <select
                value={m.config.unit}
                onChange={(e) =>
                  updateMetric(index, { kind: 'maxLength', config: { ...m.config, unit: e.target.value as 'char' | 'token' } })
                }
                className='w-full bg-surface-2 border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent'
              >
                <option value='char'>Characters</option>
                <option value='token'>Tokens</option>
              </select>
            </div>
          </div>
        )
      }
      case 'jsonValidity': {
        const m = metric
        return (
          <div className='space-y-3'>
            <div className='grid grid-cols-2 gap-3'>
              <div>
                <label className='block text-xs font-medium text-text-muted mb-1'>Threshold (0-1)</label>
                <Input
                  type='number'
                  value={m.config.threshold}
                  onChange={(e) => {
                    const v = clamp01(parseFloat(e.target.value) || 0)
                    updateMetric(index, { kind: 'jsonValidity', config: { ...m.config, threshold: v } })
                  }}
                  step={0.01}
                  min={0}
                  max={1}
                  className='w-full'
                />
              </div>
              <div className='flex items-end'>
                <span className='text-xs text-text-muted'>{(m.config.threshold * 100).toFixed(0)}%</span>
              </div>
            </div>
            <div>
              <label className='block text-xs font-medium text-text-muted mb-1'>JSON Schema (optional)</label>
              <textarea
                value={String(m.config.schema ?? '')}
                onChange={(e) =>
                  updateMetric(index, {
                    kind: 'jsonValidity',
                    config: { ...m.config, schema: e.target.value || undefined },
                  })
                }
                rows={4}
                placeholder='{ "type": "object", "properties": { ... } }'
                className='w-full bg-surface-2 border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent font-mono text-xs'
              />
            </div>
          </div>
        )
      }
    }
  }

  return (
    <Card className='w-full max-w-3xl'>
      <CardHeader>
        <CardTitle>Select Metrics & Configure Thresholds</CardTitle>
        <p className='text-sm text-text-muted mt-1'>
          Choose the evaluation metrics and configure their thresholds. Each metric evaluates a different aspect of response quality.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit}>
          <div className='mb-6'>
            <p className='text-sm font-medium text-text mb-3'>Available Metrics</p>
            <div className='grid grid-cols-1 md:grid-cols-2 gap-3'>
              {METRIC_KINDS.map((metric) => (
                <button
                  key={metric.id}
                  type='button'
                  onClick={() => handleAddMetric(metric.id)}
                  disabled={isMetricSelected(metric.id) || disabled}
                  className={cn(
                    'p-4 border-2 rounded-lg text-left transition-colors',
                    isMetricSelected(metric.id)
                      ? 'border-accent bg-accent/5 cursor-not-allowed'
                      : 'border-border hover:border-accent/50 hover:bg-surface-2'
                  )}
                >
                  <div className='flex items-start gap-3'>
                    <div className={cn(
                      'w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0',
                      isMetricSelected(metric.id) ? 'bg-accent text-white' : 'bg-surface-2 border border-border'
                    )}>
                      {isMetricSelected(metric.id) ? '?' : (
                        <Badge variant='default' className='text-xs'>{metric.id.slice(0, 2).toUpperCase()}</Badge>
                      )}
                    </div>
                    <div>
                      <p className='font-medium text-text'>{metric.label}</p>
                      <p className='text-xs text-text-muted mt-0.5'>{metric.description}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {metrics.length > 0 && (
            <div className='mb-6'>
              <p className='text-sm font-medium text-text mb-3'>Configured Metrics</p>
              <div className='space-y-4'>
                {metrics.map((metric, index) => (
                  <div key={index} className='border border-border rounded-lg p-4'>
                    <div className='flex items-start justify-between mb-3'>
                      <div className='flex items-center gap-2'>
                        <Badge variant='accent' className='text-xs'>{metric.kind}</Badge>
                        <span className='font-medium text-text'>{metricLabels[metric.kind]}</span>
                      </div>
                      <button
                        type='button'
                        onClick={() => handleRemoveMetric(index)}
                        disabled={disabled}
                        className='text-text-muted hover:text-danger p-1'
                      >
                        Remove
                      </button>
                    </div>
                    {renderConfigBody(metric, index)}
                  </div>
                ))}
              </div>
            </div>
          )}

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
            <Button type='submit' disabled={disabled || metrics.length === 0}>
              Next: Weights
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

