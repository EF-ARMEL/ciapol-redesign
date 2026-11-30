import { defineConfig } from 'vitest/config'

/** Config des scripts lancés via vitest (hors suite de tests normale) :
 *  import de masse, génération de l'importMap... Filtrer par nom de fichier :
 *  npx vitest run --config vitest.import.config.ts import-all */
export default defineConfig({
  test: {
    include: ['scripts/*.vitest.ts'],
    environment: 'node',
    testTimeout: 1_800_000,
    hookTimeout: 300_000,
    fileParallelism: false,
  },
})
