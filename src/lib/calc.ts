export const PERCENT_STEPS = [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];

/** Округление до ближайшего реального шага блинов (2.5 кг с каждой стороны -> 5 кг общий шаг на штанге,
 *  но берём 2.5 кг как минимальный шаг суммарного веса, как того требует ТЗ). */
export function roundToPlate(weightKg: number, stepKg = 2.5): number {
  return Math.round(weightKg / stepKg) * stepKg;
}

export function percentTable(oneRm: number, stepKg = 2.5): { percent: number; weightKg: number }[] {
  return PERCENT_STEPS.map((percent) => ({
    percent,
    weightKg: roundToPlate(oneRm * (percent / 100), stepKg),
  }));
}

/** Формула Эпли: 1ПМ = вес × (1 + повторения / 30) */
export function epley1RM(weightKg: number, reps: number): number {
  if (reps <= 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}
