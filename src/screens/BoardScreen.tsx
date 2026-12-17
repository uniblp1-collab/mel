import {Welcome} from './RestoreScreen';
import {blockOrder} from '../lib/blockOrder';
import {SessionOrder} from '../components/SessionOrder';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkouts, useWods, useAttendances } from '../lib/hooks';
import { todayISO } from '../lib/format';
import { useSettingsStore } from '../store/settingsStore';
import { WorkoutCard } from '../components/WorkoutCard';
import { IconPlus, IconChevronLeft, IconChevronRight } from '../components/Icons';
const days = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'];
function shift(iso: string, offset: number) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
function monday(iso: string) {
  return shift(iso, -((new Date(iso + 'T12:00:00').getDay() + 6) % 7));
}
export function BoardScreen() {
  const navigate = useNavigate(),
    workouts = useWorkouts(),
    wods = useWods(),
    attendance = useAttendances();
  const goal = Math.max(
    1,
    Math.min(
      7,
      useSettingsStore((s) => s.settings.weeklyGoal ?? 3),
    ),
  );
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const refresh = () => setToday(todayISO());
    const timer = setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const anniversary = String(Number(today.slice(0, 4)) - 1) + today.slice(4);
  const past = today.endsWith('-02-29') ? [] : workouts.filter((w) => w.date === anniversary);
  const [selected, setSelected] = useState(today);
  const [week, setWeek] = useState(() => monday(today));
  const currentWeek = monday(today);
  const active = new Set(
    [
      ...workouts.filter((w) => w.countsAsTraining !== false).map((w) => w.date),
      ...attendance.map((a) => a.date),
    ].filter((d) => d <= today),
  );
  const done = [...active].filter((d) => d >= currentWeek && d <= today).length;
  const monthly = [...active].filter((d) => d.startsWith(today.slice(0, 7))).length;
  const prs = workouts.filter(
    (w) => w.isPR && w.date.startsWith(today.slice(0, 7)) && w.date <= today,
  ).length;
  const latest = workouts
    .filter((w) => w.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0];
  const selectedAttendance = attendance.filter((a) => a.date === selected);
  const selectedWorkouts = workouts.filter((w) => w.date === selected);
  const roots = selectedWorkouts.filter(
    (w) => !w.parentWorkoutId || !selectedWorkouts.some((x) => x.id === w.parentWorkoutId),
  );
  const name = (w: (typeof workouts)[number]) =>
    wods.find((x) => x.id === w.wodId)?.name ?? w.customName ?? 'Комплекс';
  const dateLabel = (d: string) =>
    new Date(d + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  return (
    <main className="flex flex-col gap-4 px-5 pb-8">
      <Welcome/>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
          {new Date(today + 'T12:00:00').toLocaleDateString('ru-RU', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </p>
        <h1 className="mt-1 text-[32px] text-chalk">Сегодня</h1>
      </div>
      <div className="rounded-2xl bg-surface p-3">
        <div className="mb-2 flex items-center justify-between">
          <button aria-label="Предыдущая неделя" onClick={() => setWeek(shift(week, -7))}>
            <IconChevronLeft size={18} />
          </button>
          <button
            className="text-[12px] font-semibold text-muted"
            onClick={() => {
              setWeek(currentWeek);
              setSelected(today);
            }}
          >
            {dateLabel(week)} — {dateLabel(shift(week, 6))}
          </button>
          <button aria-label="Следующая неделя" onClick={() => setWeek(shift(week, 7))}>
            <IconChevronRight size={18} />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((label, i) => {
            const d = shift(week, i);
            return (
              <button
                key={d}
                onClick={() => setSelected(d)}
                className={
                  'flex flex-col items-center gap-1 rounded-xl py-2 ' +
                  (selected === d ? 'bg-accent text-board' : 'text-chalk')
                }
              >
                <span className="text-[10px] font-semibold">{label}</span>
                <strong className="tabular text-[17px]">{Number(d.slice(8))}</strong>
                <span
                  className={
                    'h-1.5 w-1.5 rounded-full ' +
                    (active.has(d) ? (selected === d ? 'bg-black' : 'bg-accent') : 'bg-current opacity-20')
                  }
                />
              </button>
            );
          })}
        </div>
      </div>
      <button onClick={() => navigate('/settings')} className="rounded-2xl bg-surface p-4 text-left">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-semibold text-muted">Цель недели</span>
          <span className="text-[11px] text-muted">Изменить ›</span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <strong className="tabular text-[32px] leading-none text-chalk">
            {done}
            <span className="text-muted"> / {goal}</span>
          </strong>
          <span className="text-[12px] text-muted">тренировочных дней</span>
        </div>
        <div className="mt-4 flex gap-1">
          {Array.from({ length: goal }, (_, i) => (
            <span
              key={i}
              className={'h-1.5 flex-1 rounded-full ' + (i < done ? 'bg-accent' : 'bg-surface-2')}
            />
          ))}
        </div>
        <p className="mt-2 text-[12px] text-muted">
          {done >= goal ? 'Цель выполнена' : 'До цели: ' + (goal - done) + ' дн.'} · посещения без WOD
          учитываются
        </p>
      </button>
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => navigate('/stats')} className="rounded-2xl bg-surface p-4 text-left">
          <p className="text-[12px] text-muted">Дни за месяц</p>
          <p className="tabular mt-1 text-[30px] font-bold text-chalk">{monthly}</p>
        </button>
        <button onClick={() => navigate('/records')} className="rounded-2xl bg-surface p-4 text-left">
          <p className="text-[12px] text-muted">PR за месяц</p>
          <p className="tabular mt-1 text-[30px] font-bold text-chalk">{prs}</p>
        </button>
      </div>
      <section className="flex flex-col gap-2">
        <h2 className="text-[17px] text-chalk">
          {selected === today ? 'Тренировки сегодня' : dateLabel(selected)}
        </h2>
        {selectedWorkouts.length ? (
          roots.map((root) => {
            const blocks = [
              root,
              ...selectedWorkouts
                .filter((w) => w.parentWorkoutId === root.id)
                .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
            ].sort(blockOrder);
            return (
              <article key={root.id} className="space-y-2 rounded-2xl bg-surface-2 p-2">
                {root.sessionName && <h3 className="break-words px-2 pt-1 font-bold">{root.sessionName}</h3>}
                {blocks.length > 1 && (
                  <div className="flex flex-wrap justify-between px-2 py-1 text-xs font-semibold text-muted">
                    <span>Блоков · {blocks.length}</span>
                    <span>{root.countsAsTraining === false ? 'Без зачёта' : '1 посещение'}</span>
                  </div>
                )}
                <SessionOrder blocks={blocks} name={name} />
                {blocks.map((w) => (
                  <WorkoutCard key={w.id} workout={w} wodName={name(w)} />
                ))}
                <button
                  className="min-h-11 w-full rounded-xl text-sm font-bold text-accent"
                  onClick={() => navigate('/log?block=' + encodeURIComponent(root.id) + '&date=' + root.date)}
                >
                  Добавить блок
                </button>
                <div className="grid grid-cols-2 gap-2 text-sm font-bold">
                  <button
                    className="min-h-11 rounded-xl bg-surface"
                    onClick={() => navigate('/session?from=' + encodeURIComponent(root.id))}
                  >
                    Повторить целиком
                  </button>
                  <button
                    className="min-h-11 rounded-xl bg-surface"
                    onClick={() => navigate('/session?edit=1&from=' + encodeURIComponent(root.id))}
                  >
                    В шаблоны
                  </button>
                </div>
              </article>
            );
          })
        ) : selectedAttendance.length ? null : (
          <p className="rounded-xl bg-surface p-4 text-[13px] text-muted">Записей за этот день пока нет.</p>
        )}
        {selectedAttendance.map((a) => (
          <div key={a.id} className="rounded-xl bg-surface p-4 text-sm text-chalk">
            Посещение зала · без WOD
          </div>
        ))}
        <button
          onClick={() => navigate('/log?date=' + selected)}
          className="flex items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-[14px] font-bold text-board"
        >
          <IconPlus size={19} />
          Записать тренировку
        </button>
        <button
          className="min-h-11 rounded-xl bg-surface text-sm font-bold"
          onClick={() => navigate('/templates')}
        >
          Шаблоны тренировок
        </button>
        <button className="min-h-12 rounded-xl bg-accent/10 text-sm font-bold text-accent" onClick={()=>navigate('/generator')}>Тренировка на сегодня →</button>
      </section>
      {past.length > 0 && (
        <section aria-label="В этот день год назад" className="rounded-2xl bg-accent/10 p-3">
          <h2 className="text-[17px]">В этот день год назад</h2>
          <p className="mt-1 text-xs text-muted">
            {dateLabel(anniversary)} {anniversary.slice(0, 4)}
          </p>
          {past.map((w) => (
            <div key={w.id} className="mt-3">
              <WorkoutCard workout={w} wodName={name(w)} />
              <button
                aria-label={'Повторить ' + name(w)}
                className="min-h-11 w-full text-sm font-bold text-accent"
                onClick={() => navigate('/log?repeat=' + encodeURIComponent(w.id))}
              >
                Повторить
              </button>
              {!w.parentWorkoutId && past.some((x) => x.parentWorkoutId === w.id) && (
                <button
                  className="w-full text-sm font-bold"
                  onClick={() => navigate('/session?from=' + encodeURIComponent(w.id))}
                >
                  Повторить целиком
                </button>
              )}
            </div>
          ))}
        </section>
      )}
      {latest && (
        <section className="flex flex-col gap-2">
          <h2 className="text-[17px] text-chalk">Последняя тренировка</h2>
          <WorkoutCard workout={latest} wodName={name(latest)} showDate />
          <button
            className="rounded-xl bg-surface py-3 text-[13px] font-semibold text-chalk"
            onClick={() => navigate('/log?repeat=' + encodeURIComponent(latest.id))}
          >
            Повторить комплекс
          </button>
          {!selectedWorkouts.some((w) => w.id === latest.id) && (
            <button
              className="min-h-11 rounded-xl bg-surface text-sm font-bold"
              onClick={() =>
                navigate('/session?from=' + encodeURIComponent(latest.parentWorkoutId ?? latest.id))
              }
            >
              Повторить целиком
            </button>
          )}
        </section>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => navigate('/timer')}
          className="rounded-xl bg-surface py-3 text-[13px] font-semibold text-chalk"
        >
          Таймер
        </button>
        <button
          onClick={() => navigate('/calculator')}
          className="rounded-xl bg-surface py-3 text-[13px] font-semibold text-chalk"
        >
          Калькулятор
        </button>
      </div>
    </main>
  );
}
