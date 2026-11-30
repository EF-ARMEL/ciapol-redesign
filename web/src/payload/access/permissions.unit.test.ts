import { describe, it, expect } from 'vitest'
import {
  hasPermission,
  allPermissions,
  permissionOptions,
  actionsFor,
} from './permissions'

describe('Modèle de permissions', () => {
  it('le super-admin a tous les droits', () => {
    const boss = { isSuperAdmin: true }
    expect(hasPermission(boss, 'articles', 'publish')).toBe(true)
    expect(hasPermission(boss, 'users', 'delete')).toBe(true)
  })

  it('une personne a seulement les droits cochés', () => {
    const agent = { permissions: ['articles:create', 'articles:update'] }
    expect(hasPermission(agent, 'articles', 'create')).toBe(true)
    expect(hasPermission(agent, 'articles', 'update')).toBe(true)
    expect(hasPermission(agent, 'articles', 'publish')).toBe(false)
    expect(hasPermission(agent, 'services', 'create')).toBe(false)
  })

  it('aucune personne (non connecté) n’a aucun droit', () => {
    expect(hasPermission(null, 'articles', 'read')).toBe(false)
    expect(hasPermission(undefined, 'articles', 'read')).toBe(false)
  })

  it('les permissions vides ne donnent aucun droit', () => {
    expect(hasPermission({ permissions: [] }, 'articles', 'read')).toBe(false)
    expect(hasPermission({ isSuperAdmin: false, permissions: null }, 'articles', 'read')).toBe(false)
  })

  it('seules les rubriques publiables ont une action "publish"', () => {
    expect(actionsFor('articles')).toContain('publish')
    expect(actionsFor('media')).not.toContain('publish')
    expect(actionsFor('users')).not.toContain('publish')
  })

  it('la liste des permissions et les options sont cohérentes', () => {
    const perms = allPermissions()
    const opts = permissionOptions()
    expect(opts.length).toBe(perms.length)
    // Articles: 5 actions ; Médias et Personnes: 4 chacune (pas de publish).
    expect(perms).toContain('articles:publish')
    expect(perms).not.toContain('media:publish')
    expect(perms).not.toContain('users:publish')
  })
})
