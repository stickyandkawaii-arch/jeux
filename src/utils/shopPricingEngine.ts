import {
  ShopFlashSale,
  ShopPriceHistoryEntry,
  ShopProduct,
  ShopProductPromotion,
  ShopProductVariant,
  ShopPromoCode,
} from '../types';
import { formatPriceCents } from '../data/defaultShopSettings';

export interface ResolvedProductPricing {
  /** Base normal price before any promo/flash sale */
  normalPriceCents: number;
  /** Final unit price to charge */
  finalPriceCents: number;
  /** Legal 30-day lowest prior price shown crossed out if on promo */
  referencePriceCents?: number;
  /** True when either an active individual promo or flash sale applies */
  hasPromo: boolean;
  /** True when the product currently has active Nouveauté status */
  isNewActive: boolean;
  /** Source of active promotion */
  promoSource: 'none' | 'individual' | 'flash_sale';
  promoBadgeLabel?: string;
  promoLabel?: string;
  discountPercent?: number;
  flashSale?: ShopFlashSale;
  flashSaleEndAt?: number;
  promoEndsAt?: number;
  /** True when the promo/flash sale applies only to specific variants of the product */
  isVariantSpecificPromo?: boolean;
  /** Labels of variants covered by the active promo/flash sale */
  promoVariantLabels?: string[];
}

export const PRODUCT_NEW_WORKING_DAYS = 7;

/**
 * Adds `workingDays` business days (Monday–Friday, skipping Saturday & Sunday) to `startMs`.
 */
export function addWorkingDaysMs(
  startMs: number,
  workingDays: number = PRODUCT_NEW_WORKING_DAYS
): number {
  const base = Number.isFinite(startMs) && startMs > 0 ? startMs : Date.now();
  const d = new Date(base);
  let added = 0;
  while (added < workingDays) {
    d.setDate(d.getDate() + 1);
    const dayOfWeek = d.getDay(); // 0 = Sunday, 6 = Saturday
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      added += 1;
    }
  }
  return d.getTime();
}

/**
 * Returns the exact timestamp when the 7-working-day "Nouveauté" window ends for a product.
 */
export function getProductNewUntilMs(
  product: Pick<ShopProduct, 'isNew' | 'newUntil' | 'createdAt'>
): number {
  if (typeof product.newUntil === 'number' && product.newUntil > 0) {
    return product.newUntil;
  }
  const baseCreated =
    typeof product.createdAt === 'number' && product.createdAt > 0
      ? product.createdAt
      : Date.now();
  return addWorkingDaysMs(baseCreated, PRODUCT_NEW_WORKING_DAYS);
}

/**
 * Checks whether a product is currently considered a "Nouveauté".
 * Automatically programmed for 7 working days (7 jours ouvrés, Mon–Fri) from creation.
 */
export function isProductNewActive(product: ShopProduct, now: number = Date.now()): boolean {
  if (!product.isNew) return false;
  const untilMs = getProductNewUntilMs(product);
  return now <= untilMs;
}

/**
 * Returns the lowest price observed during the last 30 calendar days (French Omnibus law).
 */
export function computeLowest30DayPriceCents(
  normalPriceCents: number,
  history?: ShopPriceHistoryEntry[],
  now: number = Date.now()
): number {
  const cutoff = now - 30 * 24 * 60 * 60 * 1000;
  let lowest = normalPriceCents;
  if (Array.isArray(history)) {
    for (const entry of history) {
      if (
        entry &&
        typeof entry.priceCents === 'number' &&
        entry.priceCents > 0 &&
        typeof entry.recordedAt === 'number' &&
        entry.recordedAt >= cutoff &&
        entry.recordedAt <= now
      ) {
        if (entry.priceCents < lowest) {
          lowest = entry.priceCents;
        }
      }
    }
  }
  return lowest;
}

/**
 * Appends a price history snapshot if price changed or none recorded yet, pruning entries older than 120 days.
 */
export function appendPriceHistoryEntry(
  history: ShopPriceHistoryEntry[] | undefined,
  priceCents: number,
  note?: string,
  now: number = Date.now()
): ShopPriceHistoryEntry[] {
  const safePrice = Math.max(0, Math.round(priceCents));
  const cutoff = now - 120 * 24 * 60 * 60 * 1000;
  const cleaned = (Array.isArray(history) ? history : []).filter(
    (e) => e && typeof e.recordedAt === 'number' && e.recordedAt >= cutoff
  );
  const last = cleaned[cleaned.length - 1];
  if (!last || last.priceCents !== safePrice) {
    cleaned.push({ priceCents: safePrice, recordedAt: now, ...(note ? { note } : {}) });
  }
  return cleaned.slice(-40);
}

export function isPromotionCurrentlyActive(
  promo: ShopProductPromotion | undefined,
  now: number = Date.now()
): boolean {
  if (!promo || !promo.active || promo.cancelledAt) return false;
  if (typeof promo.startAt === 'number' && promo.startAt > 0 && now < promo.startAt) {
    return false;
  }
  if (typeof promo.endAt === 'number' && promo.endAt > 0 && now > promo.endAt) {
    return false;
  }
  return typeof promo.value === 'number' && promo.value > 0;
}

export function getFlashSaleStatus(
  sale: ShopFlashSale,
  now: number = Date.now()
): 'upcoming' | 'active' | 'ended' | 'cancelled' {
  if (!sale.active || sale.cancelledAt) return 'cancelled';
  if (now < sale.startAt) return 'upcoming';
  if (now > sale.endAt) return 'ended';
  return 'active';
}

export function isVariantOutOfStock(variant?: Pick<ShopProductVariant, 'stock'>): boolean {
  if (!variant) return false;
  return Number(variant.stock ?? 0) <= 0;
}

export function isProductOutOfStock(product: Pick<ShopProduct, 'stock' | 'variants'>): boolean {
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    return product.variants.every((v) => Number(v.stock ?? 0) <= 0);
  }
  return Number(product.stock ?? 0) <= 0;
}

function normalizeVariantMatchString(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-_/'’]+/g, ' ')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function singularizeTokenFr(word: string): string {
  if (word.length > 3 && (word.endsWith('s') || word.endsWith('x'))) {
    return word.slice(0, -1);
  }
  return word;
}

function toCanonicalWords(raw: string): string {
  return normalizeVariantMatchString(raw)
    .split(' ')
    .filter(Boolean)
    .map(singularizeTokenFr)
    .join(' ');
}

export function doesVariantMatchKeywords(
  variantLabel: string,
  keywords: string[] = []
): boolean {
  if (!variantLabel || !Array.isArray(keywords) || keywords.length === 0) return false;
  const labelNorm = normalizeVariantMatchString(variantLabel);
  const labelCanon = toCanonicalWords(variantLabel);
  if (!labelNorm) return false;

  return keywords.some((kw) => {
    const kwNorm = normalizeVariantMatchString(kw);
    const kwCanon = toCanonicalWords(kw);
    if (!kwNorm) return false;
    return (
      labelNorm === kwNorm ||
      labelNorm.includes(kwNorm) ||
      (kwCanon.length >= 2 && labelCanon.includes(kwCanon))
    );
  });
}

export function doesFlashSaleTargetProduct(
  product: ShopProduct,
  sale: ShopFlashSale,
  variant?: ShopProductVariant
): boolean {
  if (product.isGiftCard) return false;

  // Hard business rule: out-of-stock products or variants can NEVER be on promo
  if (variant) {
    if (isVariantOutOfStock(variant)) return false;
  } else if (isProductOutOfStock(product)) {
    return false;
  }

  if (sale.targetType === 'variant_match') {
    const keywords = Array.isArray(sale.variantKeywords) ? sale.variantKeywords : [];
    if (keywords.length === 0) return false;
    const isIllustrationMode =
      product.variantMode === 'illustration' ||
      Boolean((product.formatSingular || '').trim() || (product.formatPlural || '').trim());
    const productFormatLabel = [
      product.formatSingular || '',
      product.formatPlural || '',
      isIllustrationMode ? product.name || '' : '',
    ]
      .filter(Boolean)
      .join(' ');
    if (variant) {
      return (
        doesVariantMatchKeywords(variant.label, keywords) ||
        (Boolean(productFormatLabel) && doesVariantMatchKeywords(productFormatLabel, keywords))
      );
    }
    if (!Array.isArray(product.variants) || product.variants.length === 0) {
      return false;
    }
    return product.variants.some(
      (v) =>
        !isVariantOutOfStock(v) &&
        (doesVariantMatchKeywords(v.label, keywords) ||
          (Boolean(productFormatLabel) && doesVariantMatchKeywords(productFormatLabel, keywords)))
    );
  }

  if (sale.targetType === 'products') {
    if (!Array.isArray(sale.productIds) || !sale.productIds.includes(product.id)) {
      return false;
    }
    const specificVariantIds = sale.productVariantSelections?.[product.id];
    if (Array.isArray(specificVariantIds) && specificVariantIds.length > 0) {
      if (variant) {
        return specificVariantIds.includes(variant.id);
      }
      if (Array.isArray(product.variants) && product.variants.length > 0) {
        return product.variants.some(
          (v) => specificVariantIds.includes(v.id) && !isVariantOutOfStock(v)
        );
      }
    }
    return true;
  }

  if (sale.targetType === 'categories') {
    const baseMatch =
      Array.isArray(sale.categories) &&
      sale.categories.length > 0 &&
      sale.categories.includes(product.category);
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
    const hasNoSelection =
      (!sale.categories || sale.categories.length === 0) &&
      (!sale.customCategories || sale.customCategories.length === 0) &&
      (!sale.subCategories || sale.subCategories.length === 0);
    return baseMatch || customMatch || subMatch || hasNoSelection;
  }

  return false;
}

export function findActiveFlashSaleForProduct(
  product: ShopProduct,
  flashSales: ShopFlashSale[] = [],
  now: number = Date.now(),
  variant?: ShopProductVariant
): ShopFlashSale | undefined {
  // Hard business rule: active NOUVEAUTÉ and out-of-stock products/variants are ALWAYS excluded
  if (isProductNewActive(product, now)) return undefined;
  if (variant ? isVariantOutOfStock(variant) : isProductOutOfStock(product)) return undefined;

  const matching = (flashSales || []).filter((sale) => {
    if (getFlashSaleStatus(sale, now) !== 'active') return false;
    return doesFlashSaleTargetProduct(product, sale, variant);
  });

  if (matching.length === 0) return undefined;
  return matching.sort((a, b) => b.startAt - a.startAt)[0];
}

export function findUpcomingFlashSaleForProduct(
  product: ShopProduct,
  flashSales: ShopFlashSale[] = [],
  now: number = Date.now(),
  variant?: ShopProductVariant
): ShopFlashSale | undefined {
  if (product.isGiftCard) return undefined;
  if (variant ? isVariantOutOfStock(variant) : isProductOutOfStock(product)) return undefined;

  const matching = (flashSales || []).filter((sale) => {
    if (getFlashSaleStatus(sale, now) !== 'upcoming') return false;
    if (isProductNewActive(product, sale.startAt)) return false;
    return doesFlashSaleTargetProduct(product, sale, variant);
  });

  if (matching.length === 0) return undefined;
  return matching.sort((a, b) => a.startAt - b.startAt)[0];
}

function applyIndividualPromoPrice(
  baseCents: number,
  promo: ShopProductPromotion
): number {
  if (promo.type === 'percent') {
    const pct = Math.min(95, Math.max(1, promo.value));
    return Math.max(1, Math.round(baseCents * (1 - pct / 100)));
  }
  // fixed_price
  const fixed = Math.max(1, Math.round(promo.value));
  return fixed < baseCents ? fixed : baseCents;
}

export function computeFlashSalePreviewPriceCents(
  baseCents: number,
  sale: ShopFlashSale
): number {
  if (baseCents <= 0) return 0;
  if (sale.discountType === 'percent') {
    const pct = Math.min(95, Math.max(1, sale.discountValue));
    return Math.max(1, Math.round(baseCents * (1 - pct / 100)));
  }
  const reduced = baseCents - Math.max(0, Math.round(sale.discountValue));
  return Math.max(1, reduced);
}

function applyFlashSalePrice(baseCents: number, sale: ShopFlashSale): number {
  return computeFlashSalePreviewPriceCents(baseCents, sale);
}

/**
 * Resolves the authoritative price of a product (and optional variant),
 * enforcing:
 *  - Active NOUVEAUTÉ can NEVER be discounted.
 *  - No unintended stacking between individual promos and flash sales (best single offer applies, never stacked).
 *  - French 30-day lowest prior price reference (`referencePriceCents`).
 */
export interface ResolveProductPricingOptions {
  variantId?: string;
  flashSales?: ShopFlashSale[];
  nowMs?: number;
}

export interface ProductCardPricingResult {
  pricing: ResolvedProductPricing;
  hasVariablePrices: boolean;
}

/**
 * Resolves the display price for a product card (catalog grid, related items, upsells).
 * When a product has multiple variants with different final prices, returns the lowest
 * variant pricing with `hasVariablePrices: true` so the UI displays "dès X,XX €".
 */
export function resolveProductCardPricing(
  product: ShopProduct,
  options?: { flashSales?: ShopFlashSale[]; nowMs?: number }
): ProductCardPricingResult {
  const flashSales = options?.flashSales || [];
  const nowMs = options?.nowMs ?? Date.now();
  const variants = Array.isArray(product.variants) ? product.variants : [];

  if (variants.length > 0) {
    const pricedEntries = variants
      .map((v) => ({
        variant: v,
        pricing: resolveProductPricing(product, {
          variantId: v.id,
          flashSales,
          nowMs,
        }),
      }))
      .filter((entry) => entry.pricing.finalPriceCents > 0);

    if (pricedEntries.length > 0) {
      let minEntry = pricedEntries[0];
      let maxFinal = pricedEntries[0].pricing.finalPriceCents;
      for (let i = 1; i < pricedEntries.length; i++) {
        const cur = pricedEntries[i];
        if (cur.pricing.finalPriceCents < minEntry.pricing.finalPriceCents) {
          minEntry = cur;
        }
        if (cur.pricing.finalPriceCents > maxFinal) {
          maxFinal = cur.pricing.finalPriceCents;
        }
      }

      const promoEntries = pricedEntries.filter((e) => e.pricing.hasPromo);
      const isPartialPromo =
        promoEntries.length > 0 && promoEntries.length < pricedEntries.length;
      const promoVariantLabels = promoEntries.map((e) => e.variant.label);

      // If at least one variant is in promo (e.g. only Porte-clé) while the cheapest variant isn't,
      // keep the cheapest card price ("dès ...") OR surface the promo metadata cleanly so flash badges & countdowns still show.
      let cardPricing: ResolvedProductPricing = minEntry.pricing;
      if (!cardPricing.hasPromo && promoEntries.length > 0) {
        const bestPromo = promoEntries.reduce((best, cur) =>
          (cur.pricing.discountPercent || 0) > (best.pricing.discountPercent || 0) ? cur : best
        );
        cardPricing = {
          ...minEntry.pricing,
          hasPromo: true,
          promoSource: bestPromo.pricing.promoSource,
          promoBadgeLabel: bestPromo.pricing.promoBadgeLabel,
          promoLabel: bestPromo.pricing.promoLabel,
          discountPercent: bestPromo.pricing.discountPercent,
          flashSale: bestPromo.pricing.flashSale,
          flashSaleEndAt: bestPromo.pricing.flashSaleEndAt,
          promoEndsAt: bestPromo.pricing.promoEndsAt,
          isVariantSpecificPromo: true,
          promoVariantLabels,
        };
      } else if (isPartialPromo) {
        cardPricing = {
          ...cardPricing,
          isVariantSpecificPromo: true,
          promoVariantLabels,
        };
      }

      return {
        pricing: cardPricing,
        hasVariablePrices: pricedEntries.length > 1 && maxFinal > minEntry.pricing.finalPriceCents,
      };
    }
  }

  return {
    pricing: resolveProductPricing(product, { flashSales, nowMs }),
    hasVariablePrices: false,
  };
}

export function resolveProductPricing(
  product: ShopProduct,
  variantIdOrOptions?: string | ResolveProductPricingOptions,
  flashSalesArg: ShopFlashSale[] = [],
  nowArg: number = Date.now()
): ResolvedProductPricing {
  const isOpts = typeof variantIdOrOptions === 'object' && variantIdOrOptions !== null;
  const variantId = isOpts ? variantIdOrOptions.variantId : variantIdOrOptions;
  const flashSales = isOpts ? variantIdOrOptions.flashSales || [] : flashSalesArg;
  const now = isOpts ? (variantIdOrOptions.nowMs ?? Date.now()) : nowArg;

  const variant: ShopProductVariant | undefined =
    variantId && Array.isArray(product.variants)
      ? product.variants.find((v) => v.id === variantId)
      : Array.isArray(product.variants) &&
        product.variants.length > 0 &&
        (!product.priceCents || product.priceCents <= 0)
      ? product.variants.find((v) => typeof v.priceCents === 'number' && v.priceCents > 0) ||
        product.variants[0]
      : undefined;

  const normalPriceCents =
    variant && typeof variant.priceCents === 'number' && variant.priceCents > 0
      ? Math.round(variant.priceCents)
      : Math.max(0, Math.round(product.priceCents || 0));

  const isNewActive = isProductNewActive(product, now);
  const isTargetOutOfStock = variant
    ? isVariantOutOfStock(variant)
    : isProductOutOfStock(product);

  if (product.isGiftCard || isNewActive || isTargetOutOfStock || normalPriceCents <= 0) {
    return {
      normalPriceCents,
      finalPriceCents: normalPriceCents,
      hasPromo: false,
      isNewActive,
      promoSource: 'none',
    };
  }

  // Evaluate candidate individual promo (variant promo takes precedence over product promo)
  const activeIndivPromo = isPromotionCurrentlyActive(variant?.promotion, now)
    ? variant!.promotion!
    : isPromotionCurrentlyActive(product.promotion, now)
    ? product.promotion!
    : undefined;

  let indivPrice = normalPriceCents;
  if (activeIndivPromo) {
    indivPrice = applyIndividualPromoPrice(normalPriceCents, activeIndivPromo);
  } else if (
    typeof product.compareAtPriceCents === 'number' &&
    product.compareAtPriceCents > normalPriceCents
  ) {
    // Legacy compareAtPriceCents backward compatibility
    const discountPercent = Math.round(
      ((product.compareAtPriceCents - normalPriceCents) / product.compareAtPriceCents) * 100
    );
    return {
      normalPriceCents: product.compareAtPriceCents,
      finalPriceCents: normalPriceCents,
      referencePriceCents: product.compareAtPriceCents,
      hasPromo: true,
      isNewActive: false,
      promoSource: 'individual',
      promoBadgeLabel: discountPercent > 0 ? `-${discountPercent}%` : 'PROMOTION',
      promoLabel: discountPercent > 0 ? `-${discountPercent}%` : 'PROMOTION',
      discountPercent,
    };
  }

  // Evaluate candidate flash sale (variant-aware!)
  const activeFlash = findActiveFlashSaleForProduct(product, flashSales, now, variant);
  const flashPrice = activeFlash ? applyFlashSalePrice(normalPriceCents, activeFlash) : normalPriceCents;

  // Choose single best non-stacked discount
  const hasIndiv = Boolean(activeIndivPromo && indivPrice < normalPriceCents);
  const hasFlash = Boolean(activeFlash && flashPrice < normalPriceCents);

  if (!hasIndiv && !hasFlash) {
    return {
      normalPriceCents,
      finalPriceCents: normalPriceCents,
      hasPromo: false,
      isNewActive: false,
      promoSource: 'none',
    };
  }

  const useFlash = hasFlash && (!hasIndiv || flashPrice <= indivPrice);
  const finalPriceCents = useFlash ? flashPrice : indivPrice;
  const computed30d = computeLowest30DayPriceCents(normalPriceCents, product.priceHistory, now);
  const referencePriceCents =
    !useFlash && activeIndivPromo?.referencePriceCents && activeIndivPromo.referencePriceCents > finalPriceCents
      ? Math.min(activeIndivPromo.referencePriceCents, normalPriceCents)
      : Math.max(computed30d, finalPriceCents < computed30d ? computed30d : normalPriceCents);

  const displayRef = referencePriceCents > finalPriceCents ? referencePriceCents : normalPriceCents;
  const discountPercent = Math.max(
    1,
    Math.round(((displayRef - finalPriceCents) / displayRef) * 100)
  );

  return {
    normalPriceCents,
    finalPriceCents,
    referencePriceCents: displayRef,
    hasPromo: true,
    isNewActive: false,
    promoSource: useFlash ? 'flash_sale' : 'individual',
    promoBadgeLabel: useFlash ? `Vente flash -${discountPercent}%` : `-${discountPercent}%`,
    promoLabel: useFlash ? `Vente flash -${discountPercent}%` : `-${discountPercent}%`,
    discountPercent,
    ...(useFlash && activeFlash ? { flashSale: activeFlash, flashSaleEndAt: activeFlash.endAt, promoEndsAt: activeFlash.endAt } : {}),
    ...(!useFlash && activeIndivPromo?.endAt ? { promoEndsAt: activeIndivPromo.endAt } : {}),
  };
}

/**
 * Returns effective weight in grams for a product / variant.
 */
export function getEffectiveProductWeightGrams(
  product: ShopProduct,
  variantId?: string
): number {
  if (product.isGiftCard) return 0;
  if (variantId && Array.isArray(product.variants)) {
    const v = product.variants.find((item) => item.id === variantId);
    if (v && typeof v.weightGrams === 'number' && v.weightGrams > 0) {
      return Math.round(v.weightGrams);
    }
  }
  return Math.max(0, Math.round(product.weightGrams ?? 40));
}

/**
 * Checks whether a product matches optional category / custom category / subcategory restrictions on a promo code.
 */
export function doesPromoCodeTargetProduct(
  product: ShopProduct,
  promo: ShopPromoCode
): boolean {
  const hasBase = Array.isArray(promo.targetCategories) && promo.targetCategories.length > 0;
  const hasCustom =
    Array.isArray(promo.targetCustomCategories) && promo.targetCustomCategories.length > 0;
  const hasSub =
    Array.isArray(promo.targetSubCategories) && promo.targetSubCategories.length > 0;

  if (!hasBase && !hasCustom && !hasSub) return true;

  const baseMatch = hasBase && promo.targetCategories!.includes(product.category);
  const prodCol = (product.collectionName || '').trim().toLowerCase();
  const customMatch =
    hasCustom &&
    Boolean(prodCol) &&
    promo.targetCustomCategories!.some((c) => String(c || '').trim().toLowerCase() === prodCol);
  const prodSub = (product.subCategory || '').trim().toLowerCase();
  const subMatch =
    hasSub &&
    Boolean(prodSub) &&
    promo.targetSubCategories!.some((s) => String(s || '').trim().toLowerCase() === prodSub);

  return baseMatch || customMatch || subMatch;
}

function isProductExcludedByPromo(product: ShopProduct, promo: ShopPromoCode): boolean {
  const scopes = Array.isArray(promo.excludedScopes)
    ? promo.excludedScopes.map((s) => String(s || '').trim().toLowerCase()).filter(Boolean)
    : [];
  if (scopes.length === 0) return false;

  const prodId = String(product.id || '').toLowerCase();
  const prodSlug = String(product.slug || '').toLowerCase();
  const prodName = String(product.name || '').toLowerCase();
  const prodCat = String(product.category || '').toLowerCase();
  const prodSub = String(product.subCategory || product.collectionName || '').toLowerCase();

  return scopes.some((scope) => {
    if (scope.includes('abonnement') || scope.includes('mail club') || scope.includes('mail_club')) {
      if (
        prodCat.includes('mail_club') ||
        prodCat.includes('abonnement') ||
        prodId.includes('mailclub') ||
        prodId.includes('abonnement') ||
        prodSlug.includes('abonnement') ||
        prodName.includes('abonnement') ||
        prodName.includes('mail club')
      ) {
        return true;
      }
    }
    if (scope.includes('coffret') || scope.includes('personnalis') || scope.includes('box')) {
      if (
        Boolean(product.isCustomizableBox) ||
        prodId.startsWith('home_adv_') ||
        prodName.includes('coffret personnalis')
      ) {
        return true;
      }
    }
    return (
      prodCat === scope ||
      prodSub === scope ||
      prodName.includes(scope)
    );
  });
}

/**
 * Enhanced promo code evaluation with start date, expiry date, max uses,
 * min subtotal, optional customer-email restriction, exclusions, and optional category/subcategory targeting.
 */
export function evaluatePromoCodeAdvanced(
  rawCode: string,
  promoCodes: ShopPromoCode[],
  subtotalCents: number,
  customerEmail?: string,
  now: number = Date.now(),
  cartItems?: Array<{ product: ShopProduct; lineSubtotalCents: number }>
): { valid: boolean; promo?: ShopPromoCode; discountCents: number; error?: string } {
  const clean = (rawCode || '').trim().toUpperCase();
  if (!clean) {
    return { valid: false, discountCents: 0, error: 'Saisis un code promo.' };
  }
  const found = (promoCodes || []).find(
    (p) => p.code.trim().toUpperCase() === clean
  );
  if (!found || !found.active) {
    return {
      valid: false,
      discountCents: 0,
      error: 'Ce code promo n’est pas valide ou n’est plus actif.',
    };
  }
  if (found.startsAt && now < found.startsAt) {
    return {
      valid: false,
      discountCents: 0,
      error: 'Ce code promo n’est pas encore actif.',
    };
  }
  const isExpired = found.expiresAt
    ? found.treasureHuntId
      ? now >= found.expiresAt
      : now > found.expiresAt
    : false;
  if (isExpired) {
    return {
      valid: false,
      discountCents: 0,
      error: found.isGiftCard ? 'Cette carte cadeau a expiré (validité 1 an).' : 'Ce code promo a expiré.',
    };
  }
  if (
    typeof found.maxUses === 'number' &&
    found.maxUses > 0 &&
    (found.usedCount || 0) >= found.maxUses
  ) {
    return {
      valid: false,
      discountCents: 0,
      error: found.isGiftCard
        ? 'Cette carte cadeau a déjà été utilisée.'
        : 'Ce code promo a déjà été utilisé ou a atteint sa limite d’utilisations.',
    };
  }
  if (found.assignedCustomerEmail && found.assignedCustomerEmail.trim()) {
    const expected = found.assignedCustomerEmail.trim().toLowerCase();
    const actual = (customerEmail || '').trim().toLowerCase();
    if (!actual) {
      return {
        valid: false,
        discountCents: 0,
        error: found.isGiftCard
          ? 'Cette carte cadeau est nominative : renseigne d’abord ton adresse e-mail de commande.'
          : 'Ce code est nominatif : renseigne d’abord ton adresse e-mail de commande.',
      };
    }
    if (actual !== expected) {
      return {
        valid: false,
        discountCents: 0,
        error: found.isGiftCard
          ? 'Cette carte cadeau est nominative et réservée à l’adresse e-mail de son bénéficiaire.'
          : 'Ce code promo est réservé à un autre compte client.',
      };
    }
  }

  const hasExclusions = Array.isArray(found.excludedScopes) && found.excludedScopes.length > 0;
  const hasTargeting =
    (found.targetCategories?.length || 0) > 0 ||
    (found.targetCustomCategories?.length || 0) > 0 ||
    (found.targetSubCategories?.length || 0) > 0;

  let applicableSubtotalCents = subtotalCents;
  if ((hasExclusions || hasTargeting) && Array.isArray(cartItems)) {
    const eligibleItems = cartItems.filter((item) => {
      if (!item?.product) return false;
      if (hasExclusions && isProductExcludedByPromo(item.product, found)) return false;
      if (hasTargeting && !doesPromoCodeTargetProduct(item.product, found)) return false;
      return true;
    });
    const eligibleSum = eligibleItems.reduce(
      (sum, item) => sum + Math.max(0, Math.round(item.lineSubtotalCents || 0)),
      0
    );
    if (eligibleSum <= 0) {
      return {
        valid: false,
        discountCents: 0,
        error: hasExclusions
          ? `Ce code promo ne s’applique pas aux articles de ton panier (hors ${found.excludedScopes!.join(' et ')}).`
          : 'Ce code promo ne s’applique à aucun article de ton panier (catégorie ou collection non éligible).',
      };
    }
    applicableSubtotalCents = eligibleSum;
  }

  if (
    typeof found.minSubtotalCents === 'number' &&
    found.minSubtotalCents > 0 &&
    applicableSubtotalCents < found.minSubtotalCents
  ) {
    return {
      valid: false,
      discountCents: 0,
      error: hasExclusions
        ? `Ce code nécessite au moins ${formatPriceCents(found.minSubtotalCents)} d’articles éligibles (hors ${found.excludedScopes!.join(' et ')}).`
        : `Ce code nécessite un panier d’au moins ${formatPriceCents(found.minSubtotalCents)}.`,
    };
  }

  const rawDiscount =
    found.discountType === 'percent'
      ? Math.round((applicableSubtotalCents * Math.min(100, Math.max(0, found.value))) / 100)
      : Math.max(0, Math.round(found.value));
  const discountCents = Math.min(applicableSubtotalCents, rawDiscount);
  return { valid: true, promo: found, discountCents };
}

/**
 * Formats a timestamp in Europe/Paris timezone for display.
 */
export function formatParisDateTime(ts?: number): string {
  if (!ts) return '—';
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Europe/Paris',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString('fr-FR');
  }
}

/**
 * Computes French statutory deadlines (Art. L221-18, L221-19 Code de la consommation):
 * 14 calendar days starting the day after receipt; if the final day falls on a Saturday,
 * Sunday, or French public holiday, extends to the next working day.
 */
function isFrenchHolidayOrWeekend(d: Date): boolean {
  const day = d.getDay();
  if (day === 0 || day === 6) return true;
  const m = d.getMonth() + 1;
  const date = d.getDate();
  const fixed = [
    '1-1',
    '5-1',
    '5-8',
    '7-14',
    '8-15',
    '11-1',
    '11-11',
    '12-25',
  ];
  return fixed.includes(`${m}-${date}`);
}

export function computeFrench14DayDeadline(startTimestamp: number): number {
  const d = new Date(startTimestamp);
  d.setHours(23, 59, 59, 999);
  d.setDate(d.getDate() + 14);
  while (isFrenchHolidayOrWeekend(d)) {
    d.setDate(d.getDate() + 1);
  }
  return d.getTime();
}
