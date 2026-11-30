import { makeContentCollection } from './makeContentCollection'

/** Fiches des services du CIAPOL (LCE, CIPOMAR, SDGSP-VAE, SDIIC, UNIPOL…). */
export const Services = makeContentCollection({
  slug: 'services',
  resource: 'services',
  labels: { singular: 'Service', plural: 'Services' },
  extraFields: [
    { name: 'acronym', type: 'text', label: 'Sigle' },
    { name: 'mission', type: 'textarea', label: 'Mission' },
    { name: 'cover', type: 'upload', relationTo: 'media', label: 'Bannière' },
    { name: 'content', type: 'richText', label: 'Contenu' },
  ],
})
