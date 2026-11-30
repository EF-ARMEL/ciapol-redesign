import * as migration_20261130_001453_initial from './20261130_001453_initial';
import * as migration_20261130_021319_pages_liste_fixe from './20261130_021319_pages_liste_fixe';

export const migrations = [
  {
    up: migration_20261130_001453_initial.up,
    down: migration_20261130_001453_initial.down,
    name: '20261130_001453_initial'
  },
  {
    up: migration_20261130_021319_pages_liste_fixe.up,
    down: migration_20261130_021319_pages_liste_fixe.down,
    name: '20261130_021319_pages_liste_fixe'
  },
];
