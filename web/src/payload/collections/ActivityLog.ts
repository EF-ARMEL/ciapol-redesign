import type { CollectionConfig } from 'payload'

/**
 * Journal d'activité, en lecture seule via l'interface.
 * Écrit uniquement par les hooks système (jamais à la main), pour que
 * l'historique « qui a fait quoi » ne puisse pas être falsifié.
 */
export const ActivityLog: CollectionConfig = {
  slug: 'activityLog',
  labels: { singular: 'Activité', plural: 'Journal d’activité' },
  access: {
    read: ({ req }) => Boolean(req.user),
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  admin: {
    useAsTitle: 'documentTitle',
    defaultColumns: ['action', 'collectionLabel', 'documentTitle', 'author', 'createdAt'],
    group: 'Administration',
  },
  fields: [
    { name: 'action', type: 'text', label: 'Action' },
    { name: 'collectionLabel', type: 'text', label: 'Rubrique' },
    { name: 'documentTitle', type: 'text', label: 'Élément' },
    { name: 'author', type: 'text', label: 'Par' },
  ],
}
