import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  Smartphone,
  Monitor,
  Globe,
  Sparkles,
} from 'lucide-react';
import { ShopCollectionCategory, ShopProduct, ShopProductSeo } from '../../../types';
import { SHOP_CATEGORY_LABELS } from '../../../data/defaultShopSettings';
import { analyzeProductSeo, SeoCheckResult } from '../../../utils/shopSeo';

interface ShopBVSeoPanelProps {
  productName: string;
  slug: string;
  category?: ShopCollectionCategory;
  collectionName?: string;
  subCategory?: string;
  previousSlugs?: string[];
  shortDescription: string;
  descriptionHtml: string;
  mainImageAlt: string;
  galleryUrlsCount: number;
  galleryAlts: string[];
  seo: ShopProductSeo;
  priceCents: number;
  inStock: boolean;
  onChangeSeo: (next: ShopProductSeo) => void;
  onChangeSlug: (nextSlug: string) => void;
}

export const ShopBVSeoPanel: React.FC<ShopBVSeoPanelProps> = ({
  productName,
  slug,
  category = 'collections_actuelles' as ShopCollectionCategory,
  collectionName = '',
  subCategory = '',
  previousSlugs = [],
  shortDescription,
  descriptionHtml,
  mainImageAlt,
  galleryUrlsCount,
  galleryAlts,
  seo,
  priceCents,
  inStock,
  onChangeSeo,
  onChangeSlug,
}) => {
  const [serpPreviewMode, setSerpPreviewMode] = useState<'desktop' | 'mobile'>('desktop');

  const analysis = useMemo(() => {
    const tempProduct: ShopProduct = {
      id: 'preview',
      slug,
      name: productName,
      shortDescription,
      description: descriptionHtml,
      category,
      collectionName: (collectionName || subCategory).trim(),
      status: 'active',
      priceCents,
      imageUrl: 'https://stickyandkawaii.eu/assets/logo.png',
      mainImageAlt,
      galleryUrls: Array.from({ length: galleryUrlsCount }).map((_, i) => `img_${i}`),
      galleryAlts,
      seo,
      stock: inStock ? 5 : 0,
      createdAt: 0,
      updatedAt: 0,
    };
    return analyzeProductSeo(tempProduct);
  }, [productName, slug, category, collectionName, subCategory, shortDescription, descriptionHtml, mainImageAlt, galleryUrlsCount, galleryAlts, seo, priceCents, inStock]);

  const titleValue = seo.seoTitle || '';
  const metaValue = seo.metaDescription || '';
  const effectiveTitle = titleValue.trim() || `${productName || 'Création Sticky & Kawaii'} — Boutique Officielle`;
  const effectiveDesc =
    metaValue.trim() ||
    shortDescription?.trim() ||
    'Papeterie illustrée et stickers originaux faits avec soin à Calais.';
  const effectiveCanonical = seo.canonicalUrl?.trim().replace(/\/#(?=produit\/)/i, '/') || `https://stickyandkawaii.eu/produit/${slug || 'produit'}`;

  const renderCheckIcon = (status: SeoCheckResult['status']) => {
    if (status === 'good') return <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />;
    if (status === 'warn') return <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />;
    return <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />;
  };

  const scoreColor =
    analysis.score >= 80
      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
      : analysis.score >= 55
      ? 'bg-amber-50 border-amber-300 text-amber-900'
      : 'bg-rose-50 border-rose-300 text-rose-900';

  const seoChecks = analysis.checks.filter((c) => c.group === 'seo');
  const readChecks = analysis.checks.filter((c) => c.group === 'readability');

  return (
    <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DDD0] pb-4">
        <div className="space-y-0.5">
          <h3 className="font-editorial text-lg font-bold text-[#1E1B18] inline-flex items-center gap-2">
            <Search className="w-4 h-4 text-[#532989]" />
            <span>Assistant SEO intégré (analyse locale temps réel)</span>
          </h3>
          <p className="text-xs text-[#5C534A]">
            Recommandations algorithmiques façon Yoast / Rank Math (0 appel API payant, données structurées Schema.org automatiques).
          </p>
        </div>

        <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums flex items-center gap-2 ${scoreColor}`}>
          <span>Score SEO : {analysis.score}/100</span>
          <span>·</span>
          <span>Lisibilité : {analysis.readabilityScore}/100</span>
        </div>
      </div>

      {/* Keywords & Metadata Inputs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#1E1B18]">Mot-clé principal (Focus Keyword)</span>
          <input
            type="text"
            value={seo.focusKeyword || ''}
            onChange={(e) => onChangeSeo({ ...seo, focusKeyword: e.target.value })}
            placeholder="Ex : planche stickers kawaii automne"
            className="w-full px-3 py-2 bg-white border border-[#D6CEC2] focus:border-[#532989] rounded-xl text-xs select-text"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#1E1B18]">Mots-clés secondaires (séparés par des virgules)</span>
          <input
            type="text"
            value={(seo.secondaryKeywords || []).join(', ')}
            onChange={(e) =>
              onChangeSeo({
                ...seo,
                secondaryKeywords: e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
            placeholder="papeterie illustrée, journal créatif, bullet journal"
            className="w-full px-3 py-2 bg-white border border-[#D6CEC2] focus:border-[#532989] rounded-xl text-xs select-text"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label className="font-semibold text-[#1E1B18]">Titre SEO (balise &lt;title&gt;)</label>
            <span
              className={`font-postal-mono tabular-nums ${
                titleValue.length >= 30 && titleValue.length <= 60
                  ? 'text-emerald-700 font-bold'
                  : titleValue.length > 60
                  ? 'text-rose-700 font-bold'
                  : 'text-[#5C534A]'
              }`}
            >
              {titleValue.length}/60 car.
            </span>
          </div>
          <input
            type="text"
            value={titleValue}
            onChange={(e) => onChangeSeo({ ...seo, seoTitle: e.target.value })}
            placeholder={`${productName || 'Nom du produit'} — Sticky & Kawaii`}
            className="w-full px-3 py-2 bg-white border border-[#D6CEC2] focus:border-[#532989] rounded-xl text-xs select-text"
          />
          <div className="h-1.5 w-full bg-white rounded-full overflow-hidden border border-[#E5DDD0]">
            <div
              className={`h-full transition-all ${
                titleValue.length === 0
                  ? 'bg-stone-300'
                  : titleValue.length >= 30 && titleValue.length <= 60
                  ? 'bg-emerald-500'
                  : titleValue.length > 60
                  ? 'bg-rose-500'
                  : 'bg-amber-400'
              }`}
              style={{ width: `${Math.min(100, Math.round((titleValue.length / 65) * 100))}%` }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label className="font-semibold text-[#1E1B18]">Méta-description</label>
            <span
              className={`font-postal-mono tabular-nums ${
                metaValue.length >= 110 && metaValue.length <= 160
                  ? 'text-emerald-700 font-bold'
                  : metaValue.length > 160
                  ? 'text-rose-700 font-bold'
                  : 'text-[#5C534A]'
              }`}
            >
              {metaValue.length}/160 car.
            </span>
          </div>
          <textarea
            rows={2}
            value={metaValue}
            onChange={(e) => onChangeSeo({ ...seo, metaDescription: e.target.value })}
            placeholder="Décrivez votre création avec votre mot-clé principal et une raison d’acheter..."
            className="w-full px-3 py-2 bg-white border border-[#D6CEC2] focus:border-[#532989] rounded-xl text-xs select-text"
          />
          <div className="h-1.5 w-full bg-white rounded-full overflow-hidden border border-[#E5DDD0]">
            <div
              className={`h-full transition-all ${
                metaValue.length === 0
                  ? 'bg-stone-300'
                  : metaValue.length >= 110 && metaValue.length <= 160
                  ? 'bg-emerald-500'
                  : metaValue.length > 160
                  ? 'bg-rose-500'
                  : 'bg-amber-400'
              }`}
              style={{ width: `${Math.min(100, Math.round((metaValue.length / 170) * 100))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Slug + Canonical + Indexability */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#1E1B18]">Slug URL produit *</span>
          <input
            type="text"
            value={slug}
            onChange={(e) => onChangeSlug(e.target.value)}
            placeholder="planche-stickers-automne"
            className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-postal-mono select-text"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#1E1B18]">URL canonique personnalisée (optionnel)</span>
          <input
            type="text"
            value={seo.canonicalUrl || ''}
            onChange={(e) => onChangeSeo({ ...seo, canonicalUrl: e.target.value })}
            placeholder={effectiveCanonical}
            className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-postal-mono select-text"
          />
        </label>

        <label className="flex items-center gap-2 px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer min-h-[36px]">
          <input
            type="checkbox"
            checked={Boolean(seo.noIndex)}
            onChange={(e) => onChangeSeo({ ...seo, noIndex: e.target.checked })}
            className="rounded border-[#D6CEC2] text-[#C83E4D]"
          />
          <span>Exclure des moteurs (noindex)</span>
        </label>
      </div>

      {previousSlugs.length > 0 && (
        <p className="text-[11px] text-[#5C534A] bg-white px-3 py-2 rounded-xl border border-[#E5DDD0]">
          Anciens slugs redirigés automatiquement :{' '}
          <span className="font-postal-mono">{previousSlugs.join(', ')}</span>
        </p>
      )}

      {/* SERP Google Preview */}
      <div className="bg-white border border-[#D6CEC2] rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#1E1B18] inline-flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#532989]" />
            <span>Aperçu Google (SERP)</span>
          </span>
          <div className="inline-flex bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setSerpPreviewMode('desktop')}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer inline-flex items-center gap-1 ${
                serpPreviewMode === 'desktop' ? 'bg-white text-[#1E1B18] shadow-2xs' : 'text-[#5C534A]'
              }`}
            >
              <Monitor className="w-3 h-3" />
              <span>PC</span>
            </button>
            <button
              type="button"
              onClick={() => setSerpPreviewMode('mobile')}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer inline-flex items-center gap-1 ${
                serpPreviewMode === 'mobile' ? 'bg-white text-[#1E1B18] shadow-2xs' : 'text-[#5C534A]'
              }`}
            >
              <Smartphone className="w-3 h-3" />
              <span>Mobile</span>
            </button>
          </div>
        </div>

        <div className={serpPreviewMode === 'mobile' ? 'max-w-[340px]' : 'max-w-[620px]'}>
          <p className="text-[11px] text-[#532989] font-medium truncate">
            {[
              'Boutique',
              SHOP_CATEGORY_LABELS[category]?.shortLabel || category,
              (collectionName || subCategory).trim(),
              productName.trim() || 'Produit',
            ]
              .filter(Boolean)
              .join(' › ')}
          </p>
          <p className="text-[11px] text-[#202124] truncate">{effectiveCanonical}</p>
          <p className="text-[#1A0DAB] text-base sm:text-lg font-medium leading-snug line-clamp-1">
            {effectiveTitle}
          </p>
          <p className="text-xs text-[#4D5156] leading-relaxed line-clamp-2 mt-0.5">
            {(priceCents / 100).toFixed(2).replace('.', ',')} € · {inStock ? 'En stock' : 'Épuisé'} — {effectiveDesc}
          </p>
        </div>

        <p className="text-[11px] text-[#21463A] inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>Données structurées JSON-LD Schema.org « Product » &amp; « BreadcrumbList » générées automatiquement pour ce produit.</span>
        </p>
      </div>

      {/* Diagnostic Checks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#532989]">
            Critères SEO ({seoChecks.filter((c) => c.status === 'good').length}/{seoChecks.length} validés)
          </h4>
          <ul className="space-y-2 text-xs">
            {seoChecks.map((chk) => (
              <li key={chk.id} className="flex items-start gap-2 text-[#1E1B18]">
                {renderCheckIcon(chk.status)}
                <div>
                  <span className="font-semibold">{chk.label} : </span>
                  <span className="text-[#5C534A]">{chk.message}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#21463A]">
            Lisibilité &amp; Contenu ({readChecks.filter((c) => c.status === 'good').length}/{readChecks.length} validés)
          </h4>
          <ul className="space-y-2 text-xs">
            {readChecks.map((chk) => (
              <li key={chk.id} className="flex items-start gap-2 text-[#1E1B18]">
                {renderCheckIcon(chk.status)}
                <div>
                  <span className="font-semibold">{chk.label} : </span>
                  <span className="text-[#5C534A]">{chk.message}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
