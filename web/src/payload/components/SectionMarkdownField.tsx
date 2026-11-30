'use client'

import type { TextareaFieldClientComponent } from 'payload'
import { Button, TextareaInput, useField, useListDrawer } from '@payloadcms/ui'
import { ImagePlus } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'

/**
 * Texte Markdown d'une section de page, avec une barre d'images au-dessus :
 * - « Insérer une image » ouvre la médiathèque (recherche ou nouveau téléversement)
 *   et place `![texte alternatif](adresse)` à l'endroit du curseur ;
 * - les vignettes montrent les images déjà présentes ; un clic sélectionne
 *   l'image dans le texte, et le bouton devient « Remplacer l'image » (les gabarits
 *   lisent souvent la première image d'une section : c'est le cas le plus courant).
 */

type Media = {
  id: string | number
  url?: string | null
  alt?: string | null
  filename?: string | null
  mimeType?: string | null
  sizes?: { hero?: { url?: string | null } }
}

/* Constante de module : un objet recréé à chaque rendu relance la liste du tiroir en boucle. */
const ONLY_IMAGES = { media: { mimeType: { contains: 'image' } } }

const IMAGE = /!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g

function imagesIn(text: string) {
  return [...text.matchAll(IMAGE)].map((m) => ({
    alt: m[1],
    src: m[2],
    start: m.index ?? 0,
    end: (m.index ?? 0) + m[0].length,
  }))
}

function altFor(media: Media) {
  const fromFile = (media.filename ?? 'Image').replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ')
  return (media.alt?.trim() || fromFile).replace(/[[\]]/g, '')
}

function srcFor(media: Media) {
  // Version 1600 px si elle existe (plus légère), sinon l'original.
  const src = media.sizes?.hero?.url || media.url || ''
  return src.replace(/[()\s]/g, (c) => encodeURIComponent(c))
}

export const SectionMarkdownField: TextareaFieldClientComponent = (props) => {
  const { field, path: pathFromProps, readOnly } = props
  const { disabled, path, setValue, showError, value } = useField<string>({
    potentiallyStalePath: pathFromProps,
  })
  const wrapRef = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<number | null>(null)
  const text = value ?? ''
  const images = useMemo(() => imagesIn(text), [text])
  const locked = Boolean(readOnly || disabled)
  const target = selected !== null ? images[selected] : undefined

  const [ListDrawer, , { openDrawer, closeDrawer }] = useListDrawer({
    collectionSlugs: ['media'],
    uploads: true,
    filterOptions: ONLY_IMAGES,
  })

  const textarea = () => wrapRef.current?.querySelector('textarea') ?? null

  const select = useCallback((start: number, end: number) => {
    const el = textarea()
    if (!el) return
    el.focus()
    el.setSelectionRange(start, end)
  }, [])

  /** Une image est « sélectionnée » quand la sélection du texte recouvre exactement sa ligne. */
  const syncSelection = useCallback(() => {
    const el = textarea()
    if (!el) return
    const i = images.findIndex((img) => img.start === el.selectionStart && img.end === el.selectionEnd)
    setSelected(i === -1 ? null : i)
  }, [images])

  const insert = useCallback(
    async ({ doc }: { doc: { id?: string | number } }) => {
      closeDrawer()
      setError('')
      setBusy(true)
      try {
        // La liste ne renvoie que certaines colonnes : on relit le média complet.
        const res = await fetch(`/api/media/${doc.id}?depth=0`, { credentials: 'include' })
        if (!res.ok) throw new Error(String(res.status))
        const media = (await res.json()) as Media
        if (!media.mimeType?.startsWith('image/')) throw new Error('not-image')

        const snippet = `![${altFor(media)}](${srcFor(media)})`
        let start: number
        if (target) {
          // Remplacement : l'image prend exactement la place de l'ancienne.
          setValue(`${text.slice(0, target.start)}${snippet}${text.slice(target.end)}`)
          start = target.start
        } else {
          const el = textarea()
          const at = el ? el.selectionStart : text.length
          const before = text.slice(0, at).replace(/[ \t]+$/, '')
          const after = text.slice(at).replace(/^[ \t]+/, '')
          // L'image forme son propre paragraphe : une ligne vide avant et après.
          const lead = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
          const tail = after === '' || after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n'
          setValue(`${before}${lead}${snippet}${tail}${after}`)
          start = before.length + lead.length
        }
        requestAnimationFrame(() => {
          select(start, start + snippet.length)
          syncSelection()
        })
      } catch (e) {
        setError(
          e instanceof Error && e.message === 'not-image'
            ? 'Ce fichier n’est pas une image : choisissez une photo ou une illustration.'
            : 'L’image n’a pas pu être insérée. Réessayez.',
        )
      } finally {
        setBusy(false)
      }
    },
    [closeDrawer, select, setValue, syncSelection, target, text],
  )

  const toolbar = (
    <div className="section-images">
      <Button
        buttonStyle="secondary"
        size="small"
        disabled={locked || busy}
        onClick={openDrawer}
        className="section-images__add"
        aria-describedby={error ? `${path}-image-error` : undefined}
      >
        <ImagePlus aria-hidden size={16} strokeWidth={1.75} />
        <span>{busy ? 'Insertion…' : target ? 'Remplacer l’image' : 'Insérer une image'}</span>
      </Button>
      {images.length > 0 && (
        <ul className="section-images__list" aria-label={`Images de la section (${images.length})`}>
          {images.map((img, i) => (
            <li key={`${img.start}-${img.src}`}>
              <button
                type="button"
                className="section-images__thumb"
                aria-pressed={selected === i}
                onClick={() => {
                  select(img.start, img.end)
                  setSelected(i)
                }}
                title={`${img.alt || 'Image sans description'} (cliquer pour la sélectionner et la remplacer)`}
              >
                <img src={img.src} alt={img.alt || 'Image sans description'} loading="lazy" decoding="async" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p className="section-images__error" id={`${path}-image-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  )

  return (
    <div ref={wrapRef} onKeyUp={syncSelection} onMouseUp={syncSelection} onInput={syncSelection}>
      <TextareaInput
        path={path}
        label={field.label}
        description={field.admin?.description}
        rows={field.admin?.rows}
        required={field.required}
        readOnly={locked}
        showError={showError}
        value={text}
        onChange={(e) => setValue(e.target.value)}
        BeforeInput={toolbar}
      />
      <ListDrawer allowCreate onSelect={insert} />
    </div>
  )
}
