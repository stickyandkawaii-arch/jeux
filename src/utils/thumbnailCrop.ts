import type React from 'react';
import { ShopProduct, ThumbnailCropSettings } from '../types';

export const DEFAULT_THUMBNAIL_CROP: ThumbnailCropSettings = {
  x: 50,
  y: 50,
  zoom: 1,
};

export function normalizeThumbnailCrop(
  crop?: Partial<ThumbnailCropSettings> | null,
  fallbackPosition: { x?: number; y?: number } = {}
): ThumbnailCropSettings {
  const defaultX = typeof fallbackPosition.x === 'number' ? fallbackPosition.x : 50;
  const defaultY = typeof fallbackPosition.y === 'number' ? fallbackPosition.y : 50;

  const rawX = typeof crop?.x === 'number' && Number.isFinite(crop.x) ? crop.x : defaultX;
  const rawY = typeof crop?.y === 'number' && Number.isFinite(crop.y) ? crop.y : defaultY;
  const rawZoom =
    typeof crop?.zoom === 'number' && Number.isFinite(crop.zoom) ? crop.zoom : 1;

  return {
    x: Math.round(Math.max(0, Math.min(100, rawX)) * 10) / 10,
    y: Math.round(Math.max(0, Math.min(100, rawY)) * 10) / 10,
    zoom: Math.round(Math.max(1, Math.min(2.5, rawZoom)) * 100) / 100,
  };
}

export function getThumbnailCropStyle(
  crop?: Partial<ThumbnailCropSettings> | null,
  fallbackPosition: { x?: number; y?: number } = {}
): React.CSSProperties {
  const { x, y, zoom } = normalizeThumbnailCrop(crop, fallbackPosition);
  const style: React.CSSProperties = {
    objectPosition: `${x}% ${y}%`,
    transformOrigin: `${x}% ${y}%`,
  };
  if (zoom > 1.005) {
    style.transform = `scale(${zoom})`;
  }
  return style;
}

export function getShopProductThumbnailCrop(
  product?: Partial<ShopProduct> | null
): ThumbnailCropSettings | undefined {
  const c = product?.seo?.thumbnailCrop;
  if (!c || typeof c !== 'object') return undefined;
  return normalizeThumbnailCrop(c);
}

export function withShopProductThumbnailCrop(
  product: ShopProduct,
  crop: ThumbnailCropSettings
): ShopProduct {
  const normalized = normalizeThumbnailCrop(crop);
  return {
    ...product,
    seo: {
      ...(product.seo || {}),
      thumbnailCrop: normalized,
    },
    updatedAt: Date.now(),
  };
}
