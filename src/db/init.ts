import { v4 as uuid } from 'uuid';
import { db } from './db';
import { wodSeed, movementSeed } from './seed';
import type { Settings, SyncMeta } from '../types';

export async function initDatabase(): Promise<void> {
  const now = new Date().toISOString();

  const wodCount = await db.wods.count();
  if (wodCount === 0) {
    await db.wods.bulkAdd(wodSeed.map((w) => ({ ...w, updatedAt: now, deleted: false })));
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

  const meta = await db.syncMeta.get('main');
  if (!meta) {
    const newMeta: SyncMeta = { id: 'main', lastSyncedAt: null, deviceId: uuid() };
    await db.syncMeta.add(newMeta);
  }
}
