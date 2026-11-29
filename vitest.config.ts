import { defineConfig } from 'vitest/config'
import path from 'node:path'

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    // Integration tests share a single isolated SQLite file (prisma/test.db) and
    // each file resets it in beforeAll, so files must run sequentially.
    fileParallelism: false,
    // Schema push (prisma db push) can take several seconds on a cold start.
    hookTimeout: 120000,
    testTimeout: 30000,
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@domain': path.resolve(__dirname, './src/domain'),
      '@services': path.resolve(__dirname, './src/services'),
      '@lib': path.resolve(__dirname, './src/lib'),
    },
    setupFiles: ['./tests/setup.ts'],
  },
})
