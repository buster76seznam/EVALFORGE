import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

export interface RunReport {
  run: any
  dataset: any
  results: any[]
  aggregate: any
}

export async function exportDatasetJson(datasetId: string) {
  const dataset = await prisma.dataset.findUnique({
    where: { id: datasetId },
    include: { samples: { orderBy: { createdAt: 'asc' } } },
  })
  if (!dataset) throw new Error('Dataset not found')
  return { dataset, exportedAt: new Date().toISOString() }
}

export async function exportRunJson(runId: string) {
  const run = await prisma.evaluationRun.findUnique({
    where: { id: runId },
    include: {
      dataset: true,
      results: { include: { sample: true }, orderBy: { createdAt: 'asc' } },
    },
  })
  if (!run) throw new Error('Run not found')
  const aggregate = run.aggregateMetrics ? JSON.parse(run.aggregateMetrics) : null
  const configuration = run.configuration ? JSON.parse(run.configuration) : null
  return {
    run: { ...run, configuration, aggregateMetrics: aggregate },
    dataset: run.dataset,
    results: run.results,
    exportedAt: new Date().toISOString(),
  }
}

export function samplesToCsv(samples: any[]): string {
  const header = ['externalId', 'prompt', 'expectedAnswer', 'actualAnswer', 'modelName', 'metadata']
  const escape = (v: unknown) => {
    const s = String(v ?? '')
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"'
    return s
  }
  const lines = [header.join(',')]
  for (const s of samples) {
    lines.push(header.map((f) => escape(s[f])).join(','))
  }
  return lines.join('\n')
}

export function resultsToCsv(results: any[]): string {
  const header = ['sampleId', 'externalId', 'prompt', 'expectedAnswer', 'actualAnswer', 'modelName', 'overallScore', 'passed', 'failureReasons', 'metricScores']
  const escape = (v: unknown) => {
    const s = String(v ?? '')
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"'
    return s
  }
  const lines = [header.join(',')]
  for (const r of results) {
    const metricScores = r.metricScores ? JSON.stringify(JSON.parse(r.metricScores)) : '{}'
    lines.push([
      r.sampleId, r.sample?.externalId ?? '', r.sample?.prompt ?? '', r.sample?.expectedAnswer ?? '', r.sample?.actualAnswer ?? '', r.sample?.modelName ?? '',
      r.overallScore, r.passed, r.failureReasons, metricScores,
    ].map(escape).join(','))
  }
  return lines.join('\n')
}
