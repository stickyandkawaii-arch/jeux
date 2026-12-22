import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Heart,
  Mail,
  Package,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  ShopCartItem,
  ShopProduct,
  ShopStoreSettings,
  ShopWishlistItem,
} from '../../types';
import {
  computeRuleShippingCents,
  formatPriceCents,
  getEffectiveProductStock,
  getEligibleShippingRules,
  isPickupShippingRule,
} from '../../data/defaultShopSettings';
import {
  getOptimizedProductImageUrl,
  handleOptimizedImageError,
} from '../../utils/fastBootstrapAndPreload';
import {
  getEffectiveProductWeightGrams,
  resolveProductPricing,
} from '../../utils/shopPricingEngine';
import { isGiftCardProductId } from '../../data/giftCardProduct';
import { useSiteTheme } from '../../utils/siteTheme';
import {
  buildCatalogProductMap,
  formatUnifiedCartItemDisplay,
  resolveVariantDisplayLabel,
  resolveVariantImageUrl,
} from '../../utils/illustrationVariants';

export interface ShopSlideCartDrawerProps {
  isOpen: boolean;
  cart: ShopCartItem[];
  wishlist?: ShopWishlistItem[];
  products: ShopProduct[];
  settings: ShopStoreSettings;
  lastAddedProductId?: string | null;
  hideFloatingHandle?: boolean;
  onOpen: () => void;
  onClose: () => void;
  onAddToCart: (productId: string, variantId?: string, quantity?: number) => void;
  onUpdateQty: (
    productId: string,
    variantId: string | undefined,
    quantity: number,
    cartLineId?: string
  ) => void;
  onRemoveItem: (
    productId: string,
    variantId: string | undefined,
    cartLineId?: string
  ) => void;
  onEditBoxCartItem?: (cartItem: ShopCartItem) => void;
  onToggleWishlist?: (productId: string, variantId?: string) => void;
  onAddCartToWishlist?: () => void;
  onRemoveFromWishlist?: (productId: string, variantId?: string) => void;
  onOpenSantaWishlist?: () => void;
  onSelectProduct: (product: ShopProduct) => void;
  onOpenFullCart: () => void;
  onProceedToCheckout: () => void;
}

interface ResolvedDrawerCartLine {
  cartItem: ShopCartItem;
  product: ShopProduct;
  displayTitle: string;
  variantLabel?: string;
  sku?: string;
  unitPriceCents: number;
  referencePriceCents?: number;
  availableStock: number;
  lineTotalCents: number;
  weightGrams: number;
  imageUrl?: string;
}

export const ShopSlideCartDrawer: React.FC<ShopSlideCartDrawerProps> = ({
  isOpen,
  cart,
  wishlist = [],
  products,
  settings,
  lastAddedProductId,
  hideFloatingHandle = false,
  onOpen,
  onClose,
  onAddToCart,
  onUpdateQty,
  onRemoveItem,
  onEditBoxCartItem,
  onToggleWishlist,
  onAddCartToWishlist,
  onRemoveFromWishlist,
  onOpenSantaWishlist,
  onSelectProduct,
  onOpenFullCart,
  onProceedToCheckout,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const currency = settings.currency || 'EUR';
  const [drawerTab, setDrawerTab] = useState<'cart' | 'wishlist'>('cart');

  const isInWishlist = (productId: string, variantId?: string) =>
    wishlist.some((w) => w.productId === productId && (w.variantId || '') === (variantId || ''));

  const catalogProductMap = useMemo(() => buildCatalogProductMap(products), [products]);

  const resolvedWishlist = useMemo(() => {
    const nowMs = Date.now();
    return wishlist
      .map((item) => {
        const prod = products.find((p) => p.id === item.productId && p.status === 'active');
        if (!prod) return null;
        const variant =
          item.variantId && Array.isArray(prod.variants)
            ? prod.variants.find((v) => v.id === item.variantId)
            : undefined;
        const pricing = resolveProductPricing(prod, {
          variantId: variant?.id,
          flashSales: settings.flashSales || [],
          nowMs,
        });
        return {
          item,
          product: prod,
          variantLabel: variant
            ? resolveVariantDisplayLabel(variant, prod, catalogProductMap)
            : undefined,
          priceCents: pricing.finalPriceCents,
          imageUrl: variant
            ? resolveVariantImageUrl(variant, prod, catalogProductMap)
            : prod.imageUrl,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [wishlist, products, settings.flashSales, catalogProductMap]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const resolvedLines = useMemo<ResolvedDrawerCartLine[]>(() => {
    const out: ResolvedDrawerCartLine[] = [];
    const nowMs = Date.now();
    cart.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId && p.status === 'active');
      if (!prod) {
        const adv = item.boxSelection?.standaloneAdventure;
        if (adv && item.boxSelection) {
          const boxSel = item.boxSelection;
          const safeQty = Math.max(1, item.quantity);
          const unitPrice = Math.max(0, Math.round(Number(adv.priceCents || 0)));
          const unitWeight = Math.max(
            0,
            Number(boxSel.totalWeightGrams || adv.packagingWeightGrams || 0)
          );
          const virtualProd: ShopProduct = {
            id: adv.adventureId || item.productId,
            slug: adv.adventureId || item.productId,
            name: adv.title || 'Aventure interactive',
            shortDescription: '',
            description: '',
            category: 'hors_collections',
            status: 'active',
            priceCents: unitPrice,
            imageUrl: adv.imageUrl || '',
            weightGrams: unitWeight,
            stock: 20,
            isCustomizableBox: true,
            createdAt: nowMs,
            updatedAt: nowMs,
          };
          const modeLabel =
            boxSel.mode === 'surprise'
              ? `🎲 Mode Surprends-moi ! (${boxSel.itemCount} créations secrètes ✨)`
              : `💙 Aventure personnalisée (${boxSel.itemCount} créations)`;
          out.push({
            cartItem: item,
            product: virtualProd,
            displayTitle: virtualProd.name,
            variantLabel: modeLabel,
            unitPriceCents: unitPrice,
            availableStock: 20,
            lineTotalCents: unitPrice * safeQty,
            weightGrams: unitWeight * safeQty,
            imageUrl: virtualProd.imageUrl,
          });
        }
        return;
      }
      const variant =
        item.variantId && Array.isArray(prod.variants)
          ? prod.variants.find((v) => v.id === item.variantId)
          : undefined;
      const pricing = resolveProductPricing(prod, {
        variantId: variant?.id,
        flashSales: settings.flashSales || [],
        nowMs,
      });
      const safeQty = Math.max(1, item.quantity);

      if (prod.isCustomizableBox || item.boxSelection) {
        const boxSel = item.boxSelection;
        const unitWeight = Math.max(
          0,
          Number(boxSel?.totalWeightGrams || prod.boxConfig?.packagingWeightGrams || 0)
        );
        const boxMax = prod.boxConfig?.maxBoxStock;
        const availableStock = typeof boxMax === 'number' ? Math.max(0, boxMax) : 20;
        const modeLabel =
          boxSel?.mode === 'surprise'
            ? `🎲 Mode Surprends-moi ! (${boxSel.itemCount} créations secrètes ✨)`
            : boxSel?.mode === 'custom'
            ? `💙 Coffret personnalisé (${boxSel.itemCount} créations)`
            : 'Coffret personnalisable';

        out.push({
          cartItem: item,
          product: prod,
          displayTitle: prod.name,
          variantLabel: modeLabel,
          sku: prod.sku,
          unitPriceCents: pricing.finalPriceCents,
          referencePriceCents: pricing.hasPromo ? pricing.referencePriceCents : undefined,
          availableStock,
          lineTotalCents: pricing.finalPriceCents * safeQty,
          weightGrams: unitWeight * safeQty,
          imageUrl: prod.imageUrl,
        });
        return;
      }

      const unified = formatUnifiedCartItemDisplay(prod, variant, products, settings);
      const availableStock = getEffectiveProductStock(prod, variant?.id);
      const unitWeight = getEffectiveProductWeightGrams(prod, variant?.id);
      out.push({
        cartItem: item,
        product: prod,
        displayTitle: unified.displayTitle,
        variantLabel: unified.formatLabel || undefined,
        sku: unified.sku || undefined,
        unitPriceCents: pricing.finalPriceCents,
        referencePriceCents: pricing.hasPromo ? pricing.referencePriceCents : undefined,
        availableStock,
        lineTotalCents: pricing.finalPriceCents * safeQty,
        weightGrams: unitWeight * safeQty,
        imageUrl: unified.imageUrl || prod.imageUrl,
      });
    });
    return out;
  }, [cart, products, settings]);

  const totalItemsCount = useMemo(
    () => resolvedLines.reduce((sum, l) => sum + l.cartItem.quantity, 0),
    [resolvedLines]
  );

  const subtotalCents = useMemo(
    () => resolvedLines.reduce((sum, l) => sum + l.lineTotalCents, 0),
    [resolvedLines]
  );

  const hasPhysicalItems = useMemo(
    () =>
      resolvedLines.some(
        (l) => !l.product.isGiftCard && !isGiftCardProductId(l.product.id)
      ),
    [resolvedLines]
  );

  const packagingWeightGrams = useMemo(
    () =>
      hasPhysicalItems ? Math.max(0, Math.round(settings.packagingWeightGrams ?? 11)) : 0,
    [hasPhysicalItems, settings.packagingWeightGrams]
  );

  const totalWeightGrams = useMemo(
    () =>
      resolvedLines.reduce((sum, l) => sum + l.weightGrams, 0) + packagingWeightGrams,
    [resolvedLines, packagingWeightGrams]
  );

  // Determine the effective free shipping threshold (global threshold or lowest active FR rule threshold)
  const freeShippingThresholdCents = useMemo(() => {
    const globalThr = Number(settings.freeShippingGlobalThresholdCents || 0);
    if (globalThr > 0) return globalThr;
    const frRulesWithFree = (settings.shippingRules || []).filter(
      (r) => r.active && r.zone === 'FR' && Number(r.freeThresholdCents || 0) > 0
    );
    if (frRulesWithFree.length > 0) {
      return Math.min(...frRulesWithFree.map((r) => Number(r.freeThresholdCents)));
    }
    return 0;
  }, [settings.freeShippingGlobalThresholdCents, settings.shippingRules]);

  const remainingForFreeShippingCents = useMemo(() => {
    if (freeShippingThresholdCents <= 0) return 0;
    return Math.max(0, freeShippingThresholdCents - subtotalCents);
  }, [freeShippingThresholdCents, subtotalCents]);

  const freeShippingProgressPct = useMemo(() => {
    if (freeShippingThresholdCents <= 0) return 100;
    if (subtotalCents <= 0) return 0;
    return Math.min(100, Math.round((subtotalCents / freeShippingThresholdCents) * 100));
  }, [freeShippingThresholdCents, subtotalCents]);

  const isFreeShippingUnlocked =
    freeShippingThresholdCents > 0 && subtotalCents >= freeShippingThresholdCents && subtotalCents > 0;

  // Estimate default FR shipping cost
  const estimatedShippingCents = useMemo(() => {
    if (resolvedLines.length === 0) return 0;
    if (!hasPhysicalItems) return 0;
    const eligible = getEligibleShippingRules(
      settings.shippingRules || [],
      'FR',
      subtotalCents,
      totalWeightGrams
    );
    const rule =
      eligible.find((r) => !isPickupShippingRule(r)) ||
      eligible[0] ||
      (settings.shippingRules || []).find((r) => r.active && r.zone === 'FR' && !isPickupShippingRule(r)) ||
      (settings.shippingRules || [])[0];
    return computeRuleShippingCents(
      rule,
      subtotalCents,
      settings.freeShippingGlobalThresholdCents
    );
  }, [resolvedLines.length, hasPhysicalItems, settings.shippingRules, settings.freeShippingGlobalThresholdCents, subtotalCents, totalWeightGrams]);

  // Complementary product recommendations ("Ça pourrait te plaire...")
  const complementaryProducts = useMemo(() => {
    const inCartIds = new Set(cart.map((c) => c.productId));
    const cartCategories = new Set(resolvedLines.map((l) => l.product.category));
    const cartCollections = new Set(
      resolvedLines
        .map((l) => (l.product.collectionName || '').trim().toLowerCase())
        .filter(Boolean)
    );

    const nowMs = Date.now();
    const candidates = products
      .filter((p) => {
        if (p.status !== 'active') return false;
        if (p.isCustomizableBox) return false;
        if (inCartIds.has(p.id)) return false;
        const firstInStockVar =
          Array.isArray(p.variants) && p.variants.length > 0
            ? p.variants.find((v) => v.stock > 0)
            : undefined;
        const stock = getEffectiveProductStock(p, firstInStockVar?.id);
        return stock > 0;
      })
      .map((p) => {
        const firstInStockVar =
          Array.isArray(p.variants) && p.variants.length > 0
            ? p.variants.find((v) => v.stock > 0) || p.variants[0]
            : undefined;
        const pricing = resolveProductPricing(p, {
          variantId: firstInStockVar?.id,
          flashSales: settings.flashSales || [],
          nowMs,
        });

        let score = 0;
        const col = (p.collectionName || '').trim().toLowerCase();
        if (col && cartCollections.has(col)) score += 30;
        if (cartCategories.has(p.category)) score += 15;
        if (pricing.hasPromo) score += 10;
        // Boost products that help bridge the remaining free-shipping gap without overshooting wildly
        if (
          remainingForFreeShippingCents > 0 &&
          pricing.finalPriceCents <= remainingForFreeShippingCents + 600
        ) {
          score += 20;
        }
        return {
          product: p,
          defaultVariant: firstInStockVar,
          pricing,
          score,
        };
      });

    candidates.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.pricing.finalPriceCents - b.pricing.finalPriceCents;
    });

    return candidates.slice(0, 4);
  }, [cart, products, resolvedLines, settings.flashSales, remainingForFreeShippingCents]);

  return (
    <>
      {/* COLLAPSIBLE / FLOATING CART BUTTON WHEN DRAWER IS FOLDED */}
      {!isOpen && !hideFloatingHandle && (
        <button
          type="button"
          onClick={onOpen}
          aria-label="Ouvrir le panier glissant"
          title="Déplier mon panier"
          className="fixed right-3 bottom-4 md:bottom-auto md:right-0 md:top-1/2 md:-translate-y-1/2 z-40 flex group flex-row md:flex-col items-center justify-center gap-2 md:gap-1 px-3.5 py-2 md:px-2 md:py-2.5 rounded-full md:rounded-r-none md:rounded-l-2xl bg-[#21463A] hover:bg-[#18352B] text-white shadow-[0_8px_28px_rgba(29,59,49,0.28)] border-2 md:border-r-0 border-[#C99A3B]/70 transition-all duration-200 md:hover:pr-3 cursor-pointer"
        >
          <div className="relative md:mt-0.5">
            <ShoppingCart className="w-4 h-4 md:w-5 md:h-5 text-white group-hover:scale-105 transition-transform" />
            <span className="absolute -top-2 -right-2 min-w-[17px] h-[17px] px-1 rounded-full bg-[#C83E4D] text-white text-[10px] font-black flex items-center justify-center shadow-xs tabular-nums">
              {totalItemsCount}
            </span>
          </div>
          <div className="flex flex-row md:flex-col items-center gap-1.5 md:gap-0 leading-tight text-center md:pt-0.5">
            <span className="text-[10px] md:text-[9px] uppercase tracking-wider text-[#F3D27A] font-bold whitespace-nowrap">
              {isNoel ? 'Ma hotte' : 'Panier'}
            </span>
            {totalItemsCount > 0 && (
              <span className="text-[11px] font-extrabold tabular-nums whitespace-nowrap md:mt-0.5">
                {formatPriceCents(subtotalCents, currency)}
              </span>
            )}
          </div>
        </button>
      )}

      {/* BACKDROP OVERLAY */}
      <div
        className={`fixed inset-0 z-50 bg-[#1E1B18]/45 backdrop-blur-[2px] transition-opacity duration-300 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* SLIDING RIGHT DRAWER */}
      <aside
        aria-label="Panier glissant"
        className={`fixed top-0 right-0 z-50 h-[100dvh] w-full max-w-[430px] bg-[#FDFBF7] shadow-[-12px_0_40px_rgba(30,27,24,0.22)] border-l-2 border-[#D4E0DC] flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Side fold/collapse handle sticking out on the left edge of the open drawer (desktop) */}
        {isOpen && (
          <button
            type="button"
            onClick={onClose}
            title="Replier le panier"
            aria-label="Replier le panier"
            className="hidden sm:flex absolute -left-9 top-1/2 -translate-y-1/2 w-9 h-20 rounded-l-2xl bg-[#21463A] hover:bg-[#18352B] text-[#F3D27A] border-y-2 border-l-2 border-[#C99A3B]/70 items-center justify-center shadow-md cursor-pointer transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* 1. COMPACT DRAWER HEADER */}
        <div className="px-4 py-2.5 bg-[#21463A] text-white border-b-2 border-[#C99A3B]/50 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4 text-[#F3D27A]" />
            </div>
            <h2 className="font-postal-serif text-base font-bold tracking-tight flex items-center gap-2 truncate">
              <span>{drawerTab === 'wishlist' ? 'Mes Souhaits' : isNoel ? 'Ma Hotte' : 'Mon Panier'}</span>
              <span className="px-1.5 py-0.5 rounded-full bg-[#C83E4D] text-white text-[11px] font-extrabold tabular-nums">
                {drawerTab === 'wishlist' ? resolvedWishlist.length : totalItemsCount}
              </span>
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {resolvedWishlist.length > 0 && (
              <button
                type="button"
                onClick={() => setDrawerTab((prev) => (prev === 'cart' ? 'wishlist' : 'cart'))}
                title={drawerTab === 'wishlist' ? 'Voir mon panier' : 'Voir mes souhaits'}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                  drawerTab === 'wishlist'
                    ? 'bg-[#C83E4D] border-[#C83E4D] text-white'
                    : 'bg-white/10 hover:bg-white/20 border-white/20 text-white'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${drawerTab === 'wishlist' ? 'fill-white' : 'fill-[#C83E4D] text-[#C83E4D]'}`} />
                <span className="tabular-nums">{resolvedWishlist.length}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 transition-colors cursor-pointer"
              title="Replier le panier"
            >
              <span>Replier</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 2. COMPACT FREE SHIPPING PROGRESS BAR BANNER */}
        {freeShippingThresholdCents > 0 && (
          <div
            className={`px-4 py-2 border-b transition-colors shrink-0 ${
              isFreeShippingUnlocked
                ? 'bg-emerald-50/90 border-emerald-200'
                : 'bg-[#F6F1E7] border-[#E8DFD1]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[11px] leading-tight mb-1.5">
              {isFreeShippingUnlocked ? (
                <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>🎉 Livraison gratuite débloquée !</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-[#1E1B18] min-w-0">
                  <Truck className="w-3.5 h-3.5 text-[#C83E4D] shrink-0" />
                  <span className="truncate">
                    Plus que{' '}
                    <strong className="font-extrabold text-[#C83E4D] tabular-nums">
                      {formatPriceCents(remainingForFreeShippingCents, currency)}
                    </strong>{' '}
                    avant liv. gratuite
                  </span>
                </div>
              )}
              <span className="text-[10px] font-extrabold tabular-nums text-[#5C534A] shrink-0">
                {freeShippingProgressPct}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-white border border-[#D4E0DC] overflow-hidden p-[1px]">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isFreeShippingUnlocked
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-600'
                    : 'bg-gradient-to-r from-[#C83E4D] via-[#E07A5F] to-[#21463A]'
                }`}
                style={{ width: `${freeShippingProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* 3. SCROLLABLE BODY: CART ITEMS OR WISHLIST */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-4">
          {drawerTab === 'wishlist' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-[#FFF8F6] to-[#F6F1E7] border border-[#E5DDD0] space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-postal-serif text-base font-bold text-[#21463A]">
                      {isNoel ? 'Ma Liste au Père Noël' : 'Ma Liste de Souhaits'}
                    </h3>
                    <p className="text-xs text-[#5C534A] leading-relaxed mt-0.5">
                      {isNoel
                        ? 'Enregistre tes créations préférées et glisse ta lettre dans la boîte du Père Noël pour l’envoyer à un proche !'
                        : 'Garde tes créations coups de cœur de côté et partage ta liste par e-mail.'}
                    </p>
                  </div>
                </div>
                {cart.length > 0 && onAddCartToWishlist && (
                  <button
                    type="button"
                    onClick={onAddCartToWishlist}
                    className="w-full py-2 px-3 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#D4E0DC] text-[#21463A] text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <Heart className="w-3.5 h-3.5 text-[#C83E4D]" />
                    <span>Ajouter tous les articles de ma hotte à mes souhaits</span>
                  </button>
                )}
              </div>

              {resolvedWishlist.length === 0 ? (
                <div className="py-10 px-4 text-center bg-white rounded-2xl border border-dashed border-[#D4E0DC] space-y-2.5">
                  <div className="w-12 h-12 rounded-2xl bg-rose-50 text-[#C83E4D] mx-auto flex items-center justify-center">
                    <Heart className="w-6 h-6" />
                  </div>
                  <p className="font-postal-serif text-sm font-bold text-[#1E1B18]">
                    Aucun souhait pour le moment
                  </p>
                  <p className="text-xs text-[#6E645B]">
                    Clique sur le petit cœur à côté d’un article dans ton panier ou sur une fiche produit pour l’ajouter ici.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {resolvedWishlist.map((entry) => (
                    <div
                      key={`${entry.product.id}-${entry.item.variantId || 'base'}`}
                      className="p-3 rounded-2xl bg-white border border-[#E6E0D6] flex items-center gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectProduct(entry.product);
                        }}
                        className="w-14 h-14 rounded-xl bg-[#F8F5EE] border border-[#E6E0D6] overflow-hidden shrink-0 cursor-pointer"
                      >
                        {entry.imageUrl ? (
                          <img
                            src={getOptimizedProductImageUrl(entry.imageUrl, 160)}
                            alt={entry.product.name}
                            referrerPolicy="no-referrer"
                            onError={(e) => handleOptimizedImageError(e, entry.imageUrl)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#8C8278]">
                            <Package className="w-5 h-5" />
                          </div>
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectProduct(entry.product);
                          }}
                          className="block text-left text-xs font-bold text-[#1E1B18] hover:text-[#B82E3D] truncate cursor-pointer"
                        >
                          {entry.product.name}
                        </button>
                        {entry.variantLabel && (
                          <span className="block text-[11px] text-[#5C534A] truncate">
                            {entry.variantLabel}
                          </span>
                        )}
                        <span className="block mt-0.5 text-xs font-extrabold text-[#21463A] tabular-nums">
                          {formatPriceCents(entry.priceCents, currency)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onAddToCart(entry.product.id, entry.item.variantId, 1);
                            setDrawerTab('cart');
                          }}
                          title="Ajouter dans la hotte"
                          className="p-2 rounded-xl bg-[#EEF6F3] hover:bg-[#21463A] text-[#21463A] hover:text-white transition-colors cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onRemoveFromWishlist?.(entry.product.id, entry.item.variantId)
                          }
                          title="Retirer des souhaits"
                          className="p-2 rounded-xl text-[#8C8278] hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
          <>
          {/* CART ITEMS LIST */}
          {resolvedLines.length === 0 ? (
            <div className="py-10 px-4 text-center bg-white rounded-2xl border border-dashed border-[#D4E0DC] space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#EEF6F3] text-[#21463A] mx-auto flex items-center justify-center">
                <ShoppingCart className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="font-postal-serif text-base font-bold text-[#1E1B18]">
                  {isNoel ? 'Ta hotte est toute légère' : 'Ton panier est vide'}
                </p>
                <p className="text-xs text-[#6E645B]">
                  Ajoute tes planches de stickers, cartes ou papeterie préférées pour commencer.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#5C534A]">
                <span>Articles dans ton panier ({totalItemsCount})</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullCart();
                  }}
                  className="text-[#B82E3D] hover:underline font-semibold normal-case tracking-normal cursor-pointer"
                >
                  Code promo / Détails →
                </button>
              </div>

              <div className="space-y-2.5">
                {resolvedLines.map((line) => {
                  const itemKey =
                    line.cartItem.cartLineId ||
                    `${line.cartItem.productId}__${line.cartItem.variantId || ''}`;
                  const isRecentlyAdded =
                    Boolean(lastAddedProductId) && line.product.id === lastAddedProductId;

                  return (
                    <div
                      key={itemKey}
                      className={`p-3 rounded-2xl bg-white border transition-all flex gap-3 items-start ${
                        isRecentlyAdded
                          ? 'border-[#C83E4D] ring-2 ring-[#C83E4D]/15 shadow-sm'
                          : 'border-[#E6E0D6] hover:border-[#C5D6CF]'
                      }`}
                    >
                      {/* Thumbnail */}
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectProduct(line.product);
                        }}
                        className="w-16 h-16 rounded-xl bg-[#F8F5EE] border border-[#E6E0D6] overflow-hidden shrink-0 cursor-pointer group"
                      >
                        {line.imageUrl ? (
                          <img
                            src={getOptimizedProductImageUrl(line.imageUrl, 160)}
                            alt={line.displayTitle}
                            referrerPolicy="no-referrer"
                            onError={(e) => handleOptimizedImageError(e, line.imageUrl)}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#8C8278]">
                            <Package className="w-6 h-6" />
                          </div>
                        )}
                      </button>

                      {/* Info & Quantity */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            {isRecentlyAdded && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 mb-1 rounded-md bg-rose-50 text-[#B82E3D] border border-rose-200 text-[10px] font-bold">
                                <Sparkles className="w-2.5 h-2.5" />
                                Ajouté au panier
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onSelectProduct(line.product);
                              }}
                              className="block text-left font-bold text-sm text-[#1E1B18] hover:text-[#B82E3D] transition-colors line-clamp-2 leading-snug cursor-pointer"
                            >
                              {line.displayTitle}
                            </button>
                            {line.variantLabel && (
                              <span className="inline-block mt-0.5 text-[11px] font-medium text-[#5C534A] bg-[#F5F1E9] px-2 py-0.5 rounded-md">
                                {line.variantLabel}
                              </span>
                            )}
                            {line.sku && !line.cartItem.boxSelection && (
                              <span className="block mt-0.5 text-[10px] font-postal-mono text-[#7D746A]">
                                Réf. {line.sku}
                              </span>
                            )}

                            {/* Custom box summary (NEVER show Surprise contents!) */}
                            {line.cartItem.boxSelection?.mode === 'custom' &&
                              Array.isArray(line.cartItem.boxSelection.items) &&
                              line.cartItem.boxSelection.items.length > 0 && (
                                <div className="mt-1.5 space-y-1">
                                  <ul className="text-[10.5px] text-[#5C534A] space-y-0.5 pl-1 border-l-2 border-[#D6CEC2]">
                                    {line.cartItem.boxSelection.items.map((bi, idx) => (
                                      <li key={`${bi.productId}_${bi.variantId || idx}`} className="truncate">
                                        • {bi.illustrationName} — {bi.formatLabel}
                                      </li>
                                    ))}
                                  </ul>
                                  {onEditBoxCartItem &&
                                    !line.cartItem.boxSelection?.standaloneAdventure && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onClose();
                                          onEditBoxCartItem(line.cartItem);
                                        }}
                                        className="text-[11px] font-bold text-[#21463A] hover:underline cursor-pointer"
                                      >
                                        Modifier ma composition →
                                      </button>
                                    )}
                                </div>
                              )}
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0">
                            {onToggleWishlist && !line.cartItem.boxSelection && (
                              <button
                                type="button"
                                onClick={() =>
                                  onToggleWishlist(line.cartItem.productId, line.cartItem.variantId)
                                }
                                aria-label={
                                  isInWishlist(line.cartItem.productId, line.cartItem.variantId)
                                    ? 'Retirer de ma liste de souhaits'
                                    : 'Ajouter à ma liste de souhaits'
                                }
                                title={
                                  isInWishlist(line.cartItem.productId, line.cartItem.variantId)
                                    ? 'Dans ma liste de souhaits'
                                    : 'Ajouter à ma liste de souhaits'
                                }
                                className="p-1 text-[#8C8278] hover:text-[#C83E4D] rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                              >
                                <Heart
                                  className={`w-4 h-4 ${
                                    isInWishlist(line.cartItem.productId, line.cartItem.variantId)
                                      ? 'fill-[#C83E4D] text-[#C83E4D]'
                                      : ''
                                  }`}
                                />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                onRemoveItem(
                                  line.cartItem.productId,
                                  line.cartItem.variantId,
                                  line.cartItem.cartLineId
                                )
                              }
                              aria-label="Retirer du panier"
                              title="Retirer cet article"
                              className="p-1 text-[#8C8278] hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          {/* Quantity stepper */}
                          <div className="inline-flex items-center rounded-xl border border-[#D4E0DC] bg-[#F9F7F2] p-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQty(
                                  line.cartItem.productId,
                                  line.cartItem.variantId,
                                  line.cartItem.quantity - 1,
                                  line.cartItem.cartLineId
                                )
                              }
                              className="w-6 h-6 rounded-lg hover:bg-white text-xs font-bold text-[#1E1B18] flex items-center justify-center cursor-pointer"
                              aria-label="Diminuer la quantité"
                            >
                              −
                            </button>
                            <span className="px-2.5 text-xs font-extrabold tabular-nums text-[#1E1B18]">
                              {line.cartItem.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={line.cartItem.quantity >= line.availableStock}
                              onClick={() =>
                                onUpdateQty(
                                  line.cartItem.productId,
                                  line.cartItem.variantId,
                                  Math.min(line.availableStock, line.cartItem.quantity + 1),
                                  line.cartItem.cartLineId
                                )
                              }
                              className="w-6 h-6 rounded-lg hover:bg-white text-xs font-bold text-[#1E1B18] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                              aria-label="Augmenter la quantité"
                            >
                              +
                            </button>
                          </div>

                          {/* Line price */}
                          <div className="text-right">
                            {line.referencePriceCents &&
                              line.referencePriceCents > line.unitPriceCents && (
                                <span className="block text-[10px] text-[#8C8278] line-through tabular-nums">
                                  {formatPriceCents(
                                    line.referencePriceCents * line.cartItem.quantity,
                                    currency
                                  )}
                                </span>
                              )}
                            <span className="text-sm font-extrabold text-[#21463A] tabular-nums">
                              {formatPriceCents(line.lineTotalCents, currency)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. COMPLEMENTARY PRODUCTS ("ÇA POURRAIT TE PLAIRE...") */}
          {complementaryProducts.length > 0 && (
            <div className="pt-2 border-t border-[#E6E0D6] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#C83E4D] shrink-0" />
                  <h3 className="font-postal-serif text-sm font-bold text-[#1E1B18]">
                    Ça pourrait te plaire…
                  </h3>
                </div>
                {remainingForFreeShippingCents > 0 && subtotalCents > 0 && (
                  <span className="text-[11px] font-semibold text-[#21463A] bg-[#EEF6F3] px-2 py-0.5 rounded-full">
                    Idéal pour compléter ton pli
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {complementaryProducts.map(({ product, defaultVariant, pricing }) => {
                  const thumbUrl = defaultVariant?.imageUrl || product.imageUrl;
                  return (
                    <div
                      key={product.id}
                      className="p-2.5 rounded-2xl bg-white border border-[#E6E0D6] hover:border-[#C83E4D]/60 transition-all flex items-center gap-3 shadow-2xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectProduct(product);
                        }}
                        className="w-14 h-14 rounded-xl bg-[#F8F5EE] border border-[#E6E0D6] overflow-hidden shrink-0 cursor-pointer group"
                      >
                        {thumbUrl ? (
                          <img
                            src={getOptimizedProductImageUrl(thumbUrl, 160)}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            onError={(e) => handleOptimizedImageError(e, thumbUrl)}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#8C8278]">
                            <Package className="w-5 h-5" />
                          </div>
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectProduct(product);
                          }}
                          className="block text-left text-xs font-bold text-[#1E1B18] hover:text-[#B82E3D] truncate cursor-pointer"
                        >
                          {product.name}
                        </button>
                        {defaultVariant && (
                          <span className="block text-[10px] text-[#6E645B] truncate">
                            {defaultVariant.label}
                          </span>
                        )}
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className="text-xs font-extrabold text-[#21463A] tabular-nums">
                            {formatPriceCents(pricing.finalPriceCents, currency)}
                          </span>
                          {pricing.hasPromo && (
                            <span className="text-[10px] text-[#8C8278] line-through tabular-nums">
                              {formatPriceCents(pricing.referencePriceCents, currency)}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onAddToCart(product.id, defaultVariant?.id, 1)}
                        className="px-3 py-2 rounded-xl bg-[#EEF6F3] hover:bg-[#21463A] text-[#21463A] hover:text-white border border-[#C5D6CF] text-xs font-bold transition-colors inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Ajouter</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          </>
          )}
        </div>

        {/* 5. COMPACT DRAWER STICKY FOOTER */}
        <div className="px-4 py-2.5 bg-white border-t border-[#E6E0D6] space-y-2 shrink-0 shadow-[0_-4px_16px_rgba(30,27,24,0.06)]">
          {drawerTab === 'wishlist' ? (
            <div className="space-y-1.5">
              {onOpenSantaWishlist && (
                <button
                  type="button"
                  onClick={() => {
                    if (resolvedWishlist.length === 0 && cart.length > 0 && onAddCartToWishlist) {
                      onAddCartToWishlist();
                    }
                    onOpenSantaWishlist();
                  }}
                  className="w-full py-2.5 px-4 rounded-full bg-[#C83E4D] hover:bg-[#B1303E] text-white font-bold text-xs shadow-[0_2px_0_#8B2235] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>
                    {isNoel
                      ? 'Envoyer ma liste au Père Noël'
                      : 'Envoyer ma liste par e-mail'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDrawerTab('cart')}
                className="w-full py-2 px-4 rounded-full bg-[#F5F1E9] hover:bg-[#EAE3D5] text-[#1E1B18] font-bold text-xs transition-colors cursor-pointer"
              >
                Revenir à {isNoel ? 'ma hotte' : 'mon panier'} ({totalItemsCount})
              </button>
            </div>
          ) : (
          <>
          {resolvedLines.length > 0 && (
            <div className="space-y-1 text-[11px]">
              <div className="flex items-center justify-between gap-2 text-[#5C534A]">
                <span className="tabular-nums">
                  Sous-total : <strong className="text-[#1E1B18]">{formatPriceCents(subtotalCents, currency)}</strong>
                </span>
                <span className="tabular-nums">
                  Livraison :{' '}
                  {estimatedShippingCents === 0 ? (
                    <strong className="text-emerald-700">Offerte 🎉</strong>
                  ) : (
                    <strong className="text-[#1E1B18]">{formatPriceCents(estimatedShippingCents, currency)}</strong>
                  )}
                </span>
              </div>
              <div className="pt-1 border-t border-[#EAE4D9] flex items-center justify-between text-xs font-extrabold text-[#1E1B18]">
                <span>Total estimé</span>
                <span className="text-sm text-[#21463A] tabular-nums">
                  {formatPriceCents(subtotalCents + estimatedShippingCents, currency)}
                </span>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            {resolvedLines.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onProceedToCheckout();
                  }}
                  className="w-full py-2.5 px-4 rounded-full bg-[#C83E4D] hover:bg-[#B1303E] text-white font-bold text-sm shadow-[0_2px_0_#8B2235] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Commander maintenant</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenFullCart();
                    }}
                    className="py-1.5 px-2.5 rounded-xl bg-[#F5F1E9] hover:bg-[#EAE3D5] text-[#1E1B18] font-bold text-[11px] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <Tag className="w-3 h-3 text-[#21463A]" />
                    <span>Voir panier / Promo</span>
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    className="py-1.5 px-2.5 rounded-xl bg-white hover:bg-[#EEF6F3] text-[#21463A] border border-[#D4E0DC] font-bold text-[11px] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <span>Continuer</span>
                  </button>
                </div>

                {onOpenSantaWishlist && (
                  <button
                    type="button"
                    onClick={() => {
                      if (resolvedWishlist.length === 0 && onAddCartToWishlist) {
                        onAddCartToWishlist();
                      }
                      onOpenSantaWishlist();
                    }}
                    className="w-full py-1 px-2 text-[#21463A] hover:text-[#C83E4D] font-semibold text-[11px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Mail className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {isNoel
                        ? 'Envoyer ma liste de souhaits au Père Noël'
                        : 'Envoyer ma liste de souhaits par e-mail'}
                    </span>
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2 px-4 rounded-full bg-[#21463A] hover:bg-[#18352B] text-white font-bold text-xs transition-colors cursor-pointer"
              >
                Continuer mes achats
              </button>
            )}
          </div>
          </>
          )}
        </div>
      </aside>
    </>
  );
};
