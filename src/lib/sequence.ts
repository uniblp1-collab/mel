import type { Result } from '../types';
import { formatTime } from './format';

export const stageNames = {
  warmup: 'Разминка',
  emom: 'EMOM',
  amrap: 'AMRAP',
  rest: 'Отдых',
  tabata: 'Tabata',
  fortime: 'For Time',
};
export type StageKind = keyof typeof stageNames;
export interface Stage {
  id: string;
  kind: StageKind;
  name: string;
  seconds: number;
  rounds: number;
  scaled?: boolean;
  rest: number;
}
export interface Plan {
  name: string;
  stages: Stage[];
}
export interface Run {
  plan: Plan;
  date: string;
  actual: number[];
  results: Record<string, Result>;
  confirmed: string[];
  count: boolean;
}
export function stage(kind: StageKind): Stage {
  return {
    kind,
    id: crypto.randomUUID(),
    name: stageNames[kind],
    seconds: { warmup: 300, emom: 60, amrap: 720, rest: 180, tabata: 20, fortime: 600 }[kind],
    rounds: kind === 'tabata' ? 8 : 10,
    rest: 10,
  };
}
export function validPlan(plan: Plan) {
  return (
    !!plan &&
    typeof plan.name === 'string' &&
    !!plan.name.trim() &&
    Array.isArray(plan.stages) &&
    plan.stages.length > 0 &&
    plan.stages.length <= 50 &&
    plan.stages.every(
      (s) =>
        s &&
        typeof s.kind === 'string' &&
        (s.scaled === undefined || typeof s.scaled === 'boolean') &&
        Object.hasOwn(stageNames, s.kind) &&
        typeof s.id === 'string' &&
        !!s.id &&
        typeof s.name === 'string' &&
        s.name.trim() &&
        Number.isInteger(s.seconds) &&
        s.seconds > 0 &&
        s.seconds <= 5999 &&
        Number.isInteger(s.rounds) &&
        s.rounds > 0 &&
        s.rounds <= 99 &&
        Number.isInteger(s.rest) &&
        s.rest >= 0 &&
        s.rest <= 5999,
    ) &&
    new Set(plan.stages.map((s) => s.id)).size === plan.stages.length &&
    plan.stages.some((s) => s.kind !== 'rest')
  );
}
export function lengthOf(s: Stage) {
  if (s.kind === 'emom') return s.seconds * s.rounds;
  if (s.kind === 'tabata') return (s.seconds + s.rest) * s.rounds - s.rest;
  return s.seconds;
}
export function total(run: Run) {
  return run.actual.reduce((a, b) => a + b, 0);
}
export function describe(s: Stage) {
  if (s.kind === 'emom') return s.rounds + ' × ' + formatTime(s.seconds);
  if (s.kind === 'tabata') return s.rounds + ' × ' + formatTime(s.seconds) + ' / ' + formatTime(s.rest);
  return formatTime(s.seconds);
}
export function position(run: Run, ms: number) {
  let offset = 0;
  for (const [index, seconds] of run.actual.entries()) {
    if (ms < (offset + seconds) * 1000) {
      const s = run.plan.stages[index];
      const local = Math.max(0, Math.floor(ms / 1000) - offset);
      const cycle = s.seconds + (s.kind === 'tabata' ? s.rest : 0);
      const interval = s.kind === 'emom' || s.kind === 'tabata';
      const rest = s.kind === 'rest' || (s.kind === 'tabata' && local % cycle >= s.seconds);
      const round = Math.floor(local / cycle) + 1;
      const left = interval ? (rest ? cycle : s.seconds) - (local % cycle) : seconds - local;
      return { index, s, offset, local, rest, round, interval, left };
    }
    offset += seconds;
  }
}
