/**
 * Copie toutes les données d'une base SQLite du CMS vers PostgreSQL.
 *   node scripts/copy-sqlite-to-postgres.mjs <source.db> <postgres://...> --replace
 *
 * Préalable : le schéma PostgreSQL existe déjà (npm run migrate). Les deux bases
 * viennent de la même config Payload, donc les tables et colonnes portent les mêmes noms ;
 * seuls les types diffèrent (booléens 0/1, dates et JSON en texte côté SQLite).
 * --replace vide d'abord les tables cibles (sauf payload_migrations), en une transaction :
 * en cas d'erreur, rien n'est modifié.
 */
import { createClient } from '@libsql/client'
import pg from 'pg'

const [source, target, flag] = process.argv.slice(2)
if (!source || !target?.startsWith('postgres') || flag !== '--replace') {
  console.error('Usage : node scripts/copy-sqlite-to-postgres.mjs <source.db> <postgres://...> --replace')
  process.exit(1)
}

const lite = createClient({ url: source.startsWith('file:') ? source : `file:${source}` })
const db = new pg.Client({ connectionString: target })
await db.connect()

const BATCH = 300
const SKIP = new Set(['payload_migrations'])

const q = (name) => `"${name.replaceAll('"', '""')}"`

function convert(value, type) {
  if (value === null || value === undefined) return null
  if (type === 'boolean') return Boolean(Number(value))
  if (type.startsWith('timestamp') && typeof value === 'number') return new Date(value).toISOString()
  if ((type === 'json' || type === 'jsonb') && typeof value !== 'string') return JSON.stringify(value)
  return value
}

const liteTables = new Set(
  (await lite.execute("select name from sqlite_master where type = 'table'")).rows.map((r) => r.name),
)
const pgTables = (
  await db.query(
    "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1",
  )
).rows
  .map((r) => r.table_name)
  .filter((t) => !SKIP.has(t))

const report = []
try {
  await db.query('begin')
  // Ignore les clés étrangères pendant le chargement (l'ordre des tables n'importe plus).
  await db.query('set local session_replication_role = replica')
  await db.query(`truncate ${pgTables.map(q).join(', ')} restart identity cascade`)

  for (const table of pgTables) {
    if (!liteTables.has(table)) {
      report.push([table, 'absente de SQLite', 0, 0])
      continue
    }
    const pgCols = (
      await db.query(
        "select column_name, data_type from information_schema.columns where table_schema = 'public' and table_name = $1",
        [table],
      )
    ).rows
    const liteCols = new Set((await lite.execute(`pragma table_info(${q(table)})`)).rows.map((r) => r.name))
    const cols = pgCols.filter((c) => liteCols.has(c.column_name))
    const missing = [...liteCols].filter((c) => !pgCols.some((p) => p.column_name === c))
    if (missing.length) throw new Error(`${table} : colonnes SQLite sans équivalent PostgreSQL : ${missing.join(', ')}`)

    const rows = (await lite.execute(`select ${cols.map((c) => q(c.column_name)).join(', ')} from ${q(table)}`)).rows
    for (let i = 0; i < rows.length; i += BATCH) {
      const chunk = rows.slice(i, i + BATCH)
      const values = []
      const tuples = chunk.map((row) => {
        const slots = cols.map((c) => {
          values.push(convert(row[c.column_name], c.data_type))
          return `$${values.length}`
        })
        return `(${slots.join(', ')})`
      })
      await db.query(
        `insert into ${q(table)} (${cols.map((c) => q(c.column_name)).join(', ')}) values ${tuples.join(', ')}`,
        values,
      )
    }
    const copied = Number((await db.query(`select count(*) from ${q(table)}`)).rows[0].count)
    report.push([table, copied === rows.length ? 'ok' : 'ÉCART', rows.length, copied])
  }

  // Les compteurs d'identifiants reprennent après le plus grand id copié.
  const seqs = (
    await db.query(
      "select table_name, column_name from information_schema.columns where table_schema = 'public' and column_default like 'nextval(%'",
    )
  ).rows
  for (const { table_name, column_name } of seqs) {
    await db.query(
      `select setval(pg_get_serial_sequence($1, $2), coalesce((select max(${q(column_name)}) from ${q(table_name)}), 0) + 1, false)`,
      [table_name, column_name],
    )
  }

  if (report.some((r) => r[1] === 'ÉCART')) throw new Error('Nombre de lignes différent après copie')
  await db.query('commit')
} catch (error) {
  await db.query('rollback')
  console.table(report)
  console.error('Copie annulée :', error.message)
  process.exit(1)
} finally {
  await db.end()
}

console.table(report.map(([table, etat, sqlite, postgres]) => ({ table, etat, sqlite, postgres })))
console.log('Copie terminée.')
