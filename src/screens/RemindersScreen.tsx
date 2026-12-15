import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { v4 as uuid } from 'uuid';
import { db } from '../db/db';
import { notifyDataChanged } from '../store/syncStore';
import { useReminders } from '../lib/hooks';
import { formatDate, todayISO } from '../lib/format';
import { addToCalendar } from '../lib/ics';
import { EmptyState } from '../components/EmptyState';
import { IconChevronLeft, IconPlus, IconClose, IconTrash, IconDownload } from '../components/Icons';
import type { Reminder, ReminderType } from '../types';

const TYPE_LABEL: Record<ReminderType, string> = {
  payment: 'Оплата',
  event: 'Событие',
  custom: 'Своё',
};

const RECURRENCE_OPTIONS = [
  { value: '', label: 'Разово' },
  { value: 'FREQ=MONTHLY', label: 'Ежемесячно' },
  { value: 'FREQ=MONTHLY;INTERVAL=3', label: 'Ежеквартально' },
  { value: 'FREQ=YEARLY', label: 'Ежегодно' },
];

const TITLE_PLACEHOLDERS: Record<ReminderType, string> = {
  payment: 'Напр. Оплата абонемента',
  event: 'Напр. «1000 тонн»',
  custom: 'Напр. Замер состава тела',
};

export function RemindersScreen() {
  const navigate = useNavigate();
  const reminders = useReminders();
  const [formOpen, setFormOpen] = useState(false);

  async function remove(id: string) {
    const r = await db.reminders.get(id);
    if (!r) return;
    await db.reminders.put({ ...r, deleted: true, updatedAt: new Date().toISOString() });
    notifyDataChanged();
  }

  return (
    <div className="px-4 pb-8 pt-[calc(env(safe-area-inset-top)+14px)]">
      <button onClick={() => {if(window.history.state?.idx>0)navigate(-1);else navigate('/');}} className="screen-back mb-3 flex items-center gap-1 text-[13px] font-semibold text-muted">
        <IconChevronLeft size={16} />
        Назад
      </button>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-[22px] font-extrabold text-chalk">Напоминания</h1>
        <button onClick={() => setFormOpen(true)} className="rounded-full bg-accent p-2 text-board" aria-label="Добавить">
          <IconPlus size={18} strokeWidth={2.6} />
        </button>
      </div>
      <p className="mb-4 text-[12px] leading-relaxed text-muted">
        Напоминание уходит в календарь телефона файлом .ics — ОС сама покажет его в нужный день. Оплата абонемента,
        Murph, Fight Gone Bad, даты Open — всё сюда.
      </p>

      {(reminders?.length ?? 0) === 0 ? (
        <EmptyState
          title="Напоминаний нет"
          description="Добавьте оплату абонемента или дату комплекса — отправим в календарь телефона."
          action={
            <button
              onClick={() => setFormOpen(true)}
              className="mt-1 flex items-center gap-1.5 rounded-full bg-accent px-5 py-2.5 text-[14px] font-bold text-board"
            >
              <IconPlus size={16} strokeWidth={2.6} />
              Добавить
            </button>
          }
        />
      ) : (
        <div className="flex flex-col gap-2">
          {(reminders ?? []).map((r) => (
            <div key={r.id} className="rounded-2xl bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-white/8 px-2 py-0.5 text-[10px] font-bold uppercase text-muted">
                      {TYPE_LABEL[r.type]}
                    </span>
                    <span className="truncate text-[15px] font-semibold text-chalk">{r.title}</span>
                  </div>
                  <p className="mt-1 text-[12px] text-muted">
                    {formatDate(r.date)}
                    {r.recurrence && ' · повтор'}
                    {r.amount != null && ` · ${r.amount} ${r.currency ?? 'RUB'}`}
                    {` · за ${r.notifyDaysBefore} дн`}
                  </p>
                </div>
                <button onClick={() => remove(r.id)} className="shrink-0 p-1 text-muted" aria-label="Удалить">
                  <IconTrash size={16} />
                </button>
              </div>
              <button
                onClick={() => void addToCalendar(r)}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent py-2.5 text-[13px] font-extrabold text-board"
              >
                <IconDownload size={16} />
                Добавить в календарь
              </button>
            </div>
          ))}
        </div>
      )}

      {formOpen && <ReminderForm onClose={() => setFormOpen(false)} />}
    </div>
  );
}

function ReminderForm({ onClose }: { onClose: () => void }) {
  const [type, setType] = useState<ReminderType>('payment');
  const [title, setTitle] = useState(''); // пусто — пример живёт в placeholder
  const [date, setDate] = useState(todayISO());
  const [recurrence, setRecurrence] = useState('FREQ=MONTHLY');
  const [amount, setAmount] = useState('');
  const [notifyDaysBefore, setNotifyDaysBefore] = useState('3');
  const [notes, setNotes] = useState('');

  async function save() {
    const r: Reminder = {
      id: uuid(),
      type,
      title: title.trim() || TYPE_LABEL[type],
      date,
      recurrence: recurrence || null,
      amount: amount.trim() === '' ? null : Number(amount.replace(',', '.')),
      currency: 'RUB',
      notifyDaysBefore: Math.max(0, Number(notifyDaysBefore) || 0),
      notes,
      linkedGymId: null,
      updatedAt: new Date().toISOString(),
      deleted: false,
    };
    await db.reminders.add(r);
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
          <h3 className="text-[16px] font-bold text-chalk">Новое напоминание</h3>
          <button onClick={onClose} className="text-muted" aria-label="Закрыть">
            <IconClose size={20} />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-2">
          {(['payment', 'event', 'custom'] as ReminderType[]).map((t) => (
            <button
              key={t}
              onClick={() => setType(t)}
              className={`rounded-xl py-2.5 text-[13px] font-bold ${type === t ? 'bg-accent text-board' : 'bg-board text-muted'}`}
            >
              {TYPE_LABEL[t]}
            </button>
          ))}
        </div>

        <label className="mb-3 flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Название</span>
          <input
            autoFocus
            value={title}
            placeholder={TITLE_PLACEHOLDERS[type]}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl bg-board px-3.5 py-2.5 text-[15px] font-semibold text-chalk outline-none placeholder:text-muted"
          />
        </label>

        <div className="mb-3 grid grid-cols-2 gap-3">
          <label className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Дата</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-w-0 appearance-none rounded-xl bg-board px-3 py-2.5 text-[14px] text-chalk outline-none"
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">За сколько дней</span>
            <input
              inputMode="numeric"
              value={notifyDaysBefore}
              onChange={(e) => setNotifyDaysBefore(e.target.value.replace(/\D/g, ''))}
              className="tabular w-full min-w-0 rounded-xl bg-board px-3 py-2.5 text-[14px] font-bold text-chalk outline-none"
            />
          </label>
        </div>

        <label className="mb-3 flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Повтор</span>
          <select
            value={recurrence}
            onChange={(e) => setRecurrence(e.target.value)}
            className="w-full rounded-xl bg-board px-3 py-2.5 text-[14px] text-chalk outline-none"
          >
            {RECURRENCE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        {type === 'payment' && (
          <label className="mb-3 flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Сумма, ₽ (необязательно)</span>
            <input
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="—"
              className="tabular w-full rounded-xl bg-board px-3.5 py-2.5 text-[15px] font-semibold text-chalk outline-none placeholder:text-muted"
            />
          </label>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Заметка</span>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="необязательно"
            className="w-full rounded-xl bg-board px-3.5 py-2.5 text-[14px] text-chalk outline-none placeholder:text-muted"
          />
        </label>

        <button onClick={save} className="mt-5 w-full rounded-2xl bg-accent py-3.5 text-[15px] font-extrabold text-board">
          Сохранить
        </button>
      </div>
    </div>
  );
}
