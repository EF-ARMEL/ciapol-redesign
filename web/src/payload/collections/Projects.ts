import { makeContentCollection } from './makeContentCollection'

/** Projets du CIAPOL (GIAMSUC, RNO, UCP Lac Yakro, One Health, CCAC…). */
export const Projects = makeContentCollection({
  slug: 'projects',
  resource: 'projects',
  labels: { singular: 'Projet', plural: 'Projets' },
  extraFields: [
    { name: 'mission', type: 'textarea', label: 'Mission' },
    { name: 'cover', type: 'upload', relationTo: 'media', label: 'Bannière' },
    { name: 'content', type: 'richText', label: 'Contenu' },
  ],
})
