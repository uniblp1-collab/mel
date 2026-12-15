import type { Workout, ResultType } from '../types';
import { formatTime } from './format';
import { db } from '../db/db';

/** Возвращает числовой скор для сравнения: чем МЕНЬШЕ, тем лучше (унифицированная шкала). */
export function scoreForCompare(w: Workout): number | null {
  const { result, resultType } = w;
  switch (resultType) {
    case 'time':
      return result.timeSeconds ?? null;
    case 'rounds_reps':
      if (result.rounds == null) return null;
      // больше раундов = лучше -> инвертируем знак
      return -(result.rounds * 1000 + (result.reps ?? 0));
    case 'weight_reps':
      if (result.weightKg == null) return null;
      return -(result.weightKg * 1000 + (result.reps ?? 0));
    case 'emom_minutes':
      return result.emomMinutes == null ? null : -result.emomMinutes;
    case 'max_reps':
      return result.reps == null ? null : -result.reps;
    default:
      return null;
  }
}

export function isBetter(a: Workout, b: Workout): boolean {
  const sa = scoreForCompare(a);
  const sb = scoreForCompare(b);
  if (sa == null || sb == null) return false;
  return sa < sb;
}

function groupKey(w: Workout): string {
  return `${w.wodId ?? `custom:${w.customName}`}|${w.scaling}`;
}

/**
 * Пересчитывает isPR/prDeltaLabel для всех тренировок с нуля по полной истории (SR-16).
 * Вызывается после слияния — подтянутая старая запись может задним числом
 * изменить, какие результаты были рекордами.
 */
export async function recomputeAllPRs(): Promise<void> {
  const all = (await db.workouts.toArray()).filter((w) => !w.deleted);
  const groups = new Map<string, Workout[]>();
  for (const w of all) {
    const key = groupKey(w);
    const arr = groups.get(key) ?? [];
    arr.push(w);
    groups.set(key, arr);
  }

  const updates: Workout[] = [];
  for (const list of groups.values()) {
    list.sort((a, b) => (a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date)));
    let best: Workout | null = null;
    for (const w of list) {
      const score = scoreForCompare(w);
      const bestScore = best ? scoreForCompare(best) : null;
      const isPR = score != null && (bestScore == null || score < bestScore);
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
  const sc = scoreForCompare(current);
  const sp = scoreForCompare(previous);
  if (sc == null || sp == null) return 'Новый рекорд';
  const diff = sp - sc; // положительный = улучшение
  if (diff <= 0) return 'Новый рекорд';
  switch (resultType) {
    case 'time':
      return `Рекорд · −${formatTime(diff)}`;
    case 'rounds_reps':
      return `Рекорд · +${Math.round(diff)} повт.`;
    case 'weight_reps':
      return `Рекорд · +${Math.round(diff / 1000 * 10) / 10} кг`;
    case 'emom_minutes':
      return `Рекорд · +${Math.round(diff)} мин`;
    case 'max_reps':
      return `Рекорд · +${Math.round(diff)} повт.`;
    default:
      return 'Новый рекорд';
  }
}
