/**
 * Bandeau affiché au-dessus de la liste « Messages reçus ».
 * Même langage visuel que l'accueil de l'administration : papier bleuté,
 * encre, filets fins, pastilles. Explique d'où viennent les fiches et ce que
 * veulent dire les statuts, sans jargon.
 */

const LEGEND = [
  { key: 'nouveau', label: 'Nouveau', hint: 'Personne ne l’a encore ouvert.' },
  { key: 'en-cours', label: 'En cours', hint: 'Une équipe s’en occupe.' },
  { key: 'traite', label: 'Traité', hint: 'Le dossier est clos.' },
  { key: 'ecarte', label: 'Écarté', hint: 'Hors sujet, doublon ou invérifiable.' },
]

export function SubmissionsIntro() {
  return (
    <section className="cs-intro">
      <div className="cs-intro__head">
        <p className="cs-intro__eyebrow">Terrain</p>
        <h2 className="cs-intro__title">Ce que le public nous envoie</h2>
        <p className="cs-intro__lead">
          Chaque envoi du site arrive directement ici : un signalement de pollution ou un message du formulaire de contact.
          Rien n’est créé à la main. Ouvrez une fiche pour lire le détail, puis faites avancer son statut au fil du
          traitement.
        </p>
      </div>
      <ul className="cs-legend">
        {LEGEND.map((s) => (
          <li key={s.key} className="cs-legend__item">
            <span className={`cs-pill cs-pill--${s.key}`}>{s.label}</span>
            <span className="cs-legend__hint">{s.hint}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
