import { jsPDF } from 'jspdf';
import type {
  DayRecord,
  DriverSettings,
  ExpenseRecord,
  FortnightNfseStatus,
  FullReceiptRecord,
} from '../types';
import { getPhoto } from './photoDb';
import { formatBRL, formatDateBR, formatMonthLabel, getQuinzena, getRouteCount } from './storage';

export async function exportMonthlyPdfReport(params: {
  monthKey: string;
  quinzena: 1 | 2;
  settings: DriverSettings;
  days: Record<string, DayRecord>;
  expenses: ExpenseRecord[];
  receipts: FullReceiptRecord[];
  nfseStatus: Record<string, FortnightNfseStatus>;
}): Promise<void> {
  const { monthKey, quinzena, settings, days, expenses, receipts, nfseStatus } = params;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  // Header
  doc.setFillColor(18, 12, 34);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(192, 132, 252);
  doc.setFontSize(10);
  doc.text('ZOLVA DRIVER MEI  •  RELATÓRIO OPERACIONAL & FULL', 14, 12);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text(`${quinzena}ª Quinzena — ${formatMonthLabel(monthKey).toUpperCase()}`, 14, 21);

  doc.setTextColor(180, 180, 195);
  doc.setFontSize(9);
  const truckInfo = settings.truckModel
    ? `${settings.truckModel}${settings.truckPlate ? ` (${settings.truckPlate})` : ''}`
    : 'Veículo não informado';
  doc.text(
    `Motorista: ${settings.driverName}  |  CNPJ: ${settings.cnpj || 'Não informado'}  |  ${truckInfo}`,
    14,
    28
  );

  // Filter fortnight data
  const workedDays = Object.values(days)
    .filter(
      (d) => d.date.startsWith(monthKey) && d.status === 'worked' && getQuinzena(d.date) === quinzena
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalRoutes = workedDays.reduce((acc, d) => acc + getRouteCount(d), 0);
  const gross = workedDays.reduce((acc, d) => acc + d.routeValue, 0);

  const qExpenses = expenses.filter(
    (e) => e.date.startsWith(monthKey) && getQuinzena(e.date) === quinzena
  );
  const diesel = qExpenses
    .filter((e) => e.category === 'diesel')
    .reduce((acc, e) => acc + e.amount, 0);
  const snacks = qExpenses
    .filter((e) => e.category === 'snack')
    .reduce((acc, e) => acc + e.amount, 0);
  const other = qExpenses
    .filter((e) => e.category === 'toll' || e.category === 'other')
    .reduce((acc, e) => acc + e.amount, 0);
  const net = gross - diesel - snacks - other;

  const nfseKey = `${monthKey}-Q${quinzena}`;
  const nfse = nfseStatus[nfseKey];
  const payLabel =
    nfse?.paymentStatus === 'paid'
      ? 'PAGO NA CONTA'
      : nfse?.paymentStatus === 'waiting'
      ? 'AGUARDANDO PAGAMENTO'
      : 'PENDENTE';

  let y = 42;
  doc.setTextColor(25, 25, 35);
  doc.setFontSize(11);
  doc.text('Resumo Financeiro da Quinzena', 14, y);
  y += 6;

  doc.setFontSize(9.5);
  doc.setTextColor(60, 60, 75);
  doc.text(`Rotas realizadas: ${totalRoutes} rota(s)`, 14, y);
  doc.text(`Faturamento Bruto: ${formatBRL(gross)}`, 80, y);
  doc.text(`NFS-e: ${nfse?.emitted ? 'EMITIDA' : 'NÃO EMITIDA'}`, 148, y);
  y += 6;

  doc.text(`(-) Diesel: ${formatBRL(diesel)}`, 14, y);
  doc.text(`(-) Alimentação/Rua: ${formatBRL(snacks)}`, 80, y);
  doc.text(`(-) Outros: ${formatBRL(other)}`, 148, y);
  y += 7;

  doc.setFontSize(11);
  doc.setTextColor(16, 120, 80);
  doc.text(`Lucro Líquido Real: ${formatBRL(net)}`, 14, y);
  doc.setTextColor(90, 50, 160);
  doc.setFontSize(9.5);
  doc.text(`Status Pagamento: ${payLabel}`, 115, y);
  y += 8;

  doc.setDrawColor(210, 200, 230);
  doc.line(14, y, 196, y);
  y += 7;

  // Worked Days List
  doc.setTextColor(25, 25, 35);
  doc.setFontSize(11);
  doc.text('Dias Trabalhados no Período', 14, y);
  y += 6;

  doc.setFontSize(9);
  doc.setTextColor(70, 70, 85);
  if (workedDays.length === 0) {
    doc.text('Nenhuma rota registrada nesta quinzena.', 14, y);
    y += 7;
  } else {
    workedDays.forEach((d) => {
      if (y > 272) {
        doc.addPage();
        y = 18;
      }
      const cnt = getRouteCount(d);
      doc.text(
        `${formatDateBR(d.date)}  •  ${cnt} rota(s)${cnt === 2 ? ' (2ª Saída)' : ''}  •  ${formatBRL(
          d.routeValue
        )}`,
        16,
        y
      );
      y += 5.5;
    });
  }

  y += 4;
  doc.line(14, y, 196, y);
  y += 7;

  // Full Logistics Audit + Photos
  const qReceipts = receipts
    .filter((r) => r.monthKey === monthKey && r.quinzena === quinzena)
    .sort((a, b) => a.date.localeCompare(b.date));

  doc.setTextColor(25, 25, 35);
  doc.setFontSize(11);
  doc.text(`Conferências Coleta Full (${qReceipts.length})`, 14, y);
  y += 7;

  if (qReceipts.length === 0) {
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 115);
    doc.text('Nenhuma nota de descarga registrada nesta quinzena.', 14, y);
  } else {
    for (const rec of qReceipts) {
      if (y > 225) {
        doc.addPage();
        y = 18;
      }
      doc.setFontSize(9.5);
      doc.setTextColor(rec.isMatch ? 16 : 190, rec.isMatch ? 120 : 40, rec.isMatch ? 80 : 60);
      const statusText = rec.isMatch
        ? 'POSITIVO (Bateu)'
        : `NEGATIVO (Dif: ${rec.diff > 0 ? `+${rec.diff}` : rec.diff})`;
      doc.text(
        `${formatDateBR(rec.date)}  |  Envio: ${rec.envioCount}  |  Base: ${rec.baseCount}  |  ${statusText}`,
        14,
        y
      );
      y += 5;

      if (rec.observation) {
        doc.setFontSize(8.5);
        doc.setTextColor(90, 90, 105);
        doc.text(`Obs: ${rec.observation}`, 16, y);
        y += 5;
      }

      if (rec.basePhotoId) {
        const photoUrl = await getPhoto(rec.basePhotoId);
        if (photoUrl) {
          if (y > 225) {
            doc.addPage();
            y = 18;
          }
          try {
            const format = photoUrl.includes('image/png') ? 'PNG' : 'JPEG';
            doc.addImage(photoUrl, format, 16, y, 52, 38);
            y += 42;
          } catch {
            // Skip invalid image format
          }
        }
      } else {
        y += 2;
      }
    }
  }

  doc.save(`zolva-relatorio-${monthKey}-Q${quinzena}.pdf`);
}
