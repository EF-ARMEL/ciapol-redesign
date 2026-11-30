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
