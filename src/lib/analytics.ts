import type { Attendance, Wod, Workout } from '../types';
import { formatTime } from './format';

export interface Day {
  entries: Workout[];
  visits: Attendance[];
}

export function nameOf(w: Workout, wods: Map<string, Wod>) {
  return (w.wodId && wods.get(w.wodId)?.name) || w.customName || 'Свой комплекс';
}

export function benchmark(w: Workout, wods: Map<string, Wod>) {
  const category = w.wodId && wods.get(w.wodId)?.category;
  return category === 'girls' || category === 'hero' || category === 'open';
}

export function comparison(w: Workout, previous: Workout) {
  const a = w.result,
    b = previous.result;
  if (w.resultType === 'time' && a.timeSeconds != null && b.timeSeconds != null) {
    const delta = a.timeSeconds - b.timeSeconds;
    return delta === 0
      ? 'То же время'
      : (delta < 0 ? 'Быстрее на ' : 'Медленнее на ') + formatTime(Math.abs(delta));
  }
  if (w.resultType === 'rounds_reps' && a.rounds != null && b.rounds != null) {
    const rounds = a.rounds - b.rounds;
    const reps = (a.reps ?? 0) - (b.reps ?? 0);
    if (!rounds) return signed(reps, 'повт.');
    return signed(rounds, 'раунд.') + (reps ? ' и ' + signed(reps, 'повт.') : '');
  }
  if (w.resultType === 'weight_reps' && a.weightKg != null && b.weightKg != null && a.reps === b.reps)
    return signed(a.weightKg - b.weightKg, 'кг');
  if (w.resultType === 'max_reps' && a.reps != null && b.reps != null)
    return signed(a.reps - b.reps, 'повт.');
  if (w.resultType === 'emom_minutes' && a.emomMinutes != null && b.emomMinutes != null)
    return Number.isInteger(a.emomMinutes - b.emomMinutes)
      ? signed(a.emomMinutes - b.emomMinutes, 'мин')
      : signed(Math.round((a.emomMinutes - b.emomMinutes)*60), 'с');
  return '';
}

function signed(delta: number, unit: string) {
  if (delta === 0) return 'Тот же результат';
  return (delta > 0 ? '+' : '−') + Number(Math.abs(delta).toFixed(3)) + ' ' + unit;
}
