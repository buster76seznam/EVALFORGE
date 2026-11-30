import { afterAll, beforeAll, beforeEach, describe, it, expect } from 'vitest';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { setupTestDb, teardownTestDb } from './setup';
import type { PrismaClient } from '@prisma/client';

const ROOT = resolve(__dirname, '..', '..');
const WIN = process.platform === 'win32';
const BIN = (name: string) => join(ROOT, 'node_modules', '.bin', WIN ? `${name}.cmd` : name);
const TEST_DB_URL = 'file:./test.db';

// .bin wrappers on Windows are .cmd scripts; run them through cmd.exe.
function execBin(name: string, args: string[], opts: Parameters<typeof execFileSync>[2]): string {
  const bin = BIN(name);
  if (WIN) {
    return execFileSync('cmd', ['/c', bin, ...args], opts) as string;
  }
  return execFileSync(bin, args, opts) as string;
}

let prisma: PrismaClient;
let serverProc: ReturnType<typeof spawn> | null = null;
let serverLogs = '';
let port = 0;
let baseUrl = '';

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const p = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(p));
    });
  });
}

function check(code: number, stderr: string, label: string): void {
  if (code !== 0) {
    throw new Error(label + " failed (exit code " + code + "): " + stderr);
  }
}

function runCli(args: string[]): { code: number; stdout: string; stderr: string } {
  try {
    const stdout = execBin('tsx', ['cli/index.ts', ...args], {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, EVALFORGE_API_BASE: baseUrl },
      maxBuffer: 100 * 1024 * 1024,
      timeout: 180000,
    });
    return { code: 0, stdout, stderr: '' };
  } catch (err: any) {
    return {
      code: err.status ?? 1,
      stdout: err.stdout ?? '',
      stderr: err.stderr ?? '',
    };
  }
}

function serverReady(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get(`${baseUrl}/api/datasets`, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1500, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForReady(timeoutMs = 120000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (serverProc && serverProc.exitCode !== null) {
      throw new Error(`Next.js server exited early (code ${serverProc.exitCode}). Logs:\n${serverLogs}`);
    }
    if (await serverReady()) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Next.js server did not become ready on ${baseUrl}. Logs:\n${serverLogs}`);
}

function stopServer(): void {
  if (!serverProc || serverProc.exitCode !== null) return;
  try {
    if (WIN) {
      execFileSync('taskkill', ['/T', '/F', '/PID', String(serverProc.pid)], { stdio: 'ignore' });
    } else {
      serverProc.kill('SIGTERM');
    }
  } catch {
    try {
      serverProc.kill();
    } catch {
      // ignore
    }
  }
  serverProc = null;
}

const csv = [
  'externalId,prompt,expectedAnswer,actualAnswer,modelName,metadata',
  'e1,What is 2+2?,4,4,gpt,{"k":1}',
  'e2,Capital of France?,Paris,Paris,gpt,',
].join('\n');

const config = {
  metrics: [
    { kind: 'exactMatch', config: { threshold: 0.5, normalization: { caseSensitive: false, whitespaceNormalize: true } } },
    { kind: 'tokenF1', config: { threshold: 0.5, normalization: { caseSensitive: false, whitespaceNormalize: true } } },
    { kind: 'requiredKeywords', config: { threshold: 0.5, keywords: ['cat'], normalization: { caseSensitive: false, whitespaceNormalize: true } } },
    { kind: 'maxLength', config: { threshold: 0.5, limit: 100, unit: 'char' } },
    { kind: 'jsonValidity', config: { threshold: 0.5 } },
  ],
  weights: { exactMatch: 0.2, tokenF1: 0.2, requiredKeywords: 0.2, maxLength: 0.2, jsonValidity: 0.2 },
  overallThreshold: 0.7,
};

describe('CLI integration', () => {
  beforeAll(async () => {
    prisma = setupTestDb();
    process.env.DATABASE_URL = TEST_DB_URL;

    port = await freePort();
    baseUrl = `http://localhost:${port}`;

    execBin('next', ['build'], {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, DATABASE_URL: TEST_DB_URL },
      maxBuffer: 200 * 1024 * 1024,
      timeout: 600000,
    });

    const serverCmd = WIN ? 'cmd' : BIN('next');
    const serverArgs = WIN ? ['/c', BIN('next'), 'start', '-p', String(port)] : ['start', '-p', String(port)];
    serverProc = spawn(serverCmd, serverArgs, {
      cwd: ROOT,
      env: { ...process.env, DATABASE_URL: TEST_DB_URL },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    serverProc.stdout?.on('data', (d) => {
      serverLogs += d.toString();
    });
    serverProc.stderr?.on('data', (d) => {
      serverLogs += d.toString();
    });

    await waitForReady();
  }, 600000);

  afterAll(async () => {
    stopServer();
    await teardownTestDb(prisma);
  });

  beforeEach(async () => {
    await prisma.evaluationResult.deleteMany();
    await prisma.evaluationRun.deleteMany();
    await prisma.datasetSample.deleteMany();
    await prisma.dataset.deleteMany();
  });

  it('dataset list -> import -> list -> run create -> list -> show -> export', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'evalforge-cli-'));
    const csvPath = join(dir, 'samples.csv');
    const configPath = join(dir, 'config.json');
    writeFileSync(csvPath, csv);
    writeFileSync(configPath, JSON.stringify(config));

    try {
      const listEmpty = runCli(['dataset', 'list']);
      check(listEmpty.code, listEmpty.stderr, 'dataset list (initially empty)');
      expect(await prisma.dataset.count()).toBe(0);

      const imported = runCli(['dataset', 'import', csvPath, '--name', 'CLI DS']);
      check(imported.code, imported.stderr, 'dataset import');
      expect(imported.stdout).toContain('imported');
      const ds = await prisma.dataset.findFirst({ where: { name: 'CLI DS' } });
      expect(ds).not.toBeNull();
      expect(await prisma.datasetSample.count()).toBeGreaterThan(0);

      const listAfterImport = runCli(['dataset', 'list']);
      check(listAfterImport.code, listAfterImport.stderr, 'dataset list (after import)');
      expect(await prisma.dataset.count()).toBe(1);

      const created = runCli(['run', 'create', '--dataset', ds!.id, '--config', configPath]);
      check(created.code, created.stderr, 'run create');
      expect(created.stdout).toMatch(/Created run /);
      const run = await prisma.evaluationRun.findFirst({
        where: { datasetId: ds!.id },
        orderBy: { createdAt: 'desc' },
      });
      expect(run).not.toBeNull();
      expect(run?.status).toBe('completed');

      const listRuns = runCli(['run', 'list']);
      check(listRuns.code, listRuns.stderr, 'run list');
      expect(await prisma.evaluationRun.count()).toBe(1);

      const show = runCli(['run', 'show', run!.id]);
      check(show.code, show.stderr, 'run show');
      expect(show.stdout).toContain(run!.id);

      const exported = runCli(['run', 'export', run!.id]);
      check(exported.code, exported.stderr, 'run export');
      expect(exported.stdout).toContain('exportedAt');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120000);
});
