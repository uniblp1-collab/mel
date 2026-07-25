import type { WorkoutMovement } from '../types';

/** Компактное текстовое описание состава комплекса. */
export function describeMovements(movements: WorkoutMovement[]): string {
  return movements
    .map((m) => {
      const parts: string[] = [];
      if (m.reps != null) parts.push(String(m.reps));
      parts.push(m.nameRu);
      if (m.weightKg != null) parts.push(`${m.weightKg} кг`);
      return parts.join(' ');
    })
    .join(', ');
}
