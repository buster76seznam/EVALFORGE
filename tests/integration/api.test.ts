import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
import { setupTestDb, teardownTestDb } from './setup';
import { NextRequest } from 'next/server';
import { prisma as globalPrisma } from '@/lib/prisma';
import type { PrismaClient } from '@prisma/client';

import { GET as listDatasets, POST as createDataset } from '@/app/api/datasets/route';
import { GET as getDataset, DELETE as deleteDataset } from '@/app/api/datasets/[id]/route';
import { POST as importDataset } from '@/app/api/datasets/[id]/import/route';
import { GET as exportDataset } from '@/app/api/datasets/[id]/export/route';

import { GET as listRuns, POST as createRun } from '@/app/api/runs/route';
import { GET as getRun } from '@/app/api/runs/[id]/route';
import { POST as compareRuns } from '@/app/api/runs/compare/route';
import { GET as exportRun } from '@/app/api/runs/[id]/export/route';

import { GET as getSettings, POST as updateSettings } from '@/app/api/settings/route';

let prisma: PrismaClient;

const JSON_CT = { 'Content-Type': 'application/json' };
const BASE = 'http://localhost';

const norm = { caseSensitive: false, whitespaceNormalize: true };

const validConfig = {
  metrics: [
    { kind: 'exactMatch', config: { threshold: 0.5, normalization: norm } },
    { kind: 'tokenF1', config: { threshold: 0.5, normalization: norm } },
    { kind: 'requiredKeywords', config: { threshold: 0.5, keywords: ['cat'], normalization: norm } },
    { kind: 'maxLength', config: { threshold: 0.5, limit: 100, unit: 'char' } },
    { kind: 'jsonValidity', config: { threshold: 0.5 } },
  ],
  weights: { exactMatch: 0.2, tokenF1: 0.2, requiredKeywords: 0.2, maxLength: 0.2, jsonValidity: 0.2 },
  overallThreshold: 0.7,
};

async function call(handler: (req: NextRequest, ctx?: any) => Promise<Response>, url: string, init?: any, ctx?: any) {
  const res = await handler(new NextRequest(url, init), ctx ?? {});
  return { status: res.status, body: await res.json() };
}

function api(handler: (req: NextRequest, ctx?: any) => Promise<Response>, pathname: string, init?: any, ctx?: any) {
  return call(handler, BASE + pathname, init, ctx);
}

function paramsOf(id: string) {
  return { params: Promise.resolve({ id }) };
}

async function seedDatasetWithSamples(sampleCount = 2) {
  const ds = await prisma.dataset.create({ data: { name: 'Run DS' } });
  for (let i = 0; i < sampleCount; i++) {
    await prisma.datasetSample.create({ data: { datasetId: ds.id, externalId: 'e' + i, prompt: 'p', expectedAnswer: 'a', actualAnswer: 'a', modelName: 'm', metadata: '{}' } });
  }
  return ds;
}

beforeAll(() => {
  prisma = setupTestDb();
});

afterAll(async () => {
  await globalPrisma.$disconnect();
  await teardownTestDb(prisma);
});

beforeEach(async () => {
  await prisma.evaluationResult.deleteMany();
  await prisma.evaluationRun.deleteMany();
  await prisma.datasetSample.deleteMany();
  await prisma.dataset.deleteMany();
  await prisma.workspaceSetting.deleteMany();
});

describe('Dataset API', () => {
  describe('GET /api/datasets', () => {
    it('returns an empty list when no datasets exist', async () => {
      const { status, body } = await api(listDatasets, '/api/datasets');
      expect(status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.datasets).toEqual([]);
      expect(body.data.total).toBe(0);
    });

    it('returns created datasets with pagination metadata', async () => {
      await prisma.dataset.create({ data: { name: 'Alpha', category: 'qa' } });
      await prisma.dataset.create({ data: { name: 'Beta', category: 'qa' } });
      const { status, body } = await api(listDatasets, '/api/datasets');
      expect(status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.datasets).toHaveLength(2);
      expect(body.data.total).toBe(2);
      expect(body.data.page).toBe(1);
      expect(body.data.pageSize).toBe(20);
    });
  });

  describe('POST /api/datasets', () => {
    it('rejects an empty name with 400', async () => {
      const { status, body } = await api(createDataset, '/api/datasets', { method: 'POST', body: JSON.stringify({ name: '' }), headers: JSON_CT });
      expect(status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects an invalid body (non-string name) with 400', async () => {
      const { status, body } = await api(createDataset, '/api/datasets', { method: 'POST', body: JSON.stringify({ name: 123 }), headers: JSON_CT });
      expect(status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects a missing body with 400', async () => {
      const { status, body } = await api(createDataset, '/api/datasets', { method: 'POST', body: JSON.stringify({}), headers: JSON_CT });
      expect(status).toBe(400);
      expect(body.success).toBe(false);
    });

    it('creates a dataset and returns 201', async () => {
      const { status, body } = await api(createDataset, '/api/datasets', { method: 'POST', body: JSON.stringify({ name: 'My DS', description: 'd', category: 'qa' }), headers: JSON_CT });
      expect(status).toBe(201);
      expect(body.success).toBe(true);
      expect(body.data.id).toBeTruthy();
      expect(body.data.name).toBe('My DS');
      expect(body.data.description).toBe('d');
      expect(body.data.category).toBe('qa');
    });
  });

  describe('GET /api/datasets/[id]', () => {
    it('returns 404 for a non-existent dataset', async () => {
      const { status, body } = await api(getDataset, '/api/datasets/does-not-exist', undefined, paramsOf('does-not-exist'));
      expect(status).toBe(404);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('NOT_FOUND');
    });

    it('returns the dataset detail with samples and counts', async () => {
      const ds = await prisma.dataset.create({ data: { name: 'Detail' } });
      await prisma.datasetSample.create({ data: { datasetId: ds.id, externalId: 'e1', prompt: 'p', expectedAnswer: 'a', actualAnswer: 'a', modelName: 'm', metadata: '{}' } });
      const { status, body } = await api(getDataset, '/api/datasets/' + ds.id, undefined, paramsOf(ds.id));
      expect(status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.id).toBe(ds.id);
      expect(body.data.name).toBe('Detail');
      expect(body.data.samples).toHaveLength(1);
      expect(typeof body.data.total).toBe('number');
    });
  });

  describe('DELETE /api/datasets/[id]', () => {
    it('returns 404 for a non-existent dataset', async () => {
      const { status } = await api(deleteDataset, '/api/datasets/missing', undefined, paramsOf('missing'));
      expect(status).toBe(404);
    });

    it('returns 409 when the dataset is referenced by evaluation runs (protected deletion)', async () => {
      const ds = await prisma.dataset.create({ data: { name: 'Protected' } });
      await prisma.evaluationRun.create({ data: { name: 'r1', datasetId: ds.id, status: 'completed', configuration: '{}', aggregateMetrics: '{}', sampleCount: 0, passedCount: 0, failedCount: 0 } });
      const { status, body } = await api(deleteDataset, '/api/datasets/' + ds.id, undefined, paramsOf(ds.id));
      expect(status).toBe(409);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('CONFLICT');
      const still = await prisma.dataset.findUnique({ where: { id: ds.id } });
      expect(still).not.toBeNull();
    });

    it('deletes a dataset with no runs and cascades its samples', async () => {
      const ds = await prisma.dataset.create({ data: { name: 'Temp' } });
      await prisma.datasetSample.create({ data: { datasetId: ds.id, externalId: 'e1', prompt: 'p', expectedAnswer: 'a', actualAnswer: 'a', modelName: 'm', metadata: '{}' } });
      const { status, body } = await api(deleteDataset, '/api/datasets/' + ds.id, undefined, paramsOf(ds.id));
      expect(status).toBe(200);
      expect(body.success).toBe(true);
      const gone = await prisma.dataset.findUnique({ where: { id: ds.id } });
      expect(gone).toBeNull();
      const remaining = await prisma.datasetSample.count({ where: { datasetId: ds.id } });
      expect(remaining).toBe(0);
    });
  });
});

describe('Run API', () => {
  describe('POST /api/runs', () => {
    it('rejects a missing name with 400', async () => {
      const ds = await seedDatasetWithSamples();
      const { status, body } = await api(createRun, '/api/runs', { method: 'POST', body: JSON.stringify({ datasetId: ds.id, config: validConfig }), headers: JSON_CT });
      expect(status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects a missing datasetId with 400', async () => {
      const { status, body } = await api(createRun, '/api/runs', { method: 'POST', body: JSON.stringify({ name: 'r', config: validConfig }), headers: JSON_CT });
      expect(status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects a missing config with 400', async () => {
      const ds = await seedDatasetWithSamples();
      const { status, body } = await api(createRun, '/api/runs', { method: 'POST', body: JSON.stringify({ name: 'r', datasetId: ds.id }), headers: JSON_CT });
      expect(status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects an invalid config structure with 400', async () => {
      const ds = await seedDatasetWithSamples();
      const { status, body } = await api(createRun, '/api/runs', { method: 'POST', body: JSON.stringify({ name: 'r', datasetId: ds.id, config: 'not-an-object' }), headers: JSON_CT });
      expect(status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 404 when the dataset does not exist', async () => {
      const { status, body } = await api(createRun, '/api/runs', { method: 'POST', body: JSON.stringify({ name: 'r', datasetId: 'does-not-exist', config: validConfig }), headers: JSON_CT });
      expect(status).toBe(404);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('NOT_FOUND');
    });

    it('returns 400 when the dataset has no samples', async () => {
      const ds = await prisma.dataset.create({ data: { name: 'Empty DS' } });
      const { status, body } = await api(createRun, '/api/runs', { method: 'POST', body: JSON.stringify({ name: 'r', datasetId: ds.id, config: validConfig }), headers: JSON_CT });
      expect(status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('BAD_REQUEST');
    });

    it('returns an error when config weights do not sum to 1', async () => {
      const ds = await seedDatasetWithSamples();
      const bad = { ...validConfig, weights: { ...validConfig.weights, exactMatch: 0.5 } };
      const { status, body } = await api(createRun, '/api/runs', { method: 'POST', body: JSON.stringify({ name: 'r', datasetId: ds.id, config: bad }), headers: JSON_CT });
      expect(status).toBe(500);
      expect(body.success).toBe(false);
    });

    it('returns an error when config has an invalid threshold', async () => {
      const ds = await seedDatasetWithSamples();
      const bad = { ...validConfig, metrics: [{ ...validConfig.metrics[0], config: { ...validConfig.metrics[0].config, threshold: 1.5 } }] };
      const { status, body } = await api(createRun, '/api/runs', { method: 'POST', body: JSON.stringify({ name: 'r', datasetId: ds.id, config: bad }), headers: JSON_CT });
      expect(status).toBe(400);
      expect(body.success).toBe(false);
    });

    it('creates and completes a run with results, returning 201', async () => {
      const ds = await seedDatasetWithSamples(2);
      const { status, body } = await api(createRun, '/api/runs', { method: 'POST', body: JSON.stringify({ name: 'run-1', datasetId: ds.id, config: validConfig }), headers: JSON_CT });
      expect(status).toBe(201);
      expect(body.success).toBe(true);
      expect(body.data.run.id).toBeTruthy();
      expect(body.data.run.name).toBe('run-1');
      expect(body.data.run.status).toBe('completed');
      expect(body.data.run.datasetId).toBe(ds.id);
      expect(Array.isArray(body.data.results)).toBe(true);
      expect(body.data.results).toHaveLength(2);
      expect(typeof body.data.run.aggregate).toBe('object');
    });
  });

  describe('GET /api/runs', () => {
    it('returns an empty list when no runs exist', async () => {
      const { status, body } = await api(listRuns, '/api/runs');
      expect(status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.runs).toEqual([]);
    });

    it('returns created runs', async () => {
      const ds = await seedDatasetWithSamples();
      await api(createRun, '/api/runs', { method: 'POST', body: JSON.stringify({ name: 'run-1', datasetId: ds.id, config: validConfig }), headers: JSON_CT });
      await api(createRun, '/api/runs', { method: 'POST', body: JSON.stringify({ name: 'run-2', datasetId: ds.id, config: validConfig }), headers: JSON_CT });
      const { status, body } = await api(listRuns, '/api/runs');
      expect(status).toBe(200);
      expect(body.data.runs).toHaveLength(2);
      expect(body.data.total).toBe(2);
    });
  });

  describe('GET /api/runs/[id]', () => {
    it('returns 404 for a non-existent run', async () => {
      const { status, body } = await api(getRun, '/api/runs/does-not-exist', undefined, paramsOf('does-not-exist'));
      expect(status).toBe(404);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('NOT_FOUND');
    });

    it('returns the run with parsed configuration and aggregate metrics', async () => {
      const ds = await seedDatasetWithSamples(1);
      const { body: created } = await api(createRun, '/api/runs', { method: 'POST', body: JSON.stringify({ name: 'run-1', datasetId: ds.id, config: validConfig }), headers: JSON_CT });
      const runId = created.data.run.id;
      const { status, body } = await api(getRun, '/api/runs/' + runId, undefined, paramsOf(runId));
      expect(status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.id).toBe(runId);
      expect(body.data.name).toBe('run-1');
      expect(body.data.status).toBe('completed');
      expect(typeof body.data.configuration).toBe('object');
      expect(typeof body.data.aggregateMetrics).toBe('object');
    });
  });
});

describe('Compare API', () => {
  async function makeCompletedRun(datasetId: string, name: string, config = validConfig) {
    const { body } = await api(createRun, '/api/runs', { method: 'POST', body: JSON.stringify({ name, datasetId, config }), headers: JSON_CT });
    return body.data.run.id;
  }

  describe('POST /api/runs/compare', () => {
    it('rejects less than 2 runIds with 400', async () => {
      const { status, body } = await api(compareRuns, '/api/runs/compare', { method: 'POST', body: JSON.stringify({ runIds: ['r1'] }), headers: JSON_CT });
      expect(status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects an empty runIds array with 400', async () => {
      const { status } = await api(compareRuns, '/api/runs/compare', { method: 'POST', body: JSON.stringify({ runIds: [] }), headers: JSON_CT });
      expect(status).toBe(400);
    });

    it('returns 404 when one or more runs do not exist', async () => {
      const { status, body } = await api(compareRuns, '/api/runs/compare', { method: 'POST', body: JSON.stringify({ runIds: ['missing-a', 'missing-b'] }), headers: JSON_CT });
      expect(status).toBe(404);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('NOT_FOUND');
    });

    it('returns 400 when a run is not completed', async () => {
      const ds = await seedDatasetWithSamples(1);
      const completedId = await makeCompletedRun(ds.id, 'completed-run');
      const pending = await prisma.evaluationRun.create({ data: { name: 'pending-run', datasetId: ds.id, status: 'pending', configuration: '{}', aggregateMetrics: '{}', sampleCount: 0, passedCount: 0, failedCount: 0 } });
      const { status, body } = await api(compareRuns, '/api/runs/compare', { method: 'POST', body: JSON.stringify({ runIds: [completedId, pending.id] }), headers: JSON_CT });
      expect(status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('BAD_REQUEST');
    });

    it('returns a comparison with warnings when runs use different datasets and configs', async () => {
      const ds1 = await seedDatasetWithSamples(1);
      const ds2 = await seedDatasetWithSamples(1);
      const configB = { ...validConfig, weights: { exactMatch: 0.3, tokenF1: 0.3, requiredKeywords: 0.2, maxLength: 0.1, jsonValidity: 0.1 } };
      const id1 = await makeCompletedRun(ds1.id, 'run-on-ds1', validConfig);
      const id2 = await makeCompletedRun(ds2.id, 'run-on-ds2', configB);
      const { status, body } = await api(compareRuns, '/api/runs/compare', { method: 'POST', body: JSON.stringify({ runIds: [id1, id2] }), headers: JSON_CT });
      expect(status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.comparison).toHaveLength(2);
      expect(Array.isArray(body.data.warnings)).toBe(true);
      expect(body.data.warnings.some((w: string) => w.includes('different datasets'))).toBe(true);
    });

    it('returns a comparison without warnings when runs share a dataset and config', async () => {
      const ds = await seedDatasetWithSamples(1);
      const id1 = await makeCompletedRun(ds.id, 'run-a', validConfig);
      const id2 = await makeCompletedRun(ds.id, 'run-b', validConfig);
      const { status, body } = await api(compareRuns, '/api/runs/compare', { method: 'POST', body: JSON.stringify({ runIds: [id1, id2] }), headers: JSON_CT });
      expect(status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.comparison).toHaveLength(2);
      expect(body.data.warnings).toEqual([]);
    });
  });
});

describe('Settings API', () => {
  describe('GET /api/settings', () => {
    it('returns existing settings', async () => {
      const created = await prisma.workspaceSetting.create({ data: { name: 'WF', theme: 'dark' } });
      const { status, body } = await api(getSettings, '/api/settings');
      expect(status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.id).toBe(created.id);
      expect(body.data.theme).toBe('dark');
    });

    it('creates default settings when none exist', async () => {
      const { status, body } = await api(getSettings, '/api/settings');
      expect(status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.id).toBeTruthy();
      expect(body.data.theme).toBe('system');
    });
  });

  describe('POST /api/settings', () => {
    it('rejects an invalid theme with 400', async () => {
      const { status, body } = await api(updateSettings, '/api/settings', { method: 'POST', body: JSON.stringify({ theme: 'neon' }), headers: JSON_CT });
      expect(status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('updates the theme and returns the settings', async () => {
      const { status, body } = await api(updateSettings, '/api/settings', { method: 'POST', body: JSON.stringify({ theme: 'dark' }), headers: JSON_CT });
      expect(status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.theme).toBe('dark');

      const { status: s2, body: b2 } = await api(getSettings, '/api/settings');
      expect(s2).toBe(200);
      expect(b2.data.theme).toBe('dark');
    });
  });
});

describe('Import/Export API', () => {
  const csv = ['externalId,prompt,expectedAnswer,actualAnswer,modelName,metadata', 'e1,Hello,World,World,gpt,{}', 'e2,Hi,There,There,gpt,{}'].join('\n');
  const json = JSON.stringify([{ externalId: 'e1', prompt: 'Hello', expectedAnswer: 'World', actualAnswer: 'World', modelName: 'gpt' }]);

  describe('POST /api/datasets/[id]/import', () => {
    it('rejects missing content with 400', async () => {
      const ds = await prisma.dataset.create({ data: { name: 'Import DS' } });
      const { status, body } = await api(importDataset, '/api/datasets/' + ds.id, { method: 'POST', body: JSON.stringify({ format: 'csv' }), headers: JSON_CT }, paramsOf(ds.id));
      expect(status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects an invalid format with 400', async () => {
      const ds = await prisma.dataset.create({ data: { name: 'Import DS' } });
      const { status, body } = await api(importDataset, '/api/datasets/' + ds.id, { method: 'POST', body: JSON.stringify({ content: 'x', format: 'xml' }), headers: JSON_CT }, paramsOf(ds.id));
      expect(status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 404 when the dataset does not exist', async () => {
      const { status, body } = await api(importDataset, '/api/datasets/does-not-exist', { method: 'POST', body: JSON.stringify({ content: csv, format: 'csv' }), headers: JSON_CT }, paramsOf('does-not-exist'));
      expect(status).toBe(404);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('NOT_FOUND');
    });

    it('imports CSV samples and returns the imported count', async () => {
      const ds = await prisma.dataset.create({ data: { name: 'Import DS' } });
      const { status, body } = await api(importDataset, '/api/datasets/' + ds.id, { method: 'POST', body: JSON.stringify({ content: csv, format: 'csv' }), headers: JSON_CT }, paramsOf(ds.id));
      expect(status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.imported).toBe(2);
      expect(body.data.totalRows).toBe(2);
      expect(Array.isArray(body.data.errors)).toBe(true);
      const count = await prisma.datasetSample.count({ where: { datasetId: ds.id } });
      expect(count).toBe(2);
    });

    it('imports JSON samples successfully', async () => {
      const ds = await prisma.dataset.create({ data: { name: 'Import DS' } });
      const { status, body } = await api(importDataset, '/api/datasets/' + ds.id, { method: 'POST', body: JSON.stringify({ content: json, format: 'json' }), headers: JSON_CT }, paramsOf(ds.id));
      expect(status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.imported).toBe(1);
    });
  });

  describe('GET /api/datasets/[id]/export', () => {
    it('returns 404 when the dataset does not exist', async () => {
      const { status } = await api(exportDataset, '/api/datasets/does-not-exist/export', undefined, paramsOf('does-not-exist'));
      expect(status).toBe(404);
    });

    it('exports a dataset as JSON with 200', async () => {
      const ds = await prisma.dataset.create({ data: { name: 'Export DS' } });
      await prisma.datasetSample.create({ data: { datasetId: ds.id, externalId: 'e1', prompt: 'p', expectedAnswer: 'a', actualAnswer: 'a', modelName: 'm', metadata: '{}' } });
      const { status, body } = await api(exportDataset, '/api/datasets/' + ds.id + '/export', undefined, paramsOf(ds.id));
      expect(status).toBe(200);
      expect(body.dataset.id).toBe(ds.id);
      expect(body.dataset.name).toBe('Export DS');
      expect(Array.isArray(body.dataset.samples)).toBe(true);
      expect(body.dataset.samples).toHaveLength(1);
      expect(body.exportedAt).toBeTruthy();
    });
  });

  describe('GET /api/runs/[id]/export', () => {
    it('returns 404 when the run does not exist', async () => {
      const { status } = await api(exportRun, '/api/runs/does-not-exist/export', undefined, paramsOf('does-not-exist'));
      expect(status).toBe(404);
    });

    it('exports a completed run as JSON with 200', async () => {
      const ds = await seedDatasetWithSamples(1);
      const { body: created } = await api(createRun, '/api/runs', { method: 'POST', body: JSON.stringify({ name: 'run-1', datasetId: ds.id, config: validConfig }), headers: JSON_CT });
      const runId = created.data.run.id;
      const { status, body } = await api(exportRun, '/api/runs/' + runId + '/export', undefined, paramsOf(runId));
      expect(status).toBe(200);
      expect(body.run.id).toBe(runId);
      expect(body.run.name).toBe('run-1');
      expect(body.dataset.id).toBe(ds.id);
      expect(Array.isArray(body.results)).toBe(true);
      expect(body.results).toHaveLength(1);
      expect(body.exportedAt).toBeTruthy();
    });
  });
});

