import { v4 as uuid } from 'uuid';
import { db } from '../db/db';
import type { Workout } from '../types';
import { groupKey, recomputeAllPRs } from './pr';
import { notifyDataChanged } from '../store/syncStore';

export class SessionChanged extends Error {}

export interface WorkoutDraft {
  parentWorkoutId?: string;
  sets?: Workout['sets'];
  plannedSets?: number;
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

  if (draft.id && (!previous || previous.deleted || previous.parentWorkoutId !== draft.parentWorkoutId)) {
    throw new SessionChanged();
  }
  if (draft.parentWorkoutId) {
    const parent = await db.workouts.get(draft.parentWorkoutId);
    if (!parent || parent.deleted || parent.parentWorkoutId || parent.date !== draft.date)
      throw new SessionChanged();
  }
  const moved = previous && previous.date !== draft.date;
  if (moved) {
    await db.workouts
      .filter((w) => !w.deleted && w.parentWorkoutId === previous.id)
      .modify({ date: draft.date, updatedAt: now });
  }
  const candidate: Workout = {
    parentWorkoutId: draft.parentWorkoutId,
    durationOnly: draft.format === previous?.format ? previous.durationOnly : undefined,
    blockOrder: previous?.blockOrder,
    sessionName: previous?.sessionName,
    sets: draft.sets,
    plannedSets: draft.plannedSets,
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
    countsAsTraining: draft.parentWorkoutId ? false : (draft.countsAsTraining ?? true),
    membershipId: draft.parentWorkoutId ? null : (draft.membershipId ?? null),
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
    deleted: false,
  };

  await db.workouts.put(candidate);
  const keys = new Set([groupKey(candidate)]);
  if (previous) keys.add(groupKey(previous));
  await recomputeAllPRs(moved ? undefined : keys);
  return (await db.workouts.get(id)) ?? candidate;
}

export async function deleteWorkout(id: string): Promise<void> {
  // Мягкое удаление (SR-14): физически запись не стираем, иначе она вернётся
  // при синхронизации с устройства, которое об удалении не знает.
  await db.transaction('rw', [db.workouts, db.photos, db.drafts], async () => {
    const w = await db.workouts.get(id);
    if (!w || w.deleted) return;
    if (!w.parentWorkoutId) {
      // Transfer the single visit and its original membership before removing the first block.
      const [next, ...others] = await db.workouts
        .filter((row) => !row.deleted && row.parentWorkoutId === id)
        .sortBy('createdAt');
      if (next) {
        await db.workouts.update(next.id, {
          parentWorkoutId: undefined,
          sessionName: w.sessionName,
          countsAsTraining: w.countsAsTraining ?? true,
          membershipId: w.membershipId ?? null,
          updatedAt: new Date().toISOString(),
        });
        for (const row of others)
          await db.workouts.update(row.id, { parentWorkoutId: next.id, updatedAt: new Date().toISOString() });
      }
    }
    await db.workouts.put({ ...w, deleted: true, updatedAt: new Date().toISOString() });
    await recomputeAllPRs(new Set([groupKey(w)]));
    if (w.photoId) await db.photos.delete(w.photoId);
    await db.drafts.delete(id);
  });
  notifyDataChanged();
}
