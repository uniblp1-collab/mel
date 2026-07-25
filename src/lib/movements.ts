import type { MovementUnit, WorkoutMovement } from '../types';

export function unitLabel(unit: MovementUnit | undefined): string {
  return unit === 'm' ? 'м' : unit === 'cal' ? 'кал' : '';
}

/** Единица по умолчанию — метры для бега/гребли, иначе повторения. */
export function defaultUnitFor(nameEn: string): MovementUnit {
  return nameEn === 'Run' || nameEn === 'Row' ? 'm' : 'reps';
}

function amountOf(m: WorkoutMovement): number | undefined {
  return m.amount ?? m.reps;
}

/** Компактное текстовое описание состава комплекса. */
export function describeMovements(movements: WorkoutMovement[]): string {
  return movements
    .map((m) => {
      const parts: string[] = [];
      const amount = amountOf(m);
      if (amount != null) {
        parts.push(String(amount));
        const u = unitLabel(m.unit);
        if (u) parts.push(u);
      }
      parts.push(m.nameRu);
      if (m.weightKg != null) parts.push(`${m.weightKg} кг`);
      return parts.join(' ');
    })
    .join(', ');
}
