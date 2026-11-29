import { makeContentCollection } from './makeContentCollection'

/**
 * Actualités du site. Construites avec la fabrique commune : droits par
 * rubrique, cycle brouillon → publié, historique des versions.
 */
export const Articles = makeContentCollection({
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
  ],
})
