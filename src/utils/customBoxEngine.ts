import {
  ShopBoxPrivateConfig,
  ShopBoxPublicConfig,
  ShopBoxSelectedItem,
  ShopFlashSale,
  ShopProduct,
  ShopProductVariant,
} from '../types';
import { isGiftCardProductId } from '../data/giftCardProduct';
import {
  buildCatalogProductMap,
  canonicalFormatLabel,
  getEffectiveVariantMode,
  getIllustrationProductFormatMeta,
  normalizeFormatKey,
  normalizeLookupText,
  resolveVariantDisplayLabel,
  resolveVariantImageUrl,
} from './illustrationVariants';
import {
  getEffectiveProductWeightGrams,
  resolveProductPricing,
} from './shopPricingEngine';

export { canonicalFormatLabel, normalizeFormatKey };

export interface BoxCandidateInternal {
  variantKey: string;
  productId: string;
  variantId?: string;
  variantLabel: string;
  illustrationName: string;
  artworkKey: string;
  formatLabel: string;
  formatKey: string;
  sku?: string;
  imageUrl: string;
  weightGrams: number;
  collectionName: string;
  category: string;
  unitPriceCents: number;
  availableStock: number;
}

export interface BoxCandidatePublic {
  variantKey: string;
  productId: string;
  variantId?: string;
  variantLabel: string;
  illustrationName: string;
  artworkKey: string;
  formatLabel: string;
  formatKey: string;
  imageUrl: string;
  weightGrams: number;
  collectionName: string;
  category: string;
}

export interface BoxSelectionRef {
  productId: string;
  variantId?: string;
}

export interface BoxDiagnosticResult {
  available: boolean;
  reasons: string[];
  publicReason?: string;
  eligibleCandidateCount: number;
  totalAvailableUnits: number;
  distinctArtworksCount: number;
  distinctFormatsCount: number;
  minPossibleSumCents: number;
  maxPossibleSumCents: number;
}

export function makeBoxVariantKey(productId: string, variantId?: string): string {
  const cleanProd = String(productId || '').trim();
  const cleanVar = String(variantId || '').trim();
  return cleanVar ? `${cleanProd}::${cleanVar}` : `${cleanProd}::__single__`;
}

export function parseBoxVariantKey(key: string): { productId: string; variantId?: string } {
  const idx = key.indexOf('::');
  if (idx === -1) return { productId: key };
  const productId = key.slice(0, idx);
  const rawVar = key.slice(idx + 2);
  if (!rawVar || rawVar === '__single__') return { productId };
  return { productId, variantId: rawVar };
}

export const normalizeLookup = normalizeLookupText;

export function extractSkuDesignRoot(sku?: string | null): string | null {
  const clean = String(sku || '').trim().toUpperCase();
  if (!clean) return null;
  const m = clean.match(/^[A-Z]{1,10}[-_ ]?(\d{2,}[A-Z]?)$/);
  if (m && m[1]) return `sku-root:${m[1]}`;
  return null;
}

const BOX_INELIGIBLE_KEYWORDS = [
  'carte cadeau',
  'cartecadeau',
  'bon cadeau',
  'cheque cadeau',
  'abonnement',
  'mail club',
  'club courrier',
  'courrier mensuel',
  'calendrier',
  'avent',
  'coffret',
  'box mystere',
  'box surprise',
  'pochette surprise',
];

export function isBoxIneligibleSpecialProduct(product?: ShopProduct | null): boolean {
  if (!product) return true;
  if (product.isGiftCard || isGiftCardProductId(product.id)) return true;
  if (product.isCustomizableBox) return true;

  const hay = normalizeLookup(
    `${product.name || ''} ${product.slug || ''} ${product.collectionName || ''} ${product.subCategory || ''}`
  );
  if (!hay) return true;

  for (const kw of BOX_INELIGIBLE_KEYWORDS) {
    if (hay.includes(kw)) return true;
  }
  return false;
}

function doesProductMatchAllowedCollections(
  product: ShopProduct,
  allowedCollections: string[]
): boolean {
  if (!Array.isArray(allowedCollections) || allowedCollections.length === 0) return true;
  const allowedSet = new Set(allowedCollections.map((c) => normalizeLookup(c)).filter(Boolean));
  if (allowedSet.size === 0) return true;

  const productTokens = [
    product.category,
    product.collectionName,
    product.subCategory,
  ]
    .map((t) => normalizeLookup(t))
    .filter(Boolean);

  return productTokens.some((token) => allowedSet.has(token));
}

function resolveCandidateArtworkKey(
  product: ShopProduct,
  variant: ShopProductVariant | undefined,
  illustrationName: string,
  sku: string | undefined,
  catalogMap: Map<string, ShopProduct>,
  skuRootToProductId: Map<string, string>,
  nameToProductId: Map<string, string>
): string {
  const mode = getEffectiveVariantMode(product);
  if (mode === 'format') {
    return `art:${product.id}`;
  }
  if (variant?.linkedProductId && variant.linkedProductId.trim()) {
    const linkedId = variant.linkedProductId.trim();
    if (catalogMap.has(linkedId) || linkedId) {
      return `art:${linkedId}`;
    }
  }
  const skuRoot = extractSkuDesignRoot(sku);
  if (skuRoot && skuRootToProductId.has(skuRoot)) {
    return `art:${skuRootToProductId.get(skuRoot)}`;
  }
  const normName = normalizeLookup(illustrationName);
  if (normName && nameToProductId.has(normName)) {
    return `art:${nameToProductId.get(normName)}`;
  }
  if (skuRoot) return skuRoot;
  if (normName) return `name:${normName}`;
  return `var:${makeBoxVariantKey(product.id, variant?.id)}`;
}

export function flattenEligibleBoxCandidates(
  allProducts: ShopProduct[],
  boxProduct: ShopProduct,
  config: ShopBoxPublicConfig,
  options?: {
    reservedCountsByVariantKey?: Map<string, number>;
    flashSales?: ShopFlashSale[];
    nowMs?: number;
  }
): BoxCandidateInternal[] {
  const nowMs = options?.nowMs ?? Date.now();
  const flashSales = options?.flashSales || [];
  const reservedMap = options?.reservedCountsByVariantKey || new Map<string, number>();
  const catalogMap = buildCatalogProductMap(allProducts);

  // Pre-build lookup tables from classic format-mode products so unlinked variants / shared SKU roots link cleanly
  const skuRootToProductId = new Map<string, string>();
  const ambiguousSkuRoots = new Set<string>();
  const nameToProductId = new Map<string, string>();
  const ambiguousNames = new Set<string>();

  for (const p of allProducts) {
    if (!p || isBoxIneligibleSpecialProduct(p) || getEffectiveVariantMode(p) !== 'format') continue;
    const normName = normalizeLookup(p.name);
    if (normName) {
      if (nameToProductId.has(normName) && nameToProductId.get(normName) !== p.id) {
        ambiguousNames.add(normName);
      } else {
        nameToProductId.set(normName, p.id);
      }
    }
    const skus = [p.sku, ...(Array.isArray(p.variants) ? p.variants.map((v) => v.sku) : [])];
    for (const s of skus) {
      const root = extractSkuDesignRoot(s);
      if (!root) continue;
      if (skuRootToProductId.has(root) && skuRootToProductId.get(root) !== p.id) {
        ambiguousSkuRoots.add(root);
      } else {
        skuRootToProductId.set(root, p.id);
      }
    }
  }
  for (const r of ambiguousSkuRoots) skuRootToProductId.delete(r);
  for (const n of ambiguousNames) nameToProductId.delete(n);

  const allowedFormatKeys = new Set(
    (config.allowedFormats || []).map((f) => normalizeFormatKey(f)).filter(Boolean)
  );
  const excludedProducts = new Set(config.excludedProductIds || []);
  excludedProducts.add(boxProduct.id);
  const excludedVariantKeys = new Set(config.excludedVariantKeys || []);

  const candidates: BoxCandidateInternal[] = [];

  for (const product of allProducts) {
    if (!product) continue;
    if (product.status !== 'active') continue;
    if (excludedProducts.has(product.id)) continue;
    if (isBoxIneligibleSpecialProduct(product)) continue;
    if (!doesProductMatchAllowedCollections(product, config.allowedCollections || [])) continue;

    const variantMode = getEffectiveVariantMode(product);
    const hasVariants = Array.isArray(product.variants) && product.variants.length > 0;

    if (hasVariants) {
      for (const variant of product.variants!) {
        const vKey = makeBoxVariantKey(product.id, variant.id);
        if (excludedVariantKeys.has(vKey)) continue;

        const rawStock = Math.max(0, Math.floor(Number(variant.stock ?? 0)));
        const reserved = Math.max(0, Math.floor(Number(reservedMap.get(vKey) ?? 0)));
        const availableStock = Math.max(0, rawStock - reserved);
        if (availableStock <= 0) continue;

        const illustrationName =
          variantMode === 'illustration'
            ? resolveVariantDisplayLabel(variant, product, catalogMap) || variant.label || product.name
            : (product.name || '').trim();

        const illuMeta =
          variantMode === 'illustration' ? getIllustrationProductFormatMeta(product) : null;
        const rawFormatLabel = illuMeta
          ? illuMeta.singular
          : (variant.label || '').trim() || (product.subCategory || 'Création').trim();

        const formatKey = illuMeta ? illuMeta.formatKey : normalizeFormatKey(rawFormatLabel);
        if (allowedFormatKeys.size > 0 && !allowedFormatKeys.has(formatKey)) continue;

        const formatLabel = illuMeta ? illuMeta.singular : canonicalFormatLabel(rawFormatLabel);
        const pricing = resolveProductPricing(product, {
          variantId: variant.id,
          flashSales,
          nowMs,
        });
        const unitPriceCents = Math.max(0, Math.round(pricing.finalPriceCents || 0));
        if (unitPriceCents <= 0) continue;

        const imageUrl = resolveVariantImageUrl(variant, product, catalogMap);
        const weightGrams = getEffectiveProductWeightGrams(product, variant.id);
        const sku = (variant.sku || product.sku || '').trim() || undefined;
        const artworkKey = resolveCandidateArtworkKey(
          product,
          variant,
          illustrationName,
          sku,
          catalogMap,
          skuRootToProductId,
          nameToProductId
        );

        candidates.push({
          variantKey: vKey,
          productId: product.id,
          variantId: variant.id,
          variantLabel: `${illustrationName} — ${formatLabel}`,
          illustrationName,
          artworkKey,
          formatLabel,
          formatKey,
          sku,
          imageUrl,
          weightGrams,
          collectionName: (product.collectionName || '').trim(),
          category: product.category,
          unitPriceCents,
          availableStock,
        });
      }
    } else {
      const vKey = makeBoxVariantKey(product.id, undefined);
      if (excludedVariantKeys.has(vKey)) continue;

      const rawStock = Math.max(0, Math.floor(Number(product.stock ?? 0)));
      const reserved = Math.max(0, Math.floor(Number(reservedMap.get(vKey) ?? 0)));
      const availableStock = Math.max(0, rawStock - reserved);
      if (availableStock <= 0) continue;

      const illustrationName = (product.name || '').trim();
      const illuMeta =
        variantMode === 'illustration' ? getIllustrationProductFormatMeta(product) : null;
      const rawFormatLabel = illuMeta
        ? illuMeta.singular
        : (product.subCategory || '').trim() || 'Autocollant';
      const formatKey = illuMeta ? illuMeta.formatKey : normalizeFormatKey(rawFormatLabel);
      if (allowedFormatKeys.size > 0 && !allowedFormatKeys.has(formatKey)) continue;

      const formatLabel = illuMeta ? illuMeta.singular : canonicalFormatLabel(rawFormatLabel);
      const pricing = resolveProductPricing(product, { flashSales, nowMs });
      const unitPriceCents = Math.max(0, Math.round(pricing.finalPriceCents || 0));
      if (unitPriceCents <= 0) continue;

      const weightGrams = getEffectiveProductWeightGrams(product);
      const sku = (product.sku || '').trim() || undefined;
      const artworkKey = resolveCandidateArtworkKey(
        product,
        undefined,
        illustrationName,
        sku,
        catalogMap,
        skuRootToProductId,
        nameToProductId
      );

      candidates.push({
        variantKey: vKey,
        productId: product.id,
        variantLabel: `${illustrationName} — ${formatLabel}`,
        illustrationName,
        artworkKey,
        formatLabel,
        formatKey,
        sku,
        imageUrl: (product.imageUrl || '').trim(),
        weightGrams,
        collectionName: (product.collectionName || '').trim(),
        category: product.category,
        unitPriceCents,
        availableStock,
      });
    }
  }

  return candidates;
}

export function toPublicCandidate(c: BoxCandidateInternal): BoxCandidatePublic {
  return {
    variantKey: c.variantKey,
    productId: c.productId,
    variantId: c.variantId,
    variantLabel: c.variantLabel,
    illustrationName: c.illustrationName,
    artworkKey: c.artworkKey,
    formatLabel: c.formatLabel,
    formatKey: c.formatKey,
    imageUrl: c.imageUrl,
    weightGrams: c.weightGrams,
    collectionName: c.collectionName,
    category: c.category,
  };
}

/**
 * Deals up to `maxCount` (default 10) random compatible creations for one step of the
 * interactive box builder:
 * - STRICTLY guarantees at most ONE candidate per unique drawing (`artworkKey`), even across formats.
 * - Prioritizes drawings never shown before (`seenArtworkKeys`), then drawings not in the
 *   immediately displayed hand (`avoidArtworkKeys`), then remaining compatible drawings.
 * - When a drawing reappears, prefers a different format/variant than the one last shown (`previousVariantByArtwork`)
 *   whenever another compatible format exists.
 */
export function dealStepBoxProposals<
  T extends {
    variantKey: string;
    artworkKey?: string;
    illustrationName: string;
    formatKey: string;
  }
>(
  compatibleCandidates: T[],
  options?: {
    maxCount?: number;
    seenArtworkKeys?: ReadonlySet<string>;
    avoidArtworkKeys?: ReadonlySet<string>;
    previousVariantByArtwork?: ReadonlyMap<string, string>;
    preferUnseen?: boolean;
  }
): T[] {
  const maxCount = Math.max(1, Math.floor(options?.maxCount ?? 10));
  const seen = options?.seenArtworkKeys || new Set<string>();
  const avoid = options?.avoidArtworkKeys || new Set<string>();
  const prevVarMap = options?.previousVariantByArtwork || new Map<string, string>();
  const preferUnseen = options?.preferUnseen ?? true;

  // Group compatible candidates by canonical drawing identity
  const byArtwork = new Map<string, T[]>();
  for (const c of compatibleCandidates || []) {
    const key = (c.artworkKey || '').trim() || `name:${normalizeLookupText(c.illustrationName)}`;
    const list = byArtwork.get(key) || [];
    list.push(c);
    byArtwork.set(key, list);
  }

  const allArtKeys = Array.from(byArtwork.keys());
  if (allArtKeys.length === 0) return [];

  const shuffle = <X,>(arr: X[]): X[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const tier1Unseen: string[] = [];
  const tier2SeenNotCurrent: string[] = [];
  const tier3CurrentFallback: string[] = [];

  for (const ak of allArtKeys) {
    if (preferUnseen && !seen.has(ak) && !avoid.has(ak)) {
      tier1Unseen.push(ak);
    } else if (!avoid.has(ak)) {
      tier2SeenNotCurrent.push(ak);
    } else {
      tier3CurrentFallback.push(ak);
    }
  }

  const orderedArtKeys = [
    ...shuffle(tier1Unseen),
    ...shuffle(tier2SeenNotCurrent),
    ...shuffle(tier3CurrentFallback),
  ].slice(0, maxCount);

  const dealt: T[] = [];
  for (const ak of orderedArtKeys) {
    const variants = byArtwork.get(ak) || [];
    if (variants.length === 0) continue;
    const prevKey = prevVarMap.get(ak);
    const alternativeFormatVariants = prevKey
      ? variants.filter((v) => v.variantKey !== prevKey)
      : variants;
    const pool = alternativeFormatVariants.length > 0 ? alternativeFormatVariants : variants;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    dealt.push(picked);
  }

  // Final shuffle so tier ordering never leaks visually across card positions
  return shuffle(dealt);
}

export function toSelectedBoxItem(
  c: BoxCandidateInternal,
  includeInternalPrice: boolean
): ShopBoxSelectedItem {
  return {
    productId: c.productId,
    ...(c.variantId ? { variantId: c.variantId } : {}),
    variantLabel: c.variantLabel,
    illustrationName: c.illustrationName,
    artworkKey: c.artworkKey,
    formatLabel: c.formatLabel,
    formatKey: c.formatKey,
    ...(c.sku ? { sku: c.sku } : {}),
    ...(c.imageUrl ? { imageUrl: c.imageUrl } : {}),
    weightGrams: c.weightGrams,
    ...(c.collectionName ? { collectionName: c.collectionName } : {}),
    ...(includeInternalPrice ? { unitPriceCents: c.unitPriceCents } : {}),
  };
}

interface SearchOption {
  unitPriceCents: number;
  formatIdx: number; // -1 if format is already covered OR distinct requirement already satisfied
  capFormatIdx: number; // -1 if format has unlimited cap; else 0..C-1 tracking remaining cap
  maxCapForFormat: number;
}

interface ArtworkGroup {
  artworkKey: string;
  options: SearchOption[];
  minPrice: number;
  maxPrice: number;
}

/**
 * Exact, memoized combinatorial reachability checker.
 * Verifies mathematically whether there exists AT LEAST ONE valid completion of the current
 * partial selection using remaining stock so that:
 * - Total items === config.requiredCount
 * - minContentValueCents <= totalSumCents <= maxContentValueCents (integer cents)
 * - Distinct formats >= config.minDistinctFormats
 * - Respects allowDuplicateDesigns, maxPerFormat, and remaining unit stock.
 */
export function canCompleteBox(
  candidates: BoxCandidateInternal[],
  currentSelectionKeys: string[],
  config: ShopBoxPublicConfig,
  privateConfig: Pick<ShopBoxPrivateConfig, 'minContentValueCents' | 'maxContentValueCents'>
): boolean {
  const requiredCount = Math.max(1, Math.floor(config.requiredCount || 1));
  const minSum = Math.max(0, Math.round(privateConfig.minContentValueCents || 0));
  const maxSum = Math.max(0, Math.round(privateConfig.maxContentValueCents || 0));
  if (minSum > maxSum) return false;

  const candidateByKey = new Map<string, BoxCandidateInternal>();
  for (const c of candidates) {
    candidateByKey.set(c.variantKey, c);
  }

  const usedQtyByKey = new Map<string, number>();
  const usedArtworks = new Set<string>();
  const formatCounts = new Map<string, number>();
  let currentSum = 0;

  for (const vKey of currentSelectionKeys) {
    const c = candidateByKey.get(vKey);
    if (!c) return false;
    const prevQty = usedQtyByKey.get(vKey) || 0;
    if (prevQty + 1 > c.availableStock) return false;
    usedQtyByKey.set(vKey, prevQty + 1);

    if (!config.allowDuplicateDesigns && usedArtworks.has(c.artworkKey)) {
      return false;
    }
    usedArtworks.add(c.artworkKey);

    const nextFmtCount = (formatCounts.get(c.formatKey) || 0) + 1;
    if (
      typeof config.maxPerFormat === 'number' &&
      config.maxPerFormat > 0 &&
      nextFmtCount > config.maxPerFormat
    ) {
      return false;
    }
    formatCounts.set(c.formatKey, nextFmtCount);
    currentSum += c.unitPriceCents;
  }

  const slotsLeft = requiredCount - currentSelectionKeys.length;
  if (slotsLeft < 0) return false;
  if (currentSum > maxSum) return false;

  const minDistinct = Math.max(0, Math.floor(config.minDistinctFormats || 0));
  const currentDistinct = formatCounts.size;

  if (slotsLeft === 0) {
    return currentSum >= minSum && currentSum <= maxSum && currentDistinct >= minDistinct;
  }

  const remMin = Math.max(0, minSum - currentSum);
  const remMax = maxSum - currentSum;
  if (remMin > remMax) return false;

  const neededNewFormats = Math.max(0, minDistinct - currentDistinct);
  const maxPerFormat =
    typeof config.maxPerFormat === 'number' && config.maxPerFormat > 0
      ? Math.floor(config.maxPerFormat)
      : Infinity;

  // Remaining format caps check
  const remainingFormatCap = (formatKey: string): number => {
    if (!Number.isFinite(maxPerFormat)) return slotsLeft;
    return Math.max(0, maxPerFormat - (formatCounts.get(formatKey) || 0));
  };

  // Map new uncovered formats to dense indices 0..F-1
  const newFormatToIdx = new Map<string, number>();
  const finiteCapFormatToIdx = new Map<string, number>();

  const getNewFormatIdx = (formatKey: string): number => {
    if (neededNewFormats === 0 || formatCounts.has(formatKey)) return -1;
    let idx = newFormatToIdx.get(formatKey);
    if (idx === undefined) {
      idx = newFormatToIdx.size;
      newFormatToIdx.set(formatKey, idx);
    }
    return idx;
  };

  const getCapFormatIdx = (formatKey: string): number => {
    if (!Number.isFinite(maxPerFormat)) return -1;
    let idx = finiteCapFormatToIdx.get(formatKey);
    if (idx === undefined) {
      idx = finiteCapFormatToIdx.size;
      finiteCapFormatToIdx.set(formatKey, idx);
    }
    return idx;
  };

  // Build search items depending on duplicate design policy
  if (!config.allowDuplicateDesigns) {
    // At most 1 item per artwork group!
    const grouped = new Map<string, Map<string, SearchOption>>();
    for (const c of candidates) {
      if (usedArtworks.has(c.artworkKey)) continue;
      const avail = c.availableStock - (usedQtyByKey.get(c.variantKey) || 0);
      if (avail <= 0) continue;
      const fmtCap = remainingFormatCap(c.formatKey);
      if (fmtCap <= 0) continue;

      const fIdx = getNewFormatIdx(c.formatKey);
      const cIdx = getCapFormatIdx(c.formatKey);
      const dedupOptionKey = `${c.unitPriceCents}|${fIdx}|${cIdx}`;

      let optMap = grouped.get(c.artworkKey);
      if (!optMap) {
        optMap = new Map<string, SearchOption>();
        grouped.set(c.artworkKey, optMap);
      }
      if (!optMap.has(dedupOptionKey)) {
        optMap.set(dedupOptionKey, {
          unitPriceCents: c.unitPriceCents,
          formatIdx: fIdx,
          capFormatIdx: cIdx,
          maxCapForFormat: fmtCap,
        });
      }
    }

    if (grouped.size < slotsLeft) return false;

    const groups: ArtworkGroup[] = [];
    grouped.forEach((optMap, artworkKey) => {
      const options = Array.from(optMap.values());
      // Sort options within group: prioritize uncovered formats & middle target price for fast solution hit
      const targetAvg = (remMin + remMax) / (2 * slotsLeft);
      options.sort((a, b) => {
        const aNew = a.formatIdx >= 0 ? 1 : 0;
        const bNew = b.formatIdx >= 0 ? 1 : 0;
        if (aNew !== bNew && neededNewFormats > 0) return bNew - aNew;
        return Math.abs(a.unitPriceCents - targetAvg) - Math.abs(b.unitPriceCents - targetAvg);
      });
      let minP = Infinity;
      let maxP = -Infinity;
      for (const o of options) {
        if (o.unitPriceCents < minP) minP = o.unitPriceCents;
        if (o.unitPriceCents > maxP) maxP = o.unitPriceCents;
      }
      groups.push({ artworkKey, options, minPrice: minP, maxPrice: maxP });
    });

    // Order groups: groups offering rare/uncovered formats first when distinct formats still needed, then mid-price closest
    const targetAvg = (remMin + remMax) / (2 * slotsLeft);
    groups.sort((a, b) => {
      const aHasNew = a.options.some((o) => o.formatIdx >= 0) ? 1 : 0;
      const bHasNew = b.options.some((o) => o.formatIdx >= 0) ? 1 : 0;
      if (neededNewFormats > 0 && aHasNew !== bHasNew) return bHasNew - aHasNew;
      return Math.abs(a.minPrice - targetAvg) - Math.abs(b.minPrice - targetAvg);
    });

    // Precompute suffix bounds for fast exact pruning:
    // suffixMinPrices[i] = sorted ascending list of group.minPrice for groups[i..] (only first slotsLeft needed!)
    // suffixMaxPrices[i] = sorted descending list of group.maxPrice for groups[i..] (only first slotsLeft needed!)
    // suffixNewFormats[i] = bitmask/size of distinct uncovered formatIdx available in groups[i..]
    const G = groups.length;
    const suffixMinPrefixSums: number[][] = new Array(G + 1);
    const suffixMaxPrefixSums: number[][] = new Array(G + 1);
    const suffixDistinctNewCount: number[] = new Array(G + 1).fill(0);

    suffixMinPrefixSums[G] = [0];
    suffixMaxPrefixSums[G] = [0];
    const seenNewFormatsFromRight = new Set<number>();
    const minList: number[] = [];
    const maxList: number[] = [];

    for (let i = G - 1; i >= 0; i--) {
      const g = groups[i];
      // Insert g.minPrice into sorted minList (keep <= slotsLeft entries)
      let posMin = 0;
      while (posMin < minList.length && minList[posMin] < g.minPrice) posMin++;
      minList.splice(posMin, 0, g.minPrice);
      if (minList.length > slotsLeft) minList.pop();

      const minPref = [0];
      for (let k = 0; k < minList.length; k++) {
        minPref.push(minPref[k] + minList[k]);
      }
      suffixMinPrefixSums[i] = minPref;

      // Insert g.maxPrice into sorted descending maxList
      let posMax = 0;
      while (posMax < maxList.length && maxList[posMax] > g.maxPrice) posMax++;
      maxList.splice(posMax, 0, g.maxPrice);
      if (maxList.length > slotsLeft) maxList.pop();

      const maxPref = [0];
      for (let k = 0; k < maxList.length; k++) {
        maxPref.push(maxPref[k] + maxList[k]);
      }
      suffixMaxPrefixSums[i] = maxPref;

      for (const o of g.options) {
        if (o.formatIdx >= 0) seenNewFormatsFromRight.add(o.formatIdx);
      }
      suffixDistinctNewCount[i] = seenNewFormatsFromRight.size;
    }

    const totalNewFormatsCount = newFormatToIdx.size;
    if (totalNewFormatsCount < neededNewFormats) return false;
    if ((suffixMinPrefixSums[0][slotsLeft] ?? Infinity) > remMax) return false;
    if ((suffixMaxPrefixSums[0][slotsLeft] ?? -1) < remMin) return false;

    const failedStates = new Set<string>();
    const capUsed = new Array<number>(finiteCapFormatToIdx.size).fill(0);
    const chosenNewFormatSet = new Set<number>();

    const encodeFormatsState = (): string => {
      if (chosenNewFormatSet.size >= neededNewFormats) return 'OK';
      return Array.from(chosenNewFormatSet).sort((a, b) => a - b).join(',');
    };

    const encodeCapsState = (): string => {
      if (capUsed.length === 0) return '';
      return capUsed.join(',');
    };

    const dfs = (idx: number, picked: number, sum: number): boolean => {
      const rem = slotsLeft - picked;
      if (rem === 0) {
        return sum >= remMin && sum <= remMax && chosenNewFormatSet.size >= neededNewFormats;
      }
      if (G - idx < rem) return false;

      // Exact suffix lower/upper sum bounds
      const minAdd = suffixMinPrefixSums[idx][rem];
      if (sum + minAdd > remMax) return false;
      const maxAdd = suffixMaxPrefixSums[idx][rem];
      if (sum + maxAdd < remMin) return false;

      // Exact distinct format bound
      if (chosenNewFormatSet.size < neededNewFormats) {
        const maxReachableNew = Math.min(rem, suffixDistinctNewCount[idx]);
        if (chosenNewFormatSet.size + maxReachableNew < neededNewFormats) return false;
      }

      const memoKey = `${idx}|${picked}|${sum}|${encodeFormatsState()}|${encodeCapsState()}`;
      if (failedStates.has(memoKey)) return false;

      const group = groups[idx];

      // Option 1: pick one variant from this group
      for (const opt of group.options) {
        if (sum + opt.unitPriceCents > remMax) continue;
        if (opt.capFormatIdx >= 0 && capUsed[opt.capFormatIdx] >= opt.maxCapForFormat) continue;

        let addedNewFormat = false;
        if (opt.formatIdx >= 0 && !chosenNewFormatSet.has(opt.formatIdx)) {
          chosenNewFormatSet.add(opt.formatIdx);
          addedNewFormat = true;
        }
        if (opt.capFormatIdx >= 0) capUsed[opt.capFormatIdx] += 1;

        const found = dfs(idx + 1, picked + 1, sum + opt.unitPriceCents);

        if (opt.capFormatIdx >= 0) capUsed[opt.capFormatIdx] -= 1;
        if (addedNewFormat) chosenNewFormatSet.delete(opt.formatIdx);

        if (found) return true;
      }

      // Option 2: skip this group (only if enough groups remain)
      if (G - (idx + 1) >= rem) {
        if (dfs(idx + 1, picked, sum)) return true;
      }

      // Cap memo size as safeguard against pathological inputs
      if (failedStates.size < 120000) {
        failedStates.add(memoKey);
      }
      return false;
    };

    return dfs(0, 0, 0);
  }

  // allowDuplicateDesigns === true:
  // Collapse into equivalent (unitPriceCents, formatIdx, capFormatIdx) buckets summing available stock up to slotsLeft!
  interface MultiBucket extends SearchOption {
    maxUnits: number;
  }
  const bucketMap = new Map<string, MultiBucket>();
  let totalAvail = 0;

  for (const c of candidates) {
    const avail = c.availableStock - (usedQtyByKey.get(c.variantKey) || 0);
    if (avail <= 0) continue;
    const fmtCap = remainingFormatCap(c.formatKey);
    if (fmtCap <= 0) continue;

    const fIdx = getNewFormatIdx(c.formatKey);
    const cIdx = getCapFormatIdx(c.formatKey);
    const key = `${c.unitPriceCents}|${fIdx}|${cIdx}`;
    const existing = bucketMap.get(key);
    if (existing) {
      existing.maxUnits = Math.min(slotsLeft, fmtCap, existing.maxUnits + avail);
    } else {
      bucketMap.set(key, {
        unitPriceCents: c.unitPriceCents,
        formatIdx: fIdx,
        capFormatIdx: cIdx,
        maxCapForFormat: fmtCap,
        maxUnits: Math.min(slotsLeft, fmtCap, avail),
      });
    }
    totalAvail += avail;
  }

  if (totalAvail < slotsLeft) return false;

  const buckets = Array.from(bucketMap.values());
  const targetAvg = (remMin + remMax) / (2 * slotsLeft);
  buckets.sort((a, b) => {
    const aNew = a.formatIdx >= 0 ? 1 : 0;
    const bNew = b.formatIdx >= 0 ? 1 : 0;
    if (neededNewFormats > 0 && aNew !== bNew) return bNew - aNew;
    return Math.abs(a.unitPriceCents - targetAvg) - Math.abs(b.unitPriceCents - targetAvg);
  });

  // Precompute expanded bounds for remaining buckets i..B-1
  const B = buckets.length;
  const suffixCapUnits: number[] = new Array(B + 1).fill(0);
  const suffixMinSums: number[][] = new Array(B + 1);
  const suffixMaxSums: number[][] = new Array(B + 1);
  const suffixNewFmtCount: number[] = new Array(B + 1).fill(0);

  suffixMinSums[B] = [0];
  suffixMaxSums[B] = [0];
  const rightPricesAsc: number[] = [];
  const rightPricesDesc: number[] = [];
  const rightNewFmts = new Set<number>();

  for (let i = B - 1; i >= 0; i--) {
    const b = buckets[i];
    suffixCapUnits[i] = suffixCapUnits[i + 1] + b.maxUnits;
    for (let u = 0; u < b.maxUnits; u++) {
      let p1 = 0;
      while (p1 < rightPricesAsc.length && rightPricesAsc[p1] < b.unitPriceCents) p1++;
      rightPricesAsc.splice(p1, 0, b.unitPriceCents);
      if (rightPricesAsc.length > slotsLeft) rightPricesAsc.pop();

      let p2 = 0;
      while (p2 < rightPricesDesc.length && rightPricesDesc[p2] > b.unitPriceCents) p2++;
      rightPricesDesc.splice(p2, 0, b.unitPriceCents);
      if (rightPricesDesc.length > slotsLeft) rightPricesDesc.pop();
    }
    const minP = [0];
    for (let k = 0; k < rightPricesAsc.length; k++) minP.push(minP[k] + rightPricesAsc[k]);
    suffixMinSums[i] = minP;

    const maxP = [0];
    for (let k = 0; k < rightPricesDesc.length; k++) maxP.push(maxP[k] + rightPricesDesc[k]);
    suffixMaxSums[i] = maxP;

    if (b.formatIdx >= 0) rightNewFmts.add(b.formatIdx);
    suffixNewFmtCount[i] = rightNewFmts.size;
  }

  if (suffixCapUnits[0] < slotsLeft) return false;
  if (newFormatToIdx.size < neededNewFormats) return false;
  if ((suffixMinSums[0][slotsLeft] ?? Infinity) > remMax) return false;
  if ((suffixMaxSums[0][slotsLeft] ?? -1) < remMin) return false;

  const failedStates = new Set<string>();
  const capUsed = new Array<number>(finiteCapFormatToIdx.size).fill(0);
  const chosenNewFormatSet = new Set<number>();

  const dfsMulti = (idx: number, picked: number, sum: number): boolean => {
    const rem = slotsLeft - picked;
    if (rem === 0) {
      return sum >= remMin && sum <= remMax && chosenNewFormatSet.size >= neededNewFormats;
    }
    if (idx >= B || suffixCapUnits[idx] < rem) return false;

    const minAdd = suffixMinSums[idx][rem];
    if (minAdd === undefined || sum + minAdd > remMax) return false;
    const maxAdd = suffixMaxSums[idx][rem];
    if (maxAdd === undefined || sum + maxAdd < remMin) return false;

    if (chosenNewFormatSet.size < neededNewFormats) {
      const maxReachNew = Math.min(rem, suffixNewFmtCount[idx]);
      if (chosenNewFormatSet.size + maxReachNew < neededNewFormats) return false;
    }

    const fmtKey =
      chosenNewFormatSet.size >= neededNewFormats
        ? 'OK'
        : Array.from(chosenNewFormatSet).sort((a, b) => a - b).join(',');
    const capKey = capUsed.length > 0 ? capUsed.join(',') : '';
    const memoKey = `${idx}|${picked}|${sum}|${fmtKey}|${capKey}`;
    if (failedStates.has(memoKey)) return false;

    const b = buckets[idx];
    const fmtRemCap =
      b.capFormatIdx >= 0 ? Math.max(0, b.maxCapForFormat - capUsed[b.capFormatIdx]) : rem;
    const maxTake = Math.min(rem, b.maxUnits, fmtRemCap);

    // Try taking qty = 1..maxTake first (prefer 1 when distinct needed, or try q in descending/1..maxTake), then 0
    for (let q = maxTake; q >= 1; q--) {
      const addSum = q * b.unitPriceCents;
      if (sum + addSum > remMax) continue;

      let addedNew = false;
      if (b.formatIdx >= 0 && !chosenNewFormatSet.has(b.formatIdx)) {
        chosenNewFormatSet.add(b.formatIdx);
        addedNew = true;
      }
      if (b.capFormatIdx >= 0) capUsed[b.capFormatIdx] += q;

      const ok = dfsMulti(idx + 1, picked + q, sum + addSum);

      if (b.capFormatIdx >= 0) capUsed[b.capFormatIdx] -= q;
      if (addedNew) chosenNewFormatSet.delete(b.formatIdx);

      if (ok) return true;
    }

    if (suffixCapUnits[idx + 1] >= rem) {
      if (dfsMulti(idx + 1, picked, sum)) return true;
    }

    if (failedStates.size < 120000) {
      failedStates.add(memoKey);
    }
    return false;
  };

  return dfsMulti(0, 0, 0);
}

/**
 * Returns ONLY the candidate variants that:
 * 1) Still have remaining stock,
 * 2) Do not violate duplicate-drawing or maxPerFormat rules immediately, AND
 * 3) Mathematically allow AT LEAST ONE complete valid continuation up to requiredCount.
 */
export function filterCompatibleCandidates(
  candidates: BoxCandidateInternal[],
  currentSelectionKeys: string[],
  config: ShopBoxPublicConfig,
  privateConfig: Pick<ShopBoxPrivateConfig, 'minContentValueCents' | 'maxContentValueCents'>
): BoxCandidateInternal[] {
  const requiredCount = Math.max(1, Math.floor(config.requiredCount || 1));
  if (currentSelectionKeys.length >= requiredCount) return [];

  const candidateByKey = new Map<string, BoxCandidateInternal>();
  for (const c of candidates) {
    candidateByKey.set(c.variantKey, c);
  }

  const usedQtyByKey = new Map<string, number>();
  const usedArtworks = new Set<string>();
  const formatCounts = new Map<string, number>();

  for (const vKey of currentSelectionKeys) {
    const c = candidateByKey.get(vKey);
    if (!c) return [];
    usedQtyByKey.set(vKey, (usedQtyByKey.get(vKey) || 0) + 1);
    usedArtworks.add(c.artworkKey);
    formatCounts.set(c.formatKey, (formatCounts.get(c.formatKey) || 0) + 1);
  }

  const maxPerFormat =
    typeof config.maxPerFormat === 'number' && config.maxPerFormat > 0
      ? Math.floor(config.maxPerFormat)
      : Infinity;

  // Cache simulation outcome by equivalence signature (unitPriceCents, formatKey, artworkKey when duplicates disallowed)
  // because adding any two items with same artworkKey/unitPriceCents/formatKey yields identical feasibility!
  const simMemo = new Map<string, boolean>();
  const compatible: BoxCandidateInternal[] = [];

  for (const c of candidates) {
    const usedQty = usedQtyByKey.get(c.variantKey) || 0;
    if (c.availableStock - usedQty <= 0) continue;
    if (!config.allowDuplicateDesigns && usedArtworks.has(c.artworkKey)) continue;
    if ((formatCounts.get(c.formatKey) || 0) >= maxPerFormat) continue;

    // Wait: stock exhaustion if the same variant key is simulated again when allowDuplicateDesigns===true
    // If allowDuplicateDesigns is true, signature also cares if remaining stock becomes 0 for THIS variantKey
    const remAfterPick = c.availableStock - (usedQty + 1);
    const sig = config.allowDuplicateDesigns
      ? `${c.unitPriceCents}|${c.formatKey}|${remAfterPick > 0 ? 'hasStock' : 'empty:' + c.variantKey}`
      : `${c.unitPriceCents}|${c.formatKey}|${c.artworkKey}`;

    let ok = simMemo.get(sig);
    if (ok === undefined) {
      ok = canCompleteBox(candidates, [...currentSelectionKeys, c.variantKey], config, privateConfig);
      simMemo.set(sig, ok);
    }

    if (ok) {
      compatible.push(c);
    }
  }

  return compatible;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates a genuinely random, diverse valid composition for Surprise Mode,
 * respecting all constraints (count, internal min/max sum, distinct formats,
 * duplicate artwork rule, max per format, exclusions, and available stock).
 */
export function generateSurpriseBoxComposition(
  candidates: BoxCandidateInternal[],
  config: ShopBoxPublicConfig,
  privateConfig: Pick<ShopBoxPrivateConfig, 'minContentValueCents' | 'maxContentValueCents'>
): {
  success: boolean;
  items: BoxCandidateInternal[];
  totalWeightGrams: number;
  internalValueCents: number;
  error?: string;
} {
  const requiredCount = Math.max(1, Math.floor(config.requiredCount || 1));

  if (!canCompleteBox(candidates, [], config, privateConfig)) {
    return {
      success: false,
      items: [],
      totalWeightGrams: Math.max(0, Math.round(config.packagingWeightGrams || 0)),
      internalValueCents: 0,
      error: "Aucune combinaison valide n'est actuellement disponible pour ce coffret.",
    };
  }

  const candidateByKey = new Map<string, BoxCandidateInternal>();
  for (const c of candidates) candidateByKey.set(c.variantKey, c);

  const chosenKeys: string[] = [];

  for (let step = 0; step < requiredCount; step++) {
    const compatible = filterCompatibleCandidates(candidates, chosenKeys, config, privateConfig);
    if (compatible.length === 0) {
      return {
        success: false,
        items: [],
        totalWeightGrams: Math.max(0, Math.round(config.packagingWeightGrams || 0)),
        internalValueCents: 0,
        error: 'Impossible de finaliser le tirage surprise avec les stocks actuels.',
      };
    }

    // Two-stage unbiased selection: pick uniformly from distinct artwork/format buckets so drawings with multiple formats are not over-represented
    const artworkBuckets = new Map<string, BoxCandidateInternal[]>();
    for (const c of compatible) {
      const list = artworkBuckets.get(c.artworkKey) || [];
      list.push(c);
      artworkBuckets.set(c.artworkKey, list);
    }
    const shuffledArtKeys = shuffleArray(Array.from(artworkBuckets.keys()));
    const pickedBucket = artworkBuckets.get(shuffledArtKeys[0])!;
    const pickedCandidate = shuffleArray(pickedBucket)[0];
    chosenKeys.push(pickedCandidate.variantKey);
  }

  const items = chosenKeys.map((k) => candidateByKey.get(k)!).filter(Boolean);
  if (items.length !== requiredCount) {
    return {
      success: false,
      items: [],
      totalWeightGrams: Math.max(0, Math.round(config.packagingWeightGrams || 0)),
      internalValueCents: 0,
      error: 'Erreur de validation lors de la composition surprise.',
    };
  }

  const packagingWeightGrams = Math.max(0, Math.round(config.packagingWeightGrams || 0));
  const itemsWeightGrams = items.reduce((s, item) => s + Math.max(0, item.weightGrams || 0), 0);
  const internalValueCents = items.reduce((s, item) => s + item.unitPriceCents, 0);

  return {
    success: true,
    items,
    totalWeightGrams: itemsWeightGrams + packagingWeightGrams,
    internalValueCents,
  };
}

export function diagnoseBoxAvailability(
  allProducts: ShopProduct[],
  boxProduct: ShopProduct,
  config: ShopBoxPublicConfig,
  privateConfig: Pick<ShopBoxPrivateConfig, 'minContentValueCents' | 'maxContentValueCents'>,
  options?: {
    reservedCountsByVariantKey?: Map<string, number>;
    flashSales?: ShopFlashSale[];
    nowMs?: number;
  }
): BoxDiagnosticResult {
  const nowMs = options?.nowMs ?? Date.now();
  const reasons: string[] = [];

  if (typeof config.saleStartsAt === 'number' && config.saleStartsAt > 0 && nowMs < config.saleStartsAt) {
    reasons.push('La période de commercialisation n’a pas encore commencé.');
  }
  if (typeof config.saleEndsAt === 'number' && config.saleEndsAt > 0 && nowMs > config.saleEndsAt) {
    reasons.push('La date de fin de commercialisation est dépassée.');
  }
  if (typeof config.maxBoxStock === 'number' && config.maxBoxStock <= 0) {
    reasons.push('Le stock maximal de coffrets est épuisé.');
  }
  if (!config.allowSurpriseMode && !config.allowCustomMode) {
    reasons.push('Aucun mode de composition (Surprise ou Personnalisé) n’est activé.');
  }
  if (privateConfig.minContentValueCents > privateConfig.maxContentValueCents) {
    reasons.push('La valeur minimale interne dépasse la valeur maximale interne.');
  }

  const candidates = flattenEligibleBoxCandidates(allProducts, boxProduct, config, options);
  const distinctArtworks = new Set(candidates.map((c) => c.artworkKey));
  const distinctFormats = new Set(candidates.map((c) => c.formatKey));
  const totalAvailableUnits = candidates.reduce((s, c) => s + c.availableStock, 0);
  const requiredCount = Math.max(1, Math.floor(config.requiredCount || 1));

  // Min/Max possible sums across candidates
  const allPricesAsc = candidates
    .flatMap((c) =>
      Array.from({ length: Math.min(requiredCount, c.availableStock) }, () => c.unitPriceCents)
    )
    .sort((a, b) => a - b);
  const minPossibleSumCents =
    allPricesAsc.length >= requiredCount
      ? allPricesAsc.slice(0, requiredCount).reduce((a, b) => a + b, 0)
      : 0;
  const maxPossibleSumCents =
    allPricesAsc.length >= requiredCount
      ? allPricesAsc.slice(-requiredCount).reduce((a, b) => a + b, 0)
      : 0;

  if (candidates.length === 0) {
    reasons.push('Aucune création éligible en stock ne correspond aux filtres (collections / formats / exclusions).');
  } else {
    if (totalAvailableUnits < requiredCount) {
      reasons.push(`Stock total insuffisant (${totalAvailableUnits} unité(s) disponible(s) pour ${requiredCount} créations requises).`);
    }
    if (!config.allowDuplicateDesigns && distinctArtworks.size < requiredCount) {
      reasons.push(
        `Pas assez de dessins distincts disponibles (${distinctArtworks.size} dessin(s) en stock pour ${requiredCount} créations requises sans doublon).`
      );
    }
    if (distinctFormats.size < (config.minDistinctFormats || 0)) {
      reasons.push(
        `Pas assez de formats différents disponibles en stock (${distinctFormats.size} format(s) contre ${config.minDistinctFormats} minimum requis).`
      );
    }
  }

  const feasible =
    reasons.length === 0 && canCompleteBox(candidates, [], config, privateConfig);

  if (reasons.length === 0 && !feasible) {
    reasons.push(
      'Aucune combinaison ne permet de satisfaire simultanément la fourchette de valeur interne, la diversité de formats et les stocks disponibles.'
    );
  }

  return {
    available: feasible,
    reasons,
    publicReason:
      reasons.length === 0
        ? undefined
        : typeof config.maxBoxStock === 'number' && config.maxBoxStock <= 0
        ? 'Ce coffret est actuellement victime de son succès.'
        : typeof config.saleStartsAt === 'number' && config.saleStartsAt > 0 && nowMs < config.saleStartsAt
        ? 'Ce coffret sera bientôt disponible à la vente.'
        : typeof config.saleEndsAt === 'number' && config.saleEndsAt > 0 && nowMs > config.saleEndsAt
        ? 'La commercialisation de ce coffret est terminée.'
        : 'Ce coffret est momentanément indisponible avec le stock actuel de l’atelier.',
    eligibleCandidateCount: candidates.length,
    totalAvailableUnits,
    distinctArtworksCount: distinctArtworks.size,
    distinctFormatsCount: distinctFormats.size,
    minPossibleSumCents,
    maxPossibleSumCents,
  };
}

