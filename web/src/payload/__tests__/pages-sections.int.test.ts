import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import path from 'path'
import fs from 'fs'

/* Les sections d'une page sont fixes (le gabarit les lit par leur nom) :
   on peut en modifier le texte, pas la liste. */
const dbFile = path.resolve(process.cwd(), 'test-pages-sections.db')
process.env.DATABASE_URI = `file:${dbFile}`
process.env.PAYLOAD_SECRET = 'test-secret'

let payload: Payload
let boss: Record<string, unknown>
let pageId: number | string
const as = (u: Record<string, unknown>) => ({ ...u, collection: 'users' as const })
const sections = [
  { name: 'hero', marker: '<!-- section: hero -->', markdown: '\n# CIPOMAR\n' },
  { name: 'missions', marker: '<!-- section: missions -->', markdown: '\n- Surveiller\n' },
]

beforeAll(async () => {
  for (const f of [dbFile, `${dbFile}-journal`, `${dbFile}-wal`, `${dbFile}-shm`]) {
    if (fs.existsSync(f)) fs.rmSync(f)
  }
  const { default: config } = await import('../../payload.config')
  payload = await getPayload({ config })
  boss = await payload.create({
    collection: 'users',
    data: { name: 'Boss', email: 'boss-sections@ciapol.ci', password: 'Secret123!', isSuperAdmin: true },
  })
  // Création par l'import (sans utilisateur) : autorisée.
  const page = await payload.create({
    collection: 'pages',
    data: { title: 'CIPOMAR', slug: 'services-cipomar', sections, _status: 'published' },
  })
  pageId = page.id
})

afterAll(async () => {
  await payload?.db?.destroy?.()
})

const update = (data: Record<string, unknown>) =>
  payload.update({ collection: 'pages', id: pageId, overrideAccess: false, user: as(boss), data })

describe('Sections d’une page', () => {
  it('le texte d’une section se modifie', async () => {
    const edited = [sections[0], { ...sections[1], markdown: '\n- Surveiller les eaux\n' }]
    const res = (await update({ sections: edited })) as unknown as { sections: { markdown: string }[] }
    expect(res.sections[1].markdown).toBe('\n- Surveiller les eaux\n')
  })

  it('une section ne se supprime pas', async () => {
    await expect(update({ sections: [sections[0]] })).rejects.toThrow()
  })

  it('une section ne se renomme pas', async () => {
    await expect(update({ sections: [sections[0], { ...sections[1], name: 'autre' }] })).rejects.toThrow()
  })

  it('une section ne s’ajoute pas', async () => {
    await expect(update({ sections: [...sections, { name: 'nouvelle', marker: '', markdown: 'x' }] })).rejects.toThrow()
  })
})
