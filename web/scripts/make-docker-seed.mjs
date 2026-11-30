/**
 * Prépare les données de départ livrées avec le projet (dossier docker/seed),
 * pour qu'un `docker compose up` sur une machine neuve démarre avec tout le contenu.
 *   node scripts/make-docker-seed.mjs
 * À relancer avant une livraison si le contenu a changé.
 *
 * - ciapol.sql.gz : copie de la base PostgreSQL locale (conteneur ciapol-postgres),
 *   SANS les comptes, sessions, préférences ni journal d'activité : la personne qui
 *   reprend le site crée son propre compte administrateur au premier passage sur /admin.
 * - media-manifest.json : pour chaque image du CMS, le fichier identique déjà présent
 *   dans public/ (rien de lourd à ajouter au dépôt) et ses versions réduites à recalculer.
 * - media-extra/ : les rares images absentes de public/.
 */
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import pg from 'pg'

process.loadEnvFile('.env.local')
const MEDIA_DIR = process.env.MEDIA_DIR || 'media-uploads'
const OUT = 'docker/seed'
const EXTRA = path.join(OUT, 'media-extra')

// Données liées aux personnes : jamais livrées.
const PRIVATE_TABLES = [
  'users',
  'users_sessions',
  'users_permissions',
  'activity_log',
  'payload_preferences',
  'payload_preferences_rels',
  'payload_locked_documents',
  'payload_locked_documents_rels',
  'payload_kv',
]

fs.mkdirSync(OUT, { recursive: true })
fs.rmSync(EXTRA, { recursive: true, force: true })
fs.mkdirSync(EXTRA)

// 1. Base : schéma + contenu, sans les données privées.
const dump = execFileSync(
  'docker',
  [
    'exec', 'ciapol-postgres', 'pg_dump', '-U', 'ciapol', '-d', 'ciapol',
    '--no-owner', '--no-privileges',
    ...PRIVATE_TABLES.flatMap((t) => ['--exclude-table-data', t]),
  ],
  { maxBuffer: 512 * 1024 * 1024 },
)
fs.writeFileSync(path.join(OUT, 'ciapol.sql.gz'), zlib.gzipSync(dump, { level: 9 }))

// 2. Images : retrouver chaque original dans public/ par son contenu.
const hash = (f) => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex')
const walk = (d) =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
const inPublic = new Map(walk('public').map((f) => [hash(f), f.split(path.sep).join('/')]))

const db = new pg.Client({ connectionString: process.env.DATABASE_URI })
await db.connect()
const { rows } = await db.query(`
  select filename,
         sizes_card_filename as card_file, sizes_card_width as card_w, sizes_card_height as card_h,
         sizes_hero_filename as hero_file, sizes_hero_width as hero_w, sizes_hero_height as hero_h
  from media where filename is not null order by id`)
await db.end()

const manifest = []
let fromPublic = 0
for (const r of rows) {
  const file = path.join(MEDIA_DIR, r.filename)
  if (!fs.existsSync(file)) {
    console.warn(`Image absente du disque, ignorée : ${r.filename}`)
    continue
  }
  let from = inPublic.get(hash(file))
  if (from) fromPublic++
  else {
    fs.copyFileSync(file, path.join(EXTRA, r.filename))
    from = `docker/seed/media-extra/${r.filename}`
  }
  const sizes = [
    [r.card_file, r.card_w, r.card_h],
    [r.hero_file, r.hero_w, r.hero_h],
  ]
    .filter(([f]) => f)
    // PostgreSQL renvoie les colonnes numériques en texte : sharp exige des nombres.
    .map(([f, width, height]) => ({ file: f, width: Number(width), height: Number(height) }))
  manifest.push({ file: r.filename, from, sizes })
}
fs.writeFileSync(path.join(OUT, 'media-manifest.json'), JSON.stringify(manifest))

const kb = (f) => `${Math.round(fs.statSync(f).size / 1024)} Ko`
console.log(`Base : ${kb(path.join(OUT, 'ciapol.sql.gz'))} (sans comptes ni journal)`)
console.log(`Images : ${manifest.length} (dont ${fromPublic} reprises de public/, ${manifest.length - fromPublic} dans media-extra/)`)
