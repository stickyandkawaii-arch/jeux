import {
  ShopProduct,
  ShopProductFormatDef,
  ShopProductVariant,
  ShopStoreSettings,
} from '../types';
import { isGiftCardProductId } from '../data/giftCardProduct';
import { isShopProductVisible } from '../data/defaultShopSettings';

export type ShopProductVariantMode = 'format' | 'illustration';

export interface ProductFormatMeta {
  formatKey: string;
  singular: string;
  plural: string;
  skuPrefix: string;
}

export interface CentralizedFormatCatalogItem {
  key: string;
  singular: string;
  plural: string;
  skuPrefix?: string;
  count: number;
  inStockCount: number;
  hasIllustrationCarrier: boolean;
  sourceProductIds: string[];
}

export interface UnifiedFormatOption {
  /** Stable identifier distinguishing own variants vs bidirectional linked variants */
  optionId: string;
  /** Canonical format key (e.g. 'autocollant', 'tatouage-temporaire', 'lingette') */
  formatKey: string;
  /** Singular format display label (e.g. 'Tatouage temporaire', 'Autocollant') */
  label: string;
  /** Plural format display label (e.g. 'Tatouages temporaires') */
  formatPlural: string;
  /** Actual owning product id (single source of truth for cart & stock) */
  sourceProductId: string;
  /** Actual owning variant id (single source of truth for cart & stock) */
  sourceVariantId: string;
  /** Actual owning product object */
  sourceProduct: ShopProduct;
  /** Actual underlying variant object (never duplicated) */
  variant: ShopProductVariant;
  /** True when exposed virtually on an illustration PDP via an illustration-mode product */
  isBidirectionalLink: boolean;
}

export function normalizeLookupText(val?: string | null): string {
  return String(val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[-_/+]+/g, ' ')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const INVARIANT_FRENCH_TOKENS = new Set([
  'pins',
  'souris',
  'tapis',
  'chassis',
  'colis',
  'vernis',
  'radis',
  'bis',
  'strass',
]);

function singularizeFrToken(word: string): string {
  if (!word) return '';
  if (INVARIANT_FRENCH_TOKENS.has(word)) return word;
  if (word.length > 3 && (word.endsWith('s') || word.endsWith('x'))) {
    return word.slice(0, -1);
  }
  return word;
}

/**
 * Canonical format key shared across catalog filters, PDP options, BV management,
 * and customizable box rules. Supports both built-in formats and arbitrary future formats.
 */
export function normalizeFormatKey(rawLabel?: string | null): string {
  const norm = normalizeLookupText(rawLabel);
  if (!norm) return 'autre';
  if (norm.includes('autocollant') || norm.includes('sticker')) return 'autocollant';
  if (norm.includes('marque page') || norm.includes('marquepage') || norm.includes('bookmark')) {
    return 'marque-page';
  }
  if (
    norm.includes('porte cle') ||
    norm.includes('portecle') ||
    norm.includes('porte clef') ||
    norm.includes('keychain')
  ) {
    return 'porte-cle';
  }
  if (
    norm === 'pins' ||
    norm === 'pin s' ||
    norm === 'pin' ||
    norm.startsWith('pins ') ||
    norm.startsWith('pin s ')
  ) {
    return 'pins';
  }
  if (norm.includes('tatouage') || norm.includes('tattoo')) return 'tatouage-temporaire';
  if (norm.includes('magnet')) return 'magnet';
  if (norm.includes('badge')) return 'badge';
  if (norm.includes('carte postale')) return 'carte-postale';

  return (
    norm
      .split(' ')
      .filter(Boolean)
      .map(singularizeFrToken)
      .join('-') || 'autre'
  );
}

export function canonicalFormatLabel(rawLabel?: string | null): string {
  const key = normalizeFormatKey(rawLabel);
  switch (key) {
    case 'autocollant':
      return 'Autocollant';
    case 'marque-page':
      return 'Marque-page';
    case 'porte-cle':
      return 'Porte-clé';
    case 'pins':
      return "Pin's";
    case 'tatouage-temporaire':
      return 'Tatouage temporaire';
    case 'magnet':
      return 'Magnet';
    case 'badge':
      return 'Badge';
    case 'carte-postale':
      return 'Carte postale';
    default: {
      const trimmed = String(rawLabel || '').trim();
      return trimmed || 'Création';
    }
  }
}

export function defaultPluralForFormat(singularLabel: string): string {
  const key = normalizeFormatKey(singularLabel);
  switch (key) {
    case 'autocollant':
      return 'Autocollants';
    case 'marque-page':
      return 'Marque-pages';
    case 'porte-cle':
      return 'Porte-clés';
    case 'pins':
      return "Pin's";
    case 'tatouage-temporaire':
      return 'Tatouages temporaires';
    case 'magnet':
      return 'Magnets';
    case 'badge':
      return 'Badges';
    case 'carte-postale':
      return 'Cartes postales';
    default: {
      const trimmed = singularLabel.trim();
      if (!trimmed) return 'Créations';
      const words = trimmed.split(/\s+/);
      if (words.length === 1) {
        const w = words[0];
        if (/[sx]$/i.test(w)) return w;
        return `${w}s`;
      }
      // Pluralize primary noun (first word if second is prepositional like "de souris")
      const lowerSecond = (words[1] || '').toLowerCase();
      if (['de', 'du', 'des', 'a', 'à', 'en', 'pour', 'sur'].includes(lowerSecond)) {
        const first = words[0];
        const firstPlural = /[sx]$/i.test(first) ? first : `${first}s`;
        return [firstPlural, ...words.slice(1)].join(' ');
      }
      return words
        .map((w) => {
          const low = w.toLowerCase();
          if (['de', 'du', 'des', 'et', 'a', 'à', 'en', 'pour', 'sur'].includes(low)) return w;
          return /[sx]$/i.test(w) ? w : `${w}s`;
        })
        .join(' ');
    }
  }
}

export function deriveSingularFromPlural(pluralLabel: string): string {
  const trimmed = String(pluralLabel || '').trim();
  if (!trimmed) return 'Création';
  const key = normalizeFormatKey(trimmed);
  const canonical = canonicalFormatLabel(key);
  if (canonical !== 'Création' && key !== trimmed.toLowerCase()) {
    // Only use canonical switch if it matched a known format
    if (
      [
        'autocollant',
        'marque-page',
        'porte-cle',
        'pins',
        'tatouage-temporaire',
        'magnet',
        'badge',
        'carte-postale',
      ].includes(key)
    ) {
      return canonical;
    }
  }
  const words = trimmed.split(/\s+/);
  let stopPluralizing = false;
  return words
    .map((word) => {
      const low = normalizeLookupText(word);
      if (['de', 'du', 'des', 'a', 'en', 'pour', 'sur'].includes(low)) {
        stopPluralizing = true;
        return word;
      }
      if (stopPluralizing) return word;
      if (INVARIANT_FRENCH_TOKENS.has(low)) return word;
      if (word.length > 3 && (word.endsWith('s') || word.endsWith('x'))) {
        return word.slice(0, -1);
      }
      return word;
    })
    .join(' ');
}

export function isTattooProduct(product?: Pick<ShopProduct, 'name' | 'slug'> | null): boolean {
  if (!product) return false;
  const hay = normalizeLookupText(`${product.name || ''} ${product.slug || ''}`);
  return /\btatouages?\b/.test(hay);
}

/**
 * Returns the effective variant mode for a product.
 * Falls back to 'illustration' automatically for legacy "Tatouages temporaires" products
 * that haven't explicitly stored variantMode yet, and 'format' for everything else.
 */
export function getEffectiveVariantMode(
  product?: Pick<ShopProduct, 'variantMode' | 'name' | 'slug'> | null
): ShopProductVariantMode {
  if (!product) return 'format';
  if (product.variantMode === 'illustration') return 'illustration';
  if (product.variantMode === 'format') return 'format';
  if (isTattooProduct(product)) return 'illustration';
  return 'format';
}

/**
 * Resolves singular, plural and SKU prefix metadata for any "Par illustration" product.
 * Preserves full backward compatibility with legacy "Tatouages temporaires" products while
 * remaining 100% generic for future illustration-mode products (Lingettes, Mugs, etc.).
 */
export function getIllustrationProductFormatMeta(
  product?: Pick<
    ShopProduct,
    'id' | 'name' | 'slug' | 'subCategory' | 'formatSingular' | 'formatPlural' | 'formatSkuPrefix' | 'variantMode'
  > | null,
  registeredFormats?: ShopProductFormatDef[]
): ProductFormatMeta {
  const fromRegistry =
    product?.id && Array.isArray(registeredFormats)
      ? registeredFormats.find((f) => f.sourceProductId === product.id)
      : undefined;

  const explicitSingular = (product?.formatSingular || fromRegistry?.singular || '').trim();
  const explicitPlural = (product?.formatPlural || fromRegistry?.plural || '').trim();
  const explicitPrefix = (product?.formatSkuPrefix || fromRegistry?.skuPrefix || '')
    .trim()
    .toUpperCase();

  if (explicitSingular || explicitPlural) {
    const singular = explicitSingular || deriveSingularFromPlural(explicitPlural);
    const plural = explicitPlural || defaultPluralForFormat(singular);
    return {
      formatKey: normalizeFormatKey(singular || plural),
      singular,
      plural,
      skuPrefix: explicitPrefix || (isTattooProduct(product) ? 'TAT' : ''),
    };
  }

  if (isTattooProduct(product)) {
    return {
      formatKey: 'tatouage-temporaire',
      singular: 'Tatouage temporaire',
      plural: 'Tatouages temporaires',
      skuPrefix: explicitPrefix || 'TAT',
    };
  }

  const fallbackPlural = (product?.subCategory || product?.name || 'Créations').trim();
  const fallbackSingular = deriveSingularFromPlural(fallbackPlural);
  return {
    formatKey: normalizeFormatKey(fallbackSingular || fallbackPlural),
    singular: fallbackSingular,
    plural: fallbackPlural,
    skuPrefix: explicitPrefix,
  };
}

const NON_ILLUSTRATION_KEYWORDS = [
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

/**
 * Returns true if a product is a special non-illustration product (gift card,
 * customizable box, subscription/Mail Club, calendar, coffret/box, illustration-mode carrier, or the product itself)
 * that must NOT be selectable as an illustration artwork.
 * Includes current collections, ancienne collections, and standard hors_collections items.
 */
export function isSpecialNonIllustrationProduct(
  candidate?: ShopProduct | null,
  excludeProductId?: string
): boolean {
  if (!candidate) return true;
  if (excludeProductId && candidate.id === excludeProductId) return true;
  if (candidate.isGiftCard || isGiftCardProductId(candidate.id)) return true;
  if (candidate.isCustomizableBox) return true;
  if (candidate.variantMode === 'illustration' || isTattooProduct(candidate)) return true;

  const hay = normalizeLookupText(
    `${candidate.name || ''} ${candidate.slug || ''} ${candidate.collectionName || ''} ${candidate.subCategory || ''}`
  );
  if (!hay) return true;

  for (const kw of NON_ILLUSTRATION_KEYWORDS) {
    if (hay.includes(kw)) return true;
  }

  return false;
}

export function getSelectableCatalogIllustrations(
  allProducts: ShopProduct[],
  excludeProductId?: string
): ShopProduct[] {
  const categoryOrder: Record<string, number> = {
    collections_actuelles: 0,
    anciennes_collections: 1,
    hors_collections: 2,
  };

  return (allProducts || [])
    .filter((p) => !isSpecialNonIllustrationProduct(p, excludeProductId))
    .sort((a, b) => {
      const catDiff = (categoryOrder[a.category] ?? 9) - (categoryOrder[b.category] ?? 9);
      if (catDiff !== 0) return catDiff;
      return (a.name || '').localeCompare(b.name || '', 'fr');
    });
}

export function buildCatalogProductMap(allProducts: ShopProduct[]): Map<string, ShopProduct> {
  const map = new Map<string, ShopProduct>();
  for (const p of allProducts || []) {
    if (p?.id) map.set(p.id, p);
  }
  return map;
}

/**
 * Resolves the display label of a variant.
 * When linkedProductId points to a catalog illustration, dynamically reads its current name
 * (falling back to variant.label if the origin product cannot be found).
 */
export function resolveVariantDisplayLabel(
  variant?: ShopProductVariant | null,
  _product?: ShopProduct | null,
  catalogMapOrProducts?: Map<string, ShopProduct> | ShopProduct[]
): string {
  if (!variant) return '';
  if (variant.linkedProductId) {
    const linked = Array.isArray(catalogMapOrProducts)
      ? catalogMapOrProducts.find((p) => p.id === variant.linkedProductId)
      : catalogMapOrProducts?.get(variant.linkedProductId);
    if (linked?.name && linked.name.trim()) {
      return linked.name.trim();
    }
  }
  return (variant.label || '').trim();
}

/**
 * Returns the origin illustration photo URL when a variant is linked to an illustration product.
 */
export function resolveVariantOriginImageUrl(
  variant?: ShopProductVariant | null,
  catalogMapOrProducts?: Map<string, ShopProduct> | ShopProduct[]
): string {
  if (!variant?.linkedProductId) return '';
  const linked = Array.isArray(catalogMapOrProducts)
    ? catalogMapOrProducts.find((p) => p.id === variant.linkedProductId)
    : catalogMapOrProducts?.get(variant.linkedProductId);
  return (linked?.imageUrl || '').trim();
}

/**
 * Resolves the effective image URL for a variant:
 * 1. Variant's own custom photo (e.g. specific tattoo photo)
 * 2. Linked origin illustration's main photo (default when no custom photo is uploaded)
 * 3. Parent product's main photo
 */
export function resolveVariantImageUrl(
  variant?: ShopProductVariant | null,
  product?: ShopProduct | null,
  catalogMapOrProducts?: Map<string, ShopProduct> | ShopProduct[]
): string {
  const customUrl = (variant?.imageUrl || '').trim();
  if (customUrl) return customUrl;
  const originUrl = resolveVariantOriginImageUrl(variant, catalogMapOrProducts);
  if (originUrl) return originUrl;
  return (product?.imageUrl || '').trim();
}

/**
 * Extracts the illustration design number from an illustration product's SKUs
 * (preserving leading zeros, e.g. STIG152 -> "152", MP008 -> "008").
 */
export function extractIllustrationDesignNumber(
  illustration?: Pick<ShopProduct, 'sku' | 'variants'> | null
): string | null {
  if (!illustration) return null;
  const candidates = [
    illustration.sku,
    ...(Array.isArray(illustration.variants) ? illustration.variants.map((v) => v.sku) : []),
  ]
    .map((s) => String(s || '').trim().toUpperCase())
    .filter(Boolean);

  for (const sku of candidates) {
    const m = sku.match(/^[A-Z]{1,10}[-_ ]?(\d{1,6}[A-Z]?)$/);
    if (m && m[1]) return m[1];
  }
  for (const sku of candidates) {
    const m = sku.match(/(\d{2,6})/);
    if (m && m[1]) return m[1];
  }
  return null;
}

/**
 * Generates a unique variant SKU from formatSkuPrefix + illustration design number
 * (preserving leading zeros and never colliding with any SKU in the catalog).
 */
export function generateAutoVariantSku(
  rawPrefix: string | undefined,
  illustration: Pick<ShopProduct, 'id' | 'sku' | 'variants'> | undefined | null,
  allProducts: ShopProduct[],
  extraVariantsInDraft: ShopProductVariant[] = [],
  excludeVariantId?: string
): string {
  const prefix = String(rawPrefix || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  if (!prefix || !illustration) return '';
  const designNumber = extractIllustrationDesignNumber(illustration);
  if (!designNumber) return '';

  const usedSkus = new Set<string>();
  for (const p of allProducts || []) {
    if (p.sku && p.sku.trim()) usedSkus.add(p.sku.trim().toUpperCase());
    for (const v of p.variants || []) {
      if (excludeVariantId && v.id === excludeVariantId) continue;
      if (v.sku && v.sku.trim()) usedSkus.add(v.sku.trim().toUpperCase());
    }
  }
  for (const v of extraVariantsInDraft || []) {
    if (excludeVariantId && v.id === excludeVariantId) continue;
    if (v.sku && v.sku.trim()) usedSkus.add(v.sku.trim().toUpperCase());
  }

  const base = `${prefix}${designNumber}`;
  if (!usedSkus.has(base)) return base;

  let suffix = 2;
  while (suffix < 500) {
    const candidate = `${base}-${suffix}`;
    if (!usedSkus.has(candidate)) return candidate;
    suffix++;
  }
  return base;
}

/**
 * Synchronizes variant.label with the linked illustration's name before persisting,
 * without touching any other fields (id, stock, price, sku, weight, imageUrl, promotion).
 */
export function syncIllustrationVariantLabels(
  variants: ShopProductVariant[],
  catalogMapOrProducts: Map<string, ShopProduct> | ShopProduct[]
): ShopProductVariant[] {
  return (variants || []).map((v) => {
    if (!v.linkedProductId) return v;
    const resolved = resolveVariantDisplayLabel(v, null, catalogMapOrProducts);
    if (!resolved || resolved === v.label) return v;
    return { ...v, label: resolved };
  });
}

/**
 * Single Source of Truth bidirectional format resolver.
 * Returns all selectable formats for a product:
 * - For 'illustration'-mode product M: returns M's own variants resolved to illustration names.
 * - For 'format'-mode product P: returns P's own variants PLUS virtual bidirectional pointers
 *   to every visible/linked 'illustration'-mode product M that has a variant with linkedProductId === P.id.
 *   Note: those virtual options point directly to (M.id, mv.id) — never duplicating variant state!
 */
export function getBidirectionalFormatOptionsForProduct(
  product: ShopProduct | null | undefined,
  allProducts: ShopProduct[],
  settings?: Pick<ShopStoreSettings, 'productFormats'> | null,
  options?: {
    includeUnpublished?: boolean;
    nowMs?: number;
  }
): UnifiedFormatOption[] {
  if (!product) return [];
  const nowMs = options?.nowMs ?? Date.now();
  const includeUnpublished = Boolean(options?.includeUnpublished);
  const catalogMap = buildCatalogProductMap(allProducts);
  const registeredFormats = settings?.productFormats || [];
  const mode = getEffectiveVariantMode(product);

  if (mode === 'illustration') {
    const meta = getIllustrationProductFormatMeta(product, registeredFormats);
    return (product.variants || []).map((v) => ({
      optionId: v.id,
      formatKey: meta.formatKey,
      label: resolveVariantDisplayLabel(v, product, catalogMap) || v.label || meta.singular,
      formatPlural: meta.plural,
      sourceProductId: product.id,
      sourceVariantId: v.id,
      sourceProduct: product,
      variant: v,
      isBidirectionalLink: false,
    }));
  }

  const out: UnifiedFormatOption[] = [];

  for (const v of product.variants || []) {
    const singular = canonicalFormatLabel(v.label);
    const fmtMeta = registeredFormats.find((f) => f.key === normalizeFormatKey(v.label));
    out.push({
      optionId: v.id,
      formatKey: normalizeFormatKey(v.label),
      label: singular,
      formatPlural: fmtMeta?.plural || defaultPluralForFormat(singular),
      sourceProductId: product.id,
      sourceVariantId: v.id,
      sourceProduct: product,
      variant: v,
      isBidirectionalLink: false,
    });
  }

  for (const candidate of allProducts || []) {
    if (!candidate || candidate.id === product.id) continue;
    if (getEffectiveVariantMode(candidate) !== 'illustration') continue;
    if (!includeUnpublished && !isShopProductVisible(candidate, nowMs)) continue;

    const meta = getIllustrationProductFormatMeta(candidate, registeredFormats);
    for (const mv of candidate.variants || []) {
      if (mv.linkedProductId === product.id) {
        out.push({
          optionId: `bi::${candidate.id}::${mv.id}`,
          formatKey: meta.formatKey,
          label: meta.singular,
          formatPlural: meta.plural,
          sourceProductId: candidate.id,
          sourceVariantId: mv.id,
          sourceProduct: candidate,
          variant: mv,
          isBidirectionalLink: true,
        });
      }
    }
  }

  return out;
}

const DEFAULT_FORMAT_SORT_ORDER = [
  'autocollant',
  'marque-page',
  'porte-cle',
  'pins',
  'tatouage-temporaire',
  'magnet',
  'badge',
  'carte-postale',
];

/**
 * Dynamically builds the complete registry of formats across the store with zero hardcoded lists.
 * Reads classic format-mode variants, illustration-mode products (using formatSingular/Plural/Prefix),
 * and optionally persisted settings.productFormats when includeEmptyRegistered is true.
 */
export function buildCentralizedFormatCatalog(
  allProducts: ShopProduct[],
  settings?: Pick<ShopStoreSettings, 'productFormats'> | null,
  options?: {
    onlyPublicActive?: boolean;
    includeEmptyRegistered?: boolean;
    nowMs?: number;
  }
): CentralizedFormatCatalogItem[] {
  const nowMs = options?.nowMs ?? Date.now();
  const onlyPublicActive = Boolean(options?.onlyPublicActive);
  const registeredFormats = settings?.productFormats || [];
  const map = new Map<
    string,
    {
      key: string;
      singular: string;
      plural: string;
      skuPrefix?: string;
      matchingProductIds: Set<string>;
      inStockProductIds: Set<string>;
      hasIllustrationCarrier: boolean;
      sourceProductIds: Set<string>;
    }
  >();

  const ensureEntry = (
    key: string,
    singular: string,
    plural: string,
    skuPrefix?: string
  ) => {
    let entry = map.get(key);
    if (!entry) {
      entry = {
        key,
        singular,
        plural,
        ...(skuPrefix ? { skuPrefix } : {}),
        matchingProductIds: new Set<string>(),
        inStockProductIds: new Set<string>(),
        hasIllustrationCarrier: false,
        sourceProductIds: new Set<string>(),
      };
      map.set(key, entry);
    } else {
      if (skuPrefix && !entry.skuPrefix) entry.skuPrefix = skuPrefix;
    }
    return entry;
  };

  for (const product of allProducts || []) {
    if (!product) continue;
    if (product.isGiftCard || isGiftCardProductId(product.id)) continue;
    if (product.isCustomizableBox) continue;
    if (onlyPublicActive && !isShopProductVisible(product, nowMs)) continue;

    const mode = getEffectiveVariantMode(product);
    if (mode === 'illustration') {
      const meta = getIllustrationProductFormatMeta(product, registeredFormats);
      const entry = ensureEntry(meta.formatKey, meta.singular, meta.plural, meta.skuPrefix);
      // Force latest explicit singular/plural if configured on illustration product
      entry.singular = meta.singular;
      entry.plural = meta.plural;
      if (meta.skuPrefix) entry.skuPrefix = meta.skuPrefix;
      entry.hasIllustrationCarrier = true;
      entry.sourceProductIds.add(product.id);
      entry.matchingProductIds.add(product.id);

      const variants = product.variants || [];
      if (variants.some((v) => Math.max(0, Number(v.stock ?? 0)) > 0)) {
        entry.inStockProductIds.add(product.id);
      }
      for (const v of variants) {
        if (v.linkedProductId) {
          entry.matchingProductIds.add(v.linkedProductId);
          if (Math.max(0, Number(v.stock ?? 0)) > 0) {
            entry.inStockProductIds.add(v.linkedProductId);
          }
        }
      }
      continue;
    }

    for (const v of product.variants || []) {
      const key = normalizeFormatKey(v.label);
      const reg = registeredFormats.find((f) => f.key === key);
      const singular = reg?.singular || canonicalFormatLabel(v.label);
      const plural = reg?.plural || defaultPluralForFormat(singular);
      const entry = ensureEntry(key, singular, plural, reg?.skuPrefix);
      entry.matchingProductIds.add(product.id);
      if (Math.max(0, Number(v.stock ?? 0)) > 0) {
        entry.inStockProductIds.add(product.id);
      }
    }
  }

  if (options?.includeEmptyRegistered) {
    for (const reg of registeredFormats) {
      if (!reg?.key) continue;
      const entry = ensureEntry(reg.key, reg.singular, reg.plural, reg.skuPrefix);
      if (reg.sourceProductId) entry.sourceProductIds.add(reg.sourceProductId);
    }
  }

  return Array.from(map.values())
    .map((e) => ({
      key: e.key,
      singular: e.singular,
      plural: e.plural,
      ...(e.skuPrefix ? { skuPrefix: e.skuPrefix } : {}),
      count: e.matchingProductIds.size,
      inStockCount: e.inStockProductIds.size,
      hasIllustrationCarrier: e.hasIllustrationCarrier,
      sourceProductIds: Array.from(e.sourceProductIds),
    }))
    .sort((a, b) => {
      const idxA = DEFAULT_FORMAT_SORT_ORDER.indexOf(a.key);
      const idxB = DEFAULT_FORMAT_SORT_ORDER.indexOf(b.key);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.plural.localeCompare(b.plural, 'fr');
    });
}

/**
 * Checks whether a product offers a given centralized format key
 * (either via its own format variants or via active bidirectional illustration linking).
 */
export function doesProductMatchFormatFilter(
  product: ShopProduct,
  formatKey: string,
  allProducts: ShopProduct[],
  settings?: Pick<ShopStoreSettings, 'productFormats'> | null,
  options?: {
    onlyPublicActive?: boolean;
    nowMs?: number;
  }
): boolean {
  if (!formatKey || formatKey === 'all') return true;
  const targetKey = normalizeFormatKey(formatKey);
  const mode = getEffectiveVariantMode(product);

  if (mode === 'illustration') {
    const meta = getIllustrationProductFormatMeta(product, settings?.productFormats);
    return meta.formatKey === targetKey;
  }

  const unified = getBidirectionalFormatOptionsForProduct(product, allProducts, settings, {
    includeUnpublished: !options?.onlyPublicActive,
    nowMs: options?.nowMs,
  });
  return unified.some((opt) => opt.formatKey === targetKey);
}

/**
 * Produces consistent cart / checkout / order / BV display naming for ANY item
 * regardless of whether the customer clicked on the illustration-mode fiche ("Tatouages temporaires")
 * or the classic illustration fiche ("Hazel la sorcière").
 */
export function formatUnifiedCartItemDisplay(
  product: ShopProduct | undefined | null,
  variant: ShopProductVariant | undefined | null,
  allProducts: ShopProduct[],
  settings?: Pick<ShopStoreSettings, 'productFormats'> | null
): {
  displayTitle: string;
  illustrationName: string;
  formatLabel: string;
  combinedLabel: string;
  sku: string;
  imageUrl: string;
} {
  if (!product) {
    return {
      displayTitle: 'Produit',
      illustrationName: 'Produit',
      formatLabel: '',
      combinedLabel: 'Produit',
      sku: (variant?.sku || '').trim(),
      imageUrl: (variant?.imageUrl || '').trim(),
    };
  }
  const catalogMap = buildCatalogProductMap(allProducts);
  const mode = getEffectiveVariantMode(product);

  if (mode === 'illustration' && variant) {
    const meta = getIllustrationProductFormatMeta(product, settings?.productFormats);
    const illustrationName =
      resolveVariantDisplayLabel(variant, product, catalogMap) ||
      variant.label ||
      product.name;
    const sku = (variant.sku || product.sku || '').trim();
    const imageUrl = resolveVariantImageUrl(variant, product, catalogMap);
    return {
      displayTitle: illustrationName,
      illustrationName,
      formatLabel: meta.singular,
      combinedLabel: `${illustrationName} — ${meta.singular}`,
      sku,
      imageUrl,
    };
  }

  const illustrationName = (product.name || '').trim();
  const formatLabel = variant ? canonicalFormatLabel(variant.label) : '';
  const sku = (variant?.sku || product.sku || '').trim();
  const imageUrl = variant
    ? resolveVariantImageUrl(variant, product, catalogMap)
    : (product.imageUrl || '').trim();

  return {
    displayTitle: illustrationName,
    illustrationName,
    formatLabel,
    combinedLabel: formatLabel ? `${illustrationName} — ${formatLabel}` : illustrationName,
    sku,
    imageUrl,
  };
}

/**
 * Computes updated settings.productFormats list when products change (saving/deleting an illustration-mode product).
 * Preserves existing registered IDs/timestamps while updating singular/plural/skuPrefix cleanly.
 */
export function syncProductFormatsRegistry(
  products: ShopProduct[],
  existingFormats: ShopProductFormatDef[] = [],
  nowMs: number = Date.now()
): ShopProductFormatDef[] {
  const bySourceId = new Map<string, ShopProductFormatDef>();
  const byKey = new Map<string, ShopProductFormatDef>();

  for (const f of existingFormats || []) {
    if (f?.sourceProductId) bySourceId.set(f.sourceProductId, f);
    if (f?.key) byKey.set(f.key, f);
  }

  const illustrationProducts = (products || []).filter(
    (p) => p && getEffectiveVariantMode(p) === 'illustration' && !p.isGiftCard && !p.isCustomizableBox
  );
  const activeIllustrationIds = new Set(illustrationProducts.map((p) => p.id));

  const nextByKey = new Map<string, ShopProductFormatDef>();

  // Keep manual/legacy formats that do NOT belong to a deleted illustration product
  for (const existing of existingFormats || []) {
    if (!existing?.key) continue;
    if (existing.sourceProductId && !activeIllustrationIds.has(existing.sourceProductId)) {
      continue;
    }
    nextByKey.set(existing.key, existing);
  }

  for (const prod of illustrationProducts) {
    const meta = getIllustrationProductFormatMeta(prod, existingFormats);
    const prev = bySourceId.get(prod.id) || byKey.get(meta.formatKey);

    // If an illustration-mode product's formatKey changed (e.g. renamed format), drop its stale entry
    if (prev && prev.sourceProductId === prod.id && prev.key !== meta.formatKey) {
      nextByKey.delete(prev.key);
    }

    nextByKey.set(meta.formatKey, {
      id: prev?.id || `fmt_${prod.id}`,
      key: meta.formatKey,
      singular: meta.singular,
      plural: meta.plural,
      ...(meta.skuPrefix ? { skuPrefix: meta.skuPrefix } : {}),
      sourceProductId: prod.id,
      createdAt: prev?.createdAt || prod.createdAt || nowMs,
      updatedAt: nowMs,
    });
  }

  return Array.from(nextByKey.values()).sort((a, b) => a.plural.localeCompare(b.plural, 'fr'));
}

/**
 * Non-destructive idempotent migration for existing "Tatouages temporaires" product(s).
 * Sets variantMode: 'illustration' when unset, while strictly preserving every existing variant,
 * id, stock, price, imageUrl, sku, weightGrams and promotion.
 */
export function migrateExistingTattooProducts(products: ShopProduct[]): {
  products: ShopProduct[];
  changedProductIds: string[];
} {
  const changedProductIds: string[] = [];
  const next = (products || []).map((p) => {
    if (isTattooProduct(p)) {
      const needsMode = !p.variantMode;
      const needsSingular = !p.formatSingular;
      const needsPlural = !p.formatPlural;
      const needsPrefix = !p.formatSkuPrefix;
      if (needsMode || needsSingular || needsPlural || needsPrefix) {
        changedProductIds.push(p.id);
        return {
          ...p,
          variantMode: (p.variantMode || 'illustration') as 'illustration',
          formatSingular: p.formatSingular || 'Tatouage temporaire',
          formatPlural: p.formatPlural || 'Tatouages temporaires',
          formatSkuPrefix: p.formatSkuPrefix || 'TAT',
        };
      }
    }
    return p;
  });
  return { products: next, changedProductIds };
}
