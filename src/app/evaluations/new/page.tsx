'use client'

import { useState, useCallback, useEffect } from 'react'
import { apiFetch, Dataset } from '@/lib/api-client'
import { Stepper } from '@/components/evaluations/new-eval/stepper'
import { DatasetStep } from '@/components/evaluations/new-eval/dataset-step'
import { MetricsStep } from '@/components/evaluations/new-eval/metrics-step'
import { WeightsStep } from '@/components/evaluations/new-eval/weights-step'
import { ReviewStep } from '@/components/evaluations/new-eval/review-step'
import { ExecuteStep } from '@/components/evaluations/new-eval/execute-step'
import type { EvaluationConfig, MetricId, MetricConfig } from '@/domain/types'
import { Card, CardContent } from '@/components/ui/card'

const STEPS: { label: string }[] = [
  { label: 'Dataset' },
  { label: 'Metrics' },
  { label: 'Weights' },
  { label: 'Review' },
  { label: 'Execute' },
]

const INITIAL_WEIGHTS: Record<MetricId, number> = {
  exactMatch: 0,
  tokenF1: 0,
  requiredKeywords: 0,
  maxLength: 0,
  jsonValidity: 0,
}

interface FormData {
  dataset: Dataset | null
  datasetId: string
  metrics: MetricConfig[]
  weights: Record<MetricId, number>
  overallThreshold: number
  name: string
}

export default function NewEvaluationPage() {
  const [currentStep, setCurrentStep] = useState(0)
  const [formData, setFormData] = useState<FormData>({
    dataset: null,
    datasetId: '',
    metrics: [],
    weights: INITIAL_WEIGHTS,
    overallThreshold: 0.7,
    name: '',
  })
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (formData.datasetId && !formData.dataset) {
      apiFetch<Dataset>('/api/datasets/' + formData.datasetId)
        .then((dataset) => setFormData((prev) => ({ ...prev, dataset })))
        .catch(console.error)
    }
  }, [formData.datasetId, formData.dataset])

  const handleDatasetNext = useCallback((data: { datasetId: string }) => {
    setFormData((prev) => ({ ...prev, datasetId: data.datasetId, dataset: null }))
    setCurrentStep(1)
  }, [])

  const handleMetricsNext = useCallback((data: { metrics: MetricConfig[] }) => {
    const weights = data.metrics.reduce(
      (acc, m) => ({ ...acc, [m.kind]: 1 / data.metrics.length }),
      {} as Record<MetricId, number>
    )
    setFormData((prev) => ({ ...prev, metrics: data.metrics, weights }))
    setCurrentStep(2)
  }, [])

  const handleWeightsNext = useCallback((data: { weights: Record<MetricId, number>; overallThreshold: number }) => {
    setFormData((prev) => ({ ...prev, weights: data.weights, overallThreshold: data.overallThreshold }))
    setCurrentStep(3)
  }, [])

  const handleReviewExecute = useCallback(() => {
    setCurrentStep(4)
  }, [])

  const handleBack = useCallback(() => {
    setCurrentStep((prev) => Math.max(0, prev - 1))
  }, [])

  const config: EvaluationConfig = {
    metrics: formData.metrics,
    weights: formData.weights,
    overallThreshold: formData.overallThreshold,
  }

  const selectedMetrics = formData.metrics.map((m) => m.kind) as MetricId[]

  const renderStep = () => {
    switch (currentStep) {
      case 0:
        return (
          <DatasetStep
            onNext={handleDatasetNext}
            disabled={submitting}
          />
        )
      case 1:
        return (
          <MetricsStep
            onNext={handleMetricsNext}
            onBack={handleBack}
            disabled={submitting}
          />
        )
      case 2:
        return (
          <WeightsStep
            selectedMetrics={selectedMetrics}
            onNext={handleWeightsNext}
            onBack={handleBack}
            disabled={submitting}
          />
        )
      case 3:
        return (
          <ReviewStep
            dataset={formData.dataset}
            config={config}
            onBack={handleBack}
            onExecute={handleReviewExecute}
            disabled={submitting}
          />
        )
      case 4:
        return (
          <ExecuteStep
            name={formData.name || 'Evaluation'}
            datasetId={formData.datasetId}
            config={config}
            onBack={handleBack}
            disabled={submitting}
          />
        )
      default:
        return null
    }
  }

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-2xl font-bold text-text'>New Evaluation</h1>
        <p className='text-sm text-text-muted mt-1'>
          Create a new evaluation run by configuring dataset, metrics, and weights.
        </p>
      </div>

      <Card>
        <CardContent className='pt-4'>
          <Stepper steps={STEPS} currentStep={currentStep} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className='pt-0'>
          {renderStep()}
        </CardContent>
      </Card>
    </div>
  )
}
