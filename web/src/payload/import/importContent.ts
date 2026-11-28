import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import { editorConfigFactory, convertMarkdownToLexical } from '@payloadcms/richtext-lexical'
import type { Payload } from 'payload'

export interface ImportResult {
  created: number
  skipped: number
  total: number
}

type ImageCache = Map<string, string | number>

/** Téléverse une image une seule fois (dédoublonnage par chemin absolu). */
async function uploadImageCached(
  payload: Payload,
  absPath: string,
  alt: string,
  cache: ImageCache,
): Promise<string | number | null> {
  if (cache.has(absPath)) return cache.get(absPath)!
  if (!fs.existsSync(absPath)) return null
  const media = await payload.create({
    collection: 'media',
    data: { alt },
    filePath: absPath,
    overrideAccess: true,
    context: { skipActivityLog: true },
  })
  cache.set(absPath, media.id)
  return media.id
}

/** Résout un chemin de média du frontmatter (ex. "/media/a/x.jpg") vers le disque. */
function resolveMediaPath(publicDir: string, p: unknown): string | null {
  if (typeof p !== 'string' || p.trim() === '') return null
  return path.join(publicDir, p.replace(/^\//, ''))
}

/**
 * Importe les actualités Markdown existantes dans Payload.
 * - Idempotent : un article dont le `slug` existe déjà est ignoré.
 * - Dédoublonne les images, convertit le Markdown vers l'éditeur riche.
 * - N'écrit pas dans le journal d'activité (import de masse).
 */
export async function importArticles(
  payload: Payload,
  opts: { articlesDir: string; publicDir: string; limit?: number; cache?: ImageCache },
): Promise<ImportResult> {
  const { articlesDir, publicDir, limit, cache = new Map() } = opts
  const editorConfig = await editorConfigFactory.default({ config: payload.config })

  const files = fs
    .readdirSync(articlesDir)
    .filter((f) => f.endsWith('.md'))
    .slice(0, limit ?? Infinity)

  let created = 0
  let skipped = 0

  for (const file of files) {
    const raw = fs.readFileSync(path.join(articlesDir, file), 'utf8')
    const { data, content } = matter(raw)
    const slug = String(data.slug || file.replace(/\.md$/, ''))

    const existing = await payload.find({
      collection: 'articles',
      where: { slug: { equals: slug } },
      limit: 1,
      overrideAccess: true,
    })
    if (existing.totalDocs > 0) {
      skipped++
      continue
    }

    const title = String(data.title || slug)
    const coverAbs = resolveMediaPath(publicDir, data.cover)
    const coverId = coverAbs ? await uploadImageCached(payload, coverAbs, title, cache) : null

    const gallery: (string | number)[] = []
    if (Array.isArray(data.images)) {
      for (const img of data.images) {
        const abs = resolveMediaPath(publicDir, img)
        const id = abs ? await uploadImageCached(payload, abs, title, cache) : null
        if (id != null) gallery.push(id)
      }
    }

    const lexical = await convertMarkdownToLexical({ editorConfig, markdown: content || '' })

    await payload.create({
      collection: 'articles',
      overrideAccess: true,
      context: { skipActivityLog: true },
      data: {
        title,
        slug,
        publishedDate: data.date ? new Date(data.date as string).toISOString() : undefined,
        author: data.author ? String(data.author) : undefined,
        excerpt: data.excerpt ? String(data.excerpt) : undefined,
        cover: coverId ?? undefined,
        images: gallery,
        content: lexical,
        _status: 'published',
      },
    })
    created++
  }

  return { created, skipped, total: files.length }
}

/** Importe les pages Markdown existantes. */
export async function importPages(
  payload: Payload,
  opts: { pagesDir: string; publicDir: string; limit?: number; cache?: ImageCache },
): Promise<ImportResult> {
  const { pagesDir, publicDir, limit, cache = new Map() } = opts
  const editorConfig = await editorConfigFactory.default({ config: payload.config })

  const files = fs
    .readdirSync(pagesDir)
    .filter((f) => f.endsWith('.md'))
    .slice(0, limit ?? Infinity)

  let created = 0
  let skipped = 0

  for (const file of files) {
    const raw = fs.readFileSync(path.join(pagesDir, file), 'utf8')
    const { data, content } = matter(raw)
    const slug = String(data.slug || file.replace(/\.md$/, ''))

    const existing = await payload.find({
      collection: 'pages',
      where: { slug: { equals: slug } },
      limit: 1,
      overrideAccess: true,
    })
    if (existing.totalDocs > 0) {
      skipped++
      continue
    }

    const title = String(data.title || slug)
    // Les pages existantes n'ont pas de `cover` : on prend la 1re image, et
    // `description` sert de résumé.
    const firstImage = Array.isArray(data.images) ? data.images[0] : undefined
    const coverAbs = resolveMediaPath(publicDir, data.cover ?? firstImage)
    const coverId = coverAbs ? await uploadImageCached(payload, coverAbs, title, cache) : null
    const excerpt = data.excerpt ?? data.description
    const lexical = await convertMarkdownToLexical({ editorConfig, markdown: content || '' })

    await payload.create({
      collection: 'pages',
      overrideAccess: true,
      context: { skipActivityLog: true },
      data: {
        title,
        slug,
        excerpt: excerpt ? String(excerpt) : undefined,
        cover: coverId ?? undefined,
        content: lexical,
        _status: 'published',
      },
    })
    created++
  }

  return { created, skipped, total: files.length }
}
