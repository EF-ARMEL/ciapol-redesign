# Refonte visuelle « Lagune » de l'administration

Branche : `design/lagune`.
Objectif : changer uniquement l'apparence de l'administration Payload, sans
toucher aux collections, hooks, droits, routes, migrations ni à la base.

## Audit de départ

- Stack : Next.js 16.4.6 (React 19), Payload **3.94.2** (`payload`,
  `@payloadcms/ui`, `@payloadcms/next`).
- L'administration est le **Payload standard** habillé par du CSS et quelques
  composants de présentation :
  - CSS : `web/src/app/(payload)/{custom,dashboard,nav,views,fields}.css`,
    importés dans `layout.tsx`.
  - Composants : `Brand.tsx` (logo, intro de connexion), `NavExtras.tsx`
    (haut/bas du menu), `Welcome.tsx` (accueil), `CollectionIntro.tsx`
    (bandeau des listes), `BusyButtons.tsx`, `SubmissionCells.tsx`,
    `SectionMarkdownField.tsx`, `SectionRowLabel.tsx`.
- Le CSS de Payload est dans `@layer payload-default`. Nos règles sont hors
  couche et l'emportent sans `!important`.
- Variables Payload relevées (`node_modules/@payloadcms/ui/dist/scss`) :
  `--theme-elevation-0…1000`, `--theme-bg`, `--theme-input-bg`, `--theme-text`,
  `--theme-border-color`, `--theme-success-*`, `--theme-warning-*`,
  `--theme-error-*`, `--style-radius-s/m/l`, `--font-body`, `--font-serif`.

## Thème global (fait)

Tous les jetons sont déclarés dans **un seul bloc** `:root` de `custom.css` :
couleurs (fond crème, surfaces blanches, bordures, textes, primaire vert,
statuts), rayons (14 px cartes, 10 px contrôles, 999 px pastilles), anneau de
focus, polices. L'échelle `--theme-elevation-*` est remappée en crème/vert, donc
toutes les vues Payload héritent du thème.

Typographie : **Fraunces** (titres) et **Inter** (interface), chargées par
`next/font/google` dans `layout.tsx` (auto-hébergées à l'exécution).

## Inventaire des pages

- [x] Connexion (`/admin/login`) — carte blanche centrée, marque, 44 px.
- [x] Mot de passe oublié / réinitialisation / premier utilisateur — même
      gabarit de formulaire (styles `.login` / champs).
- [x] Tableau de bord (`/admin`) — en-tête éditorial, cartes, chiffres, graphe,
      pastilles.
- [x] Navigation latérale, en-tête, fil d'Ariane, menu du compte — menu blanc,
      bordure droite, lien actif sur fond vert doux.
- [x] Listes des collections — bandeau, recherche, filtres, tableau, pastilles,
      pagination, état vide (styles communs).
- [x] Création / édition — champs, onglets, panneaux, boutons enregistrer /
      publier / brouillon (styles communs).
- [x] Médias (grille, liste, téléversement, détail, recadrage) — zone de dépôt,
      champs, boutons.
- [x] Tiroirs et modales (relation, création rapide, confirmations) — surface
      blanche, rayon 14, voile vert foncé.
- [x] Notifications, états de chargement, états vides, page 404 / accès refusé —
      couleurs de statut.
- [ ] Comparaison de versions / aperçu en direct / vue API — non activés
      (`hideAPIURL: true`, pas de live preview) ; héritent du thème si activés.
- [x] Page compte, gestion des utilisateurs et des rôles — styles communs.

## Captures (après)

Dans `web/test-results/design/` :

- `lagune-login-1440.png`, `lagune-login-390.png`
- `lagune-dashboard-1440.png`, `lagune-dashboard-390.png`
- `lagune-articles-1440.png`, `lagune-articles-390.png`
- `lagune-article-1440.png`

Contrôle de débordement horizontal : `scrollWidth == innerWidth` à 1440 et 390.

Les captures « avant » n'ont pas été refaites : l'état précédent est le skin de
la branche `feat/cms-admin` (commit `47db8e9`).

## Fichiers modifiés

- `web/src/app/(payload)/custom.css` — jetons Lagune, base, boutons, champs,
  tableaux, onglets, modales, notifications, connexion.
- `web/src/app/(payload)/dashboard.css` — accents, bordures, légendes.
- `web/src/app/(payload)/nav.css` — menu blanc, liens 44 px, actif vert doux.
- `web/src/app/(payload)/views.css` — listes, recherche (icône/texte), pastilles,
  tiroirs, zone de dépôt.
- `web/src/app/(payload)/fields.css` — vignettes de section.
- `web/src/app/(payload)/layout.tsx` — Fraunces + Inter via `next/font`.

Aucune collection, aucun hook, aucun droit, aucune route, aucune migration, aucun
test modifié.

## Vérifications

- `npx tsc --noEmit` : 0 erreur.
- `npm run lint` : 0 erreur.
- Développement sur `http://localhost:3001` : connexion OK, tableau de bord,
  liste et fiche d'article OK à 1440 et 390 px, sans défilement horizontal.
- Suite Playwright complète **non rejouée** dans cette passe (elle exige un
  build de production et des écritures CMS). À lancer avec
  `BASE_URL=http://localhost:3001 npx playwright test`.
- `npm run test:cms` (Vitest) : voir la sortie du terminal.

## Écarts et points à connaître

- La barre latérale reste un tiroir sous 1440 px (comportement Payload existant,
  conservé). Au-delà, elle s'ouvre normalement.
- Le mode sombre n'est pas proposé (l'administration force `theme: 'light'`) ;
  les surcharges sont limitées au thème clair.
- Les images de couverture de l'accueil sont chargées en différé : une capture
  prise trop tôt peut les montrer vides.
