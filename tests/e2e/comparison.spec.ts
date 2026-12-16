import { test, expect } from '@playwright/test';
import { annualBests, bestOf, daysSince, plot, seriesFor } from '../../src/lib/benchmarks';
import type { Workout } from '../../src/types';

test('AMRAP orders complete rounds first and ranks ties equally across a missing year', () => {
  const attempts = [
    [8, 125],
    [9, 0],
    [9, 0],
    [9, 3],
  ].map(
    ([rounds, reps], i) =>
      ({
        id: String(i),
        format: 'AMRAP',
        scaling: 'rx',
        resultType: 'rounds_reps',
        result: { rounds, reps },
        date: i === 0 ? '2024-12-31' : '2026-01-0' + i,
      }) as Workout,
  );
  expect(plot(attempts).map((p) => p.value)).toEqual([0, 1, 1, 2]);
  expect(bestOf(attempts)?.id).toBe('3');
  expect([...annualBests(attempts).keys()]).toEqual([2024, 2026]);
  expect(daysSince('2024-02-29', '2024-05-29')).toBe(90);
});

test('weight records split by reps, no missing or deleted result included', () => {
  const base = {
    format: 'Strength',
    scaling: 'rx',
    resultType: 'weight_reps',
    date: '2025-01-01',
    createdAt: '2025-01-01',
  } as Workout;
  const entries = [
    { weightKg: 90, reps: 5 },
    { weightKg: 100, reps: 1 },
    { weightKg: 95, reps: 5 },
    { reps: 5 },
    { weightKg: 120, reps: 5 },
  ].map((result, i) => ({ ...base, result, id: String(i), deleted: i === 4 }));
  const groups = seriesFor(entries);
  expect(groups).toHaveLength(2);
  expect(groups.map((g) => bestOf(g)?.result.weightKg)).toEqual([95, 100]);
});
