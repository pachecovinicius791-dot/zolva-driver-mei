import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  CheckSquare,
  Coffee,
  Fuel,
  Milestone,
  Plus,
  Receipt,
  Sparkles,
  Square,
  Target,
  TrendingUp,
  Trophy,
  Truck,
  Wand2,
  XCircle,
} from 'lucide-react';
import type {
  DailyChecklist,
  DayRecord,
  DriverSettings,
  ExpenseCategory,
  ExpenseRecord,
  FullReceiptRecord,
  RouteStop,
} from '../types';
import {
  computeDriverProgression,
  formatBRL,
  formatDateBR,
  getHumorousMessage,
  getMonthKey,
  getQuinzena,
  getRouteCount,
  getTodayStr,
  isDateInCurrentWeek,
} from '../utils/storage';

interface TodayTabProps {
  section?: 'overview' | 'launches';
  settings: DriverSettings;
  days: Record<string, DayRecord>;
  expenses: ExpenseRecord[];
  receipts: FullReceiptRecord[];
  stops: RouteStop[];
  checklist: DailyChecklist;
  theme: 'dark' | 'light';
  onSetDayStatus: (
    date: string,
    status: 'worked' | 'off',
    routesCount?: number,
    customTotalValue?: number
  ) => void;
  onAddExpense: (exp: Omit<ExpenseRecord, 'id' | 'createdAt'>) => void;
  onDeleteExpense?: (id: string) => void;
  onUpdateSettings: (partial: Partial<DriverSettings>) => void;
  onToggleChecklist: (field: keyof Omit<DailyChecklist, 'date'>) => void;
  onLoadDemo: () => void;
  onGoToProfile: () => void;
  onTriggerAlert: (kind: '09:00' | '12:00' | '15:30') => void;
  onRequestNotifyPermission: () => void;
  notifyPermission: NotificationPermission | 'unsupported';
}

export const TodayTab: React.FC<TodayTabProps> = ({
  section = 'overview',
  settings,
  days,
  expenses,
  receipts,
  stops,
  checklist: _checklist,
  theme,
  onSetDayStatus,
  onAddExpense,
  onDeleteExpense,
  onUpdateSettings,
  onToggleChecklist: _onToggleChecklist,
  onLoadDemo,
  onGoToProfile,
  onTriggerAlert,
  onRequestNotifyPermission,
  notifyPermission,
}) => {
  const today = getTodayStr();
  const currentMonth = getMonthKey(today);
  const currentQuinzena = getQuinzena(today);
  const todayRecord = days[today];
  const todayRoutes = getRouteCount(todayRecord);

  const [quickAmount, setQuickAmount] = useState('');
  const [quickDesc, setQuickDesc] = useState('');
  const [quickCat, setQuickCat] = useState<ExpenseCategory>('snack');
  const [editingGoal, setEditingGoal] = useState(false);
  const [editingSnacksBudget, setEditingSnacksBudget] = useState(false);
  const [customTodayPrice, setCustomTodayPrice] = useState('');

  const cardClass = theme === 'dark' ? 'zolva-glass' : 'zolva-glass-light';
  const inputBg =
    theme === 'dark'
      ? 'bg-black/40 border-purple-500/20 text-white placeholder:text-zinc-500'
      : 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400';
  const subCard =
    theme === 'dark'
      ? 'bg-black/30 border-white/[0.06]'
      : 'bg-zinc-50 border-zinc-200/80';

  const monthWorked = Object.values(days).filter(
    (d) => d.date.startsWith(currentMonth) && d.status === 'worked'
  );
  const fortnightWorked = monthWorked.filter((d) => getQuinzena(d.date) === currentQuinzena);

  const monthRoutesCount = monthWorked.reduce((acc, d) => acc + getRouteCount(d), 0);
  const fortnightRoutesCount = fortnightWorked.reduce((acc, d) => acc + getRouteCount(d), 0);
  const weeklyRoutesCount = Object.values(days)
    .filter((d) => d.status === 'worked' && isDateInCurrentWeek(d.date, today))
    .reduce((acc, d) => acc + getRouteCount(d), 0);

  const monthGross = monthWorked.reduce((acc, d) => acc + d.routeValue, 0);
  const fortnightGross = fortnightWorked.reduce((acc, d) => acc + d.routeValue, 0);

  const monthExpenses = expenses.filter((e) => e.date.startsWith(currentMonth));
  const monthDiesel = monthExpenses
    .filter((e) => e.category === 'diesel')
    .reduce((acc, e) => acc + e.amount, 0);
  const monthSnacks = monthExpenses
    .filter((e) => e.category === 'snack')
    .reduce((acc, e) => acc + e.amount, 0);
  const monthOther = monthExpenses
    .filter((e) => e.category === 'toll' || e.category === 'other')
    .reduce((acc, e) => acc + e.amount, 0);

  const monthTotalExpenses = monthDiesel + monthSnacks + monthOther;
  const monthNet = monthGross - monthTotalExpenses;

  // Current Fortnight (Quinzena) complete breakdown
  const fortnightExpenses = monthExpenses.filter((e) => getQuinzena(e.date) === currentQuinzena);
  const fortnightDiesel = fortnightExpenses
    .filter((e) => e.category === 'diesel')
    .reduce((acc, e) => acc + e.amount, 0);
  const fortnightSnacks = fortnightExpenses
    .filter((e) => e.category === 'snack')
    .reduce((acc, e) => acc + e.amount, 0);
  const fortnightOther = fortnightExpenses
    .filter((e) => e.category === 'toll' || e.category === 'other')
    .reduce((acc, e) => acc + e.amount, 0);
  const fortnightTotalDiscounts = fortnightDiesel + fortnightSnacks + fortnightOther;
  const fortnightNet = fortnightGross - fortnightTotalDiscounts;

  const todayExpenses = expenses.filter((e) => e.date === today);
  const todayReceipts = receipts.filter((r) => r.date === today);

  const autoRouteDone = todayRecord?.status === 'worked';
  const autoEnvioDone = todayReceipts.some((r) => r.envioCount > 0);
  const autoBasePhotoDone = todayReceipts.some((r) => Boolean(r.basePhotoId));
  const autoFullMatchDone = todayReceipts.some((r) => r.isMatch);
  const autoExpenseDone = todayExpenses.length > 0;

  // Goal Thermometer
  const goal = settings.monthlyGoal > 0 ? settings.monthlyGoal : 8000;
  const goalPct = Math.min(100, (monthGross / goal) * 100);
  const remainingForGoal = Math.max(0, goal - monthGross);
  const routesNeeded = Math.ceil(remainingForGoal / (settings.routeValue || 322));

  // Financial Chart proportions
  const chartBase = Math.max(monthGross, monthTotalExpenses, 1);
  const dieselPct = Math.min(100, (monthDiesel / chartBase) * 100);
  const snacksPct = Math.min(100, (monthSnacks / chartBase) * 100);
  const otherPct = Math.min(100, (monthOther / chartBase) * 100);
  const netPct = Math.max(0, Math.min(100, (monthNet / chartBase) * 100));

  const progression = computeDriverProgression(days, receipts, settings, expenses);
  const unlockedCount = progression.badges.filter((b) => b.unlocked).length;

  // 2nd Route Profit Radar
  const routeKm = stops.reduce((acc, s) => acc + (Number(s.km) || 0), 0);
  const estimated2ndDiesel =
    (routeKm / (settings.truckKmPerLiter > 0 ? settings.truckKmPerLiter : 4.5)) *
    settings.dieselPrice;
  const estimated2ndNet = settings.routeValue - estimated2ndDiesel;
  const hasAnyData = Object.keys(days).length > 0;

  const handleQuickExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(quickAmount.replace(',', '.'));
    if (isNaN(val) || val <= 0) return;
    const defaultLabel =
      quickCat === 'diesel'
        ? 'Abastecimento Diesel'
        : quickCat === 'snack'
        ? 'Café / Lanche na rua'
        : quickCat === 'toll'
        ? 'Pedágio'
        : 'Outro gasto';
    onAddExpense({
      date: today,
      category: quickCat,
      amount: val,
      description: quickDesc.trim() || defaultLabel,
    });
    setQuickAmount('');
    setQuickDesc('');
  };

  const renderCategoryIcon = (cat: ExpenseCategory) => {
    if (cat === 'diesel') return <Fuel className="h-3.5 w-3.5 text-amber-400 shrink-0" />;
    if (cat === 'snack') return <Coffee className="h-3.5 w-3.5 text-rose-400 shrink-0" />;
    return <Milestone className="h-3.5 w-3.5 text-purple-400 shrink-0" />;
  };

  const snacksBudget = settings.snacksBudget > 0 ? settings.snacksBudget : 300;
  const snacksBudgetPct = Math.min(100, (monthSnacks / snacksBudget) * 100);

  return (
    <div className="space-y-6 pb-28 lg:pb-10">
      {/* Optional Demo Banner on first open */}
      {!hasAnyData && (
        <div className={`${cardClass} rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 border border-purple-500/30`}>
          <div className="flex items-center gap-2.5">
            <Wand2 className="h-4 w-4 text-purple-400 shrink-0" />
            <p className="text-xs text-zinc-300">
              Primeira vez aqui? Carregue uma <b>semana de exemplo</b> para ver os gráficos, quinzena e selos funcionando.
            </p>
          </div>
          <button
            onClick={onLoadDemo}
            className="zolva-btn-purple rounded-xl px-3.5 py-2 text-xs font-bold shrink-0"
          >
            Carregar Exemplo
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Column: Daily Route Dispatch (Overview) OR Quick Expense + Checklist (Launches) */}
      <div className="lg:col-span-7 space-y-6">
        {section === 'overview' && (
        <div className={`${cardClass} rounded-2xl p-5 sm:p-6`}>
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-300">
                <Truck className="h-5 w-5" />
              </div>
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                  Operação Diária • {formatDateBR(today)}
                </p>
                <h2 className="font-display text-lg font-bold">
                  {todayRoutes === 2
                    ? `2 Rotas Confirmadas (+${formatBRL(todayRecord.routeValue)})`
                    : todayRoutes === 1
                    ? `1ª Rota Confirmada (+${formatBRL(todayRecord.routeValue)})`
                    : todayRecord?.status === 'off'
                    ? 'Folga Registrada (X no calendário)'
                    : 'Confirmação Pendente (09:00)'}
                </h2>
              </div>
            </div>
            <span className="font-mono rounded-full border border-purple-500/30 bg-purple-500/15 px-3 py-1 text-[11px] font-semibold text-purple-300">
              {currentQuinzena}ª Quinzena
            </span>
          </div>

          <div className={`${subCard} rounded-xl border p-3.5 mb-4 flex flex-wrap items-center justify-between gap-2`}>
            <p className="text-xs text-zinc-400 leading-relaxed italic">
              "{getHumorousMessage(today)}"
            </p>
            {todayRoutes < 2 && todayRecord?.status !== 'off' && (
              <span className="font-num text-[11px] font-semibold text-emerald-400">
                Radar 2ª Saída ({routeKm.toFixed(0)} km): +{formatBRL(estimated2ndNet)} livre
              </span>
            )}
          </div>

          <div className="mb-3 flex items-center gap-2">
            <label className="text-[11px] text-zinc-400 whitespace-nowrap">
              Valor diferente hoje (opcional):
            </label>
            <input
              type="number"
              step="0.01"
              inputMode="decimal"
              placeholder={`Padrão: R$ ${settings.routeValue}`}
              value={customTodayPrice}
              onChange={(e) => setCustomTodayPrice(e.target.value)}
              className={`${inputBg} font-num w-40 rounded-xl border px-3 py-1.5 text-xs focus:border-purple-500 focus:outline-none`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              onClick={() => {
                const custom = parseFloat(customTodayPrice.replace(',', '.'));
                onSetDayStatus(today, 'worked', 1, !isNaN(custom) && custom > 0 ? custom : undefined);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-3 text-xs font-bold transition ${
                todayRoutes === 1
                  ? 'zolva-btn-purple'
                  : 'border border-purple-500/30 bg-purple-500/10 text-purple-300 hover:bg-purple-500/20'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              1ª Rota (<span className="font-num">{formatBRL(settings.routeValue)}</span>)
            </button>

            <button
              onClick={() => {
                const custom = parseFloat(customTodayPrice.replace(',', '.'));
                onSetDayStatus(today, 'worked', 2, !isNaN(custom) && custom > 0 ? custom : undefined);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-3 text-xs font-bold transition ${
                todayRoutes === 2
                  ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/25'
                  : 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
              }`}
            >
              <Plus className="h-4 w-4 shrink-0" />
              2ª Saída (<span className="font-num">{formatBRL(settings.routeValue * 2)}</span>)
            </button>

            <button
              onClick={() => onSetDayStatus(today, 'off', 0)}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-3 text-xs font-bold transition ${
                todayRecord?.status === 'off'
                  ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20'
                  : 'border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20'
              }`}
            >
              <XCircle className="h-4 w-4 shrink-0" />
              Folga (Marcar X)
            </button>
          </div>

          <div className="mt-4 pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => onTriggerAlert('09:00')}
                className="inline-flex items-center gap-1 rounded-lg border border-purple-500/25 bg-purple-500/10 px-2.5 py-1 text-[11px] font-semibold text-purple-300 hover:bg-purple-500/20"
              >
                <Bell className="h-3 w-3" /> 09:00
              </button>
              <button
                onClick={() => onTriggerAlert('12:00')}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20"
              >
                <Trophy className="h-3 w-3" /> 12:00 Conquista
              </button>
              <button
                onClick={() => onTriggerAlert('15:30')}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
              >
                <Sparkles className="h-3 w-3" /> 15:30 Segundinha
              </button>
            </div>
            {notifyPermission !== 'granted' && notifyPermission !== 'unsupported' ? (
              <button
                onClick={onRequestNotifyPermission}
                className="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-zinc-300 hover:bg-white/10 transition"
              >
                Ativar push no celular
              </button>
            ) : notifyPermission === 'granted' ? (
              <span className="font-mono text-[10px] text-purple-300">
                Alertas 09h • 12h • 15:30 ativos
              </span>
            ) : null}
          </div>
        </div>
        )}

        {/* Quick Expense Logger (shown in Launches or on mobile Overview) */}
        <div className={`${cardClass} rounded-2xl p-5 sm:p-6 ${section === 'overview' ? 'lg:hidden' : ''}`}>
          <h3 className="font-display text-sm font-bold mb-3.5 flex items-center gap-2">
            <Receipt className="h-4 w-4 text-purple-400" />
            Lançamento Rápido de Gastos (Hoje)
          </h3>

          <div className="grid grid-cols-3 gap-2 mb-3.5">
            <button
              type="button"
              onClick={() => setQuickCat('diesel')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold border transition ${
                quickCat === 'diesel'
                  ? 'bg-amber-500/15 border-amber-400/60 text-amber-300'
                  : 'border-white/[0.07] bg-black/20 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Fuel className="h-3.5 w-3.5" /> Diesel
            </button>
            <button
              type="button"
              onClick={() => setQuickCat('snack')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold border transition ${
                quickCat === 'snack'
                  ? 'bg-rose-500/15 border-rose-400/60 text-rose-300'
                  : 'border-white/[0.07] bg-black/20 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Coffee className="h-3.5 w-3.5" /> Alimentação
            </button>
            <button
              type="button"
              onClick={() => setQuickCat('toll')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold border transition ${
                quickCat === 'toll'
                  ? 'bg-purple-500/20 border-purple-400/60 text-purple-300'
                  : 'border-white/[0.07] bg-black/20 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Milestone className="h-3.5 w-3.5" /> Pedágio
            </button>
          </div>

          <form onSubmit={handleQuickExpense} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="number"
              step="0.01"
              inputMode="decimal"
              placeholder="Valor (R$)"
              value={quickAmount}
              onChange={(e) => setQuickAmount(e.target.value)}
              className={`${inputBg} font-num sm:w-32 rounded-xl border px-3.5 py-2.5 text-sm focus:border-purple-500 focus:outline-none`}
            />
            <input
              type="text"
              placeholder={
                quickCat === 'snack'
                  ? 'Ex: Café e lanche na parada'
                  : quickCat === 'diesel'
                  ? 'Ex: Posto Shell / Ipiranga'
                  : 'Descrição do gasto'
              }
              value={quickDesc}
              onChange={(e) => setQuickDesc(e.target.value)}
              className={`${inputBg} flex-1 rounded-xl border px-3.5 py-2.5 text-sm focus:border-purple-500 focus:outline-none`}
            />
            <button
              type="submit"
              className="zolva-btn-purple inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold"
            >
              <Plus className="h-4 w-4" />
              Lançar
            </button>
          </form>

          {todayExpenses.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-white/[0.06] pt-3.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Movimentações de Hoje
              </p>
              {todayExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className={`${subCard} flex items-center justify-between text-xs rounded-xl border px-3 py-2`}
                >
                  <span className="flex items-center gap-2 truncate">
                    {renderCategoryIcon(exp.category)}
                    <span className="truncate">{exp.description}</span>
                  </span>
                  <div className="flex items-center gap-2 ml-2">
                    <span className="font-num font-semibold text-rose-400">
                      -{formatBRL(exp.amount)}
                    </span>
                    {onDeleteExpense && (
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(exp.id)}
                        className="text-zinc-500 hover:text-rose-400 text-xs font-bold"
                        title="Excluir gasto"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Daily Anti-Loss Checklist & Level Shortcut */}
        <div className={`${cardClass} rounded-2xl p-5 space-y-3`}>
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-purple-400" />
              Checklist da Operação (Hoje)
            </h3>
            <button
              onClick={onGoToProfile}
              className="inline-flex items-center gap-1.5 rounded-full border border-purple-500/30 bg-purple-500/15 px-3 py-1 text-[11px] font-bold text-purple-200 hover:bg-purple-500/25 transition"
            >
              <Trophy className="h-3 w-3 text-amber-400" />
              Nível {progression.level} • {unlockedCount}/{progression.badges.length} selos
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              { key: 'route', label: 'Rota de hoje confirmada', checked: autoRouteDone },
              { key: 'envio', label: 'Bipadagem Envio Logistics salva', checked: autoEnvioDone },
              { key: 'base', label: 'Foto do comprovante da base', checked: autoBasePhotoDone },
              { key: 'match', label: 'Conferência Full batida (Positivo)', checked: autoFullMatchDone },
              { key: 'expense', label: 'Diesel ou gasto de rua lançado', checked: autoExpenseDone },
            ].map((item) => (
              <div
                key={item.key}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition select-none ${
                  item.checked
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                    : 'border-white/[0.06] bg-black/25 text-zinc-400'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {item.checked ? (
                    <CheckSquare className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Square className="h-4 w-4 text-zinc-500 shrink-0" />
                  )}
                  <span className={`truncate ${item.checked ? 'font-semibold' : ''}`}>
                    {item.label}
                  </span>
                </span>
                <span
                  className={`font-mono text-[9px] uppercase px-1.5 py-0.5 rounded shrink-0 ${
                    item.checked
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-purple-500/15 text-purple-300'
                  }`}
                >
                  {item.checked ? 'Feito' : 'Auto'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Column: Goal Thermometer + Financial Chart + MEI Overview */}
      <div className="lg:col-span-5 space-y-5">
        {/* Goal Thermometer */}
        <div className={`${cardClass} rounded-2xl p-5`}>
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Target className="h-4 w-4 text-purple-400" />
              Termômetro da Meta Mensal
            </h3>
            <button
              onClick={() => setEditingGoal(!editingGoal)}
              className="text-[11px] text-purple-300 hover:underline font-semibold"
            >
              {editingGoal ? 'Salvar' : 'Ajustar meta'}
            </button>
          </div>

          {editingGoal && (
            <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/30 p-3 text-xs">
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Meta Mensal (R$)</label>
                <input
                  type="number"
                  value={settings.monthlyGoal}
                  onChange={(e) =>
                    onUpdateSettings({ monthlyGoal: parseFloat(e.target.value) || 8000 })
                  }
                  className={`${inputBg} font-num w-full rounded-lg border px-2.5 py-1.5 text-xs`}
                />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Rotas / Semana</label>
                <input
                  type="number"
                  value={settings.weeklyRoutesGoal}
                  onChange={(e) =>
                    onUpdateSettings({ weeklyRoutesGoal: parseInt(e.target.value, 10) || 6 })
                  }
                  className={`${inputBg} font-num w-full rounded-lg border px-2.5 py-1.5 text-xs`}
                />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Rotas / Quinzena</label>
                <input
                  type="number"
                  value={settings.fortnightRoutesGoal}
                  onChange={(e) =>
                    onUpdateSettings({ fortnightRoutesGoal: parseInt(e.target.value, 10) || 13 })
                  }
                  className={`${inputBg} font-num w-full rounded-lg border px-2.5 py-1.5 text-xs`}
                />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Rotas / Mês</label>
                <input
                  type="number"
                  value={settings.monthlyRoutesGoal}
                  onChange={(e) =>
                    onUpdateSettings({ monthlyRoutesGoal: parseInt(e.target.value, 10) || 26 })
                  }
                  className={`${inputBg} font-num w-full rounded-lg border px-2.5 py-1.5 text-xs`}
                />
              </div>
            </div>
          )}

          <div className="flex items-baseline justify-between mb-2">
            <span className="font-num text-lg font-extrabold text-purple-300">
              {formatBRL(monthGross)}
            </span>
            <span className="font-num text-xs text-zinc-400">
              Meta: {formatBRL(goal)} ({goalPct.toFixed(0)}%)
            </span>
          </div>

          <div className="h-3 w-full rounded-full bg-black/50 overflow-hidden border border-purple-500/20">
            <div
              className="h-full rounded-full bg-gradient-to-r from-purple-600 via-purple-400 to-emerald-400 transition-all duration-500"
              style={{ width: `${goalPct}%` }}
            />
          </div>

          <p className="text-xs text-zinc-400 mt-2">
            {remainingForGoal === 0
              ? 'Meta financeira batida! Todo valor extra agora é lucro bônus.'
              : `Faltam ${formatBRL(remainingForGoal)} (${routesNeeded} rota(s) de ${formatBRL(
                  settings.routeValue
                )}).`}
          </p>

          {/* Route Count Goals (Weekly / Fortnight / Monthly) */}
          <div className="mt-4 pt-3.5 border-t border-white/[0.06] grid grid-cols-3 gap-2">
            {[
              {
                label: 'Semanal',
                current: weeklyRoutesCount,
                target: settings.weeklyRoutesGoal || 6,
                barColor: 'bg-sky-400',
              },
              {
                label: 'Quinzenal',
                current: fortnightRoutesCount,
                target: settings.fortnightRoutesGoal || 13,
                barColor: 'bg-purple-400',
              },
              {
                label: 'Mensal',
                current: monthRoutesCount,
                target: settings.monthlyRoutesGoal || 26,
                barColor: 'bg-emerald-400',
              },
            ].map((item) => {
              const pct = Math.min(100, (item.current / item.target) * 100);
              const left = Math.max(0, item.target - item.current);
              return (
                <div key={item.label} className={`${subCard} rounded-xl border p-2.5`}>
                  <div className="flex items-center justify-between text-[10px] text-zinc-400 mb-1">
                    <span>{item.label}</span>
                    <span className="font-num font-bold text-zinc-200">
                      {item.current}/{item.target}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-black/50 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${item.barColor} transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[9.5px] text-zinc-500 mt-1">
                    {left === 0 ? 'Batida!' : `Faltam ${left}`}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Fortnight Complete P&L Card (Quinzena Atual) */}
        <div className={`${cardClass} rounded-2xl p-5 space-y-3`}>
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Receipt className="h-4 w-4 text-purple-400" />
              Fechamento da {currentQuinzena}ª Quinzena
            </h3>
            <span className="font-num rounded-full bg-purple-500/15 border border-purple-500/30 px-2.5 py-0.5 text-[11px] font-bold text-purple-300">
              {fortnightRoutesCount} rota(s)
            </span>
          </div>

          <div className={`${subCard} rounded-xl border p-3.5 space-y-2 text-xs`}>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300 font-medium">Faturamento Bruto ({fortnightRoutesCount}x)</span>
              <span className="font-num font-bold text-purple-300">{formatBRL(fortnightGross)}</span>
            </div>
            <div className="flex items-center justify-between text-amber-300/90">
              <span>(-) Diesel na quinzena</span>
              <span className="font-num font-semibold">-{formatBRL(fortnightDiesel)}</span>
            </div>
            <div className="flex items-center justify-between text-rose-300/90">
              <span>(-) Besteirinhas / Alimentação</span>
              <span className="font-num font-semibold">-{formatBRL(fortnightSnacks)}</span>
            </div>
            <div className="flex items-center justify-between text-zinc-400">
              <span>(-) Pedágios / Outros descontos</span>
              <span className="font-num font-semibold">-{formatBRL(fortnightOther)}</span>
            </div>
            <div className="border-t border-white/10 pt-2 flex items-center justify-between">
              <span className="font-display font-bold text-white">Lucro Real da Quinzena</span>
              <span
                className={`font-num text-base font-extrabold ${
                  fortnightNet >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatBRL(fortnightNet)}
              </span>
            </div>
          </div>
        </div>

        {/* MEI Financial Overview & Visual Chart */}
        <div className={`${cardClass} rounded-2xl p-5 sm:p-6`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-purple-400" />
              Resultado Líquido MEI (Mês)
            </h3>
            <span className="font-mono text-xs text-zinc-400">{monthRoutesCount} rota(s)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 mb-4">
            <div className={`${subCard} rounded-xl border p-4`}>
              <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-mono">
                Lucro Líquido Real
              </p>
              <p
                className={`font-num text-2xl font-bold mt-1 ${
                  monthNet >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatBRL(monthNet)}
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                Bruto ({formatBRL(monthGross)}) menos diesel e rua
              </p>
            </div>

            <div className={`${subCard} rounded-xl border p-4`}>
              <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-mono">
                Faturamento {currentQuinzena}ª Quinzena
              </p>
              <p className="font-num text-xl font-bold text-purple-400 mt-1">
                {formatBRL(fortnightGross)}
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                {fortnightRoutesCount} rota(s) acumuladas no período
              </p>
            </div>
          </div>

          {/* Visual Bar Chart */}
          <div className={`${subCard} rounded-xl border p-4 space-y-2.5`}>
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <BarChart3 className="h-3.5 w-3.5 text-purple-400" />
              Raio-X do Faturamento
            </p>
            {[
              { label: 'Lucro Líquido', val: monthNet, pct: netPct, color: 'bg-emerald-400' },
              { label: 'Diesel', val: monthDiesel, pct: dieselPct, color: 'bg-amber-400' },
              { label: 'Alimentação / Rua', val: monthSnacks, pct: snacksPct, color: 'bg-rose-400' },
              { label: 'Pedágios / Outros', val: monthOther, pct: otherPct, color: 'bg-purple-400' },
            ].map((bar) => (
              <div key={bar.label} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-300">{bar.label}</span>
                  <span className="font-num font-semibold text-zinc-200">{formatBRL(bar.val)}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-black/50 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${bar.color} transition-all duration-500`}
                    style={{ width: `${bar.pct}%` }}
                  />
                </div>
              </div>
            ))}

            {/* Street Snacks Budget (Organizze style) */}
            <div className="pt-3 mt-2 border-t border-white/[0.06] space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-rose-300 font-semibold">
                  Limite de Besteirinhas ({formatBRL(monthSnacks)} / {formatBRL(snacksBudget)})
                </span>
                <button
                  type="button"
                  onClick={() => setEditingSnacksBudget(!editingSnacksBudget)}
                  className="text-purple-300 hover:underline font-semibold"
                >
                  {editingSnacksBudget ? 'OK' : 'Ajustar'}
                </button>
              </div>
              {editingSnacksBudget && (
                <div className="flex items-center gap-2 pb-1">
                  <span className="text-[11px] text-zinc-400">Teto mensal (R$):</span>
                  <input
                    type="number"
                    value={settings.snacksBudget}
                    onChange={(e) =>
                      onUpdateSettings({ snacksBudget: parseFloat(e.target.value) || 300 })
                    }
                    className={`${inputBg} font-num w-28 rounded-lg border px-2 py-1 text-xs`}
                  />
                </div>
              )}
              <div className="h-2 w-full rounded-full bg-black/50 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    snacksBudgetPct >= 90 ? 'bg-rose-500' : 'bg-rose-400'
                  }`}
                  style={{ width: `${snacksBudgetPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};
