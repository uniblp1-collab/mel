import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

export function useWorkouts() {
  return useLiveQuery(
    () => db.workouts.orderBy('date').reverse().filter((w) => !w.deleted).toArray(),
    [],
    [],
  );
}

export function useWorkoutsForDate(date: string) {
  return useLiveQuery(
    () => db.workouts.where('date').equals(date).filter((w) => !w.deleted).toArray(),
    [date],
    [],
  );
}

export function useWods() {
  return useLiveQuery(() => db.wods.filter((w) => !w.deleted).toArray(), [], []);
}

export function useWod(id: string | null | undefined) {
  return useLiveQuery(() => (id ? db.wods.get(id) : undefined), [id]);
}

export function useMovements() {
  return useLiveQuery(() => db.movements.orderBy('nameRu').toArray(), [], []);
}

export function useOneRepMaxes() {
  return useLiveQuery(
    () => db.oneRepMaxes.orderBy('date').reverse().filter((r) => !r.deleted).toArray(),
    [],
    [],
  );
}

export function useBodyWeights() {
  return useLiveQuery(() => db.bodyWeights.orderBy('date').filter((r) => !r.deleted).toArray(), [], []);
}

export function useWorkoutsForWod(wodId: string) {
  return useLiveQuery(
    async () => {
      const list = wodId ? await db.workouts.where('wodId').equals(wodId).sortBy('date')
        : await db.workouts.filter(w=>!w.wodId && w.format==='Strength').toArray();
      return list.filter((w) => !w.deleted);
    },
    [wodId],
    [],
  );
}

export function useMemberships() {
  return useLiveQuery(() => db.memberships.filter((m) => !m.deleted).toArray(), [], []);
}

export function useAttendances() {
  return useLiveQuery(() => db.attendances.filter((a) => !a.deleted).toArray(), [], []);
}

export function useReminders() {
  return useLiveQuery(
    () => db.reminders.filter((r) => !r.deleted).sortBy('date'),
    [],
    [],
  );
}

export function useLevelConfig() {
  return useLiveQuery(() => db.levelConfig.get('main'), []);
}
