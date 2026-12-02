import * as migration_20261130_001453_initial from './20261130_001453_initial';
import * as migration_20261130_021319_pages_liste_fixe from './20261130_021319_pages_liste_fixe';
import * as migration_20261201_122242_signalements from './20261201_122242_signalements';
import * as migration_20261201_123605_pollution_libelle from './20261201_123605_pollution_libelle';
import * as migration_20261202_133833_fiches_sections from './20261202_133833_fiches_sections';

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
  {
    up: migration_20261201_122242_signalements.up,
    down: migration_20261201_122242_signalements.down,
    name: '20261201_122242_signalements'
  },
  {
    up: migration_20261201_123605_pollution_libelle.up,
    down: migration_20261201_123605_pollution_libelle.down,
    name: '20261201_123605_pollution_libelle'
  },
  {
    up: migration_20261202_133833_fiches_sections.up,
    down: migration_20261202_133833_fiches_sections.down,
    name: '20261202_133833_fiches_sections'
  },
];
