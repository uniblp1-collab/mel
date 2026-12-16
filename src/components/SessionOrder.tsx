import { useState } from 'react';
import { moveBlock } from '../lib/blockOrder';
import { performed, volume } from '../lib/strength';
import type { Workout } from '../types';

export function SessionOrder({ blocks, name }: { blocks: Workout[]; name: (w: Workout) => string }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const sets = blocks.flatMap(performed);
  async function move(i: number, d: number) {
    setBusy(true);
    setFailed(false);
    try {
      await moveBlock(blocks, i, d);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {sets.length > 0 && (
        <p className="px-2 py-1 text-sm font-bold tabular text-accent">
          Подходов · {sets.length} · {+volume(sets).toFixed(2)} кг суммарно
        </p>
      )}
      {blocks.length > 1 && (
        <details className="rounded-xl bg-surface px-3 text-sm">
          <summary className="cursor-pointer py-3 font-semibold">Порядок блоков</summary>
          {blocks.map((w, i) => (
            <div key={w.id} className="flex items-center border-t border-muted/20">
              <span className="min-w-0 flex-1 break-words">
                {i + 1}. {name(w)}
              </span>
              {[-1, 1].map((d) => (
                <button
                  type="button"
                  className="size-11 text-lg text-accent disabled:opacity-30"
                  key={d}
                  disabled={busy || !blocks[i + d]}
                  aria-label={name(w) + (d < 0 ? ' выше' : ' ниже')}
                  onClick={() => move(i, d)}
                >
                  {d < 0 ? '↑' : '↓'}
                </button>
              ))}
            </div>
          ))}
          {failed && <p role="alert">Порядок не сохранён. Откройте занятие заново.</p>}
        </details>
      )}
    </>
  );
}
