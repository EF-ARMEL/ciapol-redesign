# CIAPOL, refonte du site officiel

Refonte du site du **Centre Ivoirien Antipollution** (https://ciapol.ci) : le site public et son
administration (actualités, pages, images, comptes), sans toucher au code pour publier.

Tout le projet est dans **[web/](web/)**. Le guide de conception (charte, animations, interdits)
est dans **[web/DESIGN.md](web/DESIGN.md)** ; les commandes, l'installation et l'exploitation sont
dans **[web/README.md](web/README.md)**.

## Ce qu'il faut savoir en trois lignes

- **Stack** : Next.js 16 (serveur Node), React 19, TypeScript, Payload CMS 3 (`/admin`),
  PostgreSQL 17, Tailwind v4, GSAP, Lenis.
- **Contenu** : il vit dans le CMS. `web/content/` n'est que la source de l'import initial.
- **Site public** : 26 pages, 130 actualités, sous-site GIAMSUC, formulaires de contact et de
  signalement par courriel prérempli.

## Lancer le site complet (Docker)

Seul prérequis : Docker.

```bash
cd web
cp .env.docker.example .env      # mettre une longue chaîne aléatoire dans PAYLOAD_SECRET
docker compose up -d --build     # puis http://localhost:3000, administration sur /admin
```

Le premier démarrage charge le contenu livré (base et images) : compter quelques minutes.
Aucun compte n'est livré, la première visite de `/admin` propose de créer l'administrateur.

## Développer

```bash
cd web
npm install
cp .env.example .env.local
npm run db:up && npm run migrate && npm run dev
```

## Vérifier

```bash
cd web
npm run check    # types, lint, code mort, build, tests de parcours
```

La même vérification tourne automatiquement sur chaque envoi de code
(`.github/workflows/verification.yml`). Détail des commandes : [web/README.md](web/README.md).
