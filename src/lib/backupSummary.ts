import type { ExportPayload } from './exportImport';
import { validateBackup } from './validateBackup';
export function describe(payload: ExportPayload) {
  validateBackup(payload);
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json).length;
  const active = (list?: { deleted?: boolean }[]) => list?.filter((x) => !x.deleted).length ?? 0;
  const settings = payload.settings;
  const counts = [
    ['Блоки тренировок', active(payload.workouts)],
    ['Посещения без WOD', active(payload.attendances)],
    ['Абонементы', active(payload.memberships)],
    ['Силовые максимумы', active(payload.oneRepMaxes)],
    ['Замеры веса', active(payload.bodyWeights)],
    ['Напоминания', active(payload.reminders)],
    ['Комплексы', active(payload.wods)],
    ['Движения', payload.movements.length],
    ['Шаблоны', settings?.sessionTemplates?.length ?? 0],
    ['Навыки', settings?.athleteSkills?.length ?? 0],
    ['Самочувствие', settings?.checkIns?.length ?? 0],
    ['Замеры таймера', settings?.timerHistory?.length ?? 0],
    ['Последовательности', settings?.sequences?.length ?? 0],
  ] as const;
  return { json, bytes, counts };
}
