import Dexie, { type Table } from 'dexie';
import type {
  Workout,
  Wod,
  Movement,
  OneRepMax,
  BodyWeight,
  Photo,
  Settings,
  AuthToken,
  SyncMeta,
} from '../types';

export class MelDatabase extends Dexie {
  workouts!: Table<Workout, string>;
  wods!: Table<Wod, string>;
  movements!: Table<Movement, string>;
  oneRepMaxes!: Table<OneRepMax, string>;
  bodyWeights!: Table<BodyWeight, string>;
  photos!: Table<Photo, string>;
  settings!: Table<Settings, string>;
  auth!: Table<AuthToken, string>;
  syncMeta!: Table<SyncMeta, string>;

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

    // v2 — синхронизация: добавляем updatedAt/deleted и служебные хранилища.
    this.version(2)
      .stores({
        workouts: 'id, date, wodId, scaling, isPR, createdAt, updatedAt, deleted',
        wods: 'id, name, category, updatedAt, deleted',
        movements: 'id, nameEn, nameRu, category',
        oneRepMaxes: 'id, movementId, date, updatedAt, deleted',
        bodyWeights: 'id, date, updatedAt, deleted',
        photos: 'id',
        settings: 'id',
        auth: 'id',
        syncMeta: 'id',
      })
      .upgrade(async (tx) => {
        const now = new Date().toISOString();
        const dateToIso = (d?: string) => (d ? `${d}T00:00:00.000Z` : now);
        await tx.table('workouts').toCollection().modify((w) => {
          if (w.updatedAt == null) w.updatedAt = w.createdAt ?? now;
          if (w.deleted == null) w.deleted = false;
        });
        await tx.table('wods').toCollection().modify((w) => {
          if (w.updatedAt == null) w.updatedAt = now;
          if (w.deleted == null) w.deleted = false;
        });
        await tx.table('oneRepMaxes').toCollection().modify((r) => {
          if (r.updatedAt == null) r.updatedAt = dateToIso(r.date);
          if (r.deleted == null) r.deleted = false;
        });
        await tx.table('bodyWeights').toCollection().modify((r) => {
          if (r.updatedAt == null) r.updatedAt = dateToIso(r.date);
          if (r.deleted == null) r.deleted = false;
        });
      });
  }
}

export const db = new MelDatabase();
