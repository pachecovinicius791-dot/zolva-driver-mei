import type { DriverSettings } from '../types';
import type { DriverBadge, DriverProgression } from './storage';

export type BragStyle = 'zueira' | 'desafio' | 'pro';

export function buildBragMessage(
  style: BragStyle,
  settings: DriverSettings,
  prog: DriverProgression,
  singleBadge?: DriverBadge
): string {
  const truckInfo = settings.truckModel
    ? `${settings.truckModel}${settings.truckPlate ? ` (${settings.truckPlate})` : ''}`
    : 'Bruto na pista';
  const unlockedCount = prog.badges.filter((b) => b.unlocked).length;

  if (singleBadge) {
    return `Desbloqueei o selo *"${singleBadge.title}"* no Zolva Driver MEI! (${singleBadge.desc})\n\n• Motorista: ${settings.driverName}\n• Nível ${prog.level} — ${prog.levelTitle} (${prog.xp} XP)\n• Caminhão: ${truckInfo}\n\nBora acelerar que o Full não espera! 🚛💨`;
  }

  if (style === 'zueira') {
    return `Segura o pai na pista! 😎🚛\nJá tô no *Nível ${prog.level} (${prog.levelTitle})* com *${prog.xp} XP* no Zolva Driver MEI!\n\n• ${prog.totalRoutesAllTime} rota(s) no currículo\n• ${prog.totalDoubleDays} dia(s) de 2ª saída (dobradinha!)\n• ${unlockedCount}/${prog.badges.length} selos desbloqueados\n• Máquina: ${truckInfo}\n\nQuem quiser me alcançar vai ter que acordar antes das 09h! 😂🔥`;
  }

  if (style === 'desafio') {
    return `Desafio aberto pro grupo! 🏆🚚\nBati *${prog.totalRoutesAllTime} rotas* e cheguei no *Nível ${prog.level} — ${prog.levelTitle}* (${prog.xp} XP)!\n\nConsegui ${unlockedCount} selo(s) de conquista e ${prog.totalFullMatches} conferência(s) Full sem erro.\n\nQuero ver quem faz a segundinha hoje pra encostar no placar! 💪⚡`;
  }

  return `*Cartão de Performance — Zolva Driver MEI*\n• Motorista: ${settings.driverName}\n• Nível ${prog.level}: ${prog.levelTitle} (${prog.xp} XP)\n• Rotas concluídas: ${prog.totalRoutesAllTime} (${prog.totalDoubleDays} dobradas)\n• Selos conquistados: ${unlockedCount}/${prog.badges.length}\n• Veículo: ${truckInfo}`;
}

export async function generateAchievementCardFile(
  settings: DriverSettings,
  prog: DriverProgression,
  truckPhotoUrl: string | null
): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d')!;

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 1080, 1080);
  bg.addColorStop(0, '#090612');
  bg.addColorStop(0.55, '#170E2E');
  bg.addColorStop(1, '#07050C');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1080);

  // Subtle purple glow circle
  const glow = ctx.createRadialGradient(850, 200, 40, 850, 200, 520);
  glow.addColorStop(0, 'rgba(168, 85, 247, 0.32)');
  glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1080, 1080);

  // Outer border by frame tier (bronze, prata, ouro, lenda)
  const tierColor =
    prog.frameTier === 'lenda'
      ? 'rgba(192, 132, 252, 0.85)'
      : prog.frameTier === 'ouro'
      ? 'rgba(251, 191, 36, 0.8)'
      : prog.frameTier === 'prata'
      ? 'rgba(203, 213, 225, 0.7)'
      : 'rgba(180, 83, 9, 0.65)';
  ctx.strokeStyle = tierColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, 1008, 1008);

  // Header brand
  ctx.fillStyle = '#C084FC';
  ctx.font = 'bold 28px monospace';
  ctx.fillText(`ZOLVA DRIVER MEI • PATENTE ${prog.frameTier.toUpperCase()}`, 80, 110);

  // Driver name & level
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(settings.driverName || 'Parceiro Zolva', 80, 200);

  ctx.fillStyle = '#FBBF24';
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText(`NÍVEL ${prog.level} — ${prog.levelTitle.toUpperCase()}`, 80, 258);

  ctx.fillStyle = '#A78BFA';
  ctx.font = 'bold 28px monospace';
  ctx.fillText(`${prog.xp} XP ACUMULADOS`, 80, 305);

  // Truck photo or placeholder box
  if (truckPhotoUrl) {
    await new Promise<void>((resolve) => {
      const img = new Image();
      img.onload = () => {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(80, 345, 920, 340, 24);
        ctx.clip();
        const scale = Math.max(920 / img.width, 340 / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, 80 + (920 - w) / 2, 345 + (340 - h) / 2, w, h);
        ctx.restore();
        resolve();
      };
      img.onerror = () => resolve();
      img.src = truckPhotoUrl;
    });
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.beginPath();
    ctx.roundRect(80, 345, 920, 340, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.2)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#A1A1AA';
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText(
      settings.truckModel
        ? `${settings.truckModel} ${settings.truckPlate ? `• ${settings.truckPlate}` : ''}`
        : 'COLETA FULL MERCADO LIVRE',
      120,
      525
    );
  }

  // Stats boxes
  const unlockedCount = prog.badges.filter((b) => b.unlocked).length;
  const stats = [
    { label: 'ROTAS FEITAS', value: String(prog.totalRoutesAllTime) },
    { label: '2ª SAÍDAS', value: String(prog.totalDoubleDays) },
    { label: 'SELOS', value: `${unlockedCount}/${prog.badges.length}` },
  ];

  stats.forEach((st, idx) => {
    const x = 80 + idx * 315;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.roundRect(x, 725, 290, 150, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#A1A1AA';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(st.label, x + 28, 775);

    ctx.fillStyle = '#34D399';
    ctx.font = 'bold 54px monospace';
    ctx.fillText(st.value, x + 28, 845);
  });

  // Footer
  const modsLine =
    settings.truckMods && settings.truckMods.length > 0
      ? ` • ${settings.truckMods.slice(0, 3).join(' • ')}`
      : '';
  ctx.fillStyle = '#E4E4E7';
  ctx.font = '24px sans-serif';
  ctx.fillText(
    `${settings.truckNickname ? `"${settings.truckNickname}" • ` : ''}${
      settings.truckModel || 'Caminhão Zolva'
    }${settings.truckPlate ? ` (${settings.truckPlate})` : ''}${modsLine}`,
    80,
    945
  );
  if (settings.bumperPhrase) {
    ctx.fillStyle = '#FBBF24';
    ctx.font = 'italic 24px sans-serif';
    ctx.fillText(`"${settings.bumperPhrase}"`, 80, 982);
  }
  ctx.fillStyle = '#A855F7';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('driver.zolva.com.br', 80, 1018);

  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), 'image/png')
  );
  return new File([blob], `conquista-zolva-${prog.level}.png`, { type: 'image/png' });
}
