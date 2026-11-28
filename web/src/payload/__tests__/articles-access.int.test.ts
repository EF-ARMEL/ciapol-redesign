import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import path from 'path'
import fs from 'fs'

const dbFile = path.resolve(process.cwd(), 'test-articles-access.db')
process.env.DATABASE_URI = `file:${dbFile}`
process.env.PAYLOAD_SECRET = 'test-secret'

let payload: Payload
let boss: Record<string, unknown>
let redacteur: Record<string, unknown>
let lecteur: Record<string, unknown>

const as = (u: Record<string, unknown>) => ({ ...u, collection: 'users' as const })

beforeAll(async () => {
  for (const f of [dbFile, `${dbFile}-journal`, `${dbFile}-wal`, `${dbFile}-shm`]) {
    if (fs.existsSync(f)) fs.rmSync(f)
  }
  const { default: config } = await import('../../payload.config')
  payload = await getPayload({ config })

  // Comptes créés en mode système (overrideAccess par défaut).
  boss = await payload.create({
    collection: 'users',
    data: { name: 'Boss', email: 'boss@ciapol.ci', password: 'Secret123!', isSuperAdmin: true },
  })
  redacteur = await payload.create({
    collection: 'users',
    data: {
      name: 'Rédacteur',
      email: 'redac@ciapol.ci',
      password: 'Secret123!',
      permissions: ['articles:read', 'articles:create', 'articles:update'],
    },
  })
  lecteur = await payload.create({
    collection: 'users',
    data: {
      name: 'Lecteur',
      email: 'lecteur@ciapol.ci',
      password: 'Secret123!',
      permissions: ['articles:read'],
    },
  })
})

afterAll(async () => {
  // @ts-expect-error destroy existe sur l'adaptateur mais n'est pas typé publiquement
  await payload?.db?.destroy?.()
})

describe('Actualités : droits appliqués', () => {
  it('le rédacteur peut créer un brouillon', async () => {
    const draft = await payload.create({
      collection: 'articles',
      draft: true,
      overrideAccess: false,
      user: as(redacteur),
      data: { title: 'Brouillon du rédacteur', slug: 'brouillon-redacteur', _status: 'draft' },
    })
    expect(draft._status).toBe('draft')
  })

  it('le lecteur ne peut pas créer d’article', async () => {
    await expect(
      payload.create({
        collection: 'articles',
        overrideAccess: false,
        user: as(lecteur),
        data: { title: 'Interdit', slug: 'interdit-lecteur', _status: 'draft' },
      }),
    ).rejects.toThrow()
  })

  it('le rédacteur ne peut PAS publier', async () => {
    const draft = await payload.create({
      collection: 'articles',
      draft: true,
      overrideAccess: false,
      user: as(redacteur),
      data: { title: 'À valider', slug: 'a-valider', _status: 'draft' },
    })
    await expect(
      payload.update({
        collection: 'articles',
        id: draft.id,
        overrideAccess: false,
        user: as(redacteur),
        data: { _status: 'published' },
      }),
    ).rejects.toThrow()
  })

  it('le super-admin publie, et le rédacteur ne peut plus modifier l’article en ligne', async () => {
    const draft = await payload.create({
      collection: 'articles',
      draft: true,
      overrideAccess: false,
      user: as(redacteur),
      data: { title: 'Revue du boss', slug: 'revue-boss', _status: 'draft' },
    })

    const publie = await payload.update({
      collection: 'articles',
      id: draft.id,
      overrideAccess: false,
      user: as(boss),
      data: { _status: 'published' },
    })
    expect(publie._status).toBe('published')

    await expect(
      payload.update({
        collection: 'articles',
        id: draft.id,
        overrideAccess: false,
        user: as(redacteur),
        data: { title: 'Je retouche en douce' },
      }),
    ).rejects.toThrow()
  })
})
