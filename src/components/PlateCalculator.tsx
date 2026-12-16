import { useMemo, useState } from 'react';
import { discs, loadBar, plateOptions, standardRack, validRack } from '../lib/plates';
import { useSettingsStore } from '../store/settingsStore';

const input = 'mt-1 min-h-11 w-full rounded-xl bg-board p-2 text-base text-chalk';
export function PlateCalculator({ target, setTarget }: { target: string; setTarget: (v: string) => void }) {
  const { settings, update } = useSettingsStore();
  const rack = settings.plateRack ?? standardRack;

  const [bar, setBar] = useState(String(rack.bar));
  const [pairs, setPairs] = useState(rack.pairs);
  const [status, setStatus] = useState('');
  const options = useMemo(() => plateOptions(pairs), [pairs]);
  const total = Number(target.replace(',', '.'));
  const config = { bar: Number(bar.replace(',', '.')), pairs };
  const valid = validRack(config);
  const result =
    valid && total >= config.bar && Number.isFinite(total) ? loadBar(options, config.bar, total) : [];
  async function save() {
    try {
      await update({ plateRack: config });
      setStatus('Инвентарь сохранён');
    } catch {
      setStatus('Не удалось сохранить инвентарь');
    }
  }
  return (
    <section className="mb-5 space-y-3 rounded-2xl bg-surface p-4">
      <h2 className="text-lg font-bold">Калькулятор блинов</h2>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <label>
          Общий вес, кг
          <input
            className={input}
            inputMode="decimal"
            placeholder="100"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </label>
        <label>
          Гриф, кг
          <input
            className={input}
            inputMode="decimal"
            value={bar}
            onChange={(e) => {
              setBar(e.target.value);
              setStatus('');
            }}
          />
        </label>
      </div>
      {!valid ? (
        <p role="alert">Укажите вес грифа больше 0 и до 100 кг.</p>
      ) : target && !result.length ? (
        <p role="alert">Общий вес должен быть не меньше веса грифа.</p>
      ) : null}
      <div aria-live="polite">
        {result.length > 0 && result[0].weight !== total && (
          <p className="text-sm text-muted">Точно собрать нельзя. Ближайшие варианты</p>
        )}
        {result.map(({ weight, side }) => (
          <div key={weight} className="mt-2 rounded-xl bg-board p-3">
            <strong className="tabular text-xl text-accent">{weight} кг</strong>
            {side.length ? (
              <>
                <p className="mb-2 text-xs text-muted">На каждую сторону от грифа</p>
                <div className="flex flex-wrap gap-2">
                  {[...new Set(side)].map((d) => (
                    <span
                      key={d}
                      className="rounded-lg border-l-4 border-accent bg-surface px-2 py-1 text-sm font-bold"
                    >
                      {side.filter((v) => v === d).length} × {d} кг
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <p>Только гриф</p>
            )}
          </div>
        ))}
      </div>
      <details>
        <summary className="cursor-pointer py-3 text-sm font-bold">Доступные блины · пары</summary>
        <p className="text-xs text-muted">
          Одна пара — два одинаковых блина. Укажите от 0 до 20 пар каждого веса.
        </p>
        <div className="grid grid-cols-2 gap-2 py-3">
          {discs.map((d, i) => (
            <label key={d} className="flex items-center justify-between gap-1 text-sm">
              {d} кг
              <input
                aria-label={'Пар по ' + d + ' кг'}
                className="min-h-11 w-12 rounded-lg bg-board text-center text-base"
                inputMode="numeric"
                value={pairs[i] || ''}
                placeholder="0"
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isInteger(n) && n >= 0 && n <= 20) {
                    setPairs(pairs.map((v, j) => (j === i ? n : v)));
                    setStatus('');
                  }
                }}
              />
            </label>
          ))}
        </div>
      </details>
      <button
        className="min-h-11 w-full rounded-xl bg-surface-2 text-sm font-bold"
        disabled={!valid}
        onClick={save}
      >
        Сохранить инвентарь
      </button>
      <p role="status" className="text-sm text-muted">
        {status}
      </p>
    </section>
  );
}
