/**
 * Démarrage du conteneur du site (voir Dockerfile et docker-compose.yml) :
 *  1. images du CMS préparées au premier démarrage ;
 *  2. pages générées avec la base disponible (le code a été compilé dans l'image,
 *     sans base) ; Payload applique au passage les migrations en attente ;
 *  3. lancement du serveur.
 * Écrit en Node (et non en shell) pour ne pas dépendre des fins de ligne Windows.
 */
import { spawnSync, spawn } from 'node:child_process'
import fs from 'node:fs'

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit' })
  if (r.status !== 0) process.exit(r.status ?? 1)
}

if (!process.env.PAYLOAD_SECRET || process.env.PAYLOAD_SECRET.length < 32) {
  console.error(
    'PAYLOAD_SECRET manquant ou trop court (32 caractères minimum).\n' +
      'Copiez web/.env.docker.example en web/.env, mettez-y une longue chaîne aléatoire, puis relancez.',
  )
  process.exit(1)
}

run('node', ['docker/seed-media.mjs'])
console.log('Génération des pages du site (environ une minute)…')
// Next 16 renomme « .next/server/proxy.js » en « middleware.js » après la
// génération des pages. L'image contient déjà « middleware.js » (compilé) et donc
// plus de « proxy.js » : on rétablit la source du renommage, sans quoi la
// génération se termine en erreur (ENOENT).
const serverDir = '.next/server'
if (fs.existsSync(serverDir)) {
  for (const name of fs.readdirSync(serverDir)) {
    if (!name.startsWith('middleware')) continue
    const target = `${serverDir}/${name.replace(/^middleware/, 'proxy')}`
    if (!fs.existsSync(target)) fs.copyFileSync(`${serverDir}/${name}`, target)
  }
}

// Même outil de compilation que l'image (webpack, peu gourmand en mémoire) :
// mélanger webpack (image) et Turbopack (ici) produisait des pages en erreur.
run('node', [
  'node_modules/next/dist/bin/next',
  'build',
  '--webpack',
  '--experimental-build-mode=generate',
])

const server = spawn('node', ['node_modules/next/dist/bin/next', 'start', '-p', process.env.PORT || '3000'], {
  stdio: 'inherit',
})
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.kill(signal))
server.on('exit', (code) => process.exit(code ?? 0))
