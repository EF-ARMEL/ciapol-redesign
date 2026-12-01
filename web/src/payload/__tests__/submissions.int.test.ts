import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import path from 'path'
import fs from 'fs'


const dbFile = path.resolve(process.cwd(), 'test-submissions.db')
process.env.DATABASE_URI = `file:${dbFile}`
process.env.PAYLOAD_SECRET = 'test-secret'
// Aucun serveur SMTP en test : la notification doit être marquée « non configurée ».
delete process.env.SMTP_HOST
delete process.env.MAIL_TO

let payload: Payload
let boss: Record<string, unknown>
let agent: Record<string, unknown>
// Chargés après l'initialisation : la configuration Payload lit DATABASE_URI à
// l'import, et l'import statique s'exécuterait avant la pose des variables.
let handleContact: (request: Request) => Promise<Response>
let handleReport: (request: Request) => Promise<Response>

const as = (u: Record<string, unknown>) => ({ ...u, collection: 'users' as const })

type Api = { ok?: boolean; reference?: string; error?: string }

/** Envoi réel d'un formulaire vers la route, sans passer par le navigateur. */
async function send(
  kind: 'signalement' | 'contact',
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
) {
  const request = new Request(`http://localhost:3000/api/formulaires/${kind}/`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
  const response = kind === 'signalement' ? await handleReport(request) : await handleContact(request)
  const json = (await response.json().catch(() => ({}))) as Api
  return { status: response.status, json }
}

const report = (over: Record<string, unknown> = {}) => ({
  pollution: 'hydrocarbures',
  place: 'Berge de la lagune Ébrié, près du pont',
  commune: 'Marcory',
  description: 'Nappe irisée sur une vingtaine de mètres avec forte odeur de carburant.',
  name: 'Awa Koné',
  phone: '+225 07 00 00 00 00',
  email: 'awa@example.ci',
  consent: true,
  site: '',
  // Formulaire rempli il y a plus que le délai minimal (anti-robot).
  startedAt: Date.now() - 5000,
  ...over,
})

const contact = (over: Record<string, unknown> = {}) => ({
  name: 'Yao Serge',
  email: 'yao@example.ci',
  phone: '+225 27 22 00 00 00',
  message: 'Bonjour, je souhaite des informations sur une autorisation de rejet.',
  site: '',
  startedAt: Date.now() - 5000,
  ...over,
})

const count = async () => {
  const all = await payload.find({ collection: 'submissions', limit: 1000, overrideAccess: true })
  return all.totalDocs
}

beforeAll(async () => {
  for (const f of [dbFile, `${dbFile}-journal`, `${dbFile}-wal`, `${dbFile}-shm`]) {
    if (fs.existsSync(f)) fs.rmSync(f)
  }
  const { default: config } = await import('../../payload.config')
  payload = await getPayload({ config })

  // Routes réelles du site : la chaîne complète route → lib → Payload.
  const forms = await import('@/lib/forms/submissions')
  handleContact = forms.handleContact
  handleReport = forms.handleReport

  boss = await payload.create({
    collection: 'users',
    data: { name: 'Direction', email: 'boss@ciapol.ci', password: 'Secret123!', isSuperAdmin: true },
  })
  agent = await payload.create({
    collection: 'users',
    data: { name: 'Agent', email: 'agent@ciapol.ci', password: 'Secret123!', permissions: ['articles:read'] },
  })
})

afterAll(async () => {
  await payload?.db?.destroy?.()
})

describe('Formulaire de signalement : réception réelle', () => {
  it('enregistre un signalement valide et le rend visible dans l’administration', async () => {
    const { status, json } = await send('signalement', report())
    expect(status).toBe(200)
    expect(json.ok).toBe(true)
    expect(json.reference).toMatch(/^SIG-\d{4}-[A-Z2-9]{5}$/)

    // La fiche existe en base, telle que l'équipe la verra dans l'administration.
    const found = await payload.find({
      collection: 'submissions',
      where: { reference: { equals: json.reference } },
      overrideAccess: false,
      user: as(boss),
    })
    expect(found.totalDocs).toBe(1)
    const doc = found.docs[0] as unknown as Record<string, unknown>
    expect(doc.kind).toBe('signalement')
    expect(doc.status).toBe('nouveau')
    expect(doc.pollution).toBe('hydrocarbures')
    expect(doc.place).toBe('Berge de la lagune Ébrié, près du pont')
    expect(doc.commune).toBe('Marcory')
    expect(doc.name).toBe('Awa Koné')
    expect(doc.email).toBe('awa@example.ci')
    expect(doc.consent).toBe(true)
    // Sans SMTP, le message est conservé et la notification est signalée.
    expect(doc.notification).toBe('non-configuree')
  })

  it('refuse un signalement sans accord de transmission', async () => {
    const before = await count()
    const { status, json } = await send('signalement', report({ consent: false }))
    expect(status).toBe(422)
    expect(json.ok).toBe(false)
    expect(await count()).toBe(before)
  })

  it('refuse une description trop courte côté serveur', async () => {
    const before = await count()
    const { status } = await send('signalement', report({ description: 'Odeur.' }))
    expect(status).toBe(422)
    expect(await count()).toBe(before)
  })

  it('refuse un type de pollution inconnu', async () => {
    const { status } = await send('signalement', report({ pollution: 'inventé' }))
    expect(status).toBe(422)
  })
})

describe('Formulaire de contact : réception réelle', () => {
  it('enregistre un message de contact valide', async () => {
    const { status, json } = await send('contact', contact())
    expect(status).toBe(200)
    expect(json.reference).toMatch(/^MSG-\d{4}-[A-Z2-9]{5}$/)

    const found = await payload.find({
      collection: 'submissions',
      where: { reference: { equals: json.reference } },
      overrideAccess: true,
    })
    expect(found.totalDocs).toBe(1)
    const doc = found.docs[0] as unknown as Record<string, unknown>
    expect(doc.kind).toBe('contact')
    expect(doc.message).toContain('autorisation de rejet')
  })

  it('refuse une adresse électronique invalide', async () => {
    const { status } = await send('contact', contact({ email: 'pas-une-adresse' }))
    expect(status).toBe(422)
  })
})

describe('Anti-spam', () => {
  it('ignore silencieusement le robot qui remplit le champ leurre', async () => {
    const before = await count()
    const { status, json } = await send('signalement', report({ site: 'http://spam.example' }))
    expect(status).toBe(202)
    expect(json.ok).toBe(true)
    expect(json.reference).toBeUndefined()
    expect(await count()).toBe(before)
  })

  it('ignore un envoi instantané (moins de 2,5 s de saisie)', async () => {
    const before = await count()
    const { status } = await send('signalement', report({ startedAt: Date.now() }))
    expect(status).toBe(202)
    expect(await count()).toBe(before)
  })

  it('refuse une requête venue d’un autre site', async () => {
    const { status } = await send('signalement', report(), { origin: 'https://pirate.example' })
    expect(status).toBe(403)
  })

  it('limite les envois répétés depuis la même connexion', async () => {
    const headers = { 'x-forwarded-for': '196.0.0.42' }
    const statuses: number[] = []
    for (let i = 0; i < 6; i += 1) {
      const { status } = await send('signalement', report({ place: `Lieu ${i} de la lagune` }), headers)
      statuses.push(status)
    }
    expect(statuses.slice(0, 5)).toEqual([200, 200, 200, 200, 200])
    expect(statuses[5]).toBe(429)
  })
})

describe('Messages reçus : droits', () => {
  it('n’est pas lisible sans être connecté', async () => {
    // Payload refuse la lecture (403) au lieu de renvoyer une liste vide.
    await expect(payload.find({ collection: 'submissions', overrideAccess: false })).rejects.toThrow()
    await expect(
      payload.find({ collection: 'submissions', overrideAccess: false, user: null }),
    ).rejects.toThrow()
  })

  it('est lisible par une personne connectée, même sans droit particulier', async () => {
    const seen = await payload.find({ collection: 'submissions', overrideAccess: false, user: as(agent) })
    expect(seen.totalDocs).toBeGreaterThan(0)
  })

  it('ne peut pas être créé à la main depuis l’administration', async () => {
    await expect(
      payload.create({
        collection: 'submissions',
        overrideAccess: false,
        user: as(agent),
        data: { reference: 'SIG-2026-FAUX1', kind: 'signalement', status: 'nouveau' },
      }),
    ).rejects.toThrow()
  })

  it('ne peut être supprimé que par un super-admin', async () => {
    const { json } = await send('signalement', report({ place: 'Riviera, canal du quartier' }))
    const found = await payload.find({
      collection: 'submissions',
      where: { reference: { equals: json.reference } },
      overrideAccess: true,
    })
    const id = found.docs[0].id

    await expect(
      payload.delete({ collection: 'submissions', id, overrideAccess: false, user: as(agent) }),
    ).rejects.toThrow()

    const deleted = await payload.delete({
      collection: 'submissions',
      id,
      overrideAccess: false,
      user: as(boss),
    })
    expect(deleted.id).toBe(id)
  })
})
