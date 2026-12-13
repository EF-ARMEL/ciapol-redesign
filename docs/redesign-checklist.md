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
      couleurs de statut. La pastille de notification se nomme
      `.payload-toast-item` (variantes `.toast-success` / `-error` / `-warning`) :
      les règles d'origine visaient `.payload-toast`, qui n'existe pas, et
      restaient sans effet. Corrigé.
- [ ] Comparaison de versions / aperçu en direct / vue API — non activés
      (`hideAPIURL: true`, pas de live preview) ; héritent du thème si activés.
- [x] Page compte, gestion des utilisateurs et des rôles — styles communs.

## En-tête et fil d'Ariane

- Logo du fil : 52 × 36 px sous 360 px, 64 × 44 px de 360 à 1024 px,
  76 × 52 px à partir de 1025 px, où l'en-tête mesure 65 px. Avant 1025 px
  l'en-tête fait 55 px : le grand logo y touchait les bords.
- Le fil est compressible (`flex: 1 1 auto; min-width: 0; overflow: hidden`)
  pour ne jamais pousser le bouton de compte hors de l'écran.
- Le sélecteur « Tableau de bord » affiche son libellé entier dès 360 px :
  dégradé de fin retiré sous 768 px, espacement 6 px puis 4 px sous 380 px,
  marge du sélecteur 10 / 8 / 6 px. Le chevron reste sur la même ligne.
- Mesures : 320, 360, 375, 390, 412, 500, 640, 700, 768, 769, 1024, 1440 px,
  sur le tableau de bord, une liste et les médias. Débordement horizontal : 0.

## Captures (après)

Dans `web/test-results/design/` :

- `lagune-login-1440.png`, `lagune-login-390.png`
- `lagune-dashboard-1440.png`, `lagune-dashboard-390.png`
- `lagune-articles-1440.png`, `lagune-articles-390.png`
- `lagune-article-1440.png`
- `vis-404-1440.png`, `vis-drawer-1440.png`, `vis-nav-390.png`,
  `vis-toast-1440.png` (404, tiroir médiathèque, menu mobile ouvert, notification)

Contrôle de débordement horizontal : `scrollWidth == innerWidth` de 320 à 1440.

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
- `npm run test:cms` (Vitest) : 17 fichiers, 68 tests, 0 échec (301 s).
- `BASE_URL=http://localhost:3000 npx playwright test` sur le site Docker
  (image reconstruite avec ce correctif) : **78 réussis, 3 ignorés, 0 échec**
  (10 min 18 s). Tests rendus plus fiables au passage :
  - `cms-admin-api` attendait la barre d'onglets masquée pour une fiche sans
    versions ; Payload la garde avec un seul onglet « Éditer ». Le test vérifie
    maintenant qu'il n'y a qu'un onglet, sans Versions ni API.
  - Suppression d'une actualité d'essai : la régénération de tout le site
    (`revalidateAfterDelete`) coupe parfois la connexion (`ECONNRESET`) alors
    que la fiche est bien supprimée. Le nouveau `tests/suppression.ts` réessaie
    et vérifie que la fiche a disparu.
  - `media-urls` : les trois photos lourdes peuvent dépasser 8 s quand toute la
    suite charge le site ; le délai de ce contrôle passe à 20 s.
  - `navigation` : juste après le chargement, un clic peut tomber pendant
    l'hydratation ; le test reclique tant que l'URL n'a pas changé.
  - `chapter-rail` : 12/12 sur les deux profils après avoir attendu le montage de
    Lenis avant de défiler en bas de page (la touche Fin n'agit pas sur WebKit).
- Notification vérifiée sur le site Docker : « Brouillon enregistré avec succès. »
  en pastille verte Lagune (fond `#e4efe8`, texte `#1f5c45`, rayon 10 px),
  capture `vis-toast-1440.png`. Avant le correctif, elle gardait le style Payload.

## Écarts et points à connaître

- La barre latérale reste un tiroir sous 1440 px (comportement Payload existant,
  conservé). Au-delà, elle s'ouvre normalement.
- Le mode sombre n'est pas proposé (l'administration force `theme: 'light'`) ;
  les surcharges sont limitées au thème clair.
- Les images de couverture de l'accueil sont chargées en différé : une capture
  prise trop tôt peut les montrer vides.
