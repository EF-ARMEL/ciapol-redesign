import * as migration_20261130_001453_initial from './20261130_001453_initial';

export const migrations = [
  {
    up: migration_20261130_001453_initial.up,
    down: migration_20261130_001453_initial.down,
    name: '20261130_001453_initial'
  },
];
