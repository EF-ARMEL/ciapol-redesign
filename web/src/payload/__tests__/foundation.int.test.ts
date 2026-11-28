import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import path from 'path'
import fs from 'fs'

// Base SQLite jetable, propre à ce fichier de test (état connu à chaque lancement).
const dbFile = path.resolve(process.cwd(), 'test-foundation.db')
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

describe('Fondation du back-office', () => {
  it('démarre Payload et déclare la collection des personnes', () => {
    expect(payload).toBeTruthy()
    expect(payload.collections.users).toBeTruthy()
  })

  it('crée la première personne (compte admin) et la retrouve', async () => {
    const created = await payload.create({
      collection: 'users',
      data: { name: 'Admin CIAPOL', email: 'admin@ciapol.ci', password: 'Secret123!' },
    })
    expect(created.id).toBeTruthy()
    expect(created.name).toBe('Admin CIAPOL')

    const all = await payload.find({ collection: 'users', overrideAccess: true })
    expect(all.totalDocs).toBe(1)
    expect(all.docs[0]?.email).toBe('admin@ciapol.ci')
  })
})
