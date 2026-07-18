import type { Workout, ResultType } from '../types';
import { formatTime } from './format';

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

export function deltaLabel(current: Workout, previous: Workout | null, resultType: ResultType): string {
  if (!previous) return 'Новый рекорд';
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
