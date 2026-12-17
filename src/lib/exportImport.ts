import Dexie from 'dexie';
import { validateBackup } from './validateBackup';
import { db } from '../db/db';
import type {
  Workout,
  Wod,
  Movement,
  OneRepMax,
  BodyWeight,
  Settings,
  Membership,
  Attendance,
  Reminder,
  LevelConfig,
} from '../types';
import { SYNC_SCHEMA_VERSION } from './sync/config';
import { recomputeAllPRs } from './pr';

/** Общий формат файла — совместим с файлом синхронизации (schema, updatedAt, deviceId). */
export interface ExportPayload {
  schema: number;
  version?: number; // для обратной совместимости со старым форматом
  deviceId: string;
  updatedAt: string;
  exportedAt: string;
  workouts: Workout[];
  wods: Wod[];
  movements: Movement[];
  oneRepMaxes: OneRepMax[];
  bodyWeights: BodyWeight[];
  settings: Settings | undefined;
  memberships?: Membership[];
  attendances?: Attendance[];
  reminders?: Reminder[];
  levelConfig?: LevelConfig;
}

export async function digest(payload: ExportPayload) {
  const input = JSON.stringify({ ...payload, updatedAt: '', exportedAt: '' });
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}
export async function buildExportPayload(): Promise<ExportPayload> {
  return db.transaction(
    'r',
    [
      db.workouts,
      db.wods,
      db.movements,
      db.oneRepMaxes,
      db.bodyWeights,
      db.settings,
      db.syncMeta,
      db.memberships,
      db.attendances,
      db.reminders,
      db.levelConfig,
    ],
    readSnapshot,
  );
}

async function readSnapshot(): Promise<ExportPayload> {
  const [
    workouts,
    wods,
    movements,
    oneRepMaxes,
    bodyWeights,
    settings,
    meta,
    memberships,
    attendances,
    reminders,
    levelConfig,
  ] = await Promise.all([
    db.workouts.toArray(),
    db.wods.toArray(),
    db.movements.toArray(),
    db.oneRepMaxes.toArray(),
    db.bodyWeights.toArray(),
    db.settings.get('main'),
    db.syncMeta.get('main'),
    db.memberships.toArray(),
    db.attendances.toArray(),
    db.reminders.toArray(),
    db.levelConfig.get('main'),
  ]);
  const now = new Date().toISOString();
  return {
    schema: SYNC_SCHEMA_VERSION,
    deviceId: meta?.deviceId ?? 'unknown',
    updatedAt: now,
    exportedAt: now,
    workouts,
    wods,
    movements,
    oneRepMaxes,
    bodyWeights,
    settings,
    memberships,
    attendances,
    reminders,
    levelConfig,
  };
}

export function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function exportJSON(): Promise<void> {
  const payload = await buildExportPayload();
  downloadFile(
    `45rep-export-${payload.exportedAt.slice(0, 10)}.json`,
    JSON.stringify(payload, null, 2),
    'application/json',
  );
}

function csvEscape(v: unknown): string {
  const s = v == null ? '' : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function exportCSV(): Promise<void> {
  const workouts = (await db.workouts.toArray()).filter((w) => !w.deleted);
  const wods = await db.wods.toArray();
  const wodMap = new Map(wods.map((w) => [w.id, w.name]));
  const headers = [
    'date',
    'name',
    'format',
    'scaling',
    'timeSeconds',
    'rounds',
    'reps',
    'weightKg',
    'emomMinutes',
    'isPR',
    'rpe',
    'notes',
    'sessionId',
    'sets',
  ];
  const rows = workouts.map((w) => [
    w.date,
    w.wodId ? (wodMap.get(w.wodId) ?? '') : (w.customName ?? ''),
    w.format,
    w.scaling,
    w.result.timeSeconds ?? '',
    w.result.rounds ?? '',
    w.result.reps ?? '',
    w.result.weightKg ?? '',
    w.result.emomMinutes ?? '',
    w.isPR ? '1' : '0',
    w.rpe ?? '',
    w.notes,
    w.parentWorkoutId ?? w.id,
    w.sets?.map((s) => s.weightKg + ' × ' + s.reps).join(' / ') ?? '',
  ]);
  const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
  downloadFile(`45rep-workouts-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
}

// Достраивает синхро-поля для записей из старого экспорта (version 1).
function withSyncFields<T extends object>(item: T, now: string): T {
  const rec = item as T & { updatedAt?: string; deleted?: boolean; createdAt?: string; date?: string };
  return {
    ...rec,
    updatedAt: rec.updatedAt ?? rec.createdAt ?? (rec.date ? `${rec.date}T00:00:00.000Z` : now),
    deleted: rec.deleted ?? false,
  };
}

export async function importJSON(
  file: File,
  guard?: { local: ExportPayload; key: string; version: number },
): Promise<void> {
  const text = await file.text();
  const data = JSON.parse(text) as ExportPayload;
  const legacy = data?.schema == null && data?.version === 1;
  const ok = data && (data.schema === SYNC_SCHEMA_VERSION || legacy);
  if (!ok) throw new Error('Неподдерживаемый формат файла');
  validateBackup(data, legacy);

  const now = new Date().toISOString();

  await db.transaction(
    'rw',
    [
      db.workouts,
      db.wods,
      db.movements,
      db.oneRepMaxes,
      db.bodyWeights,
      db.settings,
      db.memberships,
      db.attendances,
      db.reminders,
      db.levelConfig,
      db.auth,
      db.syncMeta,
    ],
    async () => {
      if (guard) {
        const stable = (p: ExportPayload) => JSON.stringify({ ...p, updatedAt: '', exportedAt: '' });
        const token = await db.auth.get('cloudflare-backup-key');
        if (token?.accessToken !== guard.key || stable(await readSnapshot()) !== stable(guard.local))
          throw new Error('Локальные данные изменились. Повторите сравнение.');
        await db.auth.update(token.id, {
          restorePending: false,
          backupVersion: guard.version,
          backupDigest: '',
        });
      }
      await db.syncMeta.update('main', { welcome: false });
      await Promise.all([
        db.workouts.clear(),
        db.wods.clear(),
        db.movements.clear(),
        db.oneRepMaxes.clear(),
        db.bodyWeights.clear(),
        data.memberships ? db.memberships.clear() : undefined,
        data.attendances ? db.attendances.clear() : undefined,
        data.reminders ? db.reminders.clear() : undefined,
      ]);
      await db.workouts.bulkAdd((data.workouts ?? []).map((w) => withSyncFields(w, now)) as Workout[]);
      await db.wods.bulkAdd((data.wods ?? []).map((w) => withSyncFields(w, now)) as Wod[]);
      await db.movements.bulkAdd(data.movements ?? []);
      await db.oneRepMaxes.bulkAdd(
        (data.oneRepMaxes ?? []).map((r) => withSyncFields(r, now)) as OneRepMax[],
      );
      await db.bodyWeights.bulkAdd(
        (data.bodyWeights ?? []).map((r) => withSyncFields(r, now)) as BodyWeight[],
      );
      await db.memberships.bulkAdd(
        (data.memberships ?? []).map((r) => withSyncFields(r, now)) as Membership[],
      );
      await db.attendances.bulkAdd(
        (data.attendances ?? []).map((r) => withSyncFields(r, now)) as Attendance[],
      );
      await db.reminders.bulkAdd((data.reminders ?? []).map((r) => withSyncFields(r, now)) as Reminder[]);
      if (data.settings) await db.settings.put(data.settings);
      if (data.levelConfig) await db.levelConfig.put(data.levelConfig);
      await recomputeAllPRs();
      if (guard) {
        const snapshot = await readSnapshot();
        const backupDigest = await Dexie.waitFor(digest(snapshot));
        await db.auth.update('cloudflare-backup-key', { backupDigest });
      }
    },
  );
}
