import { validPlan } from './sequence';
import { validRack } from './plates';
import type { ExportPayload } from './exportImport';
import { WOD_FORMATS } from '../types';

function check(value: unknown): asserts value {
  if (!value) throw new Error('Некорректная копия. Данные не заменены.');
}
const text = (value: unknown) => typeof value === 'string';
const positive = (value: number) => Number.isFinite(value) && value >= 0;
const date = (value: string) =>
  text(value) && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value));
const format = (value: string) => WOD_FORMATS.some((f) => f.value === value);

function rows(items: { id: string }[] | undefined) {
  check(Array.isArray(items));
  const seen = new Set<string>();
  for (const item of items) {
    check(item && text(item.id) && item.id && !seen.has(item.id));
    seen.add(item.id);
  }
}

// Validate before clearing any table. Old file exports predate memberships.
export function validateBackup(p: ExportPayload, legacy = false) {
  check(p && (legacy || p.schema === 2));
  for (const list of [p.workouts, p.wods, p.movements, p.bodyWeights, p.oneRepMaxes]) rows(list);
  for (const list of [p.memberships, p.attendances, p.reminders]) {
    if (!legacy || list !== undefined) rows(list);
  }
  const byId = new Map(p.workouts.map((w) => [w.id, w]));
  for (const w of p.workouts) {
    if (w.parentWorkoutId !== undefined && !w.deleted) {
      const parent = byId.get(w.parentWorkoutId);
      check(
        parent &&
          !parent.deleted &&
          !parent.parentWorkoutId &&
          parent.date === w.date &&
          w.countsAsTraining === false &&
          !w.membershipId,
      );
    }
    if (w.durationOnly !== undefined) check(typeof w.durationOnly === 'boolean');
    if (w.sessionName !== undefined) check(text(w.sessionName));
    if (w.blockOrder !== undefined) check(Number.isSafeInteger(w.blockOrder) && w.blockOrder >= 0);
    if (w.plannedSets !== undefined)
      check(
        w.format === 'Strength' &&
          Number.isInteger(w.plannedSets) &&
          w.plannedSets > 0 &&
          w.plannedSets <= 1000,
      );
    if (w.sets !== undefined)
      check(
        w.format === 'Strength' &&
          Array.isArray(w.sets) &&
          w.sets.length > 0 &&
          w.sets.every(
            (s) => s && s.weightKg != null && positive(s.weightKg) && Number.isInteger(s.reps) && s.reps! > 0,
          ),
      );
    check(date(w.date) && text(w.createdAt) && text(w.notes) && format(w.format));
    check(
      ['rx', 'scaled'].includes(w.scaling) &&
        ['time', 'rounds_reps', 'weight_reps', 'emom_minutes', 'max_reps'].includes(w.resultType),
    );
    check(
      w.result &&
        typeof w.result === 'object' &&
        !Array.isArray(w.result) &&
        Object.values(w.result).every((v) => v === undefined || positive(v)),
    );
    check(w.customName == null || text(w.customName));
    if (w.movements !== undefined)
      check(
        Array.isArray(w.movements) && w.movements.every((m) => m && text(m.movementId) && text(m.nameRu)),
      );
  }
  for (const w of p.wods) check(text(w.name) && text(w.description) && format(w.format));
  for (const m of p.movements) check(text(m.nameRu) && text(m.nameEn));
  for (const r of [...p.oneRepMaxes, ...p.bodyWeights]) check(date(r.date) && positive(r.weightKg));
  for (const r of p.oneRepMaxes) check(text(r.movementId));
  for (const m of p.memberships ?? [])
    check(
      date(m.startDate) &&
        date(m.expiryDate) &&
        ['limited', 'unlimited'].includes(m.type) &&
        positive(m.totalSessions),
    );
  for (const a of p.attendances ?? []) check(date(a.date));
  for (const r of p.reminders ?? []) check(date(r.date) && text(r.title));
  const s = p.settings;
  if (!legacy || s !== undefined) {
    check(
      s && s.id === 'main' && ['kg', 'lb'].includes(s.units) && ['dark', 'light', 'system'].includes(s.theme),
    );
    if (s.athleteSkills !== undefined) {
      rows(s.athleteSkills);
      for (const skill of s.athleteSkills)
        check(
          text(skill.name) &&
            skill.name.trim() &&
            date(skill.date) &&
            ['learning', 'mastered'].includes(skill.status),
        );
    }
    if (s.checkIns !== undefined) {
      check(Array.isArray(s.checkIns));
      const dates = new Set<string>();
      for (const item of s.checkIns) {
        check(item && date(item.date) && !dates.has(item.date) && text(item.note));
        dates.add(item.date);
        if (item.sleep !== undefined) check(positive(item.sleep) && item.sleep <= 24);
        for (const n of [item.fatigue, item.recovery])
          if (n !== undefined) check(Number.isInteger(n) && n >= 1 && n <= 5);
      }
    }
    if (s.sequences !== undefined) check(Array.isArray(s.sequences) && s.sequences.every(validPlan));
    if (s.plateRack !== undefined) check(validRack(s.plateRack));
    if (s.strengthGoals !== undefined)
      check(
        Array.isArray(s.strengthGoals) &&
          s.strengthGoals.every(
            (g) =>
              g &&
              text(g.key) &&
              text(g.label) &&
              Number.isInteger(g.reps) &&
              g.reps > 0 &&
              Number.isFinite(g.kg) &&
              g.kg > 0,
          ),
      );
    if (s.weeklyGoal !== undefined)
      check(Number.isInteger(s.weeklyGoal) && s.weeklyGoal >= 1 && s.weeklyGoal <= 7);
    if (s.sessionTemplates !== undefined) {
      rows(s.sessionTemplates);
      for (const template of s.sessionTemplates) {
        check(
          text(template.name) &&
            template.name.trim() &&
            typeof template.count === 'boolean' &&
            Array.isArray(template.blocks) &&
            template.blocks.length,
        );
        for (const b of template.blocks) {
          check(
            b &&
              text(b.name) &&
              b.name.trim() &&
              (b.wodId === null || text(b.wodId)) &&
              format(b.format) &&
              ['rx', 'scaled'].includes(b.scaling) &&
              ['metcon', 'strength', 'gymnastics', 'custom'].includes(b.track) &&
              ['time', 'rounds_reps', 'weight_reps', 'emom_minutes', 'max_reps'].includes(b.resultType) &&
              Number.isInteger(b.setCount) &&
              b.setCount >= 0 &&
              b.setCount <= 1000 &&
              (!b.setCount || b.format === 'Strength'),
          );
          if (b.movements !== undefined)
            check(
              Array.isArray(b.movements) &&
                b.movements.every((m) => m && text(m.nameRu) && text(m.movementId)),
            );
        }
      }
    }
    if (s.timerHistory !== undefined) {
      rows(s.timerHistory);
      for (const t of s.timerHistory)
        check(text(t.date) && positive(t.seconds) && ['fortime', 'amrap', 'emom', 'tabata'].includes(t.mode));
    }
  }
  const level = p.levelConfig;
  if (!legacy || level !== undefined) {
    check(level && level.id === 'main' && positive(level.baselineCount) && Array.isArray(level.ladder));
    check(level.ladder.every((l) => l && text(l.name) && text(l.icon) && positive(l.threshold)));
  }
}

export function emptyJournal(p: ExportPayload) {
  return (
    ![p.workouts, p.oneRepMaxes, p.bodyWeights, p.attendances, p.memberships, p.reminders].some((list) =>
      list?.some((item) => !item.deleted),
    ) &&
    !p.settings?.timerHistory?.length &&
    !p.settings?.athleteSkills?.length &&
    !p.settings?.checkIns?.length &&
    !p.settings?.sequences?.length &&
    !p.settings?.sessionTemplates?.length &&
    !p.levelConfig?.baselineCount &&
    !p.wods.some((w) => w.category === 'custom' && !w.deleted)
  );
}
