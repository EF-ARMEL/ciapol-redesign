'use client'

import { Link } from '@payloadcms/ui'
import { usePathname } from 'next/navigation'

/**
 * Haut et bas du menu latéral : identité CIAPOL, retour au tableau de bord,
 * action principale, lien vers le site public. Les rubriques entre les deux
 * restent celles de Payload (droits respectés), mises en forme dans nav.css.
 */

export function NavTop() {
  const pathname = usePathname()
  const onDashboard = pathname === '/admin' || pathname === '/admin/'

  return (
    <div className="cn-top">
      <div className="cn-brand">
        <img className="cn-brand__logo" src="/media/site/logo-ciapol.png" alt="" />
        <span className="cn-brand__text">
          <span className="cn-brand__name">CIAPOL</span>
          <span className="cn-brand__sub">Espace de gestion</span>
        </span>
      </div>

      <Link href="/admin/collections/articles/create" className="cn-write">
        Rédiger une actualité
      </Link>

      {onDashboard ? (
        <div className="nav__link cn-home is-current" aria-current="page">
          <span className="nav__link-label">Tableau de bord</span>
        </div>
      ) : (
        <Link href="/admin" className="nav__link cn-home">
          <span className="nav__link-label">Tableau de bord</span>
        </Link>
      )}
    </div>
  )
}

export function NavBottom() {
  return (
    <a href="/" target="_blank" rel="noopener" className="nav__link cn-site">
      <span className="nav__link-label">Voir le site</span>
    </a>
  )
}
