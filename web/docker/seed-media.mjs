/**
 * Premier démarrage : remplit le dossier des images du CMS (MEDIA_DIR) à partir de
 * docker/seed/media-manifest.json : copie de l'original (public/ ou media-extra/)
 * puis calcul des versions réduites aux dimensions enregistrées en base.
 * Ne fait rien si le dossier a déjà été rempli (fichier témoin .seeded).
 */
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const dir = process.env.MEDIA_DIR || 'media-uploads'
const marker = path.join(dir, '.seeded')
const manifestFile = 'docker/seed/media-manifest.json'

fs.mkdirSync(dir, { recursive: true })
if (fs.existsSync(marker) || !fs.existsSync(manifestFile)) process.exit(0)

const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'))
console.log(`Images du CMS : préparation de ${manifest.length} fichiers (premier démarrage seulement)…`)

let done = 0
for (const item of manifest) {
  const target = path.join(dir, item.file)
  if (!fs.existsSync(target)) {
    if (!fs.existsSync(item.from)) {
      console.warn(`Source introuvable, image ignorée : ${item.from}`)
      continue
    }
    fs.copyFileSync(item.from, target)
  }
  for (const size of item.sizes) {
    const out = path.join(dir, size.file)
    if (fs.existsSync(out)) continue
    try {
      await sharp(target).resize(Number(size.width), Number(size.height), { fit: 'cover' }).toFile(out)
    } catch (e) {
      console.warn(`Version réduite non calculée (${size.file}) : ${e.message}`)
    }
  }
  if (++done % 200 === 0) console.log(`  ${done} / ${manifest.length}`)
}

fs.writeFileSync(marker, new Date().toISOString())
console.log(`Images du CMS prêtes (${done}).`)
