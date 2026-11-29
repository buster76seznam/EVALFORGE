import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
import { setupTestDb, teardownTestDb } from './setup';
import { importFromCsv, importFromJson } from '@/services/import.service';
import { exportDatasetJson, exportRunJson, samplesToCsv, resultsToCsv } from '@/services/export.service';
import { prisma as globalPrisma } from '@/lib/prisma';
import type { PrismaClient } from '@prisma/client';

let prisma: PrismaClient;

beforeAll(() => {
  prisma = setupTestDb();
});

afterAll(async () => {
  // Release the shared/global Prisma connection before deleting the DB file
  // (Windows cannot delete a file held open by a connection).
  await globalPrisma.$disconnect();
  await teardownTestDb(prisma);
});

beforeEach(async () => {
  await prisma.evaluationResult.deleteMany();
  await prisma.evaluationRun.deleteMany();
  await prisma.datasetSample.deleteMany();
  await prisma.dataset.deleteMany();
});

describe('importFromCsv', () => {
  it('parses header + rows and reports errors for bad rows (missing externalId/prompt)', () => {
    const csv = [
      'externalId,prompt,expectedAnswer,actualAnswer,modelName,metadata',
      'e1,Hello,World,World,gpt,',
      'e2,,Hi,Hi,gpt,',
      ',Missing id,Hi,Hi,gpt,',
    ].join('\n');

    const r = importFromCsv(csv);
    expect(r.totalRows).toBe(3);
    expect(r.valid).toHaveLength(1);
    expect(r.valid[0].externalId).toBe('e1');
    expect(r.errors.length).toBeGreaterThanOrEqual(2);
    expect(r.errors.some((e) => e.field === 'prompt')).toBe(true);
    expect(r.errors.some((e) => e.field === 'externalId')).toBe(true);
  });

  it('rejects invalid JSON metadata with an error', () => {
    const csv = [
      'externalId,prompt,expectedAnswer,actualAnswer,modelName,metadata',
      'e1,Hello,World,World,gpt,{bad json',
    ].join('\n');

    const r = importFromCsv(csv);
    expect(r.errors.some((e) => e.field === 'metadata' && /json/i.test(e.message))).toBe(true);
  });
});

describe('importFromJson', () => {
  it('parses an array of sample objects', () => {
    const json = JSON.stringify([
      { externalId: 'e1', prompt: 'p', expectedAnswer: 'a', actualAnswer: 'a', modelName: 'm', metadata: { x: 1 } },
      { externalId: 'e2', prompt: 'p2', expectedAnswer: 'a', actualAnswer: 'a' },
    ]);

    const r = importFromJson(json);
    expect(r.errors).toHaveLength(0);
    expect(r.valid).toHaveLength(2);
    expect(r.valid[1].modelName).toBe('unknown');
  });

  it('rejects non-array JSON', () => {
    const r = importFromJson(JSON.stringify({ externalId: 'e1' }));
    expect(r.valid).toHaveLength(0);
    expect(r.errors.length).toBeGreaterThanOrEqual(1);
  });
});

describe('import limits', () => {
  it('flags imports exceeding 10000 rows', () => {
    const header = 'externalId,prompt,expectedAnswer,actualAnswer,modelName,metadata';
    const rows: string[] = [header];
    for (let i = 0; i < 10001; i++) rows.push(`e${i},p,a,a,m,`);
    const r = importFromCsv(rows.join('\n'));
    expect(r.errors.some((e) => e.message.includes('10000'))).toBe(true);
  });
});

describe('samplesToCsv', () => {
  it('produces header + rows with proper escaping of commas/quotes', () => {
    const csv = samplesToCsv([
      {
        externalId: 'a,b',
        prompt: 'say "hi"',
        expectedAnswer: 'x',
        actualAnswer: 'y',
        modelName: 'm',
        metadata: '{}',
      },
    ]);
    const lines = csv.split('\n');
    expect(lines[0]).toBe('externalId,prompt,expectedAnswer,actualAnswer,modelName,metadata');
    expect(lines[1]).toContain('"a,b"');
    expect(lines[1]).toContain('"say ""hi"""');
  });
});

describe('export functions', () => {
  it('exposes exportDatasetJson/exportRunJson/samplesToCsv/resultsToCsv as functions', () => {
    expect(typeof exportDatasetJson).toBe('function');
    expect(typeof exportRunJson).toBe('function');
    expect(typeof samplesToCsv).toBe('function');
    expect(typeof resultsToCsv).toBe('function');
  });

  it('exportDatasetJson throws "Dataset not found" for a missing id', async () => {
    await expect(exportDatasetJson('does-not-exist')).rejects.toThrow('Dataset not found');
  });

  it('exportRunJson throws "Run not found" for a missing id', async () => {
    await expect(exportRunJson('does-not-exist')).rejects.toThrow('Run not found');
  });
});
