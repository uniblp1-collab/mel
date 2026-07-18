import { db } from '../db/db';
import type { Workout, Wod, Movement, OneRepMax, BodyWeight, Settings } from '../types';

export interface ExportPayload {
  version: 1;
  exportedAt: string;
  workouts: Workout[];
  wods: Wod[];
  movements: Movement[];
  oneRepMaxes: OneRepMax[];
  bodyWeights: BodyWeight[];
  settings: Settings | undefined;
}

export async function buildExportPayload(): Promise<ExportPayload> {
  const [workouts, wods, movements, oneRepMaxes, bodyWeights, settings] = await Promise.all([
    db.workouts.toArray(),
    db.wods.toArray(),
    db.movements.toArray(),
    db.oneRepMaxes.toArray(),
    db.bodyWeights.toArray(),
    db.settings.get('main'),
  ]);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    workouts,
    wods,
    movements,
    oneRepMaxes,
    bodyWeights,
    settings,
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
  downloadFile(`mel-export-${payload.exportedAt.slice(0, 10)}.json`, JSON.stringify(payload, null, 2), 'application/json');
}

function csvEscape(v: unknown): string {
  const s = v == null ? '' : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function exportCSV(): Promise<void> {
  const workouts = await db.workouts.toArray();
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
  ]);
  const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
  downloadFile(`mel-workouts-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
}

export async function importJSON(file: File): Promise<void> {
  const text = await file.text();
  const data = JSON.parse(text) as ExportPayload;
  if (!data || data.version !== 1) throw new Error('Неподдерживаемый формат файла');

  await db.transaction(
    'rw',
    [db.workouts, db.wods, db.movements, db.oneRepMaxes, db.bodyWeights, db.settings],
    async () => {
      await Promise.all([
        db.workouts.clear(),
        db.wods.clear(),
        db.movements.clear(),
        db.oneRepMaxes.clear(),
        db.bodyWeights.clear(),
      ]);
      await db.workouts.bulkAdd(data.workouts);
      await db.wods.bulkAdd(data.wods);
      await db.movements.bulkAdd(data.movements);
      await db.oneRepMaxes.bulkAdd(data.oneRepMaxes);
      await db.bodyWeights.bulkAdd(data.bodyWeights);
      if (data.settings) await db.settings.put(data.settings);
    },
  );
}
