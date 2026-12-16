import type { Workout, Wod } from '../types';
import { nameOf } from './analytics';
import { chronological } from './benchmarks';
import { performed, volume } from './strength';
import { epley1RM } from './calc';

export function exerciseKey(w: Pick<Workout, 'wodId' | 'customName' | 'scaling'>) {
  return JSON.stringify([w.wodId ?? null, w.wodId ? null : w.customName?.trim(), w.scaling]);
}

export function strengthGroups(rows: Workout[], wods: Wod[]) {
  const names = new Map(wods.map((w) => [w.id, w]));
  const groups = new Map<string, { key: string; label: string; rows: Workout[] }>();
  for (const w of rows.filter((w) => !w.deleted && performed(w).length).sort(chronological)) {
    const key = exerciseKey(w);
    const group = groups.get(key) ?? {
      key,
      label: nameOf(w, names) + ' · ' + (w.scaling === 'rx' ? 'Rx' : 'Scaled'),
      rows: [] as Workout[],
    };
    group.rows.push(w);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => chronological(b.rows.at(-1)!, a.rows.at(-1)!));
}

export function progress(rows: Workout[], reps: number) {
  let best: number | undefined;
  return rows.map((w) => {
    const sets = performed(w);
    const exact = sets.filter((s) => s.reps === reps).map((s) => s.weightKg!);
    const estimates = sets
      .filter((s) => s.reps! <= 10 && s.reps !== reps)
      .map((s) => epley1RM(s.weightKg!, s.reps!));
    const fact = exact.length ? Math.max(...exact) : undefined;
    const estimate = estimates.length
      ? Math.round((Math.max(...estimates) / (reps === 1 ? 1 : 1 + reps / 30)) * 10) / 10
      : undefined;
    const record = best != null && fact != null && fact > best;
    if (fact != null && (best == null || fact > best)) best = fact;
    return { id: w.id, date: w.date, fact, estimate, record, volume: +volume(sets).toFixed(2), sets };
  });
}
