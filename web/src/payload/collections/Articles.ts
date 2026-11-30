import { makeContentCollection } from './makeContentCollection'
import { revalidateAfterChange, revalidateAfterDelete } from '../hooks/revalidateSite'

/**
 * Actualités du site. Construites avec la fabrique commune : droits par
 * rubrique, cycle brouillon → publié, historique des versions.
 */
const base = makeContentCollection({
  slug: 'articles',
  resource: 'articles',
  labels: { singular: 'Actualité', plural: 'Actualités' },
  extraFields: [
    {
      name: 'publishedDate',
      type: 'date',
      label: 'Date de publication',
      admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd/MM/yyyy' } },
    },
    { name: 'author', type: 'text', label: 'Auteur' },
    { name: 'excerpt', type: 'textarea', label: 'Chapeau' },
    { name: 'cover', type: 'upload', relationTo: 'media', label: 'Image de couverture' },
    { name: 'images', type: 'upload', relationTo: 'media', hasMany: true, label: 'Galerie' },
    { name: 'content', type: 'richText', label: 'Contenu' },
    {
      name: 'categories',
      type: 'text',
      hasMany: true,
      label: 'Catégories',
      admin: {
        description:
          'Tapez une catégorie puis Entrée. « Vedette » met l’actualité à la une de l’accueil ; « ONE HEALTH » l’affiche sur la page du projet.',
      },
    },
    {
      name: 'tags',
      type: 'text',
      hasMany: true,
      label: 'Mots-clés',
      admin: { description: 'Facultatif. « CCAC » affiche l’actualité sur la page du projet CCAC.' },
    },
    {
      name: 'videos',
      type: 'array',
      label: 'Vidéos',
      labels: { singular: 'Vidéo', plural: 'Vidéos' },
      admin: { description: 'Adresse d’une vidéo YouTube, affichée sous le texte.' },
      fields: [{ name: 'url', type: 'text', label: 'Adresse de la vidéo', required: true }],
    },
    {
      name: 'documents',
      type: 'array',
      label: 'Documents à télécharger',
      labels: { singular: 'Document', plural: 'Documents' },
      fields: [
        { name: 'label', type: 'text', label: 'Nom affiché', required: true },
        { name: 'url', type: 'text', label: 'Adresse du document', required: true },
      ],
    },
  ],
})

/** Toute publication, modification ou suppression met à jour le site public. */
export const Articles = {
  ...base,
  hooks: {
    ...base.hooks,
    afterChange: [...(base.hooks?.afterChange ?? []), revalidateAfterChange],
    afterDelete: [...(base.hooks?.afterDelete ?? []), revalidateAfterDelete],
  },
}
