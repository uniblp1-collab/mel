import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

export function useWorkouts() {
  return useLiveQuery(() => db.workouts.orderBy('date').reverse().toArray(), [], []);
}

export function useWorkoutsForDate(date: string) {
  return useLiveQuery(() => db.workouts.where('date').equals(date).toArray(), [date], []);
}

export function useWods() {
  return useLiveQuery(() => db.wods.toArray(), [], []);
}

export function useWod(id: string | null | undefined) {
  return useLiveQuery(() => (id ? db.wods.get(id) : undefined), [id]);
}

export function useMovements() {
  return useLiveQuery(() => db.movements.orderBy('nameRu').toArray(), [], []);
}

export function useOneRepMaxes() {
  return useLiveQuery(() => db.oneRepMaxes.orderBy('date').reverse().toArray(), [], []);
}

export function useBodyWeights() {
  return useLiveQuery(() => db.bodyWeights.orderBy('date').toArray(), [], []);
}

export function useWorkoutsForWod(wodId: string) {
  return useLiveQuery(
    () => db.workouts.where('wodId').equals(wodId).sortBy('date'),
    [wodId],
    [],
  );
}
