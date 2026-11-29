import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { json, errorResponse, handleError } from '@/lib/api'

const safeJson = (value: string | null, fallback: any) => {
  if (!value) return fallback
  try { return JSON.parse(value) } catch { return fallback }
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const run = await prisma.evaluationRun.findUnique({
      where: { id },
      include: {
        dataset: { select: { id: true, name: true } },
      },
    })
    if (!run) return errorResponse('NOT_FOUND', 'Run not found', 404)

    const aggregate = safeJson(run.aggregateMetrics, null)
    const configuration = safeJson(run.configuration, null)

    return json({ ...run, aggregateMetrics: aggregate, configuration })
  } catch (err) {
    return handleError(err)
  }
}
