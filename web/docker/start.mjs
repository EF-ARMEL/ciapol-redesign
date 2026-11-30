/**
 * Démarrage du conteneur du site (voir Dockerfile et docker-compose.yml) :
 *  1. images du CMS préparées au premier démarrage ;
 *  2. pages générées avec la base disponible (le code a été compilé dans l'image,
 *     sans base) ; Payload applique au passage les migrations en attente ;
 *  3. lancement du serveur.
 * Écrit en Node (et non en shell) pour ne pas dépendre des fins de ligne Windows.
 */
import { spawnSync, spawn } from 'node:child_process'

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
run('node', ['node_modules/next/dist/bin/next', 'build', '--experimental-build-mode=generate'])

const server = spawn('node', ['node_modules/next/dist/bin/next', 'start', '-p', process.env.PORT || '3000'], {
  stdio: 'inherit',
})
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.kill(signal))
server.on('exit', (code) => process.exit(code ?? 0))
