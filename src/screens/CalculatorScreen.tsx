import { PlateCalculator } from '../components/PlateCalculator';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useOneRepMaxes } from '../lib/hooks';
import { useSettingsStore } from '../store/settingsStore';
import { percentTable } from '../lib/calc';
import { kgToLb, lbToKg } from '../lib/format';
import { ONE_RM_MOVEMENTS } from '../types';
import { IconChevronLeft } from '../components/Icons';

function movementIdFor(name: string): string {
  return `mv-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}

export function CalculatorScreen() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [load, setLoad] = useState(params.get('kg') ?? '');
  const oneRms = useOneRepMaxes();
  const { settings } = useSettingsStore();
  const [movement, setMovement] = useState<string>(ONE_RM_MOVEMENTS[0]);
  const [manualOneRm, setManualOneRm] = useState('');
  const [convertKg, setConvertKg] = useState('');
  const [convertLb, setConvertLb] = useState('');

  const savedOneRm = useMemo(() => {
    const id = movementIdFor(movement);
    const record = (oneRms ?? []).find((r) => r.movementId === id);
    return record?.weightKg ?? null;
  }, [oneRms, movement]);

  const oneRm = manualOneRm ? Number(manualOneRm) : savedOneRm;
  const table = oneRm ? percentTable(oneRm) : [];

  return (
    <div className="px-4 pb-8 pt-[calc(env(safe-area-inset-top)+14px)]">
      <button
        onClick={() => {
          if (window.history.state?.idx > 0) navigate(-1);
          else navigate('/');
        }}
        className="screen-back mb-3 flex items-center gap-1 text-[13px] font-semibold text-muted"
      >
        <IconChevronLeft size={16} />
        Назад
      </button>
      <h1 className="mb-5 text-[22px] font-extrabold text-chalk">Калькулятор</h1>

      <PlateCalculator target={load} setTarget={setLoad} />
      <h2 className="mb-3 text-lg font-bold">Калькулятор процентов</h2>
      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Упражнение</span>
        <select
          value={movement}
          onChange={(e) => {
            setMovement(e.target.value);
            setManualOneRm('');
          }}
          className="rounded-xl bg-surface px-3.5 py-3 text-[15px] text-chalk outline-none"
        >
          {ONE_RM_MOVEMENTS.map((mv) => (
            <option key={mv} value={mv}>
              {mv}
            </option>
          ))}
        </select>
      </label>

      <label className="mt-3 flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">
          1ПМ, кг {savedOneRm && !manualOneRm ? '· из рекордов' : ''}
        </span>
        <input
          inputMode="decimal"
          value={manualOneRm || (savedOneRm ? String(savedOneRm) : '')}
          onChange={(e) => setManualOneRm(e.target.value)}
          placeholder="Введите 1ПМ"
          className="tabular rounded-xl bg-surface px-3.5 py-3 text-[20px] font-bold text-chalk outline-none placeholder:text-muted"
        />
      </label>

      {table.length > 0 && (
        <div className="mt-5 overflow-hidden rounded-xl bg-surface">
          {table.map((row) => (
            <button
              type="button"
              aria-label={'Собрать ' + row.percent + '% на штанге'}
              onClick={() => {
                setLoad(String(row.weightKg));
                window.scrollTo(0, 0);
              }}
              key={row.percent}
              className={`flex w-full items-center justify-between px-4 py-3 ${row.percent === 100 ? 'bg-accent/10' : ''}`}
            >
              <span className="text-[13px] font-semibold text-muted">{row.percent}%</span>
              <span
                className={`tabular text-[17px] font-bold ${row.percent === 100 ? 'text-accent' : 'text-chalk'}`}
              >
                {settings.units === 'lb' ? `${kgToLb(row.weightKg)} lb` : `${row.weightKg} кг`}
              </span>
            </button>
          ))}
        </div>
      )}

      <h2 className="mb-2 mt-8 text-[13px] font-semibold uppercase tracking-wide text-muted">Кг ⇄ Фунты</h2>
      <div className="flex items-center gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase text-muted">Кг</span>
          <input
            inputMode="decimal"
            value={convertKg}
            onChange={(e) => {
              setConvertKg(e.target.value);
              setConvertLb(e.target.value ? String(kgToLb(Number(e.target.value))) : '');
            }}
            className="tabular w-full min-w-0 rounded-xl bg-surface px-3.5 py-3 text-[16px] font-bold text-chalk outline-none"
          />
        </label>
        <span className="mt-4 shrink-0 text-muted">=</span>
        <label className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase text-muted">Фунты</span>
          <input
            inputMode="decimal"
            value={convertLb}
            onChange={(e) => {
              setConvertLb(e.target.value);
              setConvertKg(e.target.value ? String(lbToKg(Number(e.target.value))) : '');
            }}
            className="tabular w-full min-w-0 rounded-xl bg-surface px-3.5 py-3 text-[16px] font-bold text-chalk outline-none"
          />
        </label>
      </div>
    </div>
  );
}
