import { v4 as uuid } from 'uuid';
import { db } from '../db/db';
import type { Workout } from '../types';
import { scoreForCompare, deltaLabel } from './pr';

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
}

export async function saveWorkout(draft: WorkoutDraft): Promise<Workout> {
  const now = new Date().toISOString();
  const id = draft.id ?? uuid();

  const rivals = await db.workouts
    .filter((w) => {
      if (w.id === id) return false;
      if (w.scaling !== draft.scaling) return false;
      if (draft.wodId) return w.wodId === draft.wodId;
      return !w.wodId && w.customName === draft.customName;
    })
    .toArray();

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
    createdAt: draft.id ? ((await db.workouts.get(draft.id))?.createdAt ?? now) : now,
    updatedAt: now,
  };

  const myScore = scoreForCompare(candidate);
  if (myScore != null) {
    let best: Workout | null = null;
    let bestScore = Infinity;
    for (const r of rivals) {
      const s = scoreForCompare(r);
      if (s != null && s < bestScore) {
        bestScore = s;
        best = r;
      }
    }
    if (best == null || myScore < bestScore) {
      candidate.isPR = true;
      candidate.prDeltaLabel = deltaLabel(candidate, best, candidate.resultType);
    }
  }

  await db.workouts.put(candidate);
  return candidate;
}

export async function deleteWorkout(id: string): Promise<void> {
  const w = await db.workouts.get(id);
  await db.workouts.delete(id);
  if (w?.photoId) await db.photos.delete(w.photoId);
}
