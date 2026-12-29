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
 * Pop-up : quand un compteur augmente pendant que la personne est dans
 * l'administration (nouveau message ou nouveau brouillon), un encart s'affiche
 * en bas à droite, avec un lien vers la liste concernée. Il disparaît seul.
 *
 * Les compteurs viennent de l'API du site, avec la session de la personne connectée :
 * les droits sont donc respectés (une rubrique non autorisée ne renvoie rien).
 * Ils se rafraîchissent toutes les 10 secondes (rien n'est demandé quand l'onglet
 * est caché), au retour sur la page et à chaque changement d'écran. Chaque appel
 * ne demande qu'un compteur (limit=1, depth=0). Rien ne s'affiche quand le
 * compteur est à zéro.
 */

const REFRESH_MS = 10000
const TOAST_MS = 9000
const DRAFT_COLLECTIONS = ['articles', 'pages', 'services', 'projects'] as const
type DraftSlug = (typeof DRAFT_COLLECTIONS)[number]

const DRAFT_LABELS: Record<DraftSlug, string> = {
  articles: 'Actualités',
  pages: 'Pages',
  services: 'Services',
  projects: 'Projets',
}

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

function ensureToastStack(): HTMLElement {
  let stack = document.querySelector<HTMLElement>('.cn-toasts')
  if (!stack) {
    stack = document.createElement('div')
    stack.className = 'cn-toasts'
    stack.setAttribute('aria-live', 'polite')
    document.body.appendChild(stack)
  }
  return stack
}

function showToast(opts: { kicker: string; title: string; text: string; href: string }) {
  const stack = ensureToastStack()
  const toast = document.createElement('div')
  toast.className = 'cn-toast'
  toast.setAttribute('role', 'status')

  const body = document.createElement('a')
  body.className = 'cn-toast__body'
  body.href = opts.href

  const kicker = document.createElement('span')
  kicker.className = 'cn-toast__kicker'
  kicker.textContent = opts.kicker

  const title = document.createElement('strong')
  title.className = 'cn-toast__title'
  title.textContent = opts.title

  const text = document.createElement('span')
  text.className = 'cn-toast__text'
  text.textContent = opts.text

  body.append(kicker, title, text)

  const close = document.createElement('button')
  close.type = 'button'
  close.className = 'cn-toast__close'
  close.setAttribute('aria-label', 'Fermer la notification')
  close.textContent = '×'

  let removed = false
  const remove = () => {
    if (removed) return
    removed = true
    toast.classList.add('is-leaving')
    window.setTimeout(() => {
      toast.remove()
      if (stack.children.length === 0) stack.remove()
    }, 220)
  }
  close.addEventListener('click', remove)
  body.addEventListener('click', () => {
    remove()
  })

  toast.append(body, close)
  stack.appendChild(toast)
  window.setTimeout(remove, TOAST_MS)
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
      // Onglet caché : inutile d'interroger le serveur.
      if (document.visibilityState === 'hidden') return
      const [messages, ...draftCounts] = await Promise.all([
        countOf('/api/submissions/?where[status][equals]=nouveau&limit=1&depth=0'),
        ...DRAFT_COLLECTIONS.map((slug) =>
          countOf(`/api/${slug}/?where[_status][equals]=draft&limit=1&depth=0`),
        ),
      ])
      if (stopped) return

      const prev = counts.current
      const nextDrafts: Counts['drafts'] = {}
      DRAFT_COLLECTIONS.forEach((slug, i) => {
        nextDrafts[slug] = draftCounts[i]
      })

      // Pop-up quand un nouveau message arrive.
      if (messages !== null && prev.messages !== null && messages > prev.messages) {
        const added = messages - prev.messages
        showToast({
          kicker: 'Messages reçus',
          title: added > 1 ? 'Nouveaux messages' : 'Nouveau message',
          text:
            added > 1
              ? `${added} nouveaux messages reçus.`
              : 'Un nouveau message vient d’arriver.',
          href: '/admin/collections/submissions?where[status][equals]=nouveau',
        })
      }

      // Pop-up quand un nouveau brouillon apparaît dans une rubrique.
      for (const slug of DRAFT_COLLECTIONS) {
        const before = prev.drafts[slug]
        const after = nextDrafts[slug]
        if (typeof before !== 'number' || typeof after !== 'number') continue
        if (after <= before) continue
        const added = after - before
        const rubrique = DRAFT_LABELS[slug]
        showToast({
          kicker: rubrique,
          title: added > 1 ? 'Nouveaux brouillons' : 'Nouveau brouillon',
          text:
            added > 1
              ? `${added} nouveaux brouillons dans « ${rubrique} ».`
              : `Un nouveau brouillon dans « ${rubrique} ».`,
          href: `/admin/collections/${slug}?where[_status][equals]=draft`,
        })
      }

      counts.current = { messages, drafts: nextDrafts }
      apply()
    }

    void refresh()
    const timer = window.setInterval(refresh, REFRESH_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)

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
