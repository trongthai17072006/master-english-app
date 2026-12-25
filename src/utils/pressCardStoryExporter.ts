/**
 * Zero-dependency 1080x1920 (9:16) Vintage Broadsheet Story PNG Exporter
 * for the Interactive 3D Press Card, with `mastere.click` watermark.
 */

export interface PressCardStoryExportInput {
  displayName: string;
  motto: string;
  pressRole: string;
  targetBand: string;
  levelNum: number;
  tierCode: string;
  rankEn: string;
  streak: number;
  bestStreak: number;
  masteredWords: number;
  serialId: string;
}

function nfc(text: string): string {
  return String(text || '').normalize('NFC');
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = nfc(text).trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

export async function exportPressCardStoryPng(input: PressCardStoryExportInput): Promise<void> {
  try {
    await document.fonts?.ready;
  } catch {
    // proceed with loaded fonts
  }
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const FONT_SERIF = '"Playfair Display", "Times New Roman", serif';
  const FONT_VI = '"DM Sans", "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif';
  const FONT_MONO = '"JetBrains Mono", Consolas, monospace';

  // 1. Aged Newsprint Background + Subtle Radial Vignette
  ctx.fillStyle = '#E9DCC2';
  ctx.fillRect(0, 0, W, H);
  const vig = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 1120);
  vig.addColorStop(0, 'rgba(244, 239, 230, 0.38)');
  vig.addColorStop(1, 'rgba(120, 84, 40, 0.24)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // 2. Outer Double Broadsheet Frame
  const pad = 54;
  ctx.strokeStyle = '#181614';
  ctx.lineWidth = 4;
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad + 12, pad + 12, W - (pad + 12) * 2, H - (pad + 12) * 2);

  // 3. Top Masthead Banner
  const innerX = pad + 44;
  const innerW = W - innerX * 2;
  let y = pad + 88;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#8C1D18';
  ctx.font = '700 22px "JetBrains Mono", Consolas, monospace';
  ctx.fillText('OFFICIAL PRESS CREDENTIAL • EDITION 2026', W / 2, y);

  y += 66;
  ctx.fillStyle = '#181614';
  ctx.font = '900 72px Georgia, "Playfair Display", serif';
  ctx.fillText('MASTER ENGLISH', W / 2, y);

  y += 38;
  ctx.fillStyle = '#5C5549';
  ctx.font = '700 20px "JetBrains Mono", Consolas, monospace';
  ctx.fillText('THE ACADEMIC EDITORIAL • LONDON & HANOI DESK', W / 2, y);

  y += 28;
  ctx.strokeStyle = '#181614';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, y + 8);
  ctx.lineTo(innerX + innerW, y + 8);
  ctx.stroke();

  // 4. Focal Press Card Container (Dark Ink Shadow + Parchment Face)
  const cardX = innerX;
  const cardY = y + 72;
  const cardW = innerW;
  const cardH = 880;

  ctx.fillStyle = '#181614';
  ctx.fillRect(cardX + 14, cardY + 14, cardW, cardH);

  ctx.fillStyle = '#F3EAD6';
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = '#181614';
  ctx.lineWidth = 4;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  // Top crimson ribbon inside card
  ctx.fillStyle = '#8C1D18';
  ctx.fillRect(cardX, cardY, cardW, 74);
  ctx.fillStyle = '#F3EAD6';
  ctx.textAlign = 'left';
  ctx.font = '700 22px "JetBrains Mono", Consolas, monospace';
  ctx.fillText(`PRESS PASS • ${input.serialId}`, cardX + 34, cardY + 46);
  ctx.textAlign = 'right';
  ctx.fillText(`SEAL TIER ${input.tierCode}`, cardX + cardW - 34, cardY + 46);

  // Holder Name & Role
  let cy = cardY + 152;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5C5549';
  ctx.font = '700 18px "JetBrains Mono", Consolas, monospace';
  ctx.fillText('ACCREDITED CORRESPONDENT', cardX + 40, cy);

  cy += 64;
  ctx.fillStyle = '#181614';
  ctx.font = `900 54px ${FONT_SERIF}`;
  const nameLines = wrapLines(ctx, input.displayName || 'Học viên Master English', cardW - 220, 2);
  for (const ln of nameLines) {
    ctx.fillText(ln, cardX + 40, cy);
    cy += 62;
  }

  ctx.fillStyle = '#8C1D18';
  ctx.font = `700 24px ${FONT_MONO}`;
  ctx.fillText(nfc(`${input.pressRole.toUpperCase()} • ${input.targetBand}`), cardX + 40, cy + 8);

  // Wax Seal on top-right of card
  const sealCx = cardX + cardW - 115;
  const sealCy = cardY + 195;
  ctx.save();
  ctx.beginPath();
  ctx.arc(sealCx, sealCy, 72, 0, Math.PI * 2);
  ctx.fillStyle = '#8C1D18';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#4A0A0C';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(sealCx, sealCy, 56, 0, Math.PI * 2);
  ctx.strokeStyle = '#E6B85C';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#F3EAD6';
  ctx.textAlign = 'center';
  ctx.font = '900 32px Georgia, serif';
  ctx.fillText(`Lv.${input.levelNum}`, sealCx, sealCy + 6);
  ctx.font = '700 13px "JetBrains Mono", Consolas, monospace';
  ctx.fillStyle = '#E6B85C';
  ctx.fillText(`TIER ${input.tierCode}`, sealCx, sealCy + 30);
  ctx.restore();

  // Motto Box
  const mottoY = cardY + 356;
  ctx.fillStyle = '#E1D2B5';
  ctx.fillRect(cardX + 40, mottoY, cardW - 80, 146);
  ctx.strokeStyle = '#181614';
  ctx.lineWidth = 2;
  ctx.strokeRect(cardX + 40, mottoY, cardW - 80, 146);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#8C1D18';
  ctx.font = '700 16px "JetBrains Mono", Consolas, monospace';
  ctx.fillText('EDITORIAL MOTTO', cardX + 64, mottoY + 36);

  ctx.fillStyle = '#181614';
  ctx.font = `600 26px ${FONT_VI}`;
  const mottoLines = wrapLines(
    ctx,
    `"${input.motto || 'Discipline in language builds clarity of thought.'}"`,
    cardW - 128,
    2
  );
  let my = mottoY + 80;
  for (const ml of mottoLines) {
    ctx.fillText(ml, cardX + 64, my);
    my += 36;
  }

  // 3 Stat Blocks inside card
  const statsY = cardY + 548;
  const gap = 22;
  const colW = (cardW - 80 - gap * 2) / 3;
  const statItems = [
    { label: 'CHUỖI NGÀY', value: `${input.streak} ngày`, sub: `KỶ LỤC: ${Math.max(input.bestStreak, input.streak)}` },
    { label: 'TỪ VỰNG SRS', value: `${input.masteredWords}`, sub: 'C1–C2 MASTERED' },
    { label: 'CẤP BẬC', value: `Lv.${input.levelNum}`, sub: input.rankEn }
  ];

  statItems.forEach((st, idx) => {
    const bx = cardX + 40 + idx * (colW + gap);
    ctx.fillStyle = '#181614';
    ctx.fillRect(bx, statsY, colW, 210);
    ctx.strokeStyle = '#E6B85C';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + 8, statsY + 8, colW - 16, 194);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#C9B38E';
    ctx.font = '700 17px "JetBrains Mono", Consolas, monospace';
    ctx.fillText(st.label, bx + colW / 2, statsY + 46);

    ctx.fillStyle = '#F3EAD6';
    ctx.font = `900 42px ${FONT_SERIF}`;
    ctx.fillText(nfc(st.value), bx + colW / 2, statsY + 120);

    ctx.fillStyle = '#E6B85C';
    ctx.font = '700 14px "JetBrains Mono", Consolas, monospace';
    ctx.fillText(st.sub.slice(0, 18), bx + colW / 2, statsY + 174);
  });

  // Card Bottom Strip
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5C5549';
  ctx.font = '700 17px "JetBrains Mono", Consolas, monospace';
  ctx.fillText('VERIFIED DIGITAL PRESS CREDENTIAL • ISSUED BY MASTERE.CLICK', cardX + cardW / 2, cardY + cardH - 36);

  // 5. Bottom Editorial Invitation + Watermark
  const footY = cardY + cardH + 115;
  ctx.fillStyle = '#181614';
  ctx.font = `600 30px ${FONT_VI}`;
  ctx.fillText(nfc('“Thoát khỏi học vẹt — Rèn sắc thái chuẩn bản xứ mỗi ngày.”'), W / 2, footY);

  // Watermark Pill Badge
  const pillW = 620;
  const pillH = 88;
  const pillX = (W - pillW) / 2;
  const pillY = H - pad - 210;

  ctx.fillStyle = '#181614';
  ctx.fillRect(pillX, pillY, pillW, pillH);
  ctx.strokeStyle = '#8C1D18';
  ctx.lineWidth = 3;
  ctx.strokeRect(pillX + 6, pillY + 6, pillW - 12, pillH - 12);

  ctx.fillStyle = '#F3EAD6';
  ctx.font = '900 34px "JetBrains Mono", Consolas, monospace';
  ctx.fillText('mastere.click', W / 2, pillY + 56);

  ctx.fillStyle = '#5C5549';
  ctx.font = '700 19px "JetBrains Mono", Consolas, monospace';
  ctx.fillText('MIỄN PHÍ • LỘ TRÌNH 60 NGÀY IELTS & VSTEP • AI RED-PEN', W / 2, H - pad - 66);

  // Download PNG
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  link.href = dataUrl;
  link.download = `mastere-press-card-story-9x16-${today}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  try {
    const sfx = new Audio('/stamp-thud.mp3');
    sfx.volume = 0.35;
    void sfx.play().catch(() => {});
  } catch {
    // optional audio feedback
  }
}
