/* Identité CIAPOL dans l'administration : logo (page de connexion) et icône (navigation). */

export function Logo() {
  return <img className="ciapol-logo" src="/media/site/logo-header.png" alt="CIAPOL, Centre Ivoirien Antipollution" />
}

export function Icon() {
  return <img className="ciapol-icon" src="/media/site/logo-ciapol.png" alt="CIAPOL" />
}

/* Sous le logo de la page de connexion : dire où l'on se trouve. */
export function LoginIntro() {
  return <p className="ciapol-login-intro">Espace de gestion du site du Centre Ivoirien Antipollution</p>
}
