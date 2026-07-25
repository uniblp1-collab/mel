import { useMemo, useState } from 'react';
import type { Movement, WorkoutMovement } from '../types';
import { useMovements } from '../lib/hooks';
import { defaultUnitFor } from '../lib/movements';
import { IconSearch, IconCheck } from './Icons';

interface Props {
  already: WorkoutMovement[];
  onConfirm: (movements: WorkoutMovement[]) => void;
  onClose: () => void;
}

const CATEGORY_LABEL: Record<Movement['category'], string> = {
  gymnastics: 'Гимнастика',
  weightlifting: 'Тяжёлая атлетика',
  monostructural: 'Монострукт.',
};

/** Мультивыбор движений из библиотеки — чтобы быстро собрать комплекс. */
export function MovementPicker({ already, onConfirm, onClose }: Props) {
  const movements = useMovements();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = movements ?? [];
    if (!q) return list;
    return list.filter((m) => m.nameRu.toLowerCase().includes(q) || m.nameEn.toLowerCase().includes(q));
  }, [movements, query]);

  const alreadyIds = useMemo(() => new Set(already.map((m) => m.movementId)), [already]);

  function toggle(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function confirm() {
    const chosen = (movements ?? [])
      .filter((m) => picked.has(m.id))
      .map<WorkoutMovement>((m) => ({
        movementId: m.id,
        nameRu: m.nameRu,
        nameEn: m.nameEn,
        unit: defaultUnitFor(m.nameEn),
      }));
    onConfirm(chosen);
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-board">
      <div className="flex items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+14px)] pb-3">
        <div className="flex flex-1 items-center gap-2 rounded-xl bg-surface px-3.5 py-2.5">
          <IconSearch size={18} className="text-muted" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Движение..."
            className="min-w-0 flex-1 bg-transparent text-[15px] text-chalk outline-none placeholder:text-muted"
          />
        </div>
        <button onClick={onClose} className="text-[14px] font-semibold text-muted">
          Отмена
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-28">
        <div className="flex flex-col gap-1.5">
          {filtered.map((m) => {
            const isPicked = picked.has(m.id);
            const isAlready = alreadyIds.has(m.id);
            return (
              <button
                key={m.id}
                onClick={() => toggle(m.id)}
                className={`flex items-center justify-between rounded-xl px-4 py-3 text-left ${
                  isPicked ? 'bg-accent/10 ring-1 ring-accent/40' : 'bg-surface'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-chalk">
                    {m.nameRu}
                    {isAlready && <span className="ml-2 text-[11px] text-muted">уже добавлено</span>}
                  </p>
                  <p className="text-[12px] text-muted">
                    {m.nameEn} · {CATEGORY_LABEL[m.category]}
                  </p>
                </div>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                    isPicked ? 'bg-accent text-board' : 'ring-1 ring-white/20'
                  }`}
                >
                  {isPicked && <IconCheck size={15} strokeWidth={3} />}
                </span>
              </button>
            );
          })}
          {filtered.length === 0 && <p className="mt-8 text-center text-[13px] text-muted">Ничего не найдено</p>}
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-board/95 px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-3 backdrop-blur">
        <button
          onClick={confirm}
          disabled={picked.size === 0}
          className="w-full rounded-2xl bg-accent py-3.5 text-[15px] font-extrabold text-board disabled:opacity-50"
        >
          Добавить{picked.size > 0 ? ` (${picked.size})` : ''}
        </button>
      </div>
    </div>
  );
}
