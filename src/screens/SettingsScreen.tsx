import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSettingsStore } from '../store/settingsStore';
import { IconChevronLeft } from '../components/Icons';
import { SyncSection } from '../components/SyncSection';

export function SettingsScreen() {
  const navigate = useNavigate();
  const { settings, update } = useSettingsStore();

  return (
    <div className="px-4 pb-8 pt-[calc(env(safe-area-inset-top)+14px)]">
      <button onClick={() => {if(window.history.state?.idx>0)navigate(-1);else navigate('/');}} className="screen-back mb-3 flex items-center gap-1 text-[13px] font-semibold text-muted">
        <IconChevronLeft size={16} />
        Назад
      </button>
      <h1 className="mb-5 text-[22px] font-extrabold text-chalk">Настройки</h1>



      <Section title="Единицы измерения">
        <ToggleRow
          options={[
            { value: 'kg', label: 'Килограммы' },
            { value: 'lb', label: 'Фунты' },
          ]}
          value={settings.units}
          onChange={(v) => update({ units: v as 'kg' | 'lb' })}
        />
      </Section>

      <Section title="Пол (для Rx-весов)">
        <ToggleRow
          options={[
            { value: 'male', label: 'Мужской' },
            { value: 'female', label: 'Женский' },
          ]}
          value={settings.sex}
          onChange={(v) => update({ sex: v as 'male' | 'female' })}
        />
      </Section>

      <Section title="Тема">
        <ToggleRow
          options={[
            { value: 'dark', label: 'Тёмная' },
            { value: 'light', label: 'Светлая' },
            { value: 'system', label: 'Системная' },
          ]}
          value={settings.theme}
          onChange={(v) => update({ theme: v as 'dark' | 'light' | 'system' })}
        />
      </Section>

      <Section title="Цель недели · тренировочных дней">
        <div className="grid grid-cols-7 gap-1">{[1,2,3,4,5,6,7].map(n=><button key={n} onClick={()=>void update({weeklyGoal:n})} className={`rounded-lg py-3 font-bold ${n===(settings.weeklyGoal??3)?'bg-accent text-board':'bg-surface text-chalk'}`}>{n}</button>)}</div>
      </Section>
      <SyncSection />
      <button
        onClick={() => navigate('/export')}
        className="w-full rounded-xl bg-surface py-3.5 text-[14px] font-bold text-chalk"
      >
        Экспорт и импорт данных
      </button>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-6">
      <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">{title}</h2>
      {children}
    </div>
  );
}

function ToggleRow({
  options,
  value,
  onChange,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className={`grid gap-2 ${options.length===3?"grid-cols-3":"grid-cols-2"}`}>
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-xl py-3 text-[13px] font-bold ${
            value === o.value ? 'bg-accent text-board' : 'bg-surface text-muted'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
