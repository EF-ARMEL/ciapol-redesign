import { defineConfig } from 'vitest/config'

/** Config dédiée à l'import de masse (hors suite de tests normale). */
export default defineConfig({
  test: {
    include: ['scripts/import-all.vitest.ts'],
    environment: 'node',
    testTimeout: 1_800_000,
    hookTimeout: 300_000,
    fileParallelism: false,
  },
})
