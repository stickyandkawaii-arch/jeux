/**
 * Client-side image compression and WebP optimization utilities.
 * Converts uploaded images (and existing heavy base64 images) into crisp,
 * lightweight WebP data URLs so Firestore payloads stay fast and under limits.
 */

let cachedWebpSupport: boolean | null = null;

export const supportsCanvasWebp = (): boolean => {
  if (cachedWebpSupport !== null) return cachedWebpSupport;
  try {
    const c = document.createElement('canvas');
    c.width = 2;
    c.height = 2;
    cachedWebpSupport = c.toDataURL('image/webp', 0.8).startsWith('data:image/webp');
  } catch {
    cachedWebpSupport = false;
  }
  return cachedWebpSupport;
};

export const estimateDataUrlBytes = (url?: string | null): number => {
  if (!url || typeof url !== 'string') return 0;
  if (!url.startsWith('data:')) return 0;
  const commaIdx = url.indexOf(',');
  if (commaIdx === -1) return url.length;
  const b64Len = url.length - commaIdx - 1;
  return Math.floor((b64Len * 3) / 4);
};

export const formatBytesCompact = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
};

const renderImageToOptimizedDataUrl = (
  img: HTMLImageElement,
  maxDimension: number,
  quality: number,
  preferPngForTransparency: boolean
): string => {
  let width = img.naturalWidth || img.width || maxDimension;
  let height = img.naturalHeight || img.height || maxDimension;

  if (width > maxDimension || height > maxDimension) {
    const ratio = Math.min(maxDimension / width, maxDimension / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const useWebp = supportsCanvasWebp();
  if (!useWebp && !preferPngForTransparency) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  if (useWebp) {
    return canvas.toDataURL('image/webp', quality);
  }
  if (preferPngForTransparency) {
    return canvas.toDataURL('image/png');
  }
  return canvas.toDataURL('image/jpeg', quality);
};

/**
 * Recompresses an existing base64 data URL into a smaller, fast-loading WebP data URL.
 * Returns the original URL untouched if it is an external HTTP URL, SVG, GIF, or already smaller.
 */
export const recompressDataUrlToFastWebp = (
  dataUrl: string,
  maxDimension = 900,
  quality = 0.78
): Promise<string> => {
  return new Promise((resolve) => {
    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      resolve(dataUrl);
      return;
    }
    if (dataUrl.startsWith('data:image/svg') || dataUrl.startsWith('data:image/gif')) {
      resolve(dataUrl);
      return;
    }

    const img = new Image();
    img.onload = () => {
      try {
        const isPng = dataUrl.startsWith('data:image/png');
        const optimized = renderImageToOptimizedDataUrl(img, maxDimension, quality, isPng);
        if (optimized && optimized.length < dataUrl.length) {
          resolve(optimized);
        } else {
          resolve(dataUrl);
        }
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
};

export const compressImageFileToDataUrl = (
  file: File,
  maxDimensionOrOptions: number | { maxDimension?: number; quality?: number } = 960,
  qualityArg = 0.8
): Promise<string> => {
  const maxDimension: number =
    typeof maxDimensionOrOptions === 'number'
      ? maxDimensionOrOptions
      : maxDimensionOrOptions?.maxDimension ?? 960;
  const quality: number =
    typeof maxDimensionOrOptions === 'object' && maxDimensionOrOptions !== null
      ? maxDimensionOrOptions.quality ?? qualityArg
      : qualityArg;

  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Le fichier sélectionné n’est pas une image.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.onload = () => {
      const result = String(reader.result || '');
      if (!result) {
        reject(new Error('Image vide.'));
        return;
      }

      // Preserve animated GIFs, SVGs, or already tiny WebP files (< 35 KB)
      if (
        file.type === 'image/gif' ||
        file.type === 'image/svg+xml' ||
        (file.type === 'image/webp' && file.size <= 35 * 1024)
      ) {
        resolve(result);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        try {
          const isPng = file.type === 'image/png';
          const optimized = renderImageToOptimizedDataUrl(
            img,
            maxDimension,
            quality,
            isPng
          );
          if (optimized && (optimized.length < result.length || file.size > 80 * 1024)) {
            resolve(optimized);
          } else {
            resolve(result);
          }
        } catch {
          resolve(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
};
