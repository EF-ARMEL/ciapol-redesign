import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

/**
 * Régénère le site public après une modification dans le CMS.
 * Une actualité apparaît à plusieurs endroits (accueil, liste, fiche, projets,
 * vidéos, plan du site) : on invalide tout le site, qui est petit.
 * Hors du serveur Next (import, tests), revalidatePath n'existe pas : on ignore.
 */
async function revalidateAll() {
  try {
    const { revalidatePath } = await import('next/cache')
    revalidatePath('/', 'layout')
    // Le plan du site pour les moteurs de recherche suit le contenu.
    revalidatePath('/sitemap.xml')
  } catch {
    // Pas de serveur Next en cours (script, test) : rien à régénérer.
  }
}

export const revalidateAfterChange: CollectionAfterChangeHook = async ({ doc, previousDoc }) => {
  // Un brouillon pur ne change rien en ligne, sauf s'il remplace une version publiée.
  if (doc?._status === 'published' || previousDoc?._status === 'published') await revalidateAll()
  return doc
}

export const revalidateAfterDelete: CollectionAfterDeleteHook = async ({ doc }) => {
  await revalidateAll()
  return doc
}
