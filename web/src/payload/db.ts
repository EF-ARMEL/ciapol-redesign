import { postgresAdapter } from '@payloadcms/db-postgres'
import { sqliteAdapter } from '@payloadcms/db-sqlite'

/**
 * Choix de la base de données selon l'environnement.
 * - Production (CIAPOL) : PostgreSQL via DATABASE_URI (postgres://...).
 * - Développement et tests : SQLite (aucun serveur à lancer).
 * Le schéma est synchronisé automatiquement en dev (`push: true`) ;
 * en production, on utilisera des migrations versionnées.
 */
export function selectDatabase() {
  const uri = process.env.DATABASE_URI ?? ''

  if (uri.startsWith('postgres')) {
    return postgresAdapter({
      pool: { connectionString: uri },
      push: process.env.NODE_ENV !== 'production',
    })
  }

  return sqliteAdapter({
    client: { url: uri || 'file:./cms-dev.db' },
    push: true,
  })
}
