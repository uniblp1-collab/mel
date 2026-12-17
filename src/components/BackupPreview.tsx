import { useState } from 'react';
import { buildExportPayload, downloadFile, type ExportPayload } from '../lib/exportImport';
import { validateBackup } from '../lib/validateBackup';
import { readBackup } from '../lib/sync/cloudBackup';
import { useSyncStore } from '../store/syncStore';

function describe(payload: ExportPayload) {
  validateBackup(payload);
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json).length;
  const active = (list?: { deleted?: boolean }[]) => list?.filter((x) => !x.deleted).length ?? 0;
  const settings = payload.settings;
  const counts = [
    ['Блоки тренировок', active(payload.workouts)],
    ['Посещения без WOD', active(payload.attendances)],
    ['Абонементы', active(payload.memberships)],
    ['Силовые максимумы', active(payload.oneRepMaxes)],
    ['Замеры веса', active(payload.bodyWeights)],
    ['Напоминания', active(payload.reminders)],
    ['Комплексы', active(payload.wods)],
    ['Движения', payload.movements.length],
    ['Шаблоны', settings?.sessionTemplates?.length ?? 0],
    ['Навыки', settings?.athleteSkills?.length ?? 0],
    ['Самочувствие', settings?.checkIns?.length ?? 0],
    ['Замеры таймера', settings?.timerHistory?.length ?? 0],
    ['Последовательности', settings?.sequences?.length ?? 0],
  ] as const;
  return { json, bytes, counts };
}
export function BackupPreview({ version, disabled }: { version?: number; disabled: boolean }) {
  const [info, setInfo] = useState<ReturnType<typeof describe>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function preview() {
    setBusy(true);
    setError('');
    setInfo(undefined);
    try {
      if (!version) {
        setInfo(describe(await buildExportPayload()));
        return;
      }
      const key = useSyncStore.getState().key;
      if (!key) return;
      const record = await readBackup(key, version);
      if (useSyncStore.getState().key !== key) return;
      if (record.version !== version) throw new Error('Номер версии не совпадает.');
      setInfo(describe(record.payload as ExportPayload));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось прочитать копию.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="text-sm">
      <button
        className="min-h-11 text-left font-bold text-accent"
        disabled={busy || disabled}
        aria-expanded={!!info}
        onClick={() => (info ? setInfo(undefined) : void preview())}
      >
        {busy
          ? 'Проверка…'
          : info
            ? 'Скрыть состав'
            : version
              ? 'Состав и размер № ' + version
              : 'Состав и размер локальной копии'}
      </button>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      {info && (
        <div className="space-y-3 rounded-xl bg-board p-3">
          <strong className="tabular">{info.bytes.toLocaleString('ru-RU')} байт · JSON</strong>
          <progress
            className="block h-2 w-full accent-accent"
            aria-label="Объём копии"
            max={750000}
            value={info.bytes}
          />
          <p className="text-xs text-muted">
            {info.bytes > 750000
              ? 'Превышен лимит 750 КБ. Сохраните файл вручную.'
              : 'Лимит облака 750 КБ. Размер на момент проверки.'}
          </p>
          <dl>
            {info.counts.map(([label, count]) => (
              <div key={label} className="flex justify-between gap-2 py-0.5">
                <dt>{label}</dt>
                <dd className="tabular font-bold">{count}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-muted">
            Показаны неудалённые записи. В файл также входят настройки и уровень. Фото, черновики и ключ
            восстановления остаются на устройстве.
          </p>
          <button
            className="min-h-11 w-full rounded-xl bg-accent px-2 font-bold text-board"
            disabled={disabled}
            onClick={() =>
              downloadFile(
                '45rep-' + (version ? 'v' + version : 'local') + '.json',
                info.json,
                'application/json',
              )
            }
          >
            {version ? 'Скачать JSON № ' + version : 'Скачать локальный JSON'}
          </button>
        </div>
      )}
    </div>
  );
}
