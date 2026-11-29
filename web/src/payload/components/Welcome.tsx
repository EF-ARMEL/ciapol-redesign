import type { ServerProps } from 'payload'
import { Link } from '@payloadcms/ui'

/**
 * Accueil du tableau de bord : qui est connecté, l'action la plus fréquente,
 * les vrais chiffres du contenu et les dernières modifications.
 * Les comptes respectent les droits de la personne (overrideAccess: false).
 */
const formatter = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
})

export async function Welcome({ payload, user }: ServerProps) {
  if (!user) return null
  const scope = { overrideAccess: false, user } as const

  const count = async (collection: 'articles' | 'pages' | 'media', status?: 'published' | 'draft') => {
    try {
      const where = status ? { _status: { equals: status } } : undefined
      return (await payload.count({ collection, where, ...scope })).totalDocs
    } catch {
      return null // rubrique non autorisée pour cette personne
    }
  }

  const [published, drafts, pages, media, recent] = await Promise.all([
    count('articles', 'published'),
    count('articles', 'draft'),
    count('pages'),
    count('media'),
    payload
      .find({ collection: 'activityLog', sort: '-createdAt', limit: 5, depth: 0, ...scope })
      .then((r) => r.docs)
      .catch(() => []),
  ])

  const figures = [
    { label: 'Actualités en ligne', value: published, href: '/admin/collections/articles?where[_status][equals]=published' },
    { label: 'Brouillons à relire', value: drafts, href: '/admin/collections/articles?where[_status][equals]=draft' },
    { label: 'Pages', value: pages, href: '/admin/collections/pages' },
    { label: 'Médias', value: media, href: '/admin/collections/media' },
  ].filter((f) => f.value !== null)

  const name = String((user as { name?: string }).name ?? '').trim() || 'bienvenue'

  return (
    <section className="ciapol-welcome" aria-labelledby="ciapol-welcome-title">
      <div className="ciapol-welcome__head">
        <div>
          <h1 id="ciapol-welcome-title" className="ciapol-welcome__title">
            Bonjour, {name}
          </h1>
          <p className="ciapol-welcome__lead">Le contenu du site du Centre Ivoirien Antipollution, en un coup d’œil.</p>
        </div>
        <Link href="/admin/collections/articles/create" className="btn btn--style-primary btn--size-medium ciapol-welcome__cta">
          Rédiger une actualité
        </Link>
      </div>

      {figures.length > 0 && (
        <dl className="ciapol-figures">
          {figures.map((f) => (
            <Link key={f.label} href={f.href} className="ciapol-figure">
              <dt className="ciapol-figure__label">{f.label}</dt>
              <dd className="ciapol-figure__value">{f.value}</dd>
            </Link>
          ))}
        </dl>
      )}

      {recent.length > 0 && (
        <div className="ciapol-recent">
          <h2 className="ciapol-recent__title">Dernières modifications</h2>
          <ol className="ciapol-recent__list">
            {recent.map((entry) => {
              const e = entry as Record<string, string>
              return (
                <li key={e.id} className="ciapol-recent__item">
                  <span className="ciapol-recent__what">
                    {e.action} : {e.documentTitle || 'sans titre'}
                  </span>
                  <span className="ciapol-recent__meta">
                    {e.collectionLabel}, par {e.author || 'inconnu'}, le {formatter.format(new Date(e.createdAt))}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </section>
  )
}
