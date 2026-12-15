import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSettingsStore } from '../store/settingsStore';
import { notifyDataChanged } from '../store/syncStore';
import { exportCSV, exportJSON, importJSON } from '../lib/exportImport';
import { IconChevronLeft, IconDownload, IconUpload } from '../components/Icons';

export function ExportScreen() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleImport(file: File) {
    if (!confirm('Импорт заменит все текущие данные приложения. Продолжить?')) return;
    setBusy(true);
    try {
      await importJSON(file);
      await useSettingsStore.getState().load();
      notifyDataChanged();
      setStatus('Импорт завершён успешно.');
    } catch (e) {
      setStatus(e instanceof Error ? `Ошибка: ${e.message}` : 'Не удалось импортировать файл');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 pb-8 pt-[calc(env(safe-area-inset-top)+14px)]">
      <button onClick={() => {if(window.history.state?.idx>0)navigate(-1);else navigate('/');}} className="screen-back mb-3 flex items-center gap-1 text-[13px] font-semibold text-muted">
        <IconChevronLeft size={16} />
        Назад
      </button>
      <h1 className="mb-2 text-[22px] font-extrabold text-chalk">Экспорт и импорт</h1>
      <p className="mb-6 text-[13px] leading-relaxed text-muted">
        JSON — независимая копия журнала и настроек. Фотографии не входят в экспорт. Храните файл отдельно от устройства.
      </p>

      <div className="flex flex-col gap-2.5">
        <button
          disabled={busy}
          onClick={() => exportJSON()}
          className="flex items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-[14px] font-extrabold text-board disabled:opacity-60"
        >
          <IconDownload size={18} />
          Экспорт в JSON
        </button>
        <button
          disabled={busy}
          onClick={() => exportCSV()}
          className="flex items-center justify-center gap-2 rounded-xl bg-surface py-3.5 text-[14px] font-bold text-chalk disabled:opacity-60"
        >
          <IconDownload size={18} />
          Экспорт в CSV
        </button>
        <button
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="flex items-center justify-center gap-2 rounded-xl border border-white/15 py-3.5 text-[14px] font-bold text-chalk disabled:opacity-60"
        >
          <IconUpload size={18} />
          Импорт из JSON
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleImport(f);
            e.target.value = '';
          }}
        />
      </div>

      {status && <p className="mt-4 text-[13px] text-muted">{status}</p>}
    </div>
  );
}
