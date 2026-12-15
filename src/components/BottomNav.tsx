import { NavLink } from 'react-router-dom';
import { IconBoard, IconHistory, IconTrophy, IconStats, IconPlus } from './Icons';

const items = [
  { to: '/', label: 'Сегодня', icon: IconBoard },
  { to: '/history', label: 'История', icon: IconHistory },
  { to: '/log', label: '', icon: IconPlus, central: true },
  { to: '/records', label: 'Рекорды', icon: IconTrophy },
  { to: '/stats', label: 'Аналитика', icon: IconStats },
];

export function BottomNav() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/8 bg-board/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-2">
        {items.map(({ to, label, icon: Icon, central }) =>
          central ? (
            <NavLink
              key={to}
              to={to}
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-board active:scale-95 transition-transform"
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
                `flex min-w-0 flex-col items-center gap-1 py-3 text-[10px] font-semibold tracking-tight ${
                  isActive ? 'text-accent' : 'text-muted'
                }`
              }
            >
              <Icon size={21} />
              {label}
            </NavLink>
          ),
        )}
      </div>
    </nav>
  );
}
