export type DayStatus = 'worked' | 'off';

export interface DayRecord {
  date: string; // YYYY-MM-DD
  status: DayStatus;
  routesCount?: number; // 1 or 2 (default 1 when worked)
  routeValue: number; // total value for the day (e.g. 322 or 644)
  km?: number;
  note?: string;
  updatedAt: string;
}

export type ExpenseCategory = 'diesel' | 'snack' | 'toll' | 'other';

export interface ExpenseRecord {
  id: string;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  amount: number;
  description: string;
  liters?: number;
  kmDriven?: number;
  createdAt: string;
}

export interface FullReceiptRecord {
  id: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  quinzena: 1 | 2;
  envioCount: number;
  baseCount: number;
  diff: number; // baseCount - envioCount
  isMatch: boolean;
  envioPrintId?: string;
  basePhotoId?: string;
  ocrRawText?: string;
  observation?: string;
  createdAt: string;
}

export interface RouteStop {
  id: string;
  label: string;
  km: number;
}

export interface FavoriteRoute {
  id: string;
  name: string;
  stops: RouteStop[];
}

export type VehicleCategory = 'van' | 'vuc' | 'truck' | 'carreta';

export interface DriverSettings {
  profileRegistered: boolean;
  welcomeCompleted: boolean;
  driverName: string;
  phone: string;
  city: string;
  cnpj: string;
  vehicleCategory: VehicleCategory;
  truckModel: string;
  truckNickname: string;
  bumperPhrase: string;
  truckMods: string[];
  truckPlate: string;
  truckPhotoId: string;
  routeValue: number;
  monthlyGoal: number;
  snacksBudget: number;
  weeklyRoutesGoal: number;
  fortnightRoutesGoal: number;
  monthlyRoutesGoal: number;
  truckKmPerLiter: number;
  dieselPrice: number;
  notifyHour: number;
  notifyEnabled: boolean;
  meiAnnualLimit: number;
  nfseTomador: string;
}

export type FortnightPaymentStatus = 'pending' | 'waiting' | 'paid';

export interface FortnightNfseStatus {
  key: string; // YYYY-MM-Q1 or YYYY-MM-Q2
  emitted: boolean;
  emittedAt?: string;
  nfseNumber?: string;
  paymentStatus?: FortnightPaymentStatus;
  paidAt?: string;
  paidAmount?: number;
  pdfId?: string;
  pdfName?: string;
  pdfMime?: string;
  pdfUploadedAt?: string;
}

export interface DailyChecklist {
  date: string;
  envioPrint: boolean;
  basePaper: boolean;
  expensesLogged: boolean;
  sealChecked: boolean;
}

export interface FriendRankEntry {
  id: string;
  name: string;
  truck: string;
  level: number;
  levelTitle: string;
  xp: number;
  monthRoutes: number;
  doubleDays: number;
  updatedAt: string;
}

export type ActiveTab =
  | 'today'
  | 'launches'
  | 'calendar'
  | 'full'
  | 'diesel'
  | 'mei'
  | 'profile'
  | 'garage';
