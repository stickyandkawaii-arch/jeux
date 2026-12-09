import { ShopProduct } from '../types';
import { extractHeadingsFromHtml, extractPlainTextFromHtml } from './htmlSanitizer';
import { EffectivePricingResult } from './shopPricing';

export type SeoCheckStatus = 'good' | 'ok' | 'warn' | 'bad';

export interface SeoCheckItem {
  id: string;
  label: string;
  status: SeoCheckStatus;
  detail: string;
  message: string;
  category: 'seo' | 'readability';
  group: 'seo' | 'readability';
}

export type SeoCheckResult = SeoCheckItem;

export interface SeoAnalysisReport {
  score: number; // 0..100
  readabilityScore: number; // 0..100
  status: SeoCheckStatus;
  wordCount: number;
  sentenceCount: number;
  avgWordsPerSentence: number;
  longSentenceRatio: number;
  keywordCount: number;
  keywordDensityPct: number;
  seoTitleLength: number;
  metaDescLength: number;
  checks: SeoCheckItem[];
}

function normalizeAccents(str: string): string {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function countOccurrences(haystack: string, needle: string): number {
  const h = normalizeAccents(haystack);
  const n = normalizeAccents(needle).trim();
  if (!n || !h) return 0;
  let count = 0;
  let idx = 0;
  while ((idx = h.indexOf(n, idx)) !== -1) {
    count++;
    idx += Math.max(1, n.length);
  }
  return count;
}

export interface AnalyzeSeoParams {
  name: string;
  slug: string;
  shortDescription: string;
  descriptionHtml: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  seoTitle: string;
  metaDescription: string;
  imageUrl: string;
  mainImageAlt: string;
  galleryUrls: string[];
  galleryAlts: string[];
}

function normalizeAnalyzeInput(input: AnalyzeSeoParams | ShopProduct): AnalyzeSeoParams {
  if ('category' in input) {
    return {
      name: input.name || '',
      slug: input.slug || '',
      shortDescription: input.shortDescription || '',
      descriptionHtml: input.description || '',
      primaryKeyword: input.seo?.focusKeyword || input.seo?.primaryKeyword || '',
      secondaryKeywords: input.seo?.secondaryKeywords || [],
      seoTitle: input.seo?.seoTitle || '',
      metaDescription: input.seo?.metaDescription || '',
      imageUrl: input.imageUrl || '',
      mainImageAlt: input.mainImageAlt || input.seo?.mainImageAlt || '',
      galleryUrls: input.galleryUrls || [],
      galleryAlts: input.galleryAlts || [],
    };
  }
  return input;
}

/**
 * 100% local, zero-API-cost SEO & French readability analyzer (Yoast / Rank Math style — §6).
 */
export function analyzeProductSeo(rawInput: AnalyzeSeoParams | ShopProduct): SeoAnalysisReport {
  const params = normalizeAnalyzeInput(rawInput);
  const rawChecks: Array<Omit<SeoCheckItem, 'group' | 'message'>> = [];
  const pushCheck = (c: Omit<SeoCheckItem, 'group' | 'message'>) => rawChecks.push(c);
  const plainBody = extractPlainTextFromHtml(params.descriptionHtml);
  const headingInfo = extractHeadingsFromHtml(params.descriptionHtml);

  const words = plainBody ? plainBody.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const sentences = plainBody
    ? plainBody.split(/[.!?…]+/).map((s) => s.trim()).filter((s) => s.length > 2)
    : [];
  const sentenceCount = Math.max(1, sentences.length);
  const avgWordsPerSentence = wordCount > 0 ? Math.round((wordCount / sentenceCount) * 10) / 10 : 0;
  const longSentences = sentences.filter((s) => s.split(/\s+/).length > 22).length;
  const longSentenceRatio = sentences.length > 0 ? Math.round((longSentences / sentences.length) * 100) : 0;

  const kw = params.primaryKeyword.trim();
  const effectiveSeoTitle = (params.seoTitle || params.name || '').trim();
  const effectiveMeta = (params.metaDescription || params.shortDescription || '').trim();
  const seoTitleLength = effectiveSeoTitle.length;
  const metaDescLength = effectiveMeta.length;

  // 1. Primary Keyword presence
  if (!kw) {
    rawChecks.push({
      id: 'kw-defined',
      category: 'seo',
      label: 'Mot-clé principal',
      status: 'bad',
      detail: 'Renseignez un mot-clé principal (ex : "planche stickers chat kawaii").',
    });
  } else {
    rawChecks.push({
      id: 'kw-defined',
      category: 'seo',
      label: 'Mot-clé principal défini',
      status: 'good',
      detail: `Requête ciblée : « ${kw} ».`,
    });

    const inTitle = countOccurrences(params.name, kw) > 0 || countOccurrences(effectiveSeoTitle, kw) > 0;
    rawChecks.push({
      id: 'kw-title',
      category: 'seo',
      label: 'Mot-clé dans le titre produit / titre SEO',
      status: inTitle ? 'good' : 'bad',
      detail: inTitle
        ? 'Parfait : le mot-clé principal apparaît bien dans le titre.'
        : 'Ajoutez le mot-clé principal dans le titre du produit ou le Titre SEO.',
    });

    const slugClean = normalizeAccents(params.slug).replace(/-/g, ' ');
    const inSlug = countOccurrences(slugClean, normalizeAccents(kw).replace(/[^a-z0-9]+/g, ' ')) > 0;
    rawChecks.push({
      id: 'kw-slug',
      category: 'seo',
      label: 'Mot-clé dans l’URL (slug)',
      status: inSlug ? 'good' : 'ok',
      detail: inSlug
        ? 'L’URL personnalisée contient le mot-clé.'
        : 'Incluez les mots du mot-clé principal dans le slug URL pour optimiser le référencement.',
    });

    const inMeta = countOccurrences(effectiveMeta, kw) > 0;
    rawChecks.push({
      id: 'kw-meta',
      category: 'seo',
      label: 'Mot-clé dans la méta-description',
      status: inMeta ? 'good' : 'bad',
      detail: inMeta
        ? 'Le mot-clé principal est présent dans la méta-description.'
        : 'Insérez votre mot-clé principal dans la méta-description.',
    });

    const allSubheadings = [...headingInfo.h2, ...headingInfo.h3].join(' ');
    const inSub = headingInfo.h2.length + headingInfo.h3.length > 0 && countOccurrences(allSubheadings, kw) > 0;
    rawChecks.push({
      id: 'kw-sub',
      category: 'seo',
      label: 'Mot-clé dans un sous-titre (H2/H3)',
      status: inSub ? 'good' : headingInfo.h2.length + headingInfo.h3.length > 0 ? 'ok' : 'bad',
      detail: inSub
        ? 'Au moins un sous-titre contient le mot-clé.'
        : 'Structurez la fiche avec un sous-titre H2/H3 contenant le mot-clé.',
    });
  }

  // Keyword frequency & density
  const keywordCount = kw ? countOccurrences(plainBody, kw) : 0;
  const kwWords = kw ? kw.split(/\s+/).filter(Boolean).length : 1;
  const keywordDensityPct =
    wordCount > 0 && kw ? Math.round(((keywordCount * kwWords) / wordCount) * 1000) / 10 : 0;

  if (kw) {
    if (keywordCount === 0) {
      rawChecks.push({
        id: 'kw-density',
        category: 'seo',
        label: 'Fréquence dans la description',
        status: 'bad',
        detail: 'Le mot-clé principal n’apparaît pas encore dans la description complète.',
      });
    } else if (keywordDensityPct > 3.5) {
      rawChecks.push({
        id: 'kw-density',
        category: 'seo',
        label: 'Densité du mot-clé',
        status: 'ok',
        detail: `${keywordDensityPct}% (${keywordCount}×). Attention à ne pas suroptimiser (idéal : 0,5% à 2,5%).`,
      });
    } else if (keywordDensityPct < 0.4) {
      rawChecks.push({
        id: 'kw-density',
        category: 'seo',
        label: 'Densité du mot-clé',
        status: 'ok',
        detail: `${keywordDensityPct}% (${keywordCount}×). Répétez-le naturellement 1 fois de plus.`,
      });
    } else {
      rawChecks.push({
        id: 'kw-density',
        category: 'seo',
        label: 'Densité du mot-clé optimale',
        status: 'good',
        detail: `${keywordDensityPct}% (${keywordCount} occurrence(s)) — équilibre idéal.`,
      });
    }
  }

  // Secondary keywords coverage
  const secKws = (params.secondaryKeywords || []).map((s) => s.trim()).filter(Boolean);
  if (secKws.length > 0) {
    const matchedSec = secKws.filter(
      (sk) => countOccurrences(plainBody + ' ' + params.shortDescription, sk) > 0
    );
    rawChecks.push({
      id: 'sec-kw',
      category: 'seo',
      label: 'Mots-clés secondaires',
      status: matchedSec.length === secKws.length ? 'good' : matchedSec.length > 0 ? 'ok' : 'bad',
      detail: `${matchedSec.length}/${secKws.length} mot(s)-clé(s) secondaire(s) présents dans le contenu.`,
    });
  }

  // Title SEO & Meta Desc Lengths
  rawChecks.push({
    id: 'seo-title-len',
    category: 'seo',
    label: `Longueur du titre SEO (${seoTitleLength} car.)`,
    status: seoTitleLength >= 30 && seoTitleLength <= 60 ? 'good' : seoTitleLength > 0 && seoTitleLength <= 70 ? 'ok' : 'bad',
    detail:
      seoTitleLength >= 30 && seoTitleLength <= 60
        ? 'Longueur idéale pour l’affichage Google (30–60 caractères).'
        : seoTitleLength > 60
        ? 'Titre trop long : risque de troncature sur Google (> 60 caractères).'
        : 'Titre trop court : visez entre 35 et 60 caractères.',
  });

  rawChecks.push({
    id: 'meta-len',
    category: 'seo',
    label: `Longueur méta-description (${metaDescLength} car.)`,
    status: metaDescLength >= 110 && metaDescLength <= 160 ? 'good' : metaDescLength >= 50 && metaDescLength <= 180 ? 'ok' : 'bad',
    detail:
      metaDescLength >= 110 && metaDescLength <= 160
        ? 'Longueur optimale pour le snippet Google (110–160 caractères).'
        : metaDescLength > 160
        ? 'Méta-description trop longue (> 160 caractères).'
        : 'Rédigez une méta-description engageante entre 110 et 160 caractères.',
  });

  // Image Alts
  const totalImages = (params.imageUrl ? 1 : 0) + (params.galleryUrls || []).filter(Boolean).length;
  const filledAlts =
    (params.imageUrl && params.mainImageAlt.trim() ? 1 : 0) +
    (params.galleryUrls || []).filter((u, idx) => Boolean(u) && Boolean((params.galleryAlts[idx] || '').trim())).length;
  rawChecks.push({
    id: 'img-alts',
    category: 'seo',
    label: 'Textes alternatifs (Alt) des images',
    status: totalImages === 0 ? 'bad' : filledAlts === totalImages ? 'good' : filledAlts > 0 ? 'ok' : 'bad',
    detail:
      totalImages === 0
        ? 'Ajoutez au moins une photo produit.'
        : `${filledAlts}/${totalImages} image(s) ont un texte alternatif SEO renseigné.`,
  });

  // Readability checks
  rawChecks.push({
    id: 'word-count',
    category: 'readability',
    label: `Longueur de la description (${wordCount} mots)`,
    status: wordCount >= 120 ? 'good' : wordCount >= 55 ? 'ok' : 'bad',
    detail:
      wordCount >= 120
        ? 'Contenu riche et détaillé, très apprécié par Google et les acheteurs.'
        : wordCount >= 55
        ? 'Contenu correct. Enrichissez vers 120+ mots (dimensions, papier, idées d’usage) pour mieux ranker.'
        : 'Description trop courte (< 55 mots). Détaillez le produit et son fabrication.',
  });

  rawChecks.push({
    id: 'structure-headings',
    category: 'readability',
    label: 'Structure (titres H2/H3 & listes)',
    status:
      headingInfo.h2.length + headingInfo.h3.length >= 1 && headingInfo.listCount >= 1
        ? 'good'
        : headingInfo.h2.length + headingInfo.h3.length >= 1 || headingInfo.listCount >= 1
        ? 'ok'
        : 'bad',
    detail:
      headingInfo.h2.length + headingInfo.h3.length >= 1 && headingInfo.listCount >= 1
        ? 'Excellente aération visuelle : sous-titres et liste à puces détectés.'
        : 'Ajoutez au moins un sous-titre (H2/H3) et une liste à puces pour faciliter la lecture sur mobile.',
  });

  rawChecks.push({
    id: 'sentence-length',
    category: 'readability',
    label: `Lisibilité des phrases (moy. ${avgWordsPerSentence} mots/phrase)`,
    status:
      wordCount === 0
        ? 'bad'
        : longSentenceRatio <= 25 && avgWordsPerSentence <= 19
        ? 'good'
        : longSentenceRatio <= 45
        ? 'ok'
        : 'bad',
    detail:
      wordCount === 0
        ? 'Rédigez quelques phrases complètes.'
        : `${longSentenceRatio}% de phrases longues (> 22 mots). Privilégiez des phrases courtes et fluides.`,
  });

  const checks: SeoCheckItem[] = rawChecks.map((c) => ({
    ...c,
    group: c.category,
    message: c.detail,
    status: c.status === 'ok' ? 'warn' : c.status,
  }));

  const seoList = checks.filter((c) => c.category === 'seo');
  const readList = checks.filter((c) => c.category === 'readability');
  const calcPts = (list: SeoCheckItem[]) =>
    list.reduce((acc, c) => acc + (c.status === 'good' ? 1 : c.status === 'warn' || c.status === 'ok' ? 0.5 : 0), 0);

  const score = Math.round((calcPts(seoList) / Math.max(1, seoList.length)) * 100);
  const readabilityScore = Math.round((calcPts(readList) / Math.max(1, readList.length)) * 100);
  const status: SeoCheckStatus = score >= 75 ? 'good' : score >= 45 ? 'warn' : 'bad';

  return {
    score,
    readabilityScore,
    status,
    wordCount,
    sentenceCount,
    avgWordsPerSentence,
    longSentenceRatio,
    keywordCount,
    keywordDensityPct,
    seoTitleLength,
    metaDescLength,
    checks,
  };
}

/**
 * Resolves a product by exact slug, previous historical slug (anti-404 redirect), or ID.
 */
export function findProductBySlugOrRedirect(
  products: ShopProduct[],
  slugOrId: string | null
): { product: ShopProduct | null; redirectedFromOldSlug: boolean } {
  if (!slugOrId) return { product: null, redirectedFromOldSlug: false };
  const target = decodeURIComponent(slugOrId).trim().toLowerCase();
  const exact = products.find(
    (p) => (p.slug || '').toLowerCase() === target || p.id.toLowerCase() === target
  );
  if (exact) return { product: exact, redirectedFromOldSlug: false };

  const oldSlugMatch = products.find(
    (p) => Array.isArray(p.previousSlugs) && p.previousSlugs.some((s) => s.toLowerCase() === target)
  );
  if (oldSlugMatch) return { product: oldSlugMatch, redirectedFromOldSlug: true };
  return { product: null, redirectedFromOldSlug: false };
}

/**
 * Dynamically updates <title>, meta description, OpenGraph tags, canonical URL & Schema.org Product JSON-LD
 * whenever browsing a public shop product or shop catalog (§6).
 */
export function applyShopDocumentSeo(params: {
  product: ShopProduct | null;
  pricing?: EffectivePricingResult | null;
  effectivePriceCents?: number;
  inStock?: boolean;
  filter?: string;
  storeName?: string;
  currency?: string;
  defaultTitle?: string;
  defaultDescription?: string;
}) {
  if (typeof document === 'undefined') return;

  const storeName = params.storeName || 'Boutique Sticky & Kawaii';
  const currency = params.currency || 'EUR';
  const ldId = 'sticky-shop-product-jsonld';
  const existingLd = document.getElementById(ldId);

  if (!params.product) {
    if (existingLd) existingLd.remove();
    const titleFallback =
      params.defaultTitle ||
      (params.filter === 'flash'
        ? `Ventes Flash · ${storeName}`
        : `${storeName} · Papeterie illustrée & Stickers`);
    document.title = titleFallback;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta && params.defaultDescription) {
      descMeta.setAttribute('content', params.defaultDescription);
    }
    return;
  }

  const prod = params.product;
  const pageTitle = (prod.seo?.seoTitle || `${prod.name} · ${storeName}`).trim();
  const metaDesc = (
    prod.seo?.metaDescription ||
    prod.shortDescription ||
    extractPlainTextFromHtml(prod.description).slice(0, 155)
  ).trim();
  const canonicalUrl =
    prod.seo?.canonicalUrl?.trim() ||
    `https://stickyandkawaii.eu/#produit/${encodeURIComponent(prod.slug || prod.id)}`;

  document.title = pageTitle;

  const setMeta = (selector: string, attrName: string, attrVal: string, content: string) => {
    let el = document.querySelector(selector);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attrName, attrVal);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', 'name', 'description', metaDesc);
  setMeta('meta[property="og:title"]', 'property', 'og:title', pageTitle);
  setMeta('meta[property="og:description"]', 'property', 'og:description', metaDesc);
  if (prod.imageUrl && !prod.imageUrl.startsWith('data:')) {
    setMeta('meta[property="og:image"]', 'property', 'og:image', prod.imageUrl);
  }
  setMeta('meta[name="robots"]', 'name', 'robots', prod.seo?.noIndex ? 'noindex, nofollow' : 'index, follow');

  // Schema.org Product JSON-LD (§6)
  const priceCents =
    typeof params.effectivePriceCents === 'number'
      ? params.effectivePriceCents
      : params.pricing
      ? params.pricing.unitPriceCents
      : prod.priceCents;
  const stockAvailable =
    typeof params.inStock === 'boolean'
      ? params.inStock
      : (params.pricing ? params.pricing.stock : prod.stock) > 0;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: prod.name,
    description: metaDesc,
    sku: params.pricing?.sku || prod.sku || prod.id,
    ...(prod.imageUrl && !prod.imageUrl.startsWith('data:')
      ? { image: [prod.imageUrl, ...(prod.galleryUrls || []).filter((u) => !u.startsWith('data:'))] }
      : {}),
    brand: {
      '@type': 'Brand',
      name: 'Sticky & Kawaii',
    },
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: currency,
      price: (Math.max(0, priceCents) / 100).toFixed(2),
      availability: stockAvailable ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  };

  const scriptEl = existingLd || document.createElement('script');
  scriptEl.id = ldId;
  scriptEl.setAttribute('type', 'application/ld+json');
  scriptEl.textContent = JSON.stringify(jsonLd);
  if (!existingLd) document.head.appendChild(scriptEl);
}
