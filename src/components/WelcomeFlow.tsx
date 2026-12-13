import React, { useState } from 'react';
import { ArrowRight, Check, Smartphone, Truck } from 'lucide-react';
import type { DriverSettings, VehicleCategory } from '../types';
import { isNativeApp } from '../utils/nativeNotifications';
import { ZolvaBrandLogo } from './ZolvaBrandLogo';

interface WelcomeFlowProps {
  settings: DriverSettings;
  onComplete: (partial: Partial<DriverSettings>) => void;
  onSkip?: () => void;
}

const VEHICLE_OPTIONS: Array<{
  id: VehicleCategory;
  label: string;
  sub: string;
  defaultKmL: number;
  models: string[];
}> = [
  {
    id: 'van',
    label: 'Van / Utilitário',
    sub: 'Fiorino, Master, Sprinter',
    defaultKmL: 8.5,
    models: ['Renault Master', 'Mercedes Sprinter', 'Fiat Ducato', 'Iveco Daily Furgão', 'Fiat Fiorino'],
  },
  {
    id: 'vuc',
    label: 'VUC / 3/4',
    sub: 'Baú urbano e coleta Full',
    defaultKmL: 4.5,
    models: ['VW Delivery 9.170', 'VW Delivery 11.180', 'MB Accelo 1016', 'MB Accelo 815', 'Hyundai HD 80'],
  },
  {
    id: 'truck',
    label: 'Toco / Truck',
    sub: 'Médio e pesado de rota',
    defaultKmL: 3.2,
    models: ['VW Constellation 24.280', 'MB Atego 2426', 'Volvo VM 270', 'Ford Cargo 2429', 'MB 1620'],
  },
  {
    id: 'carreta',
    label: 'Carreta',
    sub: 'Cavalo mecânico / Baú',
    defaultKmL: 2.3,
    models: ['Volvo FH 540', 'Scania R450', 'DAF XF', 'Mercedes Actros', 'Volvo FH 460'],
  },
];

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

export const WelcomeFlow: React.FC<WelcomeFlowProps> = ({ settings, onComplete, onSkip }) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState(
    settings.driverName === 'Parceiro Zolva' ? '' : settings.driverName
  );
  const [category, setCategory] = useState<VehicleCategory>(settings.vehicleCategory || 'vuc');
  const [model, setModel] = useState(settings.truckModel || '');
  const [plate, setPlate] = useState(settings.truckPlate || '');

  const activeCategory = VEHICLE_OPTIONS.find((v) => v.id === category) || VEHICLE_OPTIONS[1];

  const handleFinish = (e: React.FormEvent) => {
    e.preventDefault();
    onComplete({
      welcomeCompleted: true,
      profileRegistered: true,
      driverName: name.trim() || 'Parceiro Zolva',
      vehicleCategory: category,
      truckModel: model.trim() || activeCategory.label,
      truckPlate: plate.trim().toUpperCase(),
      truckKmPerLiter: activeCategory.defaultKmL,
    });
  };

  return (
    <div className="min-h-screen bg-[#F5F6F4] text-zinc-900 flex flex-col">
      {/* Minimal Top Bar */}
      <header className="border-b border-zinc-200/80 bg-white px-6 py-4 flex items-center justify-between gap-3">
        <ZolvaBrandLogo size="sm" dark={false} subtitle="Driver MEI" />
        <div className="flex items-center gap-3">
          {!isNativeApp() && (
            <a
              href="/Zolva-Driver-MEI.apk"
              download="Zolva-Driver-MEI.apk"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Baixar App Android (.apk)
            </a>
          )}
          {onSkip && (
            <button
              onClick={onSkip}
              className="text-xs font-semibold text-zinc-500 hover:text-zinc-800 transition"
            >
              Pular apresentação
            </button>
          )}
        </div>
      </header>

      {/* Centered Minimal Content (Organizze-inspired) */}
      <main className="flex-1 flex items-center justify-center px-6 py-12">
        {step === 1 ? (
          <div className="w-full max-w-xl space-y-6">
            <p className="font-mono text-xs font-bold tracking-wider uppercase text-purple-600">
              Seu cadastro foi criado
            </p>

            <div className="space-y-1">
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-zinc-900">
                {getGreeting()},
              </h1>
              <div className="flex items-baseline gap-2">
                <input
                  type="text"
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && name.trim()) setStep(2);
                  }}
                  placeholder="seu nome"
                  className="w-full bg-transparent border-b-2 border-zinc-300 focus:border-purple-600 pb-1 font-display text-4xl sm:text-5xl font-extrabold text-zinc-900 placeholder:text-zinc-300 focus:outline-none transition"
                />
                <span className="font-display text-4xl sm:text-5xl font-extrabold text-zinc-900">!</span>
              </div>
            </div>

            <p className="text-sm sm:text-base text-zinc-600 leading-relaxed max-w-md">
              Como quer que a gente te chame? É com esse nome que a Zolva vai te receber todo dia.
            </p>

            <div className="pt-2">
              <button
                type="button"
                disabled={!name.trim()}
                onClick={() => setStep(2)}
                className={`inline-flex items-center gap-2 rounded-xl px-7 py-3.5 text-sm font-bold transition ${
                  name.trim()
                    ? 'zolva-btn-purple'
                    : 'bg-zinc-200 text-zinc-400 cursor-not-allowed'
                }`}
              >
                Continuar
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleFinish} className="w-full max-w-2xl space-y-6">
            <div>
              <p className="font-mono text-xs font-bold tracking-wider uppercase text-purple-600">
                Passo 2 de 2 • {name.trim() || 'Motorista'}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-zinc-900 mt-1">
                Qual veículo você pilota na rota?
              </h1>
              <p className="text-sm text-zinc-600 mt-1">
                Já ajustamos a média de diesel (`km/L`) automaticamente para o seu caminhão.
              </p>
            </div>

            {/* Category Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {VEHICLE_OPTIONS.map((v) => {
                const selected = category === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setCategory(v.id);
                      setModel('');
                    }}
                    className={`rounded-2xl border p-4 text-left transition bg-white ${
                      selected
                        ? 'border-purple-600 ring-2 ring-purple-600/20'
                        : 'border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <Truck
                      className={`h-5 w-5 mb-2 ${
                        selected ? 'text-purple-600' : 'text-zinc-400'
                      }`}
                    />
                    <p className="font-display text-sm font-bold text-zinc-900">{v.label}</p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">{v.sub}</p>
                    <span className="inline-block mt-2 font-num text-[10px] font-bold text-purple-700">
                      ~{v.defaultKmL} km/L
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Model Chips */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-zinc-700">
                Selecione o modelo de {activeCategory.label}:
              </p>
              <div className="flex flex-wrap gap-2">
                {activeCategory.models.map((m) => {
                  const active = model === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModel(m)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-purple-600 bg-purple-50 text-purple-700'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" />}
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Model + Plate */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  Outro modelo (ou confirme o escolhido)
                </label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder={`Ex: ${activeCategory.models[0]}`}
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-zinc-900 placeholder:text-zinc-400 focus:border-purple-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  Placa do veículo (opcional)
                </label>
                <input
                  type="text"
                  maxLength={8}
                  value={plate}
                  onChange={(e) => setPlate(e.target.value.toUpperCase())}
                  placeholder="ABC1D23"
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 font-mono uppercase text-zinc-900 placeholder:text-zinc-400 focus:border-purple-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-zinc-300 bg-white px-5 py-3.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                Voltar
              </button>
              <button
                type="submit"
                className="zolva-btn-purple inline-flex items-center gap-2 rounded-xl px-7 py-3.5 text-sm font-bold"
              >
                Entrar no Painel Zolva
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
};
