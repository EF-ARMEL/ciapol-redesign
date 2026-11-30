import type { Access, CollectionBeforeDeleteHook } from 'payload'
import { APIError } from 'payload'
import { hasPermission } from './permissions'

/**
 * Accès à la collection des personnes.
 * - Lire / modifier : soit on a le droit « users », soit on n'agit que sur
 *   soi-même (chacun peut voir et changer son propre compte, ex. mot de passe).
 * - Créer / supprimer : réservé au droit « users » (ou super-admin).
 */
export const readUsers: Access = ({ req }) => {
  const user = req.user
  if (!user) return false
  if (hasPermission(user as never, 'users', 'read')) return true
  return { id: { equals: user.id } }
}

export const updateUsers: Access = ({ req }) => {
  const user = req.user
  if (!user) return false
  if (hasPermission(user as never, 'users', 'update')) return true
  return { id: { equals: user.id } }
}

export const createUsers: Access = ({ req }) => hasPermission(req.user as never, 'users', 'create')
export const deleteUsers: Access = ({ req }) => hasPermission(req.user as never, 'users', 'delete')

/**
 * Empêche de supprimer le dernier super-admin : sinon plus personne ne peut
 * gérer les comptes et le site devient ingérable (on se verrouille dehors).
 */
export const protectLastSuperAdmin: CollectionBeforeDeleteHook = async ({ req, id }) => {
  const target = await req.payload.findByID({ collection: 'users', id, overrideAccess: true })
  if (target?.isSuperAdmin) {
    const supers = await req.payload.find({
      collection: 'users',
      where: { isSuperAdmin: { equals: true } },
      limit: 0,
      overrideAccess: true,
    })
    if (supers.totalDocs <= 1) {
      throw new APIError('Impossible de supprimer le dernier super-admin.', 400)
    }
  }
}
