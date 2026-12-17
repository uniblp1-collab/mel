import { BackupComparison } from './BackupComparison';
import { useNavigate } from 'react-router-dom';
import { BackupPreview } from './BackupPreview';
import { useState } from 'react';
import { useSyncStore } from '../store/syncStore';
import { IconCloudCheck, IconSyncSpin } from './Icons';
export function SyncSection({
  wizard = false,
  onRestored,
}: { wizard?: boolean; onRestored?: () => void } = {}) {
  const navigate = useNavigate();
  const {
    status,
    key,
    versions,
    lastSyncedAt,
    errorText,
    beginConnect,
    connectExisting,
    disconnect,
    syncNow,
    refresh,
    conflict,
    pendingRestore,
  } = useSyncStore();
  const [input, setInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState(false);
  const busy = working || status === 'syncing';
  async function run(fn: () => Promise<void>) {
    setWorking(true);
    setNotice('');
    try {
      await fn();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Ошибка');
    } finally {
      setWorking(false);
    }
  }
  const primary =
    'w-full rounded-xl bg-accent py-3 text-[14px] font-extrabold text-board disabled:opacity-50';
  const secondary =
    'w-full rounded-xl border border-white/15 py-3 text-[13px] font-bold text-chalk disabled:opacity-50';
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-[12px] font-bold uppercase tracking-wide text-muted">
        Резервирование · Cloudflare
      </h2>
      <div className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
        <div className="flex items-center gap-2">
          {status === 'syncing' ? (
            <IconSyncSpin size={20} className="animate-spin text-muted" />
          ) : (
            <IconCloudCheck size={20} className="text-accent" />
          )}
          <strong className="text-chalk">
            {!key
              ? 'Облачные копии'
              : status === 'synced'
                ? 'Копия сохранена'
                : status === 'syncing'
                  ? 'Обработка…'
                  : status === 'error'
                    ? 'Ошибка резервирования'
                    : 'Резервирование подключено'}
          </strong>
        </div>
        <p className="text-[13px] text-muted">
          Журнал и настройки сохраняются в Cloudflare. До 30 последних версий. Фото остаются на устройстве.
          Ключ восстановления даёт полный доступ к копиям — сохраните его в надёжном месте.
        </p>
        {!wizard && (
          <button className={secondary} onClick={() => navigate('/restore')}>
            Мастер переноса журнала
          </button>
        )}
        {pendingRestore && !errorText && (
          <p className="text-sm font-bold text-accent">
            Сначала восстановите выбранную облачную копию. Автозапись приостановлена.
          </p>
        )}
        {conflict && !errorText && (
          <p className="text-sm font-bold text-accent">
            В облаке другая версия. Сравните копии перед сохранением.
          </p>
        )}
        {!wizard && <BackupPreview disabled={busy} />}
        {errorText && <p className="text-[13px] text-danger">{errorText}</p>}
        {notice && (
          <p role="status" className="text-[13px] text-muted">
            {notice}
          </p>
        )}
        {!key ? (
          <>
            {!wizard && (
              <button disabled={busy} className={primary} onClick={() => void run(beginConnect)}>
                Создать облачное хранилище
              </button>
            )}
            <label className="text-[12px] font-bold text-muted">
              Уже есть ключ восстановления
              <input
                className="mt-2 w-full rounded-xl bg-board p-3 text-[16px] text-chalk"
                type="password"
                autoComplete="off"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="64 символа"
              />
            </label>
            <button
              disabled={busy || !input.trim()}
              className={secondary}
              onClick={() =>
                void run(async () => {
                  await connectExisting(input);
                  setInput('');
                })
              }
            >
              Подключить существующие копии
            </button>
          </>
        ) : (
          <>
            <p className="text-[12px] text-muted">
              {lastSyncedAt
                ? 'Последняя копия: ' + new Date(lastSyncedAt).toLocaleString('ru-RU')
                : 'Копий пока нет'}
            </p>
            {!wizard && !conflict && (
              <button disabled={busy} className={primary} onClick={() => void run(() => syncNow())}>
                Создать копию сейчас
              </button>
            )}
            <button className={secondary} onClick={() => setShowKey(!showKey)}>
              {showKey ? 'Скрыть ключ' : 'Показать ключ восстановления'}
            </button>
            {showKey && (
              <>
                <code className="break-all rounded-lg bg-board p-3 text-[13px] text-chalk">{key}</code>
                <button
                  className={secondary}
                  onClick={() =>
                    void run(async () => {
                      await navigator.clipboard.writeText(key);
                      setNotice('Ключ скопирован');
                    })
                  }
                >
                  Скопировать ключ
                </button>
              </>
            )}
            <div className="flex items-center justify-between">
              <strong className="text-[13px] text-chalk">История копий</strong>
              <button disabled={busy} className="text-[12px] text-muted" onClick={() => void run(refresh)}>
                Обновить
              </button>
            </div>
            {versions.map((v) => (
              <div key={v.version} className="border-t border-muted/20 py-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[13px] text-chalk">
                    № {v.version}
                    <p className="text-[11px] text-muted">{new Date(v.created_at).toLocaleString('ru-RU')}</p>
                  </div>
                </div>
                <BackupComparison
                  version={v.version}
                  latest={v.version === versions[0].version}
                  disabled={busy}
                  done={() => {
                    setNotice('Данные восстановлены');
                    onRestored?.();
                  }}
                />
                <BackupPreview version={v.version} disabled={busy} />
              </div>
            ))}
            <button
              disabled={busy}
              className={secondary}
              onClick={() => {
                if (
                  confirm(
                    'Отключить резервирование на этом устройстве? Копии останутся в облаке. Убедитесь, что ключ сохранён.',
                  )
                )
                  void run(disconnect);
              }}
            >
              Отключить
            </button>
          </>
        )}
      </div>
    </section>
  );
}
