import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import path from 'path'
import fs from 'fs'

const dbFile = path.resolve(process.cwd(), 'test-articles.db')
process.env.DATABASE_URI = `file:${dbFile}`
process.env.PAYLOAD_SECRET = 'test-secret'

let payload: Payload

beforeAll(async () => {
  for (const f of [dbFile, `${dbFile}-journal`, `${dbFile}-wal`, `${dbFile}-shm`]) {
    if (fs.existsSync(f)) fs.rmSync(f)
  }
  const { default: config } = await import('../../payload.config')
  payload = await getPayload({ config })
})

afterAll(async () => {
  // @ts-expect-error destroy existe sur l'adaptateur mais n'est pas typé publiquement
  await payload?.db?.destroy?.()
})

describe('Actualités : brouillon, publication, historique', () => {
  it('un brouillon n’est pas visible dans les articles publiés', async () => {
    const draft = await payload.create({
      collection: 'articles',
      draft: true,
      data: { title: 'Dépollution de la lagune', slug: 'depollution-lagune', _status: 'draft' },
    })
    expect(draft.id).toBeTruthy()
    expect(draft._status).toBe('draft')

    const publies = await payload.find({
      collection: 'articles',
      where: { _status: { equals: 'published' } },
      overrideAccess: true,
    })
    expect(publies.totalDocs).toBe(0)
  })

  it('une fois publié, l’article apparaît dans les articles publiés', async () => {
    const draft = await payload.create({
      collection: 'articles',
      draft: true,
      data: { title: 'Atelier parties prenantes', slug: 'atelier-parties-prenantes', _status: 'draft' },
    })

    await payload.update({
      collection: 'articles',
      id: draft.id,
      data: { _status: 'published' },
    })

    const publies = await payload.find({
      collection: 'articles',
      where: { _status: { equals: 'published' } },
      overrideAccess: true,
    })
    expect(publies.docs.some((a) => a.slug === 'atelier-parties-prenantes')).toBe(true)
  })

  it('l’historique des versions est conservé après modification', async () => {
    const draft = await payload.create({
      collection: 'articles',
      draft: true,
      data: { title: 'Titre initial', slug: 'titre-evolutif', _status: 'draft' },
    })

    await payload.update({
      collection: 'articles',
      id: draft.id,
      draft: true,
      data: { title: 'Titre corrigé' },
    })

    const versions = await payload.findVersions({
      collection: 'articles',
      where: { parent: { equals: draft.id } },
      overrideAccess: true,
    })
    expect(versions.totalDocs).toBeGreaterThanOrEqual(2)
  })
})
