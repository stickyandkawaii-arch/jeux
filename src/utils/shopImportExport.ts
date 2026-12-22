import {
  HomeTagColor,
  ShopCollectionCategory,
  ShopOrder,
  ShopProduct,
  ShopProductPromotion,
  ShopProductSeo,
  ShopProductVariant,
  ShopRetractionException,
} from '../types';
import { ORDER_STATUS_META, slugifyProductName } from '../data/defaultShopSettings';
import { PRODUCT_NEW_WORKING_DAYS, addWorkingDaysMs } from './shopPricingEngine';

export interface ImportedProductDraft {
  name: string;
  description: string;
  priceCents: number;
  compareAtPriceCents?: number;
  imageUrl: string;
  galleryUrls?: string[];
  category: ShopCollectionCategory;
  stock: number;
  weightGrams?: number;
  sku?: string;
  variants?: ShopProductVariant[];
  sumupSourceUrl?: string;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = '';
  let inQuotes = false;
  // Detect delimiter (; or , or \t) from first line
  const firstLine = text.split(/\r?\n/)[0] || '';
  const semiCount = (firstLine.match(/;/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const delimiter =
    tabCount > semiCount && tabCount > commaCount
      ? '\t'
      : semiCount > commaCount
      ? ';'
      : ',';

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(current.trim());
      current = '';
    } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
      if (ch === '\r') i++;
      row.push(current.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      current = '';
    } else if (ch !== '\r') {
      current += ch;
    }
  }
  if (current.length > 0 || row.length > 0) {
    row.push(current.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }
  return rows;
}

function parsePriceToCents(raw: string): number {
  const str = String(raw || '').trim();
  if (!str) return 0;
  const clean = str.replace(/[^\d.,]/g, '').replace(',', '.');
  const val = parseFloat(clean);
  return Number.isFinite(val) && val >= 0 ? Math.round(val * 100) : 0;
}

function parseWeightToGrams(raw: string, headerName: string): number | undefined {
  const str = String(raw || '').trim();
  if (!str) return undefined;
  const clean = str.replace(/[^\d.,]/g, '').replace(',', '.');
  const val = parseFloat(clean);
  if (!Number.isFinite(val) || val <= 0) return undefined;
  if (headerName.includes('kg') || (val < 5 && str.includes('.'))) {
    return Math.max(1, Math.round(val * 1000));
  }
  return Math.max(1, Math.round(val));
}

function mapCategoryGuess(raw: string): ShopCollectionCategory {
  const low = (raw || '').toLowerCase();
  if (low.includes('ancien')) return 'anciennes_collections';
  if (low.includes('hors')) return 'hors_collections';
  return 'collections_actuelles';
}

export function parseSumupProductsCsv(csvText: string): ImportedProductDraft[] {
  const rows = parseCsvRows(csvText.replace(/^\uFEFF/, ''));
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) =>
    h
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
  );

  // 1. Product Name column (exclude variation/option/category/seo name columns)
  let nameIdx = headers.findIndex((h) =>
    ['item name', "nom de l'article", 'nom du produit', 'product name', 'nom', 'name', 'title', 'titre'].includes(h)
  );
  if (nameIdx < 0) {
    nameIdx = headers.findIndex(
      (h) =>
        (h.includes('nom') || h.includes('name') || h.includes('title') || h.includes('titre') || h.includes('item') || h.includes('produit')) &&
        !h.includes('variation') &&
        !h.includes('variant') &&
        !h.includes('option') &&
        !h.includes('cat') &&
        !h.includes('seo')
    );
  }
  if (nameIdx < 0) return [];

  // 2. Variation / Denomination label columns
  // SumUp CSV uses "Variations" and/or "Option 1", "Option 2", "Option 3", "Option 4"
  // while "Option set 1", "Option set 2" contain the option group name (e.g. "Format").
  const variationColIndices: number[] = [];
  const optionValueColIndices: number[] = [];
  headers.forEach((h, idx) => {
    if (idx === nameIdx) return;
    if (
      h === 'variations' ||
      h === 'variation' ||
      h === 'variantes' ||
      h === 'variante' ||
      h === 'variant' ||
      h === 'variants' ||
      h === 'variation name' ||
      h === 'variant name' ||
      h === 'nom de la variante' ||
      h.includes('denomination') ||
      h === 'format'
    ) {
      variationColIndices.push(idx);
    } else if (
      (/^option\s*\d+$/.test(h) ||
        /^option\s*\d+\s*value$/.test(h) ||
        /^valeur\s*(de\s*l'?)?option\s*\d+$/.test(h)) &&
      !h.includes('set') &&
      !h.includes('name') &&
      !h.includes('nom')
    ) {
      optionValueColIndices.push(idx);
    }
  });

  // 3. Price & Sale price columns
  let priceIdx = headers.findIndex((h) => ['price', 'prix', 'tarif', 'regular price', 'prix normal'].includes(h));
  if (priceIdx < 0) {
    priceIdx = headers.findIndex(
      (h) =>
        (h.includes('prix') || h.includes('price') || h.includes('tarif') || h.includes('montant')) &&
        !h.includes('sale') &&
        !h.includes('reduit') &&
        !h.includes('solde') &&
        !h.includes('promo') &&
        !h.includes('compare')
    );
  }
  const salePriceIdx = headers.findIndex(
    (h) =>
      h.includes('sale price') ||
      h.includes('prix reduit') ||
      h.includes('prix solde') ||
      h.includes('prix promo') ||
      h.includes('discount price')
  );

  // 4. Description, Category, SKU, Stock, Weight, Images
  let descIdx = headers.findIndex((h) => h === 'description' || h === 'details');
  if (descIdx < 0) {
    descIdx = headers.findIndex(
      (h) => (h.includes('desc') || h.includes('detail')) && !h.includes('seo') && !h.includes('meta')
    );
  }

  const catIdx = headers.findIndex((h) => h.includes('cat') || h.includes('collection'));

  // Avoid matching "Track inventory?" or "Low stock threshold" when looking for Quantity / Stock
  let stockIdx = headers.findIndex((h) => ['quantity', 'quantite', 'stock', 'qty'].includes(h));
  if (stockIdx < 0) {
    stockIdx = headers.findIndex(
      (h) =>
        (h.includes('quant') || h.includes('qty') || h.includes('stock')) &&
        !h.includes('track') &&
        !h.includes('suiv') &&
        !h.includes('low') &&
        !h.includes('seuil') &&
        !h.includes('threshold') &&
        !h.includes('alert')
    );
  }

  const imageColIndices: number[] = [];
  headers.forEach((h, idx) => {
    if (h.includes('image') || h.includes('photo') || h.startsWith('img')) {
      imageColIndices.push(idx);
    }
  });
  if (imageColIndices.length === 0) {
    const fallbackUrlIdx = headers.findIndex((h) => h.includes('url') && !h.includes('seo') && !h.includes('item'));
    if (fallbackUrlIdx >= 0) imageColIndices.push(fallbackUrlIdx);
  }

  const skuIdx = headers.findIndex((h) => h === 'sku' || h.includes('sku') || h === 'ref' || h === 'reference' || h === 'code article');
  const weightIdx = headers.findIndex((h) => h.includes('weight') || h.includes('poids'));

  const results: ImportedProductDraft[] = [];
  const draftByNameMap = new Map<string, ImportedProductDraft>();
  let currentDraft: ImportedProductDraft | null = null;

  const extractRowVariantLabel = (cols: string[]): string => {
    for (const idx of variationColIndices) {
      const val = (cols[idx] || '').trim();
      if (val) return val;
    }
    const optParts: string[] = [];
    for (const idx of optionValueColIndices) {
      const val = (cols[idx] || '').trim();
      if (val) optParts.push(val);
    }
    return optParts.join(' / ');
  };

  const extractRowImages = (cols: string[]): string[] => {
    const urls: string[] = [];
    for (const idx of imageColIndices) {
      const raw = (cols[idx] || '').trim();
      if (raw && /^https?:\/\//i.test(raw) && !urls.includes(raw)) {
        urls.push(raw);
      }
    }
    return urls;
  };

  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    const rawName = (cols[nameIdx] || '').trim();
    const variantLabel = extractRowVariantLabel(cols);

    const rawPriceCents = priceIdx >= 0 ? parsePriceToCents(cols[priceIdx] || '') : 0;
    const rawSaleCents = salePriceIdx >= 0 ? parsePriceToCents(cols[salePriceIdx] || '') : 0;
    const effectivePriceCents =
      rawSaleCents > 0 && (rawPriceCents === 0 || rawSaleCents < rawPriceCents)
        ? rawSaleCents
        : rawPriceCents;
    const compareAtPriceCents =
      rawSaleCents > 0 && rawPriceCents > rawSaleCents ? rawPriceCents : undefined;

    const description = descIdx >= 0 ? (cols[descIdx] || '').trim() : '';
    const rawCategory = catIdx >= 0 ? (cols[catIdx] || '').trim() : '';
    const rawStockStr = stockIdx >= 0 ? (cols[stockIdx] || '').trim() : '';
    const parsedStock = rawStockStr !== '' ? parseInt(rawStockStr, 10) : NaN;
    const stock = Number.isFinite(parsedStock) && parsedStock >= 0 ? parsedStock : 10;
    const rowImages = extractRowImages(cols);
    const sku = skuIdx >= 0 ? (cols[skuIdx] || '').trim() : '';
    const weightGrams =
      weightIdx >= 0 ? parseWeightToGrams(cols[weightIdx] || '', headers[weightIdx] || '') : undefined;

    // Case 1: Empty "Item name" -> Variant row belonging to currentDraft (standard SumUp CSV export)
    if (!rawName) {
      if (!currentDraft) continue;

      // Merge any additional gallery images from variant row
      if (rowImages.length > 0) {
        const existingGallery = currentDraft.galleryUrls || [];
        rowImages.forEach((u) => {
          if (!existingGallery.includes(u)) existingGallery.push(u);
        });
        currentDraft.galleryUrls = existingGallery;
        if (!currentDraft.imageUrl) {
          currentDraft.imageUrl = rowImages[0];
        }
      }

      if (variantLabel || effectivePriceCents > 0 || sku) {
        const variantsList = currentDraft.variants || [];
        const label = variantLabel || `Format ${variantsList.length + 1}`;
        const varId = `var_${variantsList.length + 1}_${slugifyProductName(label) || variantsList.length + 1}`;
        variantsList.push({
          id: varId,
          label,
          priceCents: effectivePriceCents,
          stock,
          ...(sku ? { sku } : {}),
          ...(weightGrams ? { weightGrams } : {}),
          ...(rowImages[0] ? { imageUrl: rowImages[0] } : {}),
        });
        currentDraft.variants = variantsList;
      }
      continue;
    }

    // Case 2: Non-empty "Item name"
    const normalizedKey = rawName.toLowerCase();
    const existingDraft = draftByNameMap.get(normalizedKey);

    if (existingDraft) {
      currentDraft = existingDraft;
      if (!existingDraft.description && description) {
        existingDraft.description = description;
      }
      if (rawCategory && existingDraft.category === 'collections_actuelles') {
        existingDraft.category = mapCategoryGuess(rawCategory);
      }
      if (rowImages.length > 0) {
        const existingGallery = existingDraft.galleryUrls || [];
        rowImages.forEach((u) => {
          if (!existingGallery.includes(u)) existingGallery.push(u);
        });
        existingDraft.galleryUrls = existingGallery;
        if (!existingDraft.imageUrl) {
          existingDraft.imageUrl = rowImages[0];
        }
      }
      if (variantLabel) {
        const variantsList = existingDraft.variants || [];
        const alreadyHasVariant = variantsList.some(
          (v) => v.label.toLowerCase() === variantLabel.toLowerCase()
        );
        if (!alreadyHasVariant) {
          const varId = `var_${variantsList.length + 1}_${slugifyProductName(variantLabel) || variantsList.length + 1}`;
          variantsList.push({
            id: varId,
            label: variantLabel,
            priceCents: effectivePriceCents || existingDraft.priceCents,
            stock,
            ...(sku ? { sku } : {}),
            ...(weightGrams ? { weightGrams } : {}),
            ...(rowImages[0] ? { imageUrl: rowImages[0] } : {}),
          });
          existingDraft.variants = variantsList;
        }
      } else if (existingDraft.priceCents === 0 && effectivePriceCents > 0) {
        existingDraft.priceCents = effectivePriceCents;
      }
      continue;
    }

    // New parent product row
    const category = rawCategory ? mapCategoryGuess(rawCategory) : 'collections_actuelles';
    const initialVariants: ShopProductVariant[] = [];
    if (variantLabel) {
      initialVariants.push({
        id: `var_1_${slugifyProductName(variantLabel) || '1'}`,
        label: variantLabel,
        priceCents: effectivePriceCents,
        stock,
        ...(sku ? { sku } : {}),
        ...(weightGrams ? { weightGrams } : {}),
        ...(rowImages[0] ? { imageUrl: rowImages[0] } : {}),
      });
    }

    const newDraft: ImportedProductDraft = {
      name: rawName,
      description,
      priceCents: effectivePriceCents,
      ...(compareAtPriceCents ? { compareAtPriceCents } : {}),
      imageUrl: rowImages[0] || '',
      galleryUrls: rowImages,
      category,
      stock,
      ...(weightGrams ? { weightGrams } : {}),
      ...(sku && !variantLabel ? { sku } : {}),
      variants: initialVariants,
    };

    results.push(newDraft);
    draftByNameMap.set(normalizedKey, newDraft);
    currentDraft = newDraft;
  }

  // Finalize each product: resolve base priceCents and total stock from variants when present
  for (const draft of results) {
    const vars = Array.isArray(draft.variants) ? draft.variants : [];
    if (vars.length > 0) {
      const positivePrices = vars.map((v) => v.priceCents).filter((p) => p > 0);
      if (draft.priceCents <= 0 && positivePrices.length > 0) {
        draft.priceCents = Math.min(...positivePrices);
      }
      draft.stock = vars.reduce((sum, v) => sum + Math.max(0, Math.round(v.stock || 0)), 0);
      if (!draft.imageUrl) {
        const firstVarImg = vars.find((v) => v.imageUrl)?.imageUrl;
        if (firstVarImg) draft.imageUrl = firstVarImg;
      }
    }
  }

  return results;
}

export function buildShopProductFromDraft(draft: ImportedProductDraft, usedIds?: Set<string>): ShopProduct {
  const now = Date.now();
  const baseSlug = slugifyProductName(draft.name) || `produit-${now}`;
  let slug = baseSlug;
  let id = `prod_${baseSlug}`;
  if (usedIds) {
    let suffix = 2;
    while (usedIds.has(id)) {
      slug = `${baseSlug}-${suffix}`;
      id = `prod_${slug}`;
      suffix++;
    }
    usedIds.add(id);
  }

  const variants = Array.isArray(draft.variants) ? draft.variants : [];
  const positiveVarPrices = variants.map((v) => v.priceCents).filter((p) => p > 0);
  const resolvedPriceCents =
    draft.priceCents > 0
      ? draft.priceCents
      : positiveVarPrices.length > 0
      ? Math.min(...positiveVarPrices)
      : 0;
  const resolvedStock =
    variants.length > 0
      ? variants.reduce((sum, v) => sum + Math.max(0, Math.round(v.stock || 0)), 0)
      : Math.max(0, Math.round(draft.stock));
  const gallery =
    Array.isArray(draft.galleryUrls) && draft.galleryUrls.length > 0
      ? draft.galleryUrls
      : draft.imageUrl
      ? [draft.imageUrl]
      : [];

  return {
    id,
    slug,
    ...(draft.sku ? { sku: draft.sku } : {}),
    name: draft.name.trim(),
    shortDescription: '',
    description: draft.description.trim() || draft.name.trim(),
    category: draft.category,
    isNew: draft.category === 'collections_actuelles',
    ...(draft.category === 'collections_actuelles'
      ? { newUntil: addWorkingDaysMs(now, PRODUCT_NEW_WORKING_DAYS) }
      : {}),
    featured: false,
    status: 'active',
    priceCents: Math.max(0, resolvedPriceCents),
    ...(draft.compareAtPriceCents ? { compareAtPriceCents: draft.compareAtPriceCents } : {}),
    tagColor: 'rose',
    imageUrl: draft.imageUrl || gallery[0] || '',
    galleryUrls: gallery,
    weightGrams: draft.weightGrams || 40,
    stock: resolvedStock,
    lowStockThreshold: 3,
    variants,
    ...(draft.sumupSourceUrl ? { sumupSourceUrl: draft.sumupSourceUrl } : {}),
    createdAt: now,
    updatedAt: now,
  };
}

export function exportOrdersToCsv(orders: ShopOrder[]): string {
  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const headers = [
    'Numero commande',
    'Date',
    'Statut paiement',
    'Statut preparation',
    'Client',
    'Email',
    'Telephone',
    'Adresse',
    'Code postal',
    'Ville',
    'Pays',
    'Articles',
    'Sous-total (EUR)',
    'Remise (EUR)',
    'Code promo',
    'Frais de port (EUR)',
    'Mode livraison',
    'Total (EUR)',
    'Numero suivi',
    'Ref SumUp Checkout',
    'Ref SumUp Transaction',
  ];
  const rows = orders.map((o) => [
    o.orderNumber,
    new Date(o.createdAt).toLocaleString('fr-FR'),
    o.paymentStatus,
    ORDER_STATUS_META[o.fulfillmentStatus]?.label || o.fulfillmentStatus,
    o.customer.fullName,
    o.customer.email,
    o.customer.phone || '',
    `${o.customer.addressLine1}${o.customer.addressLine2 ? ` ${o.customer.addressLine2}` : ''}`,
    o.customer.postalCode,
    o.customer.city,
    o.customer.countryCode,
    (o.items || [])
      .map((it) => `${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ''} x${it.quantity}`)
      .join(' | '),
    (o.subtotalCents / 100).toFixed(2),
    (o.discountCents / 100).toFixed(2),
    o.promoCode || '',
    (o.shippingCents / 100).toFixed(2),
    o.shippingLabel,
    (o.totalCents / 100).toFixed(2),
    o.trackingNumber || '',
    o.sumupCheckoutId || '',
    o.sumupTransactionCode || o.sumupTransactionId || '',
  ]);
  return '\uFEFF' + [headers.map(esc).join(';'), ...rows.map((r) => r.map(esc).join(';'))].join('\n');
}

export function resolveSumupCategory(rawCategory: string): ShopCollectionCategory {
  const low = (rawCategory || '').toLowerCase();
  if (low.includes('ancien')) return 'anciennes_collections';
  if (low.includes('hors')) return 'hors_collections';
  return 'collections_actuelles';
}

const VALID_CATEGORIES: ShopCollectionCategory[] = [
  'collections_actuelles',
  'anciennes_collections',
  'hors_collections',
];
const VALID_STATUSES: Array<ShopProduct['status']> = ['active', 'draft', 'archived'];
const VALID_TAG_COLORS: HomeTagColor[] = ['emerald', 'rose', 'teal', 'amber'];
const VALID_RETRACTION_REASONS = [
  'personalized',
  'sealed_hygiene',
  'digital_immediate',
  'perishable',
  'other',
] as const;

function parseOptionalTimestampValue(raw: unknown): number | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === '') return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : null;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    if (Number.isFinite(num) && num > 0) return Math.round(num);
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

function parseOptionalCentsValue(
  obj: Record<string, any>,
  centsKey: string,
  eurKey: string,
  fallback: number | undefined
): number | undefined {
  if (eurKey in obj && obj[eurKey] !== null && obj[eurKey] !== undefined && obj[eurKey] !== '') {
    return parsePriceToCents(String(obj[eurKey]));
  }
  if (centsKey in obj) {
    const raw = obj[centsKey];
    if (raw === null || raw === '') return 0;
    const num = typeof raw === 'number' ? raw : Number(String(raw).replace(',', '.'));
    if (Number.isFinite(num) && num >= 0) return Math.round(num);
    return 0;
  }
  return fallback;
}

function parsePromotionValue(
  raw: unknown,
  existingPromo?: ShopProductPromotion
): ShopProductPromotion | undefined {
  if (raw === undefined) return existingPromo;
  if (raw === null) {
    return existingPromo ? { active: false, type: 'percent', value: 0 } : undefined;
  }
  if (typeof raw !== 'object') return existingPromo;
  const obj = raw as Record<string, any>;
  const type: 'percent' | 'fixed_price' = obj.type === 'fixed_price' ? 'fixed_price' : 'percent';
  let value = 0;
  if (type === 'fixed_price' && obj.price !== undefined && obj.price !== null && obj.price !== '') {
    value = parsePriceToCents(String(obj.price));
  } else if (typeof obj.value === 'number' && Number.isFinite(obj.value) && obj.value >= 0) {
    value = Math.round(obj.value);
  } else if (typeof obj.value === 'string' && obj.value.trim()) {
    const num = Number(obj.value.replace(',', '.'));
    if (Number.isFinite(num) && num >= 0) value = Math.round(num);
  }

  const startAt = parseOptionalTimestampValue(obj.startAt);
  const endAt = parseOptionalTimestampValue(obj.endAt);
  const cancelledAt = parseOptionalTimestampValue(obj.cancelledAt);
  const refPrice =
    typeof obj.referencePriceCents === 'number' && Number.isFinite(obj.referencePriceCents) && obj.referencePriceCents > 0
      ? Math.round(obj.referencePriceCents)
      : undefined;

  const promo: ShopProductPromotion = {
    active: Boolean(obj.active),
    type,
    value,
    ...(typeof startAt === 'number' ? { startAt } : {}),
    ...(typeof endAt === 'number' ? { endAt } : {}),
    ...(typeof cancelledAt === 'number' ? { cancelledAt } : {}),
    ...(refPrice !== undefined ? { referencePriceCents: refPrice } : {}),
  };
  return promo;
}

function parseRetractionExceptionValue(
  raw: unknown,
  existingVal?: ShopRetractionException
): ShopRetractionException | undefined {
  if (raw === undefined) return existingVal;
  if (raw === null) return { isExcluded: false, reason: 'other', customNotice: '' };
  if (typeof raw === 'boolean') {
    return { isExcluded: raw, reason: 'other', customNotice: '' };
  }
  if (typeof raw === 'object') {
    const obj = raw as Record<string, any>;
    const reason = VALID_RETRACTION_REASONS.includes(obj.reason) ? obj.reason : 'other';
    return {
      isExcluded: Boolean(obj.isExcluded),
      reason,
      customNotice: typeof obj.customNotice === 'string' ? obj.customNotice.trim() : '',
    };
  }
  return existingVal;
}

/**
 * Exports all editable product fields to JSON while excluding all image data
 * (product images, gallery images/alts, thumbnailCrop, needsNewPhoto, variant images).
 */
export function exportProductsToJson(products: ShopProduct[]): string {
  const cleanList = products.map((p) => {
    const cleanVariants = Array.isArray(p.variants)
      ? p.variants.map((v) => ({
          id: v.id,
          label: v.label,
          linkedProductId: v.linkedProductId || null,
          priceCents: typeof v.priceCents === 'number' ? v.priceCents : p.priceCents,
          stock: typeof v.stock === 'number' ? v.stock : 0,
          sku: v.sku || '',
          weightGrams: typeof v.weightGrams === 'number' ? v.weightGrams : null,
          promotion: v.promotion ?? null,
          promoActive: Boolean(v.promoActive),
          promoPriceCents:
            typeof v.promoPriceCents === 'number' && v.promoPriceCents > 0 ? v.promoPriceCents : null,
          promoStartsAt:
            typeof v.promoStartsAt === 'number' && v.promoStartsAt > 0 ? v.promoStartsAt : null,
          promoEndsAt:
            typeof v.promoEndsAt === 'number' && v.promoEndsAt > 0 ? v.promoEndsAt : null,
        }))
      : [];

    const cleanSeo = {
      primaryKeyword: p.seo?.primaryKeyword || '',
      focusKeyword: p.seo?.focusKeyword || '',
      secondaryKeywords: Array.isArray(p.seo?.secondaryKeywords) ? p.seo!.secondaryKeywords : [],
      seoTitle: p.seo?.seoTitle || '',
      metaDescription: p.seo?.metaDescription || '',
      canonicalUrl: p.seo?.canonicalUrl || '',
      noIndex: Boolean(p.seo?.noIndex),
      previousSlugs: Array.isArray(p.seo?.previousSlugs) ? p.seo!.previousSlugs : [],
    };

    const rawRetraction = p.retractionException;
    const cleanRetraction =
      rawRetraction && typeof rawRetraction === 'object'
        ? {
            isExcluded: Boolean(rawRetraction.isExcluded),
            reason: rawRetraction.reason || 'other',
            customNotice: rawRetraction.customNotice || '',
          }
        : {
            isExcluded: Boolean(rawRetraction),
            reason: 'other',
            customNotice: '',
          };

    return {
      id: p.id,
      slug: p.slug,
      sku: p.sku || '',
      name: p.name,
      collectionName: p.collectionName || p.subCategory || '',
      shortDescription: p.shortDescription || '',
      description: p.description || '',
      category: p.category,
      status: p.status || 'active',
      priceCents: p.priceCents,
      compareAtPriceCents:
        typeof p.compareAtPriceCents === 'number' && p.compareAtPriceCents > 0
          ? p.compareAtPriceCents
          : null,
      stock: p.stock,
      lowStockThreshold: typeof p.lowStockThreshold === 'number' ? p.lowStockThreshold : 3,
      weightGrams: typeof p.weightGrams === 'number' ? p.weightGrams : 40,
      isNew: Boolean(p.isNew),
      newUntil: typeof p.newUntil === 'number' && p.newUntil > 0 ? p.newUntil : null,
      newUntilAt: typeof p.newUntilAt === 'number' && p.newUntilAt > 0 ? p.newUntilAt : null,
      featured: Boolean(p.featured),
      tagColor: p.tagColor || 'rose',
      badgeLabel: p.badgeLabel || '',
      isGiftCard: Boolean(p.isGiftCard),
      promotion: p.promotion ?? null,
      promoActive: Boolean(p.promoActive),
      promoMode: p.promoMode ?? null,
      promoPercent:
        typeof p.promoPercent === 'number' && p.promoPercent > 0 ? p.promoPercent : null,
      promoPriceCents:
        typeof p.promoPriceCents === 'number' && p.promoPriceCents > 0 ? p.promoPriceCents : null,
      promoStartsAt:
        typeof p.promoStartsAt === 'number' && p.promoStartsAt > 0 ? p.promoStartsAt : null,
      promoEndsAt:
        typeof p.promoEndsAt === 'number' && p.promoEndsAt > 0 ? p.promoEndsAt : null,
      variantMode: p.variantMode === 'illustration' ? 'illustration' : 'format',
      ...(p.formatSingular ? { formatSingular: p.formatSingular } : {}),
      ...(p.formatPlural ? { formatPlural: p.formatPlural } : {}),
      ...(p.formatSkuPrefix ? { formatSkuPrefix: p.formatSkuPrefix } : {}),
      ...(p.isCustomizableBox ? { isCustomizableBox: true } : {}),
      ...(p.isCustomizableBox && p.boxConfig ? { boxConfig: p.boxConfig } : {}),
      variants: cleanVariants,
      seo: cleanSeo,
      retractionException: cleanRetraction,
      sumupSourceUrl: p.sumupSourceUrl || '',
      previousSlugs: Array.isArray(p.previousSlugs) ? p.previousSlugs : [],
    };
  });

  return JSON.stringify(cleanList, null, 2);
}

/**
 * Parses a products JSON payload and merges every non-image field into matching existing
 * products (or creates new products without images). Existing product & variant images,
 * gallery items, thumbnailCrop and needsNewPhoto are strictly preserved and never overwritten.
 * Returns only the products present in the JSON payload so untouched catalog items are not rewritten.
 */
export function parseAndMergeProductsJson(
  jsonText: string,
  existingProducts: ShopProduct[]
): ShopProduct[] {
  let parsed: any;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err: any) {
    throw new Error(
      `Syntaxe JSON invalide : ${err?.message || 'vérifiez les virgules, guillemets et accolades.'}`
    );
  }

  const rawItems: any[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray(parsed.products)
    ? parsed.products
    : parsed && typeof parsed === 'object'
    ? [parsed]
    : [];

  if (rawItems.length === 0) {
    throw new Error('Aucun produit trouvé dans le JSON (attendu un tableau de produits).');
  }

  const byId = new Map<string, ShopProduct>();
  const bySlug = new Map<string, ShopProduct>();
  const usedIds = new Set<string>();
  existingProducts.forEach((p) => {
    byId.set(p.id, p);
    usedIds.add(p.id);
    if (p.slug) bySlug.set(p.slug.toLowerCase(), p);
  });

  const now = Date.now();
  const resultById = new Map<string, ShopProduct>();

  rawItems.forEach((rawItem: any, index: number) => {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      throw new Error(`Entrée #${index + 1} invalide : chaque produit doit être un objet JSON.`);
    }

    const item = rawItem as Record<string, any>;
    const rawId = typeof item.id === 'string' ? item.id.trim() : '';
    const rawSlug = typeof item.slug === 'string' ? item.slug.trim() : '';

    const existing =
      (rawId ? byId.get(rawId) : undefined) ||
      (rawSlug ? bySlug.get(rawSlug.toLowerCase()) : undefined);

    const resolvedName =
      typeof item.name === 'string' && item.name.trim()
        ? item.name.trim()
        : existing?.name || '';

    if (!resolvedName) {
      throw new Error(`Produit #${index + 1} : le champ "name" est obligatoire.`);
    }

    let resolvedId = existing?.id || rawId;
    if (!resolvedId) {
      const baseSlug = slugifyProductName(resolvedName) || `produit-${now}-${index + 1}`;
      resolvedId = `prod_${baseSlug}`;
      let suffix = 2;
      while (usedIds.has(resolvedId)) {
        resolvedId = `prod_${baseSlug}-${suffix}`;
        suffix++;
      }
    }
    usedIds.add(resolvedId);

    const resolvedSlug =
      'slug' in item && typeof item.slug === 'string' && item.slug.trim()
        ? slugifyProductName(item.slug.trim()) || item.slug.trim()
        : existing?.slug || slugifyProductName(resolvedName) || `produit-${now}`;

    const resolvedCategory: ShopCollectionCategory =
      'category' in item && typeof item.category === 'string' && item.category.trim()
        ? VALID_CATEGORIES.includes(item.category.trim() as ShopCollectionCategory)
          ? (item.category.trim() as ShopCollectionCategory)
          : resolveSumupCategory(item.category.trim())
        : existing?.category || 'collections_actuelles';

    const resolvedStatus: ShopProduct['status'] =
      'status' in item && VALID_STATUSES.includes(item.status)
        ? item.status
        : existing?.status || 'active';

    const resolvedTagColor: HomeTagColor =
      'tagColor' in item && VALID_TAG_COLORS.includes(item.tagColor)
        ? item.tagColor
        : existing?.tagColor || 'rose';

    const resolvedPriceCents =
      parseOptionalCentsValue(item, 'priceCents', 'price', existing?.priceCents ?? 0) ?? 0;

    const resolvedCompareAt = parseOptionalCentsValue(
      item,
      'compareAtPriceCents',
      'compareAtPrice',
      existing?.compareAtPriceCents
    );

    const resolvedPromoPriceCents = parseOptionalCentsValue(
      item,
      'promoPriceCents',
      'promoPrice',
      existing?.promoPriceCents
    );

    const resolvedPromoPercent =
      'promoPercent' in item
        ? item.promoPercent === null || item.promoPercent === ''
          ? 0
          : Math.min(95, Math.max(0, Math.round(Number(item.promoPercent) || 0)))
        : existing?.promoPercent;

    const resolvedPromoMode: ShopProduct['promoMode'] =
      'promoMode' in item
        ? item.promoMode === 'percent' || item.promoMode === 'fixed' || item.promoMode === 'fixed_price'
          ? (item.promoMode as ShopProduct['promoMode'])
          : undefined
        : existing?.promoMode;

    const parsedNewUntil = parseOptionalTimestampValue(item.newUntil);
    const resolvedNewUntil =
      'newUntil' in item ? (parsedNewUntil === null ? 0 : parsedNewUntil) : existing?.newUntil;

    const parsedNewUntilAt = parseOptionalTimestampValue(item.newUntilAt);
    const resolvedNewUntilAt =
      'newUntilAt' in item
        ? parsedNewUntilAt === null
          ? 0
          : parsedNewUntilAt
        : existing?.newUntilAt;

    const parsedPromoStartsAt = parseOptionalTimestampValue(item.promoStartsAt);
    const resolvedPromoStartsAt =
      'promoStartsAt' in item
        ? parsedPromoStartsAt === null
          ? 0
          : parsedPromoStartsAt
        : existing?.promoStartsAt;

    const parsedPromoEndsAt = parseOptionalTimestampValue(item.promoEndsAt);
    const resolvedPromoEndsAt =
      'promoEndsAt' in item
        ? parsedPromoEndsAt === null
          ? 0
          : parsedPromoEndsAt
        : existing?.promoEndsAt;

    const resolvedPromotion = parsePromotionValue(item.promotion, existing?.promotion);

    // Merge variants while strictly preserving existing variant images (imageUrl, imageAlt)
    let resolvedVariants: ShopProductVariant[] = Array.isArray(existing?.variants)
      ? existing!.variants
      : [];

    if ('variants' in item) {
      if (!Array.isArray(item.variants)) {
        throw new Error(`Produit "${resolvedName}" : le champ "variants" doit être un tableau.`);
      }
      const existingVars = Array.isArray(existing?.variants) ? existing!.variants : [];
      resolvedVariants = item.variants.map((rawVar: any, vIdx: number) => {
        if (!rawVar || typeof rawVar !== 'object') {
          throw new Error(
            `Produit "${resolvedName}" : la variante #${vIdx + 1} doit être un objet JSON.`
          );
        }
        const vObj = rawVar as Record<string, any>;
        const rawVarId = typeof vObj.id === 'string' ? vObj.id.trim() : '';
        const rawVarLabel = typeof vObj.label === 'string' ? vObj.label.trim() : '';
        const rawLinkedId =
          typeof vObj.linkedProductId === 'string' ? vObj.linkedProductId.trim() : '';
        const existingVar =
          (rawVarId ? existingVars.find((ev) => ev.id === rawVarId) : undefined) ||
          (rawLinkedId
            ? existingVars.find((ev) => ev.linkedProductId === rawLinkedId)
            : undefined) ||
          (rawVarLabel
            ? existingVars.find(
                (ev) => ev.label.trim().toLowerCase() === rawVarLabel.toLowerCase()
              )
            : undefined);

        const resolvedLinkedProductId =
          'linkedProductId' in vObj
            ? rawLinkedId || undefined
            : existingVar?.linkedProductId;

        const label = rawVarLabel || existingVar?.label || `Format ${vIdx + 1}`;
        const varId =
          rawVarId ||
          existingVar?.id ||
          `var_${vIdx + 1}_${slugifyProductName(label) || vIdx + 1}`;

        const varPriceCents = parseOptionalCentsValue(
          vObj,
          'priceCents',
          'price',
          existingVar?.priceCents ?? resolvedPriceCents
        );

        const varStock =
          'stock' in vObj && vObj.stock !== null && vObj.stock !== ''
            ? Math.max(0, Math.round(Number(vObj.stock) || 0))
            : existingVar?.stock ?? 0;

        const varSku =
          'sku' in vObj ? String(vObj.sku ?? '').trim() : existingVar?.sku;

        const varWeight =
          'weightGrams' in vObj
            ? vObj.weightGrams === null || vObj.weightGrams === ''
              ? 0
              : Math.max(0, Math.round(Number(vObj.weightGrams) || 0))
            : existingVar?.weightGrams;

        const varPromoPriceCents = parseOptionalCentsValue(
          vObj,
          'promoPriceCents',
          'promoPrice',
          existingVar?.promoPriceCents
        );

        const varPromoStartsAt =
          'promoStartsAt' in vObj
            ? parseOptionalTimestampValue(vObj.promoStartsAt) ?? 0
            : existingVar?.promoStartsAt;

        const varPromoEndsAt =
          'promoEndsAt' in vObj
            ? parseOptionalTimestampValue(vObj.promoEndsAt) ?? 0
            : existingVar?.promoEndsAt;

        const varPromotion = parsePromotionValue(vObj.promotion, existingVar?.promotion);

        const mergedVar: ShopProductVariant = {
          id: varId,
          label,
          ...(resolvedLinkedProductId ? { linkedProductId: resolvedLinkedProductId } : {}),
          stock: varStock,
          ...(typeof varPriceCents === 'number' ? { priceCents: varPriceCents } : {}),
          ...(varSku !== undefined ? { sku: varSku } : {}),
          ...(typeof varWeight === 'number' && varWeight > 0 ? { weightGrams: varWeight } : {}),
          ...(varPromotion !== undefined ? { promotion: varPromotion } : {}),
          ...('promoActive' in vObj
            ? { promoActive: Boolean(vObj.promoActive) }
            : existingVar?.promoActive !== undefined
            ? { promoActive: existingVar.promoActive }
            : {}),
          ...(typeof varPromoPriceCents === 'number' && varPromoPriceCents > 0
            ? { promoPriceCents: varPromoPriceCents }
            : {}),
          ...(typeof varPromoStartsAt === 'number' && varPromoStartsAt > 0
            ? { promoStartsAt: varPromoStartsAt }
            : {}),
          ...(typeof varPromoEndsAt === 'number' && varPromoEndsAt > 0
            ? { promoEndsAt: varPromoEndsAt }
            : {}),
          // Strictly preserve existing variant images; never import images via JSON
          ...(existingVar?.imageUrl ? { imageUrl: existingVar.imageUrl } : {}),
          ...(existingVar?.imageAlt ? { imageAlt: existingVar.imageAlt } : {}),
        };
        return mergedVar;
      });
    }

    const positiveVarPrices = resolvedVariants
      .map((v) => v.priceCents ?? 0)
      .filter((p) => p > 0);
    const finalPriceCents =
      resolvedPriceCents > 0
        ? resolvedPriceCents
        : positiveVarPrices.length > 0
        ? Math.min(...positiveVarPrices)
        : 0;

    const finalStock =
      resolvedVariants.length > 0
        ? resolvedVariants.reduce((sum, v) => sum + Math.max(0, Math.round(v.stock || 0)), 0)
        : 'stock' in item && item.stock !== null && item.stock !== ''
        ? Math.max(0, Math.round(Number(item.stock) || 0))
        : existing?.stock ?? 10;

    const finalLowStockThreshold =
      'lowStockThreshold' in item && item.lowStockThreshold !== null && item.lowStockThreshold !== ''
        ? Math.max(0, Math.round(Number(item.lowStockThreshold) || 0))
        : existing?.lowStockThreshold ?? 3;

    const finalWeightGrams =
      'weightGrams' in item && item.weightGrams !== null && item.weightGrams !== ''
        ? Math.max(0, Math.round(Number(item.weightGrams) || 0))
        : existing?.weightGrams ?? 40;

    // Merge SEO text/config fields while strictly preserving thumbnailCrop, mainImageAlt and needsNewPhoto
    const existingSeo = existing?.seo;
    let resolvedSeo: ShopProductSeo | undefined = existingSeo ? { ...existingSeo } : undefined;
    if ('seo' in item && item.seo && typeof item.seo === 'object' && !Array.isArray(item.seo)) {
      const sObj = item.seo as Record<string, any>;
      resolvedSeo = {
        ...(existingSeo || {}),
        ...('primaryKeyword' in sObj
          ? { primaryKeyword: String(sObj.primaryKeyword ?? '').trim() }
          : {}),
        ...('focusKeyword' in sObj
          ? { focusKeyword: String(sObj.focusKeyword ?? '').trim() }
          : {}),
        ...('secondaryKeywords' in sObj
          ? {
              secondaryKeywords: Array.isArray(sObj.secondaryKeywords)
                ? sObj.secondaryKeywords.map((k: any) => String(k ?? '').trim()).filter(Boolean)
                : [],
            }
          : {}),
        ...('seoTitle' in sObj ? { seoTitle: String(sObj.seoTitle ?? '').trim() } : {}),
        ...('metaDescription' in sObj
          ? { metaDescription: String(sObj.metaDescription ?? '').trim() }
          : {}),
        ...('canonicalUrl' in sObj
          ? { canonicalUrl: String(sObj.canonicalUrl ?? '').trim() }
          : {}),
        ...('noIndex' in sObj ? { noIndex: Boolean(sObj.noIndex) } : {}),
        ...('previousSlugs' in sObj
          ? {
              previousSlugs: Array.isArray(sObj.previousSlugs)
                ? sObj.previousSlugs.map((s: any) => String(s ?? '').trim()).filter(Boolean)
                : [],
            }
          : {}),
        // Strictly preserve image-related SEO properties from existing product
        ...(existingSeo?.thumbnailCrop !== undefined
          ? { thumbnailCrop: existingSeo.thumbnailCrop }
          : {}),
        ...(existingSeo?.mainImageAlt !== undefined
          ? { mainImageAlt: existingSeo.mainImageAlt }
          : {}),
        ...(existingSeo?.needsNewPhoto !== undefined
          ? { needsNewPhoto: existingSeo.needsNewPhoto }
          : {}),
      };
    }

    const basePrevSlugs =
      'previousSlugs' in item && Array.isArray(item.previousSlugs)
        ? item.previousSlugs.map((s: any) => String(s ?? '').trim()).filter(Boolean)
        : Array.isArray(existing?.previousSlugs)
        ? [...existing!.previousSlugs]
        : [];
    if (existing?.slug && existing.slug !== resolvedSlug && !basePrevSlugs.includes(existing.slug)) {
      basePrevSlugs.push(existing.slug);
    }

    const resolvedRetraction = parseRetractionExceptionValue(
      item.retractionException,
      existing?.retractionException
    );

    const mergedProduct: ShopProduct = {
      id: resolvedId,
      slug: resolvedSlug,
      name: resolvedName,
      sku: 'sku' in item ? String(item.sku ?? '').trim() : existing?.sku || '',
      collectionName:
        'collectionName' in item
          ? String(item.collectionName ?? '').trim()
          : 'subCategory' in item
          ? String(item.subCategory ?? '').trim()
          : existing?.collectionName || existing?.subCategory || '',
      shortDescription:
        'shortDescription' in item
          ? String(item.shortDescription ?? '').trim()
          : existing?.shortDescription || '',
      description:
        'description' in item
          ? String(item.description ?? '')
          : existing?.description || resolvedName,
      category: resolvedCategory,
      status: resolvedStatus,
      priceCents: Math.max(0, finalPriceCents),
      ...(resolvedCompareAt !== undefined ? { compareAtPriceCents: resolvedCompareAt } : {}),
      stock: finalStock,
      lowStockThreshold: finalLowStockThreshold,
      weightGrams: finalWeightGrams,
      isNew:
        'isNew' in item
          ? Boolean(item.isNew)
          : existing
          ? Boolean(existing.isNew)
          : resolvedCategory === 'collections_actuelles',
      ...(resolvedNewUntil !== undefined ? { newUntil: resolvedNewUntil } : {}),
      ...(resolvedNewUntilAt !== undefined ? { newUntilAt: resolvedNewUntilAt } : {}),
      featured: 'featured' in item ? Boolean(item.featured) : Boolean(existing?.featured),
      tagColor: resolvedTagColor,
      badgeLabel:
        'badgeLabel' in item ? String(item.badgeLabel ?? '').trim() : existing?.badgeLabel || '',
      isGiftCard: 'isGiftCard' in item ? Boolean(item.isGiftCard) : Boolean(existing?.isGiftCard),
      ...(resolvedPromotion !== undefined ? { promotion: resolvedPromotion } : {}),
      promoActive:
        'promoActive' in item ? Boolean(item.promoActive) : Boolean(existing?.promoActive),
      ...(resolvedPromoMode !== undefined ? { promoMode: resolvedPromoMode } : {}),
      ...(resolvedPromoPercent !== undefined ? { promoPercent: resolvedPromoPercent } : {}),
      ...(resolvedPromoPriceCents !== undefined
        ? { promoPriceCents: resolvedPromoPriceCents }
        : {}),
      ...(resolvedPromoStartsAt !== undefined ? { promoStartsAt: resolvedPromoStartsAt } : {}),
      ...(resolvedPromoEndsAt !== undefined ? { promoEndsAt: resolvedPromoEndsAt } : {}),
      ...(Array.isArray(item.priceHistory)
        ? { priceHistory: item.priceHistory }
        : existing?.priceHistory
        ? { priceHistory: existing.priceHistory }
        : {}),
      ...('variantMode' in item &&
      (item.variantMode === 'illustration' || item.variantMode === 'format')
        ? { variantMode: item.variantMode }
        : existing?.variantMode
        ? { variantMode: existing.variantMode }
        : {}),
      ...('formatSingular' in item
        ? { formatSingular: String(item.formatSingular ?? '').trim() || undefined }
        : existing?.formatSingular
        ? { formatSingular: existing.formatSingular }
        : {}),
      ...('formatPlural' in item
        ? { formatPlural: String(item.formatPlural ?? '').trim() || undefined }
        : existing?.formatPlural
        ? { formatPlural: existing.formatPlural }
        : {}),
      ...('formatSkuPrefix' in item
        ? {
            formatSkuPrefix:
              String(item.formatSkuPrefix ?? '').trim().toUpperCase() || undefined,
          }
        : existing?.formatSkuPrefix
        ? { formatSkuPrefix: existing.formatSkuPrefix }
        : {}),
      ...('isCustomizableBox' in item
        ? { isCustomizableBox: Boolean(item.isCustomizableBox) }
        : existing?.isCustomizableBox
        ? { isCustomizableBox: existing.isCustomizableBox }
        : {}),
      ...('boxConfig' in item && item.boxConfig && typeof item.boxConfig === 'object'
        ? {
            boxConfig: (() => {
              const {
                minContentValueCents: _a,
                maxContentValueCents: _b,
                ...safeBox
              } = item.boxConfig;
              return safeBox;
            })(),
          }
        : existing?.boxConfig
        ? { boxConfig: existing.boxConfig }
        : {}),
      variants: resolvedVariants,
      ...(resolvedSeo ? { seo: resolvedSeo } : {}),
      ...(resolvedRetraction ? { retractionException: resolvedRetraction } : {}),
      sumupSourceUrl:
        'sumupSourceUrl' in item
          ? String(item.sumupSourceUrl ?? '').trim()
          : existing?.sumupSourceUrl || '',
      previousSlugs: basePrevSlugs,
      // Strictly preserve all product images from existing product (never modified by JSON)
      imageUrl: existing?.imageUrl || '',
      ...(existing?.imageAlt !== undefined ? { imageAlt: existing.imageAlt } : {}),
      ...(existing?.mainImageAlt !== undefined ? { mainImageAlt: existing.mainImageAlt } : {}),
      galleryUrls: Array.isArray(existing?.galleryUrls) ? existing!.galleryUrls : [],
      ...(existing?.galleryAlts !== undefined ? { galleryAlts: existing.galleryAlts } : {}),
      ...(existing?.galleryItems !== undefined ? { galleryItems: existing.galleryItems } : {}),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    resultById.set(mergedProduct.id, mergedProduct);
  });

  return Array.from(resultById.values());
}


