import { db } from './db';
import { wodSeed, movementSeed } from './seed';
import type { Settings } from '../types';

export async function initDatabase(): Promise<void> {
  const wodCount = await db.wods.count();
  if (wodCount === 0) {
    await db.wods.bulkAdd(wodSeed);
  }
  const movementCount = await db.movements.count();
  if (movementCount === 0) {
    await db.movements.bulkAdd(movementSeed);
  }
  const settings = await db.settings.get('main');
  if (!settings) {
    const defaultSettings: Settings = {
      id: 'main',
      units: 'kg',
      sex: 'male',
      theme: 'dark',
      targetWeightKg: null,
    };
    await db.settings.add(defaultSettings);
  }
}
