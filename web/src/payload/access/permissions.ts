/**
 * Modèle de permissions « par rubrique × action ».
 * Une permission est une chaîne `rubrique:action` (ex. "articles:publish").
 * Les droits d'une personne sont la liste de ces chaînes qu'elle possède.
 * Une personne « super-admin » possède tout (le rôle ultime en haut de l'architecture).
 *
 * Modèle volontairement simple et extensible : on pourra ajouter plus tard
 * un niveau « par élément » (tel service, telle page) par-dessus celui-ci.
 */

export const RESOURCES = ['articles', 'pages', 'services', 'projects', 'media', 'users'] as const
export type Resource = (typeof RESOURCES)[number]

export const ACTIONS = ['read', 'create', 'update', 'publish', 'delete'] as const
export type Action = (typeof ACTIONS)[number]

/** Rubriques de contenu qui ont un cycle brouillon → publié (donc une action "publish"). */
export const PUBLISHABLE: readonly Resource[] = ['articles', 'pages', 'services', 'projects']

const RESOURCE_LABELS: Record<Resource, string> = {
  articles: 'Actualités',
  pages: 'Pages',
  services: 'Services',
  projects: 'Projets',
  media: 'Médias',
  users: 'Personnes',
}

const ACTION_LABELS: Record<Action, string> = {
  read: 'Lire',
  create: 'Créer',
  update: 'Modifier',
  publish: 'Publier',
  delete: 'Supprimer',
}

/** Libellé lisible d'une rubrique (pour le journal, les écrans…). */
export function resourceLabel(resource: Resource): string {
  return RESOURCE_LABELS[resource]
}

/**
 * Rubriques dont la liste est fixée par le site : chaque élément a sa mise en page
 * codée. On en modifie le contenu ; personne n'en crée ni n'en supprime dans l'admin.
 */
export const FIXED_LIST: readonly Resource[] = ['pages']

/** Actions permises pour une rubrique (pas de "publish" là où ça n'a pas de sens,
 *  ni de création/suppression pour une rubrique à liste fixe). */
export function actionsFor(resource: Resource): readonly Action[] {
  return ACTIONS.filter(
    (a) =>
      (a !== 'publish' || PUBLISHABLE.includes(resource)) &&
      ((a !== 'create' && a !== 'delete') || !FIXED_LIST.includes(resource)),
  )
}

export type PermissionString = `${Resource}:${Action}`

/** Toutes les permissions possibles, pour alimenter les cases du formulaire. */
export function allPermissions(): PermissionString[] {
  return RESOURCES.flatMap((r) => actionsFor(r).map((a) => `${r}:${a}` as PermissionString))
}

/** Options { label, value } pour un champ `select` dans l'admin. */
export function permissionOptions(): { label: string; value: PermissionString }[] {
  return RESOURCES.flatMap((r) =>
    actionsFor(r).map((a) => ({
      label: `${RESOURCE_LABELS[r]} : ${ACTION_LABELS[a]}`,
      value: `${r}:${a}` as PermissionString,
    })),
  )
}

/** Forme minimale d'une personne pour décider de ses droits. */
export interface PermissionHolder {
  isSuperAdmin?: boolean | null
  permissions?: string[] | null
}

/** La personne `user` a-t-elle le droit `action` sur la rubrique `resource` ? */
export function hasPermission(
  user: PermissionHolder | null | undefined,
  resource: Resource,
  action: Action,
): boolean {
  if (!user) return false
  if (user.isSuperAdmin) return true
  const perms = user.permissions ?? []
  return perms.includes(`${resource}:${action}`)
}
