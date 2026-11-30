import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import path from 'path'
import fs from 'fs'
import { allPermissions } from '../access/permissions'

const dbFile = path.resolve(process.cwd(), 'test-pages-access.db')
process.env.DATABASE_URI = `file:${dbFile}`
process.env.PAYLOAD_SECRET = 'test-secret'

let payload: Payload
let redacteur: Record<string, unknown>
let admin: Record<string, unknown>
let pageId: number | string
const as = (u: Record<string, unknown>) => ({ ...u, collection: 'users' as const })

beforeAll(async () => {
  for (const f of [dbFile, `${dbFile}-journal`, `${dbFile}-wal`, `${dbFile}-shm`]) {
    if (fs.existsSync(f)) fs.rmSync(f)
  }
  const { default: config } = await import('../../payload.config')
  payload = await getPayload({ config })
  redacteur = await payload.create({
    collection: 'users',
    data: { name: 'Rédacteur Pages', email: 'rp@ciapol.ci', password: 'Secret123!', permissions: ['pages:update'] },
  })
  admin = await payload.create({
    collection: 'users',
    data: { name: 'Super Admin', email: 'sa@ciapol.ci', password: 'Secret123!', isSuperAdmin: true },
  })
  // Les pages viennent de l'import (API locale, sans contrôle d'accès).
  const page = await payload.create({
    collection: 'pages',
    data: { title: 'Mot du directeur', slug: 'mot-du-directeur', _status: 'published' },
  })
  pageId = page.id
})

afterAll(async () => {
  await payload?.db?.destroy?.()
})

describe('Pages : liste fixée par le site', () => {
  it('personne ne crée de page dans l’admin, pas même le super-admin', async () => {
    for (const user of [redacteur, admin]) {
      await expect(
        payload.create({
          collection: 'pages',
          overrideAccess: false,
          user: as(user),
          data: { title: 'Nos partenaires', slug: 'nos-partenaires', _status: 'draft' },
        }),
      ).rejects.toThrow()
    }
  })

  it('personne ne supprime une page, pas même le super-admin', async () => {
    await expect(
      payload.delete({ collection: 'pages', id: pageId, overrideAccess: false, user: as(admin) }),
    ).rejects.toThrow()
    const still = await payload.findByID({ collection: 'pages', id: pageId })
    expect(still.slug).toBe('mot-du-directeur')
  })

  it('les droits « Créer » et « Supprimer » des pages ne sont plus proposés', () => {
    const perms = allPermissions()
    expect(perms).not.toContain('pages:create')
    expect(perms).not.toContain('pages:delete')
    expect(perms).toContain('pages:update')
    expect(perms).toContain('articles:create')
  })

  it('le super-admin modifie le contenu d’une page', async () => {
    const updated = await payload.update({
      collection: 'pages',
      id: pageId,
      overrideAccess: false,
      user: as(admin),
      data: { description: 'Texte revu' },
    })
    expect(updated.description).toBe('Texte revu')
  })

  it('l’identifiant d’URL d’une page ne se change pas dans l’admin', async () => {
    await expect(
      payload.update({
        collection: 'pages',
        id: pageId,
        overrideAccess: false,
        user: as(admin),
        data: { slug: 'mot-du-dg' },
      }),
    ).rejects.toThrow()
    const still = await payload.findByID({ collection: 'pages', id: pageId })
    expect(still.slug).toBe('mot-du-directeur')
  })

  it('un rédacteur sans droit de publier ne retouche pas une page en ligne', async () => {
    await expect(
      payload.update({
        collection: 'pages',
        id: pageId,
        overrideAccess: false,
        user: as(redacteur),
        data: { description: 'Retouche' },
      }),
    ).rejects.toThrow()
  })
})
