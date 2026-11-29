import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { json, errorResponse, handleError } from '@/lib/api'
import { aggregateResults } from '@/domain'
import type { SampleEvaluation, MetricId } from '@/domain/types'

const CompareSchema = z.object({
  runIds: z.array(z.string().min(1)).min(2),
})

const safeJson = (value: string | null, fallback: any) => {
  if (!value) return fallback
  try { return JSON.parse(value) } catch { return fallback }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const parsed = CompareSchema.safeParse(body)
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400, parsed.error.flatten())
    }

    const { runIds } = parsed.data
    const runs = await prisma.evaluationRun.findMany({
      where: { id: { in: runIds } },
      include: { dataset: { select: { id: true, name: true } } },
    })

    if (runs.length !== runIds.length) {
      return errorResponse('NOT_FOUND', 'One or more runs not found', 404)
    }

    for (const run of runs) {
      if (run.status !== 'completed') {
        return errorResponse('BAD_REQUEST', 'Run ' + run.id + ' is not completed', 400)
      }
    }

    const datasetIds = Array.from(new Set(runs.map(r => r.datasetId)))
    const configSet = Array.from(new Set(runs.map(r => r.configuration)))
    const warnings: string[] = []
    if (datasetIds.length > 1) warnings.push('Runs use different datasets')
    if (configSet.length > 1) warnings.push('Runs use different evaluation configurations')

    const comparison = await Promise.all(runs.map(async (run) => {
      const results = await prisma.evaluationResult.findMany({
        where: { runId: run.id },
        include: { sample: true },
      })
      const evaluations: SampleEvaluation[] = results.map(r => ({
        sampleId: r.sampleId,
        metricResults: Object.entries(safeJson(r.metricScores, {})).map(([kind, score]) => ({
          kind: kind as MetricId,
          score: score as number,
          passed: (score as number) >= 0.5,
          threshold: 0.5,
          explanation: '',
          details: {},
        })),
        overallScore: r.overallScore,
        passed: r.passed,
        failureReasons: safeJson(r.failureReasons, []),
      }))
      const aggregate = aggregateResults(evaluations)
      return {
        runId: run.id,
        name: run.name,
        datasetId: run.datasetId,
        datasetName: run.dataset?.name,
        status: run.status,
        overallScore: aggregate.meanScore,
        passRate: aggregate.passRate,
        perMetricMean: aggregate.perMetricMean,
        sampleCount: run.sampleCount,
        passedCount: run.passedCount,
        failedCount: run.failedCount,
      }
    }))

    return json({ comparison, warnings })
  } catch (err) {
    return handleError(err)
  }
}
