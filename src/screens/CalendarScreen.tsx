import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkouts, useWods, useAttendances, useReminders } from '../lib/hooks';
import { formatResult, formatDate, todayISO } from '../lib/format';
import { IconChevronLeft, IconChevronRight } from '../components/Icons';

type MarkerType = 'training' | 'payment' | 'event';

interface DayItem {
  type: MarkerType;
  title: string;
  detail?: string;
}

const MARKER_COLOR: Record<MarkerType, string> = {
  training: '#c6ff3d',
  payment: '#6fb1ff',
  event: '#ff9f6f',
};

function monthLabel(y: number, m: number): string {
  return new Date(y, m, 1).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
}

export function CalendarScreen() {
  const navigate = useNavigate();
  const workouts = useWorkouts();
  const wods = useWods();
  const attendances = useAttendances();
  const reminders = useReminders();
  const wodMap = useMemo(() => new Map((wods ?? []).map((w) => [w.id, w.name])), [wods]);

  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [selected, setSelected] = useState<string | null>(todayISO());

  // Собираем все события по дате.
  const byDate = useMemo(() => {
    const map = new Map<string, DayItem[]>();
    const push = (date: string, item: DayItem) => {
      const arr = map.get(date) ?? [];
      arr.push(item);
      map.set(date, arr);
    };
    for (const w of workouts ?? []) {
      const name = w.wodId ? (wodMap.get(w.wodId) ?? 'Комплекс') : (w.customName ?? 'Свой комплекс');
      push(w.date, { type: 'training', title: name, detail: formatResult(w.result, w.resultType) });
    }
    for (const a of attendances ?? []) {
      push(a.date, { type: 'training', title: 'Посещение', detail: a.note || undefined });
    }
    for (const r of reminders ?? []) {
      push(r.date, {
        type: r.type === 'payment' ? 'payment' : 'event',
        title: r.title,
        detail: r.amount != null ? `${r.amount} ${r.currency ?? 'RUB'}` : undefined,
      });
    }
    return map;
  }, [workouts, attendances, reminders, wodMap]);

  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const firstDow = (new Date(cursor.year, cursor.month, 1).getDay() + 6) % 7;
  const today = todayISO();

  function dateFor(day: number): string {
    return `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  const selectedItems = selected ? (byDate.get(selected) ?? []) : [];

  return (
    <div className="px-4 pb-8 pt-[calc(env(safe-area-inset-top)+14px)]">
      <button onClick={() => {if(window.history.state?.idx>0)navigate(-1);else navigate('/');}} className="screen-back mb-3 flex items-center gap-1 text-[13px] font-semibold text-muted">
        <IconChevronLeft size={16} />
        Назад
      </button>
      <h1 className="mb-4 text-[22px] font-extrabold text-chalk">Календарь</h1>

      <div className="mb-3 flex items-center justify-between">
        <button aria-label="Предыдущий месяц"
          onClick={() =>
            setCursor((c) => (c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }))
          }
          className="p-1.5 text-muted"
        >
          <IconChevronLeft size={20} />
        </button>
        <h2 className="text-[15px] font-bold capitalize text-chalk">{monthLabel(cursor.year, cursor.month)}</h2>
        <button aria-label="Следующий месяц"
          onClick={() =>
            setCursor((c) => (c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }))
          }
          className="p-1.5 text-muted"
        >
          <IconChevronRight size={20} />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'].map((d) => (
          <div key={d} className="text-center text-[10px] font-semibold text-muted">
            {d}
          </div>
        ))}
        {Array.from({ length: firstDow }).map((_, i) => (
          <div key={`pad-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
          const date = dateFor(day);
          const items = byDate.get(date) ?? [];
          const isSelected = date === selected;
          const isToday = date === today;
          const types = Array.from(new Set(items.map((it) => it.type)));
          return (
            <button
              key={day}
              onClick={() => setSelected(date)}
              className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-lg text-[12px] ${
                isSelected ? 'bg-accent text-board' : items.length ? 'bg-surface text-chalk' : 'text-muted'
              }`}
            >
              <span className={`font-semibold ${isToday && !isSelected ? 'text-accent' : ''}`}>{day}</span>
              <span className="flex h-1.5 items-center gap-0.5">
                {types.map((t) => (
                  <span
                    key={t}
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: isSelected ? '#12141a' : MARKER_COLOR[t] }}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      {/* Легенда */}
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5">
        {(
          [
            ['training', 'Тренировка'],
            ['payment', 'Оплата'],
            ['event', 'Событие'],
          ] as [MarkerType, string][]
        ).map(([t, label]) => (
          <span key={t} className="flex items-center gap-1.5 text-[11px] text-muted">
            <span className="h-2 w-2 rounded-full" style={{ background: MARKER_COLOR[t] }} />
            {label}
          </span>
        ))}
      </div>

      {/* Детали выбранного дня */}
      <h3 className="mb-2 mt-6 text-[13px] font-semibold uppercase tracking-wide text-muted">
        {selected ? formatDate(selected) : 'Выберите день'}
      </h3>
      {selectedItems.length === 0 ? (
        <p className="rounded-2xl border border-white/8 px-5 py-6 text-center text-[13px] text-muted">В этот день ничего не отмечено.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {selectedItems.map((it, i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl bg-surface px-4 py-3">
              <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: MARKER_COLOR[it.type] }} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-chalk">{it.title}</p>
                {it.detail && <p className="text-[12px] text-muted">{it.detail}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
