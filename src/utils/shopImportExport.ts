import { ShopCollectionCategory, ShopOrder, ShopProduct, ShopProductVariant } from '../types';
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

export function exportProductsToJson(products: ShopProduct[]): string {
  return JSON.stringify(products, null, 2);
}

export function parseAndMergeProductsJson(jsonText: string, existingProducts: ShopProduct[]): ShopProduct[] {
  try {
    const parsed = JSON.parse(jsonText);
    const items = Array.isArray(parsed) ? parsed : [parsed];
    const map = new Map<string, ShopProduct>();
    existingProducts.forEach((p) => map.set(p.id, { ...p }));

    items.forEach((item: any) => {
      if (!item || !item.name) return;
      const id = item.id || `prod_${slugifyProductName(item.name) || Date.now()}`;
      const existing = map.get(id);
      const now = Date.now();
      const draft: ImportedProductDraft = {
        name: item.name,
        description: item.description || item.shortDescription || '',
        priceCents: typeof item.priceCents === 'number' ? item.priceCents : parsePriceToCents(String(item.price || 0)),
        compareAtPriceCents: item.compareAtPriceCents,
        imageUrl: item.imageUrl || '',
        galleryUrls: item.galleryUrls || (item.imageUrl ? [item.imageUrl] : []),
        category: item.category || 'collections_actuelles',
        stock: typeof item.stock === 'number' ? item.stock : 10,
        weightGrams: item.weightGrams,
        sku: item.sku,
        variants: item.variants || [],
      };
      const built = buildShopProductFromDraft(draft);
      built.id = id;
      if (existing) {
        built.createdAt = existing.createdAt;
        built.updatedAt = now;
      }
      map.set(id, built);
    });
    return Array.from(map.values());
  } catch (err) {
    console.error('Failed to parse products JSON:', err);
    return existingProducts;
  }
}

