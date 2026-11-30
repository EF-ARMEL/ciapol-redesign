import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { importArticles, importPages } from '../import/importContent'

/**
 * Le contenu réel contient des images dans le corps du texte (`![](…)`),
 * des images-liens (logos partenaires) et du gras-italique (`***…***`).
 * Elles doivent devenir de vrais blocs image de l'éditeur, jamais du Markdown brut.
 */
const dbFile = path.resolve(process.cwd(), 'test-import-inline.db')
process.env.DATABASE_URI = `file:${dbFile}`
process.env.PAYLOAD_SECRET = 'test-secret'

let payload: Payload
let fixtureDir: string
let articlesDir: string
let pagesDir: string
let publicDir: string

type Node = {
  type: string
  text?: string
  format?: number
  id?: string
  relationTo?: string
  value?: unknown
  fields?: { url?: string } | null
  children?: Node[]
}
type ImportedDoc = { content: { root: Node }; images: unknown[] }

const walk = (n: Node, out: Node[] = []): Node[] => {
  out.push(n)
  for (const c of n.children ?? []) walk(c, out)
  return out
}
const nodesOf = (doc: ImportedDoc) => walk(doc.content.root)
const textOf = (doc: ImportedDoc) =>
  nodesOf(doc)
    .filter((n) => n.type === 'text')
    .map((n) => n.text)
    .join(' ')
// Recherche par texte alternatif : le nom de fichier peut être suffixé (-1) si le fichier existe déjà.
const mediaIdByAlt = async (alt: string) => {
  const r = await payload.find({ collection: 'media', where: { alt: { equals: alt } }, overrideAccess: true })
  return r.docs[0]?.id
}

beforeAll(async () => {
  for (const f of [dbFile, `${dbFile}-journal`, `${dbFile}-wal`, `${dbFile}-shm`]) {
    if (fs.existsSync(f)) fs.rmSync(f)
  }
  fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ciapol-inline-'))
  articlesDir = path.join(fixtureDir, 'articles')
  pagesDir = path.join(fixtureDir, 'pages')
  publicDir = path.join(fixtureDir, 'public')
  const mediaDir = path.join(publicDir, 'media')
  for (const d of [articlesDir, pagesDir, mediaDir]) fs.mkdirSync(d, { recursive: true })

  for (const name of ['corps1.png', 'corps2.png', 'logo.png']) {
    await sharp({ create: { width: 12, height: 12, channels: 3, background: '#1b4332' } })
      .png()
      .toFile(path.join(mediaDir, name))
  }

  fs.writeFileSync(
    path.join(articlesDir, 'visite.md'),
    `---
title: "Visite"
slug: "visite"
images: ["/media/corps1.png"]
---
***Gras italique***

![](/media/corps1.png)

Texte avant ![Une légende](/media/corps2.png) après.

Fin.
`,
  )
  fs.writeFileSync(
    path.join(pagesDir, 'accueil.md'),
    `---
title: "Accueil"
slug: "accueil"
---
Nos partenaires :

[![Agence partenaire](/media/logo.png)](https://partenaire.example/)
`,
  )

  const { default: config } = await import('../../payload.config')
  payload = await getPayload({ config })
})

afterAll(async () => {
  if (fixtureDir && fs.existsSync(fixtureDir)) fs.rmSync(fixtureDir, { recursive: true, force: true })
  await payload?.db?.destroy?.()
})

describe('Import : images et mise en forme dans le corps du texte', () => {
  it('convertit les images du corps en blocs image liés aux médias', async () => {
    await importArticles(payload, { articlesDir, publicDir })
    const { docs } = await payload.find({ collection: 'articles', where: { slug: { equals: 'visite' } }, depth: 0, overrideAccess: true })
    const article = docs[0] as unknown as ImportedDoc

    const uploads = nodesOf(article).filter((n) => n.type === 'upload')
    expect(uploads).toHaveLength(2)
    expect(uploads.every((u) => u.relationTo === 'media' && typeof u.id === 'string' && u.id.length > 0)).toBe(true)
    // 1re image = celle de la galerie (même fichier), 2e = celle qui porte la légende.
    expect(uploads.map((u) => u.value)).toEqual([article.images[0], await mediaIdByAlt('Une légende')])

    // Plus aucune trace de Markdown d'image ; le texte autour est conservé.
    const text = textOf(article)
    expect(text).not.toContain('![')
    expect(text).toContain('Texte avant')
    expect(text).toContain('après.')
    expect(text).toContain('Fin.')
  })

  it('réutilise le même média pour une image présente en galerie et dans le texte', async () => {
    const media = await payload.find({ collection: 'media', overrideAccess: true })
    expect(media.totalDocs).toBe(2)
  })

  it('rend le gras-italique sans astérisque visible', async () => {
    const { docs } = await payload.find({ collection: 'articles', where: { slug: { equals: 'visite' } }, depth: 0, overrideAccess: true })
    const article = docs[0] as unknown as ImportedDoc
    const node = nodesOf(article).find((n) => n.type === 'text' && n.text?.includes('Gras italique'))
    expect(node?.text).toBe('Gras italique')
    // Lexical : 1 = gras, 2 = italique.
    expect((node!.format! & 3)).toBe(3)
    expect(textOf(article)).not.toContain('*')
  })

  it('garde le lien d’une image-lien (logo partenaire) sans Markdown brut', async () => {
    await importPages(payload, { pagesDir, publicDir })
    const { docs } = await payload.find({ collection: 'pages', where: { slug: { equals: 'accueil' } }, depth: 0, overrideAccess: true })
    const page = docs[0] as unknown as ImportedDoc

    const uploads = nodesOf(page).filter((n) => n.type === 'upload')
    expect(uploads.map((u) => u.value)).toEqual([await mediaIdByAlt('Agence partenaire')])
    const link = nodesOf(page).find((n) => n.type === 'link')
    expect(link?.fields?.url).toBe('https://partenaire.example/')
    expect(textOf(page)).toContain('Agence partenaire')
    expect(textOf(page)).not.toContain('![')
  })
})
