import { NavLink } from 'react-router-dom';
import { IconClose, IconPercent, IconBook, IconScale, IconSettings, IconTimer, IconTrophy, IconBoard } from './Icons';
import { MelWordmark } from './Logo';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
}

// Экспорт данных доступен из Настроек — в меню не дублируем.
const items = [
  { to: '/membership', label: 'Абонемент и уровень', icon: IconTrophy },
  { to: '/calendar', label: 'Календарь', icon: IconBoard },
  { to: '/timer', label: 'Таймер', icon: IconTimer },
  { to: '/calculator', label: 'Калькулятор процентов', icon: IconPercent },
  { to: '/movements', label: 'Библиотека движений', icon: IconBook },
  { to: '/bodyweight', label: 'Вес тела', icon: IconScale },
  { to: '/settings', label: 'Настройки', icon: IconSettings },
];

export function Drawer({ open, onClose }: DrawerProps) {
  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-black/60 transition-opacity ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onClose}
      />
      <aside
        className={`fixed left-0 top-0 z-50 h-full w-72 max-w-[80%] bg-surface transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 pb-4 pt-[calc(env(safe-area-inset-top)+18px)]">
          <MelWordmark className="h-7 w-auto" />
          <button onClick={onClose} className="p-1 text-chalk" aria-label="Закрыть меню">
            <IconClose size={22} />
          </button>
        </div>
        <nav className="flex flex-col gap-1 px-2 py-2">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-semibold transition-colors ${
                  isActive
                    ? 'bg-accent/10 text-accent [filter:drop-shadow(0_0_6px_rgba(198,255,61,0.55))]'
                    : 'text-chalk'
                }`
              }
            >
              <Icon size={20} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}
