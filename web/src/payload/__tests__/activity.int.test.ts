import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import path from 'path'
import fs from 'fs'

const dbFile = path.resolve(process.cwd(), 'test-activity.db')
process.env.DATABASE_URI = `file:${dbFile}`
process.env.PAYLOAD_SECRET = 'test-secret'

let payload: Payload
let boss: Record<string, unknown>
const as = (u: Record<string, unknown>) => ({ ...u, collection: 'users' as const })

beforeAll(async () => {
  for (const f of [dbFile, `${dbFile}-journal`, `${dbFile}-wal`, `${dbFile}-shm`]) {
    if (fs.existsSync(f)) fs.rmSync(f)
  }
  const { default: config } = await import('../../payload.config')
  payload = await getPayload({ config })
  boss = await payload.create({
    collection: 'users',
    data: { name: 'Directrice', email: 'dir@ciapol.ci', password: 'Secret123!', isSuperAdmin: true },
  })
})

afterAll(async () => {
  // @ts-expect-error destroy non typé publiquement
  await payload?.db?.destroy?.()
})

describe('Journal d’activité', () => {
  it('la création puis la publication d’un article laissent une trace nominative', async () => {
    const draft = await payload.create({
      collection: 'articles',
      draft: true,
      overrideAccess: false,
      user: as(boss),
      data: { title: 'COP29 et le CIAPOL', slug: 'cop29-ciapol', _status: 'draft' },
    })

    await payload.update({
      collection: 'articles',
      id: draft.id,
      overrideAccess: false,
      user: as(boss),
      data: { _status: 'published' },
    })

    const journal = await payload.find({
      collection: 'activityLog',
      sort: '-createdAt',
      overrideAccess: true,
    })

    const actions = journal.docs.map((d) => d.action)
    expect(actions).toContain('Création')
    expect(actions).toContain('Publication')

    const creation = journal.docs.find((d) => d.action === 'Création')
    expect(creation?.documentTitle).toBe('COP29 et le CIAPOL')
    expect(creation?.collectionLabel).toBe('Actualités')
    expect(String(creation?.author)).toContain('dir@ciapol.ci')
  })

  it('le journal ne peut pas être écrit à la main via l’API', async () => {
    await expect(
      payload.create({
        collection: 'activityLog',
        overrideAccess: false,
        user: as(boss),
        data: { action: 'Faux', collectionLabel: 'Actualités', documentTitle: 'triche', author: 'x' },
      }),
    ).rejects.toThrow()
  })
})
