import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
import { setupTestDb, teardownTestDb } from './setup';
import { importFromCsv } from '@/services/import.service';
import type { PrismaClient } from '@prisma/client';

let prisma: PrismaClient;

beforeAll(() => {
  prisma = setupTestDb();
});

afterAll(async () => {
  await teardownTestDb(prisma);
});

beforeEach(async () => {
  await prisma.evaluationResult.deleteMany();
  await prisma.evaluationRun.deleteMany();
  await prisma.datasetSample.deleteMany();
  await prisma.dataset.deleteMany();
});

describe('dataset persistence', () => {
  it('creates a dataset that persists with id/name/category/timestamps', async () => {
    const ds = await prisma.dataset.create({
      data: { name: 'Test Dataset', category: 'qa', description: 'desc' },
    });
    expect(ds.id).toBeTruthy();
    expect(ds.name).toBe('Test Dataset');
    expect(ds.category).toBe('qa');
    expect(ds.createdAt).toBeInstanceOf(Date);
    expect(ds.updatedAt).toBeInstanceOf(Date);

    const found = await prisma.dataset.findUnique({ where: { id: ds.id } });
    expect(found).not.toBeNull();
    expect(found?.name).toBe('Test Dataset');
    expect(found?.category).toBe('qa');
  });

  it('creates samples via importFromCsv + createMany and counts them', async () => {
    const ds = await prisma.dataset.create({ data: { name: 'CSV DS' } });
    const csv = [
      'externalId,prompt,expectedAnswer,actualAnswer,modelName,metadata',
      'e1,What is 2+2?,4,4,gpt,{"k":1}',
      'e2,Capital of France?,Paris,Paris,gpt,',
    ].join('\n');
    const result = importFromCsv(csv);
    expect(result.errors).toHaveLength(0);
    expect(result.valid).toHaveLength(2);

    await prisma.datasetSample.createMany({
      data: result.valid.map((s) => ({
        datasetId: ds.id,
        externalId: s.externalId,
        prompt: s.prompt,
        expectedAnswer: s.expectedAnswer,
        actualAnswer: s.actualAnswer,
        modelName: s.modelName,
        metadata: JSON.stringify(s.metadata),
      })),
    });

    const count = await prisma.datasetSample.count({ where: { datasetId: ds.id } });
    expect(count).toBe(2);
  });

  it('fetches dataset detail with samples relation', async () => {
    const ds = await prisma.dataset.create({ data: { name: 'Detail DS' } });
    await prisma.datasetSample.createMany({
      data: [
        { datasetId: ds.id, externalId: 'a', prompt: 'p1', expectedAnswer: 'e', actualAnswer: 'a', modelName: 'm', metadata: '{}' },
        { datasetId: ds.id, externalId: 'b', prompt: 'p2', expectedAnswer: 'e', actualAnswer: 'a', modelName: 'm', metadata: '{}' },
      ],
    });

    const detail = await prisma.dataset.findUnique({
      where: { id: ds.id },
      include: { samples: true },
    });
    expect(detail).not.toBeNull();
    expect(detail?.samples).toHaveLength(2);
    expect(detail?.samples.every((s) => s.datasetId === ds.id)).toBe(true);
  });
});

describe('referential integrity', () => {
  it('deleting a dataset referenced by an EvaluationRun fails (FK constraint)', async () => {
    const ds = await prisma.dataset.create({ data: { name: 'Run DS' } });
    await prisma.evaluationRun.create({
      data: {
        name: 'run1',
        datasetId: ds.id,
        status: 'completed',
        configuration: '{}',
        aggregateMetrics: '{}',
        sampleCount: 0,
        passedCount: 0,
        failedCount: 0,
      },
    });

    const err: any = await prisma.dataset
      .delete({ where: { id: ds.id } })
      .then(() => null)
      .catch((e) => e);

    expect(err).not.toBeNull();
    // Prisma maps a foreign-key/restrict violation to P2003.
    expect(err.code === 'P2003' || /constraint|foreign key/i.test(String(err.message))).toBe(true);

    const still = await prisma.dataset.findUnique({ where: { id: ds.id } });
    expect(still).not.toBeNull();
  });

  it('deleting a dataset with no runs succeeds and cascades samples', async () => {
    const ds = await prisma.dataset.create({ data: { name: 'Cascade DS' } });
    await prisma.datasetSample.createMany({
      data: [
        { datasetId: ds.id, externalId: 'a', prompt: 'p', expectedAnswer: 'e', actualAnswer: 'a', modelName: 'm', metadata: '{}' },
        { datasetId: ds.id, externalId: 'b', prompt: 'p', expectedAnswer: 'e', actualAnswer: 'a', modelName: 'm', metadata: '{}' },
      ],
    });

    await prisma.dataset.delete({ where: { id: ds.id } });

    const remaining = await prisma.datasetSample.count({ where: { datasetId: ds.id } });
    expect(remaining).toBe(0);
    const dsGone = await prisma.dataset.findUnique({ where: { id: ds.id } });
    expect(dsGone).toBeNull();
  });
});

describe('pagination and ordering', () => {
  it('supports take/skip and orderBy createdAt', async () => {
    const base = new Date('2024-01-01T00:00:00Z').getTime();
    for (let i = 0; i < 3; i++) {
      await prisma.dataset.create({
        data: { name: `DS-${i}`, createdAt: new Date(base + i * 1000) },
      });
    }

    const firstTwo = await prisma.dataset.findMany({ orderBy: { createdAt: 'asc' }, take: 2 });
    expect(firstTwo.map((d) => d.name)).toEqual(['DS-0', 'DS-1']);

    const second = await prisma.dataset.findMany({ orderBy: { createdAt: 'asc' }, skip: 1, take: 1 });
    expect(second.map((d) => d.name)).toEqual(['DS-1']);

    const total = await prisma.dataset.count();
    expect(total).toBe(3);
  });
});
