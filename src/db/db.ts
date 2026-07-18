import Dexie, { type Table } from 'dexie';
import type { Workout, Wod, Movement, OneRepMax, BodyWeight, Photo, Settings } from '../types';

export class MelDatabase extends Dexie {
  workouts!: Table<Workout, string>;
  wods!: Table<Wod, string>;
  movements!: Table<Movement, string>;
  oneRepMaxes!: Table<OneRepMax, string>;
  bodyWeights!: Table<BodyWeight, string>;
  photos!: Table<Photo, string>;
  settings!: Table<Settings, string>;

  constructor() {
    super('mel-db');
    this.version(1).stores({
      workouts: 'id, date, wodId, scaling, isPR, createdAt',
      wods: 'id, name, category',
      movements: 'id, nameEn, nameRu, category',
      oneRepMaxes: 'id, movementId, date',
      bodyWeights: 'id, date',
      photos: 'id',
      settings: 'id',
    });
  }
}

export const db = new MelDatabase();
