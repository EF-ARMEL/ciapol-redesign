import type { CollectionConfig } from 'payload'
import { permissionOptions } from '../access/permissions'
import {
  readUsers,
  createUsers,
  updateUsers,
  deleteUsers,
  protectLastSuperAdmin,
} from '../access/users'

/**
 * Collection des personnes qui gèrent le site (back-office).
 * `auth: true` fournit email + mot de passe et la connexion.
 *
 * Les droits sont définis à la création par des cases à cocher :
 *  - `isSuperAdmin` : le rôle ultime en haut de l'architecture (tous les droits) ;
 *  - `permissions` : la grille rubrique × action (Actualités : Publier, etc.).
 *
 * Le contrôle d'accès de cette collection elle-même (qui peut créer des
 * personnes) sera branché dans une étape suivante, avec ses tests.
 */
export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Compte', plural: 'Comptes' },
  auth: true,
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'isSuperAdmin'],
    group: 'Administration',
  },
  access: {
    read: readUsers,
    create: createUsers,
    update: updateUsers,
    delete: deleteUsers,
  },
  hooks: {
    beforeDelete: [protectLastSuperAdmin],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Nom complet',
      required: true,
    },
    {
      name: 'isSuperAdmin',
      type: 'checkbox',
      label: 'Super-admin (tous les droits)',
      defaultValue: false,
      admin: {
        description:
          'Donne tous les droits sur tout le site. À réserver aux responsables les plus hauts.',
      },
    },
    {
      name: 'permissions',
      type: 'select',
      label: 'Permissions',
      hasMany: true,
      options: permissionOptions(),
      admin: {
        description:
          'Cochez ce que cette personne peut faire. Ignoré si « Super-admin » est coché.',
        condition: (data) => !data?.isSuperAdmin,
      },
    },
  ],
}
