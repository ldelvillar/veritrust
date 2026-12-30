import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// A zone far from Madrid, so a date that ignores the viewer's zone fails on any machine.
process.env.TZ = 'America/Mexico_City';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // Gives each file its own context without a new process, but only with two or more workers.
    pool: 'vmThreads',
    maxWorkers: Math.max(2, availableParallelism() - 1),
    globals: true,
    // Its files import Next.js without an extension, which only Vite resolves.
    server: { deps: { inline: ['next-intl'] } },
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
});
