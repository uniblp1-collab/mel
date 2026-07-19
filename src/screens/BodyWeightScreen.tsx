import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { db } from '../db/db';
import { notifyDataChanged } from '../store/syncStore';
import { useBodyWeights, useOneRepMaxes } from '../lib/hooks';
import { useSettingsStore } from '../store/settingsStore';
import { formatDate, formatWeight, todayISO } from '../lib/format';
import { EmptyState } from '../components/EmptyState';
import { IconChevronLeft } from '../components/Icons';

const RELATIVE_MOVEMENTS = ['Back Squat', 'Deadlift', 'Clean', 'Snatch'];

function movementIdFor(name: string): string {
  return `mv-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}

/** Разбирает вес с точностью до сотых, принимая и точку, и запятую. */
function parseKg(raw: string): number | null {
  const s = raw.trim().replace(',', '.');
  if (s === '') return null;
  const n = parseFloat(s);
  if (Number.isNaN(n)) return null;
  return Math.round(n * 100) / 100;
}

export function BodyWeightScreen() {
  const navigate = useNavigate();
  const weights = useBodyWeights();
  const oneRms = useOneRepMaxes();
  const { settings, update } = useSettingsStore();
  const [weight, setWeight] = useState('');
  const [target, setTarget] = useState('');

  // Подставляем сохранённый целевой вес, когда настройки загрузились/изменились.
  useEffect(() => {
    setTarget(settings.targetWeightKg?.toString() ?? '');
  }, [settings.targetWeightKg]);

  const parsedTarget = parseKg(target);
  const targetDirty = parsedTarget !== settings.targetWeightKg;

  const latest = weights && weights.length > 0 ? weights[weights.length - 1] : null;

  const oneRmMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of oneRms ?? []) {
      const key = r.movementId;
      if (!map.has(key)) map.set(key, r.weightKg);
    }
    return map;
  }, [oneRms]);

  async function addWeight() {
    const w = parseKg(weight);
    if (w == null || w <= 0) return;
    await db.bodyWeights.add({
      id: crypto.randomUUID(),
      weightKg: w,
      date: todayISO(),
      updatedAt: new Date().toISOString(),
      deleted: false,
    });
    notifyDataChanged();
    setWeight('');
  }

  async function saveTarget() {
    await update({ targetWeightKg: parsedTarget && parsedTarget > 0 ? parsedTarget : null });
  }

  return (
    <div className="px-4 pb-8 pt-[calc(env(safe-area-inset-top)+14px)]">
      <button onClick={() => navigate(-1)} className="mb-3 flex items-center gap-1 text-[13px] font-semibold text-muted">
        <IconChevronLeft size={16} />
        Назад
      </button>
      <h1 className="mb-4 text-[22px] font-extrabold text-chalk">Вес тела</h1>

      <div className="flex items-end gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Новое взвешивание</span>
          <input
            inputMode="decimal"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            placeholder="кг"
            className="tabular w-full min-w-0 rounded-xl bg-surface px-3.5 py-3 text-[18px] font-bold text-chalk outline-none placeholder:text-muted"
          />
        </label>
        <button onClick={addWeight} className="rounded-xl bg-accent px-5 py-3 text-[14px] font-extrabold text-board">
          Записать
        </button>
      </div>

      {latest && (
        <p className="mt-2 text-[12px] text-muted">
          Последнее: {formatWeight(latest.weightKg, settings.units)} · {formatDate(latest.date)}
        </p>
      )}

      {(weights?.length ?? 0) >= 2 && (
        <div className="mt-5 h-40 rounded-xl bg-surface p-3">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={weights}>
              <CartesianGrid stroke="rgba(255,255,255,.06)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={formatDate} stroke="#7b8196" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis hide domain={['auto', 'auto']} />
              <Tooltip
                contentStyle={{ background: '#12141a', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12 }}
                labelFormatter={(l) => formatDate(l as string)}
              />
              <Line type="monotone" dataKey="weightKg" stroke="#c6ff3d" strokeWidth={2.5} dot={{ r: 3, fill: '#c6ff3d' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {(weights?.length ?? 0) === 0 && (
        <div className="mt-5">
          <EmptyState title="Пока нет взвешиваний" description="Добавьте первую запись, чтобы видеть динамику." />
        </div>
      )}

      <div className="mt-6 flex items-end gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Целевой вес, кг</span>
          <input
            inputMode="decimal"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="—"
            className="tabular w-full min-w-0 rounded-xl bg-surface px-3.5 py-3 text-[15px] font-semibold text-chalk outline-none placeholder:text-muted"
          />
        </label>
        <button
          onClick={saveTarget}
          disabled={!targetDirty}
          className={`rounded-xl px-5 py-3 text-[14px] font-extrabold transition-colors ${
            targetDirty ? 'bg-accent text-board' : 'bg-surface text-muted'
          }`}
        >
          {targetDirty ? 'Сохранить' : 'Сохранено'}
        </button>
      </div>

      {latest && (
        <>
          <h2 className="mb-2 mt-8 text-[13px] font-semibold uppercase tracking-wide text-muted">
            Относительная сила
          </h2>
          <div className="flex flex-col gap-2">
            {RELATIVE_MOVEMENTS.map((mv) => {
              const rm = oneRmMap.get(movementIdFor(mv));
              const ratio = rm ? rm / latest.weightKg : null;
              return (
                <div key={mv} className="flex items-center justify-between rounded-xl bg-surface px-4 py-3">
                  <span className="text-[14px] font-semibold text-chalk">{mv}</span>
                  <span className="tabular text-[15px] font-bold text-chalk">
                    {ratio ? `×${ratio.toFixed(2)}` : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
