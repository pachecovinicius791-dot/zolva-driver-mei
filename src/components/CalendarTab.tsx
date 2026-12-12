import React, { useState } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import type { DayRecord, DriverSettings } from '../types';
import {
  formatBRL,
  formatDateBR,
  formatMonthLabel,
  getQuinzena,
  getRouteCount,
  getTodayStr,
} from '../utils/storage';

interface CalendarTabProps {
  settings: DriverSettings;
  days: Record<string, DayRecord>;
  theme: 'dark' | 'light';
  onSetDayStatus: (
    date: string,
    status: 'worked' | 'off',
    routesCount?: number,
    customTotalValue?: number
  ) => void;
  onClearDay: (date: string) => void;
}

export const CalendarTab: React.FC<CalendarTabProps> = ({
  settings,
  days,
  theme,
  onSetDayStatus,
  onClearDay,
}) => {
  const today = getTodayStr();
  const [monthKey, setMonthKey] = useState(today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const [customDayValue, setCustomDayValue] = useState('');

  const cardClass = theme === 'dark' ? 'zolva-glass' : 'zolva-glass-light';
  const [year, month] = monthKey.split('-').map(Number);
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const totalDays = new Date(year, month, 0).getDate();

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    setMonthKey(`${y}-${m}`);
  };

  const monthRecords = Object.values(days).filter((d) => d.date.startsWith(monthKey));
  const q1Worked = monthRecords.filter((d) => d.status === 'worked' && getQuinzena(d.date) === 1);
  const q2Worked = monthRecords.filter((d) => d.status === 'worked' && getQuinzena(d.date) === 2);
  const offCount = monthRecords.filter((d) => d.status === 'off').length;

  const q1Routes = q1Worked.reduce((s, d) => s + getRouteCount(d), 0);
  const q2Routes = q2Worked.reduce((s, d) => s + getRouteCount(d), 0);
  const q1Total = q1Worked.reduce((s, d) => s + d.routeValue, 0);
  const q2Total = q2Worked.reduce((s, d) => s + d.routeValue, 0);
  const selectedRecord = days[selectedDate];

  const cells: Array<{ dayNum: number; dateStr: string } | null> = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= totalDays; d++) {
    const dateStr = `${monthKey}-${String(d).padStart(2, '0')}`;
    cells.push({ dayNum: d, dateStr });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pb-24 lg:pb-8">
      {/* Left: Calendar Grid */}
      <div className="lg:col-span-8 space-y-4">
        <div className={`${cardClass} flex items-center justify-between rounded-2xl p-4`}>
          <button
            onClick={() => shiftMonth(-1)}
            className="rounded-xl p-2 text-zinc-400 hover:bg-white/5 hover:text-white transition"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="text-center">
            <p className="font-mono text-[10px] uppercase tracking-widest text-purple-400 flex items-center justify-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              Calendário Operacional
            </p>
            <h2 className="font-display text-lg font-bold capitalize mt-0.5">
              {formatMonthLabel(monthKey)}
            </h2>
          </div>
          <button
            onClick={() => shiftMonth(1)}
            className="rounded-xl p-2 text-zinc-400 hover:bg-white/5 hover:text-white transition"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className={`${cardClass} rounded-2xl p-4 sm:p-5`}>
          <div className="grid grid-cols-7 gap-2 text-center font-mono text-[11px] font-semibold text-zinc-500 mb-3">
            <span>DOM</span>
            <span>SEG</span>
            <span>TER</span>
            <span>QUA</span>
            <span>QUI</span>
            <span>SEX</span>
            <span>SAB</span>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {cells.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} className="h-14 sm:h-16" />;
              const rec = days[cell.dateStr];
              const count = getRouteCount(rec);
              const isSelected = selectedDate === cell.dateStr;
              const isToday = cell.dateStr === today;

              return (
                <button
                  key={cell.dateStr}
                  onClick={() => setSelectedDate(cell.dateStr)}
                  className={`relative flex h-14 sm:h-16 flex-col items-center justify-center rounded-xl border text-xs transition ${
                    isSelected
                      ? 'border-purple-400 ring-2 ring-purple-400/30'
                      : 'border-white/[0.06]'
                  } ${
                    count === 2
                      ? 'bg-purple-500/20 text-purple-200 border-purple-500/35'
                      : count === 1
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : rec?.status === 'off'
                      ? 'bg-rose-500/15 text-rose-300'
                      : 'bg-black/25 text-zinc-300 hover:bg-white/[0.04]'
                  }`}
                >
                  <span
                    className={`font-num font-semibold ${
                      isToday ? 'underline decoration-amber-400 underline-offset-4' : ''
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                  {count === 2 && (
                    <span className="font-num text-[10px] font-bold text-purple-300 mt-0.5">
                      2x • {rec.routeValue}
                    </span>
                  )}
                  {count === 1 && (
                    <span className="font-num text-[10px] font-bold text-emerald-400 mt-0.5">
                      {rec.routeValue}
                    </span>
                  )}
                  {rec?.status === 'off' && (
                    <X className="h-3.5 w-3.5 text-rose-400 mt-0.5" strokeWidth={3} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Fortnight Summaries + Selected Day */}
      <div className="lg:col-span-4 space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
          <div className={`${cardClass} rounded-2xl p-4`}>
            <span className="font-mono text-[11px] uppercase tracking-wider text-purple-400">
              1ª Quinzena (01–15)
            </span>
            <p className="font-num text-xl font-bold mt-1">{formatBRL(q1Total)}</p>
            <p className="text-xs text-zinc-400 mt-0.5">{q1Routes} rota(s) confirmada(s)</p>
          </div>
          <div className={`${cardClass} rounded-2xl p-4`}>
            <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-400">
              2ª Quinzena (16–{totalDays})
            </span>
            <p className="font-num text-xl font-bold mt-1">{formatBRL(q2Total)}</p>
            <p className="text-xs text-zinc-400 mt-0.5">
              {q2Routes} rota(s) • {offCount} folga(s)
            </p>
          </div>
        </div>

        <div className={`${cardClass} rounded-2xl p-5`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Dia Selecionado
              </p>
              <h3 className="font-display text-base font-bold mt-0.5">
                {formatDateBR(selectedDate)}
              </h3>
              <p className="text-xs text-zinc-500">{getQuinzena(selectedDate)}ª Quinzena</p>
            </div>
            {selectedRecord && (
              <button
                onClick={() => onClearDay(selectedDate)}
                className="text-xs text-zinc-400 hover:text-white underline"
              >
                Limpar
              </button>
            )}
          </div>

          <div className="mb-3">
            <label className="block text-[11px] text-zinc-400 mb-1">
              Valor personalizado do dia (opcional — se a rota teve outro preço)
            </label>
            <input
              type="number"
              step="0.01"
              inputMode="decimal"
              placeholder={`Padrão: R$ ${settings.routeValue} (1x) ou R$ ${settings.routeValue * 2} (2x)`}
              value={customDayValue}
              onChange={(e) => setCustomDayValue(e.target.value)}
              className="w-full rounded-xl border border-purple-500/20 bg-black/40 px-3 py-2 font-num text-xs text-white placeholder:text-zinc-500 focus:border-purple-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            <button
              onClick={() => {
                const custom = parseFloat(customDayValue.replace(',', '.'));
                onSetDayStatus(
                  selectedDate,
                  'worked',
                  1,
                  !isNaN(custom) && custom > 0 ? custom : undefined
                );
                setCustomDayValue('');
              }}
              className="zolva-btn-purple flex items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold"
            >
              <Check className="h-4 w-4" />
              1 Rota (<span className="font-num">{formatBRL(settings.routeValue)}</span>)
            </button>
            <button
              onClick={() => {
                const custom = parseFloat(customDayValue.replace(',', '.'));
                onSetDayStatus(
                  selectedDate,
                  'worked',
                  2,
                  !isNaN(custom) && custom > 0 ? custom : undefined
                );
                setCustomDayValue('');
              }}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 py-3 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 transition"
            >
              <Plus className="h-4 w-4" />
              2 Rotas / 2ª Saída (<span className="font-num">{formatBRL(settings.routeValue * 2)}</span>)
            </button>
            <button
              onClick={() => onSetDayStatus(selectedDate, 'off', 0)}
              className="flex items-center justify-center gap-2 rounded-xl bg-rose-500/15 border border-rose-500/35 py-3 text-xs font-bold text-rose-300 hover:bg-rose-500/25 transition"
            >
              <X className="h-4 w-4" />
              Marcar Folga (X)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
