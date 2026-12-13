import React, { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Coffee,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  Fuel,
  Milestone,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import type {
  DayRecord,
  DriverSettings,
  ExpenseRecord,
  FortnightNfseStatus,
  FortnightPaymentStatus,
  FullReceiptRecord,
} from '../types';
import {
  buildNfseDescription,
  formatBRL,
  formatDateBR,
  formatMonthLabel,
  getQuinzena,
  getRouteCount,
  getTodayStr,
} from '../utils/storage';
import { getPhoto, savePhoto } from '../utils/photoDb';

interface MeiGovTabProps {
  settings: DriverSettings;
  days: Record<string, DayRecord>;
  expenses: ExpenseRecord[];
  receipts: FullReceiptRecord[];
  nfseStatus: Record<string, FortnightNfseStatus>;
  dasPaidMonths: Record<string, boolean>;
  theme: 'dark' | 'light';
  onUpdateSettings: (partial: Partial<DriverSettings>) => void;
  onToggleNfse: (key: string) => void;
  onSetPaymentStatus: (key: string, status: FortnightPaymentStatus) => void;
  onUpdateNfse: (key: string, patch: Partial<FortnightNfseStatus>) => void;
  onToggleDasPaid: (monthKey: string) => void;
  onDeleteExpense: (id: string) => void;
}

export const MeiGovTab: React.FC<MeiGovTabProps> = ({
  settings,
  days,
  expenses,
  receipts,
  nfseStatus,
  dasPaidMonths,
  theme,
  onUpdateSettings,
  onToggleNfse,
  onSetPaymentStatus,
  onUpdateNfse,
  onToggleDasPaid,
  onDeleteExpense,
}) => {
  const today = getTodayStr();
  const currentYear = today.slice(0, 4);
  const [monthKey, setMonthKey] = useState(today.slice(0, 7));
  const [quinzena, setQuinzena] = useState<1 | 2>(getQuinzena(today));
  const [copiedField, setCopiedField] = useState<'desc' | 'val' | 'wa' | null>(null);
  const [restoreFeedback, setRestoreFeedback] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [nfsePdfBusy, setNfsePdfBusy] = useState(false);
  const [nfseFeedback, setNfseFeedback] = useState<string | null>(null);

  const formatNfseFriendlyTitle = (key: string) => {
    const match = key.match(/^(\d{4}-\d{2})-Q([12])$/);
    if (!match) return `Nota ${key}`;
    const [, ym, q] = match;
    const rawLabel = formatMonthLabel(ym);
    const capitalized = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
    return `Nota ${q}ª Quinzena de ${capitalized}`;
  };

  const handleAttachNfsePdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNfsePdfBusy(true);
    setNfseFeedback(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const pdfId = `nfse_${nfseKey}`;
      await savePhoto(pdfId, dataUrl);
      onUpdateNfse(nfseKey, {
        emitted: true,
        emittedAt: nfseStatus[nfseKey]?.emittedAt || new Date().toISOString(),
        pdfId,
        pdfName: file.name,
        pdfMime: file.type || 'application/pdf',
        pdfUploadedAt: new Date().toISOString(),
      });
      setNfseFeedback(`${formatNfseFriendlyTitle(nfseKey)} salva com sucesso!`);
    } catch {
      setNfseFeedback('Não foi possível salvar o arquivo da nota.');
    } finally {
      setNfsePdfBusy(false);
    }
  };

  const buildDownloadFileName = (item: FortnightNfseStatus) => {
    const friendly = formatNfseFriendlyTitle(item.key).replace(/\s+/g, '_').replace(/\//g, '-');
    const ext = item.pdfName?.split('.').pop() || (item.pdfMime?.includes('image') ? 'png' : 'pdf');
    return `${friendly}.${ext}`;
  };

  const handleDownloadSavedNfse = async (item: FortnightNfseStatus) => {
    if (!item.pdfId) return;
    const dataUrl = await getPhoto(item.pdfId);
    if (!dataUrl) {
      setNfseFeedback('Arquivo não encontrado neste aparelho.');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = buildDownloadFileName(item);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setNfseFeedback(`Baixando ${formatNfseFriendlyTitle(item.key)}...`);
  };

  const handleShareSavedNfse = async (item: FortnightNfseStatus) => {
    if (!item.pdfId) return;
    const dataUrl = await getPhoto(item.pdfId);
    if (!dataUrl) {
      setNfseFeedback('Arquivo não encontrado neste aparelho.');
      return;
    }
    const title = formatNfseFriendlyTitle(item.key);
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], buildDownloadFileName(item), {
        type: item.pdfMime || blob.type || 'application/pdf',
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title,
          text: `${title} — Zolva Driver MEI`,
          files: [file],
        });
        return;
      }
    } catch {
      // fallback below
    }
    await handleDownloadSavedNfse(item);
    window.open(
      `https://wa.me/?text=${encodeURIComponent(`Segue a *${title}* emitida no portal Gov.br.`)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const savedNfseList = Object.values(nfseStatus)
    .filter((item) => Boolean(item.pdfId))
    .sort((a, b) => b.key.localeCompare(a.key));

  const cardClass = theme === 'dark' ? 'zolva-glass' : 'zolva-glass-light';
  const inputBg =
    theme === 'dark'
      ? 'bg-black/40 border-white/10 text-white placeholder:text-zinc-500'
      : 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400';

  const workedInQuinzena = Object.values(days).filter(
    (d) =>
      d.date.startsWith(monthKey) &&
      d.status === 'worked' &&
      getQuinzena(d.date) === quinzena
  );
  const fortnightTotal = workedInQuinzena.reduce((s, d) => s + d.routeValue, 0);
  const fortnightRoutesCount = workedInQuinzena.reduce((s, d) => s + getRouteCount(d), 0);

  const nfseKey = `${monthKey}-Q${quinzena}`;
  const isEmitted = nfseStatus[nfseKey]?.emitted ?? false;
  const paymentStatus: FortnightPaymentStatus =
    nfseStatus[nfseKey]?.paymentStatus ?? (isEmitted ? 'waiting' : 'pending');
  const isDasPaid = dasPaidMonths[monthKey] ?? false;
  const currentDayOfMonth = parseInt(today.slice(8, 10), 10);
  const showDasAlert = !isDasPaid && monthKey === today.slice(0, 7) && currentDayOfMonth >= 15;

  const descriptionText = buildNfseDescription(
    monthKey,
    quinzena,
    workedInQuinzena,
    fortnightTotal,
    settings.nfseTomador
  );

  const whatsappNfseUrl = `https://wa.me/?text=${encodeURIComponent(
    `*Nota Fiscal Emitida — Zolva Driver MEI*\n• Período: ${quinzena}ª Quinzena de ${formatMonthLabel(
      monthKey
    )}\n• Motorista: ${settings.driverName}\n• Rotas: ${fortnightRoutesCount}\n• Valor da NFS-e: ${formatBRL(
      fortnightTotal
    )}\n• Status: EMITIDA NO PORTAL GOV.BR\n\n_${descriptionText}_`
  )}`;

  const yearGross = Object.values(days)
    .filter((d) => d.date.startsWith(currentYear) && d.status === 'worked')
    .reduce((s, d) => s + d.routeValue, 0);
  const meiPct = Math.min(100, (yearGross / settings.meiAnnualLimit) * 100);

  const monthExpenses = expenses
    .filter((e) => e.date.startsWith(monthKey))
    .sort((a, b) => b.date.localeCompare(a.date));

  const copyText = async (text: string, field: 'desc' | 'val' | 'wa') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleCopyMonthlyWhatsApp = () => {
    const monthWorked = Object.values(days).filter(
      (d) => d.date.startsWith(monthKey) && d.status === 'worked'
    );
    const totalRoutes = monthWorked.reduce((acc, d) => acc + getRouteCount(d), 0);
    const gross = monthWorked.reduce((acc, d) => acc + d.routeValue, 0);
    const diesel = monthExpenses
      .filter((e) => e.category === 'diesel')
      .reduce((acc, e) => acc + e.amount, 0);
    const snacks = monthExpenses
      .filter((e) => e.category === 'snack')
      .reduce((acc, e) => acc + e.amount, 0);
    const other = monthExpenses
      .filter((e) => e.category === 'toll' || e.category === 'other')
      .reduce((acc, e) => acc + e.amount, 0);
    const net = gross - diesel - snacks - other;

    const msg = `*Fechamento MEI — ${formatMonthLabel(monthKey)}*\n• Motorista: ${settings.driverName}\n• Rotas realizadas: ${totalRoutes}\n• Faturamento Bruto: ${formatBRL(gross)}\n• Diesel: -${formatBRL(diesel)}\n• Alimentação/Rua: -${formatBRL(snacks)}\n• Outros/Pedágio: -${formatBRL(other)}\n• *Lucro Líquido Real: ${formatBRL(net)}*`;
    copyText(msg, 'wa');
  };

  const handleExportBackup = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      days,
      expenses,
      nfseStatus,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zolva-driver-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result as string);
        if (data.settings) localStorage.setItem('zolva_mei_settings_v1', JSON.stringify(data.settings));
        if (data.days) localStorage.setItem('zolva_mei_days_v1', JSON.stringify(data.days));
        if (data.expenses) localStorage.setItem('zolva_mei_expenses_v1', JSON.stringify(data.expenses));
        if (data.nfseStatus) localStorage.setItem('zolva_mei_nfse_v1', JSON.stringify(data.nfseStatus));
        setRestoreFeedback('Backup restaurado! Recarregando...');
        setTimeout(() => window.location.reload(), 900);
      } catch {
        setRestoreFeedback('Arquivo de backup inválido.');
      }
    };
    reader.readAsText(file);
  };

  const handleExportPdf = async () => {
    setPdfBusy(true);
    try {
      const { exportMonthlyPdfReport } = await import('../utils/pdfExport');
      await exportMonthlyPdfReport({
        monthKey,
        quinzena,
        settings,
        days,
        expenses,
        receipts,
        nfseStatus,
      });
    } finally {
      setPdfBusy(false);
    }
  };

  const handleExportCsv = () => {
    const rows: string[] = ['Data,Tipo,Categoria,Descricao,Valor'];
    Object.values(days)
      .filter((d) => d.date.startsWith(monthKey))
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((d) => {
        rows.push(
          `${d.date},Rota,${d.status === 'worked' ? 'Trabalhado' : 'Folga'},Rota Full,${
            d.status === 'worked' ? d.routeValue.toFixed(2) : '0.00'
          }`
        );
      });
    monthExpenses.forEach((e) => {
      rows.push(
        `${e.date},Gasto,${e.category},"${e.description.replace(/"/g, '""')}",-${e.amount.toFixed(2)}`
      );
    });
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zolva-mei-${monthKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pb-24 lg:pb-8">
      {/* Left: NFS-e Gov.br + MEI Limit */}
      <div className="lg:col-span-7 space-y-5">
        <div className={`${cardClass} rounded-2xl p-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold flex items-center gap-2">
              <FileText className="h-4 w-4 text-emerald-400" />
              Fechamento Quinzenal & NFS-e Gov.br
            </h2>
            <input
              type="month"
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value)}
              className={`${inputBg} font-num rounded-xl border px-2.5 py-1.5 text-xs`}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {([1, 2] as const).map((q) => (
              <button
                key={q}
                onClick={() => setQuinzena(q)}
                className={`rounded-xl py-2.5 text-xs font-bold border transition ${
                  quinzena === q
                    ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-300'
                    : 'border-white/[0.07] bg-black/25 text-zinc-400'
                }`}
              >
                {q}ª Quinzena
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-black/30 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] text-zinc-400">
                  Total da Nota ({fortnightRoutesCount} rota(s) • {formatMonthLabel(monthKey)})
                </p>
                <p className="font-num text-2xl font-extrabold text-emerald-400 mt-0.5">
                  {formatBRL(fortnightTotal)}
                </p>
              </div>
              <button
                onClick={() => copyText(fortnightTotal.toFixed(2).replace('.', ','), 'val')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold hover:bg-white/10"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedField === 'val' ? 'Copiado' : 'Copiar Valor'}
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  Discriminação pronta para o Portal Gov.br
                </span>
                <button
                  onClick={() => copyText(descriptionText, 'desc')}
                  className="text-xs font-semibold text-sky-400 hover:text-sky-300 flex items-center gap-1"
                >
                  <Copy className="h-3 w-3" />
                  {copiedField === 'desc' ? 'Texto copiado' : 'Copiar Texto'}
                </button>
              </div>
              <p className="rounded-xl border border-white/[0.06] bg-black/40 p-3 text-xs text-zinc-300 leading-relaxed">
                {descriptionText}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href="https://www.nfse.gov.br/EmissorNacional"
              target="_blank"
              rel="noopener noreferrer"
              className="zolva-btn-purple flex items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold"
            >
              <ExternalLink className="h-4 w-4" />
              Abrir Emissor Gov.br
            </a>

            <button
              onClick={() => onToggleNfse(nfseKey)}
              className={`flex items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold border transition ${
                isEmitted
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {isEmitted ? 'Nota Marcada como Emitida' : 'Marcar Nota como Emitida'}
            </button>
          </div>

          {isEmitted && (
            <a
              href={whatsappNfseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 transition shadow-lg shadow-emerald-500/20"
            >
              <Send className="h-4 w-4" />
              Compartilhar Nota Emitida direto no WhatsApp
            </a>
          )}

          {/* Attach & Save Emitted NFS-e PDF */}
          <div className="rounded-xl border border-purple-500/25 bg-purple-500/[0.07] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className={`text-[11px] font-bold flex items-center gap-1.5 ${theme === 'dark' ? 'text-purple-200' : 'text-purple-700'}`}>
                <Upload className="h-3.5 w-3.5 text-purple-400" />
                Anexar PDF da Nota Emitida ({formatNfseFriendlyTitle(nfseKey)})
              </p>
              {nfseStatus[nfseKey]?.pdfId && (
                <span className="font-mono text-[10px] font-bold text-emerald-400">
                  PDF Salvo
                </span>
              )}
            </div>
            <label className={`cursor-pointer flex items-center justify-center gap-2 rounded-xl border border-purple-500/40 bg-purple-500/15 py-2.5 text-xs font-bold hover:bg-purple-500/25 transition ${theme === 'dark' ? 'text-purple-200' : 'text-purple-700'}`}>
              <Upload className="h-4 w-4" />
              {nfsePdfBusy
                ? 'Salvando PDF...'
                : nfseStatus[nfseKey]?.pdfId
                ? 'Substituir PDF da Nota'
                : 'Colocar PDF / Foto da Nota Emitida'}
              <input
                type="file"
                accept="application/pdf,image/*"
                onChange={handleAttachNfsePdf}
                className="hidden"
              />
            </label>
            {nfseFeedback && (
              <p className="text-[11px] text-emerald-400 text-center">{nfseFeedback}</p>
            )}
          </div>

          {/* Fortnight Payment Status (Caiu na conta?) */}
          <div className="pt-2 border-t border-white/[0.06] space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5 text-purple-400" />
              Recebimento da Quinzena (Caiu na Conta?)
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'pending', label: 'Pendente', icon: Clock },
                { id: 'waiting', label: 'Aguardando', icon: Clock },
                { id: 'paid', label: 'Pago na Conta', icon: CheckCircle2 },
              ].map((st) => {
                const Icon = st.icon;
                const active = paymentStatus === st.id;
                return (
                  <button
                    key={st.id}
                    onClick={() => onSetPaymentStatus(nfseKey, st.id as FortnightPaymentStatus)}
                    className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold border transition ${
                      active
                        ? st.id === 'paid'
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : st.id === 'waiting'
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-purple-500/20 border-purple-400 text-purple-200'
                        : 'border-white/[0.06] bg-black/25 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Export Official PDF Report */}
          <button
            onClick={handleExportPdf}
            disabled={pdfBusy}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-purple-500/35 bg-purple-500/15 py-2.5 text-xs font-bold text-purple-200 hover:bg-purple-500/25 transition"
          >
            <FileDown className="h-4 w-4" />
            {pdfBusy ? 'Gerando PDF...' : 'Baixar Relatório PDF da Quinzena (com Fotos Full)'}
          </button>
        </div>

        {/* Saved NFS-e PDFs Archive */}
        <div className={`${cardClass} rounded-2xl p-5 space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <FileText className="h-4 w-4 text-purple-400" />
              Minhas Notas Emitidas Salvas ({savedNfseList.length})
            </h3>
          </div>

          {savedNfseList.length === 0 ? (
            <p className="text-xs text-zinc-400">
              Nenhuma nota em PDF anexada ainda. Assim que você emitir no Gov.br, anexe o PDF acima para deixar salvo por quinzena e compartilhar quando precisar.
            </p>
          ) : (
            <div className="space-y-2.5">
              {savedNfseList.map((item) => (
                <div
                  key={item.key}
                  className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className={`font-display text-xs font-bold truncate ${theme === 'dark' ? 'text-white' : 'text-zinc-900'}`}>
                        {formatNfseFriendlyTitle(item.key)}
                      </p>
                      <p className="text-[10px] text-zinc-400 truncate">
                        {item.pdfName || 'nota-fiscal.pdf'}
                        {item.pdfUploadedAt
                          ? ` • Salva em ${formatDateBR(item.pdfUploadedAt.slice(0, 10))}`
                          : ''}
                      </p>
                    </div>
                    <span className="font-mono text-[10px] font-bold text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full shrink-0">
                      EMITIDA
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadSavedNfse(item)}
                      className={`flex items-center justify-center gap-1 rounded-lg border border-purple-500/35 bg-purple-500/15 py-1.5 text-[11px] font-bold hover:bg-purple-500/25 ${theme === 'dark' ? 'text-purple-200' : 'text-purple-700'}`}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Baixar PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareSavedNfse(item)}
                      className="flex items-center justify-center gap-1 rounded-lg bg-emerald-500 py-1.5 text-[11px] font-extrabold text-slate-950 hover:bg-emerald-400"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Compartilhar
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateNfse(item.key, {
                          pdfId: undefined,
                          pdfName: undefined,
                          pdfMime: undefined,
                          pdfUploadedAt: undefined,
                        })
                      }
                      className="flex items-center justify-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remover
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* DAS MEI Monthly Control (Dia 20) */}
        <div
          className={`${cardClass} rounded-2xl p-5 space-y-3 ${
            showDasAlert ? 'border-amber-500/50 bg-amber-500/[0.06]' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              {showDasAlert ? (
                <AlertTriangle className="h-4 w-4 text-amber-400" />
              ) : (
                <Building2 className="h-4 w-4 text-purple-400" />
              )}
              Guia DAS MEI ({formatMonthLabel(monthKey)})
            </h3>
            <span
              className={`font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                isDasPaid
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : showDasAlert
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-white/10 text-zinc-300'
              }`}
            >
              {isDasPaid ? 'DAS PAGO' : 'Vence dia 20'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <a
              href="https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/pgmei.app/Identificacao"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-bold text-zinc-200 hover:bg-white/10"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Emitir DAS no PGMEI
            </a>
            <button
              onClick={() => onToggleDasPaid(monthKey)}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold border transition ${
                isDasPaid
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-500/35 text-amber-300 hover:bg-amber-500/25'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isDasPaid ? 'DAS Marcado como Pago' : 'Marcar DAS como Pago'}
            </button>
          </div>
        </div>

        <div className={`${cardClass} rounded-2xl p-5 space-y-3`}>
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-bold flex items-center gap-2">
              <Building2 className="h-4 w-4 text-amber-400" />
              Teto Anual MEI ({currentYear})
            </span>
            <span className="font-num text-zinc-400">
              {formatBRL(yearGross)} / {formatBRL(settings.meiAnnualLimit)}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-black/50 overflow-hidden border border-white/10">
            <div
              className={`h-full rounded-full transition-all ${
                meiPct > 85 ? 'bg-rose-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${meiPct}%` }}
            />
          </div>
          <p className="text-xs text-zinc-400">
            <span className="font-num font-semibold text-zinc-200">{meiPct.toFixed(1)}%</span> do
            limite anual utilizado. Lembrete: guia DAS vence todo dia 20.
          </p>
        </div>
      </div>

      {/* Right: Expenses & Settings */}
      <div className="lg:col-span-5 space-y-5">
        <div className={`${cardClass} rounded-2xl p-5 space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold">
              Extrato do Mês ({formatMonthLabel(monthKey)})
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleCopyMonthlyWhatsApp}
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-purple-300 hover:bg-white/10"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedField === 'wa' ? 'Copiado' : 'WhatsApp'}
              </button>
              <button
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-white/10"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
            </div>
          </div>

          {monthExpenses.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4 text-center">
              Nenhum gasto registrado neste mês.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {monthExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {exp.category === 'diesel' ? (
                      <Fuel className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    ) : exp.category === 'snack' ? (
                      <Coffee className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                    ) : (
                      <Milestone className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-zinc-200">{exp.description}</p>
                      <p className="font-num text-[10px] text-zinc-500">{formatDateBR(exp.date)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    <span className="font-num font-bold text-rose-400">
                      -{formatBRL(exp.amount)}
                    </span>
                    <button
                      onClick={() => onDeleteExpense(exp.id)}
                      className="text-zinc-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={`${cardClass} rounded-2xl p-5 space-y-3`}>
          <h3 className="font-display text-sm font-bold flex items-center gap-2">
            <Settings className="h-4 w-4 text-zinc-400" />
            Configurações do Motorista
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Nome / Apelido</label>
              <input
                type="text"
                value={settings.driverName}
                onChange={(e) => onUpdateSettings({ driverName: e.target.value })}
                className={`${inputBg} w-full rounded-xl border px-3 py-2`}
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Valor da Rota (R$)</label>
              <input
                type="number"
                value={settings.routeValue}
                onChange={(e) =>
                  onUpdateSettings({ routeValue: parseFloat(e.target.value) || 322 })
                }
                className={`${inputBg} font-num w-full rounded-xl border px-3 py-2`}
              />
            </div>
            <div className="col-span-2">
              <label className="block text-[11px] text-zinc-400 mb-1">
                Tomador / Empresa na NFS-e
              </label>
              <input
                type="text"
                value={settings.nfseTomador}
                onChange={(e) => onUpdateSettings({ nfseTomador: e.target.value })}
                className={`${inputBg} w-full rounded-xl border px-3 py-2`}
              />
            </div>
          </div>
        </div>

        {/* Backup & Restore */}
        <div className={`${cardClass} rounded-2xl p-5 space-y-3`}>
          <h3 className="font-display text-sm font-bold flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-purple-400" />
            Backup & Segurança dos Dados
          </h3>
          <p className="text-xs text-zinc-400">
            Salve uma cópia dos seus lançamentos antes de trocar de celular ou limpar o navegador.
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={handleExportBackup}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-purple-500/30 bg-purple-500/15 py-2.5 text-xs font-bold text-purple-200 hover:bg-purple-500/25"
            >
              <Download className="h-3.5 w-3.5" />
              Baixar Backup
            </button>
            <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-bold text-zinc-200 hover:bg-white/10">
              <Upload className="h-3.5 w-3.5" />
              Restaurar
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleImportBackup}
              />
            </label>
          </div>
          {restoreFeedback && (
            <p className="text-xs font-semibold text-emerald-400">{restoreFeedback}</p>
          )}
        </div>
      </div>
    </div>
  );
};
