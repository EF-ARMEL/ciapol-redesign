import { slugify } from '../utils/slugify'
import type { CollectionConfig, Field } from 'payload'
import { can, guardContentWrite } from '../access/content'
import { afterChangeLog, afterDeleteLog } from '../access/activity'
import type { Resource } from '../access/permissions'

/**
 * Fabrique une collection de contenu cohérente (Actualités, Pages, Services,
 * Projets) : mêmes droits, même cycle brouillon → publié, même historique.
 * Évite de répéter la configuration et garantit que toutes les rubriques se
 * comportent pareil (maintenabilité : un seul endroit à faire évoluer).
 */
export function makeContentCollection(opts: {
  slug: string
  resource: Resource
  labels?: { singular: string; plural: string }
  useAsTitle?: string
  extraFields?: Field[]
}): CollectionConfig {
  const { slug, resource, labels, useAsTitle = 'title', extraFields = [] } = opts

  return {
    slug,
    labels,
    admin: {
      useAsTitle,
      defaultColumns: [useAsTitle, '_status'],
      group: 'Contenu du site',
    },
    access: {
      read: can(resource, 'read'),
      create: can(resource, 'create'),
      update: can(resource, 'update'),
      delete: can(resource, 'delete'),
    },
    hooks: {
      beforeChange: [guardContentWrite(resource)],
      afterChange: [afterChangeLog(resource)],
      afterDelete: [afterDeleteLog(resource)],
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
        // Vide accepté dans le formulaire : le hook ci-dessous le remplit depuis le titre.
        validate: (value: unknown) =>
          value === undefined || value === null || typeof value === 'string' || 'Identifiant invalide',
        admin: {
          description:
            'Fin de l’adresse de la page sur le site, par exemple « visite-d-entreprise ». Laissez vide : il est créé à partir du titre.',
        },
        hooks: {
          // Rempli depuis le titre si vide ; toujours nettoyé (minuscules, sans accents, tirets).
          beforeValidate: [
            ({ value, data }) => {
              const source = typeof value === 'string' && value.trim() ? value : String(data?.title ?? '')
              return slugify(source) || value
            },
          ],
        },
      },
      ...extraFields,
    ],
  }
}
