import type { CollectionConfig } from 'payload'

/**
 * Collection des personnes qui gèrent le site (back-office).
 * `auth: true` fournit email + mot de passe et la connexion.
 * Les permissions par personne (cases à cocher) seront ajoutées
 * à cette collection dans une étape suivante, avec leurs tests.
 */
export const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  admin: {
    useAsTitle: 'name',
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Nom complet',
      required: true,
    },
  ],
}
