import React, { useMemo, useState } from 'react';
import {
  Search,
  ShoppingBag,
  ChevronRight,
  ArrowLeft,
  Check,
  Package,
  SlidersHorizontal,
  Edit3,
  Plus,
  Sparkles,
  Tag,
} from 'lucide-react';
import { HomeTagColor, ShopCollectionCategory, ShopProduct } from '../../types';
import {
  SHOP_CATEGORY_LABELS,
  formatPriceCents,
  getEffectiveProductStock,
  getEffectiveProductUnitPrice,
} from '../../data/defaultShopSettings';

export type ShopCatalogFilter = 'all' | ShopCollectionCategory;

interface ShopCatalogViewProps {
  products: ShopProduct[];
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
  activeFilter,
  selectedProduct,
  currency,
  isAdmin,
  isWinterTheme = false,
  onChangeFilter,
  onSelectProduct,
  onAddToCart,
  onOpenBV,
  onOpenCart,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'newest' | 'price_asc' | 'price_desc' | 'name'>('featured');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [addedFlashId, setAddedFlashId] = useState<string | null>(null);

  // Detail view local state
  const [detailVariantId, setDetailVariantId] = useState<string>('');
  const [detailQty, setDetailQty] = useState<number>(1);
  const [detailGalleryIndex, setDetailGalleryIndex] = useState<number>(0);

  const visibleCatalogProducts = useMemo(
    () => products.filter((p) => p.status === 'active'),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = visibleCatalogProducts.filter((p) => {
      if (activeFilter !== 'all' && p.category !== activeFilter) return false;
      if (onlyInStock && getEffectiveProductStock(p) <= 0) return false;
      if (q) {
        const hay = `${p.name} ${p.shortDescription || ''} ${p.description} ${p.sku || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'price_asc') return a.priceCents - b.priceCents;
      if (sortBy === 'price_desc') return b.priceCents - a.priceCents;
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'fr');
      if (sortBy === 'newest') return (b.createdAt || 0) - (a.createdAt || 0);
      // 'featured': featured first, then new, then newest
      const fa = (a.featured ? 2 : 0) + (a.isNew ? 1 : 0);
      const fb = (b.featured ? 2 : 0) + (b.isNew ? 1 : 0);
      if (fb !== fa) return fb - fa;
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });
    return sorted;
  }, [visibleCatalogProducts, activeFilter, onlyInStock, searchQuery, sortBy]);

  const handleQuickAdd = (e: React.MouseEvent, product: ShopProduct) => {
    e.stopPropagation();
    const firstAvailableVariant = Array.isArray(product.variants) && product.variants.length > 0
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
    const unitPrice = getEffectiveProductUnitPrice(selectedProduct, effectiveVariantId);
    const availableStock = getEffectiveProductStock(selectedProduct, effectiveVariantId);
    const isOutOfStock = availableStock <= 0;
    const isLowStock =
      !isOutOfStock &&
      availableStock <= (selectedProduct.lowStockThreshold ?? 3);

    const images = [
      selectedProduct.imageUrl,
      ...(Array.isArray(selectedProduct.galleryUrls) ? selectedProduct.galleryUrls : []),
    ].filter((u, idx, arr) => Boolean(u && u.trim()) && arr.indexOf(u) === idx);
    const activeImage = images[detailGalleryIndex] || images[0] || '';
    const categoryMeta = SHOP_CATEGORY_LABELS[selectedProduct.category];

    const relatedProducts = visibleCatalogProducts
      .filter((p) => p.id !== selectedProduct.id && p.category === selectedProduct.category)
      .slice(0, 4);

    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-8 space-y-10">
        {/* Breadcrumb & Back */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#5C534A]">
            <button
              type="button"
              onClick={() => {
                onSelectProduct(null);
                setDetailGalleryIndex(0);
                setDetailQty(1);
                setDetailVariantId('');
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

        {/* Main Product Card */}
        <div className="bg-white border border-[#E5DDD0] rounded-[28px] p-5 sm:p-8 lg:p-10 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Gallery */}
          <div className="lg:col-span-6 space-y-4">
            <div className="aspect-square w-full rounded-2xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] relative">
              {activeImage ? (
                <img
                  src={activeImage}
                  alt={selectedProduct.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-[#8E8478] p-8">
                  <Package className="w-12 h-12 mb-2 text-[#C83E4D]/60" />
                  <span className="text-sm font-medium">{selectedProduct.name}</span>
                </div>
              )}

              {isOutOfStock && (
                <div className="absolute top-4 left-4 bg-[#1E1B18]/90 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold">
                  Rupture de stock
                </div>
              )}
            </div>

            {images.length > 1 && (
              <div className="grid grid-cols-5 gap-2.5">
                {images.map((imgUrl, idx) => (
                  <button
                    key={imgUrl + idx}
                    type="button"
                    onClick={() => setDetailGalleryIndex(idx)}
                    className={`aspect-square rounded-xl overflow-hidden border-2 transition-all cursor-pointer bg-[#F4EBE4] ${
                      detailGalleryIndex === idx
                        ? 'border-[#C83E4D] ring-2 ring-[#C83E4D]/20'
                        : 'border-[#EAE0D5] opacity-80 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${selectedProduct.name} aperçu ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Purchase Module */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C534A] font-semibold">
                <span className="text-[#C83E4D]">{categoryMeta.label}</span>
                {selectedProduct.isNew && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#21463A]">Nouveauté</span>
                  </>
                )}
                {selectedProduct.badgeLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{selectedProduct.badgeLabel}</span>
                  </>
                )}
                {selectedProduct.sku && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-postal-mono tabular-nums">Réf. {selectedProduct.sku}</span>
                  </>
                )}
              </div>

              <h1 className="font-editorial text-2xl sm:text-3xl lg:text-4xl font-bold text-[#1E1B18] leading-tight text-balance">
                {selectedProduct.name}
              </h1>

              {selectedProduct.shortDescription && (
                <p className="text-sm sm:text-base text-[#5C534A] leading-relaxed">
                  {selectedProduct.shortDescription}
                </p>
              )}
            </div>

            {/* Price & Stock status */}
            <div className="p-4 sm:p-5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-baseline gap-3">
                <span className="font-editorial text-3xl font-bold text-[#1E1B18] tabular-nums">
                  {formatPriceCents(unitPrice, currency)}
                </span>
                {typeof selectedProduct.compareAtPriceCents === 'number' &&
                  selectedProduct.compareAtPriceCents > unitPrice && (
                    <span className="text-base text-[#8E8478] line-through tabular-nums">
                      {formatPriceCents(selectedProduct.compareAtPriceCents, currency)}
                    </span>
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
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setDetailVariantId(v.id);
                          setDetailQty(1);
                        }}
                        className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[42px] ${
                          isSelected
                            ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                            : vOut
                            ? 'bg-stone-50 text-stone-400 border-stone-200 line-through'
                            : 'bg-white text-[#1E1B18] border-[#D6CEC2] hover:border-[#C83E4D]'
                        }`}
                      >
                        {v.label}
                        {typeof v.priceCents === 'number' &&
                          v.priceCents > 0 &&
                          v.priceCents !== selectedProduct.priceCents && (
                            <span className="ml-1.5 opacity-80 tabular-nums">
                              ({formatPriceCents(v.priceCents, currency)})
                            </span>
                          )}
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

            {/* Description */}
            <div className="pt-4 border-t border-[#E5DDD0] space-y-2">
              <h2 className="font-editorial text-lg font-bold text-[#1E1B18]">
                Description de la création
              </h2>
              <p className="text-sm text-[#5C534A] whitespace-pre-wrap leading-relaxed select-text">
                {selectedProduct.description}
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-[#5C534A]">
                {typeof selectedProduct.weightGrams === 'number' && selectedProduct.weightGrams > 0 && (
                  <span>Poids indicatif : {selectedProduct.weightGrams} g</span>
                )}
                <span>Expédition soignée depuis notre atelier de Calais · Paiement sécurisé SumUp</span>
              </div>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#1E1B18]">
              Dans la même catégorie
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
              {relatedProducts.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => {
                    onSelectProduct(rel);
                    setDetailGalleryIndex(0);
                    setDetailQty(1);
                    setDetailVariantId('');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="group bg-white border border-[#E5DDD0] rounded-2xl p-3 text-left hover:-translate-y-1 transition-transform cursor-pointer"
                >
                  <div className="aspect-square rounded-xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] mb-3">
                    {rel.imageUrl ? (
                      <img
                        src={rel.imageUrl}
                        alt={rel.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                        <Package className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                  <p className="font-editorial text-sm font-bold text-[#6E3B63] group-hover:text-[#C83E4D] line-clamp-1">
                    {rel.name}
                  </p>
                  <p className="text-xs font-bold text-[#1E1B18] tabular-nums mt-0.5">
                    {formatPriceCents(rel.priceCents, currency)}
                  </p>
                </button>
              ))}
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
      : SHOP_CATEGORY_LABELS[activeFilter].label;
  const heroDescription =
    activeFilter === 'all'
      ? 'Papeterie illustrée, stickers originaux, cartes postales et créations fabriquées avec soin dans notre atelier de Calais.'
      : SHOP_CATEGORY_LABELS[activeFilter].description;

  const collectionTabs: { id: ShopCatalogFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Tous les produits', count: visibleCatalogProducts.length },
    {
      id: 'collections_actuelles',
      label: 'Collections actuelles',
      count: visibleCatalogProducts.filter((p) => p.category === 'collections_actuelles').length,
    },
    {
      id: 'anciennes_collections',
      label: 'Anciennes collections',
      count: visibleCatalogProducts.filter((p) => p.category === 'anciennes_collections').length,
    },
    {
      id: 'hors_collections',
      label: 'Hors collections',
      count: visibleCatalogProducts.filter((p) => p.category === 'hors_collections').length,
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-8 space-y-8">
      {/* Boutique Vitrine Header Card (matching HomePage storefront awning & palette) */}
      <section className="rounded-[28px] overflow-hidden shadow-md border border-[#EBDAD3] bg-gradient-to-b from-[#FFFDF9] via-[#FFF9F4] to-[#FDF2EE]">
        {/* Scalloped Awning matching HomePage */}
        <div className="relative w-full select-none" aria-hidden="true">
          <div
            className="h-6 sm:h-8 w-full"
            style={{
              background: isWinterTheme
                ? 'repeating-linear-gradient(90deg, #B82E3D 0px, #B82E3D 34px, #FBF4E4 34px, #FBF4E4 68px)'
                : 'repeating-linear-gradient(90deg, #C83E4D 0px, #C83E4D 34px, #FBF2DE 34px, #FBF2DE 68px)',
            }}
          />
          <div className="h-3.5 sm:h-4 w-full overflow-hidden flex" style={{ marginTop: '-1px' }}>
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

        <div className="px-5 sm:px-8 lg:px-10 pt-5 pb-7 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5 flex-1 min-w-0">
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
                  onClick={() => onOpenBV('import')}
                  className="px-4 py-2.5 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#532989]" />
                  <span>Importer depuis SumUp</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenBV('products')}
                  className="px-4 py-2.5 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Gérer les produits (BV)</span>
                </button>
              </div>
            )}
          </div>

          {/* Collection Filter Bar + Search & Sort */}
          <div className="pt-3 border-t border-[#E5DDD0] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {collectionTabs.map((tab) => {
                const isActive = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onChangeFilter(tab.id)}
                    className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                      isActive
                        ? 'bg-[#C83E4D] text-white border-[#C83E4D] shadow-xs'
                        : 'bg-white text-[#5C534A] border-[#E5DDD0] hover:text-[#1E1B18] hover:border-[#C83E4D]/50'
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 flex-1 xl:justify-end">
              <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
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

      {/* Product Grid or Clean Empty State */}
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
              ? 'Votre boutique ne contient aucun produit fictif. Ouvrez le Bureau d’Administration (BV) pour importer vos véritables fiches SumUp ou créer votre premier article.'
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
        </section>
      ) : (
        <section
          className={`grid gap-6 ${
            filteredProducts.length === 1
              ? 'grid-cols-1 max-w-md'
              : filteredProducts.length === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : filteredProducts.length === 3
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
          }`}
        >
          {filteredProducts.map((product, idx) => {
            const totalStock = getEffectiveProductStock(product);
            const isOut = totalStock <= 0;
            const tagStyle =
              TAG_COLOR_STYLES[product.tagColor || 'rose'] || TAG_COLOR_STYLES.rose;
            const hasPromo =
              typeof product.compareAtPriceCents === 'number' &&
              product.compareAtPriceCents > product.priceCents;

            return (
              <article
                key={product.id}
                onClick={() => {
                  onSelectProduct(product);
                  setDetailGalleryIndex(0);
                  setDetailQty(1);
                  setDetailVariantId(
                    Array.isArray(product.variants) && product.variants.length > 0
                      ? product.variants[0].id
                      : ''
                  );
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="group bg-white border border-[#E5DDD0] rounded-[24px] p-4 flex flex-col justify-between shadow-2xs hover:shadow-md hover:-translate-y-1 transition-all duration-200 cursor-pointer"
              >
                <div>
                  {/* Square Thumbnail + Signature Hanging Price Tag */}
                  <div className="relative mb-4">
                    <div
                      className="absolute top-0 right-4 -mt-[3px] z-20 flex flex-col items-center pointer-events-none animate-price-tag-swing"
                      style={{
                        animationDelay: `${(idx % 4) * 0.45}s`,
                        animationDuration: `${3.1 + (idx % 3) * 0.35}s`,
                      }}
                    >
                      <span
                        className={`w-2 h-2 rounded-full bg-white border-2 ${tagStyle.border} shadow-2xs`}
                      />
                      <span className={`w-[2px] h-1.5 -mt-0.5 ${tagStyle.cord}`} />
                      <span
                        className={`-mt-0.5 bg-white border-2 ${tagStyle.border} ${tagStyle.text} px-3 py-0.5 rounded-xl shadow-md font-editorial font-bold tabular-nums text-sm whitespace-nowrap`}
                      >
                        {formatPriceCents(product.priceCents, currency)}
                      </span>
                    </div>

                    <div className="aspect-square w-full rounded-2xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5]">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04] ${
                            isOut ? 'opacity-65 grayscale-[30%]' : ''
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-[#8E8478] p-4">
                          <Package className="w-10 h-10 mb-1 text-[#C83E4D]/50" />
                          <span className="text-xs font-medium text-center">{product.name}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Clean Metadata (Zero-Pill Rule) */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#5C534A] mb-1">
                    <span>{SHOP_CATEGORY_LABELS[product.category].shortLabel}</span>
                    {product.isNew && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#21463A]">Nouveauté</span>
                      </>
                    )}
                    {hasPromo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#C83E4D] inline-flex items-center gap-0.5">
                          <Tag className="w-3 h-3" /> Promo
                        </span>
                      </>
                    )}
                    {isOut && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#C83E4D]">Épuisé</span>
                      </>
                    )}
                  </div>

                  <h2 className="font-editorial text-lg font-bold text-[#6E3B63] group-hover:text-[#C83E4D] transition-colors leading-snug line-clamp-2">
                    {product.name}
                  </h2>

                  {product.shortDescription && (
                    <p className="mt-1 text-xs text-[#5C534A] line-clamp-2 leading-relaxed">
                      {product.shortDescription}
                    </p>
                  )}
                </div>

                {/* Actions Footer */}
                <div className="pt-4 mt-4 border-t border-[#E5DDD0]/70 space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <div className="flex items-baseline gap-2 tabular-nums">
                      <span className="font-editorial text-base font-bold text-[#1E1B18]">
                        {formatPriceCents(product.priceCents, currency)}
                      </span>
                      {hasPromo && (
                        <span className="text-[#8E8478] line-through">
                          {formatPriceCents(product.compareAtPriceCents!, currency)}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-[#5C534A] inline-flex items-center gap-0.5 group-hover:text-[#C83E4D]">
                      <span>Fiche</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isOut}
                    onClick={(e) => handleQuickAdd(e, product)}
                    className="w-full py-2.5 px-4 bg-[#C83E4D] hover:bg-[#A9313F] disabled:bg-stone-200 disabled:text-stone-500 text-white text-xs sm:text-sm font-bold rounded-full transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 min-h-[40px]"
                  >
                    {addedFlashId === product.id ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Ajouté au panier</span>
                      </>
                    ) : isOut ? (
                      <span>Rupture de stock</span>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4" />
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
