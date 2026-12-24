/**
 * Client-side image compression and WebP optimization utilities.
 * Converts uploaded images (and existing heavy base64 images) into crisp,
 * lightweight WebP data URLs so Firestore payloads stay fast and quota-friendly.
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

export const estimateJsonBytes = (value: unknown): number => {
  try {
    const str = JSON.stringify(value);
    if (!str) return 0;
    return new TextEncoder().encode(str).length;
  } catch {
    return 0;
  }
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
 * Automatically runs a second lighter pass if the image is still heavier than `targetMaxBytes`.
 * Returns the original URL untouched if it is an external HTTP URL, SVG, GIF, or already smaller.
 */
export const recompressDataUrlToFastWebp = (
  dataUrl: string,
  maxDimension = 760,
  quality = 0.72,
  targetMaxBytes = 68 * 1024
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
        let best = renderImageToOptimizedDataUrl(img, maxDimension, quality, isPng);
        if (!best || best.length >= dataUrl.length) {
          best = dataUrl;
        }

        // If still above target byte budget, do a gentle second pass to save Firestore quota
        if (targetMaxBytes > 0 && estimateDataUrlBytes(best) > targetMaxBytes) {
          const secondMax = Math.max(420, Math.round(maxDimension * 0.78));
          const secondQuality = Math.max(0.55, +(quality - 0.12).toFixed(2));
          const second = renderImageToOptimizedDataUrl(img, secondMax, secondQuality, false);
          if (second && second.length < best.length) {
            best = second;
          }
        }

        resolve(best);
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
  maxDimensionOrOptions: number | { maxDimension?: number; quality?: number } = 820,
  qualityArg = 0.74
): Promise<string> => {
  const requestedMax: number =
    typeof maxDimensionOrOptions === 'number'
      ? maxDimensionOrOptions
      : maxDimensionOrOptions?.maxDimension ?? 820;
  const requestedQuality: number =
    typeof maxDimensionOrOptions === 'object' && maxDimensionOrOptions !== null
      ? maxDimensionOrOptions.quality ?? qualityArg
      : qualityArg;

  // Keep uploaded base64 images compact for Firestore Enterprise byte-based quotas
  const maxDimension = Math.min(requestedMax, 960);
  const quality = Math.min(requestedQuality, 0.78);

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

      // Preserve animated GIFs, SVGs, or already tiny WebP files (< 28 KB)
      if (
        file.type === 'image/gif' ||
        file.type === 'image/svg+xml' ||
        (file.type === 'image/webp' && file.size <= 28 * 1024)
      ) {
        resolve(result);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        try {
          const isPng = file.type === 'image/png';
          let optimized = renderImageToOptimizedDataUrl(
            img,
            maxDimension,
            quality,
            isPng
          );
          if (!optimized || (optimized.length >= result.length && file.size <= 60 * 1024)) {
            optimized = result;
          }

          // Second pass if still > 75 KB to keep Firestore documents lightweight
          if (estimateDataUrlBytes(optimized) > 75 * 1024) {
            const smaller = renderImageToOptimizedDataUrl(
              img,
              Math.min(maxDimension, 680),
              Math.min(quality, 0.65),
              false
            );
            if (smaller && smaller.length < optimized.length) {
              optimized = smaller;
            }
          }

          resolve(optimized);
        } catch {
          resolve(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
};

/**
 * Counts embedded base64 images and their total weight inside any nested object/array.
 */
export const inspectEmbeddedImages = (
  value: unknown
): { count: number; totalBytes: number; heavyCount: number } => {
  let count = 0;
  let totalBytes = 0;
  let heavyCount = 0;

  const visit = (node: unknown) => {
    if (!node) return;
    if (typeof node === 'string') {
      if (node.startsWith('data:image/')) {
        count += 1;
        const b = estimateDataUrlBytes(node);
        totalBytes += b;
        if (b > 55 * 1024) heavyCount += 1;
      }
      return;
    }
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) visit(node[i]);
      return;
    }
    if (typeof node === 'object') {
      const vals = Object.values(node as Record<string, unknown>);
      for (let i = 0; i < vals.length; i++) visit(vals[i]);
    }
  };

  visit(value);
  return { count, totalBytes, heavyCount };
};

/**
 * Recursively finds and compresses any embedded `data:image/` strings inside an arbitrary
 * Firestore document payload (Settings, Products, Games, Post Interactions, Advent Days, etc.)
 * without mutating the original input.
 */
export const deepCompressEmbeddedImages = async <T>(
  input: T,
  options?: {
    maxDimension?: number;
    quality?: number;
    targetMaxBytes?: number;
    minBytesToProcess?: number;
    minSavingsRatio?: number;
  }
): Promise<{
  data: T;
  changed: boolean;
  savedBytes: number;
  compressedCount: number;
}> => {
  if (typeof window === 'undefined' || !input || typeof input !== 'object') {
    return { data: input, changed: false, savedBytes: 0, compressedCount: 0 };
  }

  const maxDimension = options?.maxDimension ?? 760;
  const quality = options?.quality ?? 0.72;
  const targetMaxBytes = options?.targetMaxBytes ?? 64 * 1024;
  const minBytesToProcess = options?.minBytesToProcess ?? 22 * 1024;
  const minSavingsRatio = options?.minSavingsRatio ?? 0.94;

  let changed = false;
  let savedBytes = 0;
  let compressedCount = 0;

  const walk = async (node: unknown): Promise<unknown> => {
    if (typeof node === 'string') {
      if (
        node.startsWith('data:image/') &&
        !node.startsWith('data:image/svg') &&
        !node.startsWith('data:image/gif')
      ) {
        const before = estimateDataUrlBytes(node);
        if (before >= minBytesToProcess) {
          const afterUrl = await recompressDataUrlToFastWebp(
            node,
            maxDimension,
            quality,
            targetMaxBytes
          );
          const after = estimateDataUrlBytes(afterUrl);
          if (afterUrl !== node && after < before * minSavingsRatio) {
            changed = true;
            savedBytes += before - after;
            compressedCount += 1;
            return afterUrl;
          }
        }
      }
      return node;
    }

    if (Array.isArray(node)) {
      let arrChanged = false;
      const nextArr = new Array(node.length);
      for (let i = 0; i < node.length; i++) {
        const res = await walk(node[i]);
        if (res !== node[i]) arrChanged = true;
        nextArr[i] = res;
      }
      return arrChanged ? nextArr : node;
    }

    if (node && typeof node === 'object') {
      const entries = Object.entries(node as Record<string, unknown>);
      let objChanged = false;
      const nextObj: Record<string, unknown> = {};
      for (let i = 0; i < entries.length; i++) {
        const [k, v] = entries[i];
        const res = await walk(v);
        if (res !== v) objChanged = true;
        nextObj[k] = res;
      }
      return objChanged ? nextObj : node;
    }

    return node;
  };

  const result = (await walk(input)) as T;
  return { data: result, changed, savedBytes, compressedCount };
};
