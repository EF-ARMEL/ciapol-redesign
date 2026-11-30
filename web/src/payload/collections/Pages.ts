import type { CollectionBeforeChangeHook } from 'payload'
import { ValidationError } from 'payload'
import { makeContentCollection } from './makeContentCollection'
import { revalidateAfterChange, revalidateAfterDelete } from '../hooks/revalidateSite'

/**
 * Pages du site (présentation, services, projets, contact…).
 * Chaque page est découpée en sections nommées, lues une à une par son gabarit
 * (src/lib/page-sections.ts) : on modifie le texte d'une section, pas son nom.
 * Le texte est en Markdown, conservé tel quel (commentaires techniques compris).
 */
/**
 * Les sections d'une page sont fixes : le gabarit du site les lit par leur nom.
 * Une personne connectée peut en changer le texte, pas la liste (ajout,
 * suppression, renommage, ordre). Les scripts d'import (sans utilisateur) passent.
 */
export const keepSectionList: CollectionBeforeChangeHook = ({ data, originalDoc, operation, req }) => {
  if (operation !== 'update' || !req.user || !data?.sections) return data
  const names = (list: unknown) => (Array.isArray(list) ? list.map((s) => (s as { name?: string })?.name ?? '') : [])
  const before = names(originalDoc?.sections)
  const after = names(data.sections)
  if (before.length && JSON.stringify(before) !== JSON.stringify(after)) {
    throw new ValidationError({
      collection: 'pages',
      errors: [{ path: 'sections', message: 'Les sections d’une page ne s’ajoutent, ne se suppriment et ne se renomment pas : modifiez seulement leur texte.' }],
    })
  }
  return data
}

const base = makeContentCollection({
  slug: 'pages',
  resource: 'pages',
  labels: { singular: 'Page', plural: 'Pages' },
  extraFields: [
    {
      name: 'route',
      type: 'text',
      label: 'Adresse sur le site',
      admin: { readOnly: true, description: 'Fixée par le site ; ne se modifie pas ici.' },
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description',
      admin: { description: 'Résumé de la page affiché par Google et lors des partages (environ 150 caractères).' },
    },
    {
      name: 'intro',
      type: 'textarea',
      label: 'Texte avant les sections',
      admin: { rows: 4, condition: (data) => Boolean(data?.intro?.trim()) },
    },
    {
      name: 'sections',
      type: 'array',
      label: 'Sections de la page',
      labels: { singular: 'Section', plural: 'Sections' },
      admin: {
        isSortable: false,
        initCollapsed: true,
        description:
          'Chaque section correspond à un bloc de la page. Modifiez son texte ; ne renommez pas et ne supprimez pas une section, le site en a besoin.',
        components: { RowLabel: '/payload/components/SectionRowLabel#SectionRowLabel' },
      },
      fields: [
        { name: 'name', type: 'text', label: 'Section', required: true, admin: { readOnly: true } },
        { name: 'marker', type: 'text', admin: { hidden: true } },
        {
          name: 'markdown',
          type: 'textarea',
          label: 'Texte',
          admin: {
            rows: 14,
            description:
              'Mise en forme : # Titre, **gras**, *italique*, - liste, [texte du lien](adresse). Pour une image, placez le curseur puis « Insérer une image ». Les lignes <!-- … --> sont des réglages : laissez-les.',
            components: { Field: '/payload/components/SectionMarkdownField#SectionMarkdownField' },
          },
        },
      ],
    },
    { name: 'images', type: 'array', admin: { hidden: true }, fields: [{ name: 'path', type: 'text' }] },
    { name: 'sourceUrl', type: 'text', admin: { hidden: true } },
    // Champs de l'import initial, remplacés par les sections ; gardés masqués (aucune perte en base).
    { name: 'excerpt', type: 'textarea', admin: { hidden: true } },
    { name: 'cover', type: 'upload', relationTo: 'media', admin: { hidden: true } },
    { name: 'content', type: 'richText', admin: { hidden: true } },
  ],
})

/** Toute publication, modification ou suppression met à jour le site public. */
export const Pages = {
  ...base,
  admin: {
    ...base.admin,
    description:
      'Modifiez ici le texte des pages existantes. Chaque page a sa propre mise en page sur le site : une page créée ici n’y apparaît pas sans travail de développement.',
  },
  hooks: {
    ...base.hooks,
    beforeChange: [...(base.hooks?.beforeChange ?? []), keepSectionList],
    afterChange: [...(base.hooks?.afterChange ?? []), revalidateAfterChange],
    afterDelete: [...(base.hooks?.afterDelete ?? []), revalidateAfterDelete],
  },
}
