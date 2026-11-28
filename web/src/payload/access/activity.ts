import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, PayloadRequest } from 'payload'
import { resourceLabel, type Resource } from './permissions'

/**
 * Journal d'activité : trace lisible de qui a fait quoi.
 * Écrit en mode système (overrideAccess) pour que le journal reste complet,
 * quels que soient les droits de l'auteur de l'action.
 */
async function logActivity(
  req: PayloadRequest,
  entry: { action: string; resource: Resource; documentTitle: string },
): Promise<void> {
  const user = req.user
  const author = user ? `${(user as { name?: string }).name ?? ''} (${(user as { email?: string }).email ?? ''})` : 'Système'
  await req.payload.create({
    collection: 'activityLog',
    overrideAccess: true,
    data: {
      action: entry.action,
      collectionLabel: resourceLabel(entry.resource),
      documentTitle: entry.documentTitle,
      author,
    },
  })
}

const titleOf = (doc: Record<string, unknown>): string =>
  (doc?.title as string) || (doc?.name as string) || (doc?.filename as string) || String(doc?.id ?? '—')

/** Hook à brancher sur `afterChange` d'une rubrique. */
export const afterChangeLog =
  (resource: Resource): CollectionAfterChangeHook =>
  async ({ req, doc, previousDoc, operation, context }) => {
    if (context?.skipActivityLog) return doc
    let action = 'Modification'
    if (operation === 'create') action = 'Création'
    else if (previousDoc?._status !== 'published' && doc?._status === 'published') action = 'Publication'
    await logActivity(req, { action, resource, documentTitle: titleOf(doc) })
    return doc
  }

/** Hook à brancher sur `afterDelete` d'une rubrique. */
export const afterDeleteLog =
  (resource: Resource): CollectionAfterDeleteHook =>
  async ({ req, doc, context }) => {
    if (context?.skipActivityLog) return
    await logActivity(req, { action: 'Suppression', resource, documentTitle: titleOf(doc) })
  }
