import { v4 as uuid } from 'uuid';
import { db } from './db';
import { wodSeed, movementSeed } from './seed';
import type { Settings, SyncMeta, LevelConfig } from '../types';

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
      theme: 'light',
      targetWeightKg: null,
    };
    await db.settings.add(defaultSettings);
  }

  const meta = await db.syncMeta.get('main');
  if (!meta) {
    const newMeta: SyncMeta = {
      id: 'main',
      welcome: !settings && !wodCount && !(await db.workouts.count()),
      lastSyncedAt: null,
      deviceId: uuid(),
    };
    await db.syncMeta.add(newMeta);
  }

  const level = await db.levelConfig.get('main');
  if (!level) {
    // Новые профили стартуют с нуля; существующая конфигурация не изменяется.
    const defaultLevel: LevelConfig = {
      id: 'main',
      baselineCount: 0,
      ladder: [
        { name: 'Черепаха', threshold: 0, icon: '🐢' },
        { name: 'Тимон', threshold: 100, icon: '🦫' },
      ],
    };
    await db.levelConfig.add(defaultLevel);
  }
}
