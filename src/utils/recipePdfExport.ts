import { jsPDF } from 'jspdf';
import { AdventRecipeData } from '../types';

const PAGE_WIDTH = 1240;
const PAGE_HEIGHT = 1754;
const MARGIN_X = 84;
const MARGIN_TOP = 76;
const FOOTER_Y = PAGE_HEIGHT - 56;
const MAX_CONTENT_Y = PAGE_HEIGHT - 104;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

const SERIF_FONT = '"Fraunces", Georgia, serif';
const SANS_FONT = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

interface RecipePdfOptions {
  dayNumber?: number;
}

function slugifyFilename(input: string): string {
  return (
    input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'recette-avent'
  );
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  options?: {
    fill?: string;
    stroke?: string;
    lineWidth?: number;
    dash?: number[];
  }
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();

  if (options?.fill) {
    ctx.fillStyle = options.fill;
    ctx.fill();
  }
  if (options?.stroke) {
    ctx.strokeStyle = options.stroke;
    ctx.lineWidth = options.lineWidth ?? 2;
    if (options.dash) {
      ctx.setLineDash(options.dash);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = String(text || '').split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          lines.push(currentLine);
          currentLine = '';
        }
        if (ctx.measureText(word).width <= maxWidth) {
          currentLine = word;
        } else {
          // Break unusually long word character by character
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          currentLine = chunk;
        }
      }
    }
    if (currentLine) {
      lines.push(currentLine);
    }
  }

  return lines.length > 0 ? lines : [''];
}

function loadImageSafely(url?: string): Promise<HTMLImageElement | null> {
  if (!url || !url.trim()) return Promise.resolve(null);
  const trimmed = url.trim();

  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;

    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const timer = window.setTimeout(() => finish(null), 4000);

    if (!trimmed.startsWith('data:') && !trimmed.startsWith('/')) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => finish(img.naturalWidth > 0 ? img : null);
    img.onerror = () => finish(null);
    img.src = trimmed;
  });
}

function createBlankPageCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_WIDTH;
  canvas.height = PAGE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Impossible d’initialiser le rendu PDF.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);

  // Subtle print-friendly border frame
  drawRoundedRect(ctx, 36, 36, PAGE_WIDTH - 72, PAGE_HEIGHT - 72, 28, {
    stroke: '#F5D0DC',
    lineWidth: 2,
  });

  return { canvas, ctx };
}

export async function exportRecipeToPdf(
  recipe: AdventRecipeData,
  options: RecipePdfOptions = {}
): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {}
  }

  const photoImg = await loadImageSafely(recipe.photoUrl);

  const pages: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }[] = [];
  let current = createBlankPageCanvas();
  pages.push(current);

  let y = MARGIN_TOP;

  const startContinuationPage = () => {
    current = createBlankPageCanvas();
    pages.push(current);
    y = MARGIN_TOP;

    const { ctx } = current;
    ctx.save();
    ctx.font = `700 18px ${SANS_FONT}`;
    ctx.fillStyle = '#BE185D';
    ctx.fillText(
      `SUITE DE LA RECETTE · ${(recipe.name || 'Recette').toUpperCase()}`,
      MARGIN_X,
      y + 18
    );
    ctx.strokeStyle = '#F5D0DC';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, y + 36);
    ctx.lineTo(PAGE_WIDTH - MARGIN_X, y + 36);
    ctx.stroke();
    ctx.restore();
    y += 66;
  };

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > MAX_CONTENT_Y) {
      startContinuationPage();
    }
  };

  // --- HEADER CARD (Page 1) ---
  {
    const { ctx } = current;
    const headerPadX = 36;
    const headerPadY = 30;
    const innerW = CONTENT_WIDTH - headerPadX * 2;

    const eyebrowText = options.dayNumber
      ? `CALENDRIER DE L’AVENT · CASE ${String(options.dayNumber).padStart(2, '0')} · RECETTE DE L’ATELIER`
      : 'CALENDRIER DE L’AVENT · RECETTE DE L’ATELIER';

    ctx.font = `700 40px ${SERIF_FONT}`;
    const titleLines = wrapLines(ctx, recipe.name || 'Recette de l’atelier', innerW);
    const titleBlockH = titleLines.length * 52;
    const headerBoxH = headerPadY * 2 + 28 + 14 + titleBlockH;

    drawRoundedRect(ctx, MARGIN_X, y, CONTENT_WIDTH, headerBoxH, 22, {
      fill: '#FFF9FB',
      stroke: '#F5D0DC',
      lineWidth: 2.5,
    });

    ctx.font = `700 18px ${SANS_FONT}`;
    ctx.fillStyle = '#BE185D';
    ctx.fillText(eyebrowText, MARGIN_X + headerPadX, y + headerPadY + 18);

    ctx.font = `700 40px ${SERIF_FONT}`;
    ctx.fillStyle = '#4A2E35';
    let ty = y + headerPadY + 28 + 44;
    for (const line of titleLines) {
      ctx.fillText(line, MARGIN_X + headerPadX, ty);
      ty += 52;
    }

    y += headerBoxH + 28;
  }

  // --- OPTIONAL PHOTO ---
  if (photoImg) {
    const maxImgH = 340;
    const ratio = photoImg.naturalWidth / Math.max(1, photoImg.naturalHeight);
    let drawW = CONTENT_WIDTH;
    let drawH = drawW / ratio;
    if (drawH > maxImgH) {
      drawH = maxImgH;
      drawW = drawH * ratio;
    }
    const drawX = MARGIN_X + (CONTENT_WIDTH - drawW) / 2;

    ensureSpace(drawH + 28);
    const { ctx } = current;
    ctx.save();
    drawRoundedRect(ctx, drawX, y, drawW, drawH, 20);
    ctx.clip();
    ctx.drawImage(photoImg, drawX, y, drawW, drawH);
    ctx.restore();
    drawRoundedRect(ctx, drawX, y, drawW, drawH, 20, {
      stroke: '#F5D0DC',
      lineWidth: 2,
    });
    y += drawH + 28;
  }

  // --- INFO STRIP (Servings / Prep / Cook) ---
  const infoItems: { label: string; value: string }[] = [];
  if (recipe.servings?.trim()) infoItems.push({ label: 'PORTIONS', value: recipe.servings.trim() });
  if (recipe.prepTime?.trim()) infoItems.push({ label: 'PRÉPARATION', value: recipe.prepTime.trim() });
  if (recipe.cookTime?.trim()) infoItems.push({ label: 'CUISSON', value: recipe.cookTime.trim() });

  if (infoItems.length > 0) {
    const stripH = 88;
    ensureSpace(stripH + 28);
    const { ctx } = current;
    const gap = 20;
    const cardW = (CONTENT_WIDTH - gap * (infoItems.length - 1)) / infoItems.length;

    infoItems.forEach((item, idx) => {
      const cx = MARGIN_X + idx * (cardW + gap);
      drawRoundedRect(ctx, cx, y, cardW, stripH, 16, {
        fill: '#FFF9FB',
        stroke: '#F5D0DC',
        lineWidth: 2,
      });

      ctx.font = `700 15px ${SANS_FONT}`;
      ctx.fillStyle = '#7D5A63';
      ctx.fillText(item.label, cx + 22, y + 32);

      ctx.font = `700 22px ${SANS_FONT}`;
      ctx.fillStyle = '#4A2E35';
      const valLines = wrapLines(ctx, item.value, cardW - 44);
      ctx.fillText(valLines[0] || '', cx + 22, y + 66);
    });

    y += stripH + 34;
  }

  // --- INGREDIENTS ---
  const ingredients = (recipe.ingredients || []).filter(
    (ing) => ing && (ing.name?.trim() || ing.quantity?.trim())
  );
  if (ingredients.length > 0) {
    ensureSpace(90);
    {
      const { ctx } = current;
      ctx.font = `700 28px ${SERIF_FONT}`;
      ctx.fillStyle = '#4A2E35';
      ctx.fillText('Ingrédients', MARGIN_X, y + 26);
      y += 44;
    }

    const useTwoCols = ingredients.length >= 4;
    const colGap = 20;
    const colW = useTwoCols ? (CONTENT_WIDTH - colGap) / 2 : CONTENT_WIDTH;

    for (let i = 0; i < ingredients.length; i += useTwoCols ? 2 : 1) {
      const rowItems = useTwoCols
        ? [ingredients[i], ingredients[i + 1]].filter(Boolean)
        : [ingredients[i]];

      const measuredHeights = rowItems.map((ing) => {
        const { ctx } = current;
        ctx.font = `500 20px ${SANS_FONT}`;
        const fullText = ing.quantity?.trim()
          ? `${ing.quantity.trim()} — ${ing.name?.trim() || ''}`
          : ing.name?.trim() || '';
        const lines = wrapLines(ctx, fullText, colW - 68);
        return Math.max(54, lines.length * 28 + 24);
      });
      const rowH = Math.max(...measuredHeights);

      ensureSpace(rowH + 14);
      const { ctx } = current;

      rowItems.forEach((ing, colIdx) => {
        const rx = MARGIN_X + colIdx * (colW + colGap);
        drawRoundedRect(ctx, rx, y, colW, rowH, 14, {
          fill: '#FFFDFD',
          stroke: '#F5D0DC',
          lineWidth: 1.5,
        });

        // Printable checkbox
        drawRoundedRect(ctx, rx + 18, y + (rowH - 22) / 2, 22, 22, 6, {
          fill: '#FFFFFF',
          stroke: '#DB2777',
          lineWidth: 2,
        });

        const qty = ing.quantity?.trim() || '';
        const name = ing.name?.trim() || '';
        const textMaxW = colW - 68;
        const textStartX = rx + 54;

        ctx.font = `500 20px ${SANS_FONT}`;
        const combined = qty ? `${qty} ${name}`.trim() : name;
        const lines = wrapLines(ctx, combined, textMaxW);

        let ly = y + 34;
        if (lines.length === 1 && qty) {
          ctx.font = `700 20px ${SANS_FONT}`;
          ctx.fillStyle = '#BE185D';
          ctx.fillText(qty, textStartX, ly);
          const qtyW = ctx.measureText(`${qty} `).width;
          ctx.font = `500 20px ${SANS_FONT}`;
          ctx.fillStyle = '#4A2E35';
          ctx.fillText(name, textStartX + qtyW, ly);
        } else {
          ctx.fillStyle = '#4A2E35';
          for (const line of lines) {
            ctx.fillText(line, textStartX, ly);
            ly += 28;
          }
        }
      });

      y += rowH + 14;
    }

    y += 22;
  }

  // --- STEPS ---
  const steps = (recipe.steps || []).map((s) => s.trim()).filter(Boolean);
  if (steps.length > 0) {
    ensureSpace(120);
    {
      const { ctx } = current;
      ctx.font = `700 28px ${SERIF_FONT}`;
      ctx.fillStyle = '#4A2E35';
      ctx.fillText('Étapes de préparation', MARGIN_X, y + 26);
      y += 46;
    }

    steps.forEach((stepText, idx) => {
      const innerPadX = 24;
      const badgeSize = 38;
      const textStartX = MARGIN_X + innerPadX + badgeSize + 18;
      const textMaxW = CONTENT_WIDTH - innerPadX * 2 - badgeSize - 18;

      current.ctx.font = `400 21px ${SANS_FONT}`;
      const lines = wrapLines(current.ctx, stepText, textMaxW);
      const boxH = Math.max(72, lines.length * 30 + 36);

      ensureSpace(boxH + 16);
      const { ctx } = current;

      drawRoundedRect(ctx, MARGIN_X, y, CONTENT_WIDTH, boxH, 16, {
        fill: '#FFF9FB',
        stroke: '#F5D0DC',
        lineWidth: 2,
      });

      // Number circle
      const cx = MARGIN_X + innerPadX + badgeSize / 2;
      const cy = y + 20 + badgeSize / 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, badgeSize / 2, 0, Math.PI * 2);
      ctx.fillStyle = '#DB2777';
      ctx.fill();
      ctx.font = `700 19px ${SANS_FONT}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), cx, cy + 1);
      ctx.restore();

      ctx.font = `400 21px ${SANS_FONT}`;
      ctx.fillStyle = '#2D2620';
      let sy = y + 40;
      for (const line of lines) {
        if (line === '') {
          sy += 16;
        } else {
          ctx.fillText(line, textStartX, sy);
          sy += 30;
        }
      }

      y += boxH + 16;
    });

    y += 16;
  }

  // --- OPTIONAL TIPS ---
  if (recipe.tips?.trim()) {
    const tipPadX = 28;
    const tipMaxW = CONTENT_WIDTH - tipPadX * 2;
    current.ctx.font = `400 20px ${SANS_FONT}`;
    const tipLines = wrapLines(current.ctx, recipe.tips.trim(), tipMaxW);
    const tipBoxH = 66 + tipLines.length * 29;

    ensureSpace(tipBoxH + 16);
    const { ctx } = current;

    drawRoundedRect(ctx, MARGIN_X, y, CONTENT_WIDTH, tipBoxH, 18, {
      fill: '#FFFBEB',
      stroke: '#FCD34D',
      lineWidth: 2,
    });

    ctx.font = `700 18px ${SANS_FONT}`;
    ctx.fillStyle = '#92400E';
    ctx.fillText('Conseil de l’atelier', MARGIN_X + tipPadX, y + 36);

    ctx.font = `400 20px ${SANS_FONT}`;
    ctx.fillStyle = '#78350F';
    let ty = y + 68;
    for (const line of tipLines) {
      if (line === '') {
        ty += 14;
      } else {
        ctx.fillText(line, MARGIN_X + tipPadX, ty);
        ty += 29;
      }
    }
  }

  // --- STAMP FOOTERS ON ALL PAGES ---
  const totalPages = pages.length;
  pages.forEach(({ ctx }, pageIdx) => {
    ctx.save();
    ctx.font = `600 15px ${SANS_FONT}`;
    ctx.fillStyle = '#9D7B84';
    ctx.fillText('Sticky & Kawaii · Fiche recette du Calendrier de l’Avent', MARGIN_X, FOOTER_Y);
    ctx.textAlign = 'right';
    ctx.fillText(`Page ${pageIdx + 1} / ${totalPages}`, PAGE_WIDTH - MARGIN_X, FOOTER_Y);
    ctx.restore();
  });

  // --- BUILD PDF & TRIGGER DOWNLOAD ---
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  pages.forEach(({ canvas }, idx) => {
    if (idx > 0) pdf.addPage('a4', 'portrait');
    const imgData = canvas.toDataURL('image/jpeg', 0.92);
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  });

  const dayPrefix = options.dayNumber
    ? `case-${String(options.dayNumber).padStart(2, '0')}-`
    : '';
  const filename = `recette-${dayPrefix}${slugifyFilename(recipe.name || 'atelier')}.pdf`;

  const blob = pdf.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
}
