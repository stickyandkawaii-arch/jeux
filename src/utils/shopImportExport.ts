import { ShopCollectionCategory, ShopOrder, ShopProduct } from '../types';
import { ORDER_STATUS_META, slugifyProductName } from '../data/defaultShopSettings';

export interface ImportedProductDraft {
  name: string;
  description: string;
  priceCents: number;
  imageUrl: string;
  category: ShopCollectionCategory;
  stock: number;
  sku?: string;
  sumupSourceUrl?: string;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = '';
  let inQuotes = false;
  // Detect delimiter (; or ,) from first line
  const firstLine = (text.split(/\r?\n/)[0] || '');
  const delimiter =
    (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';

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
  const clean = String(raw || '').replace(/[^\d.,]/g, '').replace(',', '.');
  const val = parseFloat(clean);
  return Number.isFinite(val) && val >= 0 ? Math.round(val * 100) : 0;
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

  const headers = rows[0].map((h) => h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  const findCol = (...candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));

  const nameIdx = findCol('nom', 'name', 'title', 'titre', 'item', 'produit');
  const priceIdx = findCol('prix', 'price', 'tarif', 'montant');
  const descIdx = findCol('desc', 'detail');
  const catIdx = findCol('cat', 'collection');
  const stockIdx = findCol('stock', 'quant', 'qty', 'invent');
  const imgIdx = findCol('image', 'photo', 'img', 'url');
  const skuIdx = findCol('sku', 'ref', 'code');

  if (nameIdx < 0) return [];

  const results: ImportedProductDraft[] = [];
  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    const name = (cols[nameIdx] || '').trim();
    if (!name) continue;
    const priceCents = priceIdx >= 0 ? parsePriceToCents(cols[priceIdx] || '') : 0;
    const description = descIdx >= 0 ? (cols[descIdx] || '').trim() : '';
    const category = catIdx >= 0 ? mapCategoryGuess(cols[catIdx] || '') : 'collections_actuelles';
    const rawStock = stockIdx >= 0 ? parseInt(cols[stockIdx] || '', 10) : 10;
    const stock = Number.isFinite(rawStock) && rawStock >= 0 ? rawStock : 10;
    const imageUrl = imgIdx >= 0 && /^https?:\/\//i.test(cols[imgIdx] || '') ? cols[imgIdx].trim() : '';
    const sku = skuIdx >= 0 ? (cols[skuIdx] || '').trim() : '';

    results.push({
      name,
      description,
      priceCents,
      imageUrl,
      category,
      stock,
      ...(sku ? { sku } : {}),
    });
  }
  return results;
}

export function buildShopProductFromDraft(draft: ImportedProductDraft): ShopProduct {
  const now = Date.now();
  const id = `prod_${now}_${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    slug: `${slugifyProductName(draft.name)}-${id.slice(-4)}`,
    ...(draft.sku ? { sku: draft.sku } : {}),
    name: draft.name.trim(),
    shortDescription: '',
    description: draft.description.trim() || draft.name.trim(),
    category: draft.category,
    isNew: draft.category === 'collections_actuelles',
    featured: false,
    status: 'active',
    priceCents: Math.max(0, draft.priceCents),
    tagColor: 'rose',
    imageUrl: draft.imageUrl || '',
    galleryUrls: draft.imageUrl ? [draft.imageUrl] : [],
    weightGrams: 40,
    stock: Math.max(0, Math.round(draft.stock)),
    lowStockThreshold: 3,
    variants: [],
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
