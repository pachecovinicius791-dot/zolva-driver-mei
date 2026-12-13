import { lazy, Suspense, useEffect, useState } from 'react';
import {
  BellRing,
  Building2,
  CalendarDays,
  CheckCircle2,
  Fuel,
  Home,
  Menu,
  Moon,
  PackageCheck,
  Plus,
  Receipt,
  Smartphone,
  Sparkles,
  Sun,
  Trophy,
  User,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { TodayTab } from './components/TodayTab';
import { WelcomeFlow } from './components/WelcomeFlow';
import { ZolvaBrandLogo } from './components/ZolvaBrandLogo';

const CalendarTab = lazy(() =>
  import('./components/CalendarTab').then((m) => ({ default: m.CalendarTab }))
);
const DieselRouteTab = lazy(() =>
  import('./components/DieselRouteTab').then((m) => ({ default: m.DieselRouteTab }))
);
const FullCheckTab = lazy(() =>
  import('./components/FullCheckTab').then((m) => ({ default: m.FullCheckTab }))
);
const MeiGovTab = lazy(() =>
  import('./components/MeiGovTab').then((m) => ({ default: m.MeiGovTab }))
);
const ProfileTab = lazy(() =>
  import('./components/ProfileTab').then((m) => ({ default: m.ProfileTab }))
);
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import {
  fetchLiveLeaderboard,
  pullCloudState,
  pushCloudState,
  type LiveLeaderboardRow,
} from './services/cloudSync';
import type {
  ActiveTab,
  DailyChecklist,
  DayRecord,
  DriverSettings,
  ExpenseRecord,
  FavoriteRoute,
  FortnightNfseStatus,
  FortnightPaymentStatus,
  FriendRankEntry,
  FullReceiptRecord,
  RouteStop,
} from './types';
import {
  computeDriverProgression,
  createDemoData,
  formatBRL,
  formatMonthLabel,
  getAfternoonSecondRouteMessage,
  getHumorousMessage,
  getMonthKey,
  getNoonAchievementMessage,
  getQuinzena,
  getRouteCount,
  getTodayStr,
  storage,
} from './utils/storage';
import { isNativeApp, syncOfflineDailyNotifications } from './utils/nativeNotifications';

const SIDEBAR_GROUP_1: Array<{ id: ActiveTab; label: string; icon: typeof Home }> = [
  { id: 'today', label: 'Visão geral', icon: Home },
  { id: 'launches', label: 'Lançamentos', icon: Receipt },
  { id: 'calendar', label: 'Agenda / Rotas', icon: CalendarDays },
  { id: 'full', label: 'Conferência Full', icon: PackageCheck },
  { id: 'diesel', label: 'Rota & Diesel', icon: Fuel },
];

const SIDEBAR_GROUP_2: Array<{ id: ActiveTab; label: string; icon: typeof Home }> = [
  { id: 'mei', label: 'MEI & Gov.br', icon: Building2 },
  { id: 'garage', label: 'Garagem', icon: Wrench },
  { id: 'profile', label: 'Perfil & Ranking', icon: User },
];

type AlertKind = '09:00' | '12:00' | '15:30' | null;

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  const [settings, setSettings] = useState<DriverSettings>(() => storage.getSettings());
  const [days, setDays] = useState<Record<string, DayRecord>>(() => storage.getDays());
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(() => storage.getExpenses());
  const [receipts, setReceipts] = useState<FullReceiptRecord[]>(() => storage.getReceipts());
  const [stops, setStops] = useState<RouteStop[]>(() => storage.getStops());
  const [favoriteRoutes, setFavoriteRoutes] = useState<FavoriteRoute[]>(() =>
    storage.getFavoriteRoutes()
  );
  const [nfseStatus, setNfseStatus] = useState<Record<string, FortnightNfseStatus>>(() =>
    storage.getNfseStatus()
  );
  const [dasPaidMonths, setDasPaidMonths] = useState<Record<string, boolean>>(() =>
    storage.getDasPaidMonths()
  );
  const [checklists, setChecklists] = useState<Record<string, DailyChecklist>>(() =>
    storage.getChecklists()
  );
  const [friends, setFriends] = useState<FriendRankEntry[]>(() => storage.getFriends());

  const [cloudUser, setCloudUser] = useState<SupabaseUser | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [liveLeaderboard, setLiveLeaderboard] = useState<LiveLeaderboardRow[]>([]);
  const [showMoreDrawer, setShowMoreDrawer] = useState(false);
  const [showQuickAddSheet, setShowQuickAddSheet] = useState(false);
  const [greetingText] = useState(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  });

  const [activeAlert, setActiveAlert] = useState<AlertKind>(null);
  const [notifyPermission, setNotifyPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => (typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'));

  const today = getTodayStr();
  const currentMonth = getMonthKey(today);

  const monthWorked = Object.values(days).filter(
    (d) => d.date.startsWith(currentMonth) && d.status === 'worked'
  );
  const monthRoutesCount = monthWorked.reduce((acc, d) => acc + getRouteCount(d), 0);
  const monthGross = monthWorked.reduce((acc, d) => acc + d.routeValue, 0);
  const currentQuinzena = getQuinzena(today);
  const quinzenaGross = monthWorked
    .filter((d) => getQuinzena(d.date) === currentQuinzena)
    .reduce((acc, d) => acc + d.routeValue, 0);
  const [yrStr, moStr] = currentMonth.split('-');
  const lastDayOfMonth = new Date(Number(yrStr), Number(moStr), 0).getDate();
  const shortMonths = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const shortMonthLabel = shortMonths[Math.max(0, Number(moStr) - 1)] || moStr;
  const quinzenaPeriodLabel =
    currentQuinzena === 1
      ? `01 a 15 ${shortMonthLabel}`
      : `16 a ${lastDayOfMonth} ${shortMonthLabel}`;
  const progression = computeDriverProgression(
    days,
    receipts,
    settings,
    expenses,
    nfseStatus,
    dasPaidMonths
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Listen to Supabase Auth session & load cloud state
  useEffect(() => {
    const loadForUser = async (user: SupabaseUser | null) => {
      setCloudUser(user);
      if (!user) {
        setLiveLeaderboard([]);
        return;
      }
      setCloudSyncing(true);
      try {
        const remote = await pullCloudState(user.id);
        if (remote) {
          setSettings(remote.settings);
          setDays(remote.days);
          setExpenses(remote.expenses);
          setReceipts(remote.receipts);
          setStops(remote.stops);
          setFavoriteRoutes(remote.favoriteRoutes);
          setNfseStatus(remote.nfseStatus);
          setChecklists(remote.checklists);
          setDasPaidMonths(remote.dasPaidMonths || {});
          storage.saveSettings(remote.settings);
          storage.saveDays(remote.days);
          storage.saveExpenses(remote.expenses);
          storage.saveReceipts(remote.receipts);
          storage.saveStops(remote.stops);
          storage.saveFavoriteRoutes(remote.favoriteRoutes);
          storage.saveNfseStatus(remote.nfseStatus);
          storage.saveChecklists(remote.checklists);
          storage.saveDasPaidMonths(remote.dasPaidMonths || {});
        }
        const lb = await fetchLiveLeaderboard();
        setLiveLeaderboard(lb);
      } finally {
        setCloudSyncing(false);
      }
    };

    void supabase.auth.getSession().then(({ data }) => {
      void loadForUser(data.session?.user ?? null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      void loadForUser(session?.user ?? null);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const handleCloudSyncNow = async () => {
    if (!cloudUser) return;
    setCloudSyncing(true);
    try {
      await pushCloudState(cloudUser.id, {
        settings,
        days,
        expenses,
        receipts,
        stops,
        favoriteRoutes,
        nfseStatus,
        checklists,
        dasPaidMonths,
      });
      const lb = await fetchLiveLeaderboard();
      setLiveLeaderboard(lb);
    } finally {
      setCloudSyncing(false);
    }
  };

  // Auto-sync to Supabase whenever key state changes while logged in
  useEffect(() => {
    if (!cloudUser) return;
    const t = setTimeout(() => {
      void pushCloudState(cloudUser.id, {
        settings,
        days,
        expenses,
        receipts,
        stops,
        favoriteRoutes,
        nfseStatus,
        checklists,
        dasPaidMonths,
      }).then(() => fetchLiveLeaderboard().then(setLiveLeaderboard));
    }, 1500);
    return () => clearTimeout(t);
  }, [
    cloudUser,
    settings,
    days,
    expenses,
    receipts,
    stops,
    favoriteRoutes,
    nfseStatus,
    checklists,
    dasPaidMonths,
  ]);

  const handleCloudAuth = async (
    mode: 'login' | 'signup',
    email: string,
    password: string
  ): Promise<string | null> => {
    const res =
      mode === 'signup'
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });
    if (res.error) return res.error.message;
    if (mode === 'signup' && res.data.user && !res.data.session) {
      return 'Conta criada! Verifique seu e-mail para confirmar e entrar.';
    }
    return null;
  };

  const handleCloudLogout = async () => {
    await supabase.auth.signOut();
    setCloudUser(null);
    setLiveLeaderboard([]);
  };

  const sendPush = (title: string, body: string) => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready
          .then((reg) => reg.showNotification(title, { body, icon: '/icon.svg' }))
          .catch(() => new Notification(title, { body, icon: '/icon.svg' }));
      } else {
        new Notification(title, { body, icon: '/icon.svg' });
      }
    }
  };

  // Sync native offline Android alarms (09:00, 12:00, 15:30) when running as APK
  useEffect(() => {
    void syncOfflineDailyNotifications(
      settings.notifyEnabled,
      settings.notifyHour,
      monthRoutesCount,
      monthGross,
      settings.routeValue
    );
  }, [settings.notifyEnabled, settings.notifyHour, monthRoutesCount, monthGross, settings.routeValue]);

  useEffect(() => {
    const checkSchedules = () => {
      if (!settings.notifyEnabled) return;
      const now = new Date();
      const h = now.getHours();
      const m = now.getMinutes();
      const todayKey = getTodayStr();
      const rec = days[todayKey];
      const todayRoutes = getRouteCount(rec);

      // 1. 09:00 AM check
      if (
        h >= settings.notifyHour &&
        !rec &&
        storage.getLastPromptDate() !== todayKey
      ) {
        storage.setLastPromptDate(todayKey);
        setActiveAlert('09:00');
        sendPush('Zolva Driver MEI • 09:00', getHumorousMessage(todayKey));
        return;
      }

      // 2. 12:00 PM achievement + 2nd route check (only if not off and < 2 routes)
      if (
        h >= 12 &&
        h < 15 &&
        rec?.status !== 'off' &&
        todayRoutes < 2 &&
        storage.getLastPrompt12Date() !== todayKey
      ) {
        storage.setLastPrompt12Date(todayKey);
        const msg = getNoonAchievementMessage(monthRoutesCount, monthGross, settings.routeValue);
        setActiveAlert('12:00');
        sendPush('Zolva Driver MEI • 12:00 Conquista', msg);
        return;
      }

      // 3. 15:30 PM "segundinha" check
      if (
        (h > 15 || (h === 15 && m >= 30)) &&
        rec?.status !== 'off' &&
        todayRoutes < 2 &&
        storage.getLastPrompt1530Date() !== todayKey
      ) {
        storage.setLastPrompt1530Date(todayKey);
        const msg = getAfternoonSecondRouteMessage(settings.routeValue);
        setActiveAlert('15:30');
        sendPush('Zolva Driver MEI • 15:30 Segundinha!', msg);
      }
    };

    checkSchedules();
    const timer = setInterval(checkSchedules, 60000);
    return () => clearInterval(timer);
  }, [days, settings.notifyEnabled, settings.notifyHour, settings.routeValue, monthRoutesCount, monthGross]);

  const handleRequestNotifyPermission = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifyPermission(perm);
  };

  const handleTriggerAlert = (kind: Exclude<AlertKind, null>) => {
    setActiveAlert(kind);
    if (kind === '09:00') {
      sendPush('Zolva Driver MEI • Alerta 09:00', getHumorousMessage(today));
    } else if (kind === '12:00') {
      sendPush(
        'Zolva Driver MEI • 12:00 Conquista',
        getNoonAchievementMessage(monthRoutesCount, monthGross, settings.routeValue)
      );
    } else {
      sendPush(
        'Zolva Driver MEI • 15:30 Segundinha!',
        getAfternoonSecondRouteMessage(settings.routeValue)
      );
    }
  };

  const handleSetDayStatus = (
    date: string,
    status: 'worked' | 'off',
    routesCount = 1,
    customTotalValue?: number
  ) => {
    const count = status === 'worked' ? Math.max(1, Math.min(2, routesCount)) : 0;
    const finalValue =
      status === 'worked'
        ? customTotalValue !== undefined && customTotalValue > 0
          ? customTotalValue
          : settings.routeValue * count
        : 0;
    const updated: Record<string, DayRecord> = {
      ...days,
      [date]: {
        date,
        status,
        routesCount: count,
        routeValue: finalValue,
        updatedAt: new Date().toISOString(),
      },
    };
    setDays(updated);
    storage.saveDays(updated);
  };

  const handleClearDay = (date: string) => {
    const updated = { ...days };
    delete updated[date];
    setDays(updated);
    storage.saveDays(updated);
  };

  const handleAddExpense = (exp: Omit<ExpenseRecord, 'id' | 'createdAt'>) => {
    const newExp: ExpenseRecord = {
      ...exp,
      id: `exp_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const updated = [newExp, ...expenses];
    setExpenses(updated);
    storage.saveExpenses(updated);
  };

  const handleDeleteExpense = (id: string) => {
    const updated = expenses.filter((e) => e.id !== id);
    setExpenses(updated);
    storage.saveExpenses(updated);
  };

  const handleAddReceipt = (rec: FullReceiptRecord) => {
    const updated = [rec, ...receipts];
    setReceipts(updated);
    storage.saveReceipts(updated);
  };

  const handleDeleteReceipt = (id: string) => {
    const updated = receipts.filter((r) => r.id !== id);
    setReceipts(updated);
    storage.saveReceipts(updated);
  };

  const handleSaveStops = (newStops: RouteStop[]) => {
    setStops(newStops);
    storage.saveStops(newStops);
  };

  const handleSaveFavorites = (favs: FavoriteRoute[]) => {
    setFavoriteRoutes(favs);
    storage.saveFavoriteRoutes(favs);
  };

  const handleUpdateSettings = (partial: Partial<DriverSettings>) => {
    const updated = { ...settings, ...partial };
    setSettings(updated);
    storage.saveSettings(updated);
  };

  const handleToggleNfse = (key: string) => {
    const current = nfseStatus[key]?.emitted ?? false;
    const updated: Record<string, FortnightNfseStatus> = {
      ...nfseStatus,
      [key]: {
        ...nfseStatus[key],
        key,
        emitted: !current,
        emittedAt: !current ? new Date().toISOString() : undefined,
      },
    };
    setNfseStatus(updated);
    storage.saveNfseStatus(updated);
  };

  const handleSetPaymentStatus = (key: string, status: FortnightPaymentStatus) => {
    const updated: Record<string, FortnightNfseStatus> = {
      ...nfseStatus,
      [key]: {
        ...nfseStatus[key],
        key,
        emitted: nfseStatus[key]?.emitted ?? false,
        emittedAt: nfseStatus[key]?.emittedAt,
        paymentStatus: status,
        paidAt: status === 'paid' ? new Date().toISOString() : undefined,
      },
    };
    setNfseStatus(updated);
    storage.saveNfseStatus(updated);
  };

  const handleUpdateNfse = (key: string, patch: Partial<FortnightNfseStatus>) => {
    const prev = nfseStatus[key];
    const updated: Record<string, FortnightNfseStatus> = {
      ...nfseStatus,
      [key]: {
        ...prev,
        key,
        emitted: patch.emitted ?? prev?.emitted ?? false,
        ...patch,
      },
    };
    setNfseStatus(updated);
    storage.saveNfseStatus(updated);
  };

  const handleToggleDasPaid = (monthKey: string) => {
    const updated = {
      ...dasPaidMonths,
      [monthKey]: !dasPaidMonths[monthKey],
    };
    setDasPaidMonths(updated);
    storage.saveDasPaidMonths(updated);
  };

  const todayChecklist: DailyChecklist = checklists[today] ?? {
    date: today,
    envioPrint: false,
    basePaper: false,
    expensesLogged: false,
    sealChecked: false,
  };

  const handleToggleChecklist = (field: keyof Omit<DailyChecklist, 'date'>) => {
    const updated = {
      ...checklists,
      [today]: {
        ...todayChecklist,
        [field]: !todayChecklist[field],
      },
    };
    setChecklists(updated);
    storage.saveChecklists(updated);
  };

  const handleLoadDemo = () => {
    const demo = createDemoData(settings.routeValue);
    setDays(demo.days);
    setExpenses(demo.expenses);
    setReceipts(demo.receipts);
    storage.saveDays(demo.days);
    storage.saveExpenses(demo.expenses);
    storage.saveReceipts(demo.receipts);
  };

  const handleSaveFriends = (newFriends: FriendRankEntry[]) => {
    setFriends(newFriends);
    storage.saveFriends(newFriends);
  };

  const routeKm = stops.reduce((acc, s) => acc + (Number(s.km) || 0), 0);
  const estimated2ndDiesel =
    (routeKm / (settings.truckKmPerLiter > 0 ? settings.truckKmPerLiter : 4.5)) *
    settings.dieselPrice;
  const estimated2ndNet = settings.routeValue - estimated2ndDiesel;

  const alertMessage =
    activeAlert === '09:00'
      ? getHumorousMessage(today)
      : activeAlert === '12:00'
      ? getNoonAchievementMessage(monthRoutesCount, monthGross, settings.routeValue)
      : activeAlert === '15:30'
      ? getAfternoonSecondRouteMessage(settings.routeValue)
      : '';

  if (!settings.welcomeCompleted) {
    return (
      <WelcomeFlow
        settings={settings}
        onComplete={(partial) => handleUpdateSettings(partial)}
        onSkip={() => handleUpdateSettings({ welcomeCompleted: true })}
      />
    );
  }

  const isLight = theme === 'light';

  return (
    <div
      className={`min-h-screen flex flex-col lg:flex-row ${
        isLight ? 'bg-[#F3F4F6] text-zinc-900' : 'bg-[#06050B] text-zinc-100'
      }`}
    >
      {/* Desktop Floating Left Sidebar (Organizze-inspired) */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 z-30 p-4">
        <div
          className={`flex-1 flex flex-col justify-between rounded-2xl p-4 overflow-y-auto ${
            isLight
              ? 'bg-white border border-zinc-200/90 shadow-sm'
              : 'border border-purple-500/15 bg-[#090711]/95 backdrop-blur-xl'
          }`}
        >
          <div className="space-y-5">
            <div className="px-2 pt-1">
              <ZolvaBrandLogo size="sm" dark={!isLight} subtitle="Driver MEI • Full ML" />
            </div>

            <div className="space-y-1">
              {SIDEBAR_GROUP_1.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-semibold transition ${
                      active
                        ? isLight
                          ? 'bg-purple-50 text-purple-700 font-bold'
                          : 'bg-purple-500/20 text-purple-200 border border-purple-500/35'
                        : isLight
                        ? 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                        : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${
                        active
                          ? isLight
                            ? 'text-purple-700'
                            : 'text-purple-300'
                          : isLight
                          ? 'text-zinc-400'
                          : 'text-zinc-500'
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div
              className={`border-t pt-4 space-y-1 ${
                isLight ? 'border-zinc-200/80' : 'border-white/[0.07]'
              }`}
            >
              {SIDEBAR_GROUP_2.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-semibold transition ${
                      active
                        ? isLight
                          ? 'bg-purple-50 text-purple-700 font-bold'
                          : 'bg-purple-500/20 text-purple-200 border border-purple-500/35'
                        : isLight
                        ? 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                        : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${
                        active
                          ? isLight
                            ? 'text-purple-700'
                            : 'text-purple-300'
                          : isLight
                          ? 'text-zinc-400'
                          : 'text-zinc-500'
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <button
                onClick={() => handleUpdateSettings({ welcomeCompleted: false })}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-semibold transition ${
                  isLight
                    ? 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                    : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                }`}
              >
                <Sparkles className="h-4 w-4 text-amber-500" />
                <span>Boas-Vindas</span>
              </button>
              {!isNativeApp() && (
                <a
                  href="/Zolva-Driver-MEI.apk"
                  download="Zolva-Driver-MEI.apk"
                  className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-bold transition ${
                    isLight
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  }`}
                >
                  <Smartphone className="h-4 w-4" />
                  <span>Baixar App Android (.apk)</span>
                </a>
              )}
            </div>
          </div>

          {/* Bottom Driver Card inside Sidebar */}
          <div
            className={`space-y-3 border-t pt-4 mt-4 ${
              isLight ? 'border-zinc-200/80' : 'border-white/[0.07]'
            }`}
          >
            <button
              onClick={() => setActiveTab('profile')}
              className={`w-full flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                isLight
                  ? 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100'
                  : 'border-purple-500/20 bg-purple-500/10 hover:bg-purple-500/15'
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-purple-600 text-xs font-extrabold text-white">
                {(settings.driverName || 'Z').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-bold truncate ${isLight ? 'text-zinc-900' : 'text-white'}`}>
                  {settings.driverName}
                </p>
                <p className="text-[10px] text-zinc-500 truncate">
                  {settings.truckModel || 'Veículo'} {settings.truckPlate ? `• ${settings.truckPlate}` : ''}
                </p>
              </div>
            </button>

            <div className="px-1 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className={`font-semibold ${isLight ? 'text-purple-700' : 'text-purple-300'}`}>
                  Nível {progression.level} • {progression.levelTitle}
                </span>
                <span className="font-num text-zinc-500">{progression.xp} XP</span>
              </div>
              <div className={`h-1.5 w-full rounded-full overflow-hidden ${isLight ? 'bg-zinc-200' : 'bg-black/50'}`}>
                <div
                  className="h-full rounded-full bg-gradient-to-r from-purple-600 to-amber-500"
                  style={{ width: `${progression.progressPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header
        className={`lg:hidden sticky top-0 z-30 border-b backdrop-blur-xl ${
          isLight
            ? 'border-zinc-200 bg-white/95 text-zinc-900'
            : 'border-purple-500/15 bg-[#06050B]/90 text-white'
        }`}
      >
        <div className="px-4 py-3 flex items-center justify-between gap-3">
          <ZolvaBrandLogo size="sm" dark={!isLight} subtitle="Driver MEI" />
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('profile')}
              className="flex flex-col items-end leading-tight text-right"
            >
              <span className="text-xs font-semibold">
                {settings.driverName}{' '}
                <span className="font-mono text-[10px] text-amber-500">Nv.{progression.level}</span>
              </span>
              <span className={`font-num text-[10px] ${isLight ? 'text-purple-700' : 'text-purple-400'}`}>
                {settings.truckPlate ? `${settings.truckPlate} • ` : ''}
                {quinzenaPeriodLabel}: {formatBRL(quinzenaGross)}
              </span>
            </button>
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className={`rounded-xl border p-2 ${
                isLight
                  ? 'border-zinc-200 bg-zinc-100 text-zinc-700'
                  : 'border-purple-500/20 bg-purple-500/10 text-purple-200'
              }`}
              title="Alternar tema"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Right Workspace Column */}
      <div className="flex-1 lg:pl-72 flex flex-col">
        {/* Desktop Top Greeting Card (Organizze-style) */}
        <div className="hidden lg:block px-8 pt-4">
          <div
            className={`mx-auto max-w-5xl rounded-2xl px-6 py-4 space-y-3 ${
              isLight
                ? 'bg-white border border-zinc-200/90 shadow-sm'
                : 'border border-purple-500/15 bg-[#0C0916]/80'
            }`}
          >
            <div className="flex items-center gap-4 text-sm">
              <span className={isLight ? 'text-zinc-600' : 'text-zinc-300'}>
                {greetingText},{' '}
                <b className={isLight ? 'text-zinc-900' : 'text-white'}>{settings.driverName}</b>
              </span>
              <span className={`h-4 w-px ${isLight ? 'bg-zinc-200' : 'bg-white/10'}`} />
              <span className="text-xs text-zinc-500">
                Período atual{' '}
                <b className={`capitalize ${isLight ? 'text-zinc-800' : 'text-purple-300'}`}>
                  {currentQuinzena}ª Quinzena • {formatMonthLabel(currentMonth)}
                </b>
              </span>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="inline-flex items-center gap-2.5 text-xs font-medium text-zinc-500 hover:text-zinc-800 transition"
              >
                <span
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                    !isLight ? 'bg-purple-600' : 'bg-zinc-300'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      !isLight ? 'translate-x-4' : 'translate-x-1'
                    }`}
                  />
                </span>
                <span>Modo escuro</span>
              </button>
            </div>
          </div>
        </div>

        {/* Main Content Container */}
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6">
        <Suspense
          fallback={
            <div className="py-16 text-center text-xs font-semibold text-purple-500">
              Carregando módulo Zolva...
            </div>
          }
        >
        {(activeTab === 'today' || activeTab === 'launches') && (
          <TodayTab
            section={activeTab === 'launches' ? 'launches' : 'overview'}
            settings={settings}
            days={days}
            expenses={expenses}
            receipts={receipts}
            stops={stops}
            checklist={todayChecklist}
            theme={theme}
            onSetDayStatus={handleSetDayStatus}
            onAddExpense={handleAddExpense}
            onDeleteExpense={handleDeleteExpense}
            onUpdateSettings={handleUpdateSettings}
            onToggleChecklist={handleToggleChecklist}
            onLoadDemo={handleLoadDemo}
            onGoToProfile={() => setActiveTab('profile')}
            onTriggerAlert={handleTriggerAlert}
            onRequestNotifyPermission={handleRequestNotifyPermission}
            notifyPermission={notifyPermission}
          />
        )}
        {activeTab === 'calendar' && (
          <CalendarTab
            settings={settings}
            days={days}
            theme={theme}
            onSetDayStatus={handleSetDayStatus}
            onClearDay={handleClearDay}
          />
        )}
        {activeTab === 'full' && (
          <FullCheckTab
            receipts={receipts}
            days={days}
            theme={theme}
            onAddReceipt={handleAddReceipt}
            onDeleteReceipt={handleDeleteReceipt}
          />
        )}
        {activeTab === 'diesel' && (
          <DieselRouteTab
            settings={settings}
            stops={stops}
            favoriteRoutes={favoriteRoutes}
            expenses={expenses}
            theme={theme}
            onSaveStops={handleSaveStops}
            onSaveFavorites={handleSaveFavorites}
            onUpdateSettings={handleUpdateSettings}
            onAddExpense={handleAddExpense}
          />
        )}
        {activeTab === 'mei' && (
          <MeiGovTab
            settings={settings}
            days={days}
            expenses={expenses}
            receipts={receipts}
            nfseStatus={nfseStatus}
            dasPaidMonths={dasPaidMonths}
            theme={theme}
            onUpdateSettings={handleUpdateSettings}
            onToggleNfse={handleToggleNfse}
            onSetPaymentStatus={handleSetPaymentStatus}
            onUpdateNfse={handleUpdateNfse}
            onToggleDasPaid={handleToggleDasPaid}
            onDeleteExpense={handleDeleteExpense}
          />
        )}
        {(activeTab === 'profile' || activeTab === 'garage') && (
          <ProfileTab
            key={activeTab}
            initialSection={activeTab === 'garage' ? 'garage' : 'profile'}
            settings={settings}
            days={days}
            receipts={receipts}
            expenses={expenses}
            nfseStatus={nfseStatus}
            dasPaidMonths={dasPaidMonths}
            friends={friends}
            cloudUser={cloudUser}
            cloudSyncing={cloudSyncing}
            liveLeaderboard={liveLeaderboard}
            theme={theme}
            onUpdateSettings={handleUpdateSettings}
            onSaveFriends={handleSaveFriends}
            onCloudAuth={handleCloudAuth}
            onCloudLogout={handleCloudLogout}
            onCloudSyncNow={handleCloudSyncNow}
          />
        )}
        </Suspense>
      </main>
      </div>

      {/* Spacious Mobile Bottom Navigation (4 Tabs + Central + Button) */}
      <nav
        className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-xl px-3 py-2 grid grid-cols-5 items-center gap-1.5 ${
          isLight
            ? 'border-zinc-200 bg-white/95 text-zinc-700'
            : 'border-purple-500/20 bg-[#06050B]/95 text-zinc-400'
        }`}
      >
        <button
          onClick={() => {
            setActiveTab('today');
            setShowMoreDrawer(false);
          }}
          className={`flex flex-col items-center justify-center rounded-2xl py-2 text-[11px] font-semibold transition ${
            activeTab === 'today' ? 'bg-purple-500/20 text-purple-300' : 'text-zinc-400'
          }`}
        >
          <Home className="h-5 w-5 mb-0.5" />
          <span>Hoje</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('calendar');
            setShowMoreDrawer(false);
          }}
          className={`flex flex-col items-center justify-center rounded-2xl py-2 text-[11px] font-semibold transition ${
            activeTab === 'calendar' ? 'bg-purple-500/20 text-purple-300' : 'text-zinc-400'
          }`}
        >
          <CalendarDays className="h-5 w-5 mb-0.5" />
          <span>Rotas</span>
        </button>

        {/* Central + Quick Action Button */}
        <div className="flex justify-center">
          <button
            onClick={() => setShowQuickAddSheet(true)}
            className="zolva-btn-purple flex h-12 w-12 items-center justify-center rounded-2xl shadow-lg"
            title="Lançar Rota ou Gasto"
          >
            <Plus className="h-6 w-6" />
          </button>
        </div>

        <button
          onClick={() => {
            setActiveTab('full');
            setShowMoreDrawer(false);
          }}
          className={`flex flex-col items-center justify-center rounded-2xl py-2 text-[11px] font-semibold transition ${
            activeTab === 'full' ? 'bg-purple-500/20 text-purple-300' : 'text-zinc-400'
          }`}
        >
          <PackageCheck className="h-5 w-5 mb-0.5" />
          <span>Full</span>
        </button>

        <button
          onClick={() => setShowMoreDrawer(true)}
          className={`flex flex-col items-center justify-center rounded-2xl py-2 text-[11px] font-semibold transition ${
            activeTab === 'diesel' ||
            activeTab === 'mei' ||
            activeTab === 'profile' ||
            activeTab === 'garage'
              ? 'bg-purple-500/20 text-purple-300'
              : 'text-zinc-400'
          }`}
        >
          <Menu className="h-5 w-5 mb-0.5" />
          <span>Mais</span>
        </button>
      </nav>

      {/* "Mais" Spacious Menu Sheet (Mobile) */}
      {showMoreDrawer && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm lg:hidden">
          <div className="zolva-glass w-full rounded-t-3xl p-6 space-y-4 border-t border-purple-500/30">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">Mais Opções Zolva</h3>
              <button
                onClick={() => setShowMoreDrawer(false)}
                className="rounded-xl p-1.5 text-zinc-400 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { id: 'launches', label: 'Lançamentos', desc: 'Gastos e checklist', icon: Receipt },
                { id: 'diesel', label: 'Rota & Diesel', desc: 'KM e consumo real', icon: Fuel },
                { id: 'mei', label: 'MEI & Gov.br', desc: 'NFS-e, DAS e PDF', icon: Building2 },
                { id: 'garage', label: 'Garagem', desc: 'Caminhão, foto e mods', icon: Wrench },
                { id: 'profile', label: 'Perfil & Ranking', desc: 'Nível, selos e nuvem', icon: User },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id as ActiveTab);
                      setShowMoreDrawer(false);
                    }}
                    className="rounded-2xl border border-purple-500/25 bg-purple-500/10 p-4 text-left hover:bg-purple-500/20 transition"
                  >
                    <Icon className="h-5 w-5 text-purple-300 mb-2" />
                    <p className="font-display text-sm font-bold text-white">{item.label}</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">{item.desc}</p>
                  </button>
                );
              })}
              <button
                onClick={() => {
                  setShowMoreDrawer(false);
                  handleUpdateSettings({ welcomeCompleted: false });
                }}
                className="rounded-2xl border border-white/10 bg-white/5 p-4 text-left hover:bg-white/10 transition"
              >
                <Sparkles className="h-5 w-5 text-amber-400 mb-2" />
                <p className="font-display text-sm font-bold text-white">Boas-Vindas</p>
                <p className="text-[11px] text-zinc-400 mt-0.5">Trocar nome / veículo</p>
              </button>
              {!isNativeApp() && (
                <a
                  href="/Zolva-Driver-MEI.apk"
                  download="Zolva-Driver-MEI.apk"
                  className="col-span-2 flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-sm font-extrabold text-slate-950"
                >
                  <Smartphone className="h-5 w-5" />
                  Baixar App Android (.apk Offline)
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick + Action Sheet (Mobile) */}
      {showQuickAddSheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm lg:hidden">
          <div className="zolva-glass w-full rounded-t-3xl p-6 space-y-3 border-t border-purple-500/30">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">Ação Rápida de Hoje</h3>
              <button
                onClick={() => setShowQuickAddSheet(false)}
                className="rounded-xl p-1.5 text-zinc-400 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              <button
                onClick={() => {
                  handleSetDayStatus(today, 'worked', 1);
                  setShowQuickAddSheet(false);
                }}
                className="zolva-btn-purple flex items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold"
              >
                <CheckCircle2 className="h-4 w-4" />
                Confirmar 1ª Rota ({formatBRL(settings.routeValue)})
              </button>
              <button
                onClick={() => {
                  handleSetDayStatus(today, 'worked', 2);
                  setShowQuickAddSheet(false);
                }}
                className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3.5 text-sm font-extrabold text-slate-950"
              >
                <Plus className="h-4 w-4" />
                Confirmar 2ª Saída ({formatBRL(settings.routeValue * 2)})
              </button>
              <button
                onClick={() => {
                  setActiveTab('full');
                  setShowQuickAddSheet(false);
                }}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-3.5 text-sm font-bold text-white"
              >
                <PackageCheck className="h-4 w-4 text-purple-300" />
                Tirar Foto do Comprovante Full
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scheduled Alert Modal (09:00, 12:00, 15:30) */}
      {activeAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="zolva-glass w-full max-w-md rounded-2xl p-6 space-y-4 border border-purple-500/35">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-500/20 border border-purple-500/35 text-purple-300">
                {activeAlert === '12:00' ? (
                  <Trophy className="h-5 w-5" />
                ) : activeAlert === '15:30' ? (
                  <Sparkles className="h-5 w-5" />
                ) : (
                  <BellRing className="h-5 w-5" />
                )}
              </div>
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-purple-400">
                  Alerta Zolva • {activeAlert}
                </p>
                <h3 className="font-display text-base font-bold text-white">
                  {activeAlert === '09:00'
                    ? 'Lançamento da 1ª Rota'
                    : activeAlert === '12:00'
                    ? 'Conquista & 2ª Saída'
                    : 'Chamada da Segundinha!'}
                </h3>
              </div>
            </div>

            <p className="text-sm text-zinc-200 leading-relaxed">{alertMessage}</p>

            {(activeAlert === '12:00' || activeAlert === '15:30') && (
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs">
                <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-300 font-bold">
                  Radar da 2ª Saída ({routeKm.toFixed(0)} km)
                </p>
                <p className="text-zinc-200 mt-0.5">
                  Bruto <b className="font-num">{formatBRL(settings.routeValue)}</b> − Diesel est.{' '}
                  <b className="font-num">{formatBRL(estimated2ndDiesel)}</b> ={' '}
                  <b className="font-num text-emerald-300">{formatBRL(estimated2ndNet)} livres</b> no
                  bolso!
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 pt-1">
              {activeAlert === '09:00' ? (
                <>
                  <button
                    onClick={() => {
                      handleSetDayStatus(today, 'worked', 1);
                      setActiveAlert(null);
                    }}
                    className="zolva-btn-purple flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Sim, bora rodar! (<span className="font-num">+{formatBRL(settings.routeValue)}</span>)
                  </button>
                  <button
                    onClick={() => {
                      handleSetDayStatus(today, 'off', 0);
                      setActiveAlert(null);
                    }}
                    className="flex items-center justify-center gap-2 rounded-xl bg-rose-500/15 border border-rose-500/35 py-3 text-sm font-bold text-rose-300 hover:bg-rose-500/25 transition"
                  >
                    <XCircle className="h-4 w-4" />
                    Folga hoje (Marcar X no dia)
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => {
                      handleSetDayStatus(today, 'worked', 2);
                      setActiveAlert(null);
                    }}
                    className="zolva-btn-purple flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Lançar 2ª Saída! (<span className="font-num">{formatBRL(settings.routeValue * 2)}</span> no dia)
                  </button>
                  <button
                    onClick={() => setActiveAlert(null)}
                    className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-3 text-xs font-bold text-zinc-300 hover:bg-white/10 transition"
                  >
                    Hoje fico só na 1ª rota
                  </button>
                </>
              )}

              <button
                onClick={() => setActiveAlert(null)}
                className="text-xs text-zinc-400 hover:text-zinc-200 pt-1"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
