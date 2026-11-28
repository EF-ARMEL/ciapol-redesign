/**
 * Importe tout le contenu existant (actualités + pages + images) dans Payload.
 * À lancer depuis le dossier web/ :  npx tsx scripts/run-import.ts
 * La base est choisie par DATABASE_URI (SQLite par défaut, PostgreSQL en prod).
 */
import path from 'path'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { importArticles, importPages } from '../src/payload/import/importContent'

async function main() {
  const web = process.cwd()
  const publicDir = path.join(web, 'public')
  const cache = new Map<string, string | number>()

  const payload = await getPayload({ config })

  console.log('Import des actualités…')
  const articles = await importArticles(payload, {
    articlesDir: path.join(web, 'content', 'articles'),
    publicDir,
    cache,
  })
  console.log('  actualités :', articles)

  console.log('Import des pages…')
  const pages = await importPages(payload, {
    pagesDir: path.join(web, 'content', 'pages'),
    publicDir,
    cache,
  })
  console.log('  pages :', pages)

  const ac = await payload.find({ collection: 'articles', limit: 0, overrideAccess: true })
  const pc = await payload.find({ collection: 'pages', limit: 0, overrideAccess: true })
  const mc = await payload.find({ collection: 'media', limit: 0, overrideAccess: true })
  console.log(`TOTAL  articles=${ac.totalDocs}  pages=${pc.totalDocs}  médias=${mc.totalDocs}`)

  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
