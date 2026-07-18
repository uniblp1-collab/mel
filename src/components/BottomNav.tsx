import { NavLink } from 'react-router-dom';
import { IconBoard, IconHistory, IconTrophy, IconStats, IconPlus } from './Icons';

const items = [
  { to: '/', label: 'Доска', icon: IconBoard },
  { to: '/history', label: 'История', icon: IconHistory },
  { to: '/log', label: '', icon: IconPlus, central: true },
  { to: '/records', label: 'Рекорды', icon: IconTrophy },
  { to: '/stats', label: 'Статистика', icon: IconStats },
];

export function BottomNav() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/8 bg-board/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-lg items-center justify-between px-2">
        {items.map(({ to, label, icon: Icon, central }) =>
          central ? (
            <NavLink
              key={to}
              to={to}
              className="relative -top-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-board shadow-lg shadow-accent/20 active:scale-95 transition-transform"
              aria-label="Записать результат"
            >
              <Icon size={26} strokeWidth={2.4} />
            </NavLink>
          ) : (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex min-w-[56px] flex-col items-center gap-1 py-2 text-[11px] font-semibold tracking-wide ${
                  isActive ? 'text-chalk' : 'text-muted'
                }`
              }
            >
              <Icon size={22} />
              {label}
            </NavLink>
          ),
        )}
      </div>
    </nav>
  );
}
