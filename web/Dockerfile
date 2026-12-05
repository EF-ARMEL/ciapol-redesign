# Site CIAPOL (Next.js + Payload CMS). Utilisé par docker-compose.yml (service « site »).
# Le code est compilé ici, sans base de données ; les pages sont générées au démarrage
# du conteneur, quand PostgreSQL est disponible (docker/start.mjs).

FROM node:22.18.0-bookworm-slim@sha256:752ea8a2f758c34002a0461bd9f1cee4f9a3c36d48494586f60ffce1fc708e0e AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Dépendances (couche mise en cache tant que package-lock.json ne change pas).
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Compilation, sans base : valeurs factices, jamais utilisées à l'exécution.
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Compilation avec webpack (et non Turbopack) : elle tient dans la mémoire
# limitée de la machine de build (2 Go sous WSL ici), à résultat identique.
RUN DATABASE_URI=postgres://build:build@127.0.0.1:1/build PAYLOAD_SECRET=build \
    NODE_OPTIONS=--max-old-space-size=1400 \
    node node_modules/next/dist/bin/next build --webpack --experimental-build-mode=compile

FROM base AS run
ENV NODE_ENV=production \
    PORT=3000 \
    MEDIA_DIR=/data/media
RUN mkdir -p /data/media && chown node:node /data/media
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3000
CMD ["node", "docker/start.mjs"]
