import { useNavigate } from 'react-router-dom';
import { IconMenu, IconSearch } from './Icons';

interface HeaderProps {
  title: string;
  onMenu: () => void;
}

export function Header({ title, onMenu }: HeaderProps) {
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between bg-board/95 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+14px)] backdrop-blur">
      <button onClick={onMenu} className="p-1.5 text-chalk" aria-label="Меню">
        <IconMenu size={24} />
      </button>
      <h1 className="text-[15px] font-bold tracking-wide text-chalk">{title}</h1>
      <button onClick={() => navigate('/search')} className="p-1.5 text-chalk" aria-label="Поиск">
        <IconSearch size={22} />
      </button>
    </header>
  );
}
