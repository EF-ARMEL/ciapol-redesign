import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import path from 'path'
import fs from 'fs'

const dbFile = path.resolve(process.cwd(), 'test-users-access.db')
process.env.DATABASE_URI = `file:${dbFile}`
process.env.PAYLOAD_SECRET = 'test-secret'

let payload: Payload
let boss: Record<string, unknown>
let agent: Record<string, unknown>
const as = (u: Record<string, unknown>) => ({ ...u, collection: 'users' as const })

beforeAll(async () => {
  for (const f of [dbFile, `${dbFile}-journal`, `${dbFile}-wal`, `${dbFile}-shm`]) {
    if (fs.existsSync(f)) fs.rmSync(f)
  }
  const { default: config } = await import('../../payload.config')
  payload = await getPayload({ config })
  boss = await payload.create({
    collection: 'users',
    data: { name: 'Boss', email: 'boss@ciapol.ci', password: 'Secret123!', isSuperAdmin: true },
  })
  agent = await payload.create({
    collection: 'users',
    data: {
      name: 'Agent',
      email: 'agent@ciapol.ci',
      password: 'Secret123!',
      permissions: ['users:read'],
    },
  })
})

afterAll(async () => {
  // @ts-expect-error destroy non typé publiquement
  await payload?.db?.destroy?.()
})

describe('Gestion des comptes', () => {
  it('une personne sans droit « Personnes : Créer » ne peut pas créer de compte', async () => {
    await expect(
      payload.create({
        collection: 'users',
        overrideAccess: false,
        user: as(agent),
        data: { name: 'X', email: 'x@ciapol.ci', password: 'Secret123!' },
      }),
    ).rejects.toThrow()
  })

  it('le super-admin peut créer un compte', async () => {
    const nouveau = await payload.create({
      collection: 'users',
      overrideAccess: false,
      user: as(boss),
      data: { name: 'Nouvelle recrue', email: 'recrue@ciapol.ci', password: 'Secret123!' },
    })
    expect(nouveau.id).toBeTruthy()
  })

  it('on ne peut pas supprimer le dernier super-admin', async () => {
    await expect(
      payload.delete({ collection: 'users', id: boss.id, overrideAccess: true }),
    ).rejects.toThrow()
  })

  it('avec un second super-admin, la suppression du premier est permise', async () => {
    await payload.create({
      collection: 'users',
      data: { name: 'Boss 2', email: 'boss2@ciapol.ci', password: 'Secret123!', isSuperAdmin: true },
    })
    const supprime = await payload.delete({
      collection: 'users',
      id: boss.id,
      overrideAccess: true,
    })
    expect(supprime).toBeTruthy()
  })
})
