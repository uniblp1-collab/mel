import { ProfilePanels } from '../components/ProfilePanels';
import { useSettingsStore } from '../store/settingsStore';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useWorkouts, useAttendances } from '../lib/hooks';
import { athleteYear } from '../lib/athlete';
import { todayISO } from '../lib/format';

const monthNames = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const categories = { strength: 'Сила', metcon: 'Меткон', gymnastics: 'Гимнастика', custom: 'Другое' };
const card = 'rounded-2xl bg-surface p-4';
function change(value: number, previous: number) {
  const delta = value - previous;
  return delta > 0 ? '+' + delta : String(delta);
}
export function AthleteScreen() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const workouts = useWorkouts(),
    attendance = useAttendances();
  const today = todayISO(),
    current = Number(today.slice(0, 4));
  const checkIns = useSettingsStore((s) => s.settings.checkIns);
  const requested = Number(params.get('year'));
  const years = [
    ...new Set([
      current,
      ...(Number.isInteger(requested) && requested >= 1000 && requested <= current ? [requested] : []),
      ...[...workouts, ...attendance, ...(checkIns ?? [])]
        .filter((w) => w.date <= today)
        .map((w) => Number(w.date.slice(0, 4))),
    ]),
  ].sort((a, b) => b - a);
  const year = years.includes(requested) ? requested : current;
  const through = year === current ? today.slice(4) : '-12-31';
  const stats = athleteYear(workouts, attendance, year, through);
  const prior = athleteYear(workouts, attendance, year - 1, through);
  const canCompare = prior.visits > 0 || prior.blocks > 0;
  const max = Math.max(1, ...stats.months);
  const available = year === current ? Number(today.slice(5, 7)) : 12;
  const hasData = stats.visits > 0 || stats.blocks > 0;
  return (
    <main className="mx-auto max-w-lg space-y-4 px-4 pt-[calc(env(safe-area-inset-top)+8px)]">
      <button
        className="min-h-11 text-sm font-bold text-accent"
        onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/stats'))}
      >
        ← Аналитика
      </button>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">Профиль атлета</h1>
        <select
          aria-label="Год отчёта"
          className="min-h-11 rounded-xl bg-surface px-3 font-bold"
          value={year}
          onChange={(e) => setParams({ year: e.target.value }, { replace: true })}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
      <ProfilePanels workouts={workouts} attendance={attendance} year={year} />
      <section className={card}>
        <div className="flex items-end justify-between gap-2">
          <div>
            <p className="text-sm text-muted">Посещения</p>
            <strong className="tabular text-5xl text-accent">{stats.visits}</strong>
          </div>
          <div className="text-right text-sm">
            <p>Активных дней · {stats.days}</p>
            <p>
              Месяцев с занятиями · {stats.months.filter(Boolean).length}/{available}
            </p>
          </div>
        </div>
        <p className="mt-2 text-sm text-muted">
          {canCompare
            ? change(stats.visits, prior.visits) + ' к тому же периоду ' + (year - 1) + ' года'
            : 'Нет данных за тот же период ' + (year - 1) + ' года'}
        </p>
        <div className="mt-4 grid grid-cols-6 gap-x-1 gap-y-3">
          {stats.months.map((n, i) => (
            <button
              key={i}
              disabled={i >= available}
              className="flex min-w-0 flex-col items-center rounded-lg bg-board py-2 text-xs disabled:opacity-40"
              aria-label={monthNames[i] + ' · ' + n}
              onClick={() => navigate('/stats?month=' + year + '-' + String(i + 1).padStart(2, '0'))}
            >
              <span className="tabular font-bold">{i >= available ? '—' : n}</span>
              <span className="my-1 flex h-12 w-3 items-end rounded bg-surface-2">
                <span
                  className="w-full rounded bg-accent"
                  style={{ height: n ? Math.max(5, (100 * n) / max) + '%' : '0' }}
                />
              </span>
              <span className="text-muted">{monthNames[i]}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">
          Нажмите месяц, чтобы открыть календарь. Одно занятие с несколькими блоками даёт одно посещение.
          Учтены и отметки без WOD.
        </p>
      </section>
      {!hasData ? (
        <section className={card}>
          <p>За этот период записей пока нет.</p>
          <button className="min-h-11 font-bold text-accent" onClick={() => navigate('/log')}>
            Записать тренировку →
          </button>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3">
            <button className={card + ' text-left'} onClick={() => navigate('/records')}>
              <span className="text-xs text-muted">Улучшения →</span>
              <strong className="block text-2xl">{stats.records}</strong>
            </button>
            <button className={card + ' text-left'} onClick={() => navigate('/strength')}>
              <span className="text-xs text-muted">Тоннаж →</span>
              <strong className="block break-words text-xl">
                {stats.volume == null
                  ? '—'
                  : stats.volume.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' кг'}
              </strong>
            </button>
          </section>
          <section className={card}>
            <h2 className="font-bold">Состав тренировок · {stats.blocks} бл.</h2>
            {(Object.keys(categories) as (keyof typeof categories)[]).map((k) => (
              <div className="mt-3" key={k}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{categories[k]}</span>
                  <strong>
                    {stats.tracks[k]}
                    {canCompare && (
                      <span className="ml-2 text-xs text-muted">
                        ({change(stats.tracks[k], prior.tracks[k])})
                      </span>
                    )}
                  </strong>
                </div>
                <div className="h-2 rounded-full bg-surface-2">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: (100 * stats.tracks[k]) / Math.max(1, stats.blocks) + '%' }}
                  />
                </div>
              </div>
            ))}
            <p className="mt-3 text-xs text-muted">
              Силовые блоки определяются по формату Strength, остальные по треку.{' '}
              {canCompare ? 'В скобках изменение к тому же периоду прошлого года.' : ''}
            </p>
          </section>
          <section className={card}>
            <h2 className="font-bold">Средняя нагрузка по RPE</h2>
            <strong className="tabular text-2xl">
              {stats.rpe == null ? 'Нет оценок' : stats.rpe.toFixed(1) + ' / 10'}
            </strong>
            <p className="text-sm text-muted">
              Оценено блоков · {stats.ratings} из {stats.blocks}
            </p>
          </section>
          <p className="text-xs text-muted">
            В показателях блоков учитываются все записи года по {through.slice(4)}.{through.slice(1, 3)},
            включая занятия без зачёта. Улучшения исключают первые результаты. Тоннаж считается по весу и
            повторениям каждого выполненного подхода. Пропущенные оценки не заменяются нулём.
          </p>
        </>
      )}
    </main>
  );
}
