import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { json, errorResponse, handleError } from '@/lib/api'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const { searchParams } = new URL(req.url)
    const passed = searchParams.get('passed')
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'))
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '20')))

    const run = await prisma.evaluationRun.findUnique({ where: { id } })
    if (!run) return errorResponse('NOT_FOUND', 'Run not found', 404)

    const where: any = { runId: id }
    if (passed !== null) where.passed = passed === 'true'

    const [results, total] = await Promise.all([
      prisma.evaluationResult.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { sample: { select: { externalId: true, prompt: true, expectedAnswer: true, actualAnswer: true, modelName: true } } },
      }),
      prisma.evaluationResult.count({ where }),
    ])

    const formatted = results.map(r => ({
      ...r,
      metricScores: r.metricScores ? JSON.parse(r.metricScores) : {},
      failureReasons: r.failureReasons ? JSON.parse(r.failureReasons) : [],
    }))

    return json({ results: formatted, total, page, pageSize })
  } catch (err) {
    return handleError(err)
  }
}