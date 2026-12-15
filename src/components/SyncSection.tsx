import { useState } from 'react';
import { useSyncStore } from '../store/syncStore';
import { isSyncConfigured } from '../lib/sync/config';
import { IconCloudCheck, IconCloudAlert, IconSyncSpin } from './Icons';

function relativeTime(iso: string | null): string {
  if (!iso) return 'ещё не синхронизировано';
  const diffMin = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (diffMin < 1) return 'только что';
  if (diffMin < 60) return `${diffMin} мин назад`;
  const h = Math.round(diffMin / 60);
  if (h < 24) return `${h} ч назад`;
  return `${Math.round(h / 24)} дн назад`;
}

export function SyncSection() {
  const { status, lastSyncedAt, errorText, expiringSoon, beginConnect, disconnect, syncNow } = useSyncStore();
  const [showExplain, setShowExplain] = useState(false);

  const connected = status !== 'disconnected' && status !== 'error';

  return (
    <div className="mb-6">
      <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">Синхронизация</h2>

      {status === 'error' && errorText && <p className="mb-2 text-danger text-sm">{errorText}</p>}
      {!connected && !showExplain && (
        <div className="rounded-xl bg-surface p-4">
          <p className="text-[13px] leading-relaxed text-muted">
            Резервная копия журнала на вашем Google Drive и доступ с других устройств. Без неё записи живут только в
            этом браузере.
          </p>
          <button
            onClick={() => setShowExplain(true)}
            className="mt-3 w-full rounded-xl bg-accent py-3 text-[14px] font-extrabold text-board"
          >
            Подключить Google Drive
          </button>
        </div>
      )}

      {!connected && showExplain && (
        <div className="rounded-xl bg-surface p-4">
          <p className="text-[13px] font-semibold text-chalk">Что получит приложение</p>
          <ul className="mt-2 flex flex-col gap-1.5 text-[13px] leading-relaxed text-muted">
            <li>• Доступ только к файлам, созданным или открытым этим приложением</li>
            <li>• Внутри — один файл журнала 45rep-backup.json</li>
            <li>• Журнал, настройки и уровни сохраняются; фото не входят в копию</li>
          </ul>
          {!isSyncConfigured() && (
            <p className="mt-3 rounded-lg bg-danger/10 p-2 text-[12px] text-danger">
              В этой сборке не задан Google OAuth Client ID. Подключение недоступно — см. docs/user-guide.md.
            </p>
          )}
          <button
            onClick={beginConnect}
            disabled={!isSyncConfigured()}
            className="mt-3 w-full rounded-xl bg-accent py-3 text-[14px] font-extrabold text-board disabled:opacity-50"
          >
            Продолжить в Google
          </button>
          <button onClick={() => setShowExplain(false)} className="mt-2 w-full py-2 text-[13px] font-semibold text-muted">
            Отмена
          </button>
        </div>
      )}

      {connected && (
        <div className="rounded-xl bg-surface p-4">
          <div className="flex items-center gap-2">
            {status === 'syncing' && <IconSyncSpin size={18} className="animate-spin text-muted" />}
            {status === 'error' && <IconCloudAlert size={18} className="text-danger" />}
            {(status === 'synced' || status === 'dirty') && <IconCloudCheck size={18} className="text-accent" />}
            <span className="text-[14px] font-semibold text-chalk">
              {status === 'syncing'
                ? 'Синхронизация…'
                : status === 'error'
                  ? 'Ошибка синхронизации'
                  : status === 'dirty'
                    ? 'Есть несохранённые изменения'
                    : 'Синхронизировано'}
            </span>
          </div>

          {status === 'error' && errorText ? (
            <p className="mt-1.5 text-[12px] text-danger">{errorText}</p>
          ) : (
            <p className="mt-1.5 text-[12px] text-muted">Обновлено {relativeTime(lastSyncedAt)}</p>
          )}

          {expiringSoon && (
            <p className="mt-2 rounded-lg bg-accent/10 p-2 text-[12px] text-accent">
              Доступ к Диску скоро истечёт — переподключитесь, чтобы синхронизация не прервалась.
            </p>
          )}

          <div className="mt-3 flex gap-2">
            <button
              onClick={() => void syncNow()}
              className="flex-1 rounded-xl bg-accent py-2.5 text-[13px] font-extrabold text-board"
            >
              Синхронизировать
            </button>
            <button
              onClick={() => void disconnect()}
              className="flex-1 rounded-xl bg-white/5 py-2.5 text-[13px] font-bold text-chalk"
            >
              Отключить
            </button>
          </div>

          <a
            href="https://myaccount.google.com/connections"
            target="_blank"
            rel="noreferrer"
            className="mt-3 block text-center text-[12px] text-muted underline underline-offset-2"
          >
            Управление доступом в Google
          </a>
        </div>
      )}
    </div>
  );
}
