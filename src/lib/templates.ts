import { announce, improvements } from './recordNotices';
import { blockOrder } from './blockOrder';
import { values } from './strength';
import { db } from '../db/db';
import type { Result, SessionTemplate, StrengthSet, TemplateBlock, Workout } from '../types';
import { todayISO } from './format';
import { groupKey, recomputeAllPRs } from './pr';
import { nameOf } from './analytics';
import { useSettingsStore } from '../store/settingsStore';
import { notifyDataChanged } from '../store/syncStore';

export interface BlockInput extends TemplateBlock {
  notes?: string;
  durationOnly?: boolean;
  key: string;
  result: Result;
  sets: StrengthSet[];
}
export interface SessionForm {
  id: string;
  blocks: BlockInput[];
  date: string;
  count: boolean;
  name: string;
}
export const sessionDrafts = db.table<SessionForm, string>('drafts');

export function blank(block: TemplateBlock): BlockInput {
  return {
    ...block,
    key: crypto.randomUUID(),
    result: {},
    sets: Array.from({ length: block.setCount }, () => ({})),
  };
}

export async function loadSession(
  id: string,
  source: string | null,
  template: string | null,
): Promise<SessionForm> {
  const base = { id, date: todayISO(), count: true, name: '', blocks: [] as BlockInput[] };
  if (template) {
    const plan = (await db.settings.get('main'))?.sessionTemplates?.find((t) => t.id === template);
    if (!plan) throw new Error('Шаблон не найден.');
    return { ...base, name: plan.name, count: plan.count, blocks: plan.blocks.map(blank) };
  }
  if (!source) return base;
  return db.transaction('r', [db.workouts, db.wods], async () => {
    const root = await db.workouts.get(source);
    if (!root || root.deleted || root.parentWorkoutId)
      throw new Error('Занятие изменилось. Откройте его заново из истории.');
    const wods = new Map((await db.wods.toArray()).map((w) => [w.id, w]));
    const children = await db.workouts
      .where('date')
      .equals(root.date)
      .filter((w) => !w.deleted && w.parentWorkoutId === root.id)
      .sortBy('createdAt');
    const blocks = [root, ...children].sort(blockOrder).map((w) =>
      blank({
        name: nameOf(w, wods),
        wodId: w.wodId ?? null,
        format: w.format,
        resultType: w.resultType,
        track: w.track ?? 'metcon',
        scaling: w.scaling,
        movements: w.movements,
        setCount: w.sets?.length ?? w.plannedSets ?? 0,
      }),
    );
    return { ...base, name: root.sessionName ?? '', count: root.countsAsTraining !== false, blocks };
  });
}

export function asTemplate(form: SessionForm, id: string): SessionTemplate {
  return {
    id,
    name: form.name.trim(),
    count: form.count,
    blocks: form.blocks.map((b) => ({
      name: b.name.trim(),
      wodId: b.wodId,
      format: b.format,
      resultType: b.resultType,
      scaling: b.scaling,
      track: b.track,
      movements: b.movements,
      setCount: b.sets.length,
    })),
  };
}

export async function changeTemplate(id: string, plan?: SessionTemplate, clearDraft?: string) {
  await db.transaction('rw', [db.settings, db.drafts], async () => {
    const current = (await db.settings.get('main')) ?? useSettingsStore.getState().settings;
    if (plan?.blocks.some((b) => b.setCount > 1000)) throw new Error('Слишком много подходов в одном блоке.');
    const rest = (current.sessionTemplates ?? []).filter((t) => t.id !== id);
    if (plan && rest.some((t) => t.name.toLowerCase() === plan.name.toLowerCase()))
      throw new Error('Такое название уже есть. Выберите другое.');
    await db.settings.put({ ...current, sessionTemplates: plan ? [plan, ...rest] : rest });
    if (clearDraft) await sessionDrafts.delete(clearDraft);
  });
  await useSettingsStore.getState().load();
  notifyDataChanged();
}

export async function recordSession(
  form: SessionForm,
  membershipId: string | null,
  rootId: string = crypto.randomUUID(),
) {
  const stamp = Date.now();
  const lines = await db.transaction('rw', [db.workouts, db.wods, db.memberships, db.drafts], async () => {
    if (await db.workouts.get(rootId)) return [];
    if (!form.date || !form.blocks.length) throw new Error('Укажите дату и добавьте блок.');
    if (
      form.count &&
      !membershipId &&
      (await db.memberships
        .filter((m) => !m.deleted && m.startDate <= form.date && form.date <= m.expiryDate)
        .first())
    )
      throw new Error('Появился активный абонемент. Проверьте зачёт посещения и повторите.');
    if (form.count && membershipId) {
      const pass = await db.memberships.get(membershipId);
      if (!pass || pass.deleted || pass.startDate > form.date || pass.expiryDate < form.date)
        throw new Error('Абонемент изменился. Проверьте дату.');
    }
    const entries: Workout[] = [];
    for (const [i, b] of form.blocks.entries()) {
      const sets = b.sets.some((s) => s.weightKg != null || s.reps != null) ? b.sets.map(values) : undefined;
      if (
        sets?.some(
          (s) =>
            s.weightKg == null ||
            !Number.isFinite(s.weightKg) ||
            s.weightKg < 0 ||
            !s.reps ||
            !Number.isInteger(s.reps) ||
            s.reps < 1,
        )
      )
        throw new Error('Блок ' + (i + 1) + '. Заполните все подходы или оставьте их пустыми.');
      const result = sets
        ? sets.reduce((a, s) =>
            s.weightKg! > a.weightKg! || (a.weightKg === s.weightKg && s.reps! > a.reps!) ? s : a,
          )
        : b.result;
      if (Object.values(result).some((v) => v != null && (!Number.isFinite(v) || v < 0)))
        throw new Error('Проверьте результат блока ' + (i + 1) + '.');
      const wod = b.wodId ? await db.wods.get(b.wodId) : null;
      const wodId = wod && !wod.deleted ? wod.id : null;
      const at = new Date(stamp + i).toISOString();
      entries.push({
        id: i ? crypto.randomUUID() : rootId,
        parentWorkoutId: i ? rootId : undefined,
        sessionName: i ? undefined : form.name.trim() || undefined,
        date: form.date,
        createdAt: at,
        updatedAt: at,
        deleted: false,
        wodId,
        customName: wodId ? null : b.name.trim(),
        format: b.format,
        resultType: b.resultType,
        scaling: b.scaling,
        track: b.track,
        movements: b.movements,
        sets,
        plannedSets: !sets && b.sets.length ? b.sets.length : undefined,
        result,
        durationOnly: b.durationOnly,
        notes: b.notes ?? '',
        rpe: null,
        photoId: null,
        isPR: false,
        prDeltaLabel: null,
        countsAsTraining: i === 0 && form.count,
        membershipId: i === 0 && form.count ? membershipId : null,
      });
    }
    await db.workouts.bulkAdd(entries);
    await recomputeAllPRs(new Set(entries.map(groupKey)));
    await sessionDrafts.delete(form.id);
    return improvements(
      await db.workouts.toArray(),
      entries,
      new Map(entries.map((w, i) => [w.id, form.blocks[i].name])),
    );
  });
  announce(lines);
  notifyDataChanged();
}
