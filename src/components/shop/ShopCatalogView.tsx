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
  Star,
  MessageSquare,
  CheckCircle2,
  Send,
  Heart,
  Gift,
  Crop,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  ShopCartItem,
  ShopCollectionCategory,
  ShopFlashSale,
  ShopOrder,
  ShopProduct,
  ShopProductReview,
  ShopStoreSettings,
  ShopWishlistItem,
} from '../../types';
import {
  SHOP_CATEGORY_LABELS,
  formatPriceCents,
  getEffectiveProductStock,
  isShopProductVisible,
} from '../../data/defaultShopSettings';
import {
  doesFlashSaleTargetProduct,
  findUpcomingFlashSaleForProduct,
  getEffectiveProductWeightGrams,
  getFlashSaleStatus,
  isProductNewActive,
  resolveProductCardPricing,
  resolveProductPricing,
} from '../../utils/shopPricingEngine';
import { sanitizeRichHtml, stripHtmlToPlainText } from '../../utils/htmlSanitizer';
import { applyProductSeoMetadata } from '../../utils/shopSeoEngine';
import { loadShopReviews, saveShopReview } from '../../utils/shopDataService';
import { useSiteTheme } from '../../utils/siteTheme';
import {
  getShopProductThumbnailCrop,
  getThumbnailCropStyle,
  withShopProductThumbnailCrop,
} from '../../utils/thumbnailCrop';
import {
  getOptimizedProductImageUrl,
  handleOptimizedImageError,
} from '../../utils/fastBootstrapAndPreload';
import { ThumbnailCropModal } from '../common/ThumbnailCropModal';
import { ProductDraftConfirmModal } from '../common/ProductDraftConfirmModal';
import {
  buildCatalogProductMap,
  buildCentralizedFormatCatalog,
  doesProductMatchFormatFilter,
  getBidirectionalFormatOptionsForProduct,
  getEffectiveVariantMode,
  resolveVariantDisplayLabel,
  resolveVariantImageUrl,
} from '../../utils/illustrationVariants';
import { CustomBoxConfigurator } from './CustomBoxConfigurator';
import { getChristmasDeliveryNotice } from '../../utils/seasonalNotices';
import { ProductQuickEditModal } from './ProductQuickEditModal';
import {
  AnimatedCountdownBoxes,
  FlashSaleHeroBanner,
  ProductCardFlashNotice,
  UpcomingFlashSaleAlertBox,
} from './FlashSaleCountdown';
import {
  CandyCaneRibbonTrim,
  ChaletAwningStrip,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';
import { DirectText } from '../common/DirectEditPrimitives';
import { TreasureHuntProductStar } from './TreasureHuntProductStar';
import { navigateToPath } from '../../utils/appRouter';
import { getTreasureHuntReturnPath } from '../../utils/treasureHuntService';

export type ShopCatalogFilter = 'all' | ShopCollectionCategory | string;

interface ShopCatalogViewProps {
  products: ShopProduct[];
  settings?: ShopStoreSettings;
  flashSales?: ShopFlashSale[];
  customCategories?: string[];
  orders?: ShopOrder[];
  wishlist?: ShopWishlistItem[];
  editingBoxCartItem?: ShopCartItem | null;
  currentUserEmail?: string;
  currentUserName?: string;
  activeFilter: ShopCatalogFilter;
  selectedProduct: ShopProduct | null;
  currency: string;
  isAdmin: boolean;
  isWinterTheme?: boolean;
  directEditMode?: boolean;
  catalogCopy?: {
    eyebrow?: string;
    heroTitle?: string;
    heroDescription?: string;
    giftCardButtonLabel?: string;
  };
  onUpdateCatalogCopy?: (patch: Partial<{
    eyebrow: string;
    heroTitle: string;
    heroDescription: string;
    giftCardButtonLabel: string;
  }>) => void;
  onChangeFilter: (filter: ShopCatalogFilter) => void;
  onSelectProduct: (product: ShopProduct | null) => void;
  onAddToCart: (productId: string, variantId?: string, quantity?: number) => void;
  onAddBoxToCart?: (item: ShopCartItem, replaceCartLineId?: string) => void;
  onCancelEditBox?: () => void;
  onToggleWishlist?: (productId: string, variantId?: string) => void;
  onOpenGiftCard?: () => void;
  onOpenBV?: (tab?: 'products' | 'import', productId?: string) => void;
  onOpenCart: () => void;
  onSaveProduct?: (product: ShopProduct) => Promise<void> | void;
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
  settings,
  flashSales = [],
  customCategories = [],
  orders = [],
  wishlist = [],
  editingBoxCartItem = null,
  currentUserEmail = '',
  currentUserName = '',
  activeFilter,
  selectedProduct,
  currency,
  isAdmin,
  isWinterTheme = true,
  directEditMode = false,
  catalogCopy,
  onUpdateCatalogCopy,
  onChangeFilter,
  onSelectProduct,
  onAddToCart,
  onAddBoxToCart,
  onCancelEditBox,
  onToggleWishlist,
  onOpenGiftCard,
  onOpenBV,
  onOpenCart,
  onSaveProduct,
}) => {
  const siteTheme = useSiteTheme();
  const isNoelTheme = siteTheme === 'noel';
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTypeFilter, setActiveTypeFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'name'>('newest');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [activeFlashFilterSaleId, setActiveFlashFilterSaleId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const PRODUCTS_PER_PAGE = 16;
  const [addedFlashId, setAddedFlashId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const catDropdownRef = useRef<HTMLDivElement | null>(null);
  const catalogGridRef = useRef<HTMLDivElement | null>(null);
  const reviewsSectionRef = useRef<HTMLElement | null>(null);
  const [cropProductTarget, setCropProductTarget] = useState<ShopProduct | null>(null);
  const [draftConfirmProduct, setDraftConfirmProduct] = useState<ShopProduct | null>(null);
  const [quickEditProduct, setQuickEditProduct] = useState<ShopProduct | null>(null);

  // Product reviews state
  const [allReviews, setAllReviews] = useState<ShopProductReview[]>([]);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [reviewName, setReviewName] = useState<string>(currentUserName || '');
  const [reviewEmail, setReviewEmail] = useState<string>(currentUserEmail || '');
  const [reviewTitle, setReviewTitle] = useState<string>('');
  const [reviewComment, setReviewComment] = useState<string>('');
  const [reviewSubmitting, setReviewSubmitting] = useState<boolean>(false);
  const [reviewSubmittedMsg, setReviewSubmittedMsg] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [showReviewForm, setShowReviewForm] = useState<boolean>(false);

  useEffect(() => {
    loadShopReviews()
      .then((list) => {
        if (Array.isArray(list)) setAllReviews(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (currentUserEmail && !reviewEmail) setReviewEmail(currentUserEmail);
    if (currentUserName && !reviewName) setReviewName(currentUserName);
  }, [currentUserEmail, currentUserName]);

  const publishedReviewsByProduct = useMemo(() => {
    const map = new Map<string, ShopProductReview[]>();
    const now = Date.now();
    for (const r of allReviews) {
      if (r.status !== 'published') continue;
      if (r.scheduledFor && r.scheduledFor > now) continue;
      const list = map.get(r.productId) || [];
      list.push(r);
      map.set(r.productId, list);
    }
    map.forEach((list) => list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
    return map;
  }, [allReviews]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (catDropdownRef.current && !catDropdownRef.current.contains(event.target as Node)) {
        setCatDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Detail view local state (unified optionId supports both native variants and bidirectional linked variants)
  const [detailOptionId, setDetailOptionId] = useState<string>('');
  const [detailQty, setDetailQty] = useState<number>(1);
  const [detailGalleryIndex, setDetailGalleryIndex] = useState<number>(0);
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);

  // Live 1-second tick for active/upcoming flash sales, or 1-minute tick for seasonal cutoffs
  useEffect(() => {
    const hasLiveOrUpcomingFlash = flashSales.some((fs) => {
      const st = getFlashSaleStatus(fs, Date.now());
      return st === 'active' || st === 'upcoming';
    });
    const hasActiveSeasonalNotice = Boolean(getChristmasDeliveryNotice(Date.now(), { isNoelTheme }));
    if (!hasLiveOrUpcomingFlash && !isNoelTheme && !hasActiveSeasonalNotice) return;
    const intervalMs = hasLiveOrUpcomingFlash ? 1000 : 60_000;
    const timer = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [flashSales, isNoelTheme]);

  const visibleCatalogProducts = useMemo(
    () =>
      products.filter((p) => {
        if (p.status === 'active') return true;
        if (p.status === 'scheduled') {
          const sched = p.scheduledPublishAt || 0;
          return sched > 0 && nowMs >= sched;
        }
        return false;
      }),
    [products, nowMs]
  );

  const catalogProductMap = useMemo(() => buildCatalogProductMap(products), [products]);

  const availableFormatOptions = useMemo(
    () =>
      buildCentralizedFormatCatalog(visibleCatalogProducts, settings, {
        onlyPublicActive: true,
        nowMs,
      }),
    [visibleCatalogProducts, settings, nowMs]
  );

  const selectedProductIsBox = Boolean(selectedProduct?.isCustomizableBox);
  const selectedProductIsIllustrationMode = selectedProduct
    ? getEffectiveVariantMode(selectedProduct) === 'illustration'
    : false;

  const selectedBidirectionalOptions = useMemo(() => {
    if (!selectedProduct || selectedProduct.isCustomizableBox) return [];
    const allOpts = getBidirectionalFormatOptionsForProduct(
      selectedProduct,
      visibleCatalogProducts,
      settings,
      { includeUnpublished: false, nowMs }
    );
    if (selectedProductIsIllustrationMode) {
      return allOpts;
    }
    // For illustration PDPs: keep all in-stock own variants AND any linked bidirectional format (showing Épuisé cleanly if 0)
    const filtered = allOpts.filter((opt) => opt.isBidirectionalLink || opt.variant.stock > 0);
    return filtered.length > 0 ? filtered : allOpts;
  }, [selectedProduct, selectedProductIsIllustrationMode, visibleCatalogProducts, settings, nowMs]);

  const activeDetailOption = useMemo(() => {
    if (!selectedProduct || selectedBidirectionalOptions.length === 0) return undefined;
    return (
      selectedBidirectionalOptions.find((o) => o.optionId === detailOptionId) ||
      selectedBidirectionalOptions.find((o) => o.variant.stock > 0) ||
      selectedBidirectionalOptions[0]
    );
  }, [selectedProduct, selectedBidirectionalOptions, detailOptionId]);

  // Reset detail selection when product changes (pre-select matching format when coming from format filter)
  useEffect(() => {
    if (!selectedProduct) {
      setLightboxOpen(false);
      return;
    }
    let initialOptId = '';
    if (!selectedProduct.isCustomizableBox) {
      const opts = getBidirectionalFormatOptionsForProduct(
        selectedProduct,
        visibleCatalogProducts,
        settings,
        { includeUnpublished: false, nowMs }
      );
      const isIlluMode = getEffectiveVariantMode(selectedProduct) === 'illustration';
      const displayOpts = isIlluMode
        ? opts
        : opts.filter((o) => o.isBidirectionalLink || o.variant.stock > 0);
      const pool = displayOpts.length > 0 ? displayOpts : opts;
      if (!isIlluMode && activeTypeFilter !== 'all') {
        const matchedFiltered =
          pool.find((o) => o.formatKey === activeTypeFilter && o.variant.stock > 0) ||
          pool.find((o) => o.formatKey === activeTypeFilter);
        if (matchedFiltered) initialOptId = matchedFiltered.optionId;
      }
      if (!initialOptId) {
        const fallback = pool.find((o) => o.variant.stock > 0) || pool[0];
        initialOptId = fallback?.optionId || '';
      }
    }
    setDetailOptionId(initialOptId);
    setDetailQty(1);
    setDetailGalleryIndex(0);
    setLightboxOpen(false);
    setReviewSubmittedMsg(null);
    setReviewError(null);
    setShowReviewForm(false);
    setReviewRating(5);
    setHoverRating(0);
    setReviewTitle('');
    setReviewComment('');
  }, [selectedProduct?.id]);

  // Apply real <head> SEO tags + Schema.org Product & BreadcrumbList JSON-LD on product detail page
  useEffect(() => {
    if (!selectedProduct) {
      applyProductSeoMetadata(null);
      return;
    }
    const targetProd = activeDetailOption?.sourceProduct || selectedProduct;
    const targetVarId = activeDetailOption?.sourceVariantId || undefined;
    const pricing = resolveProductPricing(targetProd, {
      variantId: targetVarId,
      flashSales,
      nowMs,
    });
    const stock = selectedProduct.isCustomizableBox
      ? typeof selectedProduct.boxConfig?.maxBoxStock === 'number'
        ? selectedProduct.boxConfig.maxBoxStock
        : 99
      : getEffectiveProductStock(targetProd, targetVarId);
    applyProductSeoMetadata(selectedProduct, pricing, currency, stock > 0);
  }, [selectedProduct, activeDetailOption, flashSales, currency, nowMs]);

  useEffect(() => () => applyProductSeoMetadata(null), []);

  const activeFlashFilterSale = useMemo(
    () => (activeFlashFilterSaleId ? flashSales.find((fs) => fs.id === activeFlashFilterSaleId) || null : null),
    [activeFlashFilterSaleId, flashSales]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = visibleCatalogProducts.filter((p) => {
      if (activeFlashFilterSale) {
        if (!doesFlashSaleTargetProduct(p, activeFlashFilterSale)) return false;
      } else if (activeFilter !== 'all') {
        const matchesBaseCat = p.category === activeFilter;
        const effectiveCol = (p.collectionName || p.subCategory || '').trim();
        const matchesCustomCat =
          Boolean(effectiveCol) &&
          effectiveCol.toLowerCase() === String(activeFilter).trim().toLowerCase();
        if (!matchesBaseCat && !matchesCustomCat) return false;
      }
      if (activeTypeFilter !== 'all') {
        if (
          !doesProductMatchFormatFilter(
            p,
            activeTypeFilter,
            visibleCatalogProducts,
            settings,
            { onlyPublicActive: true, nowMs }
          )
        ) {
          return false;
        }
      }
      if (onlyInStock) {
        if (p.isCustomizableBox) {
          const boxMax = p.boxConfig?.maxBoxStock;
          if (typeof boxMax === 'number' && boxMax <= 0) return false;
        } else if (getEffectiveProductStock(p) <= 0) {
          return false;
        }
      }
      if (q) {
        const hay = `${p.name} ${p.shortDescription || ''} ${stripHtmlToPlainText(p.description)} ${p.sku || ''} ${p.collectionName || p.subCategory || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const categoryRecencyRank = (cat: ShopProduct['category']): number => {
      if (cat === 'collections_actuelles') return 2;
      if (cat === 'hors_collections') return 1;
      return 0; // anciennes_collections
    };

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'price_asc' || sortBy === 'price_desc') {
        const pa = resolveProductCardPricing(a, { flashSales, nowMs }).pricing.finalPriceCents;
        const pb = resolveProductCardPricing(b, { flashSales, nowMs }).pricing.finalPriceCents;
        return sortBy === 'price_asc' ? pa - pb : pb - pa;
      }
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'fr');

      // Default ('newest'): active Nouveautés first, then current collections before old collections, then newest date
      const aNew = isProductNewActive(a, nowMs) ? 1 : 0;
      const bNew = isProductNewActive(b, nowMs) ? 1 : 0;
      if (bNew !== aNew) return bNew - aNew;

      const aCatRank = categoryRecencyRank(a.category);
      const bCatRank = categoryRecencyRank(b.category);
      if (bCatRank !== aCatRank) return bCatRank - aCatRank;

      const dateDiff = (b.createdAt || b.updatedAt || 0) - (a.createdAt || a.updatedAt || 0);
      if (dateDiff !== 0) return dateDiff;

      return a.name.localeCompare(b.name, 'fr');
    });
    return sorted;
  }, [visibleCatalogProducts, settings, activeFilter, activeTypeFilter, activeFlashFilterSale, onlyInStock, searchQuery, sortBy, flashSales, nowMs]);

  // Reset pagination to page 1 whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeFilter, activeTypeFilter, activeFlashFilterSaleId, onlyInStock, searchQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedProducts = useMemo(() => {
    const startIdx = (safeCurrentPage - 1) * PRODUCTS_PER_PAGE;
    return filteredProducts.slice(startIdx, startIdx + PRODUCTS_PER_PAGE);
  }, [filteredProducts, safeCurrentPage]);

  const handleGoToPage = (targetPage: number) => {
    const clamped = Math.min(Math.max(1, targetPage), totalPages);
    setCurrentPage(clamped);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const buildPaginationItems = (compact: boolean): Array<number | 'ellipsis-left' | 'ellipsis-right'> => {
    if (compact) {
      if (totalPages <= 5) {
        return Array.from({ length: totalPages }, (_, idx) => idx + 1);
      }
      if (safeCurrentPage <= 3) {
        return [1, 2, 3, 'ellipsis-right', totalPages];
      }
      if (safeCurrentPage >= totalPages - 2) {
        return [1, 'ellipsis-left', totalPages - 2, totalPages - 1, totalPages];
      }
      return [1, 'ellipsis-left', safeCurrentPage, 'ellipsis-right', totalPages];
    }

    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }
    if (safeCurrentPage <= 4) {
      return [1, 2, 3, 4, 5, 'ellipsis-right', totalPages];
    }
    if (safeCurrentPage >= totalPages - 3) {
      return [1, 'ellipsis-left', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, 'ellipsis-left', safeCurrentPage - 1, safeCurrentPage, safeCurrentPage + 1, 'ellipsis-right', totalPages];
  };

  const mobilePaginationItems = buildPaginationItems(true);
  const desktopPaginationItems = buildPaginationItems(false);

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
    const isBoxProduct = Boolean(selectedProduct.isCustomizableBox);
    const isIllustrationMode = selectedProductIsIllustrationMode;
    const formatOptions = selectedBidirectionalOptions;
    const activeOption = activeDetailOption;
    const targetProduct = activeOption?.sourceProduct || selectedProduct;
    const activeVariant = activeOption?.variant;
    const effectiveVariantId = activeVariant?.id;

    const activeVariantDisplayLabel = activeVariant
      ? activeOption?.isBidirectionalLink
        ? activeOption.label
        : resolveVariantDisplayLabel(activeVariant, targetProduct, catalogProductMap)
      : '';
    const activeVariantImageUrl = activeVariant
      ? resolveVariantImageUrl(activeVariant, targetProduct, catalogProductMap)
      : '';

    const pricing = resolveProductPricing(targetProduct, {
      variantId: effectiveVariantId,
      flashSales,
      nowMs,
    });
    const availableStock = isBoxProduct
      ? typeof selectedProduct.boxConfig?.maxBoxStock === 'number'
        ? Math.max(0, selectedProduct.boxConfig.maxBoxStock)
        : 99
      : getEffectiveProductStock(targetProduct, effectiveVariantId);
    const weightGrams = isBoxProduct
      ? Math.max(0, Number(selectedProduct.boxConfig?.packagingWeightGrams || 0))
      : getEffectiveProductWeightGrams(targetProduct, effectiveVariantId);
    const activeSku = activeVariant?.sku || targetProduct.sku || selectedProduct.sku;
    const isOutOfStock = availableStock <= 0;
    const isLowStock =
      !isOutOfStock &&
      (isBoxProduct
        ? typeof selectedProduct.boxConfig?.maxBoxStock === 'number' &&
          availableStock <= (selectedProduct.lowStockThreshold ?? 3)
        : availableStock <= (targetProduct.lowStockThreshold ?? 3));

    // Build image gallery with SEO alt texts (including variant image or origin illustration image)
    const rawGallery: { url: string; alt: string }[] = [];
    const pushImg = (url?: string, alt?: string) => {
      if (!url || !url.trim()) return;
      if (rawGallery.some((g) => g.url === url.trim())) return;
      rawGallery.push({ url: url.trim(), alt: alt?.trim() || selectedProduct.name });
    };
    if (activeVariant && activeVariantImageUrl) {
      pushImg(
        activeVariantImageUrl,
        `${selectedProduct.name} - ${activeVariantDisplayLabel || activeVariant.label}`
      );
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
    const upcomingDetailFlash =
      !pricing.hasPromo && !pricing.isNewActive
        ? findUpcomingFlashSaleForProduct(targetProduct, flashSales, nowMs, activeVariant) ||
          findUpcomingFlashSaleForProduct(targetProduct, flashSales, nowMs)
        : undefined;

    const currentCollectionKey = (selectedProduct.collectionName || selectedProduct.subCategory || '').trim().toLowerCase();
    const sameCollectionAndCategory = currentCollectionKey
      ? visibleCatalogProducts.filter(
          (p) =>
            p.id !== selectedProduct.id &&
            p.category === selectedProduct.category &&
            (p.collectionName || p.subCategory || '').trim().toLowerCase() === currentCollectionKey
        )
      : [];
    const sameCollectionIds = new Set(sameCollectionAndCategory.map((p) => p.id));
    const sameCategoryRelated = visibleCatalogProducts.filter(
      (p) =>
        p.id !== selectedProduct.id &&
        p.category === selectedProduct.category &&
        !sameCollectionIds.has(p.id)
    );
    const otherCategoryRelated = visibleCatalogProducts.filter(
      (p) => p.id !== selectedProduct.id && p.category !== selectedProduct.category
    );
    const relatedProducts = [
      ...sameCollectionAndCategory,
      ...sameCategoryRelated,
      ...otherCategoryRelated,
    ].slice(0, 6);

    const sanitizedDescription = sanitizeRichHtml(
      selectedProduct.description && /<[a-z][\s\S]*>/i.test(selectedProduct.description)
        ? selectedProduct.description
        : (selectedProduct.description || '').replace(/\n/g, '<br/>')
    );

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-8">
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
            {(selectedProduct.collectionName || selectedProduct.subCategory || '').trim() && (
              <>
                <span aria-hidden="true">/</span>
                <button
                  type="button"
                  onClick={() => {
                    onChangeFilter((selectedProduct.collectionName || selectedProduct.subCategory || '').trim());
                    onSelectProduct(null);
                  }}
                  className="hover:text-[#1E1B18] cursor-pointer"
                >
                  {(selectedProduct.collectionName || selectedProduct.subCategory || '').trim()}
                </button>
              </>
            )}
            <span aria-hidden="true">/</span>
            <span className="text-[#1E1B18] font-semibold truncate max-w-[260px]">
              {selectedProduct.name}
            </span>
          </div>

          {isAdmin && onOpenBV && (
            <button
              type="button"
              onClick={() => onOpenBV('products', selectedProduct.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#C83E4D]" />
              <span>Modifier dans le BV</span>
            </button>
          )}
        </div>

        {/* Admin Preview Banner for Draft / Scheduled / Archived Products */}
        {isAdmin && !isShopProductVisible(selectedProduct, nowMs) && (
          <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-2xs">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                <Eye className="w-4 h-4 text-amber-900" />
              </div>
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-amber-950">
                    Mode prévisualisation administrateur
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-200 text-amber-950">
                    {selectedProduct.status === 'draft'
                      ? 'Brouillon'
                      : selectedProduct.status === 'scheduled'
                      ? selectedProduct.scheduledPublishAt
                        ? `Programmé le ${new Date(selectedProduct.scheduledPublishAt).toLocaleString('fr-FR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : 'Programmé'
                      : 'Archivé'}
                  </span>
                </div>
                <p className="text-xs text-amber-900">
                  Cette fiche n’est pas encore visible par les visiteurs de la boutique. Tu peux vérifier son rendu et tester ses options ici avant publication.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenBV && (
                <button
                  type="button"
                  onClick={() => onOpenBV('products', selectedProduct.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-amber-100/70 border border-amber-300 text-xs font-bold text-amber-950 cursor-pointer transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Revenir à l’édition</span>
                </button>
              )}
              {onSaveProduct && (
                <button
                  type="button"
                  onClick={async () => {
                    await onSaveProduct({
                      ...selectedProduct,
                      status: 'active',
                      scheduledPublishAt: undefined,
                      updatedAt: Date.now(),
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#19372D] text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Publier maintenant</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Side-by-side Main Card on Tablet & Desktop with Compact Main Image */}
        <div className="relative overflow-hidden bg-white border-2 border-[#E6C5C8] rounded-[24px] shadow-md">
          {isNoelTheme && (
            <>
              <CandyCaneRibbonTrim />
              <HollySprigCorner className="top-2.5 right-2.5 z-10" />
            </>
          )}
          <div className="p-4 sm:p-6 lg:p-7 grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-7 items-start">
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
                  src={getOptimizedProductImageUrl(activeImg.url, 900)}
                  alt={activeImg.alt}
                  referrerPolicy="no-referrer"
                  loading="eager"
                  fetchPriority="high"
                  onError={(e) => handleOptimizedImageError(e, activeImg.url)}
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

              {/* Golden Star for active Treasure Hunt target products (verified server-side) */}
              <TreasureHuntProductStar
                product={selectedProduct}
                variantProduct={targetProduct}
                isAdmin={isAdmin}
                onReturnToHunt={() => {
                  onSelectProduct(null);
                  navigateToPath(getTreasureHuntReturnPath());
                }}
              />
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
                      src={getOptimizedProductImageUrl(img.url, 200)}
                      alt={img.alt}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleOptimizedImageError(e, img.url)}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Purchase & Rich Details */}
          <div className="md:col-span-7 lg:col-span-8 space-y-4">
            <div className={`space-y-2.5 ${isNoelTheme ? 'pr-10 sm:pr-12' : ''}`}>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C534A] font-semibold">
                <span className="text-[#C83E4D]">{categoryMeta.label}</span>
                {(selectedProduct.collectionName || selectedProduct.subCategory || '').trim() && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => {
                        onChangeFilter((selectedProduct.collectionName || selectedProduct.subCategory || '').trim());
                        onSelectProduct(null);
                      }}
                      className="hover:text-[#1E1B18] underline decoration-[#C99A3B]/60 cursor-pointer"
                    >
                      {(selectedProduct.collectionName || selectedProduct.subCategory || '').trim()}
                    </button>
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

              {/* Interactive Star Rating Summary right under title */}
              {(() => {
                const prodReviews = publishedReviewsByProduct.get(selectedProduct.id) || [];
                const count = prodReviews.length;
                const avg =
                  count > 0
                    ? Math.round((prodReviews.reduce((s, r) => s + (r.rating || 5), 0) / count) * 10) / 10
                    : 0;
                return (
                  <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowReviewForm(true);
                        reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="inline-flex items-center gap-1.5 group cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-4 h-4 transition-transform group-hover:scale-110 ${
                              count > 0 && star <= Math.round(avg)
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-amber-400/70'
                            }`}
                          />
                        ))}
                      </span>
                      {count > 0 ? (
                        <span className="text-xs font-bold text-[#1E1B18]">
                          {avg.toFixed(1).replace('.', ',')} / 5{' '}
                          <span className="font-normal text-[#5C534A]">
                            ({count} avis)
                          </span>
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-[#5C534A] group-hover:text-[#C83E4D] underline underline-offset-2">
                          Noter ce produit (0 avis)
                        </span>
                      )}
                    </button>
                    {count > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowReviewForm(true);
                          reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className="text-xs font-bold text-[#C83E4D] hover:underline cursor-pointer"
                      >
                        · Donner mon avis
                      </button>
                    )}
                  </div>
                );
              })()}

              {/* Delivery delays & Atelier commitments directly under product name */}
              <div className="pt-1 space-y-2">
                {(() => {
                  const xmasNotice = getChristmasDeliveryNotice(nowMs, { isNoelTheme });
                  if (xmasNotice?.isAfterDeadline) {
                    return (
                      <div className="space-y-1.5">
                        <div className="rounded-xl bg-[#FFF6E8] text-[#7A4409] border border-[#E7C992] px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold leading-relaxed flex items-start gap-2.5">
                          <Clock className="w-4 h-4 text-[#B46914] shrink-0 mt-0.5" />
                          <span>{xmasNotice.text}</span>
                        </div>
                        <p className="text-xs font-medium text-[#21463A]">
                          Délai habituel de l’atelier : expédition sous 2 à 4 jours ouvrés
                        </p>
                      </div>
                    );
                  }
                  return (
                    <div>
                      <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-bold shadow-2xs bg-[#E1F3EB] text-[#1E5643]">
                        {xmasNotice
                          ? xmasNotice.text
                          : 'Délai de livraison : expédition sous 2 à 4 jours ouvrés'}
                      </span>
                    </div>
                  );
                })()}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#FDF8EE] border border-[#E7C675] text-[#6B3A4B] text-xs font-bold">
                    Imaginé, illustré et préparé à la main
                  </span>
                  {(() => {
                    const globalThr = Number(settings?.freeShippingGlobalThresholdCents || 0);
                    const frRules = (settings?.shippingRules || []).filter(
                      (r) => r.active && r.zone === 'FR' && Number(r.freeThresholdCents || 0) > 0
                    );
                    const thresholdCents =
                      globalThr > 0
                        ? globalThr
                        : frRules.length > 0
                          ? Math.min(...frRules.map((r) => Number(r.freeThresholdCents)))
                          : 3000;
                    const formattedThreshold =
                      thresholdCents % 100 === 0
                        ? `${Math.round(thresholdCents / 100)} €`
                        : formatPriceCents(thresholdCents, currency);
                    return (
                      <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#FDF8EE] border border-[#E7C675] text-[#6B3A4B] text-xs font-bold">
                        Livraison offerte dès {formattedThreshold} en France (suivie France &amp; UE)
                      </span>
                    );
                  })()}
                </div>
              </div>

              {selectedProduct.shortDescription && (
                <p className="text-sm text-[#5C534A] leading-relaxed pt-0.5">
                  {selectedProduct.shortDescription}
                </p>
              )}
            </div>

            {/* Active Flash Sale Live Animated Countdown Banner */}
            {pricing.promoSource === 'flash_sale' && pricing.flashSaleEndAt && flashCountdown && (
              <div className="p-3 sm:p-4 rounded-2xl bg-gradient-to-r from-[#FFF3F4] via-[#FFF8F8] to-[#FFF4EC] border-2 border-[#F2B5BC] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs text-[#9E2434] shadow-2xs">
                <div className="space-y-0.5">
                  <span className="font-black inline-flex items-center gap-1.5 text-[13px] sm:text-sm text-[#A91F2E]">
                    <Flame className="w-4 h-4 text-[#C83E4D] animate-flash-flame shrink-0" />
                    <span>{pricing.promoLabel || 'Vente flash en cours'}</span>
                  </span>
                  <p className="text-[11px] font-medium text-[#7B2834]">
                    Offre à durée limitée · Se termine dans :
                  </p>
                </div>
                <div className="w-full sm:w-auto flex justify-center sm:justify-end">
                  <AnimatedCountdownBoxes
                    targetMs={pricing.flashSaleEndAt}
                    nowMs={nowMs}
                    variant="detail"
                    tone="active"
                  />
                </div>
              </div>
            )}

            {/* Upcoming Flash Sale Countdown & Email Alert Signup */}
            {upcomingDetailFlash && (
              <UpcomingFlashSaleAlertBox
                sale={upcomingDetailFlash}
                productId={selectedProduct.id}
                productName={selectedProduct.name}
                productSlug={selectedProduct.slug || selectedProduct.id}
                normalPriceCents={pricing.normalPriceCents}
                currency={currency}
                nowMs={nowMs}
                defaultEmail={currentUserEmail}
              />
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
                {isBoxProduct ? (
                  typeof selectedProduct.boxConfig?.maxBoxStock === 'number' ? (
                    isOutOfStock ? (
                      <span className="text-[#C83E4D]">Édition complète / épuisée</span>
                    ) : (
                      <span className="text-[#21463A]">
                        {availableStock} coffret{availableStock > 1 ? 's' : ''} disponible{availableStock > 1 ? 's' : ''}
                      </span>
                    )
                  ) : (
                    <span className="text-[#21463A]">Composition à la demande</span>
                  )
                ) : isOutOfStock ? (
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

            {isBoxProduct ? (
              <CustomBoxConfigurator
                product={selectedProduct}
                currency={currency}
                isNoelTheme={isNoelTheme}
                pricing={pricing}
                initialEditingCartItem={
                  editingBoxCartItem?.productId === selectedProduct.id
                    ? editingBoxCartItem
                    : null
                }
                onAddBoxToCart={(boxItem, replaceCartLineId) => {
                  if (onAddBoxToCart) {
                    onAddBoxToCart(boxItem, replaceCartLineId);
                  } else {
                    onAddToCart(boxItem.productId, boxItem.variantId, boxItem.quantity);
                  }
                }}
                onCancelEdit={onCancelEditBox}
                onOpenCart={onOpenCart}
              />
            ) : (
              <>
                {/* Variants Selector — Illustration Thumbnails Grid OR Unified Bidirectional Formats */}
                {formatOptions.length > 0 && isIllustrationMode && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1E1B18]">
                        Choisis ton illustration :
                      </span>
                      {activeVariantDisplayLabel && (
                        <span className="text-xs font-bold text-[#C83E4D] truncate max-w-[260px]">
                          {activeVariantDisplayLabel}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                      {formatOptions.map((opt) => {
                        const v = opt.variant;
                        const isSelected = activeOption?.optionId === opt.optionId;
                        const vOut = v.stock <= 0;
                        const vLabel =
                          resolveVariantDisplayLabel(v, opt.sourceProduct, catalogProductMap) || v.label;
                        const vImgUrl = resolveVariantImageUrl(
                          v,
                          opt.sourceProduct,
                          catalogProductMap
                        );
                        const vPricing = resolveProductPricing(opt.sourceProduct, {
                          variantId: v.id,
                          flashSales,
                          nowMs,
                        });
                        const hasVariantPromo = !vOut && !vPricing.isNewActive && vPricing.hasPromo;

                        return (
                          <button
                            key={opt.optionId}
                            type="button"
                            onClick={() => {
                              setDetailOptionId(opt.optionId);
                              setDetailQty(1);
                              setDetailGalleryIndex(0);
                            }}
                            className={`group/var text-left rounded-2xl border-2 p-2 transition-all cursor-pointer flex flex-col gap-1.5 relative ${
                              isSelected
                                ? 'bg-[#FFF7F8] border-[#C83E4D] ring-2 ring-[#C83E4D]/20 shadow-xs'
                                : vOut
                                ? 'bg-stone-50 border-stone-200 hover:border-stone-300'
                                : 'bg-white border-[#E5DDD0] hover:border-[#C83E4D]/60'
                            }`}
                          >
                            <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5]">
                              {vImgUrl ? (
                                <img
                                  src={getOptimizedProductImageUrl(vImgUrl, 320)}
                                  alt={vLabel}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => handleOptimizedImageError(e, vImgUrl)}
                                  className={`w-full h-full object-cover transition-transform duration-200 group-hover/var:scale-[1.04] ${
                                    vOut ? 'opacity-55 grayscale-[35%]' : ''
                                  }`}
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                                  <Package className="w-5 h-5" />
                                </div>
                              )}

                              {isSelected && (
                                <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#C83E4D] text-white inline-flex items-center justify-center shadow-xs">
                                  <Check className="w-3 h-3" />
                                </span>
                              )}

                              {hasVariantPromo && vPricing.discountPercent && (
                                <span className="absolute top-1.5 left-1.5 bg-[#B82E3D] text-white px-1.5 py-0.5 rounded-md text-[10px] font-black leading-none shadow-xs">
                                  −{vPricing.discountPercent}%
                                </span>
                              )}

                              {vOut && (
                                <span className="absolute bottom-1.5 left-1.5 bg-[#1E1B18]/85 text-white px-1.5 py-0.5 rounded-md text-[10px] font-bold leading-none">
                                  Épuisé
                                </span>
                              )}
                            </div>

                            <div className="px-0.5 space-y-0.5 min-w-0">
                              <p
                                className={`text-xs font-bold leading-tight line-clamp-2 ${
                                  vOut ? 'text-stone-500' : 'text-[#1E1B18]'
                                }`}
                              >
                                {vLabel}
                              </p>
                              <div className="flex items-baseline gap-1.5 tabular-nums flex-wrap">
                                <span
                                  className={`text-[11px] font-extrabold ${
                                    hasVariantPromo ? 'text-[#B82E3D]' : 'text-[#21463A]'
                                  }`}
                                >
                                  {formatPriceCents(vPricing.finalPriceCents, currency)}
                                </span>
                                {hasVariantPromo &&
                                  vPricing.referencePriceCents &&
                                  vPricing.referencePriceCents > vPricing.finalPriceCents && (
                                    <span className="text-[10px] text-[#8E8478] line-through">
                                      {formatPriceCents(vPricing.referencePriceCents, currency)}
                                    </span>
                                  )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {formatOptions.length > 0 && !isIllustrationMode && (
                  <div className="space-y-2">
                    <label
                      htmlFor="product-variant-mobile-select"
                      className="block text-xs font-bold text-[#1E1B18]"
                    >
                      Choisis ton format / ta déclinaison :
                    </label>

                    {/* Mobile Smartphone Dropdown (< md) */}
                    <div className="relative md:hidden">
                      <select
                        id="product-variant-mobile-select"
                        value={activeOption?.optionId || ''}
                        onChange={(e) => {
                          setDetailOptionId(e.target.value);
                          setDetailQty(1);
                          setDetailGalleryIndex(0);
                        }}
                        className="w-full appearance-none pl-4 pr-10 py-3.5 rounded-2xl border-2 border-[#21463A]/30 focus:border-[#C83E4D] bg-[#FAF7F2] text-sm font-bold text-[#1E1B18] shadow-2xs focus:outline-none cursor-pointer"
                      >
                        {formatOptions.map((opt) => {
                          const v = opt.variant;
                          const vOut = v.stock <= 0;
                          const vPricing = resolveProductPricing(opt.sourceProduct, {
                            variantId: v.id,
                            flashSales,
                            nowMs,
                          });
                          return (
                            <option key={opt.optionId} value={opt.optionId}>
                              {opt.label} — {formatPriceCents(vPricing.finalPriceCents, currency)}
                              {!vOut && vPricing.hasPromo
                                ? ` (${vPricing.promoSource === 'flash_sale' ? 'FLASH' : 'PROMO'}${
                                    vPricing.discountPercent ? ` −${vPricing.discountPercent}%` : ''
                                  })`
                                : ''}
                              {vOut ? ' (Épuisé)' : ''}
                            </option>
                          );
                        })}
                      </select>
                      <ChevronDown className="w-5 h-5 text-[#21463A] pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
                    </div>

                    {/* Tablet & Desktop Pills (md+) */}
                    <div className="hidden md:flex flex-wrap gap-2">
                      {formatOptions.map((opt) => {
                        const v = opt.variant;
                        const isSelected = activeOption?.optionId === opt.optionId;
                        const vOut = v.stock <= 0;
                        const vPricing = resolveProductPricing(opt.sourceProduct, {
                          variantId: v.id,
                          flashSales,
                          nowMs,
                        });
                        const hasVariantPromo = !vOut && !vPricing.isNewActive && vPricing.hasPromo;
                        return (
                          <button
                            key={opt.optionId}
                            type="button"
                            onClick={() => {
                              setDetailOptionId(opt.optionId);
                              setDetailQty(1);
                              setDetailGalleryIndex(0);
                            }}
                            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                              isSelected
                                ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                                : vOut
                                ? 'bg-stone-50 text-stone-400 border-stone-200 line-through'
                                : hasVariantPromo
                                ? 'bg-[#FFF5F6] text-[#9E2433] border-[#E8B2BA] hover:border-[#B82E3D]'
                                : 'bg-white text-[#1E1B18] border-[#D6CEC2] hover:border-[#C83E4D]'
                            }`}
                          >
                            <span>{opt.label}</span>
                            <span className="opacity-90 tabular-nums">
                              ({formatPriceCents(vPricing.finalPriceCents, currency)})
                            </span>
                            {hasVariantPromo && vPricing.discountPercent && (
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-black leading-none ${
                                  isSelected
                                    ? 'bg-[#C83E4D] text-white'
                                    : 'bg-[#B82E3D] text-white'
                                }`}
                              >
                                −{vPricing.discountPercent}%
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Quantity + Add to Cart / Hotte */}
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
                      onAddToCart(targetProduct.id, effectiveVariantId, detailQty);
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
                        <span>{isNoelTheme ? 'Ajouté dans la hotte !' : 'Ajouté au panier !'}</span>
                      </>
                    ) : isOutOfStock ? (
                      <span>Rupture de stock</span>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4" />
                        <span>
                          {isNoelTheme ? 'Ajouter dans la hotte' : 'Ajouter au panier'} ·{' '}
                          {formatPriceCents(pricing.finalPriceCents * detailQty, currency)}
                        </span>
                      </>
                    )}
                  </button>

                  {onToggleWishlist && (() => {
                    const wished = wishlist.some(
                      (w) =>
                        w.productId === targetProduct.id &&
                        (w.variantId || '') === (effectiveVariantId || '')
                    );
                    return (
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(targetProduct.id, effectiveVariantId)}
                        title={wished ? 'Retirer de ma liste de souhaits' : 'Ajouter à ma liste de souhaits'}
                        aria-label={wished ? 'Retirer de ma liste de souhaits' : 'Ajouter à ma liste de souhaits'}
                        className={`px-4 py-3 rounded-full border text-xs sm:text-sm font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 min-h-[46px] shrink-0 ${
                          wished
                            ? 'bg-[#FFF0F2] border-[#C83E4D] text-[#C83E4D]'
                            : 'bg-white border-[#D6CEC2] text-[#1E1B18] hover:border-[#C83E4D] hover:text-[#C83E4D]'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${wished ? 'fill-[#C83E4D]' : ''}`} />
                        <span className="sm:hidden">{wished ? 'Dans mes souhaits' : 'Liste de souhaits'}</span>
                      </button>
                    );
                  })()}

                  {addedFlashId === selectedProduct.id && (
                    <button
                      type="button"
                      onClick={onOpenCart}
                      className="px-4 py-3 bg-[#21463A] hover:bg-[#19372D] text-white text-xs sm:text-sm font-bold rounded-full cursor-pointer whitespace-nowrap min-h-[46px]"
                    >
                      {isNoelTheme ? 'Voir ma hotte' : 'Voir mon panier'}
                    </button>
                  )}
                </div>
              </>
            )}

            {/* Legal Retraction Exception Notice (Art. L221-28) */}
            {(typeof selectedProduct.retractionException === 'object'
              ? Boolean(selectedProduct.retractionException?.isExcluded)
              : Boolean(selectedProduct.retractionException)) && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Exception légale au droit de rétractation</p>
                  <p className="text-[11px] leading-relaxed mt-0.5">
                    {(typeof selectedProduct.retractionException === 'object'
                      ? selectedProduct.retractionException?.customNotice
                      : (selectedProduct as any).retractionExceptionReason) ||
                      'Conformément à l’article L221-28 du Code de la consommation, cet article personnalisé ou numérique ne bénéficie pas du droit de rétractation une fois fabriqué ou livré.'}
                  </p>
                </div>
              </div>
            )}

            {/* Editorial Description with Drop Cap (Lettrine) inspired by screenshot */}
            <div className="pt-2 space-y-2.5">
              <div className="p-5 sm:p-6 rounded-2xl bg-[#FBF6F1] border border-[#EDE2D8]">
                <div
                  className="font-editorial text-base sm:text-[17px] text-[#5A524C] leading-[1.78] first-letter:float-left first-letter:font-editorial first-letter:text-5xl first-letter:font-bold first-letter:text-[#C48B83] first-letter:mr-3 first-letter:leading-[0.85] [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-[#1E1B18] [&_h2]:mt-3 [&_h3]:text-base [&_h3]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-[#C83E4D] [&_a]:underline"
                  dangerouslySetInnerHTML={{ __html: sanitizedDescription }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#7D746A] px-1">
                {!isBoxProduct && weightGrams > 0 && <span>Poids indicatif : {weightGrams} g</span>}
                <span>· Préparé à la main par mes soins · Paiement sécurisé SumUp, PayPal, Google Pay &amp; Apple Pay</span>
              </div>
            </div>
          </div>
          </div>
        </div>

        {/* CUSTOMER REVIEWS & INTERACTIVE STAR RATING SECTION */}
        {(() => {
          const prodReviews = publishedReviewsByProduct.get(selectedProduct.id) || [];
          const count = prodReviews.length;
          const avg =
            count > 0
              ? Math.round((prodReviews.reduce((s, r) => s + (r.rating || 5), 0) / count) * 10) / 10
              : 0;

          const handleSubmitReview = async (e: React.FormEvent) => {
            e.preventDefault();
            setReviewError(null);
            if (!reviewName.trim() || !reviewComment.trim()) {
              setReviewError('Merci d’indiquer ton prénom (ou pseudo) ainsi que ton avis.');
              return;
            }
            setReviewSubmitting(true);
            try {
              const cleanEmail = reviewEmail.trim().toLowerCase();
              const hasOrderedProduct = Boolean(
                cleanEmail &&
                  orders.some(
                    (o) =>
                      o.customer?.email?.trim().toLowerCase() === cleanEmail &&
                      (o.items || []).some((it) => it.productId === selectedProduct.id)
                  )
              );
              const now = Date.now();
              const newRev: ShopProductReview = {
                id: `rev_${now}_${Math.random().toString(36).slice(2, 7)}`,
                productId: selectedProduct.id,
                productName: selectedProduct.name,
                customerName: reviewName.trim(),
                customerEmail: cleanEmail || 'visiteur@stickyandkawaii.eu',
                rating: Math.max(1, Math.min(5, reviewRating)),
                title: reviewTitle.trim() || undefined,
                comment: reviewComment.trim(),
                status: 'published',
                isVerifiedBuyer: hasOrderedProduct,
                createdAt: now,
                updatedAt: now,
              };
              await saveShopReview(newRev);
              setAllReviews((prev) => [newRev, ...prev]);
              setReviewSubmittedMsg('Merci infiniment ! Ta note et ton avis ont bien été publiés.');
              setReviewTitle('');
              setReviewComment('');
              setShowReviewForm(false);
            } catch (err: any) {
              setReviewError(err?.message || 'Impossible d’enregistrer ton avis pour le moment.');
            } finally {
              setReviewSubmitting(false);
            }
          };

          return (
            <section
              id="product-reviews-section"
              ref={reviewsSectionRef}
              className="bg-white border border-[#E5DDD0] rounded-[28px] p-5 sm:p-7 shadow-2xs space-y-6"
            >
              {/* Header + Interactive Star Trigger */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E5DDD0] pb-5">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                    <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#1E1B18]">
                      Notes &amp; Avis clients
                    </h2>
                  </div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${
                            count > 0 && s <= Math.round(avg)
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-stone-300'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs sm:text-sm font-bold text-[#1E1B18]">
                      {count > 0
                        ? `${avg.toFixed(1).replace('.', ',')} / 5 sur ${count} avis`
                        : 'Aucun avis publié pour l’instant'}
                    </span>
                  </div>
                </div>

                {/* Quick interactive star bar right in the header */}
                <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <span className="text-xs font-bold text-[#21463A]">Noter ce produit :</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = star <= (hoverRating || (showReviewForm ? reviewRating : 0));
                      return (
                        <button
                          key={star}
                          type="button"
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => {
                            setReviewRating(star);
                            setShowReviewForm(true);
                            setReviewSubmittedMsg(null);
                          }}
                          aria-label={`Noter ${star} étoile${star > 1 ? 's' : ''} sur 5`}
                          className="p-0.5 cursor-pointer transition-transform hover:scale-125"
                        >
                          <Star
                            className={`w-6 h-6 transition-colors ${
                              active
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-amber-400/50 hover:text-amber-400'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowReviewForm((prev) => !prev);
                      setReviewSubmittedMsg(null);
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {showReviewForm ? 'Masquer le formulaire' : 'Écrire un avis'}
                  </button>
                </div>
              </div>

              {reviewSubmittedMsg && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm font-semibold text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>{reviewSubmittedMsg}</span>
                </div>
              )}

              {/* Interactive Review Submission Form */}
              {showReviewForm && (
                <form
                  onSubmit={handleSubmitReview}
                  className="p-5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-editorial text-base sm:text-lg font-bold text-[#1E1B18]">
                      Partage ton avis sur « {selectedProduct.name} »
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-[#5C534A]">Ta note :</span>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => setReviewRating(star)}
                          className="p-0.5 cursor-pointer transition-transform hover:scale-110"
                          aria-label={`${star} étoiles`}
                        >
                          <Star
                            className={`w-6 h-6 ${
                              star <= (hoverRating || reviewRating)
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-stone-300'
                            }`}
                          />
                        </button>
                      ))}
                      <span className="text-xs font-bold text-[#21463A] ml-1 tabular-nums">
                        {hoverRating || reviewRating} / 5
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="block space-y-1">
                      <span className="font-semibold text-[#1E1B18]">Ton prénom ou pseudo *</span>
                      <input
                        type="text"
                        required
                        value={reviewName}
                        onChange={(e) => setReviewName(e.target.value)}
                        placeholder="Ex : Camille D."
                        className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-semibold text-[#1E1B18]">
                        Ton e-mail <span className="text-[#8E8478] font-normal">(jamais affiché publiquement)</span>
                      </span>
                      <input
                        type="email"
                        value={reviewEmail}
                        onChange={(e) => setReviewEmail(e.target.value)}
                        placeholder="Ex : camille@exemple.fr"
                        className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-[#1E1B18]">Titre de ton avis (optionnel)</span>
                    <input
                      type="text"
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      placeholder="Ex : Super qualité et envoi tellement soigné !"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-[#1E1B18]">Ton commentaire *</span>
                    <textarea
                      rows={3}
                      required
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Dis-nous ce qui t’a plu (qualité d’impression, découpe, rendu, emballage...)"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                    />
                  </label>

                  {reviewError && (
                    <p className="text-xs font-bold text-[#C83E4D]">{reviewError}</p>
                  )}

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowReviewForm(false)}
                      className="px-4 py-2 rounded-full border border-[#D6CEC2] bg-white text-xs font-semibold text-[#5C534A] cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="px-5 py-2 rounded-full bg-[#21463A] hover:bg-[#C83E4D] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{reviewSubmitting ? 'Publication…' : 'Publier ma note & mon avis'}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Published Reviews List */}
              {prodReviews.length === 0 ? (
                <div className="py-6 text-center space-y-2">
                  <MessageSquare className="w-7 h-7 text-[#C48B83]/70 mx-auto" />
                  <p className="text-xs sm:text-sm text-[#5C534A]">
                    Sois la première personne à noter « {selectedProduct.name} » en cliquant sur les étoiles ci-dessus !
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {prodReviews.map((rev) => (
                    <article
                      key={rev.id}
                      className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`w-3.5 h-3.5 ${
                                  s <= rev.rating
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-stone-300'
                                }`}
                              />
                            ))}
                          </div>
                          {rev.title && (
                            <p className="font-bold text-sm text-[#1E1B18]">{rev.title}</p>
                          )}
                        </div>
                        <span className="text-[11px] text-[#8E8478] shrink-0">
                          {new Date(rev.createdAt).toLocaleDateString('fr-FR')}
                        </span>
                      </div>

                      <p className="text-xs sm:text-[13px] text-[#463F39] leading-relaxed">
                        « {rev.comment} »
                      </p>

                      <div className="flex items-center gap-2 flex-wrap text-[11px] text-[#7D746A]">
                        <span className="font-bold text-[#1E1B18]">{rev.customerName}</span>
                        {rev.isVerifiedBuyer && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px]">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Acheteur vérifié</span>
                          </span>
                        )}
                      </div>

                      {rev.replyFromAdmin && (
                        <div className="mt-2 p-3 rounded-xl bg-white border border-[#E5DDD0] text-xs space-y-1">
                          <p className="font-bold text-[#21463A] flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-[#C83E4D]" />
                            <span>Réponse de l’atelier Sticky &amp; Kawaii :</span>
                          </p>
                          <p className="text-[#5C534A] leading-relaxed">{rev.replyFromAdmin}</p>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          );
        })()}

        {/* Related Products (6 cards: 2x3 on mobile, 3x2 on tablet, 6x1 on desktop) */}
        {relatedProducts.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#1E1B18]">
              Tu aimerais peut-être aussi
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 sm:gap-3">
              {relatedProducts.map((rel) => {
                const { pricing: relPrice, hasVariablePrices: relVariable } =
                  resolveProductCardPricing(rel, { flashSales, nowMs });
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => {
                      onSelectProduct(rel);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="group bg-white border border-[#E5DDD0] hover:border-[#B82E3D]/55 rounded-xl p-2 text-left hover:-translate-y-0.5 hover:shadow-sm transition-all cursor-pointer flex flex-col"
                  >
                    <div className="aspect-square w-full max-w-[155px] mx-auto rounded-lg overflow-hidden bg-[#F7F3EE] border border-[#EFE7DC] mb-2">
                      {rel.imageUrl ? (
                        <img
                          src={getOptimizedProductImageUrl(rel.imageUrl, 360)}
                          alt={rel.imageAlt || rel.name}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onError={(e) => handleOptimizedImageError(e, rel.imageUrl)}
                          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                          <Package className="w-6 h-6" />
                        </div>
                      )}
                    </div>
                    <p className="font-editorial text-xs font-bold text-[#21463A] group-hover:text-[#B82E3D] line-clamp-1">
                      {rel.name}
                    </p>
                    <p className="text-xs font-bold text-[#1E1B18] tabular-nums mt-0.5">
                      {relVariable ? 'dès ' : ''}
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
  const knownBaseCategory =
    activeFilter !== 'all' && activeFilter in SHOP_CATEGORY_LABELS
      ? SHOP_CATEGORY_LABELS[activeFilter as ShopCollectionCategory]
      : null;

  const heroTitle =
    activeFilter === 'all'
      ? 'Tous les produits'
      : knownBaseCategory
      ? knownBaseCategory.label
      : String(activeFilter);
  const heroDescription =
    activeFilter === 'all'
      ? 'Papeterie illustrée, stickers originaux, cartes postales et créations fabriquées avec soin.'
      : knownBaseCategory
      ? knownBaseCategory.description
      : `Découvre toutes les créations de la collection « ${activeFilter} ».`;

  const activeFlashBanners = flashSales
    .filter((fs) => getFlashSaleStatus(fs, nowMs) === 'active')
    .sort((a, b) => a.endAt - b.endAt);
  const upcomingFlashBanners = flashSales
    .filter((fs) => getFlashSaleStatus(fs, nowMs) === 'upcoming')
    .sort((a, b) => a.startAt - b.startAt);
  const heroFlashBanners: Array<{ sale: ShopFlashSale; mode: 'active' | 'upcoming' }> = [
    ...activeFlashBanners.map((sale) => ({ sale, mode: 'active' as const })),
    ...upcomingFlashBanners.slice(0, activeFlashBanners.length > 0 ? 1 : 2).map((sale) => ({
      sale,
      mode: 'upcoming' as const,
    })),
  ];

  const scrollToCatalogGrid = () => {
    window.setTimeout(() => {
      catalogGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleFlashBannerClick = (sale: ShopFlashSale) => {
    const targetedProducts = visibleCatalogProducts.filter((p) =>
      doesFlashSaleTargetProduct(p, sale)
    );
    if (sale.targetType === 'products' && targetedProducts.length === 1) {
      onSelectProduct(targetedProducts[0]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const baseCats = Array.isArray(sale.categories) ? sale.categories : [];
    const mergedCols = Array.from(
      new Set(
        [
          ...(Array.isArray(sale.customCategories) ? sale.customCategories : []),
          ...(Array.isArray(sale.subCategories) ? sale.subCategories : []),
        ]
          .map((s) => String(s || '').trim())
          .filter(Boolean)
      )
    );
    if (sale.targetType === 'categories') {
      if (baseCats.length === 1 && mergedCols.length === 0) {
        setActiveFlashFilterSaleId(null);
        setSearchQuery('');
        onChangeFilter(baseCats[0]);
        scrollToCatalogGrid();
        return;
      }
      if (mergedCols.length === 1 && baseCats.length === 0) {
        setActiveFlashFilterSaleId(null);
        setSearchQuery('');
        onChangeFilter(mergedCols[0]);
        scrollToCatalogGrid();
        return;
      }
    }

    // Multiple products or multiple categories -> filter grid cleanly to this flash sale's selection
    setSearchQuery('');
    setOnlyInStock(false);
    setActiveFlashFilterSaleId(sale.id);
    onChangeFilter('all');
    scrollToCatalogGrid();
  };

  const customCategoryCounts = new Map<string, number>();
  (customCategories || []).forEach((cat) => {
    const clean = (cat || '').trim();
    if (clean && !customCategoryCounts.has(clean)) {
      customCategoryCounts.set(clean, 0);
    }
  });
  visibleCatalogProducts.forEach((p) => {
    const customName = (p.collectionName || p.subCategory || '').trim();
    if (!customName) return;
    customCategoryCounts.set(customName, (customCategoryCounts.get(customName) || 0) + 1);
  });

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
  const knownCollectionOpt = collectionOptions.find(
    (opt) => String(opt.id).toLowerCase() === String(activeFilter).toLowerCase()
  );
  const currentCatOption = knownCollectionOpt || {
    id: activeFilter,
    label: String(activeFilter),
    description: 'Collection de la boutique',
    count: visibleCatalogProducts.filter(
      (p) => (p.collectionName || p.subCategory || '').trim().toLowerCase() === String(activeFilter).trim().toLowerCase()
    ).length,
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 sm:py-6 space-y-4 sm:space-y-6">
      {/* Storefront Header Card — Chalet de Noël Sticky & Kawaii */}
      <section className="relative rounded-2xl sm:rounded-[26px] shadow-md border-2 border-[#C99A3B]/55 bg-gradient-to-b from-[#FFFDF9] via-[#FDF8EE] to-[#F7EFE0] overflow-visible">
        {/* Festive Chalet Roof Awning + Twinkling Pine Garland */}
        <div className="relative w-full select-none rounded-t-[14px] sm:rounded-t-[24px] overflow-hidden" aria-hidden="true">
          <ChaletAwningStrip />
          {isWinterTheme && (
            <div className="-mt-2">
              <FestivePineGarland className="h-12 sm:h-[60px]" />
            </div>
          )}
        </div>

        {/* Holly sprig tucked cleanly in top-right corner without overlapping text */}
        {isWinterTheme && (
          <HollySprigCorner className="top-[70px] sm:top-[80px] right-2.5 sm:right-3 !w-8 !h-8 sm:!w-9 sm:!h-9 opacity-90" />
        )}

        <div className="relative px-4 sm:px-7 pt-2 sm:pt-3 pb-4 sm:pb-5 space-y-3.5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pr-10 sm:pr-12">
            <div className="space-y-1 flex-1 min-w-0">
              <div className="text-xs sm:text-[13px] font-semibold tracking-wide text-[#B82E3D]">
                {directEditMode && onUpdateCatalogCopy ? (
                  <DirectText
                    editing
                    value={catalogCopy?.eyebrow || ''}
                    placeholder={isNoelTheme ? 'Chalet de Noël · Sticky & Kawaii · Idées cadeaux' : 'Sticky & Kawaii · Boutique officielle'}
                    onChange={(val) => onUpdateCatalogCopy({ eyebrow: val })}
                  />
                ) : catalogCopy?.eyebrow ? (
                  <span>{catalogCopy.eyebrow}</span>
                ) : isNoelTheme ? (
                  <>
                    <span>Chalet de Noël</span>
                    <span className="mx-1.5 text-[#C99A3B]" aria-hidden="true">·</span>
                    <span className="text-[#21463A]">Sticky &amp; Kawaii</span>
                    <span className="hidden sm:inline text-[#6E655C] font-normal">
                      {' '}· Idées cadeaux
                    </span>
                  </>
                ) : (
                  <>
                    <span>Sticky &amp; Kawaii</span>
                    <span className="mx-1.5 text-[#C99A3B]" aria-hidden="true">·</span>
                    <span className="text-[#21463A]">Boutique officielle</span>
                  </>
                )}
              </div>
              {directEditMode && onUpdateCatalogCopy ? (
                <DirectText
                  as="h1"
                  editing
                  value={catalogCopy?.heroTitle ?? heroTitle}
                  placeholder={heroTitle}
                  onChange={(val) => onUpdateCatalogCopy({ heroTitle: val })}
                  className="font-editorial text-2xl sm:text-3xl font-bold text-[#1D3B31] leading-tight"
                />
              ) : (
                <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1D3B31] leading-tight">
                  {activeFilter === 'all' && catalogCopy?.heroTitle ? catalogCopy.heroTitle : heroTitle}
                </h1>
              )}
              {directEditMode && onUpdateCatalogCopy ? (
                <DirectText
                  as="p"
                  multiline
                  editing
                  value={catalogCopy?.heroDescription ?? heroDescription}
                  placeholder={heroDescription}
                  onChange={(val) => onUpdateCatalogCopy({ heroDescription: val })}
                  className="text-xs sm:text-sm text-[#5C534A] leading-relaxed"
                />
              ) : (
                <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                  {activeFilter === 'all' && catalogCopy?.heroDescription ? catalogCopy.heroDescription : heroDescription}
                </p>
              )}
            </div>

            {onOpenGiftCard && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {directEditMode && onUpdateCatalogCopy ? (
                  <div
                    className={`px-4 py-2 text-white text-xs sm:text-[13px] font-bold rounded-xl inline-flex items-center gap-2 border ${
                      isNoelTheme
                        ? 'bg-gradient-to-r from-[#B82E3D] to-[#981F2D] border-[#E6C26E]/80'
                        : siteTheme === 'hiver'
                          ? 'bg-gradient-to-r from-[#1D5B8A] to-[#16466B] border-[#9CC5E3]/70'
                          : 'bg-gradient-to-r from-[#6B3FA0] to-[#563082] border-[#C9AEE6]/70'
                    }`}
                  >
                    <Gift className="w-4 h-4 text-[#FBE192] shrink-0" />
                    <DirectText
                      editing
                      value={catalogCopy?.giftCardButtonLabel ?? 'Commander une carte cadeau'}
                      placeholder="Commander une carte cadeau"
                      onChange={(val) => onUpdateCatalogCopy({ giftCardButtonLabel: val })}
                      inputClassName="!text-[#1E1B18] min-w-[190px]"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenGiftCard}
                    className={`px-4 py-2.5 text-white text-xs sm:text-[13px] font-bold rounded-xl cursor-pointer inline-flex items-center gap-2 transition-all shadow-sm hover:shadow whitespace-nowrap border ${
                      isNoelTheme
                        ? 'bg-gradient-to-r from-[#B82E3D] to-[#981F2D] hover:from-[#9F2433] hover:to-[#7E1824] border-[#E6C26E]/80'
                        : siteTheme === 'hiver'
                          ? 'bg-gradient-to-r from-[#1D5B8A] to-[#16466B] hover:from-[#174C75] hover:to-[#113958] border-[#9CC5E3]/70'
                          : 'bg-gradient-to-r from-[#6B3FA0] to-[#563082] hover:from-[#5D368C] hover:to-[#48276E] border-[#C9AEE6]/70'
                    }`}
                    title="Offrir une carte cadeau Sticky & Kawaii (10 €, 15 €, 20 €, 30 € ou 50 €)"
                  >
                    <Gift className="w-4 h-4 text-[#FBE192] shrink-0" />
                    <span>{catalogCopy?.giftCardButtonLabel || 'Commander une carte cadeau'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {heroFlashBanners.length > 0 && (
            <div className="space-y-2">
              {heroFlashBanners.map(({ sale, mode }) => {
                const targetedCount = visibleCatalogProducts.filter((p) =>
                  doesFlashSaleTargetProduct(p, sale)
                ).length;
                const ctaLabel =
                  mode === 'upcoming'
                    ? targetedCount === 1
                      ? 'Voir le produit & m’alerter'
                      : `Voir les ${targetedCount} produit${targetedCount > 1 ? 's' : ''} & m’alerter`
                    : sale.targetType === 'products' && targetedCount === 1
                    ? 'Voir le produit'
                    : sale.targetType === 'categories' &&
                      (sale.categories?.length || 0) +
                        (sale.customCategories?.length || 0) +
                        (sale.subCategories?.length || 0) ===
                        1
                    ? (sale.customCategories?.length || 0) + (sale.subCategories?.length || 0) === 1
                      ? 'Voir la collection'
                      : 'Voir la catégorie'
                    : `Voir la sélection (${targetedCount})`;

                return (
                  <FlashSaleHeroBanner
                    key={sale.id}
                    sale={sale}
                    mode={mode}
                    nowMs={nowMs}
                    currency={currency}
                    ctaLabel={ctaLabel}
                    onClick={handleFlashBannerClick}
                  />
                );
              })}
            </div>
          )}

          {/* Clean Aligned Filters Bar */}
          <div className="pt-3 border-t border-[#E5D8C3] flex flex-col md:flex-row md:items-center gap-2">
            {/* Search input: Row 1 full width on mobile, center flex-1 on desktop */}
            <div className="relative w-full md:order-2 md:flex-1 md:max-w-sm">
              <Search className="w-4 h-4 text-[#7D746A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un sticker, carnet, collection..."
                className="w-full h-10 pl-9 pr-3 bg-white border border-[#DFD5C5] focus:border-[#21463A] rounded-xl text-xs sm:text-sm text-[#1E1B18] placeholder:text-[#8E8478] focus:outline-none select-text"
              />
            </div>

            {/* Mobile 2-column balanced pair (Category + Sort); unwraps on desktop via md:contents */}
            <div className="grid grid-cols-2 gap-2 md:contents">
              {/* Category Dropdown */}
              <div className="relative md:order-1 md:w-52 shrink-0" ref={catDropdownRef}>
                <button
                  type="button"
                  onClick={() => setCatDropdownOpen((o) => !o)}
                  aria-expanded={catDropdownOpen}
                  aria-haspopup="listbox"
                  className="w-full h-10 inline-flex items-center justify-between gap-2 px-3 rounded-xl bg-white border border-[#DFD5C5] hover:border-[#21463A] text-xs sm:text-[13px] font-semibold text-[#1D3B31] transition-colors cursor-pointer"
                >
                  <span className="truncate">{currentCatOption.label}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#5C534A] transition-transform shrink-0 ${
                      catDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {catDropdownOpen && (
                  <div
                    role="listbox"
                    className="absolute left-0 mt-1.5 w-72 max-w-[calc(100vw-2rem)] max-h-80 overflow-y-auto rounded-2xl bg-white border border-[#DFD5C5] shadow-xl py-1.5 z-50"
                  >
                    {collectionOptions.map((opt) => {
                      const isSelected = String(opt.id).toLowerCase() === String(activeFilter).toLowerCase();
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setActiveFlashFilterSaleId(null);
                            onChangeFilter(opt.id);
                            setCatDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#EEF6F3] text-[#21463A]'
                              : 'text-[#1E1B18] hover:bg-[#FAF6EE]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold truncate">{opt.label}</p>
                            <p className="text-[11px] text-[#7D746A] truncate">{opt.description}</p>
                          </div>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border tabular-nums shrink-0 ${
                              isSelected
                                ? 'bg-[#21463A] text-[#FBE192] border-[#21463A]'
                                : 'bg-[#FAF7F2] border-[#E5DDD0] text-[#5C534A]'
                            }`}
                          >
                            {opt.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Type / Format Dropdown (dynamic centralized format catalog) */}
              {availableFormatOptions.length > 0 && (
                <div className="relative md:order-2 md:w-48 shrink-0">
                  <select
                    value={activeTypeFilter}
                    onChange={(e) => setActiveTypeFilter(e.target.value)}
                    aria-label="Filtrer par type ou format"
                    className="w-full h-10 px-3 bg-white border border-[#DFD5C5] hover:border-[#21463A] rounded-xl text-xs sm:text-[13px] font-semibold text-[#1D3B31] focus:outline-none cursor-pointer truncate"
                  >
                    <option value="all">Tous les formats</option>
                    {availableFormatOptions.map((fmt) => (
                      <option key={fmt.key} value={fmt.key}>
                        {fmt.plural}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Sort Dropdown */}
              <div className="relative md:order-4 md:w-44 shrink-0 h-10 inline-flex items-center gap-1.5 px-3 bg-white border border-[#DFD5C5] hover:border-[#21463A] rounded-xl transition-colors">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#5C534A] shrink-0" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  aria-label="Trier les produits"
                  className="w-full bg-transparent text-xs sm:text-[13px] font-semibold text-[#1D3B31] focus:outline-none cursor-pointer truncate"
                >
                  <option value="newest">Plus récents</option>
                  <option value="price_asc">Prix croissant</option>
                  <option value="price_desc">Prix décroissant</option>
                  <option value="name">Ordre A → Z</option>
                </select>
              </div>
            </div>

            {/* Clean Stock Filter (inline quiet bar on mobile with item count, aligned control on desktop) */}
            <div className="md:order-3 flex items-center justify-between md:justify-start pt-0.5 md:pt-0 md:ml-auto shrink-0">
              <label className="inline-flex items-center gap-2 md:h-10 md:px-3 md:bg-white md:border md:border-[#DFD5C5] md:hover:border-[#21463A] md:rounded-xl text-xs font-semibold text-[#1D3B31] cursor-pointer whitespace-nowrap transition-colors select-none">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-[#21463A]"
                />
                <span>En stock uniquement</span>
              </label>

              <span className="md:hidden text-[11px] font-medium text-[#7D746A] tabular-nums">
                {filteredProducts.length} article{filteredProducts.length > 1 ? 's' : ''}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Active Flash Sale Filter Banner Chip */}
      {activeFlashFilterSale && (
        <div
          ref={catalogGridRef}
          className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl bg-[#FFF3F4] border border-[#F5C2C7] text-[11.5px] sm:text-xs text-[#9E2434]"
        >
          <span className="font-bold inline-flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Flame className="w-4 h-4 text-[#C62839] animate-flash-flame shrink-0" />
            <span className="truncate">
              <span className="hidden sm:inline">Sélection Vente Flash : </span>
              <strong>{activeFlashFilterSale.name}</strong> ({filteredProducts.length})
            </span>
          </span>
          <button
            type="button"
            onClick={() => setActiveFlashFilterSaleId(null)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#FAF7F2] border border-[#E5B8BE] text-[#9E2434] font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span className="sm:hidden">Tout voir</span>
            <span className="hidden sm:inline">Afficher tout le catalogue</span>
          </button>
        </div>
      )}

      {/* Product Grid: Always 4 columns on desktop (2 mobile, 3 tablet, 4 desktop), uniform height */}
      {visibleCatalogProducts.length === 0 ? (
        <section
          ref={activeFlashFilterSale ? undefined : catalogGridRef}
          className="bg-white border border-[#E5DDD0] rounded-[24px] p-8 sm:p-12 text-center space-y-4"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] text-[#C83E4D] flex items-center justify-center mx-auto">
            <Package className="w-6 h-6" />
          </div>
          <h2 className="font-editorial text-xl font-bold text-[#1E1B18]">
            Aucun produit publié pour le moment
          </h2>
          <p className="text-sm text-[#5C534A] max-w-xl mx-auto">
            {isAdmin
              ? 'Ouvre le Bureau de Vente (BV) pour importer tes produits SumUp ou créer ton premier article.'
              : 'La boutique est en cours de préparation avec mes créations de papeterie illustrée.'}
          </p>
        </section>
      ) : filteredProducts.length === 0 ? (
        <section
          ref={activeFlashFilterSale ? undefined : catalogGridRef}
          className="bg-white border border-[#E5DDD0] rounded-[24px] p-8 text-center space-y-3"
        >
          <p className="font-editorial text-lg font-bold text-[#1E1B18]">
            Aucun article ne correspond à ta recherche
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveTypeFilter('all');
              setOnlyInStock(false);
              setActiveFlashFilterSaleId(null);
              onChangeFilter('all');
            }}
            className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer"
          >
            Réinitialiser les filtres
          </button>
        </section>
      ) : (
        <div ref={activeFlashFilterSale ? undefined : catalogGridRef} className="space-y-6">
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-5">
            {paginatedProducts.map((product, productIdx) => {
              const totalStock = product.isCustomizableBox
                ? typeof product.boxConfig?.maxBoxStock === 'number'
                  ? Math.max(0, product.boxConfig.maxBoxStock)
                  : 99
                : getEffectiveProductStock(product);
              const isOut = totalStock <= 0;
              const { pricing, hasVariablePrices } = resolveProductCardPricing(product, {
                flashSales,
                nowMs,
              });
              const activeCardFlash =
                pricing.promoSource === 'flash_sale' && pricing.flashSale
                  ? pricing.flashSale
                  : undefined;
              const upcomingCardFlash =
                !pricing.hasPromo && !pricing.isNewActive
                  ? findUpcomingFlashSaleForProduct(product, flashSales, nowMs)
                  : undefined;

              const bidirectionalCardOpts = !product.isCustomizableBox
                ? getBidirectionalFormatOptionsForProduct(
                    product,
                    visibleCatalogProducts,
                    settings,
                    { includeUnpublished: false, nowMs }
                  )
                : [];
              const hasDenominations =
                Boolean(product.isCustomizableBox) ||
                bidirectionalCardOpts.length > 1 ||
                (Array.isArray(product.variants) && product.variants.length > 0);

            return (
              <article
                key={product.id}
                onClick={() => {
                  onSelectProduct(product);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`group relative overflow-hidden bg-white rounded-[18px] sm:rounded-[22px] flex flex-col h-full shadow-xs hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer ${
                  isNoelTheme
                    ? 'border-2 border-[#EAC8CB] hover:border-[#C62839]'
                    : 'border border-[#E5DDD0] hover:border-[#21463A]/60'
                }`}
              >
                {/* Crisp Candy-Cane Sucre d'Orge Christmas Ribbon Trim */}
                <CandyCaneRibbonTrim className="shrink-0" />

                {isNoelTheme && (
                  <HollySprigCorner className="top-1 right-1 !w-7 !h-7 sm:!w-9 sm:!h-9 z-10" />
                )}

                <div className="p-2 sm:p-3.5 flex flex-col flex-1">
                {/* Compact Square Thumbnail + Graphic Overlay Banners */}
                <div className="group/img relative mb-2 sm:mb-3 aspect-square w-full rounded-xl overflow-hidden bg-[#FAF6F4] border border-[#F0E5E2]">
                  {product.imageUrl ? (
                    <div className="w-full h-full transition-transform duration-300 group-hover:scale-[1.04]">
                      <img
                        src={getOptimizedProductImageUrl(product.imageUrl, 480)}
                        alt={product.imageAlt || product.name}
                        referrerPolicy="no-referrer"
                        loading={productIdx < 12 ? 'eager' : 'lazy'}
                        fetchPriority={productIdx < 8 ? 'high' : 'auto'}
                        decoding="async"
                        onError={(e) => handleOptimizedImageError(e, product.imageUrl)}
                        style={getThumbnailCropStyle(getShopProductThumbnailCrop(product))}
                        className={`w-full h-full object-cover ${
                          isOut ? 'opacity-60 grayscale-[35%]' : ''
                        }`}
                      />
                    </div>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-[#8E8478] p-3">
                      <Package className="w-8 h-8 mb-1 text-[#C83E4D]/50" />
                      <span className="text-xs font-medium text-center line-clamp-2">{product.name}</span>
                    </div>
                  )}

                  {pricing.isNewActive && (
                    <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 bg-[#21463A] text-[#FBE192] border border-[#C99A3B]/50 px-1.5 sm:px-2.5 py-0.5 rounded-md text-[9.5px] sm:text-[11px] font-black tracking-wider uppercase shadow-sm">
                      ✨ NOUVEAUTÉ
                    </div>
                  )}

                  {!pricing.isNewActive && pricing.hasPromo && (
                    <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 bg-[#B82E3D] text-white px-1.5 sm:px-2.5 py-0.5 rounded-md text-[9.5px] sm:text-[11px] font-black tracking-wider uppercase shadow-sm inline-flex items-center gap-0.5 sm:gap-1">
                      {pricing.promoSource === 'flash_sale' && (
                        <Flame className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#F3D27A] animate-flash-flame shrink-0" />
                      )}
                      <span>
                        {pricing.promoSource === 'flash_sale' ? 'FLASH' : 'PROMO'}
                        {pricing.discountPercent ? ` −${pricing.discountPercent}%` : ''}
                      </span>
                    </div>
                  )}

                  {!pricing.isNewActive && !pricing.hasPromo && upcomingCardFlash && (
                    <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 bg-[#21463A] text-[#FBE192] border border-[#C99A3B]/60 px-1.5 sm:px-2.5 py-0.5 rounded-md text-[9px] sm:text-[10.5px] font-black tracking-wide uppercase shadow-sm inline-flex items-center gap-0.5 sm:gap-1 max-w-[calc(100%-12px)]">
                      <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                      <span className="truncate">
                        <span className="hidden sm:inline">PROMO </span>
                        {upcomingCardFlash.discountType === 'percent'
                          ? `−${upcomingCardFlash.discountValue}%`
                          : `−${formatPriceCents(upcomingCardFlash.discountValue, currency)}`}{' '}
                        BIENTÔT
                      </span>
                    </div>
                  )}

                  {isOut && (
                    <div className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 bg-[#1E1B18]/85 text-white px-1.5 sm:px-2.5 py-0.5 rounded-md text-[9.5px] sm:text-[11px] font-bold">
                      Épuisé
                    </div>
                  )}

                  {isAdmin && onSaveProduct && (product.imageUrl || !product.isGiftCard) && (
                    <div
                      className={`absolute bottom-2 right-2 z-20 flex items-center gap-1 transition-opacity duration-150 ${
                        directEditMode
                          ? 'opacity-100'
                          : 'opacity-0 group-hover/img:opacity-100 focus-within:opacity-100'
                      }`}
                    >
                      {!product.isGiftCard && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setQuickEditProduct(product);
                          }}
                          className="w-7 h-7 rounded-lg bg-white/95 hover:bg-emerald-50 border border-[#D6CEC2] hover:border-emerald-300 text-[#21463A] hover:text-[#14533D] inline-flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                          title="Modifier ce produit"
                          aria-label="Modifier ce produit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {!product.isGiftCard && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setDraftConfirmProduct(product);
                          }}
                          className="w-7 h-7 rounded-lg bg-white/95 hover:bg-amber-50 border border-[#D6CEC2] hover:border-amber-300 text-[#5C534A] hover:text-[#9A5B13] inline-flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                          title="Passer ce produit en brouillon"
                          aria-label="Passer ce produit en brouillon"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {product.imageUrl && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setCropProductTarget(product);
                          }}
                          className="w-7 h-7 rounded-lg bg-white/95 hover:bg-white border border-[#D6CEC2] text-[#21463A] hover:text-[#B82E3D] inline-flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                          title="Recadrer la miniature"
                          aria-label="Recadrer la miniature"
                        >
                          <Crop className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                </div>

                {/* Card Body (Uniform Flex Grow — crisp mobile proportions) */}
                <div className="flex-1 flex flex-col">
                  <p className="text-[10.5px] sm:text-xs font-semibold text-[#7D746A] truncate mb-0.5 sm:mb-1">
                    {SHOP_CATEGORY_LABELS[product.category]?.shortLabel || product.category}
                    {(product.collectionName || product.subCategory || '').trim()
                      ? ` · ${(product.collectionName || product.subCategory || '').trim()}`
                      : ''}
                  </p>

                  <h2 className="font-editorial text-[13.5px] sm:text-[17px] font-bold text-[#21463A] group-hover:text-[#B82E3D] transition-colors leading-snug line-clamp-2 min-h-[2.3rem] sm:min-h-[2.6rem]">
                    {product.name}
                  </h2>

                  {(() => {
                    const cardRevs = publishedReviewsByProduct.get(product.id) || [];
                    if (cardRevs.length === 0) return null;
                    const cardAvg =
                      Math.round((cardRevs.reduce((s, r) => s + (r.rating || 5), 0) / cardRevs.length) * 10) / 10;
                    return (
                      <div className="mt-1 flex items-center gap-1 text-[10.5px] sm:text-[11px] font-bold text-[#1E1B18]">
                        <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-amber-400 text-amber-400" />
                        <span>{cardAvg.toFixed(1).replace('.', ',')}</span>
                        <span className="font-normal text-[#7D746A]">({cardRevs.length})</span>
                      </div>
                    );
                  })()}
                </div>

                {/* Card Footer (Aligned at bottom across all cards — clean mobile flash sale rhythm) */}
                <div className="pt-2 sm:pt-2.5 mt-2 sm:mt-2.5 border-t border-[#E5DDD0]/80 space-y-1.5 sm:space-y-2">
                  <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                    <div className="flex items-baseline gap-1 sm:gap-1.5 tabular-nums flex-wrap min-w-0">
                      <span
                        className={`font-editorial text-[13.5px] sm:text-base font-bold ${
                          activeCardFlash && !pricing.isNewActive
                            ? 'text-[#B82E3D]'
                            : 'text-[#1D3B31]'
                        }`}
                      >
                        {hasVariablePrices ? 'dès ' : ''}
                        {formatPriceCents(pricing.finalPriceCents, currency)}
                      </span>
                      {pricing.hasPromo && pricing.referencePriceCents && pricing.referencePriceCents > pricing.finalPriceCents && (
                        <span className="text-[10.5px] sm:text-[11px] text-[#8E8478] line-through">
                          {formatPriceCents(pricing.referencePriceCents, currency)}
                        </span>
                      )}
                    </div>
                    {!hasDenominations && (
                      <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FDF2F3] group-hover:bg-[#B82E3D] text-[#B82E3D] group-hover:text-white border border-[#B82E3D]/35 text-xs sm:text-[13px] font-bold shrink-0 transition-all shadow-2xs">
                        <span>Voir</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>

                  {/* Animated Flash Sale Countdown right at the "dès 2,00 €" price level */}
                  {activeCardFlash && !pricing.isNewActive && (
                    <>
                      {pricing.isVariantSpecificPromo &&
                        pricing.promoVariantLabels &&
                        pricing.promoVariantLabels.length > 0 && (
                          <p className="text-[10px] sm:text-[11px] font-bold text-[#B82E3D] truncate">
                            Sur : {pricing.promoVariantLabels.slice(0, 2).join(', ')}
                            {pricing.promoVariantLabels.length > 2
                              ? ` +${pricing.promoVariantLabels.length - 2}`
                              : ''}
                          </p>
                        )}
                      <ProductCardFlashNotice
                        sale={activeCardFlash}
                        mode="active"
                        nowMs={nowMs}
                        currency={currency}
                        normalPriceCents={pricing.normalPriceCents}
                        hasVariablePrices={hasVariablePrices}
                      />
                    </>
                  )}
                  {!activeCardFlash && upcomingCardFlash && (
                    <ProductCardFlashNotice
                      sale={upcomingCardFlash}
                      mode="upcoming"
                      nowMs={nowMs}
                      currency={currency}
                      normalPriceCents={pricing.normalPriceCents}
                      hasVariablePrices={hasVariablePrices}
                    />
                  )}

                  {hasDenominations ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectProduct(product);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`w-full py-2 sm:py-2.5 px-2 sm:px-3 text-white text-[12px] sm:text-sm font-bold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1 sm:gap-1.5 shadow-2xs whitespace-nowrap ${
                        isNoelTheme
                          ? 'bg-[#C62839] hover:bg-[#9E1E2C]'
                          : 'bg-[#21463A] hover:bg-[#B82E3D]'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FBE4A4] shrink-0" />
                      <span className="sm:hidden">Découvrir</span>
                      <span className="hidden sm:inline">Découvrir le produit</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isOut}
                      onClick={(e) => handleQuickAdd(e, product)}
                      className={`w-full py-2 sm:py-2.5 px-2 sm:px-3 disabled:bg-stone-200 disabled:text-stone-500 text-white text-[12px] sm:text-sm font-bold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1 sm:gap-1.5 shadow-2xs whitespace-nowrap ${
                        isNoelTheme
                          ? 'bg-[#C62839] hover:bg-[#9E1E2C]'
                          : 'bg-[#21463A] hover:bg-[#B82E3D]'
                      }`}
                    >
                      {addedFlashId === product.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FBE4A4] shrink-0" />
                          <span>{isNoelTheme ? 'Dans la hotte !' : 'Ajouté !'}</span>
                        </>
                      ) : isOut ? (
                        <span>Rupture</span>
                      ) : (
                        <>
                          <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FBE4A4] shrink-0" />
                          <span className="sm:hidden">
                            {isNoelTheme ? 'Dans la hotte' : 'Ajouter'}
                          </span>
                          <span className="hidden sm:inline">
                            {isNoelTheme ? 'Ajouter dans la hotte' : 'Ajouter au panier'}
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                </div>
              </article>
            );
          })}
          </section>

          {/* PAGINATION BAR */}
          <nav
            aria-label="Pagination du catalogue"
            className="bg-white border border-[#E7DEC8] rounded-2xl px-3.5 sm:px-5 py-3 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4"
          >
            <p className="text-xs sm:text-[13px] font-semibold text-[#5C534A] tabular-nums">
              Affichage de{' '}
              <strong className="text-[#1D3B31]">
                {(safeCurrentPage - 1) * PRODUCTS_PER_PAGE + 1}–
                {Math.min(safeCurrentPage * PRODUCTS_PER_PAGE, filteredProducts.length)}
              </strong>{' '}
              sur <strong className="text-[#1D3B31]">{filteredProducts.length}</strong>{' '}
              produit{filteredProducts.length > 1 ? 's' : ''}
            </p>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-1 sm:gap-1.5 flex-nowrap">
                <button
                  type="button"
                  disabled={safeCurrentPage <= 1}
                  onClick={() => handleGoToPage(safeCurrentPage - 1)}
                  aria-label="Page précédente"
                  className="h-9 w-9 sm:w-auto sm:px-3 rounded-xl border border-[#E7DEC8] bg-white hover:bg-[#FAF6EE] disabled:opacity-40 disabled:pointer-events-none text-xs sm:text-[13px] font-bold text-[#1D3B31] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Précédent</span>
                </button>

                {/* Mobile compact pagination (max 5 items, always 1 row) */}
                <div className="flex sm:hidden items-center gap-1">
                  {mobilePaginationItems.map((item) => {
                    if (typeof item !== 'number') {
                      return (
                        <span
                          key={item}
                          aria-hidden="true"
                          className="w-5 text-center text-xs font-bold text-[#8A7D6D] select-none"
                        >
                          …
                        </span>
                      );
                    }
                    const isActive = item === safeCurrentPage;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => handleGoToPage(item)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`min-w-[34px] h-9 px-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer tabular-nums border ${
                          isActive
                            ? isNoelTheme
                              ? 'bg-[#C62839] text-white border-[#C62839] shadow-2xs'
                              : 'bg-[#21463A] text-white border-[#21463A] shadow-2xs'
                            : 'bg-white hover:bg-[#FAF6EE] text-[#1D3B31] border-[#E7DEC8]'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>

                {/* Tablet & desktop pagination (max 7 items, always 1 row) */}
                <div className="hidden sm:flex items-center gap-1.5">
                  {desktopPaginationItems.map((item) => {
                    if (typeof item !== 'number') {
                      return (
                        <span
                          key={item}
                          aria-hidden="true"
                          className="w-6 text-center text-xs font-bold text-[#8A7D6D] select-none"
                        >
                          …
                        </span>
                      );
                    }
                    const isActive = item === safeCurrentPage;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => handleGoToPage(item)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`min-w-[36px] h-9 px-2.5 rounded-xl text-[13px] font-extrabold transition-colors cursor-pointer tabular-nums border ${
                          isActive
                            ? isNoelTheme
                              ? 'bg-[#C62839] text-white border-[#C62839] shadow-2xs'
                              : 'bg-[#21463A] text-white border-[#21463A] shadow-2xs'
                            : 'bg-white hover:bg-[#FAF6EE] text-[#1D3B31] border-[#E7DEC8]'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={safeCurrentPage >= totalPages}
                  onClick={() => handleGoToPage(safeCurrentPage + 1)}
                  aria-label="Page suivante"
                  className="h-9 w-9 sm:w-auto sm:px-3 rounded-xl border border-[#E7DEC8] bg-white hover:bg-[#FAF6EE] disabled:opacity-40 disabled:pointer-events-none text-xs sm:text-[13px] font-bold text-[#1D3B31] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0"
                >
                  <span className="hidden sm:inline">Suivant</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </nav>
        </div>
      )}

      <ThumbnailCropModal
        isOpen={Boolean(cropProductTarget)}
        imageUrl={cropProductTarget?.imageUrl || ''}
        title={cropProductTarget?.name || 'Recadrer la miniature'}
        aspectClassName="aspect-square"
        aspectLabel="Miniature carrée 1:1 (Boutique & Nouveautés)"
        initialCrop={getShopProductThumbnailCrop(cropProductTarget)}
        onClose={() => setCropProductTarget(null)}
        onSave={async (nextCrop) => {
          if (!cropProductTarget || !onSaveProduct) return;
          await onSaveProduct(withShopProductThumbnailCrop(cropProductTarget, nextCrop));
        }}
      />

      <ProductDraftConfirmModal
        product={draftConfirmProduct}
        onClose={() => setDraftConfirmProduct(null)}
        onConfirm={async (prod) => {
          if (!onSaveProduct) return;
          await onSaveProduct({
            ...prod,
            status: 'draft',
            updatedAt: Date.now(),
          });
        }}
      />

      <ProductQuickEditModal
        product={quickEditProduct}
        allProducts={products}
        currency={currency}
        onClose={() => setQuickEditProduct(null)}
        onOpenInBV={
          isAdmin && onOpenBV
            ? (prod) => onOpenBV('products', prod.id)
            : undefined
        }
        onSave={async (updated) => {
          if (!onSaveProduct) return;
          await onSaveProduct(updated);
        }}
      />
    </div>
  );
};
