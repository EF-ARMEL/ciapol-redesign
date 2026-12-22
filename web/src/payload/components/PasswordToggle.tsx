'use client'

import { useEffect, type ReactNode } from 'react'

/**
 * Bouton « œil » dans le champ mot de passe de la page de connexion.
 * Payload n'en fournit pas sur cet écran : on l'ajoute à droite du champ et on
 * bascule son type (password / text) pour laisser voir la saisie.
 */

const ICON_ATTRS =
  'viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"'

const EYE = `<svg ${ICON_ATTRS}><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>`

const EYE_OFF = `<svg ${ICON_ATTRS}><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>`

export function PasswordToggle({ children }: { children?: ReactNode }) {
  useEffect(() => {
    const attach = () => {
      const inputs = document.querySelectorAll<HTMLInputElement>('input[type="password"]')
      inputs.forEach((input) => {
        const parent = input.parentElement
        if (!parent || parent.querySelector('.ciapol-eye')) return

        input.classList.add('ciapol-password-input')

        if (getComputedStyle(parent).position === 'static') {
          parent.style.position = 'relative'
        }

        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'ciapol-eye'
        button.setAttribute('aria-label', 'Afficher le mot de passe')
        button.setAttribute('aria-pressed', 'false')
        button.title = 'Afficher le mot de passe'
        button.innerHTML = EYE

        button.addEventListener('click', () => {
          const show = input.type === 'password'
          input.type = show ? 'text' : 'password'
          button.innerHTML = show ? EYE_OFF : EYE
          button.setAttribute('aria-pressed', String(show))
          button.setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe')
          button.title = show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
          input.focus()
        })

        parent.appendChild(button)
      })
    }

    attach()
    // Les écrans d'admin se redessinent (navigation, modales, changement de langue) :
    // on remet le bouton dès qu'un champ mot de passe apparaît sans lui.
    const observer = new MutationObserver(attach)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [])

  return <>{children}</>
}
