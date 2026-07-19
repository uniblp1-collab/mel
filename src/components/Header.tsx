import { useNavigate } from 'react-router-dom';
import { IconMenu, IconSearch, IconCloudCheck, IconCloudAlert, IconSyncSpin } from './Icons';
import { useSyncStore } from '../store/syncStore';

interface HeaderProps {
  title: string;
  onMenu: () => void;
}

function SyncIndicator() {
  const navigate = useNavigate();
  const status = useSyncStore((s) => s.status);
  const syncNow = useSyncStore((s) => s.syncNow);

  if (status === 'disconnected') return null; // индикатор скрыт до подключения (SR-24)

  const common = 'flex h-8 w-8 items-center justify-center rounded-full';
  if (status === 'syncing') {
    return (
      <span className={`${common} text-muted`} aria-label="Синхронизация">
        <IconSyncSpin size={18} className="animate-spin" />
      </span>
    );
  }
  if (status === 'error') {
    return (
      <button onClick={() => navigate('/settings')} className={`${common} text-danger`} aria-label="Ошибка синхронизации">
        <IconCloudAlert size={19} />
      </button>
    );
  }
  if (status === 'dirty') {
    return (
      <button
        onClick={() => void syncNow()}
        className={`${common} text-accent`}
        aria-label="Есть несохранённые изменения"
      >
        <span className="h-2.5 w-2.5 rounded-full bg-accent" />
      </button>
    );
  }
  // synced
  return (
    <button onClick={() => navigate('/settings')} className={`${common} text-accent`} aria-label="Синхронизировано">
      <IconCloudCheck size={19} />
    </button>
  );
}

export function Header({ title, onMenu }: HeaderProps) {
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between bg-board/95 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+14px)] backdrop-blur">
      <button onClick={onMenu} className="p-1.5 text-chalk" aria-label="Меню">
        <IconMenu size={24} />
      </button>
      <h1 className="text-[15px] font-bold tracking-wide text-chalk">{title}</h1>
      <div className="flex items-center gap-0.5">
        <SyncIndicator />
        <button onClick={() => navigate('/search')} className="p-1.5 text-chalk" aria-label="Поиск">
          <IconSearch size={22} />
        </button>
      </div>
    </header>
  );
}
