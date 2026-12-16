import type { StrengthSet, Workout } from '../types';
import { chronological } from './benchmarks';

export function values({ weightKg, reps }: StrengthSet): StrengthSet {
  return { weightKg, reps };
}

export function complete(s: StrengthSet) {
  return Number.isFinite(s.weightKg) && s.weightKg! >= 0 && Number.isInteger(s.reps) && s.reps! > 0;
}

export function performed(w: Workout) {
  return w.format === 'Strength' ? (w.sets ?? [w.result]).filter(complete) : [];
}

export function priorStrength(
  history: Workout[],
  date: string,
  block: Pick<Workout, 'wodId' | 'scaling'> & { name: string },
) {
  const prior = history
    .filter(
      (w) =>
        w.date <= date &&
        w.scaling === block.scaling &&
        (block.wodId
          ? w.wodId === block.wodId
          : !w.wodId && !!block.name.trim() && w.customName?.trim() === block.name.trim()) &&
        performed(w).length,
    )
    .sort(chronological)
    .at(-1);
  return prior && performed(prior);
}

export function volume(sets: StrengthSet[]) {
  return sets.filter(complete).reduce((sum, s) => sum + s.weightKg! * s.reps!, 0);
}
