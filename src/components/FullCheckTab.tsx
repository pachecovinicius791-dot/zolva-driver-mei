import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Eye,
  FileImage,
  Loader2,
  PackageCheck,
  ScanText,
  Share2,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { DayRecord, FullReceiptRecord } from '../types';
import { deletePhoto, getPhoto, savePhoto } from '../utils/photoDb';
import {
  formatBRL,
  formatDateBR,
  formatMonthLabel,
  getMonthKey,
  getQuinzena,
  getRouteCount,
  getTodayStr,
} from '../utils/storage';

interface FullCheckTabProps {
  receipts: FullReceiptRecord[];
  days: Record<string, DayRecord>;
  theme: 'dark' | 'light';
  onAddReceipt: (rec: FullReceiptRecord) => void;
  onDeleteReceipt: (id: string) => void;
}

function extractPacotesCount(text: string): number | null {
  // Priority 1: "Pacotes" followed by newline/spaces and a number below it
  const pacotesMatch = text.match(/pacotes?\s*[\r\n:.-]*\s*(\d{1,5})/i);
  if (pacotesMatch) return parseInt(pacotesMatch[1], 10);

  // Priority 2: Other common keywords
  const keywordMatch = text.match(
    /(?:total|qtd|qtde|quantidade|volumes|bipados|recebidos|conferidos)\D{0,12}(\d{1,5})/i
  );
  if (keywordMatch) return parseInt(keywordMatch[1], 10);

  // Fallback: standalone 1-4 digit numbers in the top crop
  const nums = (text.match(/\b\d{1,4}\b/g) || [])
    .map((n) => parseInt(n, 10))
    .filter((n) => n > 0 && n < 2000 && n !== 2025 && n !== 2026);
  if (nums.length === 0) return null;
  return Math.max(...nums);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function preprocessImageForOcr(dataUrl: string, cropTopOnly: boolean): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const srcHeight = cropTopOnly ? Math.max(120, Math.floor(img.height * 0.42)) : img.height;
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = srcHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.filter = 'grayscale(100%) contrast(175%) brightness(105%)';
      ctx.drawImage(img, 0, 0, img.width, srcHeight, 0, 0, img.width, srcHeight);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function dataUrlToFile(dataUrl: string, filename: string): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], filename, { type: blob.type || 'image/png' });
}

export const FullCheckTab: React.FC<FullCheckTabProps> = ({
  receipts,
  days,
  theme,
  onAddReceipt,
  onDeleteReceipt,
}) => {
  const today = getTodayStr();
  const [date, setDate] = useState(today);
  const [envioCount, setEnvioCount] = useState('');
  const [baseCount, setBaseCount] = useState('');
  const [observation, setObservation] = useState('');

  const [envioPreview, setEnvioPreview] = useState<string | null>(null);
  const [basePreview, setBasePreview] = useState<string | null>(null);
  const [ocrRawText, setOcrRawText] = useState('');
  const [ocrLoading, setOcrLoading] = useState<'envio' | 'base' | null>(null);

  const [filterMonth, setFilterMonth] = useState(today.slice(0, 7));
  const [filterQuinzena, setFilterQuinzena] = useState<1 | 2>(getQuinzena(today));
  const [modalPhoto, setModalPhoto] = useState<{
    title: string;
    url: string;
    fileBase: string;
    caption?: string;
    notice?: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const cardClass = theme === 'dark' ? 'zolva-glass' : 'zolva-glass-light';
  const inputBg =
    theme === 'dark'
      ? 'bg-black/40 border-white/10 text-white placeholder:text-zinc-500'
      : 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400';

  const runOcr = async (dataUrl: string, target: 'envio' | 'base') => {
    setOcrLoading(target);
    try {
      // For base receipt, crop only the top ~42% where "Pacotes" + number below appears
      const enhancedUrl = await preprocessImageForOcr(dataUrl, target === 'base');
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('por');
      const {
        data: { text },
      } = await worker.recognize(enhancedUrl);
      await worker.terminate();
      setOcrRawText(text.trim());
      const detected = extractPacotesCount(text);
      if (detected !== null) {
        if (target === 'envio') setEnvioCount(String(detected));
        else setBaseCount(String(detected));
      }
    } catch {
      // Manual fallback
    } finally {
      setOcrLoading(null);
    }
  };

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'envio' | 'base'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    if (target === 'envio') setEnvioPreview(dataUrl);
    else setBasePreview(dataUrl);
    await runOcr(dataUrl, target);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const envNum = parseInt(envioCount, 10);
    const baseNum = parseInt(baseCount, 10);
    if (isNaN(envNum) || isNaN(baseNum)) return;

    const id = `rec_${Date.now()}`;
    let envioPrintId: string | undefined;
    let basePhotoId: string | undefined;

    if (envioPreview) {
      envioPrintId = `${id}_envio`;
      await savePhoto(envioPrintId, envioPreview);
    }
    if (basePreview) {
      basePhotoId = `${id}_base`;
      await savePhoto(basePhotoId, basePreview);
    }

    const diff = baseNum - envNum;
    const record: FullReceiptRecord = {
      id,
      date,
      monthKey: getMonthKey(date),
      quinzena: getQuinzena(date),
      envioCount: envNum,
      baseCount: baseNum,
      diff,
      isMatch: diff === 0,
      envioPrintId,
      basePhotoId,
      ocrRawText: ocrRawText || undefined,
      observation: observation.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    onAddReceipt(record);
    setEnvioCount('');
    setBaseCount('');
    setObservation('');
    setEnvioPreview(null);
    setBasePreview(null);
    setOcrRawText('');
    setFilterMonth(getMonthKey(date));
    setFilterQuinzena(getQuinzena(date));
  };

  const handleViewPhoto = async (
    photoId: string | undefined,
    title: string,
    fileBase: string,
    caption?: string
  ) => {
    if (!photoId) return;
    const url = await getPhoto(photoId);
    if (url) setModalPhoto({ title, url, fileBase, caption });
  };

  const handleSharePhoto = async (photoId: string | undefined, title: string, caption: string) => {
    if (!photoId) return;
    const url = await getPhoto(photoId);
    if (!url) return;
    const fileBase = title.replace(/\s+/g, '-').toLowerCase();
    try {
      const file = await dataUrlToFile(url, `${fileBase}.png`);
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title, text: caption, files: [file] });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title, text: caption });
        return;
      }
    } catch {
      // fallback to preview modal with WhatsApp & download options
    }
    setModalPhoto({
      title,
      url,
      fileBase,
      caption,
      notice:
        'Segure o dedo na imagem para salvar/enviar, ou use os botões abaixo para baixar ou mandar no WhatsApp.',
    });
  };

  const handleRemove = async (rec: FullReceiptRecord) => {
    if (rec.envioPrintId) await deletePhoto(rec.envioPrintId);
    if (rec.basePhotoId) await deletePhoto(rec.basePhotoId);
    onDeleteReceipt(rec.id);
  };

  const handleCopyWhatsApp = async (rec: FullReceiptRecord) => {
    const statusLabel = rec.isMatch
      ? 'POSITIVO (Conferência bateu)'
      : `NEGATIVO (Divergência de ${rec.diff > 0 ? `+${rec.diff}` : rec.diff} pacote(s))`;
    const msg = `*Conferência Coleta Full (${formatDateBR(rec.date)})*\n• Envio Logistics: ${rec.envioCount} pacotes\n• Papel da Base: ${rec.baseCount} pacotes\n• Status: ${statusLabel}${rec.observation ? `\n• Obs: ${rec.observation}` : ''}`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedId(rec.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  const availableMonths = Array.from(
    new Set([today.slice(0, 7), ...receipts.map((r) => r.monthKey)])
  ).sort((a, b) => b.localeCompare(a));

  const filtered = receipts
    .filter((r) => r.monthKey === filterMonth && r.quinzena === filterQuinzena)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const positiveCount = filtered.filter((r) => r.isMatch).length;
  const negativeCount = filtered.filter((r) => !r.isMatch).length;

  // Fortnight Mirror (Espelho de Pagamento: Rotas + Bipados + Comprovantes)
  const mirrorDays = Object.values(days)
    .filter(
      (d) =>
        d.date.startsWith(filterMonth) &&
        getQuinzena(d.date) === filterQuinzena &&
        d.status === 'worked'
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const mirrorTotalRoutes = mirrorDays.reduce((acc, d) => acc + getRouteCount(d), 0);
  const mirrorTotalValue = mirrorDays.reduce((acc, d) => acc + d.routeValue, 0);
  const totalEnvioBipado = filtered.reduce((acc, r) => acc + r.envioCount, 0);
  const totalBaseConferido = filtered.reduce((acc, r) => acc + r.baseCount, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pb-24 lg:pb-8">
      {/* Left: New Check Form */}
      <form
        onSubmit={handleSave}
        className={`${cardClass} lg:col-span-5 rounded-2xl p-5 space-y-4 h-fit`}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-bold flex items-center gap-2">
            <PackageCheck className="h-4 w-4 text-purple-400" />
            Conferência Full (Envio × Base)
          </h2>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`${inputBg} font-num rounded-lg border px-2.5 py-1 text-xs`}
          />
        </div>

        {/* 1. Envio Logistics */}
        <div className="rounded-xl border border-white/[0.06] bg-black/25 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-sky-400 font-semibold">
              1. Bipadagem Envio Logistics
            </span>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sky-500/15 border border-sky-500/25 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25">
              <FileImage className="h-3.5 w-3.5" />
              {ocrLoading === 'envio' ? 'Lendo print...' : 'Print Envio (OCR)'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileChange(e, 'envio')}
              />
            </label>
          </div>
          <input
            type="number"
            inputMode="numeric"
            required
            placeholder="Qtd bipada no Envio Logistics"
            value={envioCount}
            onChange={(e) => setEnvioCount(e.target.value)}
            className={`${inputBg} font-num w-full rounded-xl border px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none`}
          />
          {envioPreview && (
            <p className="text-[11px] text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" /> Print anexado e será salvo na galeria
            </p>
          )}
        </div>

        {/* 2. Base Receipt (Top Crop OCR for "Pacotes" + number below) */}
        <div className="rounded-xl border border-white/[0.06] bg-black/25 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
              2. Comprovante da Base (Topo: Pacotes)
            </span>
            <div className="flex items-center gap-1.5">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-500/20 border border-amber-500/35 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/30">
                {ocrLoading === 'base' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Camera className="h-3.5 w-3.5" />
                )}
                {ocrLoading === 'base' ? 'Lendo...' : 'Câmera'}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => handleFileChange(e, 'base')}
                />
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-white/15">
                <FileImage className="h-3.5 w-3.5" />
                Galeria
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileChange(e, 'base')}
                />
              </label>
            </div>
          </div>
          <input
            type="number"
            inputMode="numeric"
            required
            placeholder="Número embaixo de 'Pacotes' no comprovante"
            value={baseCount}
            onChange={(e) => setBaseCount(e.target.value)}
            className={`${inputBg} font-num w-full rounded-xl border px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none`}
          />
          {basePreview && (
            <div className="flex items-center gap-2.5 pt-1">
              <img
                src={basePreview}
                alt="Prévia da nota"
                className="h-12 w-12 rounded-lg object-cover border border-white/15"
              />
              <span className="text-[11px] text-zinc-400">
                Leitura focada na parte de cima ("Pacotes"). Confirme o número antes de salvar.
              </span>
            </div>
          )}
          {ocrRawText && (
            <details className="text-[11px] text-zinc-400">
              <summary className="cursor-pointer flex items-center gap-1 text-zinc-300">
                <ScanText className="h-3 w-3" /> Texto lido no topo da imagem (OCR)
              </summary>
              <p className="mt-1 rounded-lg bg-black/50 p-2 font-mono text-[10px] whitespace-pre-wrap">
                {ocrRawText}
              </p>
            </details>
          )}
        </div>

        <input
          type="text"
          placeholder="Observação opcional (ex: 1 volume ficou sem bipar)"
          value={observation}
          onChange={(e) => setObservation(e.target.value)}
          className={`${inputBg} w-full rounded-xl border px-3.5 py-2.5 text-xs focus:border-purple-500 focus:outline-none`}
        />

        {envioCount !== '' && baseCount !== '' && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-bold flex items-center gap-2 ${
              Number(envioCount) === Number(baseCount)
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
            }`}
          >
            {Number(envioCount) === Number(baseCount) ? (
              <>
                <CheckCircle2 className="h-4 w-4 shrink-0" /> POSITIVO: Quantidade conferida ({envioCount} pacotes)
              </>
            ) : (
              <>
                <XCircle className="h-4 w-4 shrink-0" /> NEGATIVO: Divergência de{' '}
                {Number(baseCount) - Number(envioCount)} pacote(s)
              </>
            )}
          </div>
        )}

        <button type="submit" className="zolva-btn-purple w-full rounded-xl py-3 text-sm font-bold">
          Salvar Conferência e Arquivar Fotos
        </button>
      </form>

      {/* Right: Espelho da Quinzena + Archive */}
      <div className="lg:col-span-7 space-y-5">
        {/* Fortnight Payment Mirror */}
        <div className={`${cardClass} rounded-2xl p-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-purple-400" />
                Espelho de Conferência da Quinzena
              </h3>
              <p className="text-xs text-zinc-400">
                Confronte suas rotas, bipados e comprovantes com o espelho de pagamento
              </p>
            </div>
            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className={`${inputBg} rounded-xl border px-3 py-1.5 text-xs capitalize`}
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {([1, 2] as const).map((q) => (
                <button
                  key={q}
                  onClick={() => setFilterQuinzena(q)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    filterQuinzena === q
                      ? 'zolva-btn-purple'
                      : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  {q}ª Quinzena
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3 font-num text-xs font-bold">
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> {positiveCount} Ok
              </span>
              <span className="inline-flex items-center gap-1 text-rose-400">
                <XCircle className="h-3.5 w-3.5" /> {negativeCount} Div.
              </span>
            </div>
          </div>

          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <div className="rounded-xl border border-white/[0.06] bg-black/30 p-2.5">
              <p className="font-mono text-[10px] uppercase text-zinc-400">Rotas / Valor</p>
              <p className="font-num text-sm font-extrabold text-purple-300 mt-0.5">
                {mirrorTotalRoutes}x • {formatBRL(mirrorTotalValue)}
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-black/30 p-2.5">
              <p className="font-mono text-[10px] uppercase text-zinc-400">Total Bipado</p>
              <p className="font-num text-sm font-extrabold text-sky-400 mt-0.5">
                {totalEnvioBipado} pcts
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-black/30 p-2.5">
              <p className="font-mono text-[10px] uppercase text-zinc-400">Total Base</p>
              <p className="font-num text-sm font-extrabold text-amber-300 mt-0.5">
                {totalBaseConferido} pcts
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-black/30 p-2.5">
              <p className="font-mono text-[10px] uppercase text-zinc-400">Diferença</p>
              <p
                className={`font-num text-sm font-extrabold mt-0.5 ${
                  totalBaseConferido - totalEnvioBipado === 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {totalBaseConferido - totalEnvioBipado > 0
                  ? `+${totalBaseConferido - totalEnvioBipado}`
                  : totalBaseConferido - totalEnvioBipado}
              </p>
            </div>
          </div>

          {/* Day-by-day Mirror Table */}
          {mirrorDays.length > 0 && (
            <div className="rounded-xl border border-white/[0.06] bg-black/25 p-3 space-y-1.5 max-h-48 overflow-y-auto">
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 mb-1">
                Conferência Dia a Dia (Espelho × Comprovante)
              </p>
              {mirrorDays.map((d) => {
                const dayReceipts = filtered.filter((r) => r.date === d.date);
                const envSum = dayReceipts.reduce((s, r) => s + r.envioCount, 0);
                const baseSum = dayReceipts.reduce((s, r) => s + r.baseCount, 0);
                const cnt = getRouteCount(d);
                return (
                  <div
                    key={d.date}
                    className="flex items-center justify-between text-xs py-1 border-b border-white/[0.04] last:border-0"
                  >
                    <span className="font-num text-zinc-200">
                      {formatDateBR(d.date)} • {cnt}x ({formatBRL(d.routeValue)})
                    </span>
                    {dayReceipts.length > 0 ? (
                      <span
                        className={`font-num text-[11px] font-bold ${
                          envSum === baseSum ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        Envio {envSum} / Base {baseSum}
                      </span>
                    ) : (
                      <span className="text-[11px] text-zinc-500">Sem foto anexada</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Saved Receipts Gallery */}
        <div className={`${cardClass} rounded-2xl p-5 space-y-3`}>
          <h3 className="font-display text-sm font-bold">
            Comprovantes e Prints Salvos ({filtered.length})
          </h3>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 py-10 text-center text-xs text-zinc-500">
              Nenhuma nota arquivada nesta quinzena.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.map((rec) => (
                <div
                  key={rec.id}
                  className={`rounded-xl border p-3.5 transition ${
                    rec.isMatch
                      ? 'border-emerald-500/25 bg-emerald-500/[0.04]'
                      : 'border-rose-500/30 bg-rose-500/[0.06]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {rec.isMatch ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="h-5 w-5 text-rose-400 shrink-0" />
                      )}
                      <div>
                        <p className="font-num text-xs font-bold">
                          {formatDateBR(rec.date)} • {rec.quinzena}ª Quinzena
                        </p>
                        <p className="text-xs text-zinc-300 mt-0.5">
                          Envio: <b className="font-num">{rec.envioCount}</b> | Base:{' '}
                          <b className="font-num">{rec.baseCount}</b>{' '}
                          {!rec.isMatch && (
                            <span className="font-num text-rose-400 font-bold">
                              (Dif: {rec.diff > 0 ? `+${rec.diff}` : rec.diff})
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        onClick={() => handleCopyWhatsApp(rec)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 hover:bg-white/10"
                        title="Copiar resumo para WhatsApp"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {copiedId === rec.id ? 'Copiado' : 'Texto'}
                      </button>
                      {rec.basePhotoId && (
                        <>
                          <button
                            onClick={() =>
                              handleViewPhoto(
                                rec.basePhotoId,
                                `Comprovante Base - ${formatDateBR(rec.date)}`,
                                `comprovante-base-${rec.date}`
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] font-semibold text-sky-400 hover:bg-white/10"
                            title="Ver foto do comprovante"
                          >
                            <Eye className="h-3.5 w-3.5" /> Foto
                          </button>
                          <button
                            onClick={() =>
                              handleSharePhoto(
                                rec.basePhotoId,
                                `Comprovante ${formatDateBR(rec.date)}`,
                                `Comprovante Full ${formatDateBR(rec.date)} — Envio: ${rec.envioCount} | Base: ${rec.baseCount}`
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                            title="Compartilhar foto do comprovante"
                          >
                            <Share2 className="h-3.5 w-3.5" /> Compartilhar
                          </button>
                        </>
                      )}
                      {rec.envioPrintId && (
                        <button
                          onClick={() =>
                            handleViewPhoto(
                              rec.envioPrintId,
                              `Print Envio Logistics - ${formatDateBR(rec.date)}`,
                              `print-envio-${rec.date}`,
                              `Print Envio Logistics ${formatDateBR(rec.date)} — Envio: ${rec.envioCount} | Base: ${rec.baseCount}`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] font-semibold text-purple-300 hover:bg-white/10"
                          title="Ver print do Envio Logistics"
                        >
                          <FileImage className="h-3.5 w-3.5" /> Print
                        </button>
                      )}
                      <button
                        onClick={() => handleRemove(rec)}
                        className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-400 hover:text-rose-400"
                        title="Excluir"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {rec.observation && (
                    <p className="mt-2 text-xs text-zinc-400 pl-7">{rec.observation}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {modalPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="zolva-glass w-full max-w-lg rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold text-white">{modalPhoto.title}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={async () => {
                    try {
                      const file = await dataUrlToFile(modalPhoto.url, `${modalPhoto.fileBase}.png`);
                      if (navigator.canShare && navigator.canShare({ files: [file] })) {
                        await navigator.share({
                          title: modalPhoto.title,
                          text: modalPhoto.caption,
                          files: [file],
                        });
                        return;
                      }
                      if (navigator.share && modalPhoto.caption) {
                        await navigator.share({ title: modalPhoto.title, text: modalPhoto.caption });
                        return;
                      }
                    } catch {
                      // fallback below
                    }
                    const waText = modalPhoto.caption || modalPhoto.title;
                    window.open(
                      `https://wa.me/?text=${encodeURIComponent(waText)}`,
                      '_blank',
                      'noopener,noreferrer'
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-bold text-slate-950"
                >
                  <Share2 className="h-3.5 w-3.5" /> Compartilhar
                </button>
                <a
                  href={modalPhoto.url}
                  download={`${modalPhoto.fileBase}.png`}
                  className="inline-flex items-center gap-1 rounded-lg border border-purple-500/40 bg-purple-500/20 px-2.5 py-1 text-xs font-bold text-purple-200"
                >
                  Baixar
                </a>
                <button
                  onClick={() => setModalPhoto(null)}
                  className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <img
              src={modalPhoto.url}
              alt={modalPhoto.title}
              className="max-h-[75vh] w-full rounded-xl object-contain bg-black"
            />
            {modalPhoto.notice && (
              <p className="text-[11px] text-zinc-300 text-center">{modalPhoto.notice}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
