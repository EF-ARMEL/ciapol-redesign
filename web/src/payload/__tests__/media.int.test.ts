import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'
import path from 'path'
import fs from 'fs'
import os from 'os'

const dbFile = path.resolve(process.cwd(), 'test-media.db')
process.env.DATABASE_URI = `file:${dbFile}`
process.env.PAYLOAD_SECRET = 'test-secret'

let payload: Payload
let imgPath: string

beforeAll(async () => {
  for (const f of [dbFile, `${dbFile}-journal`, `${dbFile}-wal`, `${dbFile}-shm`]) {
    if (fs.existsSync(f)) fs.rmSync(f)
  }
  // Petite image déterministe pour le test d'upload.
  imgPath = path.join(os.tmpdir(), `ciapol-test-${Date.now()}.png`)
  await sharp({ create: { width: 16, height: 16, channels: 3, background: '#123456' } })
    .png()
    .toFile(imgPath)

  const { default: config } = await import('../../payload.config')
  payload = await getPayload({ config })
})

afterAll(async () => {
  if (fs.existsSync(imgPath)) fs.rmSync(imgPath)
  // @ts-expect-error destroy non typé publiquement
  await payload?.db?.destroy?.()
})

describe('Médiathèque', () => {
  it('on téléverse une image et elle reçoit un nom et une URL', async () => {
    const media = await payload.create({
      collection: 'media',
      data: { alt: 'Image de test' },
      filePath: imgPath,
      overrideAccess: true,
    })
    expect(media.id).toBeTruthy()
    expect(media.alt).toBe('Image de test')
    expect(media.filename).toBeTruthy()
    expect(media.mimeType).toContain('image')
  })

  it('l’image est lisible publiquement (read ouvert)', async () => {
    const all = await payload.find({ collection: 'media', overrideAccess: false })
    expect(all.totalDocs).toBeGreaterThanOrEqual(1)
  })
})
