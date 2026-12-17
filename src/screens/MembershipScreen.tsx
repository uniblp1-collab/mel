import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { v4 as uuid } from 'uuid';
import { db } from '../db/db';
import { notifyDataChanged } from '../store/syncStore';
import { useMemberships, useAttendances, useWorkouts, useLevelConfig } from '../lib/hooks';
import { activeMemberships, membershipStats, totalCountableTrainings, levelProgress } from '../lib/membership';
import { formatDate, todayISO } from '../lib/format';
import { MembershipForm } from '../components/MembershipForm';
import { LadderEditor } from '../components/LadderEditor';
import { EmptyState } from '../components/EmptyState';
import { IconChevronLeft, IconPlus } from '../components/Icons';
import type { Membership } from '../types';

const SESSION_THRESHOLD = 2;
const DAY_THRESHOLD = 3;

function Ring({ used, total }: { used: number; total: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const pct = total > 0 ? Math.min(1, used / total) : 0;
  return (
    <svg width="86" height="86" viewBox="0 0 86 86" className="shrink-0">
      <circle cx="43" cy="43" r={r} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="7" />
      <circle
        cx="43"
        cy="43"
        r={r}
        fill="none"
        stroke="#c6ff3d"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        transform="rotate(-90 43 43)"
      />
      <text x="43" y="40" textAnchor="middle" className="tabular" fontSize="18" fontWeight="800" fill="#fff">
        {used}
      </text>
      <text x="43" y="56" textAnchor="middle" fontSize="11" fill="#7b8196">
        из {total}
      </text>
    </svg>
  );
}

export function MembershipScreen() {
  const navigate = useNavigate();
  const memberships = useMemberships();
  const attendances = useAttendances();
  const workouts = useWorkouts();
  const levelConfig = useLevelConfig();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Membership | null>(null);
  const [ladderOpen, setLadderOpen] = useState(false);

  const active = useMemo(() => activeMemberships(memberships ?? [])[0] ?? null, [memberships]);
  const stats = useMemo(
    () =>
      active
        ? membershipStats(active, workouts ?? [], attendances ?? [], {
            sessionThreshold: SESSION_THRESHOLD,
            dayThreshold: DAY_THRESHOLD,
          })
        : null,
    [active, workouts, attendances],
  );

  const countable = useMemo(
    () => totalCountableTrainings(workouts ?? [], attendances ?? []),
    [workouts, attendances],
  );
  const level = useMemo(() => (levelConfig ? levelProgress(levelConfig, countable) : null), [levelConfig, countable]);

  async function deleteMembership(m: Membership) {
    if (!confirm('Удалить абонемент? Тренировки останутся, но отвяжутся от него.')) return;
    const now = new Date().toISOString();
    // Отвязываем логи (membershipId = null), сами записи не удаляем.
    await db.workouts.where('membershipId').equals(m.id).modify({ membershipId: null, updatedAt: now });
    await db.attendances.where('membershipId').equals(m.id).modify({ membershipId: null, updatedAt: now });
    // Мягкое удаление абонемента (для синхронизации).
    await db.memberships.put({ ...m, deleted: true, updatedAt: now });
    notifyDataChanged();
  }

  async function markAttendance() {
    await db.attendances.add({
      id: uuid(),
      date: todayISO(),
      membershipId: active?.id ?? null,
      note: '',
      updatedAt: new Date().toISOString(),
      deleted: false,
    });
    notifyDataChanged();
  }

  return (
    <div className="px-4 pb-8 pt-[calc(env(safe-area-inset-top)+14px)]">
      <button onClick={() => {if(window.history.state?.idx>0)navigate(-1);else navigate('/');}} className="screen-back mb-3 flex items-center gap-1 text-[13px] font-semibold text-muted">
        <IconChevronLeft size={16} />
        Назад
      </button>
      <h1 className="mb-4 text-[22px] font-extrabold text-chalk">Абонемент</h1>

      {/* Карточка абонемента */}
      {!active ? (
        <EmptyState
          title="Нет активного абонемента"
          description="Добавьте абонемент, чтобы считать остаток тренировок и срок."
          action={
            <button
              onClick={() => setFormOpen(true)}
              className="mt-1 flex items-center gap-1.5 rounded-full bg-accent px-5 py-2.5 text-[14px] font-bold text-board"
            >
              <IconPlus size={16} strokeWidth={2.6} />
              Добавить абонемент
            </button>
          }
        />
      ) : (
        <div className="rounded-2xl bg-surface p-4">
          <div className="flex items-center gap-4">
            {active.type === 'limited' ? (
              <Ring used={stats!.sessionsUsed} total={active.totalSessions} />
            ) : (
              <div className="flex h-[86px] w-[86px] shrink-0 items-center justify-center rounded-full bg-accent/10 text-[13px] font-bold text-accent">
                Безлимит
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className={`text-[14px] font-semibold ${stats!.daysLeft <= DAY_THRESHOLD ? 'text-danger' : 'text-chalk'}`}>
                {stats!.daysLeft >= 0 ? `Сгорает через ${stats!.daysLeft} дн` : 'Срок истёк'}
              </p>
              <p className="mt-0.5 text-[12px] text-muted">
                до {formatDate(active.expiryDate)}
                {active.type === 'limited' &&
                  stats!.sessionsLeft != null &&
                  (stats!.sessionsLeft < 0 ? ' · перебор' : ` · осталось ${stats!.sessionsLeft}`)}
              </p>
            </div>
          </div>

          {active.price!=null&&Number.isFinite(active.price)&&active.price>=0&&<div className="mt-3 text-sm text-muted">
            {stats!.sessionsUsed>0&&<p>За посещение · {(active.price/stats!.sessionsUsed).toLocaleString('ru-RU',{maximumFractionDigits:2})} {active.currency||'RUB'}</p>}
            {active.type==='limited'&&active.totalSessions>0&&<p>По тарифу · {(active.price/active.totalSessions).toLocaleString('ru-RU',{maximumFractionDigits:2})} {active.currency||'RUB'}</p>}
          </div>}
          {stats!.needsRenewal && (
            <div className="mt-3 rounded-xl bg-accent/10 p-3">
              <p className="text-[13px] font-semibold text-accent">Пора продлить абонемент</p>
              <button
                onClick={() => navigate('/reminders')}
                className="mt-2 w-full rounded-xl bg-accent py-2.5 text-[13px] font-extrabold text-board"
              >
                Добавить оплату в календарь телефона
              </button>
            </div>
          )}

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              onClick={() => setEditing(active)}
              className="rounded-xl bg-white/5 py-2.5 text-[13px] font-bold text-chalk"
            >
              Изменить
            </button>
            <button
              onClick={() => deleteMembership(active)}
              className="rounded-xl bg-white/5 py-2.5 text-[13px] font-bold text-danger"
            >
              Удалить
            </button>
          </div>
          <button
            onClick={() => setFormOpen(true)}
            className="mt-2 w-full rounded-xl bg-white/5 py-2.5 text-[13px] font-bold text-chalk"
          >
            Продлить / новый абонемент
          </button>
        </div>
      )}

      <button
        onClick={markAttendance}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/15 py-3 text-[14px] font-semibold text-chalk"
      >
        <IconPlus size={16} />
        Отметить посещение без WOD
      </button>

      {/* Карточка уровня */}
      <h2 className="mb-2 mt-8 text-[13px] font-semibold uppercase tracking-wide text-muted">Уровень</h2>
      {level && (
        <div className="rounded-2xl bg-surface p-4">
          <div className="flex items-center gap-3">
            <span className="text-[36px] leading-none">{level.current?.icon ?? '🏋️'}</span>
            <div className="min-w-0">
              <p className="text-[18px] font-extrabold text-chalk">{level.current?.name ?? 'Старт'}</p>
              <p className="tabular text-[12px] text-muted">Посещений для уровня: {level.currentCount}</p><p className="text-[12px] text-muted">{levelConfig?.baselineCount??0} до 45REP · {countable} в 45REP</p>
            </div>
          </div>

          {level.next ? (
            <>
              <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(level.progress * 100)}%` }} />
              </div>
              <div className="mt-1.5 flex justify-between text-[11px] text-muted">
                <span>
                  {level.current?.icon} {level.current?.name} · {level.current?.threshold ?? 0}
                </span>
                <span>
                  {level.next.icon} {level.next.name} · {level.next.threshold}
                </span>
              </div>
              <p className="mt-2 text-[13px] font-semibold text-chalk">
                Осталось {level.toNext} {pluralWorkouts(level.toNext)} до «{level.next.name}»
              </p>
            </>
          ) : (
            <p className="mt-3 text-[13px] text-muted">Вершина лестницы достигнута 🎉</p>
          )}

          <button
            onClick={() => setLadderOpen(true)}
            className="mt-3 w-full rounded-xl bg-white/5 py-2.5 text-[13px] font-bold text-chalk"
          >
            Настроить лестницу и сверку
          </button>
        </div>
      )}

      <button
        onClick={() => navigate('/reminders')}
        className="mt-6 w-full rounded-xl bg-surface py-3.5 text-[14px] font-bold text-chalk"
      >
        Напоминания и события
      </button>

      {formOpen && <MembershipForm onClose={() => setFormOpen(false)} />}
      {editing && <MembershipForm membership={editing} onClose={() => setEditing(null)} />}
      {ladderOpen && levelConfig && <LadderEditor config={levelConfig} onClose={() => setLadderOpen(false)} />}
    </div>
  );
}

function pluralWorkouts(n: number): string {
  const abs = Math.abs(n) % 100;
  const d = abs % 10;
  if (abs > 10 && abs < 20) return 'тренировок';
  if (d === 1) return 'тренировку';
  if (d >= 2 && d <= 4) return 'тренировки';
  return 'тренировок';
}
