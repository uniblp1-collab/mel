import { useState } from 'react';
import { exerciseKey, type strengthGroups } from '../lib/strengthProgress';
import { performed } from '../lib/strength';
import { useSettingsStore } from '../store/settingsStore';
import type { Scaling, StrengthGoal } from '../types';

const field = 'w-full min-h-11 rounded-xl bg-board p-2 text-base';
export function StrengthGoals({
  groups,
  selected,
  reps,
}: {
  groups: ReturnType<typeof strengthGroups>;
  selected?: string;
  reps: number;
}) {
  const { settings, update } = useSettingsStore();
  const goals = settings.strengthGoals ?? [];
  const [editing, setEditing] = useState<StrengthGoal | null>(null);
  const [name, setName] = useState('');
  const [scaling, setScaling] = useState<Scaling>('rx');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState('');
  const group = groups.find((g) => g.key === editing?.key);
  function start(g: StrengthGoal) {
    setEditing(g);
    setAmount(g.kg ? String(g.kg) : '');
    setName('');
    setError('');
  }
  async function save(goal: StrengthGoal, remove = false) {
    const next = goals.filter((g) => g.key !== goal.key || g.reps !== goal.reps);
    setBusy(true);
    try {
      await update({ strengthGoals: remove ? next : [goal, ...next] });
      setEditing(null);
      setError('');
    } catch {
      setError('Не удалось сохранить цели. Повторите попытку.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 rounded-2xl bg-surface p-3">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Личные цели</h2>
        <button
          disabled={busy}
          className="min-h-11 text-sm font-bold text-accent"
          onClick={() => start({ key: selected ?? '', label: '', reps, kg: 0 })}
        >
          + Добавить цель
        </button>
      </div>
      {editing && (
        <div className="space-y-3 text-sm">
          {editing.kg ? (
            <strong>
              {editing.label} · {editing.reps} повт.
            </strong>
          ) : (
            <>
              <select
                aria-label="Упражнение для цели"
                className={field}
                value={editing.key}
                onChange={(e) => setEditing({ ...editing, key: e.target.value })}
              >
                {groups.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.label}
                  </option>
                ))}
                <option value="">Своё упражнение</option>
              </select>
              {!group && (
                <>
                  <input
                    aria-label="Название упражнения"
                    placeholder="Например, присед"
                    className={field}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <select
                    aria-label="Вариант цели"
                    className={field}
                    value={scaling}
                    onChange={(e) => setScaling(e.target.value as Scaling)}
                  >
                    <option value="rx">Rx</option>
                    <option value="scaled">Scaled</option>
                  </select>
                </>
              )}
              <label className="block">
                Повторения
                <input
                  inputMode="numeric"
                  className={field}
                  value={editing.reps || ''}
                  onChange={(e) => {
                    if (/^\d{0,3}$/.test(e.target.value))
                      setEditing({ ...editing, reps: Number(e.target.value) });
                  }}
                />
              </label>
            </>
          )}
          <label className="block">
            Целевой вес, кг
            <input
              inputMode="decimal"
              className={field}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <div className="flex gap-2">
            <button
              disabled={busy}
              className="min-h-11 flex-1 rounded-xl bg-accent font-bold text-board"
              onClick={() => {
                const kg = Number(amount.replace(',', '.'));
                const key = editing.key || exerciseKey({ wodId: null, customName: name, scaling });
                if ((!editing.key && !name.trim()) || !editing.reps || !Number.isFinite(kg) || kg <= 0)
                  return setError('Укажите упражнение, вес и число повторений.');
                if (!editing.kg && goals.some((g) => g.key === key && g.reps === editing.reps))
                  return setError('Такая цель уже есть. Выберите «Изменить».');
                void save({
                  key,
                  label:
                    editing.label ||
                    group?.label ||
                    name.trim() + ' · ' + (scaling === 'rx' ? 'Rx' : 'Scaled'),
                  kg,
                  reps: editing.reps,
                });
              }}
            >
              Сохранить цель
            </button>
            <button
              className="px-2"
              onClick={() => {
                setEditing(null);
                setError('');
              }}
            >
              Отмена
            </button>
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {goals.map((goal) => {
        const data = groups.find((g) => g.key === goal.key);
        const best =
          data?.rows
            .flatMap(performed)
            .reduce((max, s) => (s.reps === goal.reps ? Math.max(max, s.weightKg!) : max), 0) ?? 0;
        return (
          <div key={goal.key + ':' + goal.reps} className="border-t border-muted/20 pt-3 text-sm">
            <strong className="break-words">
              {data?.label ?? goal.label} · {goal.reps} повт.
            </strong>
            <p className="my-1 tabular">
              {best} / {goal.kg} кг
            </p>
            <progress
              aria-label={'Цель ' + goal.label}
              className="h-2 w-full accent-accent"
              max={goal.kg}
              value={Math.min(best, goal.kg)}
            />
            <p className="text-accent">
              {best >= goal.kg ? 'Цель достигнута' : 'Осталось ' + +(goal.kg - best).toFixed(3) + ' кг'}
            </p>
            <div className="flex justify-between">
              <button disabled={busy} className="min-h-11 font-bold" onClick={() => start(goal)}>
                Изменить
              </button>
              <button
                disabled={busy}
                className="min-h-11 text-muted"
                onClick={() => {
                  if (confirm('Удалить цель «' + goal.label + '»?')) void save(goal, true);
                }}
              >
                Удалить цель
              </button>
            </div>
          </div>
        );
      })}
    </section>
  );
}
