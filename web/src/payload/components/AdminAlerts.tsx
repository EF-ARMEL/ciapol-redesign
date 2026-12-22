'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { useAuth } from '@payloadcms/ui'

/**
 * Pastilles de notification dans l'administration :
 *  - « Messages reçus » : nombre de messages encore au statut « Nouveau » ;
 *  - rubriques de contenu (Actualités, Pages, Services, Projets) : nombre de brouillons ;
 *  - tuile « Brouillons à relire » du tableau de bord : brouillons d'actualités.
 *
 * Les compteurs viennent de l'API du site, avec la session de la personne connectée :
 * les droits sont donc respectés (une rubrique non autorisée ne renvoie rien).
 * Ils se rafraîchissent toutes les 30 secondes, au retour sur la page et à chaque
 * changement d'écran. Rien ne s'affiche quand le compteur est à zéro.
 */

const REFRESH_MS = 30000
const DRAFT_COLLECTIONS = ['articles', 'pages', 'services', 'projects'] as const
type DraftSlug = (typeof DRAFT_COLLECTIONS)[number]

type Counts = {
  messages: number | null
  drafts: Partial<Record<DraftSlug, number | null>>
}

async function countOf(url: string): Promise<number | null> {
  try {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: { accept: 'application/json' },
    })
    if (!res.ok) return null
    const data = (await res.json()) as { totalDocs?: unknown }
    return typeof data.totalDocs === 'number' ? data.totalDocs : null
  } catch {
    return null
  }
}

function label(n: number, one: string, many: string) {
  return `${n} ${n > 1 ? many : one}`
}

function setBadge(link: Element | null, count: number, title: string) {
  if (!link) return
  let badge = link.querySelector<HTMLElement>('.cn-badge')
  if (count > 0) {
    if (!badge) {
      badge = document.createElement('span')
      badge.className = 'cn-badge'
      badge.setAttribute('aria-hidden', 'true')
      link.appendChild(badge)
    }
    const text = count > 99 ? '99+' : String(count)
    if (badge.textContent !== text) badge.textContent = text
    badge.title = title
  } else {
    badge?.remove()
  }
}

export function AdminAlerts({ children }: { children?: ReactNode }) {
  const pathname = usePathname()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const counts = useRef<Counts>({ messages: null, drafts: {} })

  useEffect(() => {
    // Rien à compter sans personne connectée (page de connexion, mot de passe oublié…).
    if (!userId) return
    let stopped = false
    let raf = 0

    const apply = () => {
      raf = 0
      if (stopped) return
      const { messages, drafts } = counts.current
      if (messages !== null) {
        setBadge(
          document.querySelector('#nav-submissions'),
          messages,
          label(messages, 'nouveau message', 'nouveaux messages'),
        )
      }
      for (const slug of DRAFT_COLLECTIONS) {
        const n = drafts[slug]
        if (typeof n !== 'number') continue
        setBadge(document.querySelector(`#nav-${slug}`), n, label(n, 'brouillon', 'brouillons'))
      }
      // Tuile « Brouillons à relire » du tableau de bord (brouillons d'actualités).
      const articleDrafts = drafts.articles
      if (typeof articleDrafts === 'number') {
        setBadge(
          document.querySelector('a.cw-figure[href*="_status"][href*="draft"]'),
          articleDrafts,
          label(articleDrafts, 'brouillon à relire', 'brouillons à relire'),
        )
      }
    }

    const scheduleApply = () => {
      if (raf || stopped) return
      raf = requestAnimationFrame(apply)
    }

    const refresh = async () => {
      const [messages, ...draftCounts] = await Promise.all([
        countOf('/api/submissions/?where[status][equals]=nouveau&limit=1&depth=0'),
        ...DRAFT_COLLECTIONS.map((slug) =>
          countOf(`/api/${slug}/?where[_status][equals]=draft&limit=1&depth=0`),
        ),
      ])
      if (stopped) return
      const nextDrafts: Counts['drafts'] = {}
      DRAFT_COLLECTIONS.forEach((slug, i) => {
        nextDrafts[slug] = draftCounts[i]
      })
      counts.current = { messages, drafts: nextDrafts }
      apply()
    }

    void refresh()
    const timer = window.setInterval(refresh, REFRESH_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', refresh)

    // Le menu et le tableau de bord se redessinent souvent : remettre les pastilles.
    const observer = new MutationObserver(scheduleApply)
    observer.observe(document.body, { childList: true, subtree: true })

    return () => {
      stopped = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', refresh)
      observer.disconnect()
      if (raf) cancelAnimationFrame(raf)
    }
  }, [pathname, userId])

  return <>{children}</>
}
