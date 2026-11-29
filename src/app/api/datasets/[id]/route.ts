import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { json, errorResponse, handleError } from '@/lib/api'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const { searchParams } = new URL(req.url)
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'))
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '20')))

    const dataset = await prisma.dataset.findUnique({
      where: { id },
      include: { _count: { select: { samples: true, runs: true } } },
    })
    if (!dataset) return errorResponse('NOT_FOUND', 'Dataset not found', 404)

    const [samples, total] = await Promise.all([
      prisma.datasetSample.findMany({
        where: { datasetId: id },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.datasetSample.count({ where: { datasetId: id } }),
    ])

    return json({
      ...dataset,
      samples,
      page,
      pageSize,
      total,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
    })
  } catch (err) {
    return handleError(err)
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const dataset = await prisma.dataset.findUnique({ where: { id } })
    if (!dataset) return errorResponse('NOT_FOUND', 'Dataset not found', 404)
    await prisma.dataset.delete({ where: { id } })
    return json({ success: true })
  } catch (err) {
    if (err instanceof Error && err.message.includes('Foreign key constraint')) {
      return errorResponse('CONFLICT', 'Cannot delete dataset referenced by evaluation runs', 409)
    }
    return handleError(err)
  }
}
