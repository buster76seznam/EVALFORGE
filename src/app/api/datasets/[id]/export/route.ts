import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { json, errorResponse, handleError } from '@/lib/api'
import { exportDatasetJson } from '@/services/export.service'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const report = await exportDatasetJson(id)
    const filename = 'dataset-' + id + '-' + new Date().toISOString().split('T')[0] + '.json'
    return new Response(JSON.stringify(report, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': 'attachment; filename="' + filename + '"',
      },
    })
  } catch (err) {
    return handleError(err)
  }
}