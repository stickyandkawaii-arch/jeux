import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  ShoppingBag,
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  Check,
  Package,
  SlidersHorizontal,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Sparkles,
  Tag,
  Zap,
  Clock,
  ZoomIn,
  X,
} from 'lucide-react';
import {
  HomeTagColor,
  ShopCollectionCategory,
  ShopFlashSale,
  ShopProduct,
} from '../../types';
import {
  SHOP_CATEGORY_LABELS,
  formatPriceCents,
  getEffectiveProductStock,
} from '../../data/defaultShopSettings';
import {
  formatCountdownRemaining,
  formatParisDateTime,
  resolveEffectiveProductPricing,
} from '../../utils/shopPricing';
import { applyShopDocumentSeo } from '../../utils/shopSeo';
import { ShopRichTextViewer } from './ShopRichTextViewer';

export type ShopCatalogFilter = 'all' | 'flash' | ShopCollectionCategory;

interface ShopCatalogViewProps {
  products: ShopProduct[];
  flashSales?: ShopFlashSale[];
  activeFilter: ShopCatalogFilter;
  selectedProduct: ShopProduct | null;
  redirectedFromSlug?: string | null;
  currency: string;
  isAdmin: boolean;
  isWinterTheme?: boolean;
  hiddenCategories?: ShopCollectionCategory[];
  onToggleCategoryVisibility?: (category: ShopCollectionCategory) => void;
  onChangeFilter: (filter: ShopCatalogFilter) => void;
  onSelectProduct: (product: ShopProduct | null) => void;
  onAddToCart: (productId: string, variantId?: string, quantity?: number) => void;
  onOpenBV?: (tab?: 'products' | 'import' | 'flash_sales') => void;
  onOpenCart: () => void;
  onTrackProductView?: (productId: string, category: string) => void;
  onTrackProductClick?: (productId: string) => void;
  onTrackSearch?: (query: string, resultsCount: number) => void;
}

const TAG_COLOR_STYLES: Record<
  HomeTagColor,
  { border: string; cord: string; text: string }
> = {
  emerald: { border: 'border-[#5BA184]', cord: 'bg-[#3A6B5C]', text: 'text-[#285E49]' },
  rose: { border: 'border-[#B82E3D]', cord: 'bg-[#A24052]', text: 'text-[#B82E3D]' },
  teal: { border: 'border-[#5FA69B]', cord: 'bg-[#367067]', text: 'text-[#26685F]' },
  amber: { border: 'border-[#D5A74B]', cord: 'bg-[#8B6820]', text: 'text-[#7F5910]' },
};

export const ShopCatalogView: React.FC<ShopCatalogViewProps> = ({
  products,
  flashSales = [],
  activeFilter,
  selectedProduct,
  redirectedFromSlug,
  currency,
  isAdmin,
  isWinterTheme = false,
  hiddenCategories = [],
  onToggleCategoryVisibility,
  onChangeFilter,
  onSelectProduct,
  onAddToCart,
  onOpenBV,
  onOpenCart,
  onTrackProductView,
  onTrackProductClick,
  onTrackSearch,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'newest' | 'price_asc' | 'price_desc' | 'name'>('featured');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [addedFlashId, setAddedFlashId] = useState<string | null>(null);

  // Live ticker for countdowns (flash sales & timed promos)
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const hasTimed =
      flashSales.some((fs) => fs.active) ||
      products.some(
        (p) =>
          Boolean(p.promoEndsAt || p.promoStartsAt || p.newUntilAt) ||
          (Array.isArray(p.variants) && p.variants.some((v) => Boolean(v.promoStartsAt || v.promoEndsAt)))
      );
    if (!hasTimed) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [flashSales, products]);

  // Detail view local state
  const [detailVariantId, setDetailVariantId] = useState<string>('');
  const [detailQty, setDetailQty] = useState<number>(1);
  const [detailGalleryIndex, setDetailGalleryIndex] = useState<number>(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setDetailGalleryIndex(0);
    setDetailQty(1);
    setDetailVariantId(
      selectedProduct && Array.isArray(selectedProduct.variants) && selectedProduct.variants.length > 0
        ? selectedProduct.variants[0].id
        : ''
    );
    setLightboxOpen(false);
  }, [selectedProduct?.id]);

  // Track product view + inject live SEO metadata & Schema.org JSON-LD
  useEffect(() => {
    if (selectedProduct) {
      onTrackProductView?.(selectedProduct.id, selectedProduct.category);
      const pricing = resolveEffectiveProductPricing(
        selectedProduct,
        detailVariantId || undefined,
        flashSales,
        nowMs
      );
      applyShopDocumentSeo({
        product: selectedProduct,
        effectivePriceCents: pricing.effectivePriceCents,
        inStock: pricing.effectiveStock > 0,
      });
    } else {
      applyShopDocumentSeo({ product: null, filter: activeFilter });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProduct?.id, activeFilter, detailVariantId]);

  const hiddenCategorySet = useMemo(
    () => new Set<ShopCollectionCategory>(hiddenCategories),
    [hiddenCategories]
  );

  const visibleCatalogProducts = useMemo(
    () => products.filter((p) => p.status === 'active' && !hiddenCategorySet.has(p.category)),
    [products, hiddenCategorySet]
  );

  const flashCount = useMemo(
    () =>
      visibleCatalogProducts.filter((p) => {
        const pr = resolveEffectiveProductPricing(p, undefined, flashSales, nowMs);
        return pr.discountSource === 'flash_sale';
      }).length,
    [visibleCatalogProducts, flashSales, nowMs]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = visibleCatalogProducts.filter((p) => {
      const pr = resolveEffectiveProductPricing(p, undefined, flashSales, nowMs);
      if (activeFilter === 'flash') {
        if (pr.discountSource !== 'flash_sale') return false;
      } else if (activeFilter !== 'all' && p.category !== activeFilter) {
        return false;
      }
      if (onlyInStock && getEffectiveProductStock(p) <= 0) return false;
      if (q) {
        const hay = `${p.name} ${p.shortDescription || ''} ${p.description} ${p.sku || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      const pa = resolveEffectiveProductPricing(a, undefined, flashSales, nowMs).effectivePriceCents;
      const pb = resolveEffectiveProductPricing(b, undefined, flashSales, nowMs).effectivePriceCents;
      if (sortBy === 'price_asc') return pa - pb;
      if (sortBy === 'price_desc') return pb - pa;
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'fr');
      if (sortBy === 'newest') return (b.createdAt || 0) - (a.createdAt || 0);
      const fa = (a.featured ? 2 : 0) + (a.isNew ? 1 : 0);
      const fb = (b.featured ? 2 : 0) + (b.isNew ? 1 : 0);
      if (fb !== fa) return fb - fa;
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });
    return sorted;
  }, [visibleCatalogProducts, activeFilter, onlyInStock, searchQuery, sortBy, flashSales, nowMs]);

  // Debounced search tracking
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;
    const t = window.setTimeout(() => {
      onTrackSearch?.(trimmed, filteredProducts.length);
    }, 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, filteredProducts.length]);

  const handleQuickAdd = (e: React.MouseEvent, product: ShopProduct) => {
    e.stopPropagation();
    const firstAvailableVariant =
      Array.isArray(product.variants) && product.variants.length > 0
        ? product.variants.find((v) => v.stock > 0) || product.variants[0]
        : undefined;
    if (getEffectiveProductStock(product, firstAvailableVariant?.id) <= 0) return;

    onAddToCart(product.id, firstAvailableVariant?.id, 1);
    setAddedFlashId(product.id);
    setTimeout(() => setAddedFlashId((prev) => (prev === product.id ? null : prev)), 1600);
  };

  // =========================================================================
  // PRODUCT DETAIL PAGE (FICHE PRODUIT)
  // =========================================================================
  if (selectedProduct) {
    const variants = Array.isArray(selectedProduct.variants) ? selectedProduct.variants : [];
    const activeVariant =
      variants.length > 0
        ? variants.find((v) => v.id === detailVariantId) || variants[0]
        : undefined;
    const effectiveVariantId = activeVariant?.id;

    const pricing = resolveEffectiveProductPricing(
      selectedProduct,
      effectiveVariantId,
      flashSales,
      nowMs
    );
    const unitPrice = pricing.effectivePriceCents;
    const availableStock = pricing.effectiveStock;
    const isOutOfStock = availableStock <= 0;
    const isLowStock = !isOutOfStock && availableStock <= (selectedProduct.lowStockThreshold ?? 3);

    const galleryAlts = Array.isArray(selectedProduct.galleryAlts) ? selectedProduct.galleryAlts : [];
    const rawGallery: { url: string; alt: string }[] = [];
    if (activeVariant?.imageUrl?.trim()) {
      rawGallery.push({
        url: activeVariant.imageUrl.trim(),
        alt: `${selectedProduct.name} — ${activeVariant.label}`,
      });
    }
    if (selectedProduct.imageUrl?.trim()) {
      rawGallery.push({
        url: selectedProduct.imageUrl.trim(),
        alt: selectedProduct.mainImageAlt?.trim() || selectedProduct.name,
      });
    }
    (selectedProduct.galleryUrls || []).forEach((u, idx) => {
      if (u && u.trim() && !rawGallery.some((x) => x.url === u.trim())) {
        rawGallery.push({
          url: u.trim(),
          alt: galleryAlts[idx]?.trim() || `${selectedProduct.name} — vue ${idx + 2}`,
        });
      }
    });

    const activePhoto = rawGallery[detailGalleryIndex] || rawGallery[0] || null;
    const categoryMeta = SHOP_CATEGORY_LABELS[selectedProduct.category];

    const relatedProducts = visibleCatalogProducts
      .filter((p) => p.id !== selectedProduct.id && p.category === selectedProduct.category)
      .slice(0, 4);

    const countdownText = pricing.endsAt ? formatCountdownRemaining(pricing.endsAt, nowMs) : null;
    const upcomingPromo = pricing.upcomingPromo;
    const upcomingCountdownText = upcomingPromo
      ? formatCountdownRemaining(upcomingPromo.startsAt, nowMs)
      : null;
    const upcomingDiscountLabel = upcomingPromo
      ? upcomingPromo.discountType === 'percent'
        ? `−${upcomingPromo.discountPercent}%`
        : `−${formatPriceCents(upcomingPromo.discountAmountCents, currency)} (−${upcomingPromo.discountPercent}%)`
      : null;

    return (
      <div className="max-w-[1380px] mx-auto px-4 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-8">
        {redirectedFromSlug && (
          <div className="px-4 py-2.5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl text-xs text-[#5C534A]">
            Vous avez été redirigé automatiquement depuis l’ancienne adresse (<span className="font-postal-mono">{redirectedFromSlug}</span>).
          </div>
        )}

        {/* Breadcrumb & Admin */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#5C534A]">
            <button
              type="button"
              onClick={() => {
                onSelectProduct(null);
              }}
              className="inline-flex items-center gap-1.5 text-[#C83E4D] hover:underline font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retour à la boutique</span>
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => {
                onChangeFilter(selectedProduct.category);
                onSelectProduct(null);
              }}
              className="hover:text-[#1E1B18] cursor-pointer"
            >
              {categoryMeta.label}
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-[#1E1B18] font-semibold truncate max-w-[260px]">
              {selectedProduct.name}
            </span>
          </div>

          {isAdmin && onOpenBV && (
            <button
              type="button"
              onClick={() => onOpenBV('products')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#C83E4D]" />
              <span>Gérer dans le BV</span>
            </button>
          )}
        </div>

        {/* Main Product Card — Compact photo left + Info right */}
        <div className="bg-white border border-[#E5DDD0] rounded-[26px] p-4 sm:p-7 lg:p-9 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start">
          {/* Left: Compact Gallery + Zoom */}
          <div className="lg:col-span-5 space-y-3">
            <div className="max-w-[420px] mx-auto w-full relative">
              <div
                onClick={() => activePhoto && setLightboxOpen(true)}
                className={`aspect-square w-full rounded-2xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] relative group ${
                  activePhoto ? 'cursor-zoom-in' : ''
                }`}
              >
                {activePhoto ? (
                  <img
                    src={activePhoto.url}
                    alt={activePhoto.alt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-[#8E8478] p-8">
                    <Package className="w-12 h-12 mb-2 text-[#C83E4D]/60" />
                    <span className="text-sm font-medium">{selectedProduct.name}</span>
                  </div>
                )}

                {/* Exclusive Graphic Banner: Nouveauté OR Promo/Flash — NEVER both */}
                {pricing.isNewActive && !pricing.hasDiscount ? (
                  <div className="absolute top-3 left-3 z-20 pointer-events-none">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#21463A] text-[#FFFDF9] border-2 border-[#FFF8E7] shadow-md text-[11px] font-bold uppercase tracking-wider">
                      <Sparkles className="w-3.5 h-3.5 text-[#F6D678]" />
                      <span>Nouveauté</span>
                    </span>
                  </div>
                ) : pricing.hasDiscount ? (
                  <div className="absolute top-3 left-3 z-20 pointer-events-none flex flex-col items-start gap-1">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border-2 border-[#FFF8E7] shadow-md text-[11px] font-bold uppercase tracking-wider text-white ${
                        pricing.discountSource === 'flash_sale' ? 'bg-[#B91C1C]' : 'bg-[#C83E4D]'
                      }`}
                    >
                      {pricing.discountSource === 'flash_sale' ? (
                        <Zap className="w-3.5 h-3.5 text-[#FDE047]" />
                      ) : (
                        <Tag className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {pricing.discountSource === 'flash_sale' ? 'Vente Flash ' : 'Promo '}−{pricing.discountPercent}%
                      </span>
                    </span>
                  </div>
                ) : null}

                {isOutOfStock && (
                  <div className="absolute bottom-3 left-3 bg-[#1E1B18]/90 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold">
                    Rupture de stock
                  </div>
                )}

                {activePhoto && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxOpen(true);
                    }}
                    title="Agrandir l’image"
                    aria-label="Agrandir l’image"
                    className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-white/95 hover:bg-white text-[#1E1B18] border border-[#D6CEC2] shadow-md flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                )}
              </div>

              {rawGallery.length > 1 && (
                <div className="grid grid-cols-5 gap-2 mt-3">
                  {rawGallery.map((item, idx) => (
                    <button
                      key={item.url + idx}
                      type="button"
                      onClick={() => setDetailGalleryIndex(idx)}
                      className={`aspect-square rounded-xl overflow-hidden border-2 transition-all cursor-pointer bg-[#F4EBE4] ${
                        detailGalleryIndex === idx
                          ? 'border-[#C83E4D] ring-2 ring-[#C83E4D]/20'
                          : 'border-[#EAE0D5] opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={item.url}
                        alt={item.alt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Purchase & Detailed Product Description */}
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C534A] font-semibold">
                <span className="text-[#C83E4D]">{categoryMeta.label}</span>
                {pricing.isNewActive && !pricing.hasDiscount && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#21463A]">Nouveauté</span>
                  </>
                )}
                {pricing.hasDiscount && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#C83E4D]">
                      {pricing.flashSaleTitle || `Offre −${pricing.discountPercent}%`}
                    </span>
                  </>
                )}
                {selectedProduct.badgeLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{selectedProduct.badgeLabel}</span>
                  </>
                )}
                {pricing.effectiveSku && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-postal-mono tabular-nums">Réf. {pricing.effectiveSku}</span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18] leading-tight text-balance">
                  {selectedProduct.name}
                </h1>
                {pricing.hasDiscount && countdownText ? (
                  <span
                    title={
                      pricing.endsAt
                        ? `Fin de l'offre le ${formatParisDateTime(pricing.endsAt)}`
                        : undefined
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-300 text-[#9F1239] text-xs font-semibold tabular-nums shrink-0"
                  >
                    <Clock className="w-3.5 h-3.5 text-[#C83E4D] shrink-0" />
                    <span>
                      Fin {pricing.discountSource === 'flash_sale' ? 'vente flash' : 'promo'}{' '}
                      <strong className="text-[#C83E4D] font-bold">−{pricing.discountPercent}%</strong> dans{' '}
                      {countdownText}
                    </span>
                  </span>
                ) : upcomingPromo && upcomingCountdownText && upcomingDiscountLabel ? (
                  <span
                    title={`Début le ${formatParisDateTime(upcomingPromo.startsAt)} : ${formatPriceCents(upcomingPromo.futurePriceCents, currency)}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold tabular-nums shrink-0"
                  >
                    <Clock className="w-3.5 h-3.5 text-[#C83E4D] shrink-0" />
                    <span>
                      Début {upcomingPromo.source === 'flash_sale' ? 'vente flash' : 'promo'}{' '}
                      <strong className="text-[#C83E4D] font-bold">{upcomingDiscountLabel}</strong> dans{' '}
                      {upcomingCountdownText}
                    </span>
                  </span>
                ) : null}
              </div>

              {selectedProduct.shortDescription && (
                <p className="text-sm sm:text-base text-[#5C534A] leading-relaxed">
                  {selectedProduct.shortDescription}
                </p>
              )}
            </div>

            {/* Price & 30-day Reference Price + Stock status */}
            <div className="p-4 sm:p-5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="font-editorial text-3xl font-bold text-[#C83E4D] tabular-nums">
                    {formatPriceCents(unitPrice, currency)}
                  </span>
                  {pricing.hasDiscount && pricing.referencePriceCents > unitPrice && (
                    <span className="text-base text-[#8E8478] line-through tabular-nums">
                      {formatPriceCents(pricing.referencePriceCents, currency)}
                    </span>
                  )}
                  {pricing.hasDiscount && (
                    <span className="px-2 py-0.5 rounded-md bg-[#C83E4D]/10 text-[#C83E4D] text-xs font-bold tabular-nums">
                      −{pricing.discountPercent}%
                    </span>
                  )}
                </div>
                {pricing.hasDiscount && pricing.lowestPrice30DaysCents > 0 && (
                  <p className="text-[11px] text-[#5C534A] tabular-nums">
                    Prix antérieur le plus bas (30 jours) :{' '}
                    <strong className="font-semibold">
                      {formatPriceCents(pricing.lowestPrice30DaysCents, currency)}
                    </strong>
                    {countdownText ? ` · Fin de l’offre dans ${countdownText}` : ''}
                  </p>
                )}
                {!pricing.hasDiscount && upcomingPromo && upcomingCountdownText && upcomingDiscountLabel && (
                  <p className="text-[11px] text-amber-950 tabular-nums">
                    Début de l’offre :{' '}
                    <strong className="font-bold text-[#C83E4D]">{upcomingDiscountLabel}</strong> (soit{' '}
                    <strong className="font-semibold">
                      {formatPriceCents(upcomingPromo.futurePriceCents, currency)}
                    </strong>
                    ) dès le {formatParisDateTime(upcomingPromo.startsAt)} · Début dans {upcomingCountdownText}
                  </p>
                )}
              </div>

              <div className="text-xs font-semibold tabular-nums">
                {isOutOfStock ? (
                  <span className="text-[#C83E4D]">Actuellement épuisé</span>
                ) : isLowStock ? (
                  <span className="text-amber-800">
                    Plus que {availableStock} exemplaire{availableStock > 1 ? 's' : ''} en stock
                  </span>
                ) : (
                  <span className="text-[#21463A]">En stock ({availableStock} disponibles)</span>
                )}
              </div>
            </div>

            {/* Variants selector */}
            {variants.length > 0 && (
              <div className="space-y-2.5">
                <span className="block text-xs font-semibold text-[#1E1B18]">
                  Choisir une option / déclinaison :
                </span>
                <div className="flex flex-wrap gap-2">
                  {variants.map((v) => {
                    const isSelected = activeVariant?.id === v.id;
                    const vOut = v.stock <= 0;
                    const vp = resolveEffectiveProductPricing(selectedProduct, v.id, flashSales, nowMs);
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setDetailVariantId(v.id);
                          setDetailQty(1);
                          if (v.imageUrl) {
                            const foundIdx = rawGallery.findIndex((g) => g.url === v.imageUrl);
                            if (foundIdx >= 0) setDetailGalleryIndex(foundIdx);
                          }
                        }}
                        className={`px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[40px] ${
                          isSelected
                            ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                            : vOut
                            ? 'bg-stone-50 text-stone-400 border-stone-200 line-through'
                            : 'bg-white text-[#1E1B18] border-[#D6CEC2] hover:border-[#C83E4D]'
                        }`}
                      >
                        {v.label}
                        <span className="ml-1.5 opacity-85 tabular-nums">
                          ({formatPriceCents(vp.effectivePriceCents, currency)})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity & Add to cart CTA */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="inline-flex items-center justify-between border border-[#D6CEC2] bg-[#FAF7F2] rounded-xl px-2 min-h-[48px]">
                <button
                  type="button"
                  disabled={detailQty <= 1 || isOutOfStock}
                  onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                  className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-white text-[#1E1B18] font-bold disabled:opacity-40 cursor-pointer"
                  aria-label="Diminuer la quantité"
                >
                  −
                </button>
                <span className="px-4 font-semibold text-sm tabular-nums text-[#1E1B18]">
                  {detailQty}
                </span>
                <button
                  type="button"
                  disabled={isOutOfStock || detailQty >= availableStock}
                  onClick={() => setDetailQty((q) => Math.min(availableStock, q + 1))}
                  className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-white text-[#1E1B18] font-bold disabled:opacity-40 cursor-pointer"
                  aria-label="Augmenter la quantité"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => {
                  if (isOutOfStock) return;
                  onAddToCart(selectedProduct.id, effectiveVariantId, detailQty);
                  setAddedFlashId(selectedProduct.id);
                  setTimeout(
                    () => setAddedFlashId((prev) => (prev === selectedProduct.id ? null : prev)),
                    1800
                  );
                }}
                className="flex-1 px-6 py-3.5 bg-[#C83E4D] hover:bg-[#A9313F] disabled:bg-stone-300 disabled:text-stone-500 text-white text-sm sm:text-base font-bold rounded-full shadow-[0_3px_0_#8B2235] disabled:shadow-none transition-all cursor-pointer inline-flex items-center justify-center gap-2 min-h-[48px]"
              >
                {addedFlashId === selectedProduct.id ? (
                  <>
                    <Check className="w-5 h-5" />
                    <span>Ajouté au panier !</span>
                  </>
                ) : isOutOfStock ? (
                  <span>Rupture de stock</span>
                ) : (
                  <>
                    <ShoppingBag className="w-5 h-5" />
                    <span>
                      Ajouter au panier · {formatPriceCents(unitPrice * detailQty, currency)}
                    </span>
                  </>
                )}
              </button>

              {addedFlashId === selectedProduct.id && (
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="px-5 py-3.5 bg-[#21463A] hover:bg-[#19372D] text-white text-sm font-bold rounded-full cursor-pointer whitespace-nowrap min-h-[48px]"
                >
                  Voir mon panier
                </button>
              )}
            </div>

            {/* Sanitized Rich HTML Description */}
            <div className="pt-4 border-t border-[#E5DDD0] space-y-2.5">
              <h2 className="font-editorial text-lg font-bold text-[#1E1B18]">
                Description de la création
              </h2>
              <ShopRichTextViewer html={selectedProduct.description} />
              <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-[#5C534A]">
                {pricing.effectiveWeightGrams > 0 && (
                  <span>Poids indicatif : {pricing.effectiveWeightGrams} g</span>
                )}
                <span>Expédition soignée depuis notre atelier de Calais · Paiement sécurisé SumUp</span>
              </div>
            </div>
          </div>
        </div>

        {/* Fullscreen Zoom Lightbox Modal */}
        {lightboxOpen && activePhoto && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Galerie photo de ${selectedProduct.name}`}
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-[80] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl w-full flex flex-col items-center gap-4"
            >
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="self-end p-2.5 rounded-full bg-white text-[#1E1B18] hover:bg-[#FAF7F2] shadow-lg cursor-pointer"
                aria-label="Fermer l’agrandissement"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="relative w-full flex items-center justify-center">
                {rawGallery.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDetailGalleryIndex((idx) => (idx - 1 + rawGallery.length) % rawGallery.length)
                    }
                    className="absolute left-2 sm:left-4 z-10 p-2.5 rounded-full bg-white/95 hover:bg-white text-[#1E1B18] shadow-md cursor-pointer"
                    aria-label="Photo précédente"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                )}

                <img
                  src={activePhoto.url}
                  alt={activePhoto.alt}
                  referrerPolicy="no-referrer"
                  className="max-h-[75vh] max-w-full rounded-2xl object-contain bg-white shadow-2xl"
                />

                {rawGallery.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setDetailGalleryIndex((idx) => (idx + 1) % rawGallery.length)}
                    className="absolute right-2 sm:right-4 z-10 p-2.5 rounded-full bg-white/95 hover:bg-white text-[#1E1B18] shadow-md cursor-pointer"
                    aria-label="Photo suivante"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                )}
              </div>

              <p className="text-xs text-white/90 text-center">
                {activePhoto.alt} ({detailGalleryIndex + 1} / {rawGallery.length})
              </p>
            </div>
          </div>
        )}

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#1E1B18]">
              Dans la même catégorie
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {relatedProducts.map((rel) => {
                const rp = resolveEffectiveProductPricing(rel, undefined, flashSales, nowMs);
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => {
                      onTrackProductClick?.(rel.id);
                      onSelectProduct(rel);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="group bg-white border border-[#E5DDD0] rounded-2xl p-3 text-left hover:-translate-y-1 transition-transform cursor-pointer flex flex-col"
                  >
                    <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] mb-3 relative">
                      {rel.imageUrl ? (
                        <img
                          src={rel.imageUrl}
                          alt={rel.mainImageAlt || rel.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                          <Package className="w-8 h-8" />
                        </div>
                      )}
                      {rp.isNewActive && !rp.hasDiscount && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#21463A] text-white text-[10px] font-bold">
                          Nouveauté
                        </span>
                      )}
                      {rp.hasDiscount && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#C83E4D] text-white text-[10px] font-bold">
                          −{rp.discountPercent}%
                        </span>
                      )}
                    </div>
                    <p className="font-editorial text-sm font-bold text-[#6E3B63] group-hover:text-[#C83E4D] line-clamp-1">
                      {rel.name}
                    </p>
                    <div className="flex items-baseline gap-2 mt-0.5 tabular-nums">
                      <span className="text-xs font-bold text-[#1E1B18]">
                        {formatPriceCents(rp.effectivePriceCents, currency)}
                      </span>
                      {rp.hasDiscount && rp.referencePriceCents > rp.effectivePriceCents && (
                        <span className="text-[11px] text-[#8E8478] line-through">
                          {formatPriceCents(rp.referencePriceCents, currency)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    );
  }

  // =========================================================================
  // CATALOG / COLLECTIONS VIEW
  // =========================================================================
  const heroTitle =
    activeFilter === 'all'
      ? 'Tous les produits de l’atelier'
      : activeFilter === 'flash'
      ? 'Ventes Flash en cours'
      : SHOP_CATEGORY_LABELS[activeFilter].label;
  const heroDescription =
    activeFilter === 'all'
      ? 'Papeterie illustrée, stickers originaux, cartes postales et créations fabriquées avec soin dans notre atelier de Calais.'
      : activeFilter === 'flash'
      ? 'Offres à durée limitée sur une sélection de créations de l’atelier.'
      : SHOP_CATEGORY_LABELS[activeFilter].description;

  const allCollectionRows: {
    id: ShopCatalogFilter;
    label: string;
    count: number;
    categoryKey?: ShopCollectionCategory;
    isHidden?: boolean;
  }[] = [
    { id: 'all', label: 'Tous les produits', count: visibleCatalogProducts.length },
    ...(flashCount > 0 || activeFilter === 'flash'
      ? [{ id: 'flash' as ShopCatalogFilter, label: 'Ventes Flash', count: flashCount }]
      : []),
    ...(
      [
        'collections_actuelles',
        'anciennes_collections',
        'hors_collections',
      ] as ShopCollectionCategory[]
    )
      .filter((cat) => isAdmin || !hiddenCategorySet.has(cat))
      .map((cat) => {
        const isHidden = hiddenCategorySet.has(cat);
        return {
          id: cat as ShopCatalogFilter,
          label: SHOP_CATEGORY_LABELS[cat].label,
          count: isHidden
            ? 0
            : visibleCatalogProducts.filter((p) => p.category === cat).length,
          categoryKey: cat,
          isHidden,
        };
      }),
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-7">
      {/* Boutique Vitrine Header Card */}
      <section className="rounded-[28px] overflow-hidden shadow-md border border-[#EBDAD3] bg-gradient-to-b from-[#FFFDF9] via-[#FFF9F4] to-[#FDF2EE]">
        <div className="relative w-full select-none" aria-hidden="true">
          <div
            className="h-6 sm:h-7 w-full"
            style={{
              background: isWinterTheme
                ? 'repeating-linear-gradient(90deg, #B82E3D 0px, #B82E3D 34px, #FBF4E4 34px, #FBF4E4 68px)'
                : 'repeating-linear-gradient(90deg, #C83E4D 0px, #C83E4D 34px, #FBF2DE 34px, #FBF2DE 68px)',
            }}
          />
          <div className="h-3 sm:h-3.5 w-full overflow-hidden flex" style={{ marginTop: '-1px' }}>
            <div
              className="w-full h-full"
              style={{
                backgroundImage: isWinterTheme
                  ? 'radial-gradient(circle at 17px 0, #B82E3D 17px, transparent 17.5px), radial-gradient(circle at 51px 0, #FBF4E4 17px, transparent 17.5px)'
                  : 'radial-gradient(circle at 17px 0, #C83E4D 17px, transparent 17.5px), radial-gradient(circle at 51px 0, #FBF2DE 17px, transparent 17.5px)',
                backgroundSize: '68px 16px',
                backgroundRepeat: 'repeat-x',
              }}
            />
          </div>
        </div>

        <div className="px-5 sm:px-8 lg:px-10 pt-5 pb-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1 flex-1 min-w-0">
              <p className="text-xs font-semibold tracking-wide text-[#C83E4D]">
                Boutique Officielle · Sticky &amp; Kawaii
              </p>
              <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-[#6E3B63] leading-tight">
                {heroTitle}
              </h1>
              <p className="text-sm sm:text-base text-[#5C534A] leading-relaxed w-full">
                {heroDescription}
              </p>
            </div>

            {isAdmin && onOpenBV && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenBV('flash_sales')}
                  className="px-3.5 py-2 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#C83E4D] text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Ventes Flash</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenBV('import')}
                  className="px-3.5 py-2 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#532989]" />
                  <span>Importer SumUp</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenBV('products')}
                  className="px-4 py-2 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Gérer les produits (BV)</span>
                </button>
              </div>
            )}
          </div>

          {/* Collection List + Search & Sort */}
          <div className="pt-3 border-t border-[#E5DDD0] flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div
              className="w-full lg:w-[370px] shrink-0 bg-white border border-[#E5DDD0] rounded-2xl divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs"
              role="region"
              aria-label="Catégories de la boutique"
            >
              {allCollectionRows.map((row) => {
                const isActive = activeFilter === row.id;
                return (
                  <div
                    key={row.id}
                    className={`flex items-center justify-between gap-2 transition-colors ${
                      isActive
                        ? 'bg-[#C83E4D] text-white'
                        : row.isHidden
                        ? 'bg-[#FAF7F2] text-[#8E8478]'
                        : 'bg-white text-[#1E1B18] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onChangeFilter(row.id)}
                      className="flex-1 min-w-0 px-3.5 py-2.5 text-left text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        {row.id === 'flash' && <Zap className="w-3.5 h-3.5 shrink-0" />}
                        <span className={`truncate ${row.isHidden ? 'line-through opacity-75' : ''}`}>
                          {row.label}
                        </span>
                        {row.isHidden && (
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded shrink-0 ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-stone-200 text-[#5C534A]'
                            }`}
                          >
                            Masquée
                          </span>
                        )}
                      </span>
                      <span
                        className={`text-xs font-bold tabular-nums px-2 py-0.5 rounded-md shrink-0 ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[#FAF7F2] text-[#5C534A] border border-[#E5DDD0]'
                        }`}
                      >
                        {row.count}
                      </span>
                    </button>

                    {isAdmin && row.categoryKey && onToggleCategoryVisibility && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleCategoryVisibility(row.categoryKey!);
                        }}
                        title={
                          row.isHidden
                            ? `Rendre « ${row.label} » visible en boutique`
                            : `Rendre « ${row.label} » invisible en boutique`
                        }
                        aria-label={
                          row.isHidden
                            ? `Rendre ${row.label} visible`
                            : `Masquer ${row.label}`
                        }
                        className={`mr-2 p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                          isActive
                            ? 'border-white/30 text-white hover:bg-white/15'
                            : row.isHidden
                            ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                            : 'border-[#E5DDD0] bg-white text-[#5C534A] hover:text-[#C83E4D] hover:border-[#C83E4D]/50'
                        }`}
                      >
                        {row.isHidden ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 flex-1 lg:justify-end">
              <div className="relative flex-1 min-w-[190px] sm:max-w-xs">
                <Search className="w-4 h-4 text-[#8E8478] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un sticker, carnet..."
                  className="w-full pl-9 pr-3.5 py-2 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-xs sm:text-sm text-[#1E1B18] focus:outline-none select-text"
                />
              </div>

              <label className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#5C534A] cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="rounded border-[#D6CEC2] text-[#C83E4D] focus:ring-[#C83E4D]"
                />
                <span>En stock</span>
              </label>

              <div className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#8E8478] shrink-0" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  aria-label="Trier les produits"
                  className="bg-transparent text-xs font-semibold text-[#1E1B18] focus:outline-none cursor-pointer"
                >
                  <option value="featured">Mise en avant</option>
                  <option value="newest">Nouveautés</option>
                  <option value="price_asc">Prix croissant</option>
                  <option value="price_desc">Prix décroissant</option>
                  <option value="name">Ordre alphabétique</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Grid — ALWAYS 4 columns on desktop (lg:grid-cols-4) */}
      {visibleCatalogProducts.length === 0 ? (
        <section className="bg-white border border-[#E5DDD0] rounded-[28px] p-8 sm:p-12 text-center space-y-4 shadow-2xs">
          <div className="w-14 h-14 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] text-[#C83E4D] flex items-center justify-center mx-auto">
            <Package className="w-7 h-7" />
          </div>
          <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#1E1B18]">
            Aucun produit publié pour le moment
          </h2>
          <p className="text-sm text-[#5C534A] max-w-xl mx-auto leading-relaxed">
            {isAdmin
              ? 'Votre boutique ne contient aucun produit fictif. Ouvrez le Bureau de Vente (BV) pour importer vos véritables fiches SumUp ou créer votre premier article.'
              : 'La nouvelle vitrine est en cours de préparation avec nos créations de papeterie illustrée.'}
          </p>
          {isAdmin && onOpenBV && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOpenBV('import')}
                className="px-5 py-2.5 bg-[#532989] hover:bg-[#411E6E] text-white text-sm font-semibold rounded-full cursor-pointer inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Importer mes vrais produits SumUp</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenBV('products')}
                className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-semibold rounded-full cursor-pointer inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter un produit manuellement</span>
              </button>
            </div>
          )}
        </section>
      ) : filteredProducts.length === 0 ? (
        <section className="bg-white border border-[#E5DDD0] rounded-[28px] p-10 text-center space-y-3">
          {activeFilter !== 'all' &&
          activeFilter !== 'flash' &&
          hiddenCategorySet.has(activeFilter) ? (
            <>
              <p className="font-editorial text-lg font-bold text-[#1E1B18]">
                Cette catégorie est actuellement invisible sur la boutique
              </p>
              <p className="text-xs text-[#5C534A] max-w-md mx-auto">
                Tous les produits rattachés à « {SHOP_CATEGORY_LABELS[activeFilter].label} » sont également masqués pour vos visiteurs.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {isAdmin && onToggleCategoryVisibility && (
                  <button
                    type="button"
                    onClick={() => onToggleCategoryVisibility(activeFilter)}
                    className="px-4 py-2 bg-[#1E1B18] hover:bg-[#C83E4D] text-white rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Rendre la catégorie visible</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onChangeFilter('all')}
                  className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer"
                >
                  Voir tous les produits
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="font-editorial text-lg font-bold text-[#1E1B18]">
                Aucun article ne correspond à votre recherche
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setOnlyInStock(false);
                  onChangeFilter('all');
                }}
                className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer"
              >
                Réinitialiser les filtres
              </button>
            </>
          )}
        </section>
      ) : (
        <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {filteredProducts.map((product, idx) => {
            const totalStock = getEffectiveProductStock(product);
            const isOut = totalStock <= 0;
            const pricing = resolveEffectiveProductPricing(product, undefined, flashSales, nowMs);
            const tagStyle = TAG_COLOR_STYLES[product.tagColor || 'rose'] || TAG_COLOR_STYLES.rose;
            const countdown = pricing.endsAt ? formatCountdownRemaining(pricing.endsAt, nowMs) : null;
            const cardUpcoming = pricing.upcomingPromo;
            const cardUpcomingCountdown = cardUpcoming
              ? formatCountdownRemaining(cardUpcoming.startsAt, nowMs)
              : null;
            const cardUpcomingLabel = cardUpcoming
              ? cardUpcoming.discountType === 'percent'
                ? `−${cardUpcoming.discountPercent}%`
                : `−${formatPriceCents(cardUpcoming.discountAmountCents, currency)}`
              : null;

            return (
              <article
                key={product.id}
                onClick={() => {
                  onTrackProductClick?.(product.id);
                  onSelectProduct(product);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="group bg-white border border-[#E5DDD0] rounded-[22px] p-3 sm:p-3.5 flex flex-col justify-between h-full shadow-2xs hover:shadow-md hover:-translate-y-1 transition-all duration-200 cursor-pointer"
              >
                <div>
                  {/* Compact Thumbnail + Hanging Tag + Exclusive Graphic Ribbon */}
                  <div className="relative mb-3">
                    {/* Hanging Price Tag */}
                    <div
                      className="absolute top-0 right-2.5 -mt-[3px] z-20 flex flex-col items-center pointer-events-none animate-price-tag-swing"
                      style={{
                        animationDelay: `${(idx % 4) * 0.45}s`,
                        animationDuration: `${3.1 + (idx % 3) * 0.35}s`,
                      }}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full bg-white border-2 ${tagStyle.border} shadow-2xs`}
                      />
                      <span className={`w-[2px] h-1 -mt-0.5 ${tagStyle.cord}`} />
                      <span
                        className={`-mt-0.5 bg-white border-2 ${tagStyle.border} ${tagStyle.text} px-2.5 py-0.5 rounded-xl shadow-md font-editorial font-bold tabular-nums text-xs sm:text-sm whitespace-nowrap`}
                      >
                        {formatPriceCents(pricing.effectivePriceCents, currency)}
                      </span>
                    </div>

                    {/* Graphic Banner: NOUVEAUTÉ OR PROMO/FLASH — NEVER BOTH */}
                    {pricing.isNewActive && !pricing.hasDiscount ? (
                      <div className="absolute top-2 left-2 z-20 pointer-events-none">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#21463A] text-[#FFFDF9] border border-[#FFF8E7] shadow-sm text-[10px] font-bold uppercase tracking-wide">
                          <Sparkles className="w-3 h-3 text-[#F6D678]" />
                          <span>Nouveauté</span>
                        </span>
                      </div>
                    ) : pricing.hasDiscount ? (
                      <div className="absolute top-2 left-2 z-20 pointer-events-none flex flex-col items-start gap-1">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-white border border-[#FFF8E7] shadow-sm text-[10px] font-bold uppercase tracking-wide ${
                            pricing.discountSource === 'flash_sale' ? 'bg-[#B91C1C]' : 'bg-[#C83E4D]'
                          }`}
                        >
                          {pricing.discountSource === 'flash_sale' ? (
                            <Zap className="w-3 h-3 text-[#FDE047]" />
                          ) : (
                            <Tag className="w-3 h-3" />
                          )}
                          <span>
                            {pricing.discountSource === 'flash_sale' ? 'Flash ' : ''}−{pricing.discountPercent}%
                          </span>
                        </span>
                      </div>
                    ) : null}

                    <div className="aspect-[4/3] max-h-[190px] w-full rounded-xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5]">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.mainImageAlt || product.name}
                          referrerPolicy="no-referrer"
                          className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04] ${
                            isOut ? 'opacity-65 grayscale-[30%]' : ''
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-[#8E8478] p-4">
                          <Package className="w-9 h-9 mb-1 text-[#C83E4D]/50" />
                          <span className="text-[11px] font-medium text-center">{product.name}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Clean Metadata */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#5C534A] mb-1">
                    <span>{SHOP_CATEGORY_LABELS[product.category].shortLabel}</span>
                    {isOut && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#C83E4D]">Épuisé</span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <h2 className="font-editorial text-sm sm:text-base font-bold text-[#6E3B63] group-hover:text-[#C83E4D] transition-colors leading-snug line-clamp-2 min-w-0">
                      {product.name}
                    </h2>
                    {pricing.hasDiscount && countdown ? (
                      <span
                        title={
                          pricing.endsAt
                            ? `Fin de l'offre le ${formatParisDateTime(pricing.endsAt)}`
                            : undefined
                        }
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-50 border border-rose-300 text-[#9F1239] text-[10px] font-semibold tabular-nums shrink-0 whitespace-nowrap"
                      >
                        <Clock className="w-2.5 h-2.5 text-[#C83E4D] shrink-0" />
                        <span>
                          Fin {pricing.discountSource === 'flash_sale' ? 'flash' : 'promo'}{' '}
                          <strong className="font-bold text-[#C83E4D]">−{pricing.discountPercent}%</strong> dans{' '}
                          {countdown}
                        </span>
                      </span>
                    ) : cardUpcoming && cardUpcomingCountdown && cardUpcomingLabel ? (
                      <span
                        title={`${cardUpcoming.flashSaleTitle ? `${cardUpcoming.flashSaleTitle} · ` : ''}Début de l'offre ${cardUpcomingLabel} (soit ${formatPriceCents(cardUpcoming.futurePriceCents, currency)}) le ${formatParisDateTime(cardUpcoming.startsAt)}`}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-300 text-amber-950 text-[10px] font-semibold tabular-nums shrink-0 whitespace-nowrap"
                      >
                        <Clock className="w-2.5 h-2.5 text-[#C83E4D] shrink-0" />
                        <span>
                          Début {cardUpcoming.source === 'flash_sale' ? 'flash' : 'promo'}{' '}
                          <strong className="font-bold text-[#C83E4D]">{cardUpcomingLabel}</strong> dans{' '}
                          {cardUpcomingCountdown}
                        </span>
                      </span>
                    ) : null}
                  </div>

                  {product.shortDescription && (
                    <p className="mt-1 text-xs text-[#5C534A] line-clamp-2 leading-relaxed">
                      {product.shortDescription}
                    </p>
                  )}
                </div>

                {/* Actions Footer */}
                <div className="pt-3 mt-3 border-t border-[#E5DDD0]/70 space-y-2">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <div className="flex items-baseline gap-1.5 tabular-nums">
                      <span className="font-editorial text-sm sm:text-base font-bold text-[#1E1B18]">
                        {formatPriceCents(pricing.effectivePriceCents, currency)}
                      </span>
                      {pricing.hasDiscount && pricing.referencePriceCents > pricing.effectivePriceCents && (
                        <span className="text-[#8E8478] line-through text-[11px]">
                          {formatPriceCents(pricing.referencePriceCents, currency)}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-[#5C534A] inline-flex items-center gap-0.5 group-hover:text-[#C83E4D]">
                      <span>Voir</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isOut}
                    onClick={(e) => handleQuickAdd(e, product)}
                    className="w-full py-2 px-3 bg-[#C83E4D] hover:bg-[#A9313F] disabled:bg-stone-200 disabled:text-stone-500 text-white text-xs font-bold rounded-full transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 min-h-[38px]"
                  >
                    {addedFlashId === product.id ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Ajouté</span>
                      </>
                    ) : isOut ? (
                      <span>Rupture de stock</span>
                    ) : (
                      <>
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Ajouter au panier</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
