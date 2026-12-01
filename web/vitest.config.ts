import os from 'os'
import path from 'path'
import { defineConfig } from 'vitest/config'

/**
 * Tests d'intégration du back-office via l'API locale de Payload.
 * Ils démarrent Payload contre une base SQLite jetable et vérifient
 * le comportement réel (pas de simulation).
 * Les fichiers téléversés vont dans un dossier temporaire, jamais dans media-uploads/.
 */
export default defineConfig({
  // Mêmes alias que tsconfig, pour que les tests puissent importer le code de
  // l'application (routes, lib) tel qu'il est écrit. « server-only » lève une
  // erreur hors du bundler Next : on le remplace par son module vide.
  resolve: {
    alias: {
      'server-only': path.resolve(process.cwd(), 'node_modules/server-only/empty.js'),
      '@payload-config': path.resolve(process.cwd(), 'src/payload.config.ts'),
      '@': path.resolve(process.cwd(), 'src'),
    },
  },
  test: {
    include: ['src/**/*.int.test.ts', 'src/**/*.unit.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
    hookTimeout: 60_000,
    fileParallelism: false,
    globals: true,
    env: { MEDIA_DIR: path.join(os.tmpdir(), 'ciapol-test-media') },
  },
})
