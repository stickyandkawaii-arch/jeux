export function compressImageFileToDataUrl(
  file: File,
  maxDimensionOrOpts: number | { maxDimension?: number; quality?: number } = 1400,
  qualityArg: number = 0.86
): Promise<string> {
  const maxDimension =
    typeof maxDimensionOrOpts === 'number'
      ? maxDimensionOrOpts
      : maxDimensionOrOpts.maxDimension ?? 1400;
  const quality =
    typeof maxDimensionOrOpts === 'number'
      ? qualityArg
      : maxDimensionOrOpts.quality ?? qualityArg;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Format de fichier invalide.'));
        return;
      }

      // If already reasonably small (< 400KB), keep original data URL to preserve transparency/sharpness
      if (file.size <= 400 * 1024) {
        resolve(result);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(result);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const outputMime = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
          const compressed = canvas.toDataURL(outputMime, quality);
          resolve(compressed.length < result.length ? compressed : result);
        } catch (e) {
          resolve(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}
