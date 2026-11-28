import { makeContentCollection } from './makeContentCollection'

/** Pages éditoriales (présentation, mot du directeur, décret, contact…). */
export const Pages = makeContentCollection({
  slug: 'pages',
  resource: 'pages',
  labels: { singular: 'Page', plural: 'Pages' },
  extraFields: [
    { name: 'excerpt', type: 'textarea', label: 'Résumé' },
    { name: 'cover', type: 'upload', relationTo: 'media', label: 'Image principale' },
    { name: 'content', type: 'richText', label: 'Contenu' },
  ],
})
