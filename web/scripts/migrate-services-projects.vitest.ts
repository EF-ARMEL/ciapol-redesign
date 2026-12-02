import { it, expect } from 'vitest'
import { getPayload, type Payload } from 'payload'
import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import { splitPage } from '../src/lib/page-sections'

/**
 * Reprise des pages « Services » et « Projets » dans leurs fiches (collections
 * Services et Projects) : le site ne lit plus que les fiches.
 * - Une fiche absente est créée depuis sa page.
 * - Une fiche qui a déjà du texte n'est JAMAIS écrasée : la reprise ne remplit
 *   que les fiches vides, les modifications faites dans l'administration
 *   restent intactes.
 * - Les bannières ne sont téléversées que si elles manquent à la médiathèque.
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

const TARGETS = [
  { collection: 'services' as const, prefix: 'services', slugs: ['cipomar', 'lce', 'unipol', 'sdiic', 'sdgsp-vae'] },
  { collection: 'projects' as const, prefix: 'projets', slugs: ['giamsuc', 'rno', 'one-health', 'ucp-lac-yakro', 'ccac'] },
]

/** Image de fond de la première section (le hero de la page). */
function heroBg(markdown: string): string | null {
  const m = markdown.match(/<!--\s*bg:\s*(\S+)\s*-->/)
  return m ? m[1] : null
}

/** Image déjà dans la médiathèque, retrouvée par son nom de fichier. */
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
 * citées que dans un commentaire `<!-- bg: … -->` des pages : l'import initial
 * ne les avait pas téléversées. On les ajoute ici une seule fois.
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

type Row = { id: number | string; sections?: unknown[] | null; mission?: string | null; cover?: unknown }

it('reprend les pages Services et Projets dans leurs fiches', async () => {
  const { default: config } = await import('../src/payload.config')
  const payload = await getPayload({ config })
  const web = process.cwd()
  const pagesDir = path.join(web, 'content', 'pages')
  const publicDir = path.join(web, 'public')
  const abs = (p: string) => path.join(publicDir, p.replace(/^\//, ''))
  const counts: Record<string, { total: number; created: number; filled: number; untouched: number }> = {}

  for (const target of TARGETS) {
    const stat = { total: 0, created: 0, filled: 0, untouched: 0 }

    for (const slug of target.slugs) {
      const file = path.join(pagesDir, `${target.prefix}-${slug}.md`)
      const { data, content } = matter(fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n'))
      // Sections reprises telles quelles : le site retrouve exactement sa page.
      const sections = splitPage(content).sections.map((s) => ({
        name: s.name,
        marker: s.marker,
        markdown: s.markdown,
      }))
      const title = String(data.title || slug)
      const mission = data.description ? String(data.description) : undefined
      const bg = heroBg(content) ?? (Array.isArray(data.images) ? String(data.images[0]) : '')
      const coverId = bg ? await ensureMedia(payload, abs(bg), title) : null

      const existing = await payload.find({
        collection: target.collection,
        where: { slug: { equals: slug } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      const row = existing.docs[0] as Row | undefined

      if (!row) {
        await payload.create({
          collection: target.collection,
          data: {
            title,
            slug,
            ...(target.collection === 'services' ? { acronym: title } : {}),
            mission,
            ...(coverId != null ? { cover: coverId } : {}),
            sections,
            _status: 'published',
          },
          overrideAccess: true,
          context: { skipActivityLog: true },
        })
        stat.created++
        continue
      }

      // Fiche déjà remplie : on n'y touche pas, l'administration fait foi.
      if (row.sections?.length) {
        stat.untouched++
        continue
      }

      // Fiche vide : on la remplit, sans écraser un champ déjà saisi.
      await payload.update({
        collection: target.collection,
        id: row.id,
        data: {
          sections,
          ...(!row.mission && mission ? { mission } : {}),
          ...(!row.cover && coverId != null ? { cover: coverId } : {}),
        },
        overrideAccess: true,
        context: { skipActivityLog: true },
      })
      stat.filled++
    }

    const { totalDocs } = await payload.find({ collection: target.collection, limit: 0, overrideAccess: true })
    stat.total = totalDocs
    counts[target.collection] = stat
  }

  console.log('FICHES', counts)
  expect(counts.services.total).toBeGreaterThanOrEqual(5)
  expect(counts.projects.total).toBeGreaterThanOrEqual(5)
  await payload.db?.destroy?.()
}, 900_000)
