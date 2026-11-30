import type { Access, CollectionBeforeChangeHook } from 'payload'
import { APIError } from 'payload'
import { hasPermission, type Resource, type Action } from './permissions'

/**
 * Fabrique une fonction d'accès Payload liée à une rubrique et une action.
 * Utilisée pour `read` / `create` / `update` / `delete` d'une collection.
 */
export const can =
  (resource: Resource, action: Action): Access =>
  ({ req }) =>
    hasPermission(req.user as never, resource, action)

/**
 * Garde d'écriture pour une rubrique de contenu (brouillon → publié).
 * Deux règles, appliquées seulement à une vraie personne connectée :
 *  1. Publier (passer un contenu en « publié ») exige le droit `publish`.
 *  2. Modifier un contenu déjà publié exige aussi le droit `publish`
 *     (un rédacteur ne retouche pas ce qui est en ligne).
 *
 * Quand il n'y a pas d'utilisateur (appel système : import, seed), la garde
 * se retire : ces opérations de confiance ne passent pas par les éditeurs.
 */
export const guardContentWrite =
  (resource: Resource): CollectionBeforeChangeHook =>
  ({ req, operation, data, originalDoc }) => {
    const user = req.user
    if (!user) return data

    const becomesPublished =
      data?._status === 'published' && originalDoc?._status !== 'published'
    if (becomesPublished && !hasPermission(user as never, resource, 'publish')) {
      throw new APIError('Publier ce contenu nécessite le droit de publier.', 403)
    }

    const editsPublished = operation === 'update' && originalDoc?._status === 'published'
    if (editsPublished && !hasPermission(user as never, resource, 'publish')) {
      throw new APIError('Modifier un contenu déjà en ligne nécessite le droit de publier.', 403)
    }

    return data
  }
