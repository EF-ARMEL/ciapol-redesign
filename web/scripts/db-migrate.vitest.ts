import { it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import dotenv from 'dotenv'
import { getPayload } from 'payload'

/**
 * Migrations PostgreSQL. Remplace `payload migrate`, dont le chargeur tsx plante avec Next 16.
 *   npm run migrate          applique les migrations en attente
 *   npm run migrate:status   liste les migrations et leur état
 *   npm run migrate:create   crée une migration d'après les changements de collections
 *                            (nom facultatif : MIGRATION_NAME=ajout-champ)
 * La base vient de DATABASE_URI (.env.local), qui doit être une adresse postgres://.
 */
dotenv.config({ path: '.env.local' })

const action = process.env.MIGRATE_ACTION ?? 'status'
const migrationDir = path.resolve('src/migrations')

/** Payload charge les migrations avec Node, qui retire les types mais exige `import type`
 *  pour les noms qui n'existent qu'en TypeScript. Le fichier généré ne le fait pas : on le corrige. */
function fixTypeImports() {
  for (const file of fs.readdirSync(migrationDir)) {
    if (!file.endsWith('.ts') || file === 'index.ts') continue
    const full = path.join(migrationDir, file)
    const source = fs.readFileSync(full, 'utf8')
    const fixed = source.replace(
      "import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'",
      "import type { MigrateUpArgs, MigrateDownArgs } from '@payloadcms/db-postgres'\nimport { sql } from '@payloadcms/db-postgres'",
    )
    if (fixed !== source) fs.writeFileSync(full, fixed)
  }
}

/** Sans changement de schéma, Payload crée quand même une migration vide (son option
 *  skipEmpty termine le processus, ce qui casse Vitest) : on la supprime et on refait l'index. */
function dropEmptyMigrations() {
  const files = fs.readdirSync(migrationDir).filter((f) => f.endsWith('.ts') && f !== 'index.ts')
  for (const file of files) {
    if (fs.readFileSync(path.join(migrationDir, file), 'utf8').includes('sql`')) continue
    fs.rmSync(path.join(migrationDir, file))
    fs.rmSync(path.join(migrationDir, file.replace(/\.ts$/, '.json')), { force: true })
    console.log(`Aucun changement de schéma : migration vide ${file} supprimée.`)
  }
  const names = fs
    .readdirSync(migrationDir)
    .filter((f) => f.endsWith('.ts') && f !== 'index.ts')
    .map((f) => f.replace(/\.ts$/, ''))
    .sort()
  const imports = names.map((n) => `import * as migration_${n} from './${n}';`).join('\n')
  const entries = names
    .map((n) => `  {\n    up: migration_${n}.up,\n    down: migration_${n}.down,\n    name: '${n}'\n  },`)
    .join('\n')
  fs.writeFileSync(
    path.join(migrationDir, 'index.ts'),
    `${imports}\n\nexport const migrations = [\n${entries}\n];\n`,
  )
}

it(`migrations PostgreSQL : ${action}`, async () => {
  expect(process.env.DATABASE_URI ?? '', 'DATABASE_URI doit pointer vers PostgreSQL').toMatch(
    /^postgres/,
  )
  const { default: config } = await import('../src/payload.config')
  const payload = await getPayload({ config: await config })
  try {
    if (action === 'create') {
      await payload.db.createMigration({
        migrationName: process.env.MIGRATION_NAME || 'modification',
        payload,
        forceAcceptWarning: true,
      })
      fixTypeImports()
      dropEmptyMigrations()
    } else if (action === 'up') {
      await payload.db.migrate()
    } else {
      await payload.db.migrateStatus()
    }
  } finally {
    await payload.db.destroy?.()
  }
}, 300_000)
