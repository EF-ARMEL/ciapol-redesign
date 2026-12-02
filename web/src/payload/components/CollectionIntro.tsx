import type { BeforeListTableServerProps } from 'payload'

/**
 * Bandeau d'introduction affiché au-dessus de chaque liste de l'administration.
 * Même langage visuel que le tableau de bord : papier bleuté, encre, filets fins.
 * Centralisé ici (et branché dans payload.config.ts) pour éviter de dupliquer un
 * composant par rubrique.
 */

type IntroEntry = {
  eyebrow: string
  title: string
  lead: string
  legend?: readonly { key: string; label: string; hint: string }[]
}

const SUBMISSION_LEGEND = [
  { key: 'nouveau', label: 'Nouveau', hint: 'Personne ne l’a encore ouvert.' },
  { key: 'en-cours', label: 'En cours', hint: 'Une équipe s’en occupe.' },
  { key: 'traite', label: 'Traité', hint: 'Le dossier est clos.' },
  { key: 'ecarte', label: 'Écarté', hint: 'Hors sujet, doublon ou invérifiable.' },
] as const

const INTROS: Record<string, IntroEntry> = {
  articles: {
    eyebrow: 'Contenu du site',
    title: 'Actualités du CIAPOL',
    lead: 'Rédigez, mettez à jour ou relisez les articles publiés sur le site. Un brouillon reste invisible du public jusqu’à sa publication.',
  },
  pages: {
    eyebrow: 'Contenu du site',
    title: 'Pages du site public',
    lead: 'Chaque page est découpée en sections nommées que le site affiche à la bonne place. Modifiez le texte ou les images sans renommer ni supprimer les sections.',
  },
  services: {
    eyebrow: 'Contenu du site',
    title: 'Fiches des services',
    lead: 'Chaque service a sa fiche : sigle, mission, texte et bannière, repris de sa page publique. Le site affiche encore la page correspondante (rubrique Pages) : modifier la fiche ici ne change pas le site tant que la bascule n’est pas faite.',
  },
  projects: {
    eyebrow: 'Contenu du site',
    title: 'Fiches des projets',
    lead: 'Chaque projet a sa fiche : mission, texte et bannière, repris de sa page publique. Le site affiche encore la page correspondante (rubrique Pages) : modifier la fiche ici ne change pas le site tant que la bascule n’est pas faite.',
  },
  submissions: {
    eyebrow: 'Terrain',
    title: 'Ce que le public nous envoie',
    lead: 'Chaque envoi du site arrive directement ici : un signalement de pollution ou un message du formulaire de contact. Rien n’est créé à la main. Ouvrez une fiche pour lire le détail, puis faites avancer son statut au fil du traitement.',
    legend: SUBMISSION_LEGEND,
  },
  media: {
    eyebrow: 'Médiathèque',
    title: 'Images et documents du site',
    lead: 'Déposez ici les photos et documents PDF utilisés dans les actualités et les pages. Renseignez le texte alternatif pour l’accessibilité.',
  },
  users: {
    eyebrow: 'Administration',
    title: 'Comptes et droits d’accès',
    lead: 'Gérez les accès à l’espace de gestion et les permissions par rubrique. Réservez le statut de super-admin aux personnes habilitées.',
  },
  activityLog: {
    eyebrow: 'Administration',
    title: 'Journal des modifications',
    lead: 'Historique automatique des créations, modifications et suppressions effectuées dans l’administration. Ce journal est en lecture seule.',
  },
}

export function CollectionIntro({ collectionConfig }: BeforeListTableServerProps) {
  const intro = INTROS[collectionConfig.slug]
  if (!intro) return null

  return (
    <section className="cs-intro">
      <div className="cs-intro__head">
        <p className="cs-intro__eyebrow">{intro.eyebrow}</p>
        <h2 className="cs-intro__title">{intro.title}</h2>
        <p className="cs-intro__lead">{intro.lead}</p>
      </div>
      {intro.legend ? (
        <ul className="cs-legend">
          {intro.legend.map((s) => (
            <li key={s.key} className="cs-legend__item">
              <span className={`cs-pill cs-pill--${s.key}`}>{s.label}</span>
              <span className="cs-legend__hint">{s.hint}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
