import { useState } from 'react';
import { notifyDataChanged } from '../store/syncStore';
import { db } from '../db/db';
import type { LevelConfig, LevelStep } from '../types';
import { IconClose, IconPlus, IconTrash } from './Icons';

export function LadderEditor({ config, onClose }: { config: LevelConfig; onClose: () => void }) {
  const [baseline, setBaseline] = useState(String(config.baselineCount));
  const [ladder, setLadder] = useState<LevelStep[]>([...config.ladder].sort((a, b) => a.threshold - b.threshold));

  function update(i: number, patch: Partial<LevelStep>) {
    setLadder((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  }
  function remove(i: number) {
    setLadder((prev) => prev.filter((_, idx) => idx !== i));
  }
  function add() {
    setLadder((prev) => [...prev, { name: 'Новый уровень', threshold: 0, icon: '⭐️' }]);
  }

  async function save() {
    const cleaned = ladder
      .filter((s) => s.name.trim() !== '')
      .map((s) => ({ ...s, threshold: Math.max(0, Number(s.threshold) || 0) }))
      .sort((a, b) => a.threshold - b.threshold);
    await db.levelConfig.put({
      id: 'main',
      baselineCount: Math.max(0, Number(baseline) || 0),
      ladder: cleaned,
    });
    notifyDataChanged();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+20px)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[16px] font-bold text-chalk">Лестница уровней</h3>
          <button onClick={onClose} className="text-muted" aria-label="Закрыть">
            <IconClose size={20} />
          </button>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Стартовый счёт (сверка с залом)</span>
          <input
            inputMode="numeric"
            value={baseline}
            onChange={(e) => setBaseline(e.target.value.replace(/\D/g, ''))}
            className="tabular w-full rounded-xl bg-board px-3.5 py-2.5 text-[16px] font-bold text-chalk outline-none"
          />
          <span className="text-[11px] text-muted">
            Если число в 45REP разошлось с доской зала — поправьте здесь, счётчик пересчитается сам.
          </span>
        </label>

        <span className="mt-5 mb-2 block text-[12px] font-semibold uppercase tracking-wide text-muted">Уровни</span>
        <div className="flex flex-col gap-2">
          {ladder.map((s, i) => (
            <div key={i} className="flex items-center gap-2 rounded-xl bg-board px-2.5 py-2">
              <input
                value={s.icon}
                onChange={(e) => update(i, { icon: e.target.value })}
                className="w-11 rounded-lg bg-surface px-2 py-2 text-center text-[16px] outline-none"
              />
              <input
                value={s.name}
                onChange={(e) => update(i, { name: e.target.value })}
                placeholder="Название"
                className="min-w-0 flex-1 rounded-lg bg-surface px-2.5 py-2 text-[14px] font-semibold text-chalk outline-none placeholder:text-muted"
              />
              <input
                inputMode="numeric"
                value={s.threshold}
                onChange={(e) => update(i, { threshold: Number(e.target.value.replace(/\D/g, '')) })}
                placeholder="порог"
                className="tabular w-16 rounded-lg bg-surface px-2 py-2 text-[13px] font-bold text-chalk outline-none placeholder:text-muted"
              />
              <button onClick={() => remove(i)} className="shrink-0 p-1 text-muted" aria-label="Удалить уровень">
                <IconTrash size={16} />
              </button>
            </div>
          ))}
        </div>

        <button
          onClick={add}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/15 py-2.5 text-[13px] font-semibold text-chalk"
        >
          <IconPlus size={15} />
          Добавить уровень
        </button>

        <button onClick={save} className="mt-5 w-full rounded-2xl bg-accent py-3.5 text-[15px] font-extrabold text-board">
          Сохранить
        </button>
      </div>
    </div>
  );
}
