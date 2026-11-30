import type { ServerProps } from 'payload'
import { Link } from '@payloadcms/ui'
import type { CSSProperties } from 'react'

/**
 * Accueil du tableau de bord : le bureau de la rédaction.
 * Tout vient des vraies données, avec les droits de la personne connectée
 * (overrideAccess: false) : une rubrique non autorisée disparaît simplement.
 */

/** Champs lus par l'accueil (actualités, médias, journal, compte). */
type Doc = {
  id: number | string
  title?: string
  slug?: string
  publishedDate?: string
  updatedAt?: string
  createdAt?: string
  cover?: unknown
  alt?: string
  filename?: string
  url?: string
  sizes?: { card?: { url?: string } }
  action?: string
  documentTitle?: string
  collectionLabel?: string
  author?: string
  name?: string
}

const MONTHS = 24
const ADMIN = '/admin/collections'

const fmtDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const fmtDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const fmtMonth = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
const fmtShort = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

/** Formate une date seulement si elle existe (jamais de date inventée). */
function fmt(f: Intl.DateTimeFormat, value?: string) {
  return value ? f.format(new Date(value)) : ''
}

function monthsAgo(date: Date, now: Date) {
  return (now.getFullYear() - date.getFullYear()) * 12 + now.getMonth() - date.getMonth()
}

function sinceLabel(date: Date, now: Date) {
  const m = monthsAgo(date, now)
  if (m <= 0) return 'ce mois-ci'
  if (m === 1) return 'il y a 1 mois'
  return `il y a ${m} mois`
}

/** Liste des actualités publiées dans un mois donné (filtre d'URL de Payload). */
function monthHref(start: Date) {
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 1)
  const q = new URLSearchParams({
    'where[publishedDate][greater_than_equal]': start.toISOString(),
    'where[publishedDate][less_than]': end.toISOString(),
  })
  return `${ADMIN}/articles?${q.toString()}`
}

function imageOf(media: unknown): { src: string; alt: string } | null {
  if (!media || typeof media !== 'object') return null
  const m = media as Doc
  const src = m.sizes?.card?.url || m.url
  return src ? { src, alt: m.alt || '' } : null
}

export async function Welcome({ payload, user }: ServerProps) {
  if (!user) return null
  const scope = { overrideAccess: false, user } as const
  const safe = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback)
  const now = new Date()

  const [published, drafts, pages, mediaCount, lead, history, draftDocs, photos, recent] = await Promise.all([
    safe(payload.count({ collection: 'articles', where: { _status: { equals: 'published' } }, ...scope }).then((r) => r.totalDocs), null),
    safe(payload.count({ collection: 'articles', where: { _status: { equals: 'draft' } }, ...scope }).then((r) => r.totalDocs), null),
    safe(payload.count({ collection: 'pages', ...scope }).then((r) => r.totalDocs), null),
    safe(payload.count({ collection: 'media', ...scope }).then((r) => r.totalDocs), null),
    safe(
      payload
        .find({ collection: 'articles', where: { _status: { equals: 'published' } }, sort: '-publishedDate', limit: 1, depth: 1, ...scope })
        .then((r) => (r.docs[0] as unknown as Doc) ?? null),
      null,
    ),
    safe(
      payload
        .find({
          collection: 'articles',
          where: { _status: { equals: 'published' } },
          select: { publishedDate: true },
          pagination: false,
          depth: 0,
          ...scope,
        })
        .then((r) => r.docs as unknown as Doc[]),
      [] as Doc[],
    ),
    safe(
      payload
        .find({ collection: 'articles', where: { _status: { equals: 'draft' } }, sort: '-updatedAt', limit: 4, depth: 0, ...scope })
        .then((r) => r.docs as unknown as Doc[]),
      [] as Doc[],
    ),
    // Photos de terrain : couvertures des dernières actualités publiées (pas de bannières en double).
    safe(
      payload
        .find({
          collection: 'articles',
          where: { _status: { equals: 'published' }, cover: { exists: true } },
          sort: '-publishedDate',
          limit: 7,
          depth: 1,
          ...scope,
        })
        .then((r) => (r.docs as unknown as Doc[]).slice(1)),
      [] as Doc[],
    ),
    safe(payload.find({ collection: 'activityLog', sort: '-createdAt', limit: 5, depth: 0, ...scope }).then((r) => r.docs as unknown as Doc[]), [] as Doc[]),
  ])

  // Rythme : nombre d'actualités par mois sur les 24 derniers mois (mois courant inclus).
  const months = Array.from({ length: MONTHS }, (_, i) => {
    const start = new Date(now.getFullYear(), now.getMonth() - (MONTHS - 1 - i), 1)
    return { start, count: 0 }
  })
  for (const doc of history) {
    if (!doc.publishedDate) continue
    const d = new Date(doc.publishedDate)
    const idx = MONTHS - 1 - monthsAgo(d, now)
    if (idx >= 0 && idx < MONTHS) months[idx].count++
  }
  const peak = Math.max(1, ...months.map((m) => m.count))
  const inWindow = months.reduce((n, m) => n + m.count, 0)
  const lastDate = lead?.publishedDate ? new Date(lead.publishedDate) : null
  const quiet = lastDate ? monthsAgo(lastDate, now) >= 2 : false

  const name = String((user as unknown as Doc).name ?? '').trim()
  const cover = imageOf(lead?.cover)

  const figures = [
    { label: 'Actualités en ligne', value: published, href: `${ADMIN}/articles?where[_status][equals]=published` },
    { label: 'Brouillons à relire', value: drafts, href: `${ADMIN}/articles?where[_status][equals]=draft` },
    { label: 'Pages', value: pages, href: `${ADMIN}/pages` },
    { label: 'Médias', value: mediaCount, href: `${ADMIN}/media` },
  ].filter((f) => f.value !== null)

  return (
    <section className="cw" aria-labelledby="cw-title">
      {/* En-tête : qui, quand, que faire */}
      <header className="cw-head cw-in" style={{ '--i': 0 } as CSSProperties}>
        <div className="cw-head__text">
          <p className="cw-head__date">{fmtDay.format(now)}</p>
          <h1 id="cw-title" className="cw-head__title">
            {name ? `Bonjour, ${name}` : 'Bonjour'}
          </h1>
        </div>
        <nav className="cw-actions" aria-label="Actions rapides">
          <Link href={`${ADMIN}/articles/create`} className="btn btn--style-primary btn--size-medium cw-actions__main">
            Rédiger une actualité
          </Link>
          <Link href={`${ADMIN}/media/create`} className="cw-actions__link">
            Ajouter des photos
          </Link>
          <a href="/" target="_blank" rel="noopener" className="cw-actions__link">
            Voir le site
          </a>
        </nav>
      </header>

      <div className="cw-grid">
        {/* À la une : la dernière actualité publiée */}
        {lead && (
          <article className="cw-lead cw-in" style={{ '--i': 1 } as CSSProperties} aria-labelledby="cw-lead-title">
            <Link href={`${ADMIN}/articles/${lead.id}`} className="cw-lead__media" tabIndex={-1} aria-hidden="true">
              {cover ? <img src={cover.src} alt="" loading="eager" decoding="async" /> : <span className="cw-lead__empty">Sans photo de couverture</span>}
            </Link>
            <div className="cw-lead__body">
              <p className="cw-lead__kicker">Dernière actualité en ligne, le {fmt(fmtDate, lead.publishedDate)}</p>
              <h2 id="cw-lead-title" className="cw-lead__title">
                <Link href={`${ADMIN}/articles/${lead.id}`}>{lead.title}</Link>
              </h2>
              <div className="cw-lead__actions">
                <Link href={`${ADMIN}/articles/${lead.id}`} className="btn btn--style-secondary btn--size-small">
                  Modifier
                </Link>
                <a href={`/actualites/${lead.slug}/`} target="_blank" rel="noopener" className="cw-actions__link">
                  Voir sur le site
                </a>
              </div>
            </div>
          </article>
        )}

        <div className="cw-side">
          {/* Chiffres clés */}
          {figures.length > 0 && (
            <dl className="cw-figures cw-in" style={{ '--i': 2 } as CSSProperties}>
              {figures.map((f) => (
                <Link key={f.label} href={f.href} className="cw-figure">
                  <dt className="cw-figure__label">{f.label}</dt>
                  <dd className="cw-figure__value">{f.value}</dd>
                </Link>
              ))}
            </dl>
          )}

          {/* Rythme de publication */}
          {history.length > 0 && (
            <figure className="cw-rhythm cw-in" style={{ '--i': 3 } as CSSProperties} aria-labelledby="cw-rhythm-title">
              <figcaption className="cw-rhythm__head">
                <h2 id="cw-rhythm-title" className="cw-section-title">
                  Rythme de publication
                </h2>
                <p className="cw-rhythm__summary">
                  {inWindow} actualité{inWindow > 1 ? 's' : ''} sur 24 mois
                  {lastDate && (
                    <>
                      <br />
                      <span className={quiet ? 'cw-rhythm__alert' : undefined}>
                        Dernière publication {sinceLabel(lastDate, now)}
                      </span>
                    </>
                  )}
                </p>
              </figcaption>
              <ol className="cw-bars" style={{ '--peak': peak } as CSSProperties}>
                {months.map((m, i) => {
                  const label = `${fmtMonth.format(m.start)} : ${m.count === 0 ? 'aucune actualité' : `${m.count} actualité${m.count > 1 ? 's' : ''}`}`
                  const isJanuary = m.start.getMonth() === 0
                  return (
                    <li
                      key={m.start.toISOString()}
                      className={m.count === 0 ? 'cw-bars__item is-empty' : 'cw-bars__item'}
                      style={{ '--n': m.count, '--b': i } as CSSProperties}>
                      <Link href={monthHref(m.start)} className="cw-bar" aria-label={label} data-tip={label}>
                        <span className="cw-bar__fill" />
                      </Link>
                      {(isJanuary || i === MONTHS - 1) && (
                        <span className="cw-bars__tick" aria-hidden="true">
                          {i === MONTHS - 1 ? 'Ce mois' : m.start.getFullYear()}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ol>
            </figure>
          )}
        </div>
      </div>

      <div className="cw-grid cw-grid--low">
        {/* Brouillons, sinon dernières photos */}
        {draftDocs.length > 0 ? (
          <section className="cw-block cw-in" style={{ '--i': 4 } as CSSProperties} aria-labelledby="cw-drafts-title">
            <h2 id="cw-drafts-title" className="cw-section-title">
              Brouillons à finir
            </h2>
            <ul className="cw-list">
              {draftDocs.map((d) => (
                <li key={d.id}>
                  <Link href={`${ADMIN}/articles/${d.id}`} className="cw-list__row">
                    <span className="cw-list__what">{d.title || 'Sans titre'}</span>
                    <span className="cw-list__meta">modifié le {fmt(fmtShort, d.updatedAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {photos.length > 0 && (
          <section className="cw-block cw-in" style={{ '--i': 5 } as CSSProperties} aria-labelledby="cw-photos-title">
            <div className="cw-block__head">
              <h2 id="cw-photos-title" className="cw-section-title">
                Sur le terrain
              </h2>
              <Link href={`${ADMIN}/media`} className="cw-actions__link">
                Toute la médiathèque
              </Link>
            </div>
            <ul className="cw-photos">
              {photos.map((a) => {
                const img = imageOf(a.cover)
                if (!img) return null
                return (
                  <li key={a.id}>
                    <Link href={`${ADMIN}/articles/${a.id}`} className="cw-photo" aria-label={`Ouvrir l’actualité : ${a.title}`}>
                      <img src={img.src} alt="" loading="lazy" decoding="async" />
                      <span className="cw-photo__caption">{a.title}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        <section className="cw-block cw-in" style={{ '--i': 6 } as CSSProperties} aria-labelledby="cw-recent-title">
          <h2 id="cw-recent-title" className="cw-section-title">
            Dernières modifications
          </h2>
          {recent.length > 0 ? (
            <ol className="cw-list cw-list--timeline">
              {recent.map((e) => (
                <li key={e.id} className="cw-list__row">
                  <span className="cw-list__what">
                    {e.action} : {e.documentTitle || 'sans titre'}
                  </span>
                  <span className="cw-list__meta">
                    {e.collectionLabel}, par {e.author || 'inconnu'}, le {fmt(fmtShort, e.createdAt)}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="cw-empty">Aucune modification pour l’instant. Elles apparaîtront ici dès le premier enregistrement.</p>
          )}
        </section>
      </div>
    </section>
  )
}
