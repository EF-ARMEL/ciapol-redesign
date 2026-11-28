import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import path from 'path'
import { importArticles, importPages } from '../src/payload/import/importContent'

/**
 * Exécuteur de l'import réel (toutes les actualités + pages + images).
 * Hors de la suite de tests normale ; lancé à la demande avec sa propre config :
 *   npx vitest run --config vitest.import.config.ts
 * La base est choisie par DATABASE_URI (SQLite en dev, PostgreSQL en prod).
 */
const dbFile = path.resolve(process.cwd(), 'import-real.db')
process.env.DATABASE_URI = process.env.DATABASE_URI || `file:${dbFile}`
process.env.PAYLOAD_SECRET = process.env.PAYLOAD_SECRET || 'import-dev-secret'

let payload: Payload

beforeAll(async () => {
  const { default: config } = await import('../src/payload.config')
  payload = await getPayload({ config })
}, 180_000)

afterAll(async () => {
  // @ts-expect-error destroy non typé publiquement
  await payload?.db?.destroy?.()
})

describe('Import réel du contenu CIAPOL', () => {
  it('importe toutes les actualités et pages existantes', async () => {
    const web = process.cwd()
    const publicDir = path.join(web, 'public')
    const cache = new Map<string, string | number>()

    const articles = await importArticles(payload, {
      articlesDir: path.join(web, 'content', 'articles'),
      publicDir,
      cache,
    })
    const pages = await importPages(payload, {
      pagesDir: path.join(web, 'content', 'pages'),
      publicDir,
      cache,
    })

    // eslint-disable-next-line no-console
    console.log('IMPORT', { articles, pages, imagesUniques: cache.size })

    expect(articles.created + articles.skipped).toBe(articles.total)
    expect(articles.total).toBeGreaterThan(100)
    expect(pages.total).toBeGreaterThan(20)
  }, 1_800_000)
})
