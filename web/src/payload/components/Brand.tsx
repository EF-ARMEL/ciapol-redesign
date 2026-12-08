/* Identité CIAPOL dans l'administration : logo (page de connexion) et icône (navigation). */

import Link from "next/link"

export function Logo() {
  return <img className="ciapol-logo" src="/media/site/logo-header.png" alt="CIAPOL, Centre Ivoirien Antipollution" />
}

export function Icon() {
  return <img className="ciapol-icon" src="/media/site/logo-ciapol.png" alt="CIAPOL" />
}

/* Sous le logo de la page de connexion : dire où l'on se trouve, et par où sortir. */
export function LoginIntro() {
  return (
    <div className="ciapol-login-intro">
      <p className="ciapol-login-intro__eyebrow">Administration</p>
      <h1 className="ciapol-login-intro__title">
        Espace de gestion
        <span className="ciapol-login-intro__title-line">du site du CIAPOL</span>
      </h1>
      <p className="ciapol-login-intro__lead">
        Actualités, pages et médiathèque du Centre Ivoirien Antipollution.
      </p>
      <Link className="ciapol-login-intro__site" href="/">
        Retour au site public
      </Link>
    </div>
  )
}
