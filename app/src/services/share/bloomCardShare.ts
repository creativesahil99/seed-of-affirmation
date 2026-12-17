import { FLOWER_COLORS } from '../../domain/garden';
import type { IntentionKey } from '../../domain/types';

export interface BloomCardData {
  intention: IntentionKey;
  quote: string;
  plantNumber: number;
  capacity: number;
  displayName?: string;
  speciesVariant?: number;
}

export interface BloomShareResult {
  ok: boolean;
  method: 'web-share' | 'download' | 'unsupported';
  message: string;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Renders a crisp 1080x1350 botanical milestone card locally on an offscreen HTML Canvas
 * (zero network calls, zero private spoken audio).
 */
export async function renderBloomCardBlob(card: BloomCardData): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const bloomColor = FLOWER_COLORS[(card.speciesVariant ?? 0) % FLOWER_COLORS.length];
  const plantNum = Math.max(1, card.plantNumber);
  const cleanName = card.displayName?.trim() || '';
  const dateLabel = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  // Soft cream-to-sage botanical certificate backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#eef4ea');
  bg.addColorStop(1, '#dce9d8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);

  // Decorative floating botanical confetti flecks around the certificate top
  const flecks: Array<[number, number, number, number, string]> = [
    [168, 210, 26, 10, '#f13d70'],
    [258, 152, 18, 18, '#ffda59'],
    [820, 160, 24, 10, '#256849'],
    [912, 232, 16, 16, '#f2b260'],
    [200, 320, 14, 14, '#2058e8'],
    [886, 336, 22, 9, '#f13d70'],
  ];
  for (const [fx, fy, fw, fh, color] of flecks) {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(0.45);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.roundRect(-fw / 2, -fh / 2, fw, fh, fh / 2);
    ctx.fill();
    ctx.restore();
  }

  // Main floating pop-up style certificate card (no CTA buttons)
  ctx.save();
  ctx.shadowColor = 'rgba(20, 48, 32, 0.16)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(88, 250, 904, 980, 64);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#d8e5d2';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(88, 250, 904, 980, 64);
  ctx.stroke();

  // Overlapping circular flower medallion centered at the top edge
  ctx.save();
  ctx.shadowColor = 'rgba(20, 48, 32, 0.18)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(540, 250, 148, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const medGrad = ctx.createRadialGradient(540, 210, 20, 540, 250, 134);
  medGrad.addColorStop(0, '#fff7df');
  medGrad.addColorStop(1, '#e7f4eb');
  ctx.fillStyle = medGrad;
  ctx.beginPath();
  ctx.arc(540, 250, 134, 0, Math.PI * 2);
  ctx.fill();

  // Sun inside medallion
  ctx.fillStyle = '#ffda59';
  ctx.beginPath();
  ctx.arc(612, 184, 24, 0, Math.PI * 2);
  ctx.fill();

  // Stem & leaves inside medallion
  ctx.strokeStyle = '#267c4e';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(540, 294);
  ctx.quadraticCurveTo(536, 248, 540, 216);
  ctx.stroke();

  ctx.fillStyle = '#4ba766';
  ctx.beginPath();
  ctx.ellipse(504, 268, 28, 13, -0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#247e50';
  ctx.beginPath();
  ctx.ellipse(576, 250, 28, 13, 0.45, 0, Math.PI * 2);
  ctx.fill();

  // 6-petal flower inside medallion
  for (let i = 0; i < 6; i += 1) {
    ctx.save();
    ctx.translate(540, 208);
    ctx.rotate((Math.PI / 3) * i);
    ctx.fillStyle = bloomColor;
    ctx.beginPath();
    ctx.ellipse(0, -30, 17, 27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#ffda59';
  ctx.beginPath();
  ctx.arc(540, 208, 22, 0, Math.PI * 2);
  ctx.fill();

  // Terracotta pot inside medallion
  ctx.fillStyle = '#f2b260';
  ctx.beginPath();
  ctx.moveTo(492, 294);
  ctx.lineTo(588, 294);
  ctx.lineTo(578, 344);
  ctx.lineTo(502, 344);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e99a42';
  ctx.fillRect(484, 286, 112, 16);

  // Certificate Eyebrow + Title + Awarded To
  ctx.textAlign = 'center';
  ctx.fillStyle = '#256849';
  ctx.font = '800 24px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('BLOOM CERTIFICATE · SEED OF AFFIRMATION', 540, 474);

  ctx.fillStyle = '#20372e';
  ctx.font = '800 66px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('You did it!', 540, 560);

  ctx.fillStyle = '#53655b';
  ctx.font = '600 32px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  const awardedLine = cleanName
    ? `Planted by ${cleanName} · Flower #${plantNum} of ${card.capacity}`
    : `Flower #${plantNum} of ${card.capacity} planted with care`;
  ctx.fillText(awardedLine, 540, 622);

  // Framed inner affirmation quote card (matching the pop-up card!)
  ctx.fillStyle = '#f7f9f3';
  ctx.strokeStyle = '#dde7d8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(148, 690, 784, 340, 36);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#256849';
  ctx.font = '800 24px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`PLANT #${plantNum} · ${card.intention.toUpperCase()}`, 540, 758);

  ctx.fillStyle = '#20372e';
  ctx.font = '800 44px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  const lines = wrapLines(ctx, `“${card.quote}”`, 690);
  const startY = lines.length <= 2 ? 860 : 832;
  lines.slice(0, 3).forEach((line, idx) => {
    ctx.fillText(line, 540, startY + idx * 62);
  });

  // Clean bottom certificate date & brand seal
  ctx.fillStyle = '#53655b';
  ctx.font = '600 26px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`${dateLabel} · Growing one kind word at a time`, 540, 1146);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export async function shareOrDownloadBloomCard(card: BloomCardData): Promise<BloomShareResult> {
  try {
    const blob = await renderBloomCardBlob(card);
    if (!blob) {
      return { ok: false, method: 'unsupported', message: 'Bloom card export is unavailable here.' };
    }

    const fileName = `seed-of-affirmation-flower-${Math.max(1, card.plantNumber)}.png`;
    const file = new File([blob], fileName, { type: 'image/png' });

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    ) {
      await navigator.share({
        title: 'Seed of Affirmation',
        text: `“${card.quote}” — Flower #${Math.max(1, card.plantNumber)} grown in Seed of Affirmation.`,
        files: [file],
      });
      return { ok: true, method: 'web-share', message: 'Bloom card shared.' };
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, method: 'download', message: 'Bloom card saved as PNG.' };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, method: 'web-share', message: 'Share cancelled.' };
    }
    return { ok: false, method: 'unsupported', message: 'Could not prepare bloom card.' };
  }
}
