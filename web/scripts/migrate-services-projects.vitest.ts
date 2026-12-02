import { it, expect } from 'vitest'
import { getPayload, type Payload } from 'payload'
import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import { editorConfigFactory } from '@payloadcms/richtext-lexical'
import { markdownToLexical } from '../src/payload/import/importContent'
import { splitPage } from '../src/lib/page-sections'

/**
 * Reprise du texte des pages « Services » et « Projets » dans leurs fiches
 * structurées (collections Services et Projects), pour que l'administration
 * ne les montre plus vides. La page reste la source du site : relancer ce
 * script resynchronise les fiches depuis les pages, sans doublon d'image.
 *   npx vitest run --config vitest.import.config.ts migrate-services-projects
 */
try {
  process.loadEnvFile('.env')
} catch {}
try {
  process.loadEnvFile('.env.local')
} catch {}
process.env.DATABASE_URI =
  process.env.DATABASE_URI || 'postgres://ciapol:ciapol_local@127.0.0.1:5433/ciapol'
process.env.PAYLOAD_SECRET = process.env.PAYLOAD_SECRET || 'import-dev-secret'

/* Sections qui ne sont pas du texte de la fiche : le hero (titre et bannière,
   repris dans les champs), les cartes « Autres services » (liens entre fiches)
   et les listes d'articles (rendues par le site, pas du texte de la fiche). */
const SKIP = new Set([
  'hero',
  'bandeau-titre',
  'autres-services',
  'articles-recents',
  'titre',
  'articles',
  'liste',
])

const TARGETS = [
  { collection: 'services' as const, prefix: 'services', slugs: ['cipomar', 'lce', 'unipol', 'sdiic', 'sdgsp-vae'] },
  { collection: 'projects' as const, prefix: 'projets', slugs: ['giamsuc', 'rno', 'one-health', 'ucp-lac-yakro', 'ccac'] },
]

/** Image de fond de la première section (le hero de la page). */
function heroBg(markdown: string): string | null {
  const m = markdown.match(/<!--\s*bg:\s*(\S+)\s*-->/)
  return m ? m[1] : null
}

/** Image déjà dans la médiathèque (jamais retéléversée). */
async function mediaIdByPath(payload: Payload, absPath: string): Promise<number | string | null> {
  const { docs } = await payload.find({
    collection: 'media',
    where: { filename: { equals: path.basename(absPath) } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return (docs[0]?.id as number | string) ?? null
}

/**
 * Média de la médiathèque pour un fichier de public/. Les bannières ne sont
 * citées que dans un commentaire `<!-- bg: … -->` de la page : l'import
 * initial ne les avait donc pas téléversées. On les ajoute ici une seule fois.
 */
async function ensureMedia(payload: Payload, absPath: string, alt: string): Promise<number | string | null> {
  if (!fs.existsSync(absPath)) return null
  const existing = await mediaIdByPath(payload, absPath)
  if (existing != null) return existing
  const media = await payload.create({
    collection: 'media',
    data: { alt },
    filePath: absPath,
    overrideAccess: true,
    context: { skipActivityLog: true },
  })
  return media.id
}

it('reprend les pages Services et Projets dans leurs fiches', async () => {
  const { default: config } = await import('../src/payload.config')
  const payload = await getPayload({ config })
  const web = process.cwd()
  const pagesDir = path.join(web, 'content', 'pages')
  const publicDir = path.join(web, 'public')
  const editorConfig = await editorConfigFactory.default({ config: payload.config })
  const counts: Record<string, number> = {}

  for (const target of TARGETS) {
    const cache = new Map<string, string | number>()

    for (const slug of target.slugs) {
      const file = path.join(pagesDir, `${target.prefix}-${slug}.md`)
      const { data, content } = matter(fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n'))
      // Les lignes <!-- … --> sont des notes de relevé : jamais dans la fiche.
      const text = splitPage(content)
        .sections.filter((s) => !SKIP.has(s.name))
        .map((s) => s.markdown.replace(/<!--[\s\S]*?-->/g, '').trim())
        .filter(Boolean)
        .join('\n\n')

      const title = String(data.title || slug)
      const bg = heroBg(content) ?? (Array.isArray(data.images) ? String(data.images[0]) : '')
      const abs = (p: string) => path.join(publicDir, p.replace(/^\//, ''))

      // Images du texte : réutilisées depuis la médiathèque, jamais recréées.
      const used = [...text.matchAll(/!\[[^\]]*\]\(\s*([^)\s]+)\s*\)/g)].map((m) => m[1])
      for (const p of used) {
        const file = abs(p)
        if (cache.has(file)) continue
        const id = await mediaIdByPath(payload, file)
        if (id != null) cache.set(file, id)
      }

      const coverId = bg ? await ensureMedia(payload, abs(bg), title) : null
      const lexical = await markdownToLexical(payload, editorConfig, text, { publicDir, alt: title, cache })

      const fields = {
        title,
        slug,
        mission: data.description ? String(data.description) : undefined,
        ...(coverId != null ? { cover: coverId } : {}),
        content: lexical,
        _status: 'published' as const,
      }
      const values = target.collection === 'services' ? { ...fields, acronym: title } : fields

      const existing = await payload.find({
        collection: target.collection,
        where: { slug: { equals: slug } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })

      if (existing.docs[0]) {
        await payload.update({
          collection: target.collection,
          id: existing.docs[0].id,
          data: values,
          overrideAccess: true,
          context: { skipActivityLog: true },
        })
      } else {
        await payload.create({
          collection: target.collection,
          data: values,
          overrideAccess: true,
          context: { skipActivityLog: true },
        })
      }
    }

    const { totalDocs } = await payload.find({ collection: target.collection, limit: 0, overrideAccess: true })
    counts[target.collection] = totalDocs
  }

  console.log('FICHES', counts)
  expect(counts.services).toBeGreaterThanOrEqual(5)
  expect(counts.projects).toBeGreaterThanOrEqual(5)
  await payload.db?.destroy?.()
}, 900_000)
