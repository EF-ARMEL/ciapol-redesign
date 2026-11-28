import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import path from 'path'
import fs from 'fs'

const dbFile = path.resolve(process.cwd(), 'test-users-perms.db')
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

describe('Personnes : droits à la création', () => {
  it('on crée une personne avec des permissions cochées et on les relit', async () => {
    const agent = await payload.create({
      collection: 'users',
      data: {
        name: 'Junior',
        email: 'junior@ciapol.ci',
        password: 'Secret123!',
        permissions: ['articles:create', 'articles:update', 'services:update'],
      },
    })
    expect(agent.isSuperAdmin).toBeFalsy()
    expect(agent.permissions).toEqual(['articles:create', 'articles:update', 'services:update'])

    const relu = await payload.findByID({ collection: 'users', id: agent.id, overrideAccess: true })
    expect(relu.permissions).toContain('articles:update')
    expect(relu.permissions).not.toContain('articles:publish')
  })

  it('on crée un super-admin', async () => {
    const boss = await payload.create({
      collection: 'users',
      data: {
        name: 'Directeur',
        email: 'directeur@ciapol.ci',
        password: 'Secret123!',
        isSuperAdmin: true,
      },
    })
    expect(boss.isSuperAdmin).toBe(true)
  })

  it('une permission qui n’existe pas est refusée par la validation', async () => {
    await expect(
      payload.create({
        collection: 'users',
        data: {
          name: 'Erreur',
          email: 'erreur@ciapol.ci',
          password: 'Secret123!',
          permissions: ['articles:inventer'],
        },
      }),
    ).rejects.toThrow()
  })
})
