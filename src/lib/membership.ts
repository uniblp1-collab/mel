import type { Workout, Attendance, Membership, LevelConfig, LevelStep } from '../types';
import { todayISO } from './format';

/** Тренировка считается зачётной, если это Result с countsAsTraining !== false. */
export function isCountable(w: Workout): boolean {
  return !w.deleted && w.countsAsTraining !== false;
}

export function daysBetween(fromISO: string, toISO: string): number {
  const a = new Date(fromISO + 'T00:00:00').getTime();
  const b = new Date(toISO + 'T00:00:00').getTime();
  return Math.round((b - a) / 86400000);
}

/** Активный абонемент: today в [startDate, expiryDate]. Если несколько — берём первый. */
export function activeMemberships(memberships: Membership[]): Membership[] {
  const today = todayISO();
  return memberships.filter((m) => !m.deleted && m.startDate <= today && today <= m.expiryDate);
}

export interface MembershipStats {
  membership: Membership;
  sessionsUsed: number;
  sessionsLeft: number | null; // null для unlimited
  daysLeft: number;
  needsRenewal: boolean;
}

export function membershipStats(
  membership: Membership,
  workouts: Workout[],
  attendances: Attendance[],
  opts: { sessionThreshold: number; dayThreshold: number },
): MembershipStats {
  const sessionsUsed =
    workouts.filter((w) => w.membershipId === membership.id && isCountable(w)).length +
    attendances.filter((a) => !a.deleted && a.membershipId === membership.id).length;
  const sessionsLeft = membership.type === 'limited' ? membership.totalSessions - sessionsUsed : null;
  const daysLeft = daysBetween(todayISO(), membership.expiryDate);
  const needsRenewal =
    membership.type === 'limited' &&
    ((sessionsLeft != null && sessionsLeft <= opts.sessionThreshold) || daysLeft <= opts.dayThreshold);
  return { membership, sessionsUsed, sessionsLeft, daysLeft, needsRenewal };
}

/** Пожизненный счётчик всех зачётных тренировок в МЕЛ (для уровня). */
export function totalCountableTrainings(workouts: Workout[], attendances: Attendance[]): number {
  return workouts.filter(isCountable).length + attendances.filter((a) => !a.deleted).length;
}

export interface LevelProgress {
  currentCount: number;
  current: LevelStep | null;
  next: LevelStep | null;
  progress: number; // 0..1
  toNext: number; // сколько тренировок до следующего
}

export function levelProgress(config: LevelConfig, countable: number): LevelProgress {
  const currentCount = config.baselineCount + countable;
  const sorted = [...config.ladder].sort((a, b) => a.threshold - b.threshold);
  let current: LevelStep | null = null;
  let next: LevelStep | null = null;
  for (const step of sorted) {
    if (step.threshold <= currentCount) current = step;
    else {
      next = step;
      break;
    }
  }
  let progress = 1;
  let toNext = 0;
  if (next && current) {
    const span = next.threshold - current.threshold;
    progress = span > 0 ? (currentCount - current.threshold) / span : 1;
    toNext = next.threshold - currentCount;
  } else if (next && !current) {
    progress = next.threshold > 0 ? currentCount / next.threshold : 1;
    toNext = next.threshold - currentCount;
  }
  return { currentCount, current, next, progress: Math.max(0, Math.min(1, progress)), toNext };
}
