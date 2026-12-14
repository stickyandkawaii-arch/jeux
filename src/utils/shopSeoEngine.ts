import { ShopCollectionCategory, ShopProduct } from '../types';
import { SHOP_CATEGORY_LABELS } from '../data/defaultShopSettings';
import { stripHtmlToPlainText } from './htmlSanitizer';
import { ResolvedProductPricing } from './shopPricingEngine';

export type SeoCheckStatus = 'good' | 'ok' | 'warning' | 'bad';

export interface SeoCheckItem {
  id: string;
  label: string;
  status: SeoCheckStatus;
  detail: string;
  message?: string;
  category: 'seo' | 'readability';
}

export interface SeoAnalysisReport {
  score: number; // 0..100
  status: SeoCheckStatus;
  wordCount: number;
  seoTitleLength: number;
  metaDescriptionLength: number;
  resolvedTitle: string;
  resolvedMetaDescription: string;
  canonicalUrl: string;
  keywordDensityPct: number;
  checks: SeoCheckItem[];
}

function normalizeStr(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function countOccurrences(haystack: string, needle: string): number {
  const h = normalizeStr(haystack);
  const n = normalizeStr(needle);
  if (!h || !n) return 0;
  let count = 0;
  let pos = 0;
  while ((pos = h.indexOf(n, pos)) !== -1) {
    count += 1;
    pos += n.length;
  }
  return count;
}

/**
 * Local Yoast/Rank Math style SEO & readability analyzer (0 external API calls).
 * Accepts either a ShopProduct or an explicit SEO input object.
 */
export function analyzeProductSeo(input: {
  name?: string;
  slug?: string;
  category?: ShopCollectionCategory;
  collectionName?: string;
  subCategory?: string;
  shortDescription?: string;
  descriptionHtml?: string;
  description?: string;
  primaryKeyword?: string;
  seoFocusKeyword?: string;
  secondaryKeywords?: string[];
  seoTitle?: string;
  metaDescription?: string;
  seoDescription?: string;
  imageAlt?: string;
  mainImageAlt?: string;
  galleryAlts?: string[];
  galleryItems?: Array<{ url: string; alt?: string }>;
  seo?: {
    primaryKeyword?: string;
    focusKeyword?: string;
    seoTitle?: string;
    metaDescription?: string;
    mainImageAlt?: string;
    canonicalUrl?: string;
  };
}): SeoAnalysisReport {
  const checks: SeoCheckItem[] = [];
  const safeName = (input?.name || '').trim();
  const safeSlug = (input?.slug || '').trim();
  const safeShortDesc = (input?.shortDescription || '').trim();
  const kw = (
    input?.primaryKeyword ||
    input?.seoFocusKeyword ||
    input?.seo?.primaryKeyword ||
    input?.seo?.focusKeyword ||
    ''
  ).trim();
  const seoTitle = (input?.seoTitle || input?.seo?.seoTitle || safeName || '').trim();
  const metaDesc = (
    input?.metaDescription ||
    input?.seoDescription ||
    input?.seo?.metaDescription ||
    safeShortDesc ||
    ''
  ).trim();
  const rawHtml = input?.descriptionHtml ?? input?.description ?? '';
  const plainDesc = stripHtmlToPlainText(rawHtml || '');
  const words = plainDesc ? plainDesc.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  // 1. Primary keyword presence
  if (!kw) {
    checks.push({
      id: 'kw-defined',
      category: 'seo',
      label: 'Mot-clé principal',
      status: 'bad',
      detail: 'Définis un mot-clé principal (ex : planche stickers chat kawaii) pour activer l’analyse complète.',
    });
  } else {
    checks.push({
      id: 'kw-defined',
      category: 'seo',
      label: 'Mot-clé principal défini',
      status: 'good',
      detail: `Mot-clé ciblé : « ${kw} ».`,
    });
  }

  // 2. SEO Title length (ideal 45..60 chars)
  const titleLen = seoTitle.length;
  if (titleLen >= 40 && titleLen <= 62) {
    checks.push({
      id: 'title-len',
      category: 'seo',
      label: 'Longueur du titre SEO',
      status: 'good',
      detail: `${titleLen} caractères (idéal : 45 à 60 caractères).`,
    });
  } else if (titleLen >= 25 && titleLen <= 72) {
    checks.push({
      id: 'title-len',
      category: 'seo',
      label: 'Longueur du titre SEO',
      status: 'ok',
      detail: `${titleLen} caractères — essaie de viser entre 45 et 60 caractères.`,
    });
  } else {
    checks.push({
      id: 'title-len',
      category: 'seo',
      label: 'Longueur du titre SEO',
      status: 'bad',
      detail:
        titleLen < 25
          ? `Titre trop court (${titleLen} car.). Ajoute des précisions utiles.`
          : `Titre trop long (${titleLen} car.) : Google risque de le tronquer.`,
    });
  }

  // 3. Meta description length (ideal 120..158 chars)
  const metaLen = metaDesc.length;
  if (metaLen >= 115 && metaLen <= 160) {
    checks.push({
      id: 'meta-len',
      category: 'seo',
      label: 'Méta-description',
      status: 'good',
      detail: `${metaLen} caractères (idéal : 120 à 158 caractères).`,
    });
  } else if (metaLen >= 70 && metaLen <= 185) {
    checks.push({
      id: 'meta-len',
      category: 'seo',
      label: 'Méta-description',
      status: 'ok',
      detail: `${metaLen} caractères — ajuste entre 120 et 158 caractères pour un affichage optimal sur Google.`,
    });
  } else {
    checks.push({
      id: 'meta-len',
      category: 'seo',
      label: 'Méta-description',
      status: 'bad',
      detail:
        metaLen === 0
          ? 'Aucune méta-description renseignée.'
          : metaLen < 70
          ? `Méta-description trop courte (${metaLen} car.).`
          : `Méta-description trop longue (${metaLen} car.), elle sera coupée.`,
    });
  }

  // 4. Keyword in title, slug, meta, description & density
  let keywordDensityPct = 0;
  if (kw) {
    const inTitle = normalizeStr(seoTitle).includes(normalizeStr(kw));
    checks.push({
      id: 'kw-title',
      category: 'seo',
      label: 'Mot-clé dans le titre SEO',
      status: inTitle ? 'good' : 'bad',
      detail: inTitle
        ? 'Le mot-clé principal apparaît dans le titre SEO.'
        : 'Intègre ton mot-clé principal dans le titre SEO.',
    });

    const kwSlug = normalizeStr(kw).replace(/[^a-z0-9]+/g, '-');
    const inSlug =
      normalizeStr(safeSlug).includes(kwSlug) ||
      normalizeStr(safeSlug).includes(normalizeStr(kw).split(' ')[0]);
    checks.push({
      id: 'kw-slug',
      category: 'seo',
      label: 'Mot-clé dans le slug URL',
      status: inSlug ? 'good' : 'ok',
      detail: inSlug
        ? 'Le slug contient ton mot-clé principal.'
        : 'Ajoute ton mot-clé principal dans le slug URL pour renforcer le référencement.',
    });

    const inMeta = normalizeStr(metaDesc).includes(normalizeStr(kw));
    checks.push({
      id: 'kw-meta',
      category: 'seo',
      label: 'Mot-clé dans la méta-description',
      status: inMeta ? 'good' : 'ok',
      detail: inMeta
        ? 'Le mot-clé principal est présent dans la méta-description.'
        : 'Pense à inclure ton mot-clé principal dans la méta-description.',
    });

    const occ = countOccurrences(plainDesc, kw);
    const kwWords = Math.max(1, kw.split(/\s+/).filter(Boolean).length);
    keywordDensityPct = wordCount > 0 ? Number((((occ * kwWords) / wordCount) * 100).toFixed(1)) : 0;

    if (occ === 0) {
      checks.push({
        id: 'kw-density',
        category: 'seo',
        label: 'Densité du mot-clé dans la description',
        status: 'bad',
        detail: 'Le mot-clé principal n’apparaît pas encore dans la description complète.',
      });
    } else if (keywordDensityPct >= 0.5 && keywordDensityPct <= 3.5) {
      checks.push({
        id: 'kw-density',
        category: 'seo',
        label: 'Densité du mot-clé',
        status: 'good',
        detail: `${occ} occurrence${occ > 1 ? 's' : ''} (${keywordDensityPct}% — équilibre naturel idéal).`,
      });
    } else {
      checks.push({
        id: 'kw-density',
        category: 'seo',
        label: 'Densité du mot-clé',
        status: 'ok',
        detail:
          keywordDensityPct > 3.5
            ? `Densité un peu élevée (${keywordDensityPct}%). Évite la sur-optimisation.`
            : `${occ} occurrence (${keywordDensityPct}%). Tu peux l’ajouter une fois de plus naturellement.`,
      });
    }
  }

  // 5. Image alt texts
  const resolvedMainAlt = (input?.imageAlt || input?.mainImageAlt || input?.seo?.mainImageAlt || '').trim();
  const resolvedGalleryAlts = Array.isArray(input?.galleryAlts)
    ? input.galleryAlts
    : Array.isArray(input?.galleryItems)
    ? input.galleryItems.map((g) => g?.alt || '')
    : [];
  const hasMainAlt = Boolean(resolvedMainAlt);
  const missingGalleryAlts = resolvedGalleryAlts.filter((a) => !a || !a.trim()).length;
  if (hasMainAlt && missingGalleryAlts === 0) {
    checks.push({
      id: 'img-alt',
      category: 'seo',
      label: 'Textes alternatifs (alt) des images',
      status: 'good',
      detail: 'Toutes tes images disposent d’un texte alternatif descriptif.',
    });
  } else if (hasMainAlt) {
    checks.push({
      id: 'img-alt',
      category: 'seo',
      label: 'Textes alternatifs (alt) des images',
      status: 'ok',
      detail: `Image principale OK, mais ${missingGalleryAlts} image(s) de galerie sans texte alt.`,
    });
  } else {
    checks.push({
      id: 'img-alt',
      category: 'seo',
      label: 'Textes alternatifs (alt) des images',
      status: 'bad',
      detail: 'Ajoute un texte alternatif SEO sur l’image principale.',
    });
  }

  // 5b. Fil d'Ariane Schema.org (Collection SEO)
  const safeCollectionName = (input?.collectionName || input?.subCategory || '').trim();
  const catLabel = input?.category
    ? SHOP_CATEGORY_LABELS[input.category]?.shortLabel || input.category
    : 'Boutique';
  if (safeCollectionName) {
    const hierarchy = ['Boutique', catLabel, safeCollectionName, safeName || 'Produit']
      .filter(Boolean)
      .join(' › ');
    checks.push({
      id: 'breadcrumb-subcat',
      category: 'seo',
      label: 'Fil d’Ariane & Collection SEO',
      status: 'good',
      detail: `Schema.org BreadcrumbList actif (${hierarchy}).`,
    });
  } else {
    checks.push({
      id: 'breadcrumb-subcat',
      category: 'seo',
      label: 'Fil d’Ariane & Collection SEO',
      status: 'ok',
      detail: 'Renseigne une collection pour enrichir le fil d’Ariane Schema.org et les mots-clés SEO.',
    });
  }

  // 6. Readability: description word count
  if (wordCount >= 120) {
    checks.push({
      id: 'desc-len',
      category: 'readability',
      label: 'Richesse de la description',
      status: 'good',
      detail: `${wordCount} mots — fiche bien détaillée pour Google et tes clients.`,
    });
  } else if (wordCount >= 50) {
    checks.push({
      id: 'desc-len',
      category: 'readability',
      label: 'Richesse de la description',
      status: 'ok',
      detail: `${wordCount} mots — essaie d’atteindre 120+ mots (dimensions, papier, usages, fabrication).`,
    });
  } else {
    checks.push({
      id: 'desc-len',
      category: 'readability',
      label: 'Richesse de la description',
      status: 'bad',
      detail: `Seulement ${wordCount} mots. Ajoute les détails artisanaux, dimensions et conseils d’utilisation.`,
    });
  }

  // 7. Readability: headings (H2/H3) & lists
  const hasHeadings = /<h[23][^>]*>/i.test(rawHtml || '');
  const hasLists = /<(ul|ol)[^>]*>/i.test(rawHtml || '');
  checks.push({
    id: 'structure',
    category: 'readability',
    label: 'Structure (sous-titres & listes)',
    status: hasHeadings || hasLists ? 'good' : wordCount > 80 ? 'ok' : 'bad',
    detail:
      hasHeadings && hasLists
        ? 'Excellente mise en page avec sous-titres et listes.'
        : hasHeadings || hasLists
        ? 'Bonne structure ! Tu peux combiner sous-titres H2/H3 et liste à puces.'
        : 'Ajoute au moins un sous-titre H2/H3 ou une liste à puces pour aérer la lecture.',
  });

  // 8. Readability: sentence length
  const sentences = plainDesc
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const longSentences = sentences.filter((s) => s.split(/\s+/).length > 25).length;
  const longRatio = sentences.length > 0 ? longSentences / sentences.length : 0;
  if (sentences.length > 0) {
    checks.push({
      id: 'sentences',
      category: 'readability',
      label: 'Longueur des phrases',
      status: longRatio <= 0.25 ? 'good' : longRatio <= 0.45 ? 'ok' : 'bad',
      detail:
        longRatio <= 0.25
          ? 'Phrases fluides et faciles à lire.'
          : `${longSentences} phrase(s) dépassent 25 mots : pense à les raccourcir.`,
    });
  }

  // Compute score 0..100
  const maxPoints = checks.length * 2;
  const earnedPoints = checks.reduce(
    (acc, c) => acc + (c.status === 'good' ? 2 : c.status === 'ok' || c.status === 'warning' ? 1 : 0),
    0
  );
  const score = maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : 0;
  const status: SeoCheckStatus = score >= 75 ? 'good' : score >= 45 ? 'ok' : 'bad';
  const canonicalUrl =
    input?.seo?.canonicalUrl?.trim().replace(/\/#(?=produit\/)/i, '/') ||
    `https://stickyandkawaii.eu/produit/${encodeURIComponent(safeSlug || 'nouveau-produit')}`;

  return {
    score,
    status,
    wordCount,
    seoTitleLength: titleLen,
    metaDescriptionLength: metaLen,
    resolvedTitle: seoTitle,
    resolvedMetaDescription: metaDesc,
    canonicalUrl,
    keywordDensityPct,
    checks: checks.map((c) => ({ ...c, message: c.detail })),
  };
}

/**
 * Injects real SEO metadata + Schema.org Product JSON-LD into <head> on product view.
 */
export function applyProductSeoMetadata(
  product: ShopProduct | null,
  pricing?: ResolvedProductPricing,
  currency: string = 'EUR',
  inStock: boolean = true
) {
  if (typeof document === 'undefined') return;

  const setMeta = (selector: string, attrName: string, attrVal: string, content: string) => {
    let el = document.head.querySelector<HTMLMetaElement>(selector);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attrName, attrVal);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  const jsonLdId = 'sticky-product-jsonld';
  const breadcrumbLdId = 'sticky-breadcrumb-jsonld';
  const existingLd = document.getElementById(jsonLdId);
  const existingBreadcrumbLd = document.getElementById(breadcrumbLdId);

  if (!product) {
    if (existingLd) existingLd.remove();
    if (existingBreadcrumbLd) existingBreadcrumbLd.remove();
    return;
  }

  const title = (product.seo?.seoTitle || `${product.name} · Boutique Sticky & Kawaii`).trim();
  const description = (
    product.seo?.metaDescription ||
    product.shortDescription ||
    stripHtmlToPlainText(product.description).slice(0, 158)
  ).trim();
  const canonicalUrl = `https://stickyandkawaii.eu/produit/${encodeURIComponent(product.slug || product.id)}`;
  const categoryLabel = SHOP_CATEGORY_LABELS[product.category]?.label || product.category;
  const categoryPathSlug = product.category.replace(/_/g, '-');
  const collectionLabel = (product.collectionName || product.subCategory || '').trim();
  const categoryHierarchy = [categoryLabel, collectionLabel].filter(Boolean);

  document.title = title;
  setMeta('meta[name="description"]', 'name', 'description', description);
  const keywordParts = Array.from(
    new Set(
      [
        product.seo?.primaryKeyword,
        product.seo?.focusKeyword,
        ...(product.seo?.secondaryKeywords || []),
        collectionLabel,
        categoryLabel,
      ]
        .map((s) => (s || '').trim())
        .filter(Boolean)
    )
  );
  if (keywordParts.length > 0) {
    setMeta('meta[name="keywords"]', 'name', 'keywords', keywordParts.join(', '));
  }
  setMeta('meta[property="og:title"]', 'property', 'og:title', title);
  setMeta('meta[property="og:description"]', 'property', 'og:description', description);
  setMeta('meta[property="og:type"]', 'property', 'og:type', 'product');
  setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  if (product.imageUrl) {
    setMeta('meta[property="og:image"]', 'property', 'og:image', product.imageUrl);
  }

  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', canonicalUrl);

  const unitPrice = pricing ? pricing.finalPriceCents : product.priceCents;
  const schemaObj = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description,
    image: product.imageUrl ? [product.imageUrl] : [],
    sku: product.sku || product.id,
    ...(categoryHierarchy.length > 0 ? { category: categoryHierarchy.join(' > ') } : {}),
    brand: {
      '@type': 'Brand',
      name: 'Sticky & Kawaii',
    },
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: currency || 'EUR',
      price: (unitPrice / 100).toFixed(2),
      availability: inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
  };

  const scriptEl = existingLd || document.createElement('script');
  scriptEl.id = jsonLdId;
  scriptEl.setAttribute('type', 'application/ld+json');
  scriptEl.textContent = JSON.stringify(schemaObj);
  if (!existingLd) {
    document.head.appendChild(scriptEl);
  }

  // Schema.org BreadcrumbList (inclut la collection pour le référencement)
  const breadcrumbItems: Array<{ name: string; item?: string }> = [
    { name: 'Boutique', item: 'https://stickyandkawaii.eu/boutique' },
    {
      name: categoryLabel,
      item: `https://stickyandkawaii.eu/boutique/${encodeURIComponent(categoryPathSlug)}`,
    },
  ];
  if (collectionLabel) {
    breadcrumbItems.push({
      name: collectionLabel,
      item: `https://stickyandkawaii.eu/boutique/${encodeURIComponent(categoryPathSlug)}`,
    });
  }
  breadcrumbItems.push({
    name: product.name,
    item: canonicalUrl,
  });

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems.map((entry, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: entry.name,
      ...(entry.item ? { item: entry.item } : {}),
    })),
  };

  const breadcrumbEl = existingBreadcrumbLd || document.createElement('script');
  breadcrumbEl.id = breadcrumbLdId;
  breadcrumbEl.setAttribute('type', 'application/ld+json');
  breadcrumbEl.textContent = JSON.stringify(breadcrumbSchema);
  if (!existingBreadcrumbLd) {
    document.head.appendChild(breadcrumbEl);
  }
}
