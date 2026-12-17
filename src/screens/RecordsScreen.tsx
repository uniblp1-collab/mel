import { announce } from '../lib/recordNotices';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../db/db';
import { notifyDataChanged } from '../store/syncStore';
import { useOneRepMaxes, useWods, useWorkouts } from '../lib/hooks';
import { useSettingsStore } from '../store/settingsStore';
import { todayISO, formatDate, formatResult, formatWeight } from '../lib/format';
import { groupKey } from '../lib/pr';
import { chronological, daysSince, bestOf, scoreText, variant, variantLabel } from '../lib/benchmarks';
import { epley1RM } from '../lib/calc';
import { ONE_RM_MOVEMENTS } from '../types';

function movementIdFor(name: string): string {
  return `mv-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}
import type { OneRepMax, Workout } from '../types';
import { EmptyState } from '../components/EmptyState';
import { IconBolt, IconClose } from '../components/Icons';

export function RecordsScreen() {
  const navigate = useNavigate();
  const workouts = useWorkouts();
  const wods = useWods();
  const oneRms = useOneRepMaxes();
  const { settings } = useSettingsStore();
  const [editingMovement, setEditingMovement] = useState<string | null>(null);

  const wodMap = useMemo(() => new Map((wods ?? []).map((w) => [w.id, w])), [wods]);

  const [staleOnly, setStaleOnly] = useState(false);
  const today = todayISO();
  const prList = useMemo(() => {
    const groups = new Map<string, Workout[]>();
    for (const w of workouts ?? []) {
      if (w.date > today || w.durationOnly || scoreText(w) === '—') continue;
      const key = groupKey(w);
      const arr = groups.get(key) ?? [];
      arr.push(w);
      groups.set(key, arr);
    }
    const rows: { key: string; name: string; best: Workout }[] = [];
    for (const [key, list] of groups) {
      const best = bestOf(list.sort(chronological))!;
      const name = best.wodId
        ? (wodMap.get(best.wodId)?.name ?? 'Комплекс')
        : (best.customName ?? 'Комплекс');
      rows.push({ key, name, best });
    }
    return rows.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [workouts, wodMap, today]);
  const stale = prList
    .filter(({ best }) => daysSince(best.date, today) >= 90)
    .sort((a, b) => chronological(a.best, b.best));

  const oneRmMap = useMemo(() => {
    const map = new Map<string, OneRepMax>();
    for (const r of oneRms ?? []) {
      if (!map.has(r.movementId)) map.set(r.movementId, r);
    }
    return map;
  }, [oneRms]);

  return (
    <div className="px-4 pb-8 pt-2">
      <button
        className="mb-3 flex min-h-12 w-full items-center justify-between rounded-xl bg-accent/10 px-4 text-sm font-bold text-accent"
        onClick={() => navigate('/benchmarks')}
      >
        Бенчмарки <span className="text-xs">Сравнить по годам →</span>
      </button>
      <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-muted">Личные рекорды</h2>
      {prList.length > 0 && (
        <button
          className={
            'mb-3 min-h-11 w-full rounded-xl text-sm font-bold ' +
            (staleOnly ? 'bg-accent text-board' : 'bg-surface text-accent')
          }
          aria-pressed={staleOnly}
          onClick={() => setStaleOnly(!staleOnly)}
        >
          Без улучшения 90+ дней · {stale.length}
        </button>
      )}
      {staleOnly && !stale.length && (
        <p className="text-sm text-muted">Нет результатов для повторной проверки.</p>
      )}
      {prList.length === 0 ? (
        <EmptyState
          title="Рекордов пока нет"
          description="Как только вы запишете результат, здесь появится ваш лучший показатель по каждому комплексу."
        />
      ) : (
        <div className="flex flex-col gap-2">
          {(staleOnly ? stale : prList).map(({ key, name, best }) => (
            <button
              key={key}
              onClick={() =>
                navigate(
                  best.wodId && wodMap.has(best.wodId)
                    ? `/wod/${encodeURIComponent(best.wodId)}?series=${variant(best)}`
                    : `/entry/${best.id}`,
                )
              }
              className="flex items-center justify-between rounded-xl bg-surface px-4 py-3 text-left"
            >
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-chalk">{name}</p>
                <p className="text-[11px] text-muted">
                  {formatDate(best.date)} · {variantLabel(best)}
                  {staleOnly && ' · ' + daysSince(best.date, today) + ' дн.'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <IconBolt size={14} className="text-accent" />
                <span className="tabular text-[16px] font-bold text-chalk">
                  {formatResult(best.result, best.resultType)}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      <h2 className="mb-3 mt-8 text-[13px] font-semibold uppercase tracking-wide text-muted">
        Силовые максимумы (1ПМ)
      </h2>
      <div className="flex flex-col gap-2">
        {ONE_RM_MOVEMENTS.map((mv) => {
          const record = oneRmMap.get(movementIdFor(mv));
          return (
            <button
              key={mv}
              onClick={() => setEditingMovement(mv)}
              className="flex items-center justify-between rounded-xl bg-surface px-4 py-3 text-left"
            >
              <span className="text-[14px] font-semibold text-chalk">{mv}</span>
              <span className="tabular text-[16px] font-bold text-chalk">
                {record ? formatWeight(record.weightKg, settings.units) : '—'}
              </span>
            </button>
          );
        })}
      </div>

      {editingMovement && <OneRmEditor movement={editingMovement} onClose={() => setEditingMovement(null)} />}
    </div>
  );
}

function OneRmEditor({ movement, onClose }: { movement: string; onClose: () => void }) {
  const [mode, setMode] = useState<'direct' | 'calc'>('direct');
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');

  async function save() {
    const w = Number(weight.replace(',', '.'));
    if (!Number.isFinite(w) || w <= 0) return;
    const finalWeight = mode === 'calc' && Number(reps) > 1 ? epley1RM(w, Number(reps)) : w;
    const movementId = movementIdFor(movement);
    const previous = await db.transaction('rw', db.oneRepMaxes, async () => {
      const best = (
        await db.oneRepMaxes
          .filter((r) => !r.deleted && !r.estimated && r.movementId === movementId)
          .toArray()
      ).reduce((max, r) => Math.max(max, r.weightKg), 0);
      await db.oneRepMaxes.add({
        id: crypto.randomUUID(),
        movementId,
        weightKg: finalWeight,
        date: new Date().toISOString().slice(0, 10),
        estimated: mode === 'calc',
        updatedAt: new Date().toISOString(),
        deleted: false,
      });
      return best;
    });
    if (mode === 'direct' && previous > 0 && finalWeight > previous)
      announce([movement + ' · 1ПМ · ' + previous + ' → ' + finalWeight + ' кг']);
    notifyDataChanged();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={onClose}>
      <div
        className="w-full rounded-t-3xl bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+20px)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[16px] font-bold text-chalk">{movement}</h3>
          <button onClick={onClose} className="text-muted">
            <IconClose size={20} />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2">
          <button
            onClick={() => setMode('direct')}
            className={`rounded-xl py-2.5 text-[13px] font-bold ${mode === 'direct' ? 'bg-accent text-board' : 'bg-board text-muted'}`}
          >
            Ввести 1ПМ
          </button>
          <button
            onClick={() => setMode('calc')}
            className={`rounded-xl py-2.5 text-[13px] font-bold ${mode === 'calc' ? 'bg-accent text-board' : 'bg-board text-muted'}`}
          >
            Расчёт (Эпли)
          </button>
        </div>

        <div className="flex gap-3">
          <label className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase text-muted">Вес, кг</span>
            <input
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="tabular w-full min-w-0 rounded-xl bg-board px-3 py-2.5 text-[18px] font-bold text-chalk outline-none"
            />
          </label>
          {mode === 'calc' && (
            <label className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase text-muted">Повторения</span>
              <input
                inputMode="numeric"
                value={reps}
                onChange={(e) => setReps(e.target.value)}
                className="tabular w-full min-w-0 rounded-xl bg-board px-3 py-2.5 text-[18px] font-bold text-chalk outline-none"
              />
            </label>
          )}
        </div>

        <button
          onClick={save}
          className="mt-5 w-full rounded-2xl bg-accent py-3.5 text-[15px] font-extrabold text-board"
        >
          Сохранить
        </button>
      </div>
    </div>
  );
}
