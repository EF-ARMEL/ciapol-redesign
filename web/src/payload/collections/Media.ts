import path from 'path'
import { fileURLToPath } from 'url'
import type { CollectionConfig } from 'payload'
import { can } from '../access/content'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Médiathèque : images et documents du site.
 * Lecture publique (le site affiche les médias) ; l'ajout, la modification
 * et la suppression suivent les droits de la rubrique « Médias ».
 * Génère des tailles d'image à la volée (plus léger côté public).
 * Fichiers rangés dans MEDIA_DIR si défini (volume Docker en production,
 * dossier temporaire en test), sinon dans web/media-uploads.
 */
export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Média', plural: 'Médias' },
  admin: { group: 'Médiathèque' },
  access: {
    read: () => true,
    create: can('media', 'create'),
    update: can('media', 'update'),
    delete: can('media', 'delete'),
  },
  upload: {
    staticDir: process.env.MEDIA_DIR || path.resolve(dirname, '../../../media-uploads'),
    mimeTypes: ['image/*', 'application/pdf'],
    // Pas d'import depuis une adresse internet : on dépose ou on choisit un fichier, c'est tout.
    pasteURL: false,
    imageSizes: [
      { name: 'card', width: 768, height: undefined },
      { name: 'hero', width: 1600, height: undefined },
    ],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      label: 'Texte alternatif',
      admin: { description: 'Décrit l’image pour l’accessibilité et le référencement.' },
    },
  ],
}
