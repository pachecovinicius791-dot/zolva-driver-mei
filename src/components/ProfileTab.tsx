import React, { useEffect, useState } from 'react';
import {
  Award,
  Camera,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  Edit3,
  Flame,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Truck,
  User as UserIcon,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type { LiveLeaderboardRow } from '../services/cloudSync';
import type {
  DayRecord,
  DriverSettings,
  ExpenseRecord,
  FortnightNfseStatus,
  FriendRankEntry,
  FullReceiptRecord,
} from '../types';
import { getPhoto, savePhoto } from '../utils/photoDb';
import {
  buildBragMessage,
  generateAchievementCardFile,
  type BragStyle,
} from '../utils/shareCard';
import {
  computeDriverProgression,
  decodeRankCode,
  encodeRankCode,
  formatBRL,
  getMonthKey,
  getRouteCount,
  getTodayStr,
  type DriverBadge,
} from '../utils/storage';

interface ProfileTabProps {
  initialSection?: 'profile' | 'garage';
  settings: DriverSettings;
  days: Record<string, DayRecord>;
  receipts: FullReceiptRecord[];
  expenses: ExpenseRecord[];
  nfseStatus: Record<string, FortnightNfseStatus>;
  dasPaidMonths: Record<string, boolean>;
  friends: FriendRankEntry[];
  cloudUser: User | null;
  cloudSyncing: boolean;
  liveLeaderboard: LiveLeaderboardRow[];
  theme: 'dark' | 'light';
  onUpdateSettings: (partial: Partial<DriverSettings>) => void;
  onSaveFriends: (friends: FriendRankEntry[]) => void;
  onCloudAuth: (mode: 'login' | 'signup', email: string, password: string) => Promise<string | null>;
  onCloudLogout: () => void;
  onCloudSyncNow: () => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const TRUCK_MOD_OPTIONS = [
  'Rebaixado / Arqueado',
  'Insulfilm Lacrado',
  'Som Pesado / Trio',
  'Rodas de Alumínio',
  'Full LED / Projetor',
  'Escapamento Direto',
  'Bigode / Aerofólio',
  'Cromados / Tanque Polido',
];

const BUMPER_SUGGESTIONS = [
  'Quem guia meu caminho é Deus',
  'Devagar se vai longe, mas de 2ª saída chega antes',
  'Bruto no trecho, MEI no controle',
];

export const ProfileTab: React.FC<ProfileTabProps> = ({
  initialSection = 'profile',
  settings,
  days,
  receipts,
  expenses,
  nfseStatus,
  dasPaidMonths,
  friends,
  cloudUser,
  cloudSyncing,
  liveLeaderboard,
  theme,
  onUpdateSettings,
  onSaveFriends,
  onCloudAuth,
  onCloudLogout,
  onCloudSyncNow,
}) => {
  const [truckPhotoUrl, setTruckPhotoUrl] = useState<string | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [bragStyle, setBragStyle] = useState<BragStyle>('zueira');
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [copiedRank, setCopiedRank] = useState(false);
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [friendError, setFriendError] = useState('');
  const [cardBusy, setCardBusy] = useState(false);
  const [cardPreviewUrl, setCardPreviewUrl] = useState<string | null>(null);
  const [cardFile, setCardFile] = useState<File | null>(null);
  const [cardFeedback, setCardFeedback] = useState<string | null>(null);
  const [sectionTab, setSectionTab] = useState<'profile' | 'garage'>(initialSection);

  // Cloud auth form
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    const err = await onCloudAuth(authMode, authEmail.trim(), authPass);
    setAuthBusy(false);
    if (err) setAuthError(err);
  };

  // Registration form local draft
  const [formName, setFormName] = useState(
    settings.driverName === 'Parceiro Zolva' ? '' : settings.driverName
  );
  const [formPhone, setFormPhone] = useState(settings.phone || '');
  const [formCity, setFormCity] = useState(settings.city || '');
  const [formCnpj, setFormCnpj] = useState(settings.cnpj || '');
  const [formModel, setFormModel] = useState(settings.truckModel || '');
  const [formPlate, setFormPlate] = useState(settings.truckPlate || '');

  const cardClass = theme === 'dark' ? 'zolva-glass' : 'zolva-glass-light';
  const inputBg =
    theme === 'dark'
      ? 'bg-black/40 border-purple-500/20 text-white placeholder:text-zinc-500'
      : 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400';
  const subCard =
    theme === 'dark'
      ? 'bg-black/30 border-white/[0.06]'
      : 'bg-zinc-50 border-zinc-200/80';

  const progression = computeDriverProgression(
    days,
    receipts,
    settings,
    expenses,
    nfseStatus,
    dasPaidMonths
  );
  const unlockedCount = progression.badges.filter((b) => b.unlocked).length;

  const frameBorderClass =
    progression.frameTier === 'lenda'
      ? 'ring-2 ring-purple-500/60 border-purple-400'
      : progression.frameTier === 'ouro'
      ? 'ring-2 ring-amber-400/50 border-amber-400'
      : progression.frameTier === 'prata'
      ? 'ring-2 ring-zinc-300/50 border-zinc-300'
      : '';

  const toggleTruckMod = (mod: string) => {
    const current = settings.truckMods || [];
    const next = current.includes(mod) ? current.filter((m) => m !== mod) : [...current, mod];
    onUpdateSettings({ truckMods: next });
  };

  const currentMonth = getMonthKey(getTodayStr());
  const myMonthRoutes = Object.values(days)
    .filter((d) => d.date.startsWith(currentMonth) && d.status === 'worked')
    .reduce((acc, d) => acc + getRouteCount(d), 0);

  const myRankCode = encodeRankCode({
    name: settings.driverName,
    truck: settings.truckModel || settings.truckPlate || 'Caminhão Zolva',
    level: progression.level,
    levelTitle: progression.levelTitle,
    xp: progression.xp,
    monthRoutes: myMonthRoutes,
    doubleDays: progression.totalDoubleDays,
  });

  const leaderboard =
    cloudUser && liveLeaderboard.length > 0
      ? liveLeaderboard.map((row) => ({
          id: row.user_id,
          name:
            row.user_id === cloudUser.id
              ? `${row.driver_name} (Você)`
              : row.driver_name,
          truck: row.truck_model || row.truck_plate || 'Bruto na pista',
          level: row.level,
          levelTitle: row.level_title,
          xp: row.xp,
          monthRoutes: row.month_routes,
          doubleDays: row.double_days,
          isMe: row.user_id === cloudUser.id,
        }))
      : [
          {
            id: 'me',
            name: `${settings.driverName} (Você)`,
            truck: settings.truckModel || settings.truckPlate || 'Bruto na pista',
            level: progression.level,
            levelTitle: progression.levelTitle,
            xp: progression.xp,
            monthRoutes: myMonthRoutes,
            doubleDays: progression.totalDoubleDays,
            isMe: true,
          },
          ...friends.map((f) => ({ ...f, isMe: false })),
        ].sort((a, b) => b.xp - a.xp || b.monthRoutes - a.monthRoutes);

  const handleCopyMyRankCode = async () => {
    try {
      await navigator.clipboard.writeText(myRankCode);
      setCopiedRank(true);
      setTimeout(() => setCopiedRank(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleAddFriendCode = (e: React.FormEvent) => {
    e.preventDefault();
    const decoded = decodeRankCode(friendCodeInput);
    if (!decoded) {
      setFriendError('Código inválido. Peça para seu amigo copiar o código na aba Perfil.');
      return;
    }
    setFriendError('');
    const filtered = friends.filter((f) => f.id !== decoded.id);
    onSaveFriends([decoded, ...filtered]);
    setFriendCodeInput('');
  };

  useEffect(() => {
    let cancelled = false;
    if (settings.truckPhotoId) {
      void getPhoto(settings.truckPhotoId).then((url) => {
        if (!cancelled) setTruckPhotoUrl(url);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [settings.truckPhotoId]);

  const handleTruckPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    const photoId = settings.truckPhotoId || `truck_${Date.now()}`;
    await savePhoto(photoId, dataUrl);
    setTruckPhotoUrl(dataUrl);
    onUpdateSettings({ truckPhotoId: photoId });
  };

  const handleCompleteRegistration = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    onUpdateSettings({
      profileRegistered: true,
      driverName: formName.trim(),
      phone: formPhone.trim(),
      city: formCity.trim(),
      cnpj: formCnpj.trim(),
      truckModel: formModel.trim(),
      truckPlate: formPlate.trim().toUpperCase(),
    });
    setEditingProfile(false);
  };

  const bragText = buildBragMessage(bragStyle, settings, progression);

  const handleCopyBrag = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleShareBadgeWhatsApp = (badge: DriverBadge) => {
    const text = buildBragMessage(bragStyle, settings, progression, badge);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleShareOrDownloadCard = async () => {
    setCardBusy(true);
    setCardFeedback(null);
    try {
      const file = await generateAchievementCardFile(settings, progression, truckPhotoUrl);
      const dataUrl = await readFileAsDataUrl(file);
      setCardFile(file);
      setCardPreviewUrl(dataUrl);
    } catch {
      setCardFeedback('Não foi possível gerar o card agora. Tente novamente.');
    } finally {
      setCardBusy(false);
    }
  };

  const handleDownloadCardPng = () => {
    if (!cardPreviewUrl || !cardFile) return;
    const a = document.createElement('a');
    a.href = cardPreviewUrl;
    a.download = cardFile.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setCardFeedback('Download iniciado! No app Android, você também pode segurar na imagem acima para salvar ou compartilhar.');
  };

  const handleShareCardNative = async () => {
    if (!cardFile) return;
    try {
      if (navigator.canShare && navigator.canShare({ files: [cardFile] })) {
        await navigator.share({
          title: 'Minha Conquista • Zolva Driver MEI',
          text: bragText,
          files: [cardFile],
        });
        return;
      }
      if (navigator.share) {
        await navigator.share({
          title: 'Minha Conquista • Zolva Driver MEI',
          text: bragText,
        });
        return;
      }
    } catch {
      // user cancelled or unsupported
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(bragText)}`, '_blank', 'noopener,noreferrer');
  };

  // Registration Gate Screen
  if (!settings.profileRegistered || editingProfile) {
    return (
      <div className="mx-auto max-w-xl pb-24 lg:pb-8">
        <form
          onSubmit={handleCompleteRegistration}
          className={`${cardClass} rounded-2xl p-6 space-y-4`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-500/20 border border-purple-500/35 text-purple-300">
                <UserPlus className="h-5 w-5" />
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-purple-400 font-bold">
                  Cadastro de Motorista
                </p>
                <h2 className="font-display text-lg font-bold">
                  {settings.profileRegistered
                    ? 'Editar Meu Perfil Zolva'
                    : 'Crie seu Perfil para Desbloquear Selos'}
                </h2>
              </div>
            </div>
            {settings.profileRegistered && (
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="text-xs text-zinc-400 hover:text-white underline"
              >
                Cancelar
              </button>
            )}
          </div>

          {/* Photo upload inside registration */}
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/40 aspect-video flex items-center justify-center">
            {truckPhotoUrl ? (
              <img
                src={truckPhotoUrl}
                alt="Foto do caminhão"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="text-center p-4 space-y-1">
                <Truck className="h-9 w-9 mx-auto text-purple-400/50" />
                <p className="text-xs text-zinc-400">Adicione uma foto do seu caminhão</p>
              </div>
            )}
            <label className="absolute bottom-3 right-3 cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-purple-600/90 hover:bg-purple-500 px-3 py-2 text-xs font-bold text-white shadow-lg">
              <Camera className="h-3.5 w-3.5" />
              {truckPhotoUrl ? 'Trocar Foto' : 'Tirar / Escolher Foto'}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleTruckPhotoUpload}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-zinc-400 mb-1">Nome / Apelido *</label>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ex: Vinícius Pacheco"
                className={`${inputBg} w-full rounded-xl border px-3.5 py-2.5`}
              />
            </div>

            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">WhatsApp</label>
              <input
                type="tel"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                placeholder="(11) 99999-9999"
                className={`${inputBg} font-num w-full rounded-xl border px-3.5 py-2.5`}
              />
            </div>

            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Cidade / Base</label>
              <input
                type="text"
                value={formCity}
                onChange={(e) => setFormCity(e.target.value)}
                placeholder="Ex: Osasco / Cajamar"
                className={`${inputBg} w-full rounded-xl border px-3.5 py-2.5`}
              />
            </div>

            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Modelo do Caminhão</label>
              <input
                type="text"
                value={formModel}
                onChange={(e) => setFormModel(e.target.value)}
                placeholder="Ex: VW Delivery 9.170"
                className={`${inputBg} w-full rounded-xl border px-3.5 py-2.5`}
              />
            </div>

            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Placa</label>
              <input
                type="text"
                maxLength={8}
                value={formPlate}
                onChange={(e) => setFormPlate(e.target.value.toUpperCase())}
                placeholder="ABC1D23"
                className={`${inputBg} font-mono uppercase w-full rounded-xl border px-3.5 py-2.5`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] text-zinc-400 mb-1">CNPJ MEI (Opcional)</label>
              <input
                type="text"
                value={formCnpj}
                onChange={(e) => setFormCnpj(e.target.value)}
                placeholder="00.000.000/0001-00"
                className={`${inputBg} font-num w-full rounded-xl border px-3.5 py-2.5`}
              />
            </div>
          </div>

          <button type="submit" className="zolva-btn-purple w-full rounded-xl py-3 text-sm font-bold">
            {settings.profileRegistered ? 'Salvar Alterações do Perfil' : 'Concluir Cadastro Zolva'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-24 lg:pb-8">
      {/* Sub-navigation: Perfil & Selos vs Garagem do Bruto */}
      <div className="grid grid-cols-2 gap-2 max-w-md">
        <button
          type="button"
          onClick={() => setSectionTab('garage')}
          className={`flex items-center justify-center gap-2 rounded-2xl border py-2.5 px-3 text-xs font-bold transition ${
            sectionTab === 'garage'
              ? 'bg-purple-500/20 border-purple-400 text-purple-300'
              : 'border-white/10 bg-black/20 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Wrench className="h-4 w-4" />
          Garagem & Caminhão
        </button>
        <button
          type="button"
          onClick={() => setSectionTab('profile')}
          className={`flex items-center justify-center gap-2 rounded-2xl border py-2.5 px-3 text-xs font-bold transition ${
            sectionTab === 'profile'
              ? 'bg-purple-500/20 border-purple-400 text-purple-300'
              : 'border-white/10 bg-black/20 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <UserIcon className="h-4 w-4" />
          Perfil, Selos & Ranking
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Column: Truck + Driver Profile + Level + Share Hub */}
      <div className={`lg:col-span-5 space-y-5 ${sectionTab === 'garage' ? 'lg:col-span-12 max-w-2xl' : ''}`}>
        {/* Level & XP Card */}
        <div className={`${cardClass} ${frameBorderClass} rounded-2xl p-5 space-y-4 ${sectionTab === 'garage' ? 'hidden' : ''}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-500/20 border border-purple-500/35">
                <Trophy className="h-6 w-6 text-amber-400" />
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-purple-400 font-bold">
                  Nível {progression.level} • Moldura {progression.frameTier}
                </p>
                <h2 className="font-display text-lg font-extrabold">{progression.levelTitle}</h2>
                <p className="text-[11px] text-zinc-400">
                  {settings.driverName}
                  {settings.city ? ` • ${settings.city}` : ''}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-num text-sm font-bold text-purple-300">{progression.xp} XP</p>
              <p className="text-[10px] text-zinc-400">
                {progression.nextLevelXp
                  ? `Próx: ${progression.nextLevelXp} XP`
                  : 'Nível Máximo!'}
              </p>
            </div>
          </div>

          <div className="h-2.5 w-full rounded-full bg-black/50 overflow-hidden border border-purple-500/20">
            <div
              className="h-full rounded-full bg-gradient-to-r from-purple-600 via-purple-400 to-amber-400 transition-all duration-500"
              style={{ width: `${progression.progressPct}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className={`${subCard} rounded-xl border p-3`}>
              <p className="text-[10px] font-mono uppercase text-zinc-400">Rotas na Vida</p>
              <p className="font-num text-lg font-bold mt-0.5">{progression.totalRoutesAllTime}</p>
            </div>
            <div className={`${subCard} rounded-xl border p-3`}>
              <p className="text-[10px] font-mono uppercase text-zinc-400">2ª Saídas</p>
              <p className="font-num text-lg font-bold text-emerald-400 mt-0.5">
                {progression.totalDoubleDays}
              </p>
            </div>
            <div className={`${subCard} rounded-xl border p-3`}>
              <p className="text-[10px] font-mono uppercase text-zinc-400">Total Acumulado</p>
              <p className="font-num text-sm font-bold text-purple-300 mt-0.5">
                {formatBRL(progression.totalGrossAllTime)}
              </p>
            </div>
            <div className={`${subCard} rounded-xl border p-3`}>
              <p className="text-[10px] font-mono uppercase text-zinc-400">Full 100% Ok</p>
              <p className="font-num text-lg font-bold text-amber-400 mt-0.5">
                {progression.totalFullMatches}
              </p>
            </div>
          </div>
        </div>

        {/* Truck Showcase Card */}
        <div className={`${cardClass} rounded-2xl p-5 space-y-3 ${sectionTab === 'profile' ? 'hidden lg:block' : ''}`}>
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Truck className="h-4 w-4 text-purple-400" />
              {settings.truckModel || 'Meu Caminhão'}
            </h3>
            <button
              onClick={() => setEditingProfile(true)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-purple-300 hover:underline"
            >
              <Edit3 className="h-3.5 w-3.5" /> Editar perfil & caminhão
            </button>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/40 aspect-video flex items-center justify-center">
            {truckPhotoUrl ? (
              <img
                src={truckPhotoUrl}
                alt="Foto do caminhão"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="text-center p-4 space-y-1">
                <Truck className="h-10 w-10 mx-auto text-purple-400/50" />
                <p className="text-xs text-zinc-400">Sem foto do caminhão ainda</p>
              </div>
            )}
            {settings.truckPlate && (
              <div className="absolute bottom-2.5 left-2.5 rounded-lg border border-blue-900 bg-white px-2.5 py-1 shadow-md">
                <div className="text-[7px] font-bold tracking-widest text-blue-800 uppercase leading-none">
                  BRASIL
                </div>
                <div className="font-mono text-xs font-extrabold tracking-wider text-zinc-900">
                  {settings.truckPlate}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="cursor-pointer flex items-center justify-center gap-1.5 rounded-xl border border-purple-500/35 bg-purple-500/15 py-2 text-xs font-bold text-purple-300 hover:bg-purple-500/25 transition">
              <Camera className="h-3.5 w-3.5" />
              Câmera
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleTruckPhotoUpload}
                className="hidden"
              />
            </label>
            <label className="cursor-pointer flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-bold text-zinc-200 hover:bg-white/10 transition">
              <Camera className="h-3.5 w-3.5" />
              Galeria
              <input
                type="file"
                accept="image/*"
                onChange={handleTruckPhotoUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Garagem do Bruto (Customização & Frase de Para-choque) */}
        <div className={`${cardClass} rounded-2xl p-5 space-y-3.5 ${sectionTab === 'profile' ? 'hidden lg:block' : ''}`}>
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Wrench className="h-4 w-4 text-purple-400" />
              Garagem do Bruto (Visual & Estilo)
            </h3>
            <span className="font-num text-[11px] font-bold text-purple-400">
              {(settings.truckMods || []).length} mod(s)
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {TRUCK_MOD_OPTIONS.map((mod) => {
              const active = (settings.truckMods || []).includes(mod);
              return (
                <button
                  key={mod}
                  type="button"
                  onClick={() => toggleTruckMod(mod)}
                  className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'border-purple-500 bg-purple-500/20 text-purple-300'
                      : 'border-white/10 bg-black/20 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {active ? '✓ ' : '+ '}
                  {mod}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2.5 text-xs pt-1">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Apelido do Caminhão</label>
              <input
                type="text"
                value={settings.truckNickname || ''}
                onChange={(e) => onUpdateSettings({ truckNickname: e.target.value })}
                placeholder="Ex: Trovão Roxo, Muriçoca, Bruto 9.170"
                className={`${inputBg} w-full rounded-xl border px-3 py-2`}
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Frase de Para-choque</label>
              <input
                type="text"
                value={settings.bumperPhrase || ''}
                onChange={(e) => onUpdateSettings({ bumperPhrase: e.target.value })}
                placeholder="Ex: Quem guia meu caminho é Deus"
                className={`${inputBg} w-full rounded-xl border px-3 py-2`}
              />
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {BUMPER_SUGGESTIONS.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => onUpdateSettings({ bumperPhrase: phrase })}
                    className="text-[10px] rounded-lg border border-white/10 bg-black/20 px-2 py-0.5 text-zinc-400 hover:text-purple-300"
                  >
                    "{phrase}"
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Cloud Sync Account Card (Supabase) */}
        <div className={`${cardClass} rounded-2xl p-5 space-y-3 ${sectionTab === 'garage' ? 'hidden' : ''}`}>
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Cloud className="h-4 w-4 text-purple-400" />
              Nuvem Zolva (Supabase)
            </h3>
            <span
              className={`font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                cloudUser
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-white/10 text-zinc-400'
              }`}
            >
              {cloudUser ? 'CONECTADO' : 'OFFLINE / LOCAL'}
            </span>
          </div>

          {cloudUser ? (
            <div className="space-y-3 text-xs">
              <p className="text-zinc-300">
                Sincronizado como <b className="text-purple-300">{cloudUser.email}</b>. Seus dados e
                seu ranking ficam salvos na nuvem.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={onCloudSyncNow}
                  disabled={cloudSyncing}
                  className="zolva-btn-purple flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${cloudSyncing ? 'animate-spin' : ''}`} />
                  {cloudSyncing ? 'Sincronizando...' : 'Sincronizar Agora'}
                </button>
                <button
                  onClick={onCloudLogout}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-bold text-zinc-300 hover:bg-white/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sair
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setAuthMode('login')}
                  className={`rounded-xl py-1.5 font-bold border ${
                    authMode === 'login'
                      ? 'bg-purple-500/20 border-purple-400/60 text-purple-200'
                      : 'border-white/[0.06] bg-black/25 text-zinc-400'
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('signup')}
                  className={`rounded-xl py-1.5 font-bold border ${
                    authMode === 'signup'
                      ? 'bg-purple-500/20 border-purple-400/60 text-purple-200'
                      : 'border-white/[0.06] bg-black/25 text-zinc-400'
                  }`}
                >
                  Criar Conta Nuvem
                </button>
              </div>
              <input
                type="email"
                required
                placeholder="Seu e-mail"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className={`${inputBg} w-full rounded-xl border px-3 py-2`}
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Senha (mínimo 6 caracteres)"
                value={authPass}
                onChange={(e) => setAuthPass(e.target.value)}
                className={`${inputBg} w-full rounded-xl border px-3 py-2`}
              />
              {authError && <p className="text-rose-400 text-[11px]">{authError}</p>}
              <button
                type="submit"
                disabled={authBusy}
                className="zolva-btn-purple w-full flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-bold"
              >
                <LogIn className="h-3.5 w-3.5" />
                {authBusy
                  ? 'Conectando...'
                  : authMode === 'login'
                  ? 'Entrar e Sincronizar'
                  : 'Criar Conta na Nuvem'}
              </button>
            </form>
          )}
        </div>

        {/* Share & Brag Hub */}
        <div className={`${cardClass} rounded-2xl p-5 space-y-3.5 ${sectionTab === 'garage' ? 'hidden' : ''}`}>
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Share2 className="h-4 w-4 text-amber-400" />
              Tirar Onda com os Amigos
            </h3>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'zueira', label: 'Resenha' },
              { id: 'desafio', label: 'Desafio' },
              { id: 'pro', label: 'Oficial' },
            ].map((s) => (
              <button
                key={s.id}
                onClick={() => setBragStyle(s.id as BragStyle)}
                className={`rounded-xl py-2 text-xs font-bold border transition ${
                  bragStyle === s.id
                    ? 'bg-purple-500/20 border-purple-400/60 text-purple-200'
                    : 'border-white/[0.06] bg-black/25 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <p className={`${subCard} rounded-xl border p-3 text-[11px] text-zinc-300 whitespace-pre-line leading-relaxed`}>
            {bragText}
          </p>

          <div className="grid grid-cols-2 gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(bragText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 transition"
            >
              <Send className="h-3.5 w-3.5" />
              Mandar no Whats
            </a>
            <button
              onClick={() => handleCopyBrag(bragText)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-bold hover:bg-white/10 transition"
            >
              <Copy className="h-3.5 w-3.5" />
              {copiedMsg ? 'Copiado!' : 'Copiar Texto'}
            </button>
          </div>

          <button
            onClick={handleShareOrDownloadCard}
            disabled={cardBusy}
            className="zolva-btn-purple w-full flex items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold"
          >
            <Download className="h-4 w-4" />
            {cardBusy
              ? 'Gerando Card...'
              : 'Gerar Card PNG para Status / Instagram'}
          </button>
          {cardFeedback && !cardPreviewUrl && (
            <p className="text-[11px] text-rose-400 text-center">{cardFeedback}</p>
          )}
        </div>
      </div>

      {/* Right Column: Badges & Achievements Gallery */}
      <div className={`lg:col-span-7 ${sectionTab === 'garage' ? 'hidden' : ''}`}>
        <div className={`${cardClass} rounded-2xl p-5 sm:p-6 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold flex items-center gap-2">
                <Award className="h-5 w-5 text-amber-400" />
                Galeria de Selos & Conquistas
              </h3>
              <p className="text-xs text-zinc-400">
                Cada selo desbloqueado dá XP extra e pode ser compartilhado no grupo
              </p>
            </div>
            <span className="font-num rounded-full border border-purple-500/30 bg-purple-500/15 px-3 py-1 text-xs font-bold text-purple-300">
              {unlockedCount} / {progression.badges.length} selos
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {progression.badges.map((badge) => (
              <div
                key={badge.id}
                className={`rounded-2xl border p-4 transition flex items-start gap-3 ${
                  badge.unlocked
                    ? 'border-purple-500/35 bg-purple-500/10'
                    : 'border-white/[0.05] bg-black/25 opacity-60'
                }`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                    badge.unlocked
                      ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                      : 'bg-white/5 border-white/10 text-zinc-500'
                  }`}
                >
                  {badge.unlocked ? (
                    badge.category === 'metas' ? (
                      <Sparkles className="h-5 w-5" />
                    ) : badge.category === 'full' ? (
                      <ShieldCheck className="h-5 w-5" />
                    ) : badge.category === 'rotas' ? (
                      <Flame className="h-5 w-5" />
                    ) : (
                      <Truck className="h-5 w-5" />
                    )
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-xs font-bold truncate">{badge.title}</h4>
                    <span className="font-num text-[10px] font-bold text-purple-300 shrink-0">
                      +{badge.xpReward} XP
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5">{badge.desc}</p>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span
                      className={`font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-md ${
                        badge.unlocked
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-white/5 text-zinc-500'
                      }`}
                    >
                      {badge.unlocked ? 'Desbloqueado' : 'Bloqueado'}
                    </span>
                    {badge.unlocked && (
                      <button
                        onClick={() => handleShareBadgeWhatsApp(badge)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                      >
                        <Send className="h-3 w-3" /> Tirar onda
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Friends Leaderboard */}
        <div className={`${cardClass} mt-5 rounded-2xl p-5 sm:p-6 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold flex items-center gap-2">
                <Users className="h-5 w-5 text-purple-400" />
                Ranking da Turma (Placar de Amigos)
              </h3>
              <p className="text-xs text-zinc-400">
                Copie seu código, mande no grupo e cole o código dos parceiros para disputar o 1º lugar
              </p>
            </div>
            <button
              onClick={handleCopyMyRankCode}
              className="zolva-btn-purple inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            >
              <Copy className="h-3.5 w-3.5" />
              {copiedRank ? 'Código Copiado!' : 'Copiar Meu Código'}
            </button>
          </div>

          <form onSubmit={handleAddFriendCode} className="flex gap-2">
            <input
              type="text"
              placeholder="Cole aqui o código ZOLVA-RANK:... do seu amigo"
              value={friendCodeInput}
              onChange={(e) => setFriendCodeInput(e.target.value)}
              className={`${inputBg} flex-1 min-w-0 rounded-xl border px-3 py-2 text-xs font-mono`}
            />
            <button
              type="submit"
              className="rounded-xl border border-purple-500/35 bg-purple-500/15 px-3.5 py-2 text-xs font-bold text-purple-200 hover:bg-purple-500/25 shrink-0"
            >
              Adicionar
            </button>
          </form>
          {friendError && <p className="text-xs text-rose-400">{friendError}</p>}

          <div className="space-y-2">
            {leaderboard.map((entry, idx) => (
              <div
                key={entry.id}
                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
                  entry.isMe
                    ? 'border-purple-500/40 bg-purple-500/15'
                    : 'border-white/[0.06] bg-black/25'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`font-num text-sm font-extrabold w-6 text-center ${
                      idx === 0 ? 'text-amber-400' : 'text-zinc-400'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold truncate">{entry.name}</p>
                    <p className="text-[10px] text-zinc-400 truncate">
                      Nível {entry.level} • {entry.truck}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <p className="font-num font-bold text-purple-300">{entry.xp} XP</p>
                    <p className="font-num text-[10px] text-emerald-400">
                      {entry.monthRoutes} rotas
                    </p>
                  </div>
                  {!entry.isMe && !cloudUser && (
                    <button
                      onClick={() =>
                        onSaveFriends(friends.filter((f) => f.id !== entry.id))
                      }
                      className="text-zinc-500 hover:text-rose-400"
                      title="Remover"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      </div>

      {/* Card PNG Preview Modal */}
      {cardPreviewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
          <div className={`${cardClass} w-full max-w-md rounded-3xl p-4 sm:p-5 space-y-3.5 border border-purple-500/35 shadow-2xl`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-purple-400 font-bold">
                  Card Gerado (PNG)
                </p>
                <h3 className="font-display text-sm font-bold">Pronto para Status / Instagram</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCardPreviewUrl(null);
                  setCardFeedback(null);
                }}
                className="rounded-xl p-1.5 text-zinc-400 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-purple-500/30 bg-black">
              <img
                src={cardPreviewUrl}
                alt="Card de Conquista Zolva"
                className="w-full h-auto block"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleShareCardNative}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 transition"
              >
                <Share2 className="h-4 w-4" />
                Compartilhar
              </button>
              <button
                type="button"
                onClick={handleDownloadCardPng}
                className="zolva-btn-purple flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold"
              >
                <Download className="h-4 w-4" />
                Baixar PNG
              </button>
            </div>

            {cardFeedback ? (
              <p className="text-[11px] text-emerald-400 text-center">{cardFeedback}</p>
            ) : (
              <p className="text-[11px] text-zinc-400 text-center">
                Dica: no celular, você também pode segurar o dedo na imagem para salvar ou enviar direto.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
