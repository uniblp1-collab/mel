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
  Membership,
  Attendance,
  Reminder,
  LevelConfig,
  LogDraft,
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
  memberships!: Table<Membership, string>;
  attendances!: Table<Attendance, string>;
  reminders!: Table<Reminder, string>;
  levelConfig!: Table<LevelConfig, string>;

  drafts!: Table<LogDraft, string>;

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

    // v3 — модуль «Членство, Уровни, Календарь».
    this.version(3)
      .stores({
        workouts: 'id, date, wodId, scaling, isPR, createdAt, updatedAt, deleted, membershipId',
        memberships: 'id, type, startDate, expiryDate, updatedAt, deleted',
        attendances: 'id, date, membershipId, updatedAt, deleted',
        reminders: 'id, type, date, updatedAt, deleted',
        levelConfig: 'id',
      })
      .upgrade(async (tx) => {
        await tx.table('workouts').toCollection().modify((w) => {
          if (w.countsAsTraining == null) w.countsAsTraining = true;
          if (w.membershipId === undefined) w.membershipId = null;
        });
      });
    this.version(4).stores({drafts: 'id'});
  }
}

export const db = new MelDatabase();
