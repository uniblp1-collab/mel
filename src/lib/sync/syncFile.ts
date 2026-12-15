import { db } from '../../db/db';
import type { Workout, Wod, OneRepMax, BodyWeight, Membership, Attendance, Reminder, Syncable, Settings, LevelConfig } from '../../types';
import { SYNC_SCHEMA_VERSION } from './config';
import { recomputeAllPRs } from '../pr';

const SIX_MONTHS_MS = 1000 * 60 * 60 * 24 * 183;

export interface SyncFile {
  schema: number;
  deviceId: string;
  updatedAt: string;
  workouts: Workout[];
  wods: Wod[];
  oneRepMaxes: OneRepMax[];
  bodyWeights: BodyWeight[];
  memberships?: Membership[];
  attendances?: Attendance[];
  reminders?: Reminder[];
  settings?: Settings;
  levelConfig?: LevelConfig;
}

/** Собирает полный файл журнала (включая tombstones) — общий формат для синхро и экспорта. */
export async function buildSyncFile(deviceId: string): Promise<SyncFile> {
  const [workouts, wods, oneRepMaxes, bodyWeights, memberships, attendances, reminders, settings, levelConfig] = await Promise.all([
    db.workouts.toArray(),
    db.wods.toArray(),
    db.oneRepMaxes.toArray(),
    db.bodyWeights.toArray(),
    db.memberships.toArray(),
    db.attendances.toArray(),
    db.reminders.toArray(),
    db.settings.get('main'),
    db.levelConfig.get('main'),
  ]);
  return {
    schema: SYNC_SCHEMA_VERSION,
    deviceId,
    updatedAt: new Date().toISOString(),
    workouts,
    wods,
    oneRepMaxes,
    bodyWeights,
    memberships,
    attendances,
    reminders,
    settings,
    levelConfig,
  };
}

/** last-write-wins по updatedAt (SR-12). */
function mergeById<T extends { id: string } & Syncable>(local: T[], remote: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of local) map.set(item.id, item);
  for (const item of remote) {
    const existing = map.get(item.id);
    if (!existing || item.updatedAt > existing.updatedAt) map.set(item.id, item);
  }
  return [...map.values()];
}

/** Чистка мягко удалённых записей старше 6 месяцев (SR-15). */
function pruneTombstones<T extends Syncable>(items: T[], nowMs: number): T[] {
  return items.filter((i) => !(i.deleted && nowMs - Date.parse(i.updatedAt) > SIX_MONTHS_MS));
}

export class SyncFormatError extends Error {}

function isValidFile(data: unknown): data is SyncFile {
  if (!data || typeof data !== 'object') return false;
  const f = data as Partial<SyncFile>;
  return (
    f.schema === SYNC_SCHEMA_VERSION &&
    Array.isArray(f.workouts) &&
    Array.isArray(f.wods) &&
    Array.isArray(f.oneRepMaxes) &&
    Array.isArray(f.bodyWeights)
  );
}

/**
 * Сливает удалённый файл в локальную базу (SR-11 merge, SR-17 проверка схемы).
 * Возвращает объединённый файл, готовый к заливке обратно.
 * При невозможности разобрать файл — бросает SyncFormatError, локальные данные не трогает.
 */
export async function mergeRemoteIntoLocal(remote: unknown, deviceId: string): Promise<SyncFile> {
  const nowMs = Date.now();

  if (remote != null && !isValidFile(remote)) {
    throw new SyncFormatError('Не удалось прочитать данные с Диска');
  }
  const remoteFile = remote as SyncFile | null;

  const local = await buildSyncFile(deviceId);

  const mergedWorkouts = pruneTombstones(mergeById(local.workouts, remoteFile?.workouts ?? []), nowMs);
  const mergedWods = pruneTombstones(mergeById(local.wods, remoteFile?.wods ?? []), nowMs);
  const mergedOneRms = pruneTombstones(mergeById(local.oneRepMaxes, remoteFile?.oneRepMaxes ?? []), nowMs);
  const mergedBody = pruneTombstones(mergeById(local.bodyWeights, remoteFile?.bodyWeights ?? []), nowMs);
  const mergedMemberships = pruneTombstones(
    mergeById(local.memberships ?? [], remoteFile?.memberships ?? []),
    nowMs,
  );
  const mergedAttendances = pruneTombstones(
    mergeById(local.attendances ?? [], remoteFile?.attendances ?? []),
    nowMs,
  );
  const mergedReminders = pruneTombstones(mergeById(local.reminders ?? [], remoteFile?.reminders ?? []), nowMs);

  // Settings/levels have no per-record timestamps: prefer existing local values; restore on a fresh device.
  const firstRestore = !(await db.syncMeta.get('main'))?.lastSyncedAt && local.workouts.length === 0 && (local.memberships?.length ?? 0) === 0;
  const settings = firstRestore ? remoteFile?.settings ?? local.settings : local.settings ?? remoteFile?.settings;
  const levelConfig = firstRestore ? remoteFile?.levelConfig ?? local.levelConfig : local.levelConfig ?? remoteFile?.levelConfig;
  await db.transaction(
    'rw',
    [db.workouts, db.wods, db.oneRepMaxes, db.bodyWeights, db.memberships, db.attendances, db.reminders, db.settings, db.levelConfig],
    async () => {
      await db.workouts.bulkPut(mergedWorkouts);
      await db.wods.bulkPut(mergedWods);
      await db.oneRepMaxes.bulkPut(mergedOneRms);
      await db.bodyWeights.bulkPut(mergedBody);
      await db.memberships.bulkPut(mergedMemberships);
      await db.attendances.bulkPut(mergedAttendances);
      await db.reminders.bulkPut(mergedReminders);
      if (settings) await db.settings.put(settings);
      if (levelConfig) await db.levelConfig.put(levelConfig);
    },
  );

  // isPR — производное значение, пересчитываем по полной объединённой истории (SR-16).
  await recomputeAllPRs();

  return {
    schema: SYNC_SCHEMA_VERSION,
    deviceId,
    updatedAt: new Date().toISOString(),
    workouts: mergedWorkouts,
    wods: mergedWods,
    oneRepMaxes: mergedOneRms,
    bodyWeights: mergedBody,
    memberships: mergedMemberships,
    attendances: mergedAttendances,
    reminders: mergedReminders,
    settings,
    levelConfig,
  };
}
