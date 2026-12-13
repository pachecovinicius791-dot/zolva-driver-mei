import type {
  DailyChecklist,
  DayRecord,
  DriverSettings,
  ExpenseRecord,
  FavoriteRoute,
  FortnightNfseStatus,
  FriendRankEntry,
  FullReceiptRecord,
  RouteStop,
} from '../types';

export const DEFAULT_SETTINGS: DriverSettings = {
  profileRegistered: false,
  welcomeCompleted: false,
  driverName: 'Parceiro Zolva',
  phone: '',
  city: '',
  cnpj: '',
  vehicleCategory: 'vuc',
  truckModel: '',
  truckNickname: '',
  bumperPhrase: '',
  truckMods: [],
  truckPlate: '',
  truckPhotoId: '',
  routeValue: 322,
  monthlyGoal: 8000,
  snacksBudget: 300,
  weeklyRoutesGoal: 6,
  fortnightRoutesGoal: 13,
  monthlyRoutesGoal: 26,
  truckKmPerLiter: 4.5,
  dieselPrice: 6.15,
  notifyHour: 9,
  notifyEnabled: true,
  meiAnnualLimit: 81000,
  nfseTomador: 'Zolva Logística / Coleta Full ML',
};

export const HUMOROUS_9AM_MESSAGES = [
  'Bom dia, patrão do asfalto! ☕🚛 Já deu 9h e o sistema tá coçando a mão pra lançar R$ 322 na sua conta. Bora rodar hoje ou é dia de folga?',
  'Atenção, comandante do Full! 📦⚡ São 9h! Vai ligar o bruto e faturar os R$ 322 de hoje ou vai deixar um X no calendário?',
  'Acorda que o Mercado Livre não bipa sozinho! 😅⏰ Já vou lançar a rota de R$ 322 de hoje — confirma que vai trabalhar?',
  'Café na garrafa e pé na estrada! ☕🛣️ Deu 9h: posso cravar R$ 322 no calendário de hoje ou hoje o caminhão fica na sombra?',
  'Alerta Zolva 09:00! 🔔🚚 Tá pronto pra coleta Full de R$ 322 hoje, ou vai tirar o dia pra descansar o chassi?',
];

export function getHumorousMessage(dateStr: string): string {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) | 0;
  }
  return HUMOROUS_9AM_MESSAGES[Math.abs(hash) % HUMOROUS_9AM_MESSAGES.length];
}

export function getRouteCount(rec?: DayRecord): number {
  if (!rec || rec.status !== 'worked') return 0;
  return rec.routesCount ?? 1;
}

export function getNoonAchievementMessage(
  monthRoutes: number,
  monthGross: number,
  routeValue: number
): string {
  const milestone =
    monthRoutes >= 20
      ? `Você já bateu ${monthRoutes} rotas no mês (${formatBRL(monthGross)}) — ritmo de campeão!`
      : monthRoutes >= 10
      ? `Já são ${monthRoutes} rotas fechadas este mês (${formatBRL(monthGross)})!`
      : `Cada saída extra acelera seu fechamento da quinzena — você já soma ${formatBRL(monthGross)} no mês!`;

  return `Meio-dia na pista! ${milestone} Que tal engatar a 2ª saída hoje e somar mais ${formatBRL(routeValue)} no bolso?`;
}

export function getAfternoonSecondRouteMessage(routeValue: number): string {
  return `Ainda dá tempo de fazer a segundinha, bora, chega de preguiça homem! Mais ${formatBRL(routeValue)} te esperando na coleta Full antes do fim do dia.`;
}

export function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getQuinzena(dateStr: string): 1 | 2 {
  const day = parseInt(dateStr.slice(8, 10), 10);
  return day <= 15 ? 1 : 2;
}

export function isDateInCurrentWeek(dateStr: string, refDateStr: string): boolean {
  const [ry, rm, rd] = refDateStr.split('-').map(Number);
  const ref = new Date(ry, rm - 1, rd);
  const dayOfWeek = ref.getDay(); // 0=Sun..6=Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(ry, rm - 1, rd + diffToMonday);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);

  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  return target >= monday && target <= sunday;
}

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatDateBR(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

export function buildNfseDescription(
  monthKey: string,
  quinzena: 1 | 2,
  workedDays: DayRecord[],
  totalValue: number,
  tomador: string
): string {
  const [year, month] = monthKey.split('-');
  const periodLabel =
    quinzena === 1 ? `01/${month}/${year} a 15/${month}/${year}` : `16/${month}/${year} ao fim de ${month}/${year}`;
  const totalRoutes = workedDays.reduce((acc, d) => acc + getRouteCount(d), 0);
  const datesList = workedDays
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => {
      const count = getRouteCount(d);
      return count > 1 ? `${d.date.slice(8, 10)} (${count}x)` : d.date.slice(8, 10);
    })
    .join(', ');

  return `Prestação de serviços de transporte rodoviário de cargas / coleta Full (${tomador}) referente à ${quinzena}ª quinzena (${periodLabel}). Total de ${totalRoutes} rota(s) realizada(s) nos dias: ${datesList || 'nenhum'}. Valor total: ${formatBRL(totalValue)}.`;
}

const KEYS = {
  settings: 'zolva_mei_settings_v1',
  days: 'zolva_mei_days_v1',
  expenses: 'zolva_mei_expenses_v1',
  receipts: 'zolva_mei_receipts_v1',
  stops: 'zolva_mei_stops_v1',
  favoriteRoutes: 'zolva_mei_fav_routes_v1',
  nfse: 'zolva_mei_nfse_v1',
  dasPaid: 'zolva_mei_das_paid_v1',
  checklist: 'zolva_mei_checklist_v1',
  friends: 'zolva_mei_friends_v1',
  lastPromptDate: 'zolva_mei_last_prompt_v1',
  lastPrompt12Date: 'zolva_mei_last_prompt_12_v1',
  lastPrompt1530Date: 'zolva_mei_last_prompt_1530_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export const storage = {
  getSettings: () => ({ ...DEFAULT_SETTINGS, ...readJson<Partial<DriverSettings>>(KEYS.settings, {}) }),
  saveSettings: (s: DriverSettings) => writeJson(KEYS.settings, s),

  getDays: () => readJson<Record<string, DayRecord>>(KEYS.days, {}),
  saveDays: (d: Record<string, DayRecord>) => writeJson(KEYS.days, d),

  getExpenses: () => readJson<ExpenseRecord[]>(KEYS.expenses, []),
  saveExpenses: (e: ExpenseRecord[]) => writeJson(KEYS.expenses, e),

  getReceipts: () => readJson<FullReceiptRecord[]>(KEYS.receipts, []),
  saveReceipts: (r: FullReceiptRecord[]) => writeJson(KEYS.receipts, r),

  getStops: () =>
    readJson<RouteStop[]>(KEYS.stops, [
      { id: '1', label: 'Base Zolva -> CD / Coleta 1', km: 28 },
      { id: '2', label: 'Coleta Full 2 -> Ponto 3', km: 19 },
      { id: '3', label: 'Retorno para Base / Descarga ML', km: 35 },
    ]),
  saveStops: (s: RouteStop[]) => writeJson(KEYS.stops, s),

  getFavoriteRoutes: () =>
    readJson<FavoriteRoute[]>(KEYS.favoriteRoutes, [
      {
        id: 'fav_padrao',
        name: 'Rota Full Padrão (82 km)',
        stops: [
          { id: '1', label: 'Base Zolva -> Coleta 1', km: 28 },
          { id: '2', label: 'Coleta 1 -> Ponto 2', km: 19 },
          { id: '3', label: 'Retorno Descarga Base', km: 35 },
        ],
      },
      {
        id: 'fav_cajamar',
        name: 'CD Cajamar Direto (64 km)',
        stops: [
          { id: '1', label: 'Base -> CD Cajamar', km: 32 },
          { id: '2', label: 'CD Cajamar -> Base', km: 32 },
        ],
      },
    ]),
  saveFavoriteRoutes: (f: FavoriteRoute[]) => writeJson(KEYS.favoriteRoutes, f),

  getNfseStatus: () => readJson<Record<string, FortnightNfseStatus>>(KEYS.nfse, {}),
  saveNfseStatus: (n: Record<string, FortnightNfseStatus>) => writeJson(KEYS.nfse, n),

  getDasPaidMonths: () => readJson<Record<string, boolean>>(KEYS.dasPaid, {}),
  saveDasPaidMonths: (d: Record<string, boolean>) => writeJson(KEYS.dasPaid, d),

  getLastPromptDate: () => localStorage.getItem(KEYS.lastPromptDate) || '',
  setLastPromptDate: (date: string) => localStorage.setItem(KEYS.lastPromptDate, date),

  getLastPrompt12Date: () => localStorage.getItem(KEYS.lastPrompt12Date) || '',
  setLastPrompt12Date: (date: string) => localStorage.setItem(KEYS.lastPrompt12Date, date),

  getLastPrompt1530Date: () => localStorage.getItem(KEYS.lastPrompt1530Date) || '',
  setLastPrompt1530Date: (date: string) => localStorage.setItem(KEYS.lastPrompt1530Date, date),

  getChecklists: () => readJson<Record<string, DailyChecklist>>(KEYS.checklist, {}),
  saveChecklists: (c: Record<string, DailyChecklist>) => writeJson(KEYS.checklist, c),

  getFriends: () => readJson<FriendRankEntry[]>(KEYS.friends, []),
  saveFriends: (f: FriendRankEntry[]) => writeJson(KEYS.friends, f),
};

export function encodeRankCode(entry: Omit<FriendRankEntry, 'id' | 'updatedAt'>): string {
  const json = JSON.stringify(entry);
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return `ZOLVA-RANK:${b64}`;
}

export function decodeRankCode(code: string): FriendRankEntry | null {
  try {
    const clean = code.trim().replace(/^ZOLVA-RANK:/i, '');
    const json = decodeURIComponent(escape(atob(clean)));
    const parsed = JSON.parse(json) as Omit<FriendRankEntry, 'id' | 'updatedAt'>;
    if (!parsed.name || typeof parsed.xp !== 'number') return null;
    return {
      ...parsed,
      id: `friend_${parsed.name.toLowerCase().replace(/\s+/g, '_')}`,
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function createDemoData(routeValue: number) {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const todayDay = now.getDate();

  const days: Record<string, DayRecord> = {};
  const expenses: ExpenseRecord[] = [];
  const receipts: FullReceiptRecord[] = [];

  for (let offset = 1; offset <= 6; offset++) {
    const d = Math.max(1, todayDay - offset);
    const dateStr = `${y}-${m}-${String(d).padStart(2, '0')}`;
    if (offset === 3) {
      days[dateStr] = {
        date: dateStr,
        status: 'off',
        routesCount: 0,
        routeValue: 0,
        updatedAt: now.toISOString(),
      };
    } else {
      const count = offset === 2 || offset === 5 ? 2 : 1;
      days[dateStr] = {
        date: dateStr,
        status: 'worked',
        routesCount: count,
        routeValue: routeValue * count,
        updatedAt: now.toISOString(),
      };
      expenses.push({
        id: `demo_diesel_${offset}`,
        date: dateStr,
        category: 'diesel',
        amount: count === 2 ? 175 : 95,
        description: count === 2 ? 'Diesel 2 saídas (Posto Shell)' : 'Diesel rota (Posto Ipiranga)',
        createdAt: now.toISOString(),
      });
      expenses.push({
        id: `demo_snack_${offset}`,
        date: dateStr,
        category: 'snack',
        amount: 24,
        description: 'Café + salgado na parada',
        createdAt: now.toISOString(),
      });
    }
  }

  const d1 = `${y}-${m}-${String(Math.max(1, todayDay - 1)).padStart(2, '0')}`;
  const d2 = `${y}-${m}-${String(Math.max(1, todayDay - 2)).padStart(2, '0')}`;
  receipts.push(
    {
      id: 'demo_rec_1',
      date: d1,
      monthKey: `${y}-${m}`,
      quinzena: getQuinzena(d1),
      envioCount: 142,
      baseCount: 142,
      diff: 0,
      isMatch: true,
      createdAt: now.toISOString(),
    },
    {
      id: 'demo_rec_2',
      date: d2,
      monthKey: `${y}-${m}`,
      quinzena: getQuinzena(d2),
      envioCount: 185,
      baseCount: 183,
      diff: -2,
      isMatch: false,
      observation: '2 volumes ficaram pendentes na esteira da base',
      createdAt: now.toISOString(),
    }
  );

  return { days, expenses, receipts };
}

export interface DriverBadge {
  id: string;
  title: string;
  desc: string;
  category: 'rotas' | 'metas' | 'full' | 'perfil';
  unlocked: boolean;
  xpReward: number;
}

export type FrameTier = 'bronze' | 'prata' | 'ouro' | 'lenda';

export interface DriverProgression {
  xp: number;
  level: number;
  levelTitle: string;
  frameTier: FrameTier;
  nextLevelXp: number | null;
  progressPct: number;
  totalRoutesAllTime: number;
  totalDoubleDays: number;
  totalGrossAllTime: number;
  totalFullMatches: number;
  badges: DriverBadge[];
}

const LEVELS = [
  { level: 1, title: 'Iniciante de Pista', minXp: 0, tier: 'bronze' as FrameTier },
  { level: 2, title: 'Parceiro Full', minXp: 300, tier: 'prata' as FrameTier },
  { level: 3, title: 'Veterano da Coleta', minXp: 800, tier: 'ouro' as FrameTier },
  { level: 4, title: 'Capitão do Trecho', minXp: 1600, tier: 'ouro' as FrameTier },
  { level: 5, title: 'Lenda Zolva', minXp: 3000, tier: 'lenda' as FrameTier },
];

function computeBestStreak(workedDates: string[]): number {
  if (workedDates.length === 0) return 0;
  const sorted = Array.from(new Set(workedDates)).sort();
  let best = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(`${sorted[i - 1]}T12:00:00`).getTime();
    const curr = new Date(`${sorted[i]}T12:00:00`).getTime();
    if (Math.round((curr - prev) / 86400000) === 1) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 1;
    }
  }
  return best;
}

export function computeDriverProgression(
  days: Record<string, DayRecord>,
  receipts: FullReceiptRecord[],
  settings: DriverSettings,
  expenses: ExpenseRecord[] = [],
  nfseStatus: Record<string, FortnightNfseStatus> = {},
  dasPaidMonths: Record<string, boolean> = {}
): DriverProgression {
  const today = getTodayStr();
  const currentMonth = getMonthKey(today);
  const currentQuinzena = getQuinzena(today);

  const workedAll = Object.values(days).filter((d) => d.status === 'worked');
  const totalRoutesAllTime = workedAll.reduce((acc, d) => acc + getRouteCount(d), 0);
  const totalDoubleDays = workedAll.filter((d) => getRouteCount(d) === 2).length;
  const totalGrossAllTime = workedAll.reduce((acc, d) => acc + d.routeValue, 0);
  const totalFullMatches = receipts.filter((r) => r.isMatch).length;
  const bestStreak = computeBestStreak(workedAll.map((d) => d.date));

  const realRefuelsCount = expenses.filter(
    (e) => e.category === 'diesel' && (e.liters || 0) > 0 && (e.kmDriven || 0) > 0
  ).length;
  const hasEmittedNfse = Object.values(nfseStatus).some((n) => n.emitted);
  const hasPaidDas = Object.values(dasPaidMonths).some(Boolean);

  const monthWorked = workedAll.filter((d) => d.date.startsWith(currentMonth));
  const monthRoutes = monthWorked.reduce((acc, d) => acc + getRouteCount(d), 0);
  const monthGross = monthWorked.reduce((acc, d) => acc + d.routeValue, 0);
  const fortnightRoutes = monthWorked
    .filter((d) => getQuinzena(d.date) === currentQuinzena)
    .reduce((acc, d) => acc + getRouteCount(d), 0);
  const weeklyRoutes = workedAll
    .filter((d) => isDateInCurrentWeek(d.date, today))
    .reduce((acc, d) => acc + getRouteCount(d), 0);

  const modsCount = settings.truckMods?.length ?? 0;

  const badges: DriverBadge[] = [
    {
      id: 'truck_profile',
      title: 'Bruto na Garagem',
      desc: 'Cadastrou caminhão, placa e foto',
      category: 'perfil',
      unlocked: Boolean(settings.truckModel && settings.truckPlate && settings.truckPhotoId),
      xpReward: 100,
    },
    {
      id: 'bruto_qualificado',
      title: 'Bruto Qualificado',
      desc: 'Foto + placa + 3 modificações no caminhão',
      category: 'perfil',
      unlocked: Boolean(settings.truckPhotoId && settings.truckPlate && modsCount >= 3),
      xpReward: 150,
    },
    {
      id: 'poeta_asfalto',
      title: 'Poeta do Asfalto',
      desc: 'Colocou frase de para-choque no perfil',
      category: 'perfil',
      unlocked: Boolean(settings.bumperPhrase && settings.bumperPhrase.trim().length >= 5),
      xpReward: 80,
    },
    {
      id: 'first_route',
      title: 'Partida Dada',
      desc: 'Completou a 1ª rota',
      category: 'rotas',
      unlocked: totalRoutesAllTime >= 1,
      xpReward: 50,
    },
    {
      id: 'double_shift',
      title: 'Rei da Segundinha',
      desc: 'Fez 2 saídas no mesmo dia',
      category: 'rotas',
      unlocked: totalDoubleDays >= 1,
      xpReward: 150,
    },
    {
      id: 'streak_5',
      title: 'Sequência de Fogo',
      desc: '5 dias seguidos rodando sem folga',
      category: 'rotas',
      unlocked: bestStreak >= 5,
      xpReward: 250,
    },
    {
      id: 'routes_10',
      title: 'Pé na Estrada',
      desc: '10 rotas acumuladas',
      category: 'rotas',
      unlocked: totalRoutesAllTime >= 10,
      xpReward: 200,
    },
    {
      id: 'routes_25',
      title: 'Motorista Raiz',
      desc: '25 rotas acumuladas',
      category: 'rotas',
      unlocked: totalRoutesAllTime >= 25,
      xpReward: 350,
    },
    {
      id: 'routes_50',
      title: 'Mestre do Full',
      desc: '50 rotas acumuladas',
      category: 'rotas',
      unlocked: totalRoutesAllTime >= 50,
      xpReward: 600,
    },
    {
      id: 'goal_week',
      title: 'Semana Cravada',
      desc: `Bateu a meta semanal (${settings.weeklyRoutesGoal || 6} rotas)`,
      category: 'metas',
      unlocked: weeklyRoutes >= (settings.weeklyRoutesGoal || 6),
      xpReward: 200,
    },
    {
      id: 'goal_fortnight',
      title: 'Quinzena Fechada',
      desc: `Bateu a meta quinzenal (${settings.fortnightRoutesGoal || 13} rotas)`,
      category: 'metas',
      unlocked: fortnightRoutes >= (settings.fortnightRoutesGoal || 13),
      xpReward: 350,
    },
    {
      id: 'goal_month',
      title: 'Meta do Mês Batida',
      desc: `Atingiu ${formatBRL(settings.monthlyGoal || 8000)} ou ${settings.monthlyRoutesGoal || 26} rotas`,
      category: 'metas',
      unlocked:
        monthGross >= (settings.monthlyGoal || 8000) ||
        monthRoutes >= (settings.monthlyRoutesGoal || 26),
      xpReward: 500,
    },
    {
      id: 'full_blindado',
      title: 'Full Blindado',
      desc: '5+ conferências Full sem divergência',
      category: 'full',
      unlocked: totalFullMatches >= 5,
      xpReward: 250,
    },
    {
      id: 'sniper_full',
      title: 'Sniper do Full',
      desc: '10+ conferências Full sem divergência',
      category: 'full',
      unlocked: totalFullMatches >= 10,
      xpReward: 400,
    },
    {
      id: 'mestre_diesel',
      title: 'Mestre do Diesel',
      desc: '3+ abastecimentos reais (km/L)',
      category: 'metas',
      unlocked: realRefuelsCount >= 3,
      xpReward: 180,
    },
    {
      id: 'mei_blindado',
      title: 'MEI em Dia',
      desc: 'Emitiu NFS-e e pagou o DAS do mês',
      category: 'metas',
      unlocked: hasEmittedNfse && hasPaidDas,
      xpReward: 200,
    },
  ];

  const badgeXp = badges.filter((b) => b.unlocked).reduce((acc, b) => acc + b.xpReward, 0);
  const xp =
    totalRoutesAllTime * 40 + totalDoubleDays * 25 + totalFullMatches * 20 + badgeXp;

  let current = LEVELS[0];
  let next: (typeof LEVELS)[number] | null = LEVELS[1];
  for (let i = 0; i < LEVELS.length; i++) {
    if (xp >= LEVELS[i].minXp) {
      current = LEVELS[i];
      next = LEVELS[i + 1] ?? null;
    }
  }

  const progressPct = next
    ? Math.min(100, ((xp - current.minXp) / (next.minXp - current.minXp)) * 100)
    : 100;

  return {
    xp,
    level: current.level,
    levelTitle: current.title,
    frameTier: current.tier,
    nextLevelXp: next ? next.minXp : null,
    progressPct,
    totalRoutesAllTime,
    totalDoubleDays,
    totalGrossAllTime,
    totalFullMatches,
    badges,
  };
}
