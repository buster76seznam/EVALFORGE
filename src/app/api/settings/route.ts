import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { json, errorResponse, handleError } from '@/lib/api'

const UpdateSettingsSchema = z.object({
  name: z.string().min(1).optional(),
  theme: z.enum(['light', 'dark', 'system']).optional(),
})

export async function GET() {
  try {
    const settings = await prisma.workspaceSetting.findFirst()
    if (!settings) {
      const created = await prisma.workspaceSetting.create({ data: {} })
      return json(created)
    }
    return json(settings)
  } catch (err) {
    return handleError(err)
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const parsed = UpdateSettingsSchema.safeParse(body)
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400, parsed.error.flatten())
    }

    const settings = await prisma.workspaceSetting.findFirst()
    if (!settings) {
      const created = await prisma.workspaceSetting.create({ data: parsed.data })
      return json(created)
    }

    const updated = await prisma.workspaceSetting.update({
      where: { id: settings.id },
      data: parsed.data,
    })
    return json(updated)
  } catch (err) {
    return handleError(err)
  }
}