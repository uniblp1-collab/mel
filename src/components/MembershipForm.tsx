import { useState } from 'react';
import { v4 as uuid } from 'uuid';
import { db } from '../db/db';
import { notifyDataChanged } from '../store/syncStore';
import { todayISO } from '../lib/format';
import type { Membership, MembershipType } from '../types';
import { IconClose } from './Icons';

function addDaysISO(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function MembershipForm({ membership, onClose }: { membership?: Membership; onClose: () => void }) {
  const editing = Boolean(membership);
  const [type, setType] = useState<MembershipType>(membership?.type ?? 'limited');
  const [total, setTotal] = useState(membership ? String(membership.totalSessions) : '8');
  const [startDate, setStartDate] = useState(membership?.startDate ?? todayISO());
  const [expiryDate, setExpiryDate] = useState(membership?.expiryDate ?? addDaysISO(todayISO(), 30));
  const [price, setPrice] = useState(membership?.price != null ? String(membership.price) : '');

  const cost=price.trim()===''?null:Number(price.replace(',','.'));
  const invalid=cost!==null&&(!Number.isFinite(cost)||cost<0);
  async function save() {
    if(invalid)return;
    const m: Membership = {
      id: membership?.id ?? uuid(),
      type,
      totalSessions: type === 'limited' ? Math.max(1, Number(total) || 0) : 0,
      startDate,
      expiryDate,
      price: cost,
      currency: membership?.currency ?? 'RUB',
      linkedGymId: membership?.linkedGymId ?? null,
      updatedAt: new Date().toISOString(),
      deleted: false,
    };
    await db.memberships.put(m); // put — создаёт или обновляет по id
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
          <h3 className="text-[16px] font-bold text-chalk">{editing ? 'Изменить абонемент' : 'Новый абонемент'}</h3>
          <button onClick={onClose} className="text-muted" aria-label="Закрыть">
            <IconClose size={20} />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2">
          {(['limited', 'unlimited'] as MembershipType[]).map((t) => (
            <button
              key={t}
              onClick={() => setType(t)}
              className={`rounded-xl py-3 text-[13px] font-bold ${type === t ? 'bg-accent text-board' : 'bg-board text-muted'}`}
            >
              {t === 'limited' ? 'Лимитный' : 'Безлимит'}
            </button>
          ))}
        </div>

        {type === 'limited' && (
          <div className="mb-4">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Тренировок</span>
            <div className="mt-1.5 flex gap-2">
              {['8', '12'].map((n) => (
                <button
                  key={n}
                  onClick={() => setTotal(n)}
                  className={`rounded-xl px-4 py-2.5 text-[14px] font-bold ${total === n ? 'bg-accent text-board' : 'bg-board text-chalk'}`}
                >
                  {n}
                </button>
              ))}
              <input
                inputMode="numeric"
                value={total}
                onChange={(e) => setTotal(e.target.value.replace(/\D/g, ''))}
                className="tabular w-20 rounded-xl bg-board px-3 py-2.5 text-[14px] font-bold text-chalk outline-none"
              />
            </div>
          </div>
        )}

        <div className="mb-4 grid grid-cols-2 gap-3">
          <label className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Начало</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-w-0 appearance-none rounded-xl bg-board px-3 py-2.5 text-[14px] text-chalk outline-none"
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Окончание</span>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full min-w-0 appearance-none rounded-xl bg-board px-3 py-2.5 text-[14px] text-chalk outline-none"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Цена, ₽ (необязательно)</span>
          <input
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="—"
            className="tabular w-full rounded-xl bg-board px-3.5 py-2.5 text-[15px] font-semibold text-chalk outline-none placeholder:text-muted"
          />
        </label>

        {invalid&&<p role="alert" className="text-sm text-danger">Укажите неотрицательную цену.</p>}
        <button disabled={invalid} onClick={save} className="mt-5 w-full rounded-2xl bg-accent py-3.5 text-[15px] font-extrabold text-board">
          {editing ? 'Сохранить изменения' : 'Сохранить абонемент'}
        </button>
      </div>
    </div>
  );
}
