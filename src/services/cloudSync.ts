import { supabase } from '../lib/supabase';
import type {
  DailyChecklist,
  DayRecord,
  DriverSettings,
  ExpenseRecord,
  FavoriteRoute,
  FortnightNfseStatus,
  FullReceiptRecord,
  RouteStop,
} from '../types';
import { computeDriverProgression, getMonthKey, getRouteCount, getTodayStr } from '../utils/storage';

export interface CloudDriverState {
  settings: DriverSettings;
  days: Record<string, DayRecord>;
  expenses: ExpenseRecord[];
  receipts: FullReceiptRecord[];
  stops: RouteStop[];
  favoriteRoutes: FavoriteRoute[];
  nfseStatus: Record<string, FortnightNfseStatus>;
  checklists: Record<string, DailyChecklist>;
  dasPaidMonths: Record<string, boolean>;
}

export interface LiveLeaderboardRow {
  user_id: string;
  driver_name: string;
  truck_model: string;
  truck_plate: string;
  city: string;
  level: number;
  level_title: string;
  xp: number;
  month_routes: number;
  double_days: number;
  updated_at: string;
}

export async function pushCloudState(userId: string, payload: CloudDriverState): Promise<void> {
  const today = getTodayStr();
  const currentMonth = getMonthKey(today);
  const prog = computeDriverProgression(
    payload.days,
    payload.receipts,
    payload.settings,
    payload.expenses,
    payload.nfseStatus,
    payload.dasPaidMonths
  );
  const monthRoutes = Object.values(payload.days)
    .filter((d) => d.date.startsWith(currentMonth) && d.status === 'worked')
    .reduce((acc, d) => acc + getRouteCount(d), 0);

  await Promise.all([
    supabase.from('driver_states').upsert({
      user_id: userId,
      state: payload,
      updated_at: new Date().toISOString(),
    }),
    supabase.from('driver_profiles').upsert({
      user_id: userId,
      driver_name: payload.settings.driverName || 'Parceiro Zolva',
      truck_model: payload.settings.truckModel || '',
      truck_plate: payload.settings.truckPlate || '',
      city: payload.settings.city || '',
      level: prog.level,
      level_title: prog.levelTitle,
      xp: prog.xp,
      month_routes: monthRoutes,
      double_days: prog.totalDoubleDays,
      updated_at: new Date().toISOString(),
    }),
  ]);
}

export async function pullCloudState(userId: string): Promise<CloudDriverState | null> {
  const { data, error } = await supabase
    .from('driver_states')
    .select('state')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data?.state) return null;
  return data.state as CloudDriverState;
}

export async function fetchLiveLeaderboard(): Promise<LiveLeaderboardRow[]> {
  const { data, error } = await supabase
    .from('driver_profiles')
    .select('*')
    .order('xp', { ascending: false })
    .order('month_routes', { ascending: false })
    .limit(50);

  if (error || !data) return [];
  return data as LiveLeaderboardRow[];
}
