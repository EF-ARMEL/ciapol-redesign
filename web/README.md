# Site du CIAPOL (refonte)

Refonte du site officiel du Centre Ivoirien Antipollution, avec une **administration** pour modifier les actualités, les pages et les images sans toucher au code.

- Stack : Next.js 16, React 19, TypeScript, Payload CMS 3 (administration sur `/admin`), PostgreSQL 17, Tailwind v4, GSAP, Lenis
- Règles de design et de contenu : **[DESIGN.md](DESIGN.md), à lire avant de toucher au code**

## Lancer le site avec Docker (installation, hébergement)

Seul prérequis : **Docker** (Docker Desktop sur Windows ou macOS, Docker Engine sur un serveur Linux). Rien d'autre à installer : Node.js, la base et toutes les dépendances sont dans les conteneurs.

```bash
cd web
cp .env.docker.example .env      # puis mettre une longue chaîne aléatoire dans PAYLOAD_SECRET
docker compose up -d --build
```

- Site : http://localhost:3000. Administration : http://localhost:3000/admin.
- **Premier démarrage** (quelques minutes) : la base est remplie avec tout le contenu (130 actualités, 26 pages, 1243 images), les images sont préparées, puis les pages sont générées. Suivre l'avancement avec `docker compose logs -f site`.
- **Premier passage sur `/admin`** : aucun compte n'est livré. Payload propose de créer le compte administrateur.
- Démarrages suivants : environ une minute (génération des pages). Le contenu et les images téléversées sont conservés dans les volumes `ciapol-pgdata` et `ciapol-media`.

| Commande | Rôle |
| --- | --- |
| `docker compose up -d --build` | Construire et lancer (ou mettre à jour après un `git pull`) |
| `docker compose logs -f site` | Suivre le démarrage et les erreurs du site |
| `docker compose stop` | Arrêter, sans rien perdre |
| `docker compose down -v` | **Tout effacer** (base et images téléversées comprises) |

Sur un serveur, placer un proxy HTTPS (Caddy, Nginx…) devant le port 3000 et changer `POSTGRES_PASSWORD` dans `.env` **avant le premier démarrage**.

**Sauvegarder** : la base avec `docker compose exec postgres pg_dump -U ciapol ciapol > sauvegarde.sql`, les images en copiant le volume `ciapol-media`.

## Développer

Prérequis : Node.js 22 et Docker (pour la base).

```bash
cd web
npm install
cp .env.example .env.local      # adresse de la base, PAYLOAD_SECRET
npm run db:up                    # PostgreSQL seul, sur le port 5433
npm run migrate                  # crée ou met à jour les tables
npm run dev                      # http://localhost:3000
```

Une base de développement vide se remplit avec `docker compose down -v` puis `npm run db:up` (le contenu livré est chargé au premier démarrage).

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build` puis `npx next start` | Version de production locale |
| `npm run db:up` / `npm run db:down` | Démarrer / arrêter PostgreSQL |
| `npm run migrate` | Appliquer les migrations en attente |
| `npm run migrate:create` | Créer une migration après un changement de collection (`MIGRATION_NAME=…`) |
| `npm run migrate:status` | État des migrations |
| `npm run docker:seed` | Mettre à jour le contenu livré (`docker/seed/`) depuis la base locale |
| `npm run typecheck` / `npm run lint` / `npm run deadcode` | Types, lint, code mort |
| `npm run test:cms` | Tests du CMS (Vitest, bases SQLite temporaires) |
| `npm test` | Tests de parcours Playwright sur la version de production (`npm run build` avant) |

Première fois pour les tests : `npx playwright install chromium webkit`. Les tests d'écriture dans le CMS demandent `DEV_ADMIN_EMAIL` et `DEV_ADMIN_PASSWORD` dans `.env.local` ; sans eux, ils sont ignorés.

**Tout vérifier avant de livrer.** `npm run check` enchaîne les cinq contrôles : types (`typecheck`), lint, code mort (`knip`), build de production, puis tests de parcours Playwright sur ce build. Il faut la base démarrée (`npm run db:up`) et, pour les tests de parcours, un compte local dans `.env.local`. Les mêmes étapes tournent sur chaque envoi de code (`.github/workflows/verification.yml`), sans Playwright : la CI compile sans base, comme l'image Docker.

**Migrations.** Avec PostgreSQL, le schéma vient uniquement de `src/migrations`. Après avoir modifié une collection : `npm run migrate:create`, relire le fichier créé, puis `npm run migrate`. En production, les migrations en attente s'appliquent seules au démarrage. La CLI `payload` plante avec Next 16 : les scripts passent par Vitest.

## Où sont les choses

```
src/app/(site)/       Le site public : une route par dossier (page.tsx + son .css)
src/app/(payload)/    L'administration Payload (/admin) et son thème (custom.css…)
src/payload/          Collections (actualités, pages, médias, comptes), droits, hooks, composants de l'admin
src/migrations/       Migrations PostgreSQL versionnées
src/lib/              Lecture du contenu depuis le CMS (content.ts), découpage des pages en sections
src/components/       Blocs réutilisables du site
src/motion/           Animations : lagune WebGL, rideau de transition, défilement Lenis, primitives GSAP
public/media/         Images d'origine (aussi la source des images du CMS au premier démarrage Docker)
content/              Contenu d'origine en Markdown (source de l'import initial)
docker/               Démarrage du conteneur, contenu livré (seed/)
scripts/              Import, migrations, copie SQLite → PostgreSQL, préparation du contenu livré
tests/                Tests Playwright
```

## Modifier le contenu

Tout se fait dans l'administration (`/admin`) :
- **Actualités** : créer, modifier, publier. Le site est mis à jour dès la publication.
- **Pages** : la liste est fixe (chaque page a sa mise en page codée). On modifie le texte section par section, en Markdown ; « Insérer une image » ouvre la médiathèque.
- **Messages reçus** : signalements de pollution et messages du formulaire de contact, enregistrés par le site. On y suit le traitement (nouveau, en cours, traité, écarté) ; la suppression est réservée au super-admin.

## Points à connaître avant de modifier

**Animations.** Elles reposent sur trois outils qui interagissent :
- **Lagune WebGL** (`src/motion/Lagoon.tsx`) : elle mesure ses propres images par seconde. Si l'appareil est trop lent, elle passe en qualité réduite, puis s'arrête et laisse un fond statique (classe `lagoon-off`).
- **Lenis** (`src/motion/SmoothScroll.tsx`) : il prend en charge le défilement. Pour défiler par code, utiliser `getLenis()?.scrollTo(y)` avec une **valeur en pixels**. Si on lui passe un élément, Lenis retire aussi `scroll-margin-top` et `scroll-padding-top`, et la cible tombe trop bas.
- **En-tête qui se replie** : sa hauteur est publiée dans la variable CSS `--hdr-bottom`. Les barres collées (chapitres des fiches) s'en servent.
- **Mouvement réduit** : tout doit fonctionner sous `prefers-reduced-motion` (animations coupées, contenu visible).

**Navigation.** Les liens internes passent par `TransitionLink`, qui déclenche le rideau d'eau (`PageCurtain`). Un clic sur la page courante émet l'événement `ciapol:same-page` : l'en-tête referme alors son menu.

**URL.** `trailingSlash: true` : toutes les URL finissent par `/`.

**Formulaires.** Le contact et le signalement sont reçus par le site : la route `/api/formulaires/…` vérifie l'origine de la demande, borne la taille, filtre les robots (champ leurre, délai de saisie, limite d'envois), valide chaque champ côté serveur, enregistre le message dans la rubrique **Messages reçus** de l'administration, puis prévient les services par courriel.

**Notification des formulaires.** L'envoi du courriel d'alerte utilise le serveur SMTP du Centre, réglé par `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` et `MAIL_TO` (adresses séparées par des virgules). Sans ces variables, tout fonctionne sauf l'alerte : la fiche indique « Notification : non configurée », et les messages restent consultables dans l'administration. Un échec d'envoi est conservé sur la fiche (« Échec » + détail).

**TypeScript.**
- `typescript` pointe vers `@typescript/typescript6`, la compatibilité 6.0 dont ESLint a besoin.
- Le compilateur 7 est installé sous `@typescript/native` : c'est lui que lancent `tsc` et `npm run typecheck`.
- Ne pas « corriger » ce double alias.

**Images.** `<img>` est utilisé volontairement, les médias sont compressés en amont (`scripts/optimize-media.mjs`).
