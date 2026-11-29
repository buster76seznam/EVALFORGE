import { NextResponse } from 'next/server'

export function json(data: any, status = 200) {
  return NextResponse.json({ success: true, data }, { status })
}

export function errorResponse(code: string, message: string, status = 400, details?: any) {
  return NextResponse.json({ success: false, error: { code, message, details } }, { status })
}

export function handleError(err: unknown): Response {
  console.error('[API ERROR]', err)
  const msg = err instanceof Error ? err.message : 'An unexpected error occurred.'
  if (msg === 'Dataset not found') return errorResponse('NOT_FOUND', 'Dataset not found', 404)
  if (msg === 'Run not found') return errorResponse('NOT_FOUND', 'Run not found', 404)
  if (msg === 'Cannot delete dataset referenced by evaluation runs') return errorResponse('CONFLICT', msg, 409)
  return errorResponse('INTERNAL_SERVER_ERROR', 'An unexpected error occurred.', 500)
}

export async function getBody(req: Request) {
  return req.json()
}
