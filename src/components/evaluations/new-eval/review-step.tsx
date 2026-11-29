'use client'

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import type { MetricConfig, EvaluationConfig, MetricId } from '@/domain/types'
import { cn } from '@/lib/cn'

interface ReviewStepProps {
  dataset: { id: string; name: string; description?: string; category: string } | null
  config: EvaluationConfig
  onBack: () => void
  onExecute: () => void
  disabled?: boolean
}

const metricLabels: Record<MetricId, string> = {
  exactMatch: 'Exact Match',
  tokenF1: 'Token F1',
  requiredKeywords: 'Required Keywords',
  maxLength: 'Max Length',
  jsonValidity: 'JSON Validity',
}

const formatMetricConfig = (metric: MetricConfig): string[] => {
  const lines: string[] = []
  lines.push('Threshold: ' + (metric.config.threshold * 100).toFixed(0) + '%')

  switch (metric.kind) {
    case 'exactMatch':
    case 'tokenF1':
      lines.push('Case sensitive: ' + (metric.config.normalization.caseSensitive ? 'Yes' : 'No'))
      lines.push('Whitespace normalize: ' + (metric.config.normalization.whitespaceNormalize ? 'Yes' : 'No'))
      break
    case 'requiredKeywords':
      lines.push('Keywords: ' + metric.config.keywords.join(', '))
      lines.push('Case sensitive: ' + (metric.config.normalization.caseSensitive ? 'Yes' : 'No'))
      lines.push('Whitespace normalize: ' + (metric.config.normalization.whitespaceNormalize ? 'Yes' : 'No'))
      break
    case 'maxLength':
      lines.push('Limit: ' + metric.config.limit + ' ' + metric.config.unit + 's')
      break
    case 'jsonValidity':
      if (metric.config.schema) {
        lines.push('Schema: Provided')
      }
      break
  }
  return lines
}

export function ReviewStep({ dataset, config, onBack, onExecute, disabled }: ReviewStepProps) {
  return (
    <Card className='w-full max-w-3xl'>
      <CardHeader>
        <CardTitle>Review Configuration</CardTitle>
        <p className='text-sm text-text-muted mt-1'>
          Review your evaluation configuration before executing. Make sure all settings are correct.
        </p>
      </CardHeader>
      <CardContent className='space-y-6'>
        <div className='p-4 bg-surface-2 border border-border rounded-lg'>
          <h4 className='font-medium text-text mb-2'>Dataset</h4>
          {dataset ? (
            <div>
              <p className='font-medium text-text'>{dataset.name}</p>
              <p className='text-sm text-text-muted mt-1'>{dataset.description || 'No description'}</p>
              <Badge variant='default' className='mt-2'>{dataset.category}</Badge>
            </div>
          ) : (
            <p className='text-text-muted'>No dataset selected</p>
          )}
        </div>

        <div>
          <h4 className='font-medium text-text mb-3'>Metrics ({config.metrics.length})</h4>
          <div className='space-y-3'>
            {config.metrics.map((metric, index) => (
              <div key={index} className='p-4 border border-border rounded-lg'>
                <div className='flex items-center justify-between mb-2'>
                  <span className='font-medium text-text'>{metricLabels[metric.kind]}</span>
                  <Badge variant='accent'>{metric.kind}</Badge>
                </div>
                <div className='grid grid-cols-2 gap-2 text-sm'>
                  {formatMetricConfig(metric).map((line, i) => (
                    <div key={i} className='text-text-muted'>{line}</div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className='p-4 bg-surface-2 border border-border rounded-lg'>
          <h4 className='font-medium text-text mb-3'>Weights & Overall Threshold</h4>
          <div className='grid grid-cols-2 gap-4'>
            <div>
              <p className='text-sm font-medium text-text-muted mb-2'>Metric Weights</p>
              <div className='space-y-1'>
                {Object.entries(config.weights).map(([metric, weight]) => (
                  <div key={metric} className='flex justify-between text-sm'>
                    <span className='text-text-muted'>{metricLabels[metric as MetricId]}</span>
                    <span className='font-mono text-text'>{(weight * 100).toFixed(1)}%</span>
                  </div>
                ))}
                <div className='flex justify-between text-sm border-t border-border pt-2 mt-2'>
                  <span className='font-medium text-text'>Sum</span>
                  <span className='font-mono font-medium text-text'>{(Object.values(config.weights).reduce((a, b) => a + b, 0) * 100).toFixed(1)}%</span>
                </div>
              </div>
            </div>
            <div>
              <p className='text-sm font-medium text-text-muted mb-2'>Overall Threshold</p>
              <p className='font-mono text-2xl text-text'>{(config.overallThreshold * 100).toFixed(0)}%</p>
              <p className='text-sm text-text-muted mt-1'>Minimum weighted score to pass</p>
            </div>
          </div>
        </div>

        <div className='flex justify-between pt-4 border-t border-border'>
          <Button type='button' variant='outline' onClick={onBack} disabled={disabled}>
            Back
          </Button>
          <Button type='button' onClick={onExecute} disabled={disabled} className='bg-accent text-white hover:bg-accent-hover'>
            Execute Evaluation
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
