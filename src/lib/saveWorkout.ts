import { v4 as uuid } from 'uuid';
import { db } from '../db/db';
import type { Workout } from '../types';
import { groupKey, recomputeAllPRs } from './pr';
import { notifyDataChanged } from '../store/syncStore';

export interface WorkoutDraft {
  id?: string;
  date: string;
  wodId: string | null;
  customName: string | null;
  format: Workout['format'];
  resultType: Workout['resultType'];
  result: Workout['result'];
  scaling: Workout['scaling'];
  notes: string;
  rpe: number | null;
  track: Workout['track'];
  photoId: string | null;
  movements?: Workout['movements'];
  countsAsTraining?: boolean;
  membershipId?: string | null;
}

export async function saveWorkout(draft: WorkoutDraft): Promise<Workout> {
  const now = new Date().toISOString();
  const id = draft.id ?? uuid();

  const previous = draft.id ? await db.workouts.get(id) : undefined;

  const candidate: Workout = {
    id,
    date: draft.date,
    wodId: draft.wodId,
    customName: draft.customName,
    format: draft.format,
    resultType: draft.resultType,
    result: draft.result,
    scaling: draft.scaling,
    notes: draft.notes,
    rpe: draft.rpe,
    isPR: false,
    prDeltaLabel: null,
    track: draft.track,
    photoId: draft.photoId,
    movements: draft.movements,
    countsAsTraining: draft.countsAsTraining ?? true,
    membershipId: draft.membershipId ?? null,
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
    deleted: false,
  };

  await db.workouts.put(candidate);
  const keys = new Set([groupKey(candidate)]);
  if (previous) keys.add(groupKey(previous));
  await recomputeAllPRs(keys);
  return (await db.workouts.get(id)) ?? candidate;
}

export async function deleteWorkout(id: string): Promise<void> {
  // Мягкое удаление (SR-14): физически запись не стираем, иначе она вернётся
  // при синхронизации с устройства, которое об удалении не знает.
  await db.transaction('rw', [db.workouts, db.photos, db.drafts], async () => {
    const w = await db.workouts.get(id);
    if (!w) return;
    await db.workouts.put({ ...w, deleted: true, updatedAt: new Date().toISOString() });
    await recomputeAllPRs(new Set([groupKey(w)]));
    if (w.photoId) await db.photos.delete(w.photoId);
    await db.drafts.delete(id);
  });
  notifyDataChanged();
}
