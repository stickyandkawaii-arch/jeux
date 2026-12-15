import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  Crop,
  Edit3,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Package,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ShopCollectionCategory,
  ShopProduct,
  ShopProductImageItem,
  ShopProductVariant,
} from '../../types';
import {
  SHOP_CATEGORY_LABELS,
  formatPriceCents,
  slugifyProductName,
} from '../../data/defaultShopSettings';
import { RichTextEditor } from '../RichTextEditor';
import { analyzeProductSeo } from '../../utils/shopSeoEngine';
import {
  PRODUCT_NEW_WORKING_DAYS,
  addWorkingDaysMs,
  appendPriceHistoryEntry,
  computeLowest30DayPriceCents,
  getProductNewUntilMs,
  isProductNewActive,
} from '../../utils/shopPricingEngine';
import {
  timestampToParisDatetimeLocal,
  parisDatetimeLocalToTimestamp,
} from '../../utils/shopPricing';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { getThumbnailCropStyle } from '../../utils/thumbnailCrop';
import { ThumbnailCropModal } from '../common/ThumbnailCropModal';

export type QuickEditTabId = 'stock_price' | 'infos' | 'images' | 'variants' | 'seo';

interface ProductQuickEditModalProps {
  product: ShopProduct | null;
  allProducts: ShopProduct[];
  currency?: string;
  initialTab?: QuickEditTabId;
  onClose: () => void;
  onOpenInBV?: (product: ShopProduct) => void;
  onSave: (product: ShopProduct) => Promise<void> | void;
}

function toDatetimeLocalValue(ms?: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(val: string): number | undefined {
  if (!val || !val.trim()) return undefined;
  const parsed = new Date(val).getTime();
  return Number.isFinite(parsed) ? parsed : undefined;
}

function buildDraftFromProduct(product: ShopProduct): ShopProduct {
  const safeName = product.name || '';
  const galleryItems: ShopProductImageItem[] =
    Array.isArray(product.galleryItems) && product.galleryItems.length > 0
      ? product.galleryItems.map((g) => ({ ...g }))
      : (product.galleryUrls || []).map((url) => ({ url, alt: safeName }));
  return {
    ...product,
    name: safeName,
    slug: product.slug || slugifyProductName(safeName),
    collectionName: (product.collectionName || product.subCategory || '').trim(),
    shortDescription: product.shortDescription || '',
    description: product.description || '',
    imageUrl: product.imageUrl || '',
    imageAlt: product.imageAlt || '',
    galleryItems,
    variants: Array.isArray(product.variants)
      ? product.variants.map((v) => ({ ...v }))
      : [],
    seo: {
      ...(product.seo || {}),
      primaryKeyword:
        product.seo?.primaryKeyword ||
        product.seo?.focusKeyword ||
        (product as any).seoFocusKeyword ||
        '',
      seoTitle: product.seo?.seoTitle || (product as any).seoTitle || '',
      metaDescription:
        product.seo?.metaDescription || (product as any).seoDescription || '',
      needsNewPhoto: Boolean(product.seo?.needsNewPhoto),
    },
  };
}

export const ProductQuickEditModal: React.FC<ProductQuickEditModalProps> = ({
  product,
  allProducts,
  currency = 'EUR',
  initialTab = 'images',
  onClose,
  onOpenInBV,
  onSave,
}) => {
  const [activeTab, setActiveTab] = useState<QuickEditTabId>(initialTab);
  const [draft, setDraft] = useState<ShopProduct | null>(() =>
    product ? buildDraftFromProduct(product) : null
  );
  const [priceEuroStr, setPriceEuroStr] = useState<string>(() =>
    ((product?.priceCents ?? 450) / 100).toFixed(2).replace('.', ',')
  );
  const [promoValueStr, setPromoValueStr] = useState<string>(() => {
    const p = product?.promotion;
    if (!p) return '10';
    return p.type === 'percent'
      ? String(p.value)
      : (p.value / 100).toFixed(2).replace('.', ',');
  });
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    allProducts.forEach((p) => {
      if (p.collectionName && p.collectionName.trim()) set.add(p.collectionName.trim());
      if (p.subCategory && p.subCategory.trim()) set.add(p.subCategory.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [allProducts]);

  useEffect(() => {
    if (!product) {
      setDraft(null);
      return;
    }
    setDraft(buildDraftFromProduct(product));
    setPriceEuroStr(((product.priceCents ?? 450) / 100).toFixed(2).replace('.', ','));
    const p = product.promotion;
    setPromoValueStr(
      !p
        ? '10'
        : p.type === 'percent'
        ? String(p.value)
        : (p.value / 100).toFixed(2).replace('.', ',')
    );
    setActiveTab(initialTab);
    setNewGalleryUrl('');
    setErrorMsg(null);
    setSaving(false);
    setCropModalOpen(false);
  }, [product, initialTab]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !cropModalOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, saving, cropModalOpen, onClose]);

  const parsedPriceCents = useMemo(() => {
    const n = parseFloat(priceEuroStr.replace(',', '.').replace(/[^\d.]/g, ''));
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
  }, [priceEuroStr]);

  const effectiveProductForAnalysis = useMemo<ShopProduct | null>(() => {
    if (!draft) return null;
    return {
      ...draft,
      priceCents: parsedPriceCents,
      slug: (draft.slug || '').trim() || slugifyProductName(draft.name || ''),
    };
  }, [draft, parsedPriceCents]);

  const seoReport = useMemo(
    () =>
      effectiveProductForAnalysis
        ? analyzeProductSeo(effectiveProductForAnalysis)
        : null,
    [effectiveProductForAnalysis]
  );

  if (!product || !draft) return null;

  const updateDraft = (updater: (prev: ShopProduct) => ShopProduct) => {
    setDraft((prev) => (prev ? updater(prev) : prev));
    setErrorMsg(null);
  };

  const hasVariants = (draft.variants?.length || 0) > 0;
  const totalComputedStock = hasVariants
    ? (draft.variants || []).reduce((s, v) => s + Number(v.stock || 0), 0)
    : Number(draft.stock || 0);

  const newStatusActive = effectiveProductForAnalysis
    ? isProductNewActive(effectiveProductForAnalysis)
    : false;
  const lowest30d = effectiveProductForAnalysis
    ? computeLowest30DayPriceCents(effectiveProductForAnalysis)
    : draft.priceCents;

  const handleUploadPrimaryImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1100, 0.85);
      updateDraft((p) => ({
        ...p,
        imageUrl: dataUrl,
        imageAlt: p.imageAlt || p.name || file.name.replace(/\.[^.]+$/, ''),
        seo: {
          ...(p.seo || {}),
          thumbnailCrop: undefined,
        },
      }));
    } catch {
      setErrorMsg('Impossible d’importer l’image principale.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleUploadGalleryImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1000, 0.82);
      updateDraft((p) => {
        const nextGallery = [
          ...(p.galleryItems || []),
          {
            url: dataUrl,
            alt: `${p.name || 'Produit'} vue ${(p.galleryItems?.length || 0) + 2}`,
          },
        ];
        return {
          ...p,
          galleryItems: nextGallery,
          galleryUrls: nextGallery.map((g) => g.url),
        };
      });
    } catch {
      setErrorMsg('Impossible d’importer l’image dans la galerie.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const moveGalleryImage = (index: number, delta: -1 | 1) => {
    updateDraft((p) => {
      const list = [...(p.galleryItems || [])];
      const target = index + delta;
      if (target < 0 || target >= list.length) return p;
      const [moved] = list.splice(index, 1);
      list.splice(target, 0, moved);
      return { ...p, galleryItems: list, galleryUrls: list.map((g) => g.url) };
    });
  };

  const addVariant = () => {
    const newVar: ShopProductVariant = {
      id: `var_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      label: `Option ${(draft.variants?.length || 0) + 1}`,
      stock: 5,
      priceCents: parsedPriceCents || 450,
      weightGrams: draft.weightGrams || 35,
      sku: '',
    };
    updateDraft((p) => ({ ...p, variants: [...(p.variants || []), newVar] }));
  };

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const safeDraftName = (draft.name || '').trim();
    if (!safeDraftName) {
      setErrorMsg('Le nom du produit est obligatoire.');
      setActiveTab('infos');
      return;
    }
    if (parsedPriceCents <= 0) {
      setErrorMsg('Le prix de vente normal doit être supérieur à 0,00 €.');
      setActiveTab('stock_price');
      return;
    }

    const baseSlug = slugifyProductName((draft.slug || '').trim() || safeDraftName);
    const slugConflict = allProducts.some(
      (p) => p.id !== draft.id && p.slug === baseSlug
    );
    const finalSlug = slugConflict ? `${baseSlug}-${draft.id.slice(-4)}` : baseSlug;

    const prevSlugs = Array.isArray(draft.seo?.previousSlugs)
      ? [...draft.seo.previousSlugs]
      : [];
    if (
      product.slug &&
      product.slug !== finalSlug &&
      !prevSlugs.includes(product.slug)
    ) {
      prevSlugs.push(product.slug);
    }

    const cleanedGallery = (draft.galleryItems || []).filter(
      (g) => g && g.url && g.url.trim()
    );
    const cleanedVariants = (draft.variants || [])
      .filter((v) => v && (v.label || '').trim())
      .map((v) => ({
        ...v,
        label: (v.label || '').trim(),
        stock: Math.max(0, Number(v.stock || 0)),
        priceCents:
          typeof v.priceCents === 'number' && v.priceCents > 0
            ? Math.round(v.priceCents)
            : undefined,
        weightGrams:
          typeof v.weightGrams === 'number' && v.weightGrams > 0
            ? Math.round(v.weightGrams)
            : undefined,
      }));

    const totalStock =
      cleanedVariants.length > 0
        ? cleanedVariants.reduce((sum, v) => sum + v.stock, 0)
        : Math.max(0, Number(draft.stock || 0));

    let nextPromotion = draft.promotion;
    if (nextPromotion?.active) {
      const rawPromoVal =
        parseFloat(promoValueStr.replace(',', '.').replace(/[^\d.]/g, '')) || 0;
      nextPromotion = {
        ...nextPromotion,
        value:
          nextPromotion.type === 'percent'
            ? Math.min(90, Math.max(1, Math.round(rawPromoVal)))
            : Math.round(rawPromoVal * 100),
      };
    }

    const updatedHistory = appendPriceHistoryEntry(draft.priceHistory, parsedPriceCents);

    const isRetractionExcluded =
      typeof draft.retractionException === 'object'
        ? Boolean(draft.retractionException?.isExcluded)
        : Boolean(draft.retractionException);
    const retractionCustomNotice =
      typeof draft.retractionException === 'object'
        ? (draft.retractionException?.customNotice || '').trim()
        : ((draft as any).retractionExceptionReason || '').trim();

    const payload: ShopProduct = {
      id: draft.id,
      name: safeDraftName,
      slug: finalSlug,
      description: draft.description || '',
      category: draft.category || 'collections_actuelles',
      status: draft.status || 'active',
      priceCents: parsedPriceCents,
      imageUrl: draft.imageUrl || '',
      imageAlt: (draft.imageAlt || '').trim(),
      stock: totalStock,
      lowStockThreshold: Math.max(0, Number(draft.lowStockThreshold ?? 3)),
      weightGrams: Math.max(1, Number(draft.weightGrams || 35)),
      featured: Boolean(draft.featured),
      isNew: Boolean(draft.isNew),
      newUntil: draft.isNew ? getProductNewUntilMs(draft) : undefined,
      shortDescription: (draft.shortDescription || '').trim(),
      collectionName: (draft.collectionName || '').trim() || undefined,
      subCategory: undefined,
      sku: (draft.sku || '').trim() || undefined,
      compareAtPriceCents: draft.compareAtPriceCents,
      promotion: nextPromotion,
      priceHistory: updatedHistory,
      tagColor: draft.tagColor,
      badgeLabel: draft.badgeLabel,
      galleryItems: cleanedGallery,
      galleryUrls: cleanedGallery.map((g) => g.url),
      variants: cleanedVariants,
      seo: {
        primaryKeyword: (draft.seo?.primaryKeyword || '').trim() || undefined,
        seoTitle: (draft.seo?.seoTitle || '').trim() || undefined,
        metaDescription: (draft.seo?.metaDescription || '').trim() || undefined,
        previousSlugs: prevSlugs.length > 0 ? prevSlugs : undefined,
        thumbnailCrop: draft.seo?.thumbnailCrop,
        needsNewPhoto: draft.seo?.needsNewPhoto ? true : undefined,
      },
      retractionException: isRetractionExcluded
        ? {
            isExcluded: true,
            reason: 'personalized',
            customNotice: retractionCustomNotice || undefined,
          }
        : undefined,
      sumupSourceUrl: draft.sumupSourceUrl,
      createdAt: draft.createdAt || Date.now(),
      updatedAt: Date.now(),
    };

    setSaving(true);
    try {
      await onSave(payload);
      onClose();
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Une erreur est survenue lors de l’enregistrement.'
      );
    } finally {
      setSaving(false);
    }
  };

  const TABS: Array<{ id: QuickEditTabId; label: string; icon: React.ReactNode }> = [
    { id: 'images', label: '1. Image', icon: <ImageIcon className="w-3.5 h-3.5" /> },
    { id: 'infos', label: '2. Infos', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'stock_price', label: '3. Stock', icon: <Package className="w-3.5 h-3.5" /> },
    {
      id: 'variants',
      label: hasVariants ? `4. Options (${draft.variants!.length})` : '4. Options',
      icon: <Layers className="w-3.5 h-3.5" />,
    },
    { id: 'seo', label: '5. Statut', icon: <Search className="w-3.5 h-3.5" /> },
  ];

  const isRetractionChecked =
    typeof draft.retractionException === 'object'
      ? Boolean(draft.retractionException?.isExcluded)
      : Boolean(draft.retractionException);

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-[#1E1B18]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in cursor-pointer"
        onClick={() => {
          if (!saving) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-edit-product-title"
      >
        <form
          onSubmit={handleSaveSubmit}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl max-h-[90vh] bg-[#FFFDF9] border border-[#E5DDD0] rounded-3xl shadow-2xl overflow-hidden flex flex-col cursor-default"
        >
          {/* STICKY HEADER */}
          <div className="px-4 sm:px-5 py-3.5 bg-[#FAF4EC] border-b border-[#E5DDD0] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl overflow-hidden bg-white border border-[#E5DDD0] shrink-0 flex items-center justify-center">
                {draft.imageUrl ? (
                  <img
                    src={draft.imageUrl}
                    alt={draft.name}
                    referrerPolicy="no-referrer"
                    style={getThumbnailCropStyle(draft.seo?.thumbnailCrop)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Package className="w-5 h-5 text-[#8E8478]" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#B82E3D] flex items-center gap-1">
                  <Edit3 className="w-3 h-3 shrink-0" />
                  <span>Modifier le produit</span>
                </p>
                <h3
                  id="quick-edit-product-title"
                  className="font-editorial text-base sm:text-lg font-bold text-[#21463A] truncate"
                >
                  {draft.name || 'Sans nom'}
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onOpenInBV && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    onClose();
                    onOpenInBV(product);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] hover:border-[#21463A] text-[#21463A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors disabled:opacity-40"
                  title="Ouvrir l’éditeur complet dans le Bureau Admin (BV)"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Modifier dans le BV</span>
                  <span className="sm:hidden">BV</span>
                </button>
              )}

              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#21463A] hover:text-[#B82E3D] flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-40"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* STEP TABS */}
          <div className="px-4 sm:px-5 py-2.5 bg-white border-b border-[#EFEAE1] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#21463A] border-[#21463A] text-white shadow-2xs'
                      : 'bg-[#FAF7F2] hover:bg-[#EFEAE1] border-[#E5DDD0] text-[#37322D]'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB BODY (SCROLLABLE COMPACT AREA) */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* TAB 1: STOCK & PRIX */}
            {activeTab === 'stock_price' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#21463A] uppercase tracking-wider">
                      Gestion rapide du stock
                    </span>
                    <span className="font-postal-mono text-xs font-bold text-[#1E1B18] bg-white px-2.5 py-1 rounded-lg border border-[#E5DDD0]">
                      Total : {totalComputedStock} en stock
                    </span>
                  </div>

                  {hasVariants ? (
                    <div className="space-y-2">
                      {(draft.variants || []).map((v, idx) => (
                        <div
                          key={v.id}
                          className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#E5DDD0] rounded-xl px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#1E1B18] truncate">
                              {v.label}
                            </p>
                            <p className="text-[11px] text-[#7D746A] tabular-nums">
                              {formatPriceCents(v.priceCents ?? parsedPriceCents, currency)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                updateDraft((p) => ({
                                  ...p,
                                  variants: (p.variants || []).map((item, i) =>
                                    i === idx
                                      ? { ...item, stock: Math.max(0, Number(item.stock || 0) - 1) }
                                      : item
                                  ),
                                }))
                              }
                              className="w-7 h-7 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-bold cursor-pointer"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={0}
                              value={v.stock}
                              onChange={(e) =>
                                updateDraft((p) => ({
                                  ...p,
                                  variants: (p.variants || []).map((item, i) =>
                                    i === idx
                                      ? { ...item, stock: Math.max(0, Number(e.target.value || 0)) }
                                      : item
                                  ),
                                }))
                              }
                              className="w-16 px-2 py-1 rounded-lg border border-[#D6CEC2] bg-white text-xs font-bold text-center tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateDraft((p) => ({
                                  ...p,
                                  variants: (p.variants || []).map((item, i) =>
                                    i === idx
                                      ? { ...item, stock: Number(item.stock || 0) + 1 }
                                      : item
                                  ),
                                }))
                              }
                              className="w-7 h-7 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-bold cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            stock: Math.max(0, Number(p.stock || 0) - 1),
                          }))
                        }
                        className="w-9 h-9 rounded-xl bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-sm font-bold cursor-pointer"
                      >
                        -1
                      </button>
                      <input
                        type="number"
                        min={0}
                        value={draft.stock}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            stock: Math.max(0, Number(e.target.value || 0)),
                          }))
                        }
                        className="w-24 px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-sm font-bold text-center tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            stock: Number(p.stock || 0) + 1,
                          }))
                        }
                        className="w-9 h-9 rounded-xl bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-sm font-bold cursor-pointer"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            stock: Number(p.stock || 0) + 5,
                          }))
                        }
                        className="px-2.5 h-9 rounded-xl bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-bold cursor-pointer"
                      >
                        +5
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-bold text-[#37322D]">
                        Seuil d’alerte stock faible
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={draft.lowStockThreshold ?? 3}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            lowStockThreshold: Math.max(0, Number(e.target.value || 0)),
                          }))
                        }
                        className="w-full px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] font-bold text-[#37322D]">
                        Poids par défaut (grammes)
                      </span>
                      <input
                        type="number"
                        min={1}
                        value={draft.weightGrams || 35}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            weightGrams: Math.max(1, Number(e.target.value || 35)),
                          }))
                        }
                        className="w-full px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold"
                      />
                    </label>
                  </div>
                </div>

                {/* PRIX & PROMO */}
                <div className="p-4 rounded-2xl bg-white border border-[#E5DDD0] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#1E1B18]">
                        Prix de vente normal TTC (€) *
                      </span>
                      <input
                        type="text"
                        required
                        value={priceEuroStr}
                        onChange={(e) => setPriceEuroStr(e.target.value)}
                        placeholder="4,50"
                        className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm font-bold"
                      />
                    </label>

                    <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] text-[11px] space-y-0.5">
                      <p className="font-bold text-[#1E1B18]">Référence 30j (Omnibus)</p>
                      <p className="text-[#5C534A]">
                        Plus bas prix :{' '}
                        <strong className="text-[#1E1B18]">
                          {formatPriceCents(lowest30d, currency)}
                        </strong>
                      </p>
                    </div>
                  </div>

                  {newStatusActive && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950">
                      <strong>Statut Nouveauté actif :</strong> aucune promotion ne s’applique tant que les 7 jours ouvrés sont en cours.
                    </div>
                  )}

                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2.5">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-[#1E1B18] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.promotion?.active)}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            promotion: {
                              active: e.target.checked,
                              type: p.promotion?.type || 'percent',
                              value: p.promotion?.value || 10,
                              startAt: p.promotion?.startAt,
                              endAt: p.promotion?.endAt,
                              referencePriceCents: p.promotion?.referencePriceCents,
                            },
                          }))
                        }
                        className="w-4 h-4 accent-[#C83E4D]"
                      />
                      <span>Activer une promotion individuelle programmée</span>
                    </label>

                    {draft.promotion?.active && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold">Type de remise</span>
                          <select
                            value={draft.promotion.type}
                            onChange={(e) =>
                              updateDraft((p) => ({
                                ...p,
                                promotion: {
                                  ...p.promotion!,
                                  type: e.target.value as 'percent' | 'fixed_price',
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs"
                          >
                            <option value="percent">Pourcentage (%)</option>
                            <option value="fixed_price">Prix promo fixe (€)</option>
                          </select>
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold">
                            Valeur ({draft.promotion.type === 'percent' ? '%' : 'prix promo €'})
                          </span>
                          <input
                            type="text"
                            value={promoValueStr}
                            onChange={(e) => setPromoValueStr(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs font-bold"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold">Début (optionnel)</span>
                          <input
                            type="datetime-local"
                            value={toDatetimeLocalValue(draft.promotion.startAt)}
                            onChange={(e) =>
                              updateDraft((p) => ({
                                ...p,
                                promotion: {
                                  ...p.promotion!,
                                  startAt: fromDatetimeLocalValue(e.target.value),
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold">Fin (optionnel)</span>
                          <input
                            type="datetime-local"
                            value={toDatetimeLocalValue(draft.promotion.endAt)}
                            onChange={(e) =>
                              updateDraft((p) => ({
                                ...p,
                                promotion: {
                                  ...p.promotion!,
                                  endAt: fromDatetimeLocalValue(e.target.value),
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: INFOS GÉNÉRALES */}
            {activeTab === 'infos' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-xs font-bold">Nom du produit *</span>
                    <input
                      type="text"
                      required
                      value={draft.name}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          name: e.target.value,
                          slug: p.slug ? p.slug : slugifyProductName(e.target.value),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm font-semibold"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-bold">Catégorie *</span>
                    <select
                      value={draft.category}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          category: e.target.value as ShopCollectionCategory,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs font-semibold cursor-pointer"
                    >
                      {(Object.keys(SHOP_CATEGORY_LABELS) as ShopCollectionCategory[]).map(
                        (cat) => (
                          <option key={cat} value={cat}>
                            {SHOP_CATEGORY_LABELS[cat].label}
                          </option>
                        )
                      )}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-bold">
                      Collection (boutique, promos, fil d’Ariane &amp; SEO)
                    </span>
                    <select
                      value={draft.collectionName || ''}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, collectionName: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs cursor-pointer"
                    >
                      <option value="">(Aucune collection)</option>
                      {availableCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-xs font-bold">Référence produit (SKU)</span>
                    <input
                      type="text"
                      value={draft.sku || ''}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, sku: e.target.value }))
                      }
                      placeholder="EX : STK-AUT-01"
                      className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs font-postal-mono"
                    />
                  </label>

                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-xs font-bold">
                      Résumé court (carte catalogue)
                    </span>
                    <textarea
                      rows={2}
                      maxLength={220}
                      value={draft.shortDescription || ''}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, shortDescription: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                    />
                  </label>
                </div>

                <RichTextEditor
                  label="Description complète"
                  value={draft.description || ''}
                  onChange={(html) => updateDraft((p) => ({ ...p, description: html }))}
                  placeholder="Décris les formats, le papier utilisé, les finitions…"
                />
              </div>
            )}

            {/* TAB 3: IMAGES & GALERIE */}
            {activeTab === 'images' && (
              <div className="space-y-4">
                <label
                  className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-colors ${
                    draft.seo?.needsNewPhoto
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-[#FAF7F2] border-[#E5DDD0] text-[#1E1B18] hover:border-[#D6CEC2]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(draft.seo?.needsNewPhoto)}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        seo: {
                          ...(p.seo || {}),
                          needsNewPhoto: e.target.checked,
                        },
                      }))
                    }
                    className="mt-0.5 w-4 h-4 accent-amber-600 shrink-0"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <span className="text-xs font-bold inline-flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>En attente d&apos;une nouvelle photographie</span>
                    </span>
                    <p className="text-[11px] text-[#5C534A] leading-snug">
                      Affiche ce produit dans le raccourci « Photos en attente » du BV pour le retrouver facilement.
                    </p>
                  </div>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-start p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0]">
                  <div className="sm:col-span-4 aspect-square max-w-[160px] rounded-xl overflow-hidden bg-white border border-[#E5DDD0] flex items-center justify-center">
                    {draft.imageUrl ? (
                      <img
                        src={draft.imageUrl}
                        alt={draft.imageAlt || draft.name}
                        referrerPolicy="no-referrer"
                        style={getThumbnailCropStyle(draft.seo?.thumbnailCrop)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="w-8 h-8 text-[#8E8478]" />
                    )}
                  </div>
                  <div className="sm:col-span-8 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1E1B18] text-white text-xs font-bold cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingImage ? 'Import…' : 'Importer image'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUploadPrimaryImage}
                          className="hidden"
                        />
                      </label>
                      {draft.imageUrl && (
                        <>
                          <button
                            type="button"
                            onClick={() => setCropModalOpen(true)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-bold text-[#21463A] cursor-pointer"
                          >
                            <Crop className="w-3.5 h-3.5" />
                            <span>Recadrer</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => updateDraft((p) => ({ ...p, imageUrl: '' }))}
                            className="px-2.5 py-1.5 rounded-xl bg-white border border-rose-200 text-xs font-bold text-[#C83E4D] cursor-pointer"
                          >
                            Retirer
                          </button>
                        </>
                      )}
                    </div>
                    <input
                      type="text"
                      value={draft.imageUrl || ''}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, imageUrl: e.target.value }))
                      }
                      placeholder="URL de l’image principale (https://...)"
                      className="w-full px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-white text-xs"
                    />
                    <input
                      type="text"
                      value={draft.imageAlt || ''}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, imageAlt: e.target.value }))
                      }
                      placeholder="Texte alternatif SEO de l’image"
                      className="w-full px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-white text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1E1B18]">
                      Galerie complémentaire ({draft.galleryItems?.length || 0})
                    </span>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D6CEC2] text-xs font-bold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Ajouter une photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadGalleryImage}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={newGalleryUrl}
                      onChange={(e) => setNewGalleryUrl(e.target.value)}
                      placeholder="Ajouter une photo par URL (https://...)"
                      className="flex-1 px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newGalleryUrl.trim()) return;
                        updateDraft((p) => {
                          const next = [
                            ...(p.galleryItems || []),
                            {
                              url: newGalleryUrl.trim(),
                              alt: `${p.name || 'Produit'} vue`,
                            },
                          ];
                          return {
                            ...p,
                            galleryItems: next,
                            galleryUrls: next.map((g) => g.url),
                          };
                        });
                        setNewGalleryUrl('');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#1E1B18] text-white text-xs font-bold cursor-pointer"
                    >
                      Ajouter
                    </button>
                  </div>

                  {(draft.galleryItems || []).map((gi, idx) => (
                    <div
                      key={gi.url + idx}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0]"
                    >
                      <img
                        src={gi.url}
                        alt={gi.alt}
                        className="w-12 h-12 rounded-lg object-cover border border-[#E5DDD0] shrink-0"
                      />
                      <input
                        type="text"
                        value={gi.alt || ''}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            galleryItems: (p.galleryItems || []).map((item, i) =>
                              i === idx ? { ...item, alt: e.target.value } : item
                            ),
                          }))
                        }
                        placeholder="Texte alternatif SEO"
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs min-w-0"
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveGalleryImage(idx, -1)}
                          className="p-1 rounded-lg bg-white border border-[#D6CEC2] disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === (draft.galleryItems?.length || 0) - 1}
                          onClick={() => moveGalleryImage(idx, 1)}
                          className="p-1 rounded-lg bg-white border border-[#D6CEC2] disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((p) => {
                              const next = (p.galleryItems || []).filter(
                                (_, i) => i !== idx
                              );
                              return {
                                ...p,
                                galleryItems: next,
                                galleryUrls: next.map((g) => g.url),
                              };
                            })
                          }
                          className="p-1 rounded-lg bg-white border border-rose-200 text-[#C83E4D] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: DÉCLINAISONS / OPTIONS */}
            {activeTab === 'variants' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#1E1B18]">
                      Déclinaisons (format, finition, couleur…)
                    </p>
                    <p className="text-[11px] text-[#7D746A]">
                      Chaque déclinaison a son prix, son stock, son poids et son SKU.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addVariant}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1E1B18] text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ajouter une option</span>
                  </button>
                </div>

                {!hasVariants ? (
                  <div className="p-6 rounded-2xl bg-[#FAF7F2] border border-dashed border-[#D6CEC2] text-center text-xs text-[#5C534A]">
                    Aucune déclinaison pour ce produit. Le stock principal est utilisé.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {(draft.variants || []).map((v, idx) => (
                      <div
                        key={v.id}
                        className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] grid grid-cols-2 sm:grid-cols-12 gap-2 items-end"
                      >
                        <label className="col-span-2 sm:col-span-4 block space-y-1">
                          <span className="text-[11px] font-bold">Nom *</span>
                          <input
                            type="text"
                            value={v.label}
                            onChange={(e) =>
                              updateDraft((p) => ({
                                ...p,
                                variants: (p.variants || []).map((item, i) =>
                                  i === idx ? { ...item, label: e.target.value } : item
                                ),
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs"
                          />
                        </label>
                        <label className="sm:col-span-2 block space-y-1">
                          <span className="text-[11px] font-bold">Prix (€)</span>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={((v.priceCents ?? parsedPriceCents) / 100).toFixed(2)}
                            onChange={(e) =>
                              updateDraft((p) => ({
                                ...p,
                                variants: (p.variants || []).map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        priceCents: Math.round(
                                          parseFloat(e.target.value || '0') * 100
                                        ),
                                      }
                                    : item
                                ),
                              }))
                            }
                            className="w-full px-2 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs"
                          />
                        </label>
                        <label className="sm:col-span-2 block space-y-1">
                          <span className="text-[11px] font-bold">Stock</span>
                          <input
                            type="number"
                            min={0}
                            value={v.stock}
                            onChange={(e) =>
                              updateDraft((p) => ({
                                ...p,
                                variants: (p.variants || []).map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        stock: Math.max(0, Number(e.target.value || 0)),
                                      }
                                    : item
                                ),
                              }))
                            }
                            className="w-full px-2 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs font-bold"
                          />
                        </label>
                        <label className="sm:col-span-3 block space-y-1">
                          <span className="text-[11px] font-bold">Poids (g) / SKU</span>
                          <div className="flex gap-1">
                            <input
                              type="number"
                              min={1}
                              value={v.weightGrams ?? draft.weightGrams ?? 35}
                              onChange={(e) =>
                                updateDraft((p) => ({
                                  ...p,
                                  variants: (p.variants || []).map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          weightGrams: Math.max(
                                            1,
                                            Number(e.target.value || 35)
                                          ),
                                        }
                                      : item
                                  ),
                                }))
                              }
                              className="w-16 px-2 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs"
                            />
                            <input
                              type="text"
                              value={v.sku || ''}
                              placeholder="SKU"
                              onChange={(e) =>
                                updateDraft((p) => ({
                                  ...p,
                                  variants: (p.variants || []).map((item, i) =>
                                    i === idx ? { ...item, sku: e.target.value } : item
                                  ),
                                }))
                              }
                              className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs font-postal-mono"
                            />
                          </div>
                        </label>
                        <div className="sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                variants: (p.variants || []).filter((_, i) => i !== idx),
                              }))
                            }
                            className="p-2 rounded-lg bg-white border border-rose-200 text-[#C83E4D] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: STATUT, VISIBILITÉ & SEO */}
            {activeTab === 'seo' && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-bold">Statut de publication</span>
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          updateDraft((p) => ({ ...p, status: e.target.value as any }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-bold"
                      >
                        <option value="active">Publié (visible sur la boutique)</option>
                        <option value="draft">Brouillon (masqué)</option>
                        <option value="archived">Archivé</option>
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-bold">Slug URL</span>
                      <input
                        type="text"
                        value={draft.slug || ''}
                        onChange={(e) =>
                          updateDraft((p) => ({ ...p, slug: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-postal-mono"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-bold">
                      Date de sortie / publication (affichée sur les Nouveautés)
                    </span>
                    <input
                      type="datetime-local"
                      value={timestampToParisDatetimeLocal(draft.createdAt || Date.now())}
                      onChange={(e) => {
                        const ts = parisDatetimeLocalToTimestamp(e.target.value);
                        if (ts) {
                          updateDraft((p) => ({ ...p, createdAt: ts }));
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-postal-mono"
                    />
                  </label>

                  <div className="flex flex-wrap gap-4">
                    <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.featured)}
                        onChange={(e) =>
                          updateDraft((p) => ({ ...p, featured: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#C83E4D]"
                      />
                      <span>Produit mis en avant</span>
                    </label>

                    <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.isNew)}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          updateDraft((p) => {
                            if (!checked) return { ...p, isNew: false };
                            const currentUntil = getProductNewUntilMs(p);
                            const nextUntil =
                              currentUntil > Date.now()
                                ? currentUntil
                                : addWorkingDaysMs(Date.now(), PRODUCT_NEW_WORKING_DAYS);
                            return { ...p, isNew: true, newUntil: nextUntil };
                          });
                        }}
                        className="w-4 h-4 accent-[#21463A]"
                      />
                      <span>Statut NOUVEAUTÉ (7 jours ouvrés)</span>
                    </label>

                    <label className="inline-flex items-center gap-2 text-xs font-bold text-amber-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.seo?.needsNewPhoto)}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            seo: { ...(p.seo || {}), needsNewPhoto: e.target.checked },
                          }))
                        }
                        className="w-4 h-4 accent-amber-600"
                      />
                      <span>En attente d&apos;une nouvelle photo</span>
                    </label>
                  </div>

                  <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold text-amber-950 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isRetractionChecked}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          updateDraft((p) => ({
                            ...p,
                            retractionException: checked
                              ? {
                                  isExcluded: true,
                                  reason: 'personalized',
                                  customNotice:
                                    typeof p.retractionException === 'object'
                                      ? p.retractionException?.customNotice || ''
                                      : '',
                                }
                              : undefined,
                          }));
                        }}
                        className="w-4 h-4 accent-amber-700"
                      />
                      <span>Exception rétractation (personnalisé / numérique)</span>
                    </label>
                    {isRetractionChecked && (
                      <input
                        type="text"
                        value={
                          typeof draft.retractionException === 'object'
                            ? draft.retractionException?.customNotice || ''
                            : (draft as any).retractionExceptionReason || ''
                        }
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            retractionException: {
                              isExcluded: true,
                              reason: 'personalized',
                              customNotice: e.target.value,
                            },
                          }))
                        }
                        placeholder="Motif légal affiché sur la fiche produit…"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs"
                      />
                    )}
                  </div>
                </div>

                {seoReport && (
                  <div className="p-3.5 rounded-2xl bg-white border border-[#E5DDD0] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#6E3B63] inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#C83E4D]" />
                        <span>Référencement SEO</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-black tabular-nums ${
                          seoReport.score >= 75
                            ? 'bg-emerald-100 text-emerald-900'
                            : seoReport.score >= 45
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-rose-100 text-rose-900'
                        }`}
                      >
                        {seoReport.score}/100
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-bold">Mot-clé principal</span>
                        <input
                          type="text"
                          value={draft.seo?.primaryKeyword || ''}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              seo: { ...(p.seo || {}), primaryKeyword: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                        />
                      </label>
                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px] font-bold">
                          <span>Titre SEO</span>
                          <span className="text-[#7D746A] tabular-nums">
                            {(seoReport.resolvedTitle || '').length}/60
                          </span>
                        </div>
                        <input
                          type="text"
                          value={draft.seo?.seoTitle || ''}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              seo: { ...(p.seo || {}), seoTitle: e.target.value },
                            }))
                          }
                          placeholder={draft.name || 'Titre Google'}
                          className="w-full px-3 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                        />
                      </label>
                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px] font-bold">
                          <span>Méta-description</span>
                          <span className="text-[#7D746A] tabular-nums">
                            {(seoReport.resolvedMetaDescription || '').length}/160
                          </span>
                        </div>
                        <textarea
                          rows={2}
                          value={draft.seo?.metaDescription || ''}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              seo: { ...(p.seo || {}), metaDescription: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* STICKY FOOTER */}
          <div className="px-4 sm:px-5 py-3 bg-[#FAF4EC] border-t border-[#E5DDD0] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="min-w-0 flex-1">
              {errorMsg && (
                <p className="text-xs font-semibold text-[#B82E3D] inline-flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errorMsg}</span>
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-xs font-semibold text-[#37322D] cursor-pointer disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>{saving ? 'Enregistrement…' : 'Enregistrer'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      <ThumbnailCropModal
        isOpen={cropModalOpen}
        imageUrl={draft.imageUrl || ''}
        title={draft.name || 'Miniature produit'}
        aspectClassName="aspect-square"
        aspectLabel="Miniature carrée 1:1 (Boutique & Nouveautés)"
        initialCrop={draft.seo?.thumbnailCrop}
        onClose={() => setCropModalOpen(false)}
        onSave={(nextCrop) => {
          updateDraft((p) => ({
            ...p,
            seo: {
              ...(p.seo || {}),
              thumbnailCrop: nextCrop,
            },
          }));
        }}
      />
    </>
  );
};
