import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import path from 'path'
import fs from 'fs'

const dbFile = path.resolve(process.cwd(), 'test-pages-access.db')
process.env.DATABASE_URI = `file:${dbFile}`
process.env.PAYLOAD_SECRET = 'test-secret'

let payload: Payload
let redacteur: Record<string, unknown>
const as = (u: Record<string, unknown>) => ({ ...u, collection: 'users' as const })

beforeAll(async () => {
  for (const f of [dbFile, `${dbFile}-journal`, `${dbFile}-wal`, `${dbFile}-shm`]) {
    if (fs.existsSync(f)) fs.rmSync(f)
  }
  const { default: config } = await import('../../payload.config')
  payload = await getPayload({ config })
  redacteur = await payload.create({
    collection: 'users',
    data: {
      name: 'Rédacteur Pages',
      email: 'rp@ciapol.ci',
      password: 'Secret123!',
      permissions: ['pages:create', 'pages:update'],
    },
  })
})

afterAll(async () => {
  // @ts-expect-error destroy non typé publiquement
  await payload?.db?.destroy?.()
})

describe('La fabrique applique les mêmes règles à toutes les rubriques (Pages)', () => {
  it('le rédacteur crée une page en brouillon mais ne peut pas la publier', async () => {
    const draft = await payload.create({
      collection: 'pages',
      draft: true,
      overrideAccess: false,
      user: as(redacteur),
      data: { title: 'Mot du directeur', slug: 'mot-du-directeur', _status: 'draft' },
    })
    expect(draft._status).toBe('draft')

    await expect(
      payload.update({
        collection: 'pages',
        id: draft.id,
        overrideAccess: false,
        user: as(redacteur),
        data: { _status: 'published' },
      }),
    ).rejects.toThrow()
  })
})
