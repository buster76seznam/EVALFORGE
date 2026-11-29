import { NextRequest } from 'next/server'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { json, errorResponse, handleError } from '@/lib/api'
import { validateConfig, evaluateSampleWithId, aggregateResults } from '@/domain'
import type { EvaluationConfig, MetricConfig, MetricId } from '@/domain/types'

const MetricConfigSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('exactMatch'), config: z.object({ threshold: z.number().min(0).max(1), normalization: z.object({ caseSensitive: z.boolean(), whitespaceNormalize: z.boolean() }) }) }),
  z.object({ kind: z.literal('tokenF1'), config: z.object({ threshold: z.number().min(0).max(1), normalization: z.object({ caseSensitive: z.boolean(), whitespaceNormalize: z.boolean() }) }) }),
  z.object({ kind: z.literal('requiredKeywords'), config: z.object({ threshold: z.number().min(0).max(1), keywords: z.array(z.string()).min(1), normalization: z.object({ caseSensitive: z.boolean(), whitespaceNormalize: z.boolean() }) }) }),
  z.object({ kind: z.literal('maxLength'), config: z.object({ threshold: z.number().min(0).max(1), limit: z.number().positive(), unit: z.enum(['char', 'token']) }) }),
  z.object({ kind: z.literal('jsonValidity'), config: z.object({ threshold: z.number().min(0).max(1), schema: z.unknown().optional() }) }),
])

const CreateRunSchema = z.object({
  name: z.string().min(1),
  datasetId: z.string().min(1),
  config: z.object({
    metrics: z.array(MetricConfigSchema),
    weights: z.record(z.string(), z.number().min(0)),
    overallThreshold: z.number().min(0).max(1),
  }),
})

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const datasetId = searchParams.get('datasetId') || undefined
    const status = searchParams.get('status') || undefined
    const search = searchParams.get('search') || ''
    const sort = searchParams.get('sort') || 'createdAt'
    const dir = searchParams.get('dir') || 'desc'
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'))
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '20')))

    const where: Prisma.EvaluationRunWhereInput = {}
    if (datasetId) where.datasetId = datasetId
    if (status) where.status = status
    if (search) {
      where.OR = [{ name: { contains: search } }]
    }

    const [runs, total] = await Promise.all([
      prisma.evaluationRun.findMany({
        where,
        orderBy: { [sort]: dir },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { dataset: { select: { id: true, name: true } } },
      }),
      prisma.evaluationRun.count({ where }),
    ])

    return json({ runs, total, page, pageSize })
  } catch (err) {
    return handleError(err)
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const parsed = CreateRunSchema.safeParse(body)
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400, parsed.error.flatten())
    }

    const { name, datasetId, config } = parsed.data

    const dataset = await prisma.dataset.findUnique({
      where: { id: datasetId },
      include: { samples: true },
    })
    if (!dataset) return errorResponse('NOT_FOUND', 'Dataset not found', 404)
    if (dataset.samples.length === 0) return errorResponse('BAD_REQUEST', 'Dataset has no samples', 400)

    validateConfig(config as EvaluationConfig)

    const run = await prisma.evaluationRun.create({
      data: {
        name,
        datasetId,
        status: 'pending',
        configuration: JSON.stringify(config),
        aggregateMetrics: '{}',
        sampleCount: dataset.samples.length,
      },
    })

    const startedAt = new Date()
    await prisma.evaluationRun.update({ where: { id: run.id }, data: { startedAt } })

    const results = []
    for (const sample of dataset.samples) {
      const ev = evaluateSampleWithId(sample.id, sample.expectedAnswer, sample.actualAnswer, config as EvaluationConfig)
      results.push(ev)
    }

    const aggregate = aggregateResults(results)
    let passed = 0
    let failed = 0

    for (const r of results) {
      if (r.passed) { passed++ } else { failed++ }
      const metricScores: Record<string, number> = {}
      for (const m of r.metricResults) {
        metricScores[m.kind] = m.score
      }
      await prisma.evaluationResult.create({
        data: {
          runId: run.id,
          sampleId: r.sampleId,
          metricScores: JSON.stringify(metricScores),
          overallScore: r.overallScore,
          passed: r.passed,
          failureReasons: JSON.stringify(r.failureReasons),
        },
      })
    }

    const completedAt = new Date()
    await prisma.evaluationRun.update({
      where: { id: run.id },
      data: {
        status: 'completed',
        completedAt,
        aggregateMetrics: JSON.stringify(aggregate),
        passedCount: passed,
        failedCount: failed,
      },
    })

    return json({ run: { ...run, status: 'completed', aggregate }, results }, 201)
  } catch (err) {
    return handleError(err)
  }
}