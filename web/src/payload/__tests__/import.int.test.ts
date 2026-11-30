import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { importArticles } from '../import/importContent'

const dbFile = path.resolve(process.cwd(), 'test-import.db')
process.env.DATABASE_URI = `file:${dbFile}`
process.env.PAYLOAD_SECRET = 'test-secret'

let payload: Payload
let fixtureDir: string
let articlesDir: string
let publicDir: string

beforeAll(async () => {
  for (const f of [dbFile, `${dbFile}-journal`, `${dbFile}-wal`, `${dbFile}-shm`]) {
    if (fs.existsSync(f)) fs.rmSync(f)
  }

  // Jeu d'essai déterministe : une actualité + deux images.
  fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ciapol-import-'))
  articlesDir = path.join(fixtureDir, 'articles')
  publicDir = path.join(fixtureDir, 'public')
  fs.mkdirSync(articlesDir, { recursive: true })
  const mediaDir = path.join(publicDir, 'media')
  fs.mkdirSync(mediaDir, { recursive: true })

  for (const name of ['cover.png', 'g1.png']) {
    await sharp({ create: { width: 12, height: 12, channels: 3, background: '#2d6a4f' } })
      .png()
      .toFile(path.join(mediaDir, name))
  }

  const md = `---
title: "Dépollution de la lagune Ébrié"
slug: "depollution-lagune-ebrie"
date: "2024-05-01T10:00:00+00:00"
author: "Service Communication"
excerpt: "Un chapeau de test."
cover: "/media/cover.png"
images: ["/media/g1.png"]
---
# Un sous-titre

Un **paragraphe** avec du contenu.
`
  fs.writeFileSync(path.join(articlesDir, 'depollution-lagune-ebrie.md'), md)

  const { default: config } = await import('../../payload.config')
  payload = await getPayload({ config })
})

afterAll(async () => {
  if (fixtureDir && fs.existsSync(fixtureDir)) fs.rmSync(fixtureDir, { recursive: true, force: true })
  await payload?.db?.destroy?.()
})

describe('Import du contenu existant', () => {
  it('importe une actualité avec son image de couverture et son contenu', async () => {
    const res = await importArticles(payload, { articlesDir, publicDir })
    expect(res.created).toBe(1)

    const found = await payload.find({
      collection: 'articles',
      where: { slug: { equals: 'depollution-lagune-ebrie' } },
      depth: 1,
      overrideAccess: true,
    })
    expect(found.totalDocs).toBe(1)
    const article = found.docs[0] as unknown as {
      title: string
      author: string
      _status: string
      cover: unknown
      images: unknown[]
      content?: { root?: { children?: unknown[] } }
    }
    expect(article.title).toBe('Dépollution de la lagune Ébrié')
    expect(article.author).toBe('Service Communication')
    expect(article._status).toBe('published')
    expect(article.cover).toBeTruthy()
    expect(Array.isArray(article.images) && article.images.length).toBe(1)
    // Le Markdown a bien été converti en nœuds de l'éditeur riche.
    expect(article.content?.root?.children?.length).toBeGreaterThan(0)
  })

  it('est idempotent : relancer n’ajoute pas de doublon', async () => {
    const res = await importArticles(payload, { articlesDir, publicDir })
    expect(res.created).toBe(0)
    expect(res.skipped).toBe(1)

    const all = await payload.find({ collection: 'articles', overrideAccess: true })
    expect(all.totalDocs).toBe(1)
  })

  it('ne téléverse chaque image qu’une seule fois (dédoublonnage)', async () => {
    const media = await payload.find({ collection: 'media', overrideAccess: true })
    // 2 images distinctes dans le jeu d'essai.
    expect(media.totalDocs).toBe(2)
  })
})
