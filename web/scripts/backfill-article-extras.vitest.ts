import { it, expect } from 'vitest'
import { getPayload } from 'payload'
import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import { articleExtras } from '../src/payload/import/importContent'

/**
 * Réécrit catégories, mots-clés, vidéos et documents de chaque actualité
 * à partir de son fichier Markdown, puis vérifie que tout correspond.
 *   npx vitest run --config vitest.import.config.ts backfill-article-extras
 */
process.env.DATABASE_URI = process.env.DATABASE_URI || `file:${path.resolve('import-real.db')}`
process.env.PAYLOAD_SECRET = process.env.PAYLOAD_SECRET || 'import-dev-secret'

it('complète les actualités depuis leurs fichiers', async () => {
  const { default: config } = await import('../src/payload.config')
  const payload = await getPayload({ config })
  const dir = path.resolve('content/articles')
  const expected = new Map<string, ReturnType<typeof articleExtras>>()
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const { data } = matter(fs.readFileSync(path.join(dir, f), 'utf8'))
    expected.set(String(data.slug || f.replace(/\.md$/, '')), articleExtras(data))
  }

  // Une écriture à la fois, dans l'ordre : pas d'écritures concurrentes sur SQLite.
  for (const [slug, extras] of expected) {
    const { docs } = await payload.find({ collection: 'articles', where: { slug: { equals: slug } }, limit: 1, depth: 0, overrideAccess: true })
    if (!docs[0]) throw new Error(`Actualité absente : ${slug}`)
    await payload.update({ collection: 'articles', id: docs[0].id, overrideAccess: true, context: { skipActivityLog: true }, data: extras })
  }

  const { docs } = await payload.find({ collection: 'articles', limit: 500, depth: 0, overrideAccess: true })
  const mismatch = (docs as Record<string, unknown>[]).filter((d) => {
    const e = expected.get(String(d.slug))!
    const urls = ((d.videos as { url: string }[]) ?? []).map((v) => v.url)
    return (
      JSON.stringify(d.categories ?? []) !== JSON.stringify(e.categories) ||
      JSON.stringify(d.tags ?? []) !== JSON.stringify(e.tags) ||
      JSON.stringify(urls) !== JSON.stringify(e.videos.map((v) => v.url)) ||
      ((d.documents as unknown[]) ?? []).length !== e.documents.length
    )
  })
  console.log('BACKFILL', { total: docs.length, ecarts: mismatch.map((d) => d.slug) })
  expect(mismatch).toHaveLength(0)
  await payload.db?.destroy?.()
}, 900_000)
