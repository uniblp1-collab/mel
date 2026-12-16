import type { Workout } from '../types';
import { db } from '../db/db';
import { notifyDataChanged } from '../store/syncStore';

export function blockOrder(a: Workout, b: Workout) {
  const rank = (w: Workout) => w.blockOrder ?? (w.parentWorkoutId ? Infinity : -1);
  return rank(a) - rank(b) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}

export function orderedSessions(rows: Workout[]) {
  const groups = new Map<string, Workout[]>();
  for (const w of rows) {
    const id = w.parentWorkoutId ?? w.id;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(w);
  }
  return Array.from(groups.values()).flatMap((group) => group.sort(blockOrder));
}

export async function moveBlock(blocks: Workout[], index: number, delta: number) {
  const root = blocks.find((w) => !w.parentWorkoutId);
  if (!root || !blocks[index + delta]) return;
  await db.transaction('rw', db.workouts, async () => {
    const rows = (
      await db.workouts
        .where('date')
        .equals(root.date)
        .filter((w) => !w.deleted && (w.id === root.id || w.parentWorkoutId === root.id))
        .toArray()
    ).sort(blockOrder);
    if (
      rows.length !== blocks.length ||
      rows.some((w, i) => w.id !== blocks[i].id || w.updatedAt !== blocks[i].updatedAt)
    )
      throw new Error('Занятие изменилось');
    const [item] = rows.splice(index, 1);
    rows.splice(index + delta, 0, item);
    const updatedAt = new Date().toISOString();
    await db.workouts.bulkPut(rows.map((w, i) => ({ ...w, blockOrder: i, updatedAt })));
  });
  notifyDataChanged();
}
