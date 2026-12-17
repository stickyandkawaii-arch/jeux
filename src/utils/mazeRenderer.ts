import {
  MazeThemeConfig,
  MazeVisualAsset,
  MazeAmbientEffectId,
} from './mazeThemes';
import { getCanvasSpriteImage, getCanvasTextureImage } from './mazeAssets';

export interface MazePos {
  r: number;
  c: number;
}

// Deterministic lightweight hash per cell for rich organic decorations without flicker
export function cellHash(r: number, c: number, salt = 0): number {
  let n = (r * 374761393 + c * 668265263 + salt * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function drawScaledAsset(
  ctx: CanvasRenderingContext2D,
  asset: MazeVisualAsset,
  cx: number,
  cy: number,
  baseSize: number,
  onLoaded?: () => void
): void {
  const scale = typeof asset.scale === 'number' ? Math.max(0.4, Math.min(2, asset.scale)) : 1;
  const ox = ((asset.offsetX || 0) / 100) * baseSize * 0.5;
  const oy = ((asset.offsetY || 0) / 100) * baseSize * 0.5;
  const drawSize = baseSize * scale;

  const img = getCanvasSpriteImage(asset, onLoaded);
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, cx + ox - drawSize / 2, cy + oy - drawSize / 2, drawSize, drawSize);
  } else {
    // Soft temporary badge while sprite decodes (never a ?)
    ctx.save();
    ctx.fillStyle = asset.color || '#C99A3B';
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, drawSize * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawBackgroundLayer(
  ctx: CanvasRenderingContext2D,
  theme: MazeThemeConfig,
  bgImageEl: HTMLImageElement | null,
  viewW: number,
  viewH: number
): void {
  ctx.fillStyle = theme.backgroundColor || '#EFF5FA';
  ctx.fillRect(0, 0, viewW, viewH);

  if (bgImageEl && bgImageEl.complete && bgImageEl.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = theme.backgroundOpacity ?? 0.25;
    const fit = theme.backgroundFit || 'cover';
    const userScale = theme.backgroundScale ?? 1;
    const offsetX = ((theme.backgroundOffsetX || 0) / 100) * viewW * 0.4;
    const offsetY = ((theme.backgroundOffsetY || 0) / 100) * viewH * 0.4;

    if (fit === 'tile') {
      const tileW = Math.max(48, bgImageEl.naturalWidth * 0.35 * userScale);
      const tileH = Math.max(48, bgImageEl.naturalHeight * 0.35 * userScale);
      for (let x = (offsetX % tileW) - tileW; x < viewW + tileW; x += tileW) {
        for (let y = (offsetY % tileH) - tileH; y < viewH + tileH; y += tileH) {
          ctx.drawImage(bgImageEl, x, y, tileW, tileH);
        }
      }
    } else {
      const baseScale =
        fit === 'contain'
          ? Math.min(viewW / bgImageEl.naturalWidth, viewH / bgImageEl.naturalHeight)
          : Math.max(viewW / bgImageEl.naturalWidth, viewH / bgImageEl.naturalHeight);
      const scale = baseScale * userScale;
      const dw = bgImageEl.naturalWidth * scale;
      const dh = bgImageEl.naturalHeight * scale;
      ctx.drawImage(bgImageEl, (viewW - dw) / 2 + offsetX, (viewH - dh) / 2 + offsetY, dw, dh);
    }
    ctx.restore();
  }
}

export function drawBoardFrame(
  ctx: CanvasRenderingContext2D,
  theme: MazeThemeConfig,
  ox: number,
  oy: number,
  boardW: number,
  boardH: number
): void {
  const radius = theme.boardRadius ?? 14;
  const bw = theme.borderWidth ?? 3;
  const bStyle = theme.borderStyle || 'solid';
  const bColor = theme.borderColor || '#C99A3B';

  // Soft outer board elevation shadow
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
  ctx.shadowBlur = theme.wallElevation === 'deep' ? 22 : theme.wallElevation === 'none' ? 0 : 14;
  ctx.shadowOffsetY = theme.wallElevation === 'none' ? 0 : 6;
  ctx.fillStyle = theme.pathColor || '#FAF6EE';
  ctx.beginPath();
  ctx.roundRect(ox - 2, oy - 2, boardW + 4, boardH + 4, radius);
  ctx.fill();
  ctx.restore();

  if (bStyle !== 'none' && bw > 0) {
    ctx.save();
    ctx.strokeStyle = bColor;
    ctx.lineWidth = bw;
    ctx.beginPath();
    ctx.roundRect(ox - bw / 2 - 2, oy - bw / 2 - 2, boardW + bw + 4, boardH + bw + 4, radius + 2);
    ctx.stroke();

    if (bStyle === 'double' || bStyle === 'ornate') {
      ctx.strokeStyle = bColor;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = Math.max(1, bw * 0.45);
      const pad = bw + 4;
      ctx.beginPath();
      ctx.roundRect(ox - pad, oy - pad, boardW + pad * 2, boardH + pad * 2, radius + 5);
      ctx.stroke();
    }

    if (bStyle === 'ornate') {
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = bColor;
      const cornerR = Math.max(3, bw * 1.15);
      const corners = [
        [ox - bw, oy - bw],
        [ox + boardW + bw, oy - bw],
        [ox - bw, oy + boardH + bw],
        [ox + boardW + bw, oy + boardH + bw],
      ];
      for (const [cx, cy] of corners) {
        ctx.beginPath();
        ctx.arc(cx, cy, cornerR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

export function drawWallCell(
  ctx: CanvasRenderingContext2D,
  theme: MazeThemeConfig,
  r: number,
  c: number,
  x: number,
  y: number,
  cellSize: number,
  isTopOpen: boolean,
  isBottomOpen: boolean,
  timeMs: number,
  onTextureLoaded?: () => void
): void {
  const wallR = Math.min(cellSize * 0.42, theme.wallRadius ?? 3);
  const accent = theme.wallAccentColor || '#DCE9F7';
  const base = theme.wallColor || '#1E3354';
  const h = cellHash(r, c, 1);
  const h2 = cellHash(r, c, 2);

  // Wall elevation shadow onto open cell below
  if (isBottomOpen && theme.wallElevation && theme.wallElevation !== 'none') {
    const shH =
      theme.wallElevation === 'deep'
        ? cellSize * 0.24
        : theme.wallElevation === 'medium'
        ? cellSize * 0.16
        : cellSize * 0.1;
    ctx.fillStyle =
      theme.wallElevation === 'deep'
        ? 'rgba(15, 23, 42, 0.24)'
        : theme.wallElevation === 'medium'
        ? 'rgba(15, 23, 42, 0.15)'
        : 'rgba(15, 23, 42, 0.09)';
    ctx.fillRect(x, y + cellSize, cellSize + 0.5, shH);
  }

  // Clip rounded cell if wallRadius > 0
  ctx.save();
  if (wallR > 0.5) {
    ctx.beginPath();
    ctx.roundRect(x, y, cellSize + 0.5, cellSize + 0.5, wallR);
    ctx.clip();
  }

  // Custom user-uploaded wall texture (seamless tile or per-cell)
  if (theme.wallTexture?.imageUrl) {
    const texImg = getCanvasTextureImage(theme.wallTexture.imageUrl, onTextureLoaded);
    if (texImg && texImg.complete && texImg.naturalWidth > 0) {
      ctx.fillStyle = base;
      ctx.fillRect(x, y, cellSize + 0.6, cellSize + 0.6);
      ctx.globalAlpha = theme.wallTexture.opacity ?? 1;
      const sc = theme.wallTexture.scale ?? 1;
      const offX = ((theme.wallTexture.offsetX || 0) / 100) * cellSize;
      const offY = ((theme.wallTexture.offsetY || 0) / 100) * cellSize;
      if (theme.wallTexture.fit === 'tile') {
        const tileSz = Math.max(16, cellSize * 2 * sc);
        const sx = (((c * cellSize - offX) % tileSz) + tileSz) % tileSz;
        const sy = (((r * cellSize - offY) % tileSz) + tileSz) % tileSz;
        const srcX = (sx / tileSz) * texImg.naturalWidth;
        const srcY = (sy / tileSz) * texImg.naturalHeight;
        const srcW = Math.min(texImg.naturalWidth - srcX, (cellSize / tileSz) * texImg.naturalWidth);
        const srcH = Math.min(texImg.naturalHeight - srcY, (cellSize / tileSz) * texImg.naturalHeight);
        if (srcW > 1 && srcH > 1) {
          ctx.drawImage(texImg, srcX, srcY, srcW, srcH, x, y, cellSize + 0.6, cellSize + 0.6);
        } else {
          ctx.drawImage(texImg, x, y, cellSize + 0.6, cellSize + 0.6);
        }
      } else {
        const dw = cellSize * sc;
        const dh = cellSize * sc;
        ctx.drawImage(
          texImg,
          x + (cellSize - dw) / 2 + offX,
          y + (cellSize - dh) / 2 + offY,
          dw,
          dh
        );
      }
      ctx.restore();
      return;
    }
  }

  // Base wall color fill
  ctx.fillStyle = base;
  ctx.fillRect(x, y, cellSize + 0.6, cellSize + 0.6);

  const style = theme.wallStyle;

  if (style === 'snowy_roof') {
    // Deep winter wall with subtle brick lines + plush snow cap on top edge + silver frost glint
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x + 1, y + cellSize * 0.45, cellSize * 0.48, cellSize * 0.22);
    ctx.fillRect(x + cellSize * 0.52, y + cellSize * 0.72, cellSize * 0.44, cellSize * 0.2);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, y + cellSize * 0.86, cellSize, cellSize * 0.14);
    // Snow cap across top (thicker when top is exposed!)
    ctx.fillStyle = accent;
    const capH = isTopOpen ? cellSize * 0.3 : cellSize * 0.18;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + cellSize + 0.6, y);
    ctx.lineTo(x + cellSize + 0.6, y + capH);
    ctx.quadraticCurveTo(x + cellSize * 0.72, y + capH + cellSize * 0.12, x + cellSize * 0.5, y + capH * 0.9);
    ctx.quadraticCurveTo(x + cellSize * 0.25, y + capH + cellSize * 0.14, x, y + capH);
    ctx.closePath();
    ctx.fill();
    // Tiny ice sparkle
    if (h > 0.72) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(x + cellSize * (0.25 + h2 * 0.5), y + cellSize * 0.16, Math.max(1, cellSize * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'moss_hedge' || style === 'hedge') {
    // Lush layered botanical foliage + moss highlights + tiny blooms/mushrooms
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.beginPath();
    ctx.arc(x + cellSize * 0.3, y + cellSize * 0.34, cellSize * 0.26, 0, Math.PI * 2);
    ctx.arc(x + cellSize * 0.7, y + cellSize * 0.42, cellSize * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    ctx.arc(x + cellSize * 0.52, y + cellSize * 0.28, cellSize * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, y + cellSize * 0.82, cellSize, cellSize * 0.18);
  } else if (style === 'valbrume_houses') {
    // Valbrume cozy slate roof + warm plaster wall + glowing miniature windows!
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, cellSize, cellSize * 0.36);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + 1, y + cellSize * 0.36, cellSize - 2, 1.5);
    // Occasional glowing warm cottage window
    if (h > 0.58) {
      const glow = 0.75 + 0.25 * Math.sin(timeMs / 900 + r * 3 + c * 5);
      ctx.fillStyle = `rgba(254, 215, 110, ${glow})`;
      const ww = Math.max(3, cellSize * 0.22);
      const wh = Math.max(4, cellSize * 0.26);
      ctx.beginPath();
      ctx.roundRect(x + (cellSize - ww) / 2, y + cellSize * 0.5, ww, wh, 1.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(71, 47, 36, 0.55)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  } else if (style === 'bamboo') {
    // Vertical bamboo culms with horizontal nodes
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(x + cellSize * 0.14, y, cellSize * 0.28, cellSize);
    ctx.fillRect(x + cellSize * 0.58, y, cellSize * 0.28, cellSize);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(1, cellSize * 0.06);
    ctx.beginPath();
    ctx.moveTo(x + cellSize * 0.1, y + cellSize * 0.35);
    ctx.lineTo(x + cellSize * 0.44, y + cellSize * 0.35);
    ctx.moveTo(x + cellSize * 0.54, y + cellSize * 0.68);
    ctx.lineTo(x + cellSize * 0.9, y + cellSize * 0.68);
    ctx.stroke();
  } else if (style === 'autumn_wood' || style === 'wood') {
    // Warm timber planks + wood grain + autumn accent leaf speck
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(x + 1, y + cellSize * 0.16, cellSize - 2, Math.max(1.5, cellSize * 0.16));
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(x + 1, y + cellSize * 0.5, cellSize - 2, Math.max(1, cellSize * 0.09));
    ctx.fillRect(x + 1, y + cellSize * 0.82, cellSize - 2, Math.max(1.5, cellSize * 0.12));
    if (style === 'autumn_wood' && h > 0.66) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(x + cellSize * (0.3 + h2 * 0.4), y + cellSize * 0.3, cellSize * 0.12, cellSize * 0.07, h * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'christmas_pine') {
    // Festive fir needles + golden ribbon shimmer + twinkling ornament bulbs
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(x + cellSize * 0.5, y + cellSize * 0.1);
    ctx.lineTo(x + cellSize * 0.88, y + cellSize * 0.72);
    ctx.lineTo(x + cellSize * 0.12, y + cellSize * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, y + cellSize * 0.84, cellSize, cellSize * 0.16);
    if (h > 0.62) {
      const bulbColors = ['#EF4444', '#FBBF24', '#F9A8D4', '#FEF3C7'];
      const col = bulbColors[Math.floor(h2 * bulbColors.length)];
      const tw = 0.7 + 0.3 * Math.sin(timeMs / 420 + r * 2 + c * 3);
      ctx.globalAlpha = tw;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x + cellSize * (0.28 + h2 * 0.44), y + cellSize * (0.3 + (h - 0.62) * 1.1), Math.max(1.8, cellSize * 0.1), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (style === 'starry_indigo') {
    // Deep velvet night sky with tiny constellation stars
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(x, y, cellSize, cellSize * 0.45);
    if (h > 0.55) {
      const tw = 0.45 + 0.55 * Math.sin(timeMs / 500 + r * 7 + c * 11);
      ctx.fillStyle = accent;
      ctx.globalAlpha = tw;
      ctx.beginPath();
      ctx.arc(x + cellSize * (0.2 + h2 * 0.6), y + cellSize * (0.2 + ((h * 3) % 0.6)), Math.max(1, cellSize * 0.065), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (style === 'bookshelf') {
    // Wooden library shelf filled with colorful vertical book spines!
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, y + cellSize * 0.82, cellSize, cellSize * 0.18);
    const bookColors = ['#B82E3D', '#2D6A4F', '#C99A3B', '#3B5998', '#8B5CF6', '#D97706'];
    const count = 4;
    const bw = (cellSize - 2) / count;
    for (let bi = 0; bi < count; bi++) {
      const bh = cellSize * (0.52 + cellHash(r, c, 10 + bi) * 0.24);
      const col = bookColors[Math.floor(cellHash(r, c, 20 + bi) * bookColors.length)];
      ctx.fillStyle = col;
      ctx.fillRect(x + 1 + bi * bw, y + cellSize * 0.82 - bh, bw - 0.8, bh);
      ctx.fillStyle = 'rgba(255,245,215,0.45)';
      ctx.fillRect(x + 1 + bi * bw, y + cellSize * 0.82 - bh + 2, bw - 0.8, 1.2);
    }
  } else if (style === 'stationery') {
    // Creative atelier pastel blocks with subtle washi diagonal stripe
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(1.2, cellSize * 0.08);
    ctx.beginPath();
    ctx.moveTo(x - cellSize * 0.1, y + cellSize * 0.45);
    ctx.lineTo(x + cellSize * 0.45, y - cellSize * 0.1);
    ctx.moveTo(x + cellSize * 0.25, y + cellSize * 1.1);
    ctx.lineTo(x + cellSize * 1.1, y + cellSize * 0.25);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, y, cellSize, cellSize * 0.16);
  } else if (style === 'coastal_rock') {
    // Rounded seaside granite boulders + seafoam highlight
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.roundRect(x + 1.5, y + 1.5, cellSize - 3, cellSize * 0.55, cellSize * 0.22);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1, y + 1, cellSize - 2, cellSize - 2);
  } else if (style === 'castle_stone' || style === 'stone') {
    // Dressed medieval masonry blocks with chamfered edges
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1, y + 1, cellSize - 2, cellSize - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 2, y + 2, cellSize * 0.48, cellSize * 0.34);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, y + cellSize * 0.84, cellSize, cellSize * 0.16);
  } else if (style === 'pastel_blocks') {
    // Soft glossy kawaii pillow blocks
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.roundRect(x + cellSize * 0.1, y + cellSize * 0.08, cellSize * 0.8, cellSize * 0.28, cellSize * 0.14);
    ctx.fill();
    ctx.fillStyle = 'rgba(131, 24, 67, 0.1)';
    ctx.fillRect(x, y + cellSize * 0.84, cellSize, cellSize * 0.16);
  } else if (style === 'crystal') {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 2);
    ctx.lineTo(x + cellSize - 2, y + 2);
    ctx.lineTo(x + 2, y + cellSize - 2);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'parchment') {
    ctx.strokeStyle = 'rgba(250,246,238,0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + cellSize - 2);
    ctx.lineTo(x + cellSize - 2, y + 2);
    ctx.stroke();
  }

  // Optional decorative wall motifs (procedural or custom decorAsset)
  const density = (theme.decorDensity ?? 0) / 100;
  if (theme.decorStyle && theme.decorStyle !== 'none' && density > 0 && h > 1 - density * 0.55) {
    if (theme.decorAsset?.value) {
      drawScaledAsset(ctx, theme.decorAsset, x + cellSize / 2, y + cellSize / 2, cellSize * 0.58, onTextureLoaded);
    } else {
      drawWallDecoration(ctx, theme.decorStyle, x, y, cellSize, h2, timeMs);
    }
  }

  ctx.restore();
}

function drawWallDecoration(
  ctx: CanvasRenderingContext2D,
  decorStyle: NonNullable<MazeThemeConfig['decorStyle']>,
  x: number,
  y: number,
  cellSize: number,
  seed: number,
  timeMs: number
): void {
  const cx = x + cellSize * (0.28 + seed * 0.44);
  const cy = y + cellSize * (0.3 + ((seed * 7) % 0.4));
  const r = Math.max(1.8, cellSize * 0.12);

  ctx.save();
  if (decorStyle === 'snow_sparkles') {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1;
    for (let a = 0; a < 3; a++) {
      const ang = (a * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(ang) * r, cy - Math.sin(ang) * r);
      ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
      ctx.stroke();
    }
  } else if (decorStyle === 'forest_flora') {
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(cx - r * 0.35, cy, r * 0.7, r * 0.8);
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.9, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx - r * 0.25, cy - r * 0.35, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (decorStyle === 'lanterns') {
    const glow = 0.72 + 0.28 * Math.sin(timeMs / 650 + seed * 10);
    ctx.fillStyle = `rgba(253, 224, 71, ${glow * 0.35})`;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.55, cy - r * 0.7, r * 1.1, r * 1.4, 2);
    ctx.fill();
  } else if (decorStyle === 'sakura') {
    ctx.fillStyle = '#FBCFE8';
    for (let p = 0; p < 5; p++) {
      const ang = (p * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * r * 0.65, cy + Math.sin(ang) * r * 0.65, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (decorStyle === 'autumn_leaves') {
    ctx.fillStyle = seed > 0.5 ? '#F97316' : '#F59E0B';
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.0, r * 0.55, seed * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  } else if (decorStyle === 'christmas_lights') {
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.5, cy, r * 0.7, r * 0.38, -0.4, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.5, cy, r * 0.7, r * 0.38, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.1, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
  } else if (decorStyle === 'stars') {
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  } else if (decorStyle === 'books_candles') {
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(cx - r * 0.3, cy - r * 0.2, r * 0.6, r * 1.1);
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.45, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  } else if (decorStyle === 'stationery_doodles') {
    ctx.fillStyle = seed > 0.5 ? '#FDE047' : '#93C5FD';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (decorStyle === 'seashells') {
    ctx.fillStyle = '#FED7AA';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.85, Math.PI, 0);
    ctx.fill();
  } else if (decorStyle === 'torches') {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  } else if (decorStyle === 'pastel_hearts') {
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.arc(cx - r * 0.35, cy - r * 0.1, r * 0.45, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.35, cy - r * 0.1, r * 0.45, 0, Math.PI * 2);
    ctx.lineTo(cx, cy + r * 0.85);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawPathCell(
  ctx: CanvasRenderingContext2D,
  theme: MazeThemeConfig,
  r: number,
  c: number,
  x: number,
  y: number,
  cellSize: number,
  secretFound: boolean,
  onTextureLoaded?: () => void
): void {
  const base = secretFound ? '#FEF3C7' : theme.pathColor || '#FAF6EE';
  const accent = theme.pathAccentColor || '#DCE8F5';
  const h = cellHash(r, c, 3);

  // Custom uploaded path texture
  if (!secretFound && theme.pathTexture?.imageUrl) {
    const texImg = getCanvasTextureImage(theme.pathTexture.imageUrl, onTextureLoaded);
    if (texImg && texImg.complete && texImg.naturalWidth > 0) {
      ctx.save();
      ctx.fillStyle = base;
      ctx.fillRect(x, y, cellSize + 0.6, cellSize + 0.6);
      ctx.globalAlpha = theme.pathTexture.opacity ?? 1;
      const sc = theme.pathTexture.scale ?? 1;
      if (theme.pathTexture.fit === 'tile') {
        const tileSz = Math.max(16, cellSize * 2 * sc);
        const sx = ((c * cellSize) % tileSz + tileSz) % tileSz;
        const sy = ((r * cellSize) % tileSz + tileSz) % tileSz;
        const srcX = (sx / tileSz) * texImg.naturalWidth;
        const srcY = (sy / tileSz) * texImg.naturalHeight;
        const srcW = Math.min(texImg.naturalWidth - srcX, (cellSize / tileSz) * texImg.naturalWidth);
        const srcH = Math.min(texImg.naturalHeight - srcY, (cellSize / tileSz) * texImg.naturalHeight);
        if (srcW > 1 && srcH > 1) {
          ctx.drawImage(texImg, srcX, srcY, srcW, srcH, x, y, cellSize + 0.6, cellSize + 0.6);
        } else {
          ctx.drawImage(texImg, x, y, cellSize + 0.6, cellSize + 0.6);
        }
      } else {
        ctx.drawImage(texImg, x, y, cellSize + 0.6, cellSize + 0.6);
      }
      ctx.restore();
      return;
    }
  }

  ctx.fillStyle = base;
  ctx.fillRect(x, y, cellSize + 0.6, cellSize + 0.6);

  const pStyle = theme.pathStyle;
  if (pStyle === 'cobble') {
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 1.5, y + 1.5, cellSize - 3, cellSize - 3, Math.max(2, cellSize * 0.14));
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (pStyle === 'snow') {
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.ellipse(x + cellSize * 0.5, y + cellSize * 0.56, cellSize * 0.28, cellSize * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (pStyle === 'zen_sand') {
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const ly = y + (cellSize * i) / 4;
      ctx.beginPath();
      ctx.moveTo(x, ly);
      ctx.lineTo(x + cellSize, ly);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (pStyle === 'earth') {
    if (h > 0.4) {
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(x + cellSize * 0.3, y + cellSize * 0.35, Math.max(1.2, cellSize * 0.08), 0, Math.PI * 2);
      ctx.arc(x + cellSize * 0.72, y + cellSize * 0.68, Math.max(1, cellSize * 0.06), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (pStyle === 'parquet') {
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y + cellSize * 0.5);
    ctx.lineTo(x + cellSize, y + cellSize * 0.5);
    ctx.moveTo(x + (r % 2 === 0 ? cellSize * 0.5 : cellSize * 0.2), y);
    ctx.lineTo(x + (r % 2 === 0 ? cellSize * 0.5 : cellSize * 0.2), y + cellSize * 0.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (pStyle === 'dot_grid') {
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(x + cellSize * 0.5, y + cellSize * 0.5, Math.max(1.2, cellSize * 0.06), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (pStyle === 'sand' || pStyle === 'sand_shells') {
    if (h > 0.35) {
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(x + cellSize * 0.25, y + cellSize * 0.3, 2, 2);
      ctx.fillRect(x + cellSize * 0.68, y + cellSize * 0.7, 2, 2);
      ctx.globalAlpha = 1;
    }
  } else if (pStyle === 'flagstone') {
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1, y + 1, cellSize - 2, cellSize - 2);
    ctx.globalAlpha = 1;
  } else if (pStyle === 'pastel_tile') {
    if ((r + c) % 2 === 0) {
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(x + 1, y + 1, cellSize - 2, cellSize - 2);
      ctx.globalAlpha = 1;
    }
  } else if (pStyle === 'dots') {
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(x + cellSize * 0.5, y + cellSize * 0.5, Math.max(1.2, cellSize * 0.075), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

export function drawTrailCell(
  ctx: CanvasRenderingContext2D,
  theme: MazeThemeConfig,
  x: number,
  y: number,
  cellSize: number
): void {
  const style = theme.trailStyle || 'dots';
  const col = theme.trailColor || '#C99A3B';
  const op = theme.trailOpacity ?? 0.32;

  ctx.save();
  ctx.fillStyle = col;
  ctx.strokeStyle = col;

  if (style === 'dots') {
    ctx.globalAlpha = op * 0.65;
    ctx.beginPath();
    ctx.roundRect(x + cellSize * 0.16, y + cellSize * 0.16, cellSize * 0.68, cellSize * 0.68, cellSize * 0.22);
    ctx.fill();
    ctx.globalAlpha = Math.min(0.9, op + 0.35);
    ctx.beginPath();
    ctx.arc(x + cellSize * 0.5, y + cellSize * 0.5, Math.max(2, cellSize * 0.11), 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'line') {
    ctx.globalAlpha = Math.min(0.88, op + 0.28);
    ctx.beginPath();
    ctx.roundRect(x + cellSize * 0.28, y + cellSize * 0.28, cellSize * 0.44, cellSize * 0.44, cellSize * 0.16);
    ctx.fill();
  } else if (style === 'glow') {
    ctx.globalAlpha = op;
    ctx.shadowColor = col;
    ctx.shadowBlur = cellSize * 0.35;
    ctx.beginPath();
    ctx.arc(x + cellSize * 0.5, y + cellSize * 0.5, cellSize * 0.26, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'footprints') {
    ctx.globalAlpha = Math.min(0.85, op + 0.3);
    ctx.beginPath();
    ctx.ellipse(x + cellSize * 0.38, y + cellSize * 0.42, cellSize * 0.11, cellSize * 0.07, -0.3, 0, Math.PI * 2);
    ctx.ellipse(x + cellSize * 0.62, y + cellSize * 0.58, cellSize * 0.11, cellSize * 0.07, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawFogCell(
  ctx: CanvasRenderingContext2D,
  theme: MazeThemeConfig,
  r: number,
  c: number,
  x: number,
  y: number,
  cellSize: number,
  mode: 'hidden' | 'dimmed',
  timeMs: number
): void {
  const fogCol = theme.fogColor || '#142620';
  const fogStyle = theme.fogStyle || 'mist';
  const baseOp = theme.fogOpacity ?? 0.94;

  ctx.save();
  ctx.fillStyle = fogCol;
  ctx.globalAlpha = mode === 'hidden' ? baseOp : Math.min(0.55, baseOp * 0.48);
  ctx.fillRect(x, y, cellSize + 0.6, cellSize + 0.6);

  if (mode === 'hidden') {
    const h = cellHash(r, c, 9);
    if (fogStyle === 'mist' && (r + c) % 2 === 0) {
      const drift = Math.sin(timeMs / 1600 + r + c) * cellSize * 0.08;
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(x + cellSize * 0.5 + drift, y + cellSize * 0.5, cellSize * 0.38, 0, Math.PI * 2);
      ctx.fill();
    } else if (fogStyle === 'clouds' && h > 0.45) {
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(x + cellSize * 0.4, y + cellSize * 0.5, cellSize * 0.28, 0, Math.PI * 2);
      ctx.arc(x + cellSize * 0.65, y + cellSize * 0.48, cellSize * 0.24, 0, Math.PI * 2);
      ctx.fill();
    } else if (fogStyle === 'night' && h > 0.72) {
      const tw = 0.3 + 0.7 * Math.sin(timeMs / 700 + r * 5 + c * 9);
      ctx.fillStyle = '#FDE68A';
      ctx.globalAlpha = tw;
      ctx.beginPath();
      ctx.arc(x + cellSize * (0.25 + h * 0.5), y + cellSize * 0.45, Math.max(1.1, cellSize * 0.06), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ============================================================================
// 8 LIGHTWEIGHT AMBIENT EFFECTS (Stateless deterministic math -> 60fps & zero GC)
// ============================================================================

export function drawAmbientEffectsOverlay(
  ctx: CanvasRenderingContext2D,
  theme: MazeThemeConfig,
  viewW: number,
  viewH: number,
  timeMs: number,
  reducedMotion: boolean
): void {
  const fx = theme.ambientEffects;
  if (!fx) return;
  const isSmallScreen = viewW < 520;
  const mobileCap = isSmallScreen ? 0.55 : 1;
  const t = reducedMotion ? 0 : timeMs * 0.001;

  const activeIds = (Object.keys(fx) as MazeAmbientEffectId[]).filter((id) => fx[id]?.enabled);
  if (activeIds.length === 0) return;

  ctx.save();

  for (const id of activeIds) {
    const intensity = Math.min(100, Math.max(10, fx[id].intensity || 50)) / 100;

    if (id === 'snow') {
      const count = Math.round((16 + intensity * 44) * mobileCap);
      for (let i = 0; i < count; i++) {
        const s1 = cellHash(i, 1, 31);
        const s2 = cellHash(i, 2, 37);
        const speed = 16 + s1 * 28;
        const y = ((s2 * viewH + t * speed) % (viewH + 16)) - 8;
        const sway = Math.sin(t * (0.9 + s1) + i) * 14;
        const x = ((s1 * viewW + sway) % viewW + viewW) % viewW;
        const rad = 1.6 + s2 * 2.4;
        ctx.fillStyle = `rgba(255, 255, 255, ${0.52 + s1 * 0.4})`;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'falling_leaves') {
      const count = Math.round((10 + intensity * 22) * mobileCap);
      const colors = ['#EA580C', '#D97706', '#DC2626', '#F59E0B'];
      for (let i = 0; i < count; i++) {
        const s1 = cellHash(i, 3, 41);
        const s2 = cellHash(i, 4, 43);
        const y = ((s2 * viewH + t * (20 + s1 * 22)) % (viewH + 20)) - 10;
        const x = ((s1 * viewW + Math.sin(t * 1.2 + i) * 26 + t * 8) % viewW + viewW) % viewW;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * (0.8 + s1) + i);
        ctx.fillStyle = colors[i % colors.length];
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (id === 'flower_petals') {
      const count = Math.round((12 + intensity * 26) * mobileCap);
      const colors = ['#FBCFE8', '#F9A8D4', '#FCE7F3', '#FDA4AF'];
      for (let i = 0; i < count; i++) {
        const s1 = cellHash(i, 5, 47);
        const s2 = cellHash(i, 6, 53);
        const y = ((s2 * viewH + t * (14 + s1 * 18)) % (viewH + 16)) - 8;
        const x = ((s1 * viewW + Math.sin(t * 1.1 + i * 2) * 24 + t * 12) % viewW + viewW) % viewW;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 0.7 + i);
        ctx.fillStyle = colors[i % colors.length];
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (id === 'fireflies') {
      const count = Math.round((8 + intensity * 20) * mobileCap);
      for (let i = 0; i < count; i++) {
        const s1 = cellHash(i, 7, 59);
        const s2 = cellHash(i, 8, 61);
        const x = s1 * viewW + Math.sin(t * (0.5 + s2 * 0.7) + i * 3) * 28;
        const y = s2 * viewH + Math.cos(t * (0.4 + s1 * 0.6) + i * 2) * 22;
        const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * (2.2 + s1 * 2) + i));
        const g = ctx.createRadialGradient(x, y, 0.5, x, y, 9);
        g.addColorStop(0, `rgba(254, 240, 138, ${pulse})`);
        g.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'twinkling_stars') {
      const count = Math.round((14 + intensity * 32) * mobileCap);
      for (let i = 0; i < count; i++) {
        const s1 = cellHash(i, 9, 67);
        const s2 = cellHash(i, 10, 71);
        const x = s1 * viewW;
        const y = s2 * viewH;
        const tw = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(t * (2 + s1 * 3) + i * 4));
        const rad = 1.5 + s2 * 2;
        ctx.fillStyle = `rgba(253, 230, 138, ${tw * 0.85})`;
        ctx.beginPath();
        ctx.moveTo(x, y - rad * 1.6);
        ctx.lineTo(x + rad * 0.45, y - rad * 0.45);
        ctx.lineTo(x + rad * 1.6, y);
        ctx.lineTo(x + rad * 0.45, y + rad * 0.45);
        ctx.lineTo(x, y + rad * 1.6);
        ctx.lineTo(x - rad * 0.45, y + rad * 0.45);
        ctx.lineTo(x - rad * 1.6, y);
        ctx.lineTo(x - rad * 0.45, y - rad * 0.45);
        ctx.closePath();
        ctx.fill();
      }
    } else if (id === 'light_rain') {
      const count = Math.round((20 + intensity * 45) * mobileCap);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < count; i++) {
        const s1 = cellHash(i, 11, 73);
        const s2 = cellHash(i, 12, 79);
        const y = ((s2 * viewH + t * (190 + s1 * 90)) % (viewH + 30)) - 15;
        const x = ((s1 * viewW - t * 35) % viewW + viewW) % viewW;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3.5, y + 12);
        ctx.stroke();
      }
    } else if (id === 'glowing_lanterns') {
      const count = Math.round((5 + intensity * 9) * mobileCap);
      for (let i = 0; i < count; i++) {
        const s1 = cellHash(i, 13, 83);
        const s2 = cellHash(i, 14, 89);
        const x = s1 * viewW + Math.sin(t * 0.4 + i) * 16;
        const y = ((s2 * viewH - t * (10 + s1 * 8)) % (viewH + 30) + viewH + 30) % (viewH + 30) - 15;
        const g = ctx.createRadialGradient(x, y, 1, x, y, 16);
        g.addColorStop(0, 'rgba(253, 224, 71, 0.52)');
        g.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(254, 243, 199, 0.85)';
        ctx.beginPath();
        ctx.roundRect(x - 3, y - 4, 6, 8, 2);
        ctx.fill();
      }
    } else if (id === 'animated_mist') {
      const bands = 3;
      for (let b = 0; b < bands; b++) {
        const drift = Math.sin(t * (0.22 + b * 0.08) + b * 2) * 55;
        const cy = viewH * (0.2 + b * 0.32);
        const cx = viewW * 0.5 + drift;
        const rad = Math.max(viewW, viewH) * 0.42;
        const g = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
        g.addColorStop(0, `rgba(226, 232, 240, ${0.14 * intensity})`);
        g.addColorStop(1, 'rgba(226, 232, 240, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, viewW, viewH);
      }
    }
  }

  ctx.restore();
}

export function isSameCell(a: MazePos, b: MazePos): boolean {
  return a.r === b.r && a.c === b.c;
}
