import type { CollectionConfig } from 'payload'
import { can, guardContentWrite } from '../access/content'

/**
 * Actualités du site.
 * `versions.drafts` donne trois choses d'un coup :
 *  - l'état brouillon / publié (champ `_status`),
 *  - la file « en attente » (les brouillons non encore publiés),
 *  - l'historique des versions (qui a modifié quoi, et restauration).
 * Les permissions par personne seront branchées sur `access` ensuite,
 * avec leurs propres tests.
 */
export const Articles: CollectionConfig = {
  slug: 'articles',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'publishedDate', '_status'],
  },
  access: {
    read: can('articles', 'read'),
    create: can('articles', 'create'),
    update: can('articles', 'update'),
    delete: can('articles', 'delete'),
  },
  hooks: {
    beforeChange: [guardContentWrite('articles')],
  },
  versions: {
    drafts: true,
    maxPerDoc: 50,
  },
  fields: [
    { name: 'title', type: 'text', label: 'Titre', required: true },
    {
      name: 'slug',
      type: 'text',
      label: 'Identifiant d’URL',
      required: true,
      unique: true,
      index: true,
    },
    { name: 'publishedDate', type: 'date', label: 'Date de publication' },
    { name: 'author', type: 'text', label: 'Auteur' },
    { name: 'excerpt', type: 'textarea', label: 'Chapeau' },
    { name: 'content', type: 'richText', label: 'Contenu' },
  ],
}
