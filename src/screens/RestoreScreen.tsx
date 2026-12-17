import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db } from '../db/db';
import { SyncSection } from '../components/SyncSection';
import { useSyncStore } from '../store/syncStore';
import { useState } from 'react';
const button = 'min-h-12 w-full rounded-xl bg-accent font-bold text-board';
export function Welcome() {
  const navigate = useNavigate();
  const active = useLiveQuery(
    async () =>
      !!(await db.syncMeta.get('main'))?.welcome &&
      !(await db.workouts.count()) &&
      !(await db.attendances.count()) &&
      !(await db.auth.count()),
  );
  if (!active) return null;
  return (
    <section className="space-y-2 rounded-2xl bg-surface p-4">
      <h2 className="text-xl font-extrabold">Первый запуск</h2>
      <p className="text-sm text-muted">
        Новый журнал начинается с нуля. Если вы сменили телефон, можно вернуть записи по ключу или из JSON.
      </p>
      <button className={button} onClick={() => navigate('/restore')}>
        Перенести журнал
      </button>
      <button
        className="min-h-11 w-full font-bold text-accent"
        onClick={() => void db.syncMeta.update('main', { welcome: false })}
      >
        Начать с нуля
      </button>
    </section>
  );
}
export function RestoreScreen() {
  const navigate = useNavigate();
  const key = useSyncStore((s) => s.key);
  const [done, setDone] = useState(false);
  return (
    <main className="mx-auto max-w-lg space-y-4 px-4 pb-12 pt-[calc(env(safe-area-inset-top)+12px)]">
      <button className="min-h-11 text-sm text-muted" onClick={() => navigate('/')}>
        ‹ На главную
      </button>
      <p className="text-xs font-bold uppercase tracking-widest text-accent">
        Перенос журнала · {done ? 3 : key ? 2 : 1} из 3
      </p>
      <h1 className="text-2xl font-extrabold">
        {done ? 'Журнал восстановлен' : key ? 'Сравните версии' : 'Восстановление на телефоне'}
      </h1>
      {done ? (
        <>
          <p>Проверьте записи в истории. Фотографии из облака не переносятся.</p>
          <button className={button} onClick={() => navigate('/history', { replace: true })}>
            Открыть историю
          </button>
        </>
      ) : (
        <>
          <p className="text-sm text-muted">
            {key
              ? 'Выберите нужную дату, сравните копию с телефоном и подтвердите замену.'
              : 'На прежнем телефоне откройте настройки и покажите ключ восстановления. Введите его здесь. Подключение само по себе не заменит записи.'}
          </p>
          <SyncSection wizard onRestored={() => setDone(true)} />
          {!key && (
            <button className="min-h-11 w-full font-bold text-accent" onClick={() => navigate('/export')}>
              У меня есть файл JSON
            </button>
          )}
        </>
      )}
    </main>
  );
}
