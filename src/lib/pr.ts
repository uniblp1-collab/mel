import type { Workout, ResultType } from '../types';
import { formatTime } from './format';
import { db } from '../db/db';

import { chronological, compare, scoreText, variant } from './benchmarks';
import { comparison } from './analytics';

export function groupKey(w: Workout): string {
  return JSON.stringify([w.wodId, w.wodId ? null : w.customName, variant(w)]);
}

/**
 * Пересчитывает isPR/prDeltaLabel для всех тренировок с нуля по полной истории (SR-16).
 * Вызывается после слияния — подтянутая старая запись может задним числом
 * изменить, какие результаты были рекордами.
 */
export async function recomputeAllPRs(affected?: Set<string>): Promise<void> {
  const all = (await db.workouts.toArray()).filter((w) => !w.deleted);
  const groups = new Map<string, Workout[]>();
  for (const w of all) {
    const key = groupKey(w);
    if (affected && !affected.has(key)) continue;
    const arr = groups.get(key) ?? [];
    arr.push(w);
    groups.set(key, arr);
  }

  const updates: Workout[] = [];
  for (const list of groups.values()) {
    list.sort(chronological);
    let best: Workout | null = null;
    for (const w of list) {
      const isPR = !w.durationOnly && scoreText(w) !== '—' && (!best || compare(w, best) > 0);
      const prDeltaLabel = isPR ? deltaLabel(w, best, w.resultType) : null;
      if (w.isPR !== isPR || w.prDeltaLabel !== prDeltaLabel) {
        updates.push({ ...w, isPR, prDeltaLabel });
      }
      if (isPR) best = w;
    }
  }
  // Флаг isPR не меняет updatedAt — это производное значение, не правка пользователя.
  if (updates.length) await db.workouts.bulkPut(updates);
}

export function deltaLabel(current: Workout, previous: Workout | null, resultType: ResultType): string {
  if (!previous) return 'Первый результат';
  if (resultType === 'time') return 'Рекорд · −' + formatTime(compare(current, previous));
  return 'Рекорд · ' + comparison(current, previous);
}
