import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { db } from '../db/db';
import { notifyDataChanged } from '../store/syncStore';
import { useBodyWeights, useOneRepMaxes } from '../lib/hooks';
import { useSettingsStore } from '../store/settingsStore';
import { formatDate, formatWeight, todayISO } from '../lib/format';
import { IconChevronLeft, IconClose, IconPlus } from '../components/Icons';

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

type Sheet = 'none' | 'weight' | 'target';

export function BodyWeightScreen() {
  const navigate = useNavigate();
  const weights = useBodyWeights();
  const oneRms = useOneRepMaxes();
  const { settings, update } = useSettingsStore();
  const [sheet, setSheet] = useState<Sheet>('none');

  const latest = weights && weights.length > 0 ? weights[weights.length - 1] : null;
  const previous = weights && weights.length > 1 ? weights[weights.length - 2] : null;
  const delta = latest && previous ? Math.round((latest.weightKg - previous.weightKg) * 100) / 100 : null;
  const target = settings.targetWeightKg;
  const remaining = latest && target != null ? Math.round((latest.weightKg - target) * 100) / 100 : null;

  const oneRmMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of oneRms ?? []) {
      if (!map.has(r.movementId)) map.set(r.movementId, r.weightKg);
    }
    return map;
  }, [oneRms]);

  async function addWeight(kg: number) {
    await db.bodyWeights.add({
      id: crypto.randomUUID(),
      weightKg: kg,
      date: todayISO(),
      updatedAt: new Date().toISOString(),
      deleted: false,
    });
    notifyDataChanged();
  }

  async function saveTarget(kg: number | null) {
    await update({ targetWeightKg: kg });
  }

  return (
    <div className="px-4 pb-8 pt-[calc(env(safe-area-inset-top)+14px)]">
      <button onClick={() => {if(window.history.state?.idx>0)navigate(-1);else navigate('/');}} className="screen-back mb-3 flex items-center gap-1 text-[13px] font-semibold text-muted">
        <IconChevronLeft size={16} />
        Назад
      </button>
      <h1 className="mb-4 text-[22px] font-extrabold text-chalk">Вес тела</h1>

      {/* Виджеты: текущий и целевой вес */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => setSheet('weight')}
          className="flex flex-col items-start rounded-2xl bg-surface p-4 text-left active:opacity-80"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Текущий вес</span>
          <span className="tabular mt-2 text-[28px] font-extrabold leading-none text-chalk">
            {latest ? formatWeight(latest.weightKg, settings.units) : '—'}
          </span>
          <span className="mt-2 text-[12px] text-muted">
            {latest ? (
              <>
                {formatDate(latest.date)}
                {delta != null && delta !== 0 && (
                  <span className={delta < 0 ? 'text-accent' : 'text-chalk'}>
                    {' '}
                    · {delta > 0 ? '+' : '−'}
                    {Math.abs(delta)} кг
                  </span>
                )}
              </>
            ) : (
              'нажмите, чтобы добавить'
            )}
          </span>
        </button>

        <button
          onClick={() => setSheet('target')}
          className="flex flex-col items-start rounded-2xl bg-surface p-4 text-left active:opacity-80"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Целевой вес</span>
          <span className="tabular mt-2 text-[28px] font-extrabold leading-none text-chalk">
            {target != null ? formatWeight(target, settings.units) : '—'}
          </span>
          <span className="mt-2 text-[12px] text-muted">
            {target == null
              ? 'нажмите, чтобы задать'
              : remaining == null
                ? 'цель задана'
                : remaining > 0.05
                  ? `осталось ${Math.abs(remaining)} кг`
                  : remaining < -0.05
                    ? `ниже цели на ${Math.abs(remaining)} кг`
                    : 'цель достигнута'}
          </span>
        </button>
      </div>

      <button
        onClick={() => setSheet('weight')}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent py-3 text-[14px] font-extrabold text-board"
      >
        <IconPlus size={16} strokeWidth={2.6} />
        Новое взвешивание
      </button>

      {/* График динамики */}
      <h2 className="mb-2 mt-7 text-[13px] font-semibold uppercase tracking-wide text-muted">Динамика</h2>
      {(weights?.length ?? 0) >= 2 ? (
        <div className="h-48 rounded-2xl bg-surface p-3">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={weights} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="rgba(255,255,255,.06)" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatDate}
                stroke="#7b8196"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                width={32}
                domain={['dataMin - 1', 'dataMax + 1']}
                allowDecimals={false}
                stroke="#7b8196"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{ background: '#12141a', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12 }}
                labelFormatter={(l) => formatDate(l as string)}
                formatter={(v) => [`${v} кг`, 'Вес']}
              />
              {target != null && (
                <ReferenceLine
                  y={target}
                  stroke="#7b8196"
                  strokeDasharray="4 4"
                  label={{ value: 'цель', position: 'right', fill: '#7b8196', fontSize: 10 }}
                />
              )}
              <Line type="monotone" dataKey="weightKg" stroke="#c6ff3d" strokeWidth={2.5} dot={{ r: 3, fill: '#c6ff3d' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="rounded-2xl border border-white/8 px-5 py-8 text-center">
          <p className="text-[13px] text-muted">
            {(weights?.length ?? 0) === 1
              ? 'Нужна ещё одна запись, чтобы построить график.'
              : 'Добавьте взвешивания — здесь появится график динамики.'}
          </p>
        </div>
      )}

      {/* Относительная сила */}
      <h2 className="mb-2 mt-8 text-[13px] font-semibold uppercase tracking-wide text-muted">Относительная сила</h2>
      {!latest ? (
        <p className="rounded-2xl border border-white/8 px-5 py-6 text-center text-[13px] text-muted">
          Добавьте текущий вес, чтобы увидеть отношение силовых к массе тела.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {RELATIVE_MOVEMENTS.map((mv) => {
            const rm = oneRmMap.get(movementIdFor(mv));
            const ratio = rm ? rm / latest.weightKg : null;
            return (
              <button
                key={mv}
                onClick={() => navigate('/records')}
                className="flex items-center justify-between rounded-xl bg-surface px-4 py-3 text-left active:opacity-80"
              >
                <div className="min-w-0">
                  <span className="block text-[14px] font-semibold text-chalk">{mv}</span>
                  <span className="text-[12px] text-muted">
                    {rm ? `1ПМ ${formatWeight(rm, settings.units)}` : 'нет 1ПМ — добавить'}
                  </span>
                </div>
                <span className={`tabular shrink-0 text-[17px] font-bold ${ratio ? 'text-accent' : 'text-muted'}`}>
                  {ratio ? `×${ratio.toFixed(2)}` : '+'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {sheet === 'weight' && (
        <WeightSheet
          title="Новое взвешивание"
          initial=""
          onClose={() => setSheet('none')}
          onSave={async (kg) => {
            if (kg != null) await addWeight(kg);
            setSheet('none');
          }}
        />
      )}
      {sheet === 'target' && (
        <WeightSheet
          title="Целевой вес"
          initial={target != null ? String(target) : ''}
          allowClear
          onClose={() => setSheet('none')}
          onSave={async (kg) => {
            await saveTarget(kg);
            setSheet('none');
          }}
        />
      )}
    </div>
  );
}

function WeightSheet({
  title,
  initial,
  allowClear,
  onClose,
  onSave,
}: {
  title: string;
  initial: string;
  allowClear?: boolean;
  onClose: () => void;
  onSave: (kg: number | null) => void | Promise<void>;
}) {
  const [value, setValue] = useState(initial);
  const parsed = parseKg(value);

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={onClose}>
      <div
        className="w-full rounded-t-3xl bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+20px)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[16px] font-bold text-chalk">{title}</h3>
          <button onClick={onClose} className="text-muted" aria-label="Закрыть">
            <IconClose size={20} />
          </button>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Вес, кг (до сотых)</span>
          <input
            autoFocus
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="напр. 82.5"
            className="tabular w-full rounded-xl bg-board px-3.5 py-3 text-[22px] font-bold text-chalk outline-none placeholder:text-muted"
          />
        </label>

        <button
          onClick={() => parsed != null && parsed > 0 && onSave(parsed)}
          disabled={parsed == null || parsed <= 0}
          className="mt-4 w-full rounded-2xl bg-accent py-3.5 text-[15px] font-extrabold text-board disabled:opacity-50"
        >
          Сохранить
        </button>
        {allowClear && (
          <button onClick={() => onSave(null)} className="mt-2 w-full py-2.5 text-[13px] font-semibold text-muted">
            Убрать цель
          </button>
        )}
      </div>
    </div>
  );
}
