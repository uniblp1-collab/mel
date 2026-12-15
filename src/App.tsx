import { useEffect, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { initDatabase } from './db/init';
import { useSettingsStore } from './store/settingsStore';
import { useSyncStore } from './store/syncStore';
import { Header } from './components/Header';
import { Drawer } from './components/Drawer';
import { BottomNav } from './components/BottomNav';
import { BoardScreen } from './screens/BoardScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { LogScreen } from './screens/LogScreen';
import { RecordsScreen } from './screens/RecordsScreen';
import { StatsScreen } from './screens/StatsScreen';
import { WodDetailScreen } from './screens/WodDetailScreen';
import { PRCelebrationScreen } from './screens/PRCelebrationScreen';
import { CalculatorScreen } from './screens/CalculatorScreen';
import { TimerScreen } from './screens/TimerScreen';
import { MembershipScreen } from './screens/MembershipScreen';
import { RemindersScreen } from './screens/RemindersScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { MovementsScreen } from './screens/MovementsScreen';
import { BodyWeightScreen } from './screens/BodyWeightScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { ExportScreen } from './screens/ExportScreen';
import { SearchScreen } from './screens/SearchScreen';

const TITLES: Record<string, string> = {
  '/': 'Сегодня',
  '/history': 'История',
  '/records': 'Рекорды',
  '/stats': 'Аналитика',
};

function ScreenLayout({ onMenu }: { onMenu: () => void }) {
  const location = useLocation();
  const title = TITLES[location.pathname] ?? '45REP';
  const showChrome = Object.keys(TITLES).includes(location.pathname);

  return (
    <div className="mx-auto min-h-screen max-w-lg pb-24">
      {showChrome && <Header title={title} onMenu={onMenu} />}
      <Routes>
        <Route path="/" element={<BoardScreen />} />
        <Route path="/history" element={<HistoryScreen />} />
        <Route path="/records" element={<RecordsScreen />} />
        <Route path="/stats" element={<StatsScreen />} />
        <Route path="/log" element={<LogScreen />} />
        <Route path="/entry/:id" element={<LogScreen />} />
        <Route path="/wod/:id" element={<WodDetailScreen />} />
        <Route path="/pr-celebration/:id" element={<PRCelebrationScreen />} />
        <Route path="/calculator" element={<CalculatorScreen />} />
        <Route path="/timer" element={<TimerScreen />} />
        <Route path="/membership" element={<MembershipScreen />} />
        <Route path="/reminders" element={<RemindersScreen />} />
        <Route path="/calendar" element={<CalendarScreen />} />
        <Route path="/movements" element={<MovementsScreen />} />
        <Route path="/bodyweight" element={<BodyWeightScreen />} />
        <Route path="/settings" element={<SettingsScreen />} />
        <Route path="/export" element={<ExportScreen />} />
        <Route path="/search" element={<SearchScreen />} />
      </Routes>
      {showChrome && <BottomNav />}
    </div>
  );
}

export default function App() {
  const theme = useSettingsStore(s => s.settings.theme);
  useEffect(() => {
    const media=window.matchMedia('(prefers-color-scheme: dark)');
    const apply=()=>{const effective=theme==='system'?(media.matches?'dark':'light'):theme;document.documentElement.dataset.theme=effective;document.querySelector('meta[name="theme-color"]')?.setAttribute('content',effective==='dark'?'#101113':'#f5f4f0');};
    apply();media.addEventListener('change',apply);return()=>media.removeEventListener('change',apply);
  }, [theme]);
  const [ready, setReady] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const loadSettings = useSettingsStore((s) => s.load);
  const initSync = useSyncStore((s) => s.init);
  const syncNow = useSyncStore((s) => s.syncNow);

  useEffect(() => {
    (async () => {
      await initDatabase();
      await loadSettings();
      setReady(true);
      await initSync(); // стартовая синхронизация в фоне
    })();
  }, [loadSettings, initSync]);

  // Триггеры синхронизации (SR-18).
  useEffect(() => {
    let onlineTimer: ReturnType<typeof setTimeout> | null = null;
    const onOnline = () => {
      onlineTimer = setTimeout(() => void syncNow({ silent: true }), 2000);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && useSyncStore.getState().status === 'dirty') {
        void syncNow({ silent: true });
      }
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      if (onlineTimer) clearTimeout(onlineTimer);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [syncNow]);

  if (!ready) return null;

  return (
    <>
      <ScreenLayout onMenu={() => setDrawerOpen(true)} />
      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </>
  );
}
