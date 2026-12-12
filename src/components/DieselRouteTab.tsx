import React, { useState } from 'react';
import {
  Bookmark,
  Calculator,
  CheckCircle2,
  Fuel,
  Gauge,
  MapPin,
  Plus,
  Route,
  Star,
  Trash2,
} from 'lucide-react';
import type { DriverSettings, ExpenseRecord, FavoriteRoute, RouteStop } from '../types';
import { formatBRL, getTodayStr } from '../utils/storage';

interface DieselRouteTabProps {
  settings: DriverSettings;
  stops: RouteStop[];
  favoriteRoutes: FavoriteRoute[];
  expenses: ExpenseRecord[];
  theme: 'dark' | 'light';
  onSaveStops: (stops: RouteStop[]) => void;
  onSaveFavorites: (favs: FavoriteRoute[]) => void;
  onUpdateSettings: (partial: Partial<DriverSettings>) => void;
  onAddExpense: (exp: Omit<ExpenseRecord, 'id' | 'createdAt'>) => void;
}

export const DieselRouteTab: React.FC<DieselRouteTabProps> = ({
  settings,
  stops,
  favoriteRoutes,
  expenses,
  theme,
  onSaveStops,
  onSaveFavorites,
  onUpdateSettings,
  onAddExpense,
}) => {
  const [newLabel, setNewLabel] = useState('');
  const [newKm, setNewKm] = useState('');
  const [favName, setFavName] = useState('');
  const [reservePercent, setReservePercent] = useState(10);
  const [loggedFeedback, setLoggedFeedback] = useState(false);

  // Real refuel tracker
  const [realAmount, setRealAmount] = useState('');
  const [realLiters, setRealLiters] = useState('');
  const [realKmDriven, setRealKmDriven] = useState('');
  const [realSaved, setRealSaved] = useState(false);

  // Compute real km/L and R$/km from diesel expenses that have liters & kmDriven
  const realRefuels = expenses.filter(
    (e) => e.category === 'diesel' && (e.liters || 0) > 0 && (e.kmDriven || 0) > 0
  );
  const totalRealKm = realRefuels.reduce((acc, e) => acc + (e.kmDriven || 0), 0);
  const totalRealLiters = realRefuels.reduce((acc, e) => acc + (e.liters || 0), 0);
  const totalRealSpent = realRefuels.reduce((acc, e) => acc + e.amount, 0);
  const realAvgKmPerLiter = totalRealLiters > 0 ? totalRealKm / totalRealLiters : null;
  const realCostPerKm = totalRealKm > 0 ? totalRealSpent / totalRealKm : null;

  const handleSaveRealRefuel = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(realAmount.replace(',', '.'));
    const liters = parseFloat(realLiters.replace(',', '.'));
    const kmDriven = parseFloat(realKmDriven.replace(',', '.'));
    if (isNaN(amount) || amount <= 0 || isNaN(liters) || liters <= 0 || isNaN(kmDriven) || kmDriven <= 0) {
      return;
    }
    const avg = (kmDriven / liters).toFixed(2);
    onAddExpense({
      date: getTodayStr(),
      category: 'diesel',
      amount,
      liters,
      kmDriven,
      description: `Abastecimento real (${kmDriven} km / ${liters} L = ${avg} km/L)`,
    });
    setRealAmount('');
    setRealLiters('');
    setRealKmDriven('');
    setRealSaved(true);
    setTimeout(() => setRealSaved(false), 2500);
  };

  const cardClass = theme === 'dark' ? 'zolva-glass' : 'zolva-glass-light';
  const inputBg =
    theme === 'dark'
      ? 'bg-black/40 border-purple-500/20 text-white placeholder:text-zinc-500'
      : 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400';

  const baseKm = stops.reduce((acc, s) => acc + (Number(s.km) || 0), 0);
  const totalKmWithReserve = baseKm * (1 + reservePercent / 100);
  const kmPerLiter = settings.truckKmPerLiter > 0 ? settings.truckKmPerLiter : 4.5;
  const litersNeeded = totalKmWithReserve / kmPerLiter;
  const estimatedCost = litersNeeded * settings.dieselPrice;
  const routeNetAfterDiesel = settings.routeValue - estimatedCost;

  const handleAddStop = (e: React.FormEvent) => {
    e.preventDefault();
    const km = parseFloat(newKm.replace(',', '.'));
    if (isNaN(km) || km <= 0) return;
    const updated: RouteStop[] = [
      ...stops,
      {
        id: `stop_${Date.now()}`,
        label: newLabel.trim() || `Trecho ${stops.length + 1}`,
        km,
      },
    ];
    onSaveStops(updated);
    setNewLabel('');
    setNewKm('');
  };

  const handleDeleteStop = (id: string) => {
    onSaveStops(stops.filter((s) => s.id !== id));
  };

  const handleSaveAsFavorite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!favName.trim() || stops.length === 0) return;
    const newFav: FavoriteRoute = {
      id: `fav_${Date.now()}`,
      name: `${favName.trim()} (${baseKm.toFixed(0)} km)`,
      stops: stops.map((s) => ({ ...s })),
    };
    onSaveFavorites([newFav, ...favoriteRoutes]);
    setFavName('');
  };

  const handleLoadFavorite = (fav: FavoriteRoute) => {
    onSaveStops(fav.stops.map((s) => ({ ...s, id: `stop_${Date.now()}_${s.id}` })));
  };

  const handleDeleteFavorite = (id: string) => {
    onSaveFavorites(favoriteRoutes.filter((f) => f.id !== id));
  };

  const handleLogDieselExpense = () => {
    if (estimatedCost <= 0) return;
    onAddExpense({
      date: getTodayStr(),
      category: 'diesel',
      amount: Number(estimatedCost.toFixed(2)),
      liters: Number(litersNeeded.toFixed(1)),
      description: `Diesel rota (${totalKmWithReserve.toFixed(0)} km • ${litersNeeded.toFixed(1)} L)`,
    });
    setLoggedFeedback(true);
    setTimeout(() => setLoggedFeedback(false), 2500);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pb-24 lg:pb-8">
      {/* Left: Calculation + Parameters */}
      <div className="lg:col-span-5 space-y-5">
        <div className={`${cardClass} rounded-2xl p-5 space-y-4`}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold flex items-center gap-2">
              <Route className="h-4 w-4 text-purple-400" />
              Simulador de Rota & Diesel
            </h2>
            <span className="font-num text-xs font-semibold text-amber-400">
              {kmPerLiter} km/L
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl border border-white/[0.06] bg-black/30 p-3">
              <p className="font-mono text-[10px] uppercase text-zinc-400">KM (+{reservePercent}%)</p>
              <p className="font-num text-base font-bold text-purple-300 mt-1">
                {totalKmWithReserve.toFixed(1)}
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-black/30 p-3">
              <p className="font-mono text-[10px] uppercase text-zinc-400">Abastecer</p>
              <p className="font-num text-base font-bold text-amber-400 mt-1">
                {litersNeeded.toFixed(1)} L
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-black/30 p-3">
              <p className="font-mono text-[10px] uppercase text-zinc-400">Custo</p>
              <p className="font-num text-base font-bold text-rose-400 mt-1">
                {formatBRL(estimatedCost)}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-black/25 px-3.5 py-2.5 text-xs">
            <span className="text-zinc-400">
              Margem da rota (<span className="font-num">{formatBRL(settings.routeValue)}</span>):
            </span>
            <span
              className={`font-num font-bold ${
                routeNetAfterDiesel >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatBRL(routeNetAfterDiesel)}
            </span>
          </div>

          <button
            onClick={handleLogDieselExpense}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-xs font-bold text-slate-950 hover:bg-amber-400 transition"
          >
            <Fuel className="h-4 w-4" />
            {loggedFeedback
              ? 'Abastecimento lançado nos gastos de hoje'
              : `Lançar ${formatBRL(estimatedCost)} de Diesel hoje`}
          </button>
        </div>

        <div className={`${cardClass} rounded-2xl p-5 space-y-3`}>
          <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Calculator className="h-3.5 w-3.5 text-amber-400" />
            Parâmetros do Caminhão
          </h3>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Média (km/L)</label>
              <input
                type="number"
                step="0.1"
                value={settings.truckKmPerLiter}
                onChange={(e) =>
                  onUpdateSettings({ truckKmPerLiter: parseFloat(e.target.value) || 1 })
                }
                className={`${inputBg} font-num w-full rounded-xl border px-3 py-2 text-xs`}
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Diesel (R$/L)</label>
              <input
                type="number"
                step="0.01"
                value={settings.dieselPrice}
                onChange={(e) =>
                  onUpdateSettings({ dieselPrice: parseFloat(e.target.value) || 0 })
                }
                className={`${inputBg} font-num w-full rounded-xl border px-3 py-2 text-xs`}
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Margem (%)</label>
              <input
                type="number"
                step="5"
                value={reservePercent}
                onChange={(e) => setReservePercent(parseInt(e.target.value, 10) || 0)}
                className={`${inputBg} font-num w-full rounded-xl border px-3 py-2 text-xs`}
              />
            </div>
          </div>
        </div>

        {/* Real Consumption Tracker (km/L & R$/km) */}
        <div className={`${cardClass} rounded-2xl p-5 space-y-3`}>
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Gauge className="h-4 w-4 text-emerald-400" />
              Consumo Real do Caminhão
            </h3>
            {realAvgKmPerLiter && (
              <button
                onClick={() =>
                  onUpdateSettings({ truckKmPerLiter: Number(realAvgKmPerLiter.toFixed(2)) })
                }
                className="text-[11px] font-semibold text-purple-300 hover:underline"
              >
                Usar no simulador
              </button>
            )}
          </div>

          {realAvgKmPerLiter !== null && realCostPerKm !== null ? (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3">
                <p className="font-mono text-[10px] uppercase text-emerald-300">Média Real</p>
                <p className="font-num text-lg font-extrabold text-emerald-400 mt-0.5">
                  {realAvgKmPerLiter.toFixed(2)} km/L
                </p>
              </div>
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3">
                <p className="font-mono text-[10px] uppercase text-amber-300">Custo / KM</p>
                <p className="font-num text-lg font-extrabold text-amber-300 mt-0.5">
                  {formatBRL(realCostPerKm)}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-zinc-400">
              Registre um abastecimento real com litros e KM rodados para calcular a média real.
            </p>
          )}

          <form onSubmit={handleSaveRealRefuel} className="grid grid-cols-3 gap-2">
            <input
              type="number"
              step="0.01"
              placeholder="R$ Pago"
              value={realAmount}
              onChange={(e) => setRealAmount(e.target.value)}
              className={`${inputBg} font-num rounded-xl border px-2.5 py-2 text-xs`}
            />
            <input
              type="number"
              step="0.1"
              placeholder="Litros"
              value={realLiters}
              onChange={(e) => setRealLiters(e.target.value)}
              className={`${inputBg} font-num rounded-xl border px-2.5 py-2 text-xs`}
            />
            <input
              type="number"
              step="1"
              placeholder="KM rodado"
              value={realKmDriven}
              onChange={(e) => setRealKmDriven(e.target.value)}
              className={`${inputBg} font-num rounded-xl border px-2.5 py-2 text-xs`}
            />
            <button
              type="submit"
              className="col-span-3 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 py-2.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 transition"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {realSaved ? 'Abastecimento real registrado!' : 'Registrar Abastecimento Real'}
            </button>
          </form>
        </div>
      </div>

      {/* Right: Favorite Routes + Route Stops */}
      <div className="lg:col-span-7 space-y-5">
        <div className={`${cardClass} rounded-2xl p-5 space-y-3`}>
          <h3 className="font-display text-sm font-bold flex items-center gap-2">
            <Star className="h-4 w-4 text-amber-400" />
            Rotas Favoritas (1 Clique)
          </h3>

          <div className="flex flex-wrap gap-2">
            {favoriteRoutes.map((fav) => (
              <div
                key={fav.id}
                className="inline-flex items-center rounded-xl border border-purple-500/25 bg-purple-500/10 text-xs"
              >
                <button
                  onClick={() => handleLoadFavorite(fav)}
                  className="px-3 py-1.5 font-semibold text-purple-200 hover:text-white transition"
                >
                  {fav.name}
                </button>
                <button
                  onClick={() => handleDeleteFavorite(fav.id)}
                  className="pr-2.5 text-purple-400/70 hover:text-rose-400"
                  title="Remover favorita"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleSaveAsFavorite} className="flex gap-2 pt-1">
            <input
              type="text"
              placeholder="Nome para salvar esta rota (ex: Rota Barueri)"
              value={favName}
              onChange={(e) => setFavName(e.target.value)}
              className={`${inputBg} flex-1 rounded-xl border px-3 py-2 text-xs`}
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl border border-purple-500/30 bg-purple-500/15 px-3 py-2 text-xs font-semibold text-purple-200 hover:bg-purple-500/25"
            >
              <Bookmark className="h-3.5 w-3.5" />
              Salvar Rota
            </button>
          </form>
        </div>

        <div className={`${cardClass} rounded-2xl p-5 space-y-4`}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold flex items-center gap-2">
                <MapPin className="h-4 w-4 text-purple-400" />
                Trechos e Paradas da Rota
              </h3>
              <p className="text-xs text-zinc-400">Informe os trechos da rota para somar o KM total</p>
            </div>
            <span className="font-num text-xs font-semibold text-zinc-300">
              Base: {baseKm.toFixed(1)} km
            </span>
          </div>

          <form onSubmit={handleAddStop} className="flex gap-2.5">
            <input
              type="text"
              placeholder="Ex: Coleta Full Osasco -> CD Cajamar"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              className={`${inputBg} flex-1 min-w-0 rounded-xl border px-3.5 py-2.5 text-xs`}
            />
            <input
              type="number"
              step="0.1"
              inputMode="decimal"
              placeholder="KM"
              value={newKm}
              onChange={(e) => setNewKm(e.target.value)}
              className={`${inputBg} font-num w-24 rounded-xl border px-3 py-2.5 text-xs`}
            />
            <button
              type="submit"
              className="zolva-btn-purple inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-xs font-bold"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

          <div className="space-y-2">
            {stops.map((stop, idx) => (
              <div
                key={stop.id}
                className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-black/25 px-3.5 py-2.5 text-xs"
              >
                <span className="truncate">
                  <b className="font-num text-purple-400 mr-1.5">{idx + 1}.</b>
                  {stop.label}
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-num font-bold text-zinc-200">{stop.km} km</span>
                  <button
                    onClick={() => handleDeleteStop(stop.id)}
                    className="text-zinc-500 hover:text-rose-400 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
