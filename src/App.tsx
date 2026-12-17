import {RestoreScreen} from './screens/RestoreScreen';
import { GeneratorScreen } from './screens/GeneratorScreen';
import {AthleteScreen} from './screens/AthleteScreen';
import {RecordNotice} from './components/RecordNotice';
import { StrengthScreen } from './screens/StrengthScreen';
import { useEffect, useState } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { initDatabase } from './db/init';
import { useSettingsStore } from './store/settingsStore';
import { useSyncStore } from './store/syncStore';
import { Header } from './components/Header';
import { Drawer } from './components/Drawer';
import { BottomNav } from './components/BottomNav';
import { TemplatesScreen, SessionScreen } from './screens/TemplatesScreen';
import { BoardScreen } from './screens/BoardScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { LogScreen } from './screens/LogScreen';
import { RecordsScreen } from './screens/RecordsScreen';
import { BenchmarksScreen } from './screens/BenchmarksScreen';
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
  const navigate=useNavigate();
  const scrollKey = location.pathname === '/stats' ? location.pathname : location.key;
  useEffect(()=>{window.scrollTo(0,0);},[scrollKey]);
  useEffect(()=>{
    if(Object.keys(TITLES).includes(location.pathname)||['/timer','/log'].includes(location.pathname)||location.pathname.startsWith('/entry/'))return;
    let start:{x:number;y:number}|null=null;
    const begin=(e:TouchEvent)=>{const t=e.touches[0];const el=e.target as HTMLElement|null;if(e.touches.length!==1||!t||t.clientX>24||el?.closest('input,textarea,select,[role="dialog"],.fixed')){start=null;return;}start={x:t.clientX,y:t.clientY};};
    const end=(e:TouchEvent)=>{const t=e.changedTouches[0];if(start&&t&&t.clientX-start.x>85&&Math.abs(t.clientY-start.y)<45){if(window.history.state?.idx>0)navigate(-1);else navigate('/');}start=null;};
    const cancel=()=>{start=null;};
    document.addEventListener('touchstart',begin,{passive:true});document.addEventListener('touchend',end,{passive:true});document.addEventListener('touchcancel',cancel,{passive:true});return()=>{document.removeEventListener('touchstart',begin);document.removeEventListener('touchend',end);document.removeEventListener('touchcancel',cancel);};
  },[location.pathname,navigate]);
  const title = TITLES[location.pathname] ?? '45REP';
  const showChrome = Object.keys(TITLES).includes(location.pathname);

  return (
    <div className={location.pathname==="/timer"?"mx-auto min-h-[100dvh]":"mx-auto min-h-screen max-w-lg pb-24"}>
      {showChrome && <Header title={title} onMenu={onMenu} />}
      <RecordNotice/>
      <Routes>
        <Route path="/" element={<BoardScreen />} />
        <Route path="/templates" element={<TemplatesScreen />} />
        <Route path="/session" element={<SessionScreen />} />
        <Route path="/history" element={<HistoryScreen />} />
        <Route path="/records" element={<RecordsScreen />} />
        <Route path="/restore" element={<RestoreScreen/>}/>
        <Route path="/generator" element={<GeneratorScreen />} />
        <Route path="/benchmarks" element={<BenchmarksScreen />} />
        <Route path="/athlete" element={<AthleteScreen />} />
        <Route path="/strength" element={<StrengthScreen />} />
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
