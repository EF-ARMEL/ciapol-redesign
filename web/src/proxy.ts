import { NextResponse, type NextRequest } from 'next/server'

/**
 * Administration en français par défaut, quelle que soit la langue du navigateur.
 * Payload lit d'abord le cookie `payload-lng` : on le pose à `fr` s'il est absent.
 * Le choix fait ensuite dans « Compte » (ex. anglais) remplace ce cookie et est respecté.
 */
const LANG_COOKIE = 'payload-lng'

export function proxy(request: NextRequest) {
  if (request.cookies.has(LANG_COOKIE)) return NextResponse.next()

  // Requête courante : Payload voit déjà `fr` dès cette première page.
  request.cookies.set(LANG_COOKIE, 'fr')
  const response = NextResponse.next({ request })
  // Visites suivantes : le navigateur garde le choix.
  response.cookies.set(LANG_COOKIE, 'fr', { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  return response
}

export const config = {
  matcher: ['/admin/:path*', '/api/:path*'],
}
