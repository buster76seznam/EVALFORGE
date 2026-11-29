import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { json, errorResponse, handleError } from '@/lib/api'
import { importFromCsv, importFromJson } from '@/services/import.service'

const ImportSchema = z.object({
  content: z.string().min(1),
  format: z.enum(['csv', 'json']),
})

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const dataset = await prisma.dataset.findUnique({ where: { id } })
    if (!dataset) return errorResponse('NOT_FOUND', 'Dataset not found', 404)

    const body = await req.json()
    const parsed = ImportSchema.safeParse(body)
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400, parsed.error.flatten())
    }

    const { content, format } = parsed.data
    const result = format === 'csv' ? importFromCsv(content) : importFromJson(content)

    if (result.valid.length > 0) {
      await prisma.datasetSample.createMany({
        data: result.valid.map(s => ({
          datasetId: id,
          externalId: s.externalId,
          prompt: s.prompt,
          expectedAnswer: s.expectedAnswer,
          actualAnswer: s.actualAnswer,
          modelName: s.modelName,
          metadata: JSON.stringify(s.metadata),
        })),
      })
    }

    return json({ imported: result.valid.length, errors: result.errors, totalRows: result.totalRows })
  } catch (err) {
    return handleError(err)
  }
}