import { describe, it, expect } from 'vitest'
import { NextRequest } from 'next/server'
import { proxy } from './proxy'

/** Administration en français par défaut, mais le choix de chacun est respecté. */
const req = (headers: Record<string, string>) =>
  new NextRequest('http://localhost:3000/admin/login/', { headers })

describe('Langue de l’administration', () => {
  it('impose le français à un navigateur anglais qui n’a rien choisi', () => {
    const res = proxy(req({ 'accept-language': 'en-US,en;q=0.9' }))
    expect(res.cookies.get('payload-lng')?.value).toBe('fr')
    // Payload lit le cookie dès cette requête (en-tête transmis au rendu).
    expect(res.headers.get('x-middleware-request-cookie')).toContain('payload-lng=fr')
  })

  it('respecte une personne qui a choisi l’anglais', () => {
    const res = proxy(req({ 'accept-language': 'fr-FR', cookie: 'payload-lng=en' }))
    expect(res.cookies.get('payload-lng')).toBeUndefined()
    expect(res.headers.get('x-middleware-request-cookie')).toBeNull()
  })
})
