import {
  ShopCollectionCategory,
  ShopFlashSale,
  ShopPriceHistoryEntry,
  ShopProduct,
  ShopProductVariant,
  ShopPromoCode,
} from '../types';

export const PARIS_TIMEZONE = 'Europe/Paris';

/**
 * Formats an epoch timestamp (ms) into `YYYY-MM-DDTHH:mm` in Europe/Paris timezone
 * for `<input type="datetime-local" />`.
 */
export function timestampToParisDatetimeLocal(ts?: number): string {
  if (!ts || !Number.isFinite(ts)) return '';
  try {
    const d = new Date(ts);
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: PARIS_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
    const hour = get('hour') === '24' ? '00' : get('hour');
    return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
  } catch {
    return '';
  }
}

/**
 * Parses a `YYYY-MM-DDTHH:mm` string interpreted in `Europe/Paris` into UTC epoch ms.
 */
export function parisDatetimeLocalToTimestamp(value: string): number | undefined {
  const clean = String(value || '').trim();
  if (!clean) return undefined;
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) return undefined;
  const [, yStr, mStr, dStr, hStr, minStr] = match;
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const h = Number(hStr);
  const min = Number(minStr);

  // Start with UTC guess and adjust by actual Europe/Paris offset at that instant
  const utcGuess = Date.UTC(y, m - 1, d, h, min, 0, 0);
  try {
    const inv = new Intl.DateTimeFormat('en-CA', {
      timeZone: PARIS_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date(utcGuess));
    const get = (t: string) => Number(inv.find((p) => p.type === t)?.value || 0);
    const invHour = get('hour') === 24 ? 0 : get('hour');
    const parisAsUtc = Date.UTC(get('year'), get('month') - 1, get('day'), invHour, get('minute'), 0, 0);
    const diffMs = parisAsUtc - utcGuess;
    return utcGuess - diffMs;
  } catch {
    return utcGuess;
  }
}

export function formatParisDateTime(ts?: number): string {
  if (!ts || !Number.isFinite(ts)) return '—';
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: PARIS_TIMEZONE,
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString('fr-FR');
  }
}

/**
 * Returns whether the product currently carries active "Nouveauté" status.
 * Checks `isNew` flag and optional `newUntilAt` end date.
 */
export function isProductNewActive(product: ShopProduct, nowMs: number = Date.now()): boolean {
  if (!product?.isNew) return false;
  if (typeof product.newUntilAt === 'number' && product.newUntilAt > 0 && nowMs > product.newUntilAt) {
    return false;
  }
  return true;
}

/**
 * Returns whether a scheduled/immediate promo window is active at `nowMs`.
 */
export function isTimeWindowActive(startsAt?: number, endsAt?: number, nowMs: number = Date.now()): boolean {
  if (typeof startsAt === 'number' && startsAt > 0 && nowMs < startsAt) return false;
  if (typeof endsAt === 'number' && endsAt > 0 && nowMs > endsAt) return false;
  return true;
}

/**
 * Computes the French L.112-1-1 30-day lowest reference price when a price reduction is active.
 * Always falls back cleanly to regular base price when no lower recorded history exists.
 */
export function computeLowestPriceLast30Days(
  product: ShopProduct,
  regularPriceCents: number,
  nowMs: number = Date.now()
): number {
  const thirtyDaysAgo = nowMs - 30 * 24 * 60 * 60 * 1000;
  const history: ShopPriceHistoryEntry[] = Array.isArray(product.priceHistory) ? product.priceHistory : [];
  const relevant = history.filter((h) => {
    const ts = h?.changedAt || h?.recordedAt || 0;
    return typeof h?.priceCents === 'number' && h.priceCents > 0 && ts >= thirtyDaysAgo && ts <= nowMs;
  });
  if (relevant.length === 0) {
    if (
      typeof product.compareAtPriceCents === 'number' &&
      product.compareAtPriceCents > regularPriceCents
    ) {
      return product.compareAtPriceCents;
    }
    return regularPriceCents;
  }
  const minHistorical = Math.min(...relevant.map((h) => h.priceCents));
  return Math.max(1, Math.min(regularPriceCents, minHistorical));
}

export function isFlashSaleActiveAt(sale: ShopFlashSale, nowMs: number = Date.now()): boolean {
  if (!sale || !sale.active || sale.cancelled || sale.cancelledAt) return false;
  return nowMs >= sale.startsAt && nowMs <= sale.endsAt;
}

export function getApplicableFlashSalesForProduct(
  product: ShopProduct,
  flashSales: ShopFlashSale[],
  nowMs: number = Date.now()
): ShopFlashSale[] {
  // Imperative business rule (§9): a New product ("Nouveauté") can NEVER be discounted.
  if (isProductNewActive(product, nowMs)) return [];
  return (flashSales || []).filter((sale) => {
    if (!isFlashSaleActiveAt(sale, nowMs)) return false;
    const mode = sale.targetType || sale.targetMode || 'products';
    if (mode === 'categories') {
      const baseMatch = Array.isArray(sale.categories) && sale.categories.includes(product.category);
      const prodCol = (product.collectionName || '').trim().toLowerCase();
      const customMatch =
        Boolean(prodCol) &&
        Array.isArray(sale.customCategories) &&
        sale.customCategories.some((c) => String(c || '').trim().toLowerCase() === prodCol);
      const prodSub = (product.subCategory || '').trim().toLowerCase();
      const subMatch =
        Boolean(prodSub) &&
        Array.isArray(sale.subCategories) &&
        sale.subCategories.some((s) => String(s || '').trim().toLowerCase() === prodSub);
      return baseMatch || customMatch || subMatch;
    }
    return Array.isArray(sale.productIds) && sale.productIds.includes(product.id);
  });
}

export interface UpcomingPromoInfo {
  startsAt: number;
  endsAt?: number;
  source: 'product_promo' | 'variant_promo' | 'flash_sale';
  discountType: 'percent' | 'fixed_amount';
  discountPercent: number;
  discountAmountCents: number;
  futurePriceCents: number;
  flashSaleTitle?: string;
}

export interface EffectivePricingResult {
  regularPriceCents: number;
  unitPriceCents: number;
  effectivePriceCents: number;
  referencePriceCents: number;
  lowest30dCents: number;
  lowestPrice30DaysCents: number;
  hasDiscount: boolean;
  hasActiveDiscount: boolean;
  strikethroughPriceCents?: number;
  discountPercent: number;
  discountSource: 'none' | 'product_promo' | 'variant_promo' | 'flash_sale';
  bannerType: 'flash' | 'promo' | 'new' | 'none';
  activeFlashSale?: ShopFlashSale;
  flashSaleTitle?: string;
  promoEndsAt?: number;
  endsAt?: number;
  upcomingPromo?: UpcomingPromoInfo;
  isNewActive: boolean;
  stock: number;
  effectiveStock: number;
  weightGrams: number;
  effectiveWeightGrams: number;
  sku?: string;
  effectiveSku?: string;
  imageUrl: string;
  effectiveImageUrl: string;
  variantLabel?: string;
}

export function resolveEffectiveProductPricing(
  product: ShopProduct,
  variantId?: string,
  flashSales: ShopFlashSale[] = [],
  nowMs: number = Date.now()
): EffectivePricingResult {
  const variant: ShopProductVariant | undefined =
    variantId && Array.isArray(product.variants)
      ? product.variants.find((v) => v.id === variantId)
      : undefined;

  const isNewActive = isProductNewActive(product, nowMs);

  const regularPriceCents =
    variant && typeof variant.priceCents === 'number' && variant.priceCents > 0
      ? Math.round(variant.priceCents)
      : Math.max(0, Math.round(product.priceCents || 0));

  const stock = variant
    ? Math.max(0, Math.round(variant.stock || 0))
    : Array.isArray(product.variants) && product.variants.length > 0
    ? product.variants.reduce((sum, v) => sum + Math.max(0, Math.round(v.stock || 0)), 0)
    : Math.max(0, Math.round(product.stock || 0));

  const weightGrams =
    variant && typeof variant.weightGrams === 'number' && variant.weightGrams >= 0
      ? Math.round(variant.weightGrams)
      : Math.max(0, Math.round(product.weightGrams ?? 40));

  const sku = (variant?.sku && variant.sku.trim()) || product.sku || undefined;
  const imageUrl = (variant?.imageUrl && variant.imageUrl.trim()) || product.imageUrl || '';

  let bestUnitPrice = regularPriceCents;
  let bestSource: EffectivePricingResult['discountSource'] = 'none';
  let bestFlashSale: ShopFlashSale | undefined;
  let promoEndsAt: number | undefined;

  if (!isNewActive && regularPriceCents > 0) {
    if (
      variant &&
      variant.promoActive &&
      typeof variant.promoPriceCents === 'number' &&
      variant.promoPriceCents > 0 &&
      variant.promoPriceCents < regularPriceCents &&
      isTimeWindowActive(variant.promoStartsAt, variant.promoEndsAt, nowMs)
    ) {
      bestUnitPrice = Math.round(variant.promoPriceCents);
      bestSource = 'variant_promo';
      promoEndsAt = variant.promoEndsAt;
    }

    if (
      bestSource === 'none' &&
      product.promoActive &&
      isTimeWindowActive(product.promoStartsAt, product.promoEndsAt, nowMs)
    ) {
      let candidate = regularPriceCents;
      if (product.promoMode === 'percent' && typeof product.promoPercent === 'number' && product.promoPercent > 0) {
        candidate = Math.max(
          1,
          Math.round(regularPriceCents * (1 - Math.min(95, Math.max(1, product.promoPercent)) / 100))
        );
      } else if (typeof product.promoPriceCents === 'number' && product.promoPriceCents > 0) {
        candidate = Math.round(product.promoPriceCents);
      }
      if (candidate > 0 && candidate < bestUnitPrice) {
        bestUnitPrice = candidate;
        bestSource = 'product_promo';
        promoEndsAt = product.promoEndsAt;
      }
    }

    const activeFlashSales = getApplicableFlashSalesForProduct(product, flashSales, nowMs);
    for (const sale of activeFlashSales) {
      const rawVal = Math.max(0, Number(sale.value ?? sale.discountValue ?? 0));
      const candidate =
        sale.discountType === 'percent'
          ? Math.max(1, Math.round(regularPriceCents * (1 - Math.min(95, Math.max(1, rawVal)) / 100)))
          : Math.max(1, regularPriceCents - Math.round(rawVal));

      if (candidate > 0 && candidate < bestUnitPrice) {
        bestUnitPrice = candidate;
        bestSource = 'flash_sale';
        bestFlashSale = sale;
        promoEndsAt = sale.endsAt;
      }
    }
  }

  let referencePriceCents = regularPriceCents;
  const lowest30dCents = computeLowestPriceLast30Days(product, regularPriceCents, nowMs);

  let hasDiscount = bestSource !== 'none' && bestUnitPrice < regularPriceCents;
  if (!hasDiscount && !isNewActive && typeof product.compareAtPriceCents === 'number' && product.compareAtPriceCents > regularPriceCents) {
    hasDiscount = true;
    referencePriceCents = product.compareAtPriceCents;
    bestSource = 'product_promo';
  } else if (hasDiscount) {
    referencePriceCents = Math.min(regularPriceCents, lowest30dCents > 0 ? lowest30dCents : regularPriceCents);
    if (referencePriceCents <= bestUnitPrice) {
      referencePriceCents = regularPriceCents;
    }
  }

  const discountPercent =
    hasDiscount && referencePriceCents > 0
      ? Math.max(1, Math.round(((referencePriceCents - bestUnitPrice) / referencePriceCents) * 100))
      : 0;

  // Compute soonest scheduled upcoming promo when no promo is active yet
  let upcomingPromo: UpcomingPromoInfo | undefined;
  if (!hasDiscount && regularPriceCents > 0) {
    const candidates: UpcomingPromoInfo[] = [];

    if (
      variant &&
      variant.promoActive &&
      typeof variant.promoStartsAt === 'number' &&
      variant.promoStartsAt > nowMs &&
      (!variant.promoEndsAt || variant.promoEndsAt > variant.promoStartsAt) &&
      !isProductNewActive(product, variant.promoStartsAt) &&
      typeof variant.promoPriceCents === 'number' &&
      variant.promoPriceCents > 0 &&
      variant.promoPriceCents < regularPriceCents
    ) {
      const futurePriceCents = Math.round(variant.promoPriceCents);
      const discountAmountCents = regularPriceCents - futurePriceCents;
      candidates.push({
        startsAt: variant.promoStartsAt,
        endsAt: variant.promoEndsAt,
        source: 'variant_promo',
        discountType: 'fixed_amount',
        discountPercent: Math.max(1, Math.round((discountAmountCents / regularPriceCents) * 100)),
        discountAmountCents,
        futurePriceCents,
      });
    }

    if (
      product.promoActive &&
      typeof product.promoStartsAt === 'number' &&
      product.promoStartsAt > nowMs &&
      (!product.promoEndsAt || product.promoEndsAt > product.promoStartsAt) &&
      !isProductNewActive(product, product.promoStartsAt)
    ) {
      let futurePriceCents = regularPriceCents;
      let dType: 'percent' | 'fixed_amount' = 'fixed_amount';
      if (product.promoMode === 'percent' && typeof product.promoPercent === 'number' && product.promoPercent > 0) {
        const pct = Math.min(95, Math.max(1, product.promoPercent));
        futurePriceCents = Math.max(1, Math.round(regularPriceCents * (1 - pct / 100)));
        dType = 'percent';
      } else if (typeof product.promoPriceCents === 'number' && product.promoPriceCents > 0) {
        futurePriceCents = Math.round(product.promoPriceCents);
      }
      if (futurePriceCents > 0 && futurePriceCents < regularPriceCents) {
        const discountAmountCents = regularPriceCents - futurePriceCents;
        candidates.push({
          startsAt: product.promoStartsAt,
          endsAt: product.promoEndsAt,
          source: 'product_promo',
          discountType: dType,
          discountPercent:
            dType === 'percent' && typeof product.promoPercent === 'number'
              ? Math.min(95, Math.max(1, Math.round(product.promoPercent)))
              : Math.max(1, Math.round((discountAmountCents / regularPriceCents) * 100)),
          discountAmountCents,
          futurePriceCents,
        });
      }
    }

    for (const sale of flashSales || []) {
      if (!sale || !sale.active || sale.cancelled || sale.cancelledAt) continue;
      if (typeof sale.startsAt !== 'number' || sale.startsAt <= nowMs) continue;
      if (typeof sale.endsAt === 'number' && sale.endsAt <= sale.startsAt) continue;
      if (isProductNewActive(product, sale.startsAt)) continue;
      const mode = sale.targetType || sale.targetMode || 'products';
      const prodCol = (product.collectionName || '').trim().toLowerCase();
      const prodSub = (product.subCategory || '').trim().toLowerCase();
      const applies =
        mode === 'categories'
          ? (Array.isArray(sale.categories) && sale.categories.includes(product.category)) ||
            (Boolean(prodCol) &&
              Array.isArray(sale.customCategories) &&
              sale.customCategories.some((c) => String(c || '').trim().toLowerCase() === prodCol)) ||
            (Boolean(prodSub) &&
              Array.isArray(sale.subCategories) &&
              sale.subCategories.some((s) => String(s || '').trim().toLowerCase() === prodSub))
          : Array.isArray(sale.productIds) && sale.productIds.includes(product.id);
      if (!applies) continue;

      const rawVal = Math.max(0, Number(sale.value ?? sale.discountValue ?? 0));
      const dType: 'percent' | 'fixed_amount' = sale.discountType === 'percent' ? 'percent' : 'fixed_amount';
      const futurePriceCents =
        dType === 'percent'
          ? Math.max(1, Math.round(regularPriceCents * (1 - Math.min(95, Math.max(1, rawVal)) / 100)))
          : Math.max(1, regularPriceCents - Math.round(rawVal));

      if (futurePriceCents > 0 && futurePriceCents < regularPriceCents) {
        const discountAmountCents = regularPriceCents - futurePriceCents;
        candidates.push({
          startsAt: sale.startsAt,
          endsAt: sale.endsAt,
          source: 'flash_sale',
          discountType: dType,
          discountPercent:
            dType === 'percent'
              ? Math.min(95, Math.max(1, Math.round(rawVal)))
              : Math.max(1, Math.round((discountAmountCents / regularPriceCents) * 100)),
          discountAmountCents,
          futurePriceCents,
          flashSaleTitle: sale.title || sale.name,
        });
      }
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => a.startsAt - b.startsAt || b.discountAmountCents - a.discountAmountCents);
      upcomingPromo = candidates[0];
    }
  }

  const bannerType: EffectivePricingResult['bannerType'] = hasDiscount
    ? bestSource === 'flash_sale'
      ? 'flash'
      : 'promo'
    : isNewActive
    ? 'new'
    : 'none';

  return {
    regularPriceCents,
    unitPriceCents: bestUnitPrice,
    effectivePriceCents: bestUnitPrice,
    referencePriceCents,
    lowest30dCents,
    lowestPrice30DaysCents: lowest30dCents,
    hasDiscount,
    hasActiveDiscount: hasDiscount,
    ...(hasDiscount && referencePriceCents > bestUnitPrice
      ? { strikethroughPriceCents: referencePriceCents }
      : {}),
    discountPercent,
    discountSource: bestSource,
    bannerType,
    activeFlashSale: bestFlashSale,
    flashSaleTitle: bestFlashSale?.title || bestFlashSale?.name,
    promoEndsAt,
    endsAt: promoEndsAt,
    upcomingPromo,
    isNewActive,
    stock,
    effectiveStock: stock,
    weightGrams,
    effectiveWeightGrams: weightGrams,
    sku,
    effectiveSku: sku,
    imageUrl,
    effectiveImageUrl: imageUrl,
    variantLabel: variant?.label,
  };
}

/**
 * Extended Promo Code Validator supporting:
 * - startsAt / expiresAt windows
 * - maxUses / usedCount
 * - minSubtotalCents
 * - assignedCustomerEmails (exclusive customer codes, §11)
 */
export function evaluatePromoCodeExtended(
  rawCode: string,
  promoCodes: ShopPromoCode[],
  subtotalCents: number,
  customerEmail?: string,
  nowMs: number = Date.now()
): { valid: boolean; promo?: ShopPromoCode; discountCents: number; error?: string } {
  const clean = (rawCode || '').trim().toUpperCase();
  if (!clean) {
    return { valid: false, discountCents: 0, error: 'Saisissez un code promo.' };
  }
  const found = (promoCodes || []).find((p) => p.code.trim().toUpperCase() === clean);
  if (!found || !found.active) {
    return { valid: false, discountCents: 0, error: 'Ce code promo n’est pas valide ou n’est plus actif.' };
  }
  if (typeof found.startsAt === 'number' && found.startsAt > 0 && nowMs < found.startsAt) {
    return {
      valid: false,
      discountCents: 0,
      error: `Ce code promo sera actif à partir du ${formatParisDateTime(found.startsAt)}.`,
    };
  }
  if (typeof found.expiresAt === 'number' && found.expiresAt > 0 && nowMs > found.expiresAt) {
    return { valid: false, discountCents: 0, error: 'Ce code promo a expiré.' };
  }
  if (typeof found.maxUses === 'number' && found.maxUses > 0 && (found.usedCount || 0) >= found.maxUses) {
    return { valid: false, discountCents: 0, error: 'Ce code promo a atteint sa limite d’utilisations.' };
  }
  if (
    Array.isArray(found.assignedCustomerEmails) &&
    found.assignedCustomerEmails.length > 0
  ) {
    const normalizedEmail = (customerEmail || '').trim().toLowerCase();
    const allowed = found.assignedCustomerEmails.map((em) => String(em || '').trim().toLowerCase());
    if (!normalizedEmail) {
      return {
        valid: false,
        discountCents: 0,
        error: 'Ce code promo est nominatif : renseignez votre adresse e-mail client pour le vérifier.',
      };
    }
    if (!allowed.includes(normalizedEmail)) {
      return {
        valid: false,
        discountCents: 0,
        error: 'Ce code promo est réservé à un autre compte client.',
      };
    }
  }
  if (
    typeof found.minSubtotalCents === 'number' &&
    found.minSubtotalCents > 0 &&
    subtotalCents < found.minSubtotalCents
  ) {
    return {
      valid: false,
      discountCents: 0,
      error: `Ce code nécessite un panier d’au moins ${(found.minSubtotalCents / 100).toFixed(2).replace('.', ',')} €.`,
    };
  }
  const rawDiscount =
    found.discountType === 'percent'
      ? Math.round((subtotalCents * Math.min(100, Math.max(0, found.value))) / 100)
      : Math.max(0, Math.round(found.value));
  const discountCents = Math.min(subtotalCents, rawDiscount);
  return { valid: true, promo: found, discountCents };
}

/**
 * Formats a remaining duration into a concise live countdown string `JJj HHh MMm SSs`.
 */
export function formatCountdownRemaining(targetTs: number, nowMs: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((targetTs - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) return `${days}j ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  return `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
}

/**
 * Computes a clean preview of post-order stock without mutating live catalog (used for Test Mode simulation preview).
 */
export function simulateStockImpactPreview(
  products: ShopProduct[],
  items: Array<{ productId: string; variantId?: string; quantity: number; name?: string; variantLabel?: string }>
): Array<{ productId: string; variantId?: string; label: string; before: number; after: number; deducted: number }> {
  return (items || []).map((item) => {
    const prod = products.find((p) => p.id === item.productId);
    const variant = item.variantId && prod?.variants ? prod.variants.find((v) => v.id === item.variantId) : undefined;
    const before = variant ? Math.max(0, variant.stock) : prod ? Math.max(0, prod.stock) : 0;
    const qty = Math.max(1, item.quantity || 1);
    return {
      productId: item.productId,
      variantId: item.variantId,
      label: `${item.name || prod?.name || item.productId}${variant ? ` (${variant.label})` : item.variantLabel ? ` (${item.variantLabel})` : ''}`,
      before,
      after: Math.max(0, before - qty),
      deducted: qty,
    };
  });
}

export function getShopCategorySlugMatches(cat: ShopCollectionCategory): string[] {
  return [cat];
}
