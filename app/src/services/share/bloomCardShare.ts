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

  // Warm cream-to-sage botanical background
  const bg = ctx.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#f7f8f2');
  bg.addColorStop(1, '#e6efe2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);

  // Inner editorial card
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#d7e4d0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(72, 72, 936, 1206, 56);
  ctx.fill();
  ctx.stroke();

  // Header brand + intention pill
  ctx.fillStyle = '#256849';
  ctx.font = '700 30px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Seed of Affirmation', 132, 168);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#53655b';
  ctx.font = '700 28px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(card.intention, 948, 168);

  // Soft botanical halo behind pot
  ctx.fillStyle = '#edf5e9';
  ctx.beginPath();
  ctx.ellipse(540, 540, 290, 250, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm Bauhaus sun
  ctx.fillStyle = '#ffda59';
  ctx.beginPath();
  ctx.arc(748, 326, 46, 0, Math.PI * 2);
  ctx.fill();

  // Stem & leaves
  ctx.strokeStyle = '#267c4e';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(540, 620);
  ctx.quadraticCurveTo(532, 480, 540, 390);
  ctx.stroke();

  ctx.fillStyle = '#4ba766';
  ctx.beginPath();
  ctx.ellipse(462, 520, 62, 28, -0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#247e50';
  ctx.beginPath();
  ctx.ellipse(618, 470, 62, 28, 0.45, 0, Math.PI * 2);
  ctx.fill();

  // 6-petal blooming flower
  for (let i = 0; i < 6; i += 1) {
    ctx.save();
    ctx.translate(540, 382);
    ctx.rotate((Math.PI / 3) * i);
    ctx.fillStyle = bloomColor;
    ctx.beginPath();
    ctx.ellipse(0, -68, 38, 60, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#ffda59';
  ctx.beginPath();
  ctx.arc(540, 382, 48, 0, Math.PI * 2);
  ctx.fill();

  // Terracotta two-tone pot
  ctx.fillStyle = '#292c2a';
  ctx.beginPath();
  ctx.ellipse(540, 626, 128, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f2b260';
  ctx.beginPath();
  ctx.moveTo(410, 632);
  ctx.lineTo(670, 632);
  ctx.lineTo(646, 760);
  ctx.lineTo(434, 760);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#e99a42';
  ctx.fillRect(390, 616, 300, 30);

  // Affirmation Quote
  ctx.fillStyle = '#20372e';
  ctx.textAlign = 'center';
  ctx.font = '800 50px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  const lines = wrapLines(ctx, `“${card.quote}”`, 780);
  const startY = 900;
  lines.slice(0, 3).forEach((line, idx) => {
    ctx.fillText(line, 540, startY + idx * 68);
  });

  // Footer milestone line
  const grower = card.displayName?.trim() ? `Grown by ${card.displayName.trim()}` : 'Grown mindfully';
  ctx.fillStyle = '#53655b';
  ctx.font = '600 28px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(
    `Flower #${Math.max(1, card.plantNumber)} of ${card.capacity} · ${grower}`,
    540,
    1188
  );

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
