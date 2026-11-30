import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { migrations } from '../migrations'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Choix de la base de données selon DATABASE_URI.
 * - PostgreSQL (postgres://...) : base de référence, en local via Docker
 *   (docker-compose.yml) et en production. Le schéma vient UNIQUEMENT des
 *   migrations versionnées de src/migrations : `npm run migrate` les applique,
 *   et un serveur de production les applique seul au démarrage.
 *   Après une modification de collection : `npm run migrate:create`.
 * - SQLite (file:...) : tests automatisés, schéma synchronisé à la volée.
 */
export function selectDatabase() {
  const uri = process.env.DATABASE_URI ?? ''

  if (uri.startsWith('postgres')) {
    return postgresAdapter({
      pool: { connectionString: uri },
      push: false,
      migrationDir: path.resolve(dirname, '../migrations'),
      prodMigrations: migrations,
    })
  }

  return sqliteAdapter({
    client: { url: uri || 'file:./cms-dev.db' },
    push: true,
  })
}
