'use client'

import { useEffect, type ReactNode } from 'react'

/**
 * Indicateur de chargement dans le bouton cliqué (Publier, Enregistrer, Se connecter…).
 * Principe simple : les requêtes réseau lancées juste après un clic sur un bouton
 * « appartiennent » à ce bouton ; tant qu'elles sont en cours, il affiche un indicateur
 * (attribut data-ciapol-busy, mis en forme dans custom.css).
 * Rien ne s'affiche pour une action plus rapide que SHOW_AFTER_MS (pas de clignotement).
 */
const ATTR = 'data-ciapol-busy'
const CLAIM_WINDOW_MS = 400
const SHOW_AFTER_MS = 150

export function BusyButtons({ children }: { children?: ReactNode }) {
  useEffect(() => {
    let armed: { button: HTMLButtonElement; at: number } | null = null
    const pending = new Map<HTMLButtonElement, number>()

    const onClick = (event: MouseEvent) => {
      const button = (event.target as Element | null)?.closest?.('button.btn')
      if (button instanceof HTMLButtonElement && !button.disabled) {
        armed = { button, at: performance.now() }
      }
    }

    const release = (button: HTMLButtonElement) => {
      const left = (pending.get(button) ?? 1) - 1
      if (left > 0) return void pending.set(button, left)
      pending.delete(button)
      button.removeAttribute(ATTR)
    }

    const originalFetch = window.fetch
    window.fetch = function (...args: Parameters<typeof fetch>) {
      const owner = armed && performance.now() - armed.at < CLAIM_WINDOW_MS ? armed.button : null
      const request = originalFetch.apply(this, args)
      if (!owner) return request

      pending.set(owner, (pending.get(owner) ?? 0) + 1)
      const timer = window.setTimeout(() => {
        if (pending.has(owner)) owner.setAttribute(ATTR, 'true')
      }, SHOW_AFTER_MS)
      request.finally(() => {
        window.clearTimeout(timer)
        release(owner)
      }).catch(() => {})
      return request
    }

    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.fetch = originalFetch
    }
  }, [])

  return <>{children}</>
}
