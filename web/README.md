# Site du CIAPOL - refonte

Site officiel du Centre Ivoirien Antipollution : un site public et une administration pour modifier actualites, pages et images sans toucher au code.
Stack : **Next.js 16**, **Payload CMS 3** (administration sur /admin), **PostgreSQL 17**, TypeScript, Tailwind v4, GSAP, Lenis.

---

## Prerequis

| Outil | Version minimale | Verification |
|---|---|---|
| Docker Desktop | toute version recente | docker --version |
| Node.js | 22 | node --version |
| npm | 10 | npm --version |

---

## Lancer le projet avec Docker

Seul Docker est necessaire pour faire tourner le site.

**1. Recuperer le code**

Telecharger ou cloner le depot, puis ouvrir un terminal dans le dossier web.

**2. Creer le fichier de variables**

Copier .env.docker.example en .env :

    cp .env.docker.example .env

Ouvrir .env et renseigner PAYLOAD_SECRET (obligatoire, au moins 32 caracteres).
Pour en generer une :

    node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"

Variables a renseigner (sans mot de passe reel) :

    PAYLOAD_SECRET=mettre-ici-la-cle-generee
    POSTGRES_PASSWORD=ciapol_local
    SITE_PORT=3000
    SMTP_HOST=
    SMTP_PORT=587
    SMTP_SECURE=false
    SMTP_USER=
    SMTP_PASS=
    SMTP_FROM=site@ciapol.ci
    MAIL_TO=courrier@ciapol.ci

**3. Lancer**

    docker compose up -d --build

Suivre le demarrage (quelques minutes la premiere fois) :

    docker compose logs -f site

**4. Ouvrir**

- Site public : http://localhost:3000
- Administration : http://localhost:3000/admin

---

## Creer le premier compte administrateur

Au premier passage sur /admin, Payload affiche un formulaire Creer votre compte.
Renseigner un e-mail et un mot de passe. Ce compte est le seul a avoir tous les droits.
Aucun compte n'est livre avec le projet : chaque installation cree le sien.

---

## Tests Playwright (optionnel)

70 tests automatises verifient la navigation, les pages, la securite et les formulaires.

Installer les navigateurs de test (une seule fois) :

    npx playwright install chromium

Lancer les tests (la base Docker doit tourner) :

    npm test

Les tests ouvrent Chromium le temps du lancement, puis le ferment. Ils ne tournent pas en arriere-plan.

---

## Machines avec peu de RAM (Windows, 8 Go)

Docker utilise WSL2 qui peut consommer jusqu'a la moitie de la RAM.
Pour le limiter a 2 Go, creer ou modifier C:\Users\<votre-nom>\.wslconfig :

    [wsl2]
    memory=2GB

Appliquer : wsl --shutdown, puis relancer Docker Desktop.
Les tests Playwright demandent environ 2,5 Go libres : fermer le navigateur avant de les lancer.

---

## Commandes utiles

| Commande | Role |
|---|---|
| docker compose up -d --build | Lancer ou mettre a jour apres un git pull |
| docker compose logs -f site | Suivre les logs du site |
| docker compose stop | Arreter sans rien perdre |
| docker compose down -v | Tout effacer (base et images comprises) |
| npm run dev | Developpement local (Node requis, base Docker) |
| npm run build | Build de production |
| npm run typecheck | Verifier les types TypeScript |
| npm run lint | Verifier le code |
| npm test | Tests Playwright |

---

## Problemes courants

**Le site ne demarre pas / PAYLOAD_SECRET manquant**
Le fichier .env est absent ou PAYLOAD_SECRET est vide. Verifier et relancer docker compose up -d --build.

**Premier demarrage tres long**
Normal : la base est remplie avec 130 actualites, 26 pages et 1243 images. Compter 5 a 10 minutes.

**Port 3000 deja utilise**
Changer SITE_PORT=3001 dans .env, puis docker compose up -d --build.

**Tests Playwright qui plantent**
Pas assez de RAM libre. Fermer Chrome et les autres logiciels, puis relancer.

**docker compose introuvable**
Utiliser docker-compose (avec tiret) si Docker Desktop est une ancienne version.

**Postgres ne repond pas sur 5433**
Le conteneur demarre encore. Attendre, puis docker compose ps : statut healthy attendu.

---

## Organisation du code

    src/app/(site)/       Pages publiques
    src/app/(payload)/    Administration Payload
    src/payload/          Collections, droits, hooks
    src/migrations/       Migrations PostgreSQL
    src/components/       Blocs reutilisables
    src/motion/           Animations (lagune WebGL, Lenis, GSAP)
    tests/                Tests Playwright
    docker/               Conteneur et contenu livre