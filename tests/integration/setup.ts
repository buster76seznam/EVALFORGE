import { execSync } from 'node:child_process';
import { existsSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const TEST_DB_URL = 'file:./test.db';

function removeIfExists(filePath: string): void {
  try {
    if (existsSync(filePath)) unlinkSync(filePath);
  } catch {
    // ignore cleanup errors (file may be locked); db push --force-reset recovers
  }
}

function cleanupTestDbFiles(): void {
  const cwd = process.cwd();
  // Prisma resolves SQLite relative paths against the schema dir (prisma/),
  // so clean both the cwd and prisma/ locations to be safe.
  const candidates = [
    path.resolve(cwd, 'test.db'),
    path.resolve(cwd, 'test.db-journal'),
    path.resolve(cwd, 'test.db-wal'),
    path.resolve(cwd, 'test.db-shm'),
    path.resolve(cwd, 'prisma', 'test.db'),
    path.resolve(cwd, 'prisma', 'test.db-journal'),
    path.resolve(cwd, 'prisma', 'test.db-wal'),
    path.resolve(cwd, 'prisma', 'test.db-shm'),
  ];
  for (const c of candidates) removeIfExists(c);
}

// Set DATABASE_URL before any PrismaClient is constructed so the isolated
// test database is always used (never dev.db).
process.env.DATABASE_URL = TEST_DB_URL;
cleanupTestDbFiles();

function pushSchema(): void {
  // --force-reset is the valid Prisma 6 equivalent of the requested --force
  // (non-interactive reset); --skip-generate avoids regenerating the client.
  const args = 'db push --force-reset --skip-generate';
  const env = {
    ...process.env,
    DATABASE_URL: TEST_DB_URL,
    CHECKPOINT_DISABLE: '1',
    PRISMA_HIDE_UPDATE_MESSAGE: '1',
  };
  const localCli = path.resolve(process.cwd(), 'node_modules', 'prisma', 'build', 'index.js');
  if (existsSync(localCli)) {
    // Invoke the local Prisma CLI directly (faster + no npx/network overhead).
    execSync(`"${process.execPath}" "${localCli}" ${args}`, { env, cwd: process.cwd(), stdio: 'pipe' });
  } else {
    execSync(`npx prisma ${args}`, { env, cwd: process.cwd(), stdio: 'pipe' });
  }
}

export function setupTestDb(): PrismaClient {
  process.env.DATABASE_URL = TEST_DB_URL;
  pushSchema();
  return new PrismaClient();
}

export async function teardownTestDb(prisma: PrismaClient): Promise<void> {
  try {
    await prisma.$disconnect();
  } finally {
    cleanupTestDbFiles();
  }
}
