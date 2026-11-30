import { it, expect } from 'vitest'
import { getPayload } from 'payload'
import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import { pageFields } from '../src/payload/import/importContent'
import { joinPage } from '../src/lib/page-sections'

/**
 * Range chaque page Markdown dans le CMS (en-tête, introduction, sections),
 * puis vérifie que le CMS restitue le fichier à l'identique.
 *   npx vitest run --config vitest.import.config.ts backfill-page-sections
 */
process.env.DATABASE_URI = process.env.DATABASE_URI || `file:${path.resolve('import-real.db')}`
process.env.PAYLOAD_SECRET = process.env.PAYLOAD_SECRET || 'import-dev-secret'

it('range les pages en sections et les restitue à l’identique', async () => {
  const { default: config } = await import('../src/payload.config')
  const payload = await getPayload({ config })
  const dir = path.resolve('content/pages')
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md'))
  const ecarts: string[] = []

  for (const f of files) {
    const slug = f.replace(/\.md$/, '')
    const { data, content } = matter(fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n?/g, '\n'))
    const { docs } = await payload.find({ collection: 'pages', where: { slug: { equals: slug } }, limit: 1, depth: 0, overrideAccess: true })
    if (!docs[0]) throw new Error(`Page absente du CMS : ${slug}`)
    await payload.update({
      collection: 'pages',
      id: docs[0].id,
      overrideAccess: true,
      context: { skipActivityLog: true },
      data: { title: String(data.title ?? slug), ...pageFields(data, content) },
    })

    // Relecture : le CMS doit rendre exactement le fichier.
    const back = (await payload.findByID({ collection: 'pages', id: docs[0].id, depth: 0, overrideAccess: true })) as unknown as {
      title: string; route?: string; description?: string; sourceUrl?: string
      images?: { path: string }[]; intro?: string; sections?: { name: string; marker: string; markdown: string }[]
    }
    const rebuilt = joinPage({ intro: back.intro ?? '', sections: back.sections ?? [] })
    const same =
      rebuilt === content &&
      back.title === String(data.title ?? slug) &&
      (back.route ?? undefined) === (data.route ?? undefined) &&
      (back.description ?? undefined) === (data.description ?? undefined) &&
      (back.sourceUrl ?? undefined) === (data.sourceUrl ?? undefined) &&
      JSON.stringify((back.images ?? []).map((i) => i.path)) === JSON.stringify(data.images ?? [])
    if (!same) ecarts.push(slug)
  }

  console.log('PAGES', { total: files.length, ecarts })
  expect(ecarts).toEqual([])
  await payload.db?.destroy?.()
}, 900_000)
