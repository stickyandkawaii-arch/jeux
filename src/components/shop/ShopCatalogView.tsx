import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ShoppingBag,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ArrowLeft,
  Check,
  Package,
  SlidersHorizontal,
  Edit3,
  Plus,
  Sparkles,
  Flame,
  ZoomIn,
  X,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import {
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
  getEffectiveProductWeightGrams,
  isProductNewActive,
  resolveProductPricing,
} from '../../utils/shopPricingEngine';
import { sanitizeRichHtml, stripHtmlToPlainText } from '../../utils/htmlSanitizer';
import { applyProductSeoMetadata } from '../../utils/shopSeoEngine';

export type ShopCatalogFilter = 'all' | ShopCollectionCategory;

interface ShopCatalogViewProps {
  products: ShopProduct[];
  flashSales?: ShopFlashSale[];
  activeFilter: ShopCatalogFilter;
  selectedProduct: ShopProduct | null;
  currency: string;
  isAdmin: boolean;
  isWinterTheme?: boolean;
  onChangeFilter: (filter: ShopCatalogFilter) => void;
  onSelectProduct: (product: ShopProduct | null) => void;
  onAddToCart: (productId: string, variantId?: string, quantity?: number) => void;
  onOpenBV?: (tab?: 'products' | 'import') => void;
  onOpenCart: () => void;
}

function formatCountdown(endMs: number, nowMs: number): string | null {
  const diff = endMs - nowMs;
  if (diff <= 0) return null;
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}j ${hours}h ${String(mins).padStart(2, '0')}m`;
  return `${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export const ShopCatalogView: React.FC<ShopCatalogViewProps> = ({
  products,
  flashSales = [],
  activeFilter,
  selectedProduct,
  currency,
  isAdmin,
  isWinterTheme = true,
  onChangeFilter,
  onSelectProduct,
  onAddToCart,
  onOpenBV,
  onOpenCart,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'newest' | 'price_asc' | 'price_desc' | 'name'>('featured');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyFeatured, setOnlyFeatured] = useState(false);
  const [addedFlashId, setAddedFlashId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const catDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (catDropdownRef.current && !catDropdownRef.current.contains(event.target as Node)) {
        setCatDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Detail view local state
  const [detailVariantId, setDetailVariantId] = useState<string>('');
  const [detailQty, setDetailQty] = useState<number>(1);
  const [detailGalleryIndex, setDetailGalleryIndex] = useState<number>(0);
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);

  // Live tick for flash sale countdowns
  useEffect(() => {
    const hasActiveFlash = flashSales.some((fs) => fs.status !== 'cancelled' && fs.endAt > Date.now());
    if (!hasActiveFlash) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [flashSales]);

  // Reset detail selection when product changes
  useEffect(() => {
    if (!selectedProduct) {
      setLightboxOpen(false);
      return;
    }
    const vars = Array.isArray(selectedProduct.variants) ? selectedProduct.variants : [];
    const firstInStock = vars.find((v) => v.stock > 0) || vars[0];
    setDetailVariantId(firstInStock?.id || '');
    setDetailQty(1);
    setDetailGalleryIndex(0);
    setLightboxOpen(false);
  }, [selectedProduct?.id]);

  // Apply real <head> SEO tags + Schema.org Product JSON-LD on product detail page
  useEffect(() => {
    if (!selectedProduct) return;
    const pricing = resolveProductPricing(selectedProduct, {
      variantId: detailVariantId || undefined,
      flashSales,
      nowMs,
    });
    const stock = getEffectiveProductStock(selectedProduct, detailVariantId || undefined);
    applyProductSeoMetadata(selectedProduct, pricing, currency, stock > 0);
  }, [selectedProduct, detailVariantId, flashSales, currency, nowMs]);

  const visibleCatalogProducts = useMemo(
    () => products.filter((p) => p.status === 'active'),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = visibleCatalogProducts.filter((p) => {
      if (activeFilter !== 'all' && p.category !== activeFilter) return false;
      if (onlyInStock && getEffectiveProductStock(p) <= 0) return false;
      if (onlyFeatured && !p.featured) return false;
      if (q) {
        const hay = `${p.name} ${p.shortDescription || ''} ${stripHtmlToPlainText(p.description)} ${p.sku || ''} ${p.collectionName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      const pa = resolveProductPricing(a, { flashSales, nowMs }).finalPriceCents;
      const pb = resolveProductPricing(b, { flashSales, nowMs }).finalPriceCents;
      if (sortBy === 'price_asc') return pa - pb;
      if (sortBy === 'price_desc') return pb - pa;
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'fr');
      if (sortBy === 'newest') return (b.createdAt || 0) - (a.createdAt || 0);
      const fa = (a.featured ? 2 : 0) + (isProductNewActive(a, nowMs) ? 1 : 0);
      const fb = (b.featured ? 2 : 0) + (isProductNewActive(b, nowMs) ? 1 : 0);
      if (fb !== fa) return fb - fa;
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });
    return sorted;
  }, [visibleCatalogProducts, activeFilter, onlyInStock, onlyFeatured, searchQuery, sortBy, flashSales, nowMs]);

  const handleQuickAdd = (e: React.MouseEvent, product: ShopProduct) => {
    e.stopPropagation();
    const firstAvailableVariant =
      Array.isArray(product.variants) && product.variants.length > 0
        ? product.variants.find((v) => v.stock > 0) || product.variants[0]
        : undefined;
    if (getEffectiveProductStock(product, firstAvailableVariant?.id) <= 0) return;

    onAddToCart(product.id, firstAvailableVariant?.id, 1);
    setAddedFlashId(product.id);
    setTimeout(() => setAddedFlashId((prev) => (prev === product.id ? null : prev)), 1500);
  };

  // =========================================================================
  // REDESIGNED PRODUCT DETAIL PAGE (COMPACT IMAGE, LIGHTBOX, DYNAMIC VARIANTS)
  // =========================================================================
  if (selectedProduct) {
    const variants = Array.isArray(selectedProduct.variants) ? selectedProduct.variants : [];
    const activeVariant =
      variants.length > 0
        ? variants.find((v) => v.id === detailVariantId) || variants[0]
        : undefined;
    const effectiveVariantId = activeVariant?.id;

    const pricing = resolveProductPricing(selectedProduct, {
      variantId: effectiveVariantId,
      flashSales,
      nowMs,
    });
    const availableStock = getEffectiveProductStock(selectedProduct, effectiveVariantId);
    const weightGrams = getEffectiveProductWeightGrams(selectedProduct, effectiveVariantId);
    const activeSku = activeVariant?.sku || selectedProduct.sku;
    const isOutOfStock = availableStock <= 0;
    const isLowStock = !isOutOfStock && availableStock <= (selectedProduct.lowStockThreshold ?? 3);

    // Build image gallery with SEO alt texts (including variant image if defined)
    const rawGallery: { url: string; alt: string }[] = [];
    const pushImg = (url?: string, alt?: string) => {
      if (!url || !url.trim()) return;
      if (rawGallery.some((g) => g.url === url.trim())) return;
      rawGallery.push({ url: url.trim(), alt: alt?.trim() || selectedProduct.name });
    };
    if (activeVariant?.imageUrl) {
      pushImg(activeVariant.imageUrl, `${selectedProduct.name} - ${activeVariant.label}`);
    }
    pushImg(selectedProduct.imageUrl, selectedProduct.imageAlt || selectedProduct.name);
    if (Array.isArray(selectedProduct.galleryItems) && selectedProduct.galleryItems.length > 0) {
      selectedProduct.galleryItems.forEach((gi, i) =>
        pushImg(gi.url, gi.alt || `${selectedProduct.name} photo ${i + 2}`)
      );
    } else if (Array.isArray(selectedProduct.galleryUrls)) {
      selectedProduct.galleryUrls.forEach((u, i) =>
        pushImg(u, `${selectedProduct.name} photo ${i + 2}`)
      );
    }

    const safeIdx = Math.min(detailGalleryIndex, Math.max(0, rawGallery.length - 1));
    const activeImg = rawGallery[safeIdx] || null;
    const categoryMeta = SHOP_CATEGORY_LABELS[selectedProduct.category];
    const flashCountdown = pricing.flashSaleEndAt ? formatCountdown(pricing.flashSaleEndAt, nowMs) : null;

    const relatedProducts = visibleCatalogProducts
      .filter((p) => p.id !== selectedProduct.id && p.category === selectedProduct.category)
      .slice(0, 4);

    const sanitizedDescription = sanitizeRichHtml(
      selectedProduct.description && /<[a-z][\s\S]*>/i.test(selectedProduct.description)
        ? selectedProduct.description
        : (selectedProduct.description || '').replace(/\n/g, '<br/>')
    );

    return (
      <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#5C534A]">
            <button
              type="button"
              onClick={() => onSelectProduct(null)}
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
              <span>Modifier dans le BV</span>
            </button>
          )}
        </div>

        {/* Side-by-side Main Card on Tablet & Desktop with Compact Main Image */}
        <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-4 sm:p-6 lg:p-7 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-7 items-start">
          {/* Left: Compact Gallery with Click-to-Zoom */}
          <div className="md:col-span-5 lg:col-span-4 space-y-2.5 max-w-[300px] md:max-w-[320px] lg:max-w-[360px] mx-auto md:mx-0 w-full">
            <div
              onClick={() => activeImg && setLightboxOpen(true)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && activeImg) {
                  e.preventDefault();
                  setLightboxOpen(true);
                }
              }}
              className="group aspect-square w-full rounded-2xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] relative cursor-zoom-in"
              title="Cliquer pour agrandir la photo"
            >
              {activeImg ? (
                <img
                  src={activeImg.url}
                  alt={activeImg.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-[#8E8478] p-8">
                  <Package className="w-10 h-10 mb-2 text-[#C83E4D]/60" />
                  <span className="text-xs font-medium">{selectedProduct.name}</span>
                </div>
              )}

              {/* Graphic Banners */}
              {pricing.isNewActive && (
                <div className="absolute top-3 left-3 bg-[#21463A] text-white px-3 py-1 rounded-lg text-[11px] font-black tracking-wider uppercase shadow-md">
                  NOUVEAUTÉ
                </div>
              )}
              {!pricing.isNewActive && pricing.hasPromo && (
                <div className="absolute top-3 left-3 bg-[#C83E4D] text-white px-3 py-1 rounded-lg text-[11px] font-black tracking-wider uppercase shadow-md inline-flex items-center gap-1">
                  {pricing.promoSource === 'flash_sale' && <Flame className="w-3.5 h-3.5" />}
                  <span>
                    {pricing.promoSource === 'flash_sale' ? 'VENTE FLASH' : 'PROMOTION'}
                    {pricing.discountPercent ? ` −${pricing.discountPercent}%` : ''}
                  </span>
                </div>
              )}

              {activeImg && (
                <div className="absolute bottom-3 right-3 bg-white/90 backdrop-blur-xs text-[#1E1B18] px-2.5 py-1 rounded-lg text-[11px] font-bold shadow-sm inline-flex items-center gap-1 opacity-90 group-hover:opacity-100">
                  <ZoomIn className="w-3.5 h-3.5 text-[#C83E4D]" />
                  <span>Agrandir</span>
                </div>
              )}

              {isOutOfStock && (
                <div className="absolute top-3 right-3 bg-[#1E1B18]/90 text-white px-3 py-1 rounded-lg text-[11px] font-bold">
                  Épuisé
                </div>
              )}
            </div>

            {rawGallery.length > 1 && (
              <div className="grid grid-cols-5 gap-2">
                {rawGallery.map((img, idx) => (
                  <button
                    key={img.url + idx}
                    type="button"
                    onClick={() => setDetailGalleryIndex(idx)}
                    className={`aspect-square rounded-xl overflow-hidden border-2 transition-all cursor-pointer bg-[#F4EBE4] ${
                      safeIdx === idx
                        ? 'border-[#C83E4D] ring-2 ring-[#C83E4D]/20'
                        : 'border-[#EAE0D5] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.alt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Purchase & Rich Details */}
          <div className="md:col-span-7 lg:col-span-8 space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C534A] font-semibold">
                <span className="text-[#C83E4D]">{categoryMeta.label}</span>
                {selectedProduct.collectionName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{selectedProduct.collectionName}</span>
                  </>
                )}
                {activeSku && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-postal-mono tabular-nums">Réf. {activeSku}</span>
                  </>
                )}
              </div>

              <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18] leading-tight">
                {selectedProduct.name}
              </h1>

              {selectedProduct.shortDescription && (
                <p className="text-sm text-[#5C534A] leading-relaxed">
                  {selectedProduct.shortDescription}
                </p>
              )}
            </div>

            {/* Flash Sale Countdown Banner */}
            {pricing.promoSource === 'flash_sale' && flashCountdown && (
              <div className="p-3 rounded-xl bg-[#FFF3F4] border border-[#F5C2C7] flex flex-wrap items-center justify-between gap-2 text-xs text-[#9E2434]">
                <span className="font-bold inline-flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-[#C83E4D]" />
                  <span>{pricing.promoLabel || 'Vente flash en cours'}</span>
                </span>
                <span className="font-postal-mono font-bold inline-flex items-center gap-1 tabular-nums">
                  <Clock className="w-3.5 h-3.5" /> Fin dans {flashCountdown}
                </span>
              </div>
            )}

            {/* Price & Availability Box */}
            <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18] tabular-nums">
                    {formatPriceCents(pricing.finalPriceCents, currency)}
                  </span>
                  {pricing.hasPromo && pricing.referencePriceCents && pricing.referencePriceCents > pricing.finalPriceCents && (
                    <span className="text-sm text-[#8E8478] line-through tabular-nums">
                      {formatPriceCents(pricing.referencePriceCents, currency)}
                    </span>
                  )}
                  {pricing.hasPromo && pricing.discountPercent && (
                    <span className="text-xs font-black text-[#C83E4D] bg-[#FFF0F2] border border-[#F5C2C7] px-2 py-0.5 rounded-md tabular-nums">
                      −{pricing.discountPercent}%
                    </span>
                  )}
                </div>
                {pricing.hasPromo && pricing.referencePriceCents && (
                  <p className="text-[11px] text-[#7D746A]">
                    Prix de référence le plus bas des 30 derniers jours :{' '}
                    {formatPriceCents(pricing.referencePriceCents, currency)}
                  </p>
                )}
              </div>

              <div className="text-xs font-bold tabular-nums">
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

            {/* Variants Selector */}
            {variants.length > 0 && (
              <div className="space-y-2">
                <span className="block text-xs font-bold text-[#1E1B18]">
                  Choisis ta déclinaison :
                </span>
                <div className="flex flex-wrap gap-2">
                  {variants.map((v) => {
                    const isSelected = activeVariant?.id === v.id;
                    const vOut = v.stock <= 0;
                    const vPricing = resolveProductPricing(selectedProduct, {
                      variantId: v.id,
                      flashSales,
                      nowMs,
                    });
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setDetailVariantId(v.id);
                          setDetailQty(1);
                          setDetailGalleryIndex(0);
                        }}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          isSelected
                            ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                            : vOut
                            ? 'bg-stone-50 text-stone-400 border-stone-200 line-through'
                            : 'bg-white text-[#1E1B18] border-[#D6CEC2] hover:border-[#C83E4D]'
                        }`}
                      >
                        <span>{v.label}</span>
                        <span className="ml-1.5 opacity-85 tabular-nums">
                          ({formatPriceCents(vPricing.finalPriceCents, currency)})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity + Add to Cart */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="inline-flex items-center justify-between border border-[#D6CEC2] bg-[#FAF7F2] rounded-xl px-1.5 min-h-[46px]">
                <button
                  type="button"
                  disabled={detailQty <= 1 || isOutOfStock}
                  onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                  className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white text-[#1E1B18] font-bold disabled:opacity-40 cursor-pointer"
                  aria-label="Diminuer la quantité"
                >
                  −
                </button>
                <span className="px-3.5 font-bold text-sm tabular-nums text-[#1E1B18]">{detailQty}</span>
                <button
                  type="button"
                  disabled={isOutOfStock || detailQty >= availableStock}
                  onClick={() => setDetailQty((q) => Math.min(availableStock, q + 1))}
                  className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white text-[#1E1B18] font-bold disabled:opacity-40 cursor-pointer"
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
                className="flex-1 px-5 py-3 bg-[#C83E4D] hover:bg-[#A9313F] disabled:bg-stone-300 disabled:text-stone-500 text-white text-sm font-bold rounded-full shadow-[0_3px_0_#8B2235] disabled:shadow-none transition-all cursor-pointer inline-flex items-center justify-center gap-2 min-h-[46px]"
              >
                {addedFlashId === selectedProduct.id ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Ajouté au panier !</span>
                  </>
                ) : isOutOfStock ? (
                  <span>Rupture de stock</span>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span>
                      Ajouter au panier · {formatPriceCents(pricing.finalPriceCents * detailQty, currency)}
                    </span>
                  </>
                )}
              </button>

              {addedFlashId === selectedProduct.id && (
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="px-4 py-3 bg-[#21463A] hover:bg-[#19372D] text-white text-xs sm:text-sm font-bold rounded-full cursor-pointer whitespace-nowrap min-h-[46px]"
                >
                  Voir mon panier
                </button>
              )}
            </div>

            {/* Legal Retraction Exception Notice (Art. L221-28) */}
            {selectedProduct.retractionException && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Exception légale au droit de rétractation</p>
                  <p className="text-[11px] leading-relaxed mt-0.5">
                    {selectedProduct.retractionExceptionReason ||
                      'Conformément à l’article L221-28 du Code de la consommation, cet article personnalisé ou numérique ne bénéficie pas du droit de rétractation une fois fabriqué ou livré.'}
                  </p>
                </div>
              </div>
            )}

            {/* Sanitized Rich Description */}
            <div className="pt-4 border-t border-[#E5DDD0] space-y-2">
              <h2 className="font-editorial text-base font-bold text-[#1E1B18]">
                Description détaillée
              </h2>
              <div
                className="text-sm text-[#5C534A] leading-relaxed prose prose-sm max-w-none [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-[#1E1B18] [&_h2]:mt-3 [&_h3]:text-sm [&_h3]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-[#C83E4D] [&_a]:underline"
                dangerouslySetInnerHTML={{ __html: sanitizedDescription }}
              />
              <div className="pt-2 flex flex-wrap items-center gap-3 text-[11px] text-[#7D746A]">
                {weightGrams > 0 && <span>Poids indicatif : {weightGrams} g</span>}
                <span>· Préparé à la main par mes soins · Paiement sécurisé SumUp</span>
              </div>
            </div>
          </div>
        </div>

        {/* Related Products (4 compact columns) */}
        {relatedProducts.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#1E1B18]">
              Tu aimeras aussi
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {relatedProducts.map((rel) => {
                const relPrice = resolveProductPricing(rel, { flashSales, nowMs });
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => {
                      onSelectProduct(rel);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="group bg-white border border-[#E5DDD0] rounded-2xl p-2.5 text-left hover:-translate-y-0.5 transition-transform cursor-pointer flex flex-col"
                  >
                    <div className="aspect-square rounded-xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] mb-2">
                      {rel.imageUrl ? (
                        <img
                          src={rel.imageUrl}
                          alt={rel.imageAlt || rel.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                          <Package className="w-7 h-7" />
                        </div>
                      )}
                    </div>
                    <p className="font-editorial text-xs sm:text-sm font-bold text-[#21463A] group-hover:text-[#C83E4D] line-clamp-1">
                      {rel.name}
                    </p>
                    <p className="text-xs font-bold text-[#1E1B18] tabular-nums mt-0.5">
                      {formatPriceCents(relPrice.finalPriceCents, currency)}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Click-to-Zoom Lightbox Modal */}
        {lightboxOpen && activeImg && (
          <div
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-[95] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Agrandissement photo produit"
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>

            {rawGallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDetailGalleryIndex((idx) => (idx - 1 + rawGallery.length) % rawGallery.length);
                  }}
                  className="absolute left-3 sm:left-6 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Image précédente"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDetailGalleryIndex((idx) => (idx + 1) % rawGallery.length);
                  }}
                  className="absolute right-3 sm:right-6 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Image suivante"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-3xl max-h-[85vh] flex flex-col items-center gap-3"
            >
              <img
                src={activeImg.url}
                alt={activeImg.alt}
                referrerPolicy="no-referrer"
                className="max-h-[78vh] max-w-full rounded-2xl object-contain shadow-2xl bg-white"
              />
              <p className="text-xs text-white/85 font-medium text-center">
                {activeImg.alt} ({safeIdx + 1}/{rawGallery.length})
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // COMPACT 4-COLUMN CATALOG GRID VIEW
  // =========================================================================
  const heroTitle =
    activeFilter === 'all'
      ? 'Tous les produits de l’atelier'
      : SHOP_CATEGORY_LABELS[activeFilter].label;
  const heroDescription =
    activeFilter === 'all'
      ? 'Papeterie illustrée, stickers originaux, cartes postales et créations fabriquées avec soin.'
      : SHOP_CATEGORY_LABELS[activeFilter].description;

  const activeFlashBanner = flashSales.find(
    (fs) => fs.status !== 'cancelled' && nowMs >= fs.startAt && nowMs <= fs.endAt
  );
  const bannerCountdown = activeFlashBanner ? formatCountdown(activeFlashBanner.endAt, nowMs) : null;

  const collectionOptions: { id: ShopCatalogFilter; label: string; description: string; count: number }[] = [
    {
      id: 'all',
      label: 'Tous les produits',
      description: 'Tout le catalogue de la boutique',
      count: visibleCatalogProducts.length,
    },
    {
      id: 'collections_actuelles',
      label: 'Collections actuelles',
      description: 'Les séries du moment',
      count: visibleCatalogProducts.filter((p) => p.category === 'collections_actuelles').length,
    },
    {
      id: 'anciennes_collections',
      label: 'Anciennes collections',
      description: 'Éditions précédentes disponibles',
      count: visibleCatalogProducts.filter((p) => p.category === 'anciennes_collections').length,
    },
    {
      id: 'hors_collections',
      label: 'Hors collections',
      description: 'Créations indépendantes et coups de cœur',
      count: visibleCatalogProducts.filter((p) => p.category === 'hors_collections').length,
    },
  ];
  const currentCatOption =
    collectionOptions.find((opt) => opt.id === activeFilter) || collectionOptions[0];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6 space-y-6">
      {/* Storefront Header Card */}
      <section className="rounded-[24px] shadow-sm border border-[#EBDAD3] bg-gradient-to-b from-[#FFFDF9] via-[#FFF9F4] to-[#FDF2EE]">
        <div className="relative w-full select-none rounded-t-[23px] overflow-hidden" aria-hidden="true">
          <div
            className="h-5 sm:h-6 w-full"
            style={{
              background: isWinterTheme
                ? 'repeating-linear-gradient(90deg, #B82E3D 0px, #B82E3D 34px, #FBF4E4 34px, #FBF4E4 68px)'
                : 'repeating-linear-gradient(90deg, #C83E4D 0px, #C83E4D 34px, #FBF2DE 34px, #FBF2DE 68px)',
            }}
          />
          <div className="h-3 w-full overflow-hidden flex" style={{ marginTop: '-1px' }}>
            <div
              className="w-full h-full"
              style={{
                backgroundImage: isWinterTheme
                  ? 'radial-gradient(circle at 17px 0, #B82E3D 17px, transparent 17.5px), radial-gradient(circle at 51px 0, #FBF4E4 17px, transparent 17.5px)'
                  : 'radial-gradient(circle at 17px 0, #C83E4D 17px, transparent 17.5px), radial-gradient(circle at 51px 0, #FBF2DE 17px, transparent 17.5px)',
                backgroundSize: '68px 14px',
                backgroundRepeat: 'repeat-x',
              }}
            />
          </div>
        </div>

        <div className="px-5 sm:px-7 pt-4 pb-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
            <div className="space-y-1 flex-1 min-w-0">
              <p className="text-xs font-semibold tracking-wide text-[#C83E4D]">
                Boutique Officielle · Sticky &amp; Kawaii
              </p>
              <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A] leading-tight">
                {heroTitle}
              </h1>
              <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">{heroDescription}</p>
            </div>

            {isAdmin && onOpenBV && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                  className="px-3.5 py-2 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Gérer les produits (BV)</span>
                </button>
              </div>
            )}
          </div>

          {activeFlashBanner && bannerCountdown && (
            <div className="p-3 rounded-xl bg-[#C83E4D] text-white flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold inline-flex items-center gap-2">
                <Flame className="w-4 h-4 shrink-0" />
                <span>
                  Vente Flash : {activeFlashBanner.name} (−
                  {activeFlashBanner.discountType === 'percent'
                    ? `${activeFlashBanner.discountValue}%`
                    : formatPriceCents(activeFlashBanner.discountValue, currency)}
                  )
                </span>
              </span>
              <span className="font-postal-mono font-bold bg-white/15 px-2.5 py-1 rounded-lg tabular-nums">
                Termine dans {bannerCountdown}
              </span>
            </div>
          )}

          {/* Filters Row: Category Dropdown (left of search), Search, Stock, Featured, Sort */}
          <div className="pt-3 border-t border-[#E5DDD0] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
              {/* Collections Dropdown right to the left of search */}
              <div className="relative shrink-0" ref={catDropdownRef}>
                <button
                  type="button"
                  onClick={() => setCatDropdownOpen((o) => !o)}
                  aria-expanded={catDropdownOpen}
                  aria-haspopup="listbox"
                  className="inline-flex items-center justify-between gap-3 min-w-[205px] px-3.5 py-2 rounded-xl bg-white border border-[#D6CEC2] hover:border-[#C83E4D] text-xs sm:text-sm font-bold text-[#1E1B18] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <span className="w-2 h-2 rounded-full bg-[#C83E4D] shrink-0" />
                    <span className="truncate">{currentCatOption.label}</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#5C534A] transition-transform shrink-0 ${
                      catDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {catDropdownOpen && (
                  <div
                    role="listbox"
                    className="absolute left-0 mt-2 w-72 rounded-2xl bg-white border border-[#E5DDD0] shadow-xl py-1.5 z-50"
                  >
                    {collectionOptions.map((opt) => {
                      const isSelected = opt.id === activeFilter;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            onChangeFilter(opt.id);
                            setCatDropdownOpen(false);
                          }}
                          className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#FFF5F6] text-[#C83E4D]'
                              : 'text-[#1E1B18] hover:bg-[#FAF7F2]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold truncate">{opt.label}</p>
                            <p className="text-[11px] text-[#7D746A] truncate">{opt.description}</p>
                          </div>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-[#FAF7F2] border border-[#E5DDD0] text-[#5C534A] tabular-nums shrink-0">
                            {opt.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un sticker, carnet, collection..."
                  className="w-full pl-9 pr-3 py-2 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-xs sm:text-sm text-[#1E1B18] focus:outline-none select-text"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#5C534A] cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="accent-[#C83E4D]"
                />
                <span>En stock</span>
              </label>

              <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#5C534A] cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={onlyFeatured}
                  onChange={(e) => setOnlyFeatured(e.target.checked)}
                  className="accent-[#C83E4D]"
                />
                <span>Mis en avant</span>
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

      {/* Product Grid: Always 4 columns on desktop (2 mobile, 3 tablet, 4 desktop), uniform height */}
      {visibleCatalogProducts.length === 0 ? (
        <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-8 sm:p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] text-[#C83E4D] flex items-center justify-center mx-auto">
            <Package className="w-6 h-6" />
          </div>
          <h2 className="font-editorial text-xl font-bold text-[#1E1B18]">
            Aucun produit publié pour le moment
          </h2>
          <p className="text-sm text-[#5C534A] max-w-xl mx-auto">
            {isAdmin
              ? 'Ouvre le Bureau de Vente (BV) pour importer tes produits SumUp ou créer ton premier article.'
              : 'La boutique est en cours de préparation avec nos créations de papeterie illustrée.'}
          </p>
        </section>
      ) : filteredProducts.length === 0 ? (
        <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-8 text-center space-y-3">
          <p className="font-editorial text-lg font-bold text-[#1E1B18]">
            Aucun article ne correspond à ta recherche
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setOnlyInStock(false);
              setOnlyFeatured(false);
              onChangeFilter('all');
            }}
            className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer"
          >
            Réinitialiser les filtres
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4 lg:gap-5">
          {filteredProducts.map((product) => {
            const totalStock = getEffectiveProductStock(product);
            const isOut = totalStock <= 0;
            const pricing = resolveProductPricing(product, { flashSales, nowMs });
            const cardSummary =
              product.shortDescription?.trim() ||
              stripHtmlToPlainText(product.description || '').slice(0, 95);
            const cardCountdown = pricing.flashSaleEndAt
              ? formatCountdown(pricing.flashSaleEndAt, nowMs)
              : null;

            return (
              <article
                key={product.id}
                onClick={() => {
                  onSelectProduct(product);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="group bg-white border border-[#E5DDD0] rounded-[20px] p-3 flex flex-col h-full shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
              >
                {/* Compact Square Thumbnail + Graphic Overlay Banners */}
                <div className="relative mb-2.5 aspect-square w-full rounded-xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5]">
                  {product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt={product.imageAlt || product.name}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04] ${
                        isOut ? 'opacity-60 grayscale-[35%]' : ''
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-[#8E8478] p-3">
                      <Package className="w-8 h-8 mb-1 text-[#C83E4D]/50" />
                      <span className="text-[11px] font-medium text-center line-clamp-2">{product.name}</span>
                    </div>
                  )}

                  {pricing.isNewActive && (
                    <div className="absolute top-2 left-2 bg-[#21463A] text-white px-2 py-0.5 rounded-md text-[10px] font-black tracking-wider uppercase shadow-sm">
                      NOUVEAUTÉ
                    </div>
                  )}

                  {!pricing.isNewActive && pricing.hasPromo && (
                    <div className="absolute top-2 left-2 bg-[#C83E4D] text-white px-2 py-0.5 rounded-md text-[10px] font-black tracking-wider uppercase shadow-sm inline-flex items-center gap-1">
                      {pricing.promoSource === 'flash_sale' && <Flame className="w-3 h-3" />}
                      <span>
                        {pricing.promoSource === 'flash_sale' ? 'FLASH' : 'PROMO'}
                        {pricing.discountPercent ? ` −${pricing.discountPercent}%` : ''}
                      </span>
                    </div>
                  )}

                  {isOut && (
                    <div className="absolute top-2 right-2 bg-[#1E1B18]/85 text-white px-2 py-0.5 rounded-md text-[10px] font-bold">
                      Épuisé
                    </div>
                  )}

                  {cardCountdown && !pricing.isNewActive && (
                    <div className="absolute inset-x-0 bottom-0 bg-[#1E1B18]/80 text-white text-[10px] font-postal-mono font-bold px-2 py-1 text-center tabular-nums">
                      Fin : {cardCountdown}
                    </div>
                  )}
                </div>

                {/* Card Body (Uniform Flex Grow) */}
                <div className="flex-1 flex flex-col">
                  <p className="text-[10px] font-semibold text-[#7D746A] truncate mb-0.5">
                    {SHOP_CATEGORY_LABELS[product.category].shortLabel}
                    {product.collectionName ? ` · ${product.collectionName}` : ''}
                  </p>

                  <h2 className="font-editorial text-sm sm:text-[15px] font-bold text-[#21463A] group-hover:text-[#C83E4D] transition-colors leading-snug line-clamp-2 min-h-[2.4rem]">
                    {product.name}
                  </h2>

                  <p className="mt-1 text-[11px] sm:text-xs text-[#5C534A] line-clamp-2 leading-relaxed min-h-[2rem]">
                    {cardSummary || 'Création illustrée préparée à la main.'}
                  </p>
                </div>

                {/* Card Footer (Aligned at bottom across all cards) */}
                <div className="pt-2.5 mt-2.5 border-t border-[#E5DDD0]/70 space-y-2">
                  <div className="flex items-baseline justify-between gap-1.5">
                    <div className="flex items-baseline gap-1.5 tabular-nums flex-wrap">
                      <span className="font-editorial text-sm sm:text-base font-bold text-[#1E1B18]">
                        {formatPriceCents(pricing.finalPriceCents, currency)}
                      </span>
                      {pricing.hasPromo && pricing.referencePriceCents && pricing.referencePriceCents > pricing.finalPriceCents && (
                        <span className="text-[11px] text-[#8E8478] line-through">
                          {formatPriceCents(pricing.referencePriceCents, currency)}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-[#7D746A] group-hover:text-[#C83E4D] inline-flex items-center shrink-0">
                      Voir <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isOut}
                    onClick={(e) => handleQuickAdd(e, product)}
                    className="w-full py-2 px-3 bg-[#C83E4D] hover:bg-[#A9313F] disabled:bg-stone-200 disabled:text-stone-500 text-white text-xs font-bold rounded-full transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    {addedFlashId === product.id ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Ajouté !</span>
                      </>
                    ) : isOut ? (
                      <span>Rupture</span>
                    ) : (
                      <>
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Ajouter</span>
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
