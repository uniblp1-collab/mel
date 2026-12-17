import { test, expect } from '@playwright/test';
import { catalog, prescription, exercise } from '../../src/lib/catalog';
import { wodSeed, movementSeed } from '../../src/db/seed';
test('every benchmark, station, alternative and seeded movement is mapped', () => {
  for (const m of movementSeed) expect(exercise(m.id.slice(3))?.nameEn).toBe(m.nameEn);
  for (const m of catalog) if (m.alternative) expect(exercise(m.alternative)).toBeTruthy();
  for (const w of wodSeed) {
    const plan = prescription(w);
    expect(plan?.lines.length).toBeGreaterThan(0);
    for (const line of plan!.lines) {
      expect(exercise(line.id)).toBeTruthy();
      expect(line.amount).toBeGreaterThanOrEqual(0);
    }
  }
});
