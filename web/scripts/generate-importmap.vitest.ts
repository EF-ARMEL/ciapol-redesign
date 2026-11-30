import { it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { generateImportMap } from 'payload'

/**
 * Régénère src/app/(payload)/admin/importMap.js (composants de l'admin et de l'éditeur riche).
 * Remplace `payload generate:importmap`, dont le chargeur tsx plante avec Next 16.
 *   npx vitest run --config vitest.import.config.ts generate-importmap
 * À relancer après tout ajout de champ ou de composant personnalisé dans la config Payload.
 */
process.env.PAYLOAD_SECRET = process.env.PAYLOAD_SECRET || 'importmap-secret'

it("génère l'importMap de l'administration", async () => {
  const { default: config } = await import('../src/payload.config')
  await generateImportMap(await config, { force: true, log: true })
  const file = path.resolve('src/app/(payload)/admin/importMap.js')
  expect(fs.readFileSync(file, 'utf8')).toContain('export const importMap')
}, 120_000)
