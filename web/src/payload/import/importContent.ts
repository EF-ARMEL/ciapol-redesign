import fs from 'fs'
import path from 'path'
import { randomUUID } from 'crypto'
import matter from 'gray-matter'
import { splitPage } from '../../lib/page-sections'
import { editorConfigFactory, convertMarkdownToLexical } from '@payloadcms/richtext-lexical'
import type { Payload } from 'payload'

interface ImportResult {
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

type EditorConfig = Awaited<ReturnType<typeof editorConfigFactory.default>>
type LexicalNode = { type: string; children?: LexicalNode[]; [k: string]: unknown }

/** Image Markdown, éventuellement enveloppée dans un lien : `[![alt](src)](url)`. */
const IMAGE_RE = /\[!\[([^\]]*)\]\(\s*([^)\s]+)\s*\)\]\(\s*([^)\s]+)\s*\)|!\[([^\]]*)\]\(\s*([^)\s]+)\s*\)/g

/** Lexical lit mal `***x***` (gras + italique) : on le réécrit `**_x_**`. */
function normalizeMarkdown(md: string): string {
  return md.replace(/\r\n?/g, '\n').replace(/\*\*\*(?=\S)([^*\n]+?)(?<=\S)\*\*\*/g, '**_$1_**')
}

/** Convertit un morceau de Markdown sans image ; retire les paragraphes vides laissés par le découpage. */
async function convertChunk(editorConfig: EditorConfig, markdown: string): Promise<LexicalNode[]> {
  if (markdown.trim() === '') return []
  const { root } = await convertMarkdownToLexical({ editorConfig, markdown })
  return (root.children as LexicalNode[]).filter((n) => !(n.type === 'paragraph' && !n.children?.length))
}

/**
 * Markdown → éditeur riche, images comprises.
 * Le convertisseur de Payload ignore `![](…)` ; les images sont des blocs dans Lexical,
 * on découpe donc le texte autour de chaque image et on insère un vrai bloc image
 * relié au média (téléversé une seule fois). Une image-lien garde son lien en dessous.
 */
export async function markdownToLexical(
  payload: Payload,
  editorConfig: EditorConfig,
  markdown: string,
  ctx: { publicDir: string; alt: string; cache: ImageCache },
) {
  const md = normalizeMarkdown(markdown)
  const children: LexicalNode[] = []
  let last = 0

  for (const m of md.matchAll(IMAGE_RE)) {
    const [whole, linkAlt, linkSrc, href, alt, src] = m
    children.push(...(await convertChunk(editorConfig, md.slice(last, m.index))))
    last = m.index! + whole.length

    const caption = (linkAlt ?? alt ?? '').trim()
    const abs = resolveMediaPath(ctx.publicDir, linkSrc ?? src)
    const id = abs ? await uploadImageCached(payload, abs, caption || ctx.alt, ctx.cache) : null
    if (id != null) {
      children.push({
        type: 'upload',
        version: 3,
        format: '',
        id: randomUUID().replace(/-/g, '').slice(0, 24),
        fields: null,
        relationTo: 'media',
        value: id,
      })
    }
    if (href) {
      children.push(...(await convertChunk(editorConfig, `[${caption || href}](${href})`)))
    }
  }
  children.push(...(await convertChunk(editorConfig, md.slice(last))))

  return {
    root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children },
  }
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
      // Déjà importée : on complète seulement les champs ajoutés depuis (catégories, etc.).
      const doc = existing.docs[0] as { id: number | string; categories?: unknown[] | null }
      if (!doc.categories || doc.categories.length === 0) {
        await payload.update({
          collection: 'articles',
          id: doc.id,
          overrideAccess: true,
          context: { skipActivityLog: true },
          data: articleExtras(data),
        })
      }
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

    const lexical = await markdownToLexical(payload, editorConfig, content || '', { publicDir, alt: title, cache })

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
        ...articleExtras(data),
        _status: 'published',
      },
    })
    created++
  }

  return { created, skipped, total: files.length }
}

/** Champs d'une page Markdown : en-tête + introduction + sections, texte inchangé. */
export function pageFields(data: Record<string, unknown>, content: string) {
  const { intro, sections } = splitPage(content)
  return {
    route: data.route ? String(data.route) : undefined,
    description: data.description ? String(data.description) : undefined,
    sourceUrl: data.sourceUrl ? String(data.sourceUrl) : undefined,
    images: Array.isArray(data.images) ? data.images.map((p) => ({ path: String(p) })) : [],
    intro,
    sections,
  }
}

/** Catégories, mots-clés, vidéos et documents d'une actualité Markdown. */
export function articleExtras(data: Record<string, unknown>) {
  const list = (v: unknown) => (Array.isArray(v) ? v.map(String).filter(Boolean) : [])
  const docs = Array.isArray(data.documents) ? (data.documents as { label?: unknown; url?: unknown }[]) : []
  return {
    categories: list(data.categories),
    tags: list(data.tags),
    videos: list(data.videos).map((url) => ({ url })),
    documents: docs
      .filter((d) => d && d.url)
      .map((d) => ({ label: String(d.label || d.url), url: String(d.url) })),
  }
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
    // Fins de ligne normalisées comme le fait le site (src/lib/content.ts).
    const raw = fs.readFileSync(path.join(pagesDir, file), 'utf8').replace(/\r\n?/g, '\n')
    const { data, content } = matter(raw)
    const slug = String(data.slug || file.replace(/\.md$/, ''))

    const existing = await payload.find({
      collection: 'pages',
      where: { slug: { equals: slug } },
      limit: 1,
      overrideAccess: true,
    })
    if (existing.totalDocs > 0) {
      // Déjà importée : on complète seulement les sections si elles manquent.
      const doc = existing.docs[0] as { id: number | string; sections?: unknown[] | null; intro?: string | null }
      if (!doc.sections?.length && !doc.intro) {
        await payload.update({
          collection: 'pages',
          id: doc.id,
          overrideAccess: true,
          context: { skipActivityLog: true },
          data: pageFields(data, content),
        })
      }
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
    const lexical = await markdownToLexical(payload, editorConfig, content || '', { publicDir, alt: title, cache })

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
        ...pageFields(data, content),
        _status: 'published',
      },
    })
    created++
  }

  return { created, skipped, total: files.length }
}
