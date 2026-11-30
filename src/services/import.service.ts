import { z } from 'zod'
import { ImportedSample } from '@/domain/types'

const MAX_SAMPLES = 10000
const MAX_FILE_BYTES = 10 * 1024 * 1024

const IMPORTABLE_FIELDS = ['externalId', 'prompt', 'expectedAnswer', 'actualAnswer', 'modelName', 'metadata'] as const

export interface ImportError {
  row: number
  field: string | null
  message: string
}

export interface ImportResult {
  valid: ImportedSample[]
  errors: ImportError[]
  totalRows: number
}

const sampleSchema = z.object({
  externalId: z.string().min(1, 'externalId is required'),
  prompt: z.string().min(1, 'prompt is required'),
  expectedAnswer: z.string(),
  actualAnswer: z.string().default(''),
  modelName: z.string().default('unknown'),
  metadata: z.record(z.string(), z.unknown()).optional().default({}),
})

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let i = 0
  const n = text.length
  while (i < n) {
    const row: string[] = []
    while (true) {
      let field = ''
      if (i < n && text[i] === '"') {
        i++
        while (i < n) {
          if (text[i] === '"') {
            if (i + 1 < n && text[i + 1] === '"') {
              field += '"'
              i += 2
            } else {
              i++
              break
            }
          } else {
            field += text[i]
            i++
          }
        }
      } else {
        while (i < n && text[i] !== ',' && text[i] !== '\n' && text[i] !== '\r') {
          field += text[i]
          i++
        }
      }
      row.push(field)
      if (i < n && text[i] === ',') { i++; continue }
      break
    }
    rows.push(row)
    if (i >= n) break
    if (text[i] === '\r') { i++; if (i < n && text[i] === '\n') i++ }
    else if (text[i] === '\n') i++
  }
  return rows
}

export function importFromCsv(text: string): ImportResult {
  if (text.length > MAX_FILE_BYTES) {
    return { valid: [], errors: [{ row: 1, field: null, message: 'Import file exceeds 10MB size limit.' }], totalRows: 0 }
  }
  const errors: ImportError[] = []
  const valid: ImportedSample[] = []
  const rows = parseCsv(text)
  if (rows.length === 0) return { valid: [], errors: [], totalRows: 0 }
  const header = rows[0]
  const colIndex: Record<string, number> = {}
  header.forEach((h, idx) => { colIndex[h.trim()] = idx })
  for (const f of IMPORTABLE_FIELDS) {
    if (!(f in colIndex)) colIndex[f] = -1
  }
  let dataRows = 0
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r]
    if (row.every((c) => c.trim() === '')) continue
    dataRows++
    if (dataRows > MAX_SAMPLES) {
      errors.push({ row: r + 1, field: null, message: `Import exceeds ${MAX_SAMPLES} sample limit.` })
      break
    }
    const get = (field: string) => {
      const idx = colIndex[field]
      return idx === -1 || idx >= row.length ? '' : row[idx]
    }
    const rawMetadata = get('metadata')
    let metadata: Record<string, unknown> = {}
    if (rawMetadata.trim() !== '') {
      try { metadata = JSON.parse(rawMetadata) }
      catch { errors.push({ row: r + 1, field: 'metadata', message: 'metadata must be valid JSON.' }); metadata = {} }
      if (metadata && typeof metadata === 'object' && !Array.isArray(metadata)) {
      } else {
        errors.push({ row: r + 1, field: 'metadata', message: 'metadata must be a JSON object.' })
        metadata = {}
      }
    }
    const record = {
      externalId: get('externalId'),
      prompt: get('prompt'),
      expectedAnswer: get('expectedAnswer'),
      actualAnswer: get('actualAnswer'),
      modelName: get('modelName') || 'unknown',
      metadata,
    }
    const parsed = sampleSchema.safeParse(record)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push({ row: r + 1, field: issue.path.join('.'), message: issue.message })
      }
      continue
    }
    valid.push(parsed.data as ImportedSample)
  }
  return { valid, errors, totalRows: dataRows }
}

export function importFromJson(text: string): ImportResult {
  if (text.length > MAX_FILE_BYTES) {
    return { valid: [], errors: [{ row: 1, field: null, message: 'Import file exceeds 10MB size limit.' }], totalRows: 0 }
  }
  const errors: ImportError[] = []
  const valid: ImportedSample[] = []
  let parsed: unknown
  try { parsed = JSON.parse(text) } catch { return { valid: [], errors: [{ row: 1, field: null, message: 'Invalid JSON.' }], totalRows: 0 } }
  if (!Array.isArray(parsed)) {
    return { valid: [], errors: [{ row: 1, field: null, message: 'JSON must be an array of sample objects.' }], totalRows: 0 }
  }
  if (parsed.length > MAX_SAMPLES) {
    errors.push({ row: 1, field: null, message: `Import exceeds ${MAX_SAMPLES} sample limit.` })
  }
  for (let i = 0; i < parsed.length; i++) {
    if (i >= MAX_SAMPLES) break
    const row = parsed[i]
    const record = {
      externalId: typeof row?.externalId === 'string' ? row.externalId : '',
      prompt: typeof row?.prompt === 'string' ? row.prompt : '',
      expectedAnswer: typeof row?.expectedAnswer === 'string' ? row.expectedAnswer : '',
      actualAnswer: typeof row?.actualAnswer === 'string' ? row.actualAnswer : '',
      modelName: typeof row?.modelName === 'string' ? row.modelName : 'unknown',
      metadata: (typeof row?.metadata === 'object' && row?.metadata !== null && !Array.isArray(row.metadata)) ? row.metadata : {},
    }
    const p = sampleSchema.safeParse(record)
    if (!p.success) {
      for (const issue of p.error.issues) {
        errors.push({ row: i + 2, field: issue.path.join('.'), message: issue.message })
      }
      continue
    }
    valid.push(p.data as ImportedSample)
  }
  return { valid, errors, totalRows: parsed.length }
}
