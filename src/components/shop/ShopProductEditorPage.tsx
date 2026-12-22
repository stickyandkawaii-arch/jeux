import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Camera,
  CheckCircle2,
  Crop,
  Eye,
  Image as ImageIcon,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ShopCollectionCategory,
  ShopProduct,
  ShopProductImageItem,
  ShopProductVariant,
  ShopStoreSettings,
} from '../../types';
import { SHOP_CATEGORY_LABELS, formatPriceCents, slugifyProductName } from '../../data/defaultShopSettings';
import { RichTextEditor } from '../RichTextEditor';
import { analyzeProductSeo } from '../../utils/shopSeoEngine';
import {
  timestampToParisDatetimeLocal,
  parisDatetimeLocalToTimestamp,
} from '../../utils/shopPricing';
import {
  PRODUCT_NEW_WORKING_DAYS,
  addWorkingDaysMs,
  appendPriceHistoryEntry,
  computeLowest30DayPriceCents,
  getProductNewUntilMs,
  isProductNewActive,
} from '../../utils/shopPricingEngine';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { getThumbnailCropStyle } from '../../utils/thumbnailCrop';
import { ThumbnailCropModal } from '../common/ThumbnailCropModal';
import {
  defaultPluralForFormat,
  deriveSingularFromPlural,
  getEffectiveVariantMode,
  resolveVariantDisplayLabel,
  syncIllustrationVariantLabels,
} from '../../utils/illustrationVariants';
import { IllustrationVariantsManager } from './bv/IllustrationVariantsManager';
import { CustomBoxAdminConfigPanel } from './bv/CustomBoxAdminConfigPanel';
import {
  loadAdminBoxPrivateConfig,
  saveAdminBoxPrivateConfig,
} from '../../utils/adminBoxService';

interface ShopProductEditorPageProps {
  initialProduct: ShopProduct | null;
  allProducts: ShopProduct[];
  customCategoryNames?: string[];
  settings?: ShopStoreSettings | null;
  currency: string;
  onSave: (product: ShopProduct) => Promise<void> | void;
  onBack: () => void;
  onOpenLinkedProduct?: (productId: string) => void;
  onPreview?: (product: ShopProduct) => void;
}

function toDatetimeLocalValue(ms?: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(val: string): number | undefined {
  if (!val || !val.trim()) return undefined;
  const parsed = new Date(val).getTime();
  return Number.isFinite(parsed) ? parsed : undefined;
}

function createBlankProduct(): ShopProduct {
  const now = Date.now();
  return {
    id: `prod_${now}_${Math.random().toString(36).slice(2, 6)}`,
    slug: '',
    name: '',
    shortDescription: '',
    description: '',
    category: 'collections_actuelles',
    collectionName: '',
    priceCents: 450,
    stock: 10,
    lowStockThreshold: 3,
    weightGrams: 35,
    imageUrl: '',
    imageAlt: '',
    galleryUrls: [],
    galleryItems: [],
    variants: [],
    status: 'active',
    featured: false,
    isNew: true,
    newUntil: addWorkingDaysMs(now, PRODUCT_NEW_WORKING_DAYS),
    createdAt: now,
    updatedAt: now,
  };
}

export const ShopProductEditorPage: React.FC<ShopProductEditorPageProps> = ({
  initialProduct,
  allProducts,
  customCategoryNames = [],
  settings,
  currency,
  onSave,
  onBack,
  onOpenLinkedProduct,
  onPreview,
}) => {
  const isNewCreation = !initialProduct;
  const [draft, setDraft] = useState<ShopProduct>(() => {
    if (!initialProduct) return createBlankProduct();
    const safeName = initialProduct.name || '';
    const galleryItems: ShopProductImageItem[] =
      Array.isArray(initialProduct.galleryItems) && initialProduct.galleryItems.length > 0
        ? initialProduct.galleryItems
        : (initialProduct.galleryUrls || []).map((url) => ({ url, alt: safeName }));
    return {
      ...initialProduct,
      name: safeName,
      slug: initialProduct.slug || slugifyProductName(safeName),
      collectionName: (initialProduct.collectionName || initialProduct.subCategory || '').trim(),
      shortDescription: initialProduct.shortDescription || '',
      description: initialProduct.description || '',
      imageUrl: initialProduct.imageUrl || '',
      imageAlt: initialProduct.imageAlt || '',
      galleryItems,
      variantMode: getEffectiveVariantMode(initialProduct),
      variants: Array.isArray(initialProduct.variants) ? initialProduct.variants : [],
      seo: {
        ...(initialProduct.seo || {}),
        primaryKeyword:
          initialProduct.seo?.primaryKeyword ||
          initialProduct.seo?.focusKeyword ||
          (initialProduct as any).seoFocusKeyword ||
          '',
        seoTitle: initialProduct.seo?.seoTitle || (initialProduct as any).seoTitle || '',
        metaDescription:
          initialProduct.seo?.metaDescription || (initialProduct as any).seoDescription || '',
        needsNewPhoto: Boolean(initialProduct.seo?.needsNewPhoto),
      },
    };
  });

  const [priceEuroStr, setPriceEuroStr] = useState<string>(() =>
    ((initialProduct?.priceCents ?? 450) / 100).toFixed(2).replace('.', ',')
  );
  const [promoValueStr, setPromoValueStr] = useState<string>(() => {
    const p = initialProduct?.promotion;
    if (!p) return '10';
    return p.type === 'percent' ? String(p.value) : (p.value / 100).toFixed(2).replace('.', ',');
  });
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [minContentValueEurStr, setMinContentValueEurStr] = useState<string>('19,00');
  const [maxContentValueEurStr, setMaxContentValueEurStr] = useState<string>('25,00');
  const [loadingPrivateBounds, setLoadingPrivateBounds] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    if (!initialProduct?.id || !initialProduct.isCustomizableBox) return;
    setLoadingPrivateBounds(true);
    loadAdminBoxPrivateConfig(initialProduct.id)
      .then((priv) => {
        if (cancelled || !priv) return;
        setMinContentValueEurStr(
          (Number(priv.minContentValueCents || 0) / 100).toFixed(2).replace('.', ',')
        );
        setMaxContentValueEurStr(
          (Number(priv.maxContentValueCents || 0) / 100).toFixed(2).replace('.', ',')
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingPrivateBounds(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialProduct?.id, initialProduct?.isCustomizableBox]);

  const updateDraft = (updater: (prev: ShopProduct) => ShopProduct) => {
    setDraft((prev) => updater(prev));
    setIsDirty(true);
    setSaveSuccess(null);
    setSaveError(null);
  };

  const parsedPriceCents = useMemo(() => {
    const n = parseFloat(priceEuroStr.replace(',', '.').replace(/[^\d.]/g, ''));
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
  }, [priceEuroStr]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(customCategoryNames.filter(Boolean).map((s) => s.trim()));
    allProducts.forEach((p) => {
      if (p.collectionName && p.collectionName.trim()) set.add(p.collectionName.trim());
      if (p.subCategory && p.subCategory.trim()) set.add(p.subCategory.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [allProducts, customCategoryNames]);

  const effectiveProductForAnalysis = useMemo<ShopProduct>(
    () => ({
      ...draft,
      priceCents: parsedPriceCents,
      slug: (draft.slug || '').trim() || slugifyProductName(draft.name || ''),
    }),
    [draft, parsedPriceCents]
  );

  const seoReport = useMemo(
    () => analyzeProductSeo(effectiveProductForAnalysis),
    [effectiveProductForAnalysis]
  );

  const newStatusActive = isProductNewActive(effectiveProductForAnalysis);
  const lowest30d = computeLowest30DayPriceCents(effectiveProductForAnalysis);

  const handleBackClick = () => {
    if (isDirty) {
      setConfirmLeaveOpen(true);
    } else {
      onBack();
    }
  };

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
      setSaveError('Impossible d’importer l’image principale.');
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
          { url: dataUrl, alt: `${p.name || 'Produit'} vue ${(p.galleryItems?.length || 0) + 2}` },
        ];
        return { ...p, galleryItems: nextGallery, galleryUrls: nextGallery.map((g) => g.url) };
      });
    } catch {
      setSaveError('Impossible d’importer l’image dans la galerie.');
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

  const persistCurrentDraft = async (): Promise<ShopProduct | null> => {
    setSaveError(null);
    setSaveSuccess(null);

    const safeDraftName = (draft.name || '').trim();
    if (!safeDraftName) {
      setSaveError('Le nom du produit est obligatoire.');
      return null;
    }
    if (parsedPriceCents <= 0) {
      setSaveError('Le prix de vente normal doit être supérieur à 0,00 €.');
      return null;
    }

    const baseSlug = slugifyProductName((draft.slug || '').trim() || safeDraftName);
    const slugConflict = allProducts.some((p) => p.id !== draft.id && p.slug === baseSlug);
    const finalSlug = slugConflict ? `${baseSlug}-${draft.id.slice(-4)}` : baseSlug;

    const prevSlugs = Array.isArray(draft.seo?.previousSlugs) ? [...draft.seo.previousSlugs] : [];
    if (initialProduct?.slug && initialProduct.slug !== finalSlug && !prevSlugs.includes(initialProduct.slug)) {
      prevSlugs.push(initialProduct.slug);
    }

    const cleanedGallery = (draft.galleryItems || []).filter((g) => g && g.url && g.url.trim());
    const resolvedVariantMode = getEffectiveVariantMode(draft);
    const rawCleanedVariants = (draft.variants || [])
      .filter((v) => v && ((v.label || '').trim() || v.linkedProductId))
      .map((v) => {
        const resolvedLabel =
          resolvedVariantMode === 'illustration' && v.linkedProductId
            ? resolveVariantDisplayLabel(v, draft, allProducts) || (v.label || '').trim()
            : (v.label || '').trim();
        return {
          ...v,
          label: resolvedLabel,
          linkedProductId: v.linkedProductId || undefined,
          imageUrl: (v.imageUrl || '').trim() || undefined,
          imageAlt: (v.imageAlt || '').trim() || undefined,
          sku: (v.sku || '').trim() || undefined,
          stock: Math.max(0, Number(v.stock || 0)),
          priceCents: typeof v.priceCents === 'number' && v.priceCents > 0 ? Math.round(v.priceCents) : undefined,
          weightGrams: typeof v.weightGrams === 'number' && v.weightGrams > 0 ? Math.round(v.weightGrams) : undefined,
        };
      });
    const cleanedVariants =
      resolvedVariantMode === 'illustration'
        ? syncIllustrationVariantLabels(rawCleanedVariants, allProducts)
        : rawCleanedVariants;

    const totalStock =
      cleanedVariants.length > 0
        ? cleanedVariants.reduce((sum, v) => sum + v.stock, 0)
        : Math.max(0, Number(draft.stock || 0));

    let nextPromotion = draft.promotion;
    if (nextPromotion?.active) {
      const rawPromoVal = parseFloat(promoValueStr.replace(',', '.').replace(/[^\d.]/g, '')) || 0;
      nextPromotion = {
        ...nextPromotion,
        value: nextPromotion.type === 'percent' ? Math.min(90, Math.max(1, Math.round(rawPromoVal))) : Math.round(rawPromoVal * 100),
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

    const safeBoxConfig = draft.isCustomizableBox
      ? (() => {
          const raw = draft.boxConfig || {
            requiredCount: 5,
            minDistinctFormats: 2,
            allowDuplicateDesigns: false,
            allowedFormats: [],
            allowedCollections: [],
            packagingWeightGrams: 40,
            allowSurpriseMode: true,
            allowCustomMode: true,
          };
          const {
            minContentValueCents: _a,
            maxContentValueCents: _b,
            showInCatalog: _c,
            showOnHomepage: _d,
            homepageHighlight: _e,
            ...publicOnly
          } = raw as any;
          return publicOnly;
        })()
      : undefined;

    let minBoundsCents = 0;
    let maxBoundsCents = 0;
    if (draft.isCustomizableBox) {
      const parseBound = (s: string) => {
        const n = parseFloat(String(s || '').replace(/[^\d.,]/g, '').replace(',', '.'));
        return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
      };
      minBoundsCents = parseBound(minContentValueEurStr);
      maxBoundsCents = parseBound(maxContentValueEurStr);
      if (minBoundsCents > maxBoundsCents) {
        setSaveError('La valeur minimale interne du coffret ne peut pas dépasser la valeur maximale.');
        return null;
      }
      if (!safeBoxConfig.allowSurpriseMode && !safeBoxConfig.allowCustomMode) {
        setSaveError('Active au moins un mode de composition (« Surprends-moi ! » ou « Je compose mon coffret »).');
        return null;
      }
    }

    const resolvedFormatSingular =
      resolvedVariantMode === 'illustration'
        ? (draft.formatSingular || '').trim() ||
          ((draft.formatPlural || '').trim() ? deriveSingularFromPlural(draft.formatPlural!) : undefined)
        : undefined;
    const resolvedFormatPlural =
      resolvedVariantMode === 'illustration'
        ? (draft.formatPlural || '').trim() ||
          (resolvedFormatSingular ? defaultPluralForFormat(resolvedFormatSingular) : undefined)
        : undefined;
    const resolvedFormatPrefix =
      resolvedVariantMode === 'illustration'
        ? (draft.formatSkuPrefix || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || undefined
        : undefined;

    if (resolvedVariantMode === 'illustration' && !resolvedFormatSingular) {
      setSaveError('Indique le nom du format au singulier pour ce produit « Par illustration ».');
      return null;
    }

    const payload: ShopProduct = {
      id: draft.id,
      name: safeDraftName,
      slug: finalSlug,
      description: draft.description || '',
      category: draft.category || 'collections_actuelles',
      status: draft.status || 'active',
      ...(draft.status === 'scheduled' && draft.scheduledPublishAt
        ? { scheduledPublishAt: draft.scheduledPublishAt }
        : {}),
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
      variantMode: resolvedVariantMode,
      ...(resolvedFormatSingular ? { formatSingular: resolvedFormatSingular } : {}),
      ...(resolvedFormatPlural ? { formatPlural: resolvedFormatPlural } : {}),
      ...(resolvedFormatPrefix ? { formatSkuPrefix: resolvedFormatPrefix } : {}),
      ...(draft.isCustomizableBox ? { isCustomizableBox: true, boxConfig: safeBoxConfig } : {}),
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
      if (payload.isCustomizableBox) {
        await saveAdminBoxPrivateConfig(payload.id, minBoundsCents, maxBoundsCents);
      }
      setDraft(payload);
      setIsDirty(false);
      setSaveSuccess(`Fiche « ${payload.name} » enregistrée et synchronisée avec succès !`);
      return payload;
    } catch (err: any) {
      setSaveError(err?.message || 'Une erreur est survenue lors de l’enregistrement.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistCurrentDraft();
  };

  const handlePreviewClick = async () => {
    if (!onPreview) return;
    if (isDirty || isNewCreation) {
      const saved = await persistCurrentDraft();
      if (saved) {
        onPreview(saved);
      }
      return;
    }
    onPreview(draft);
  };

  const [section4Open, setSection4Open] = useState<boolean>(
    () => getEffectiveVariantMode(initialProduct) === 'illustration' || (initialProduct?.variants?.length || 0) > 0
  );

  return (
    <div className="bg-white border border-[#E5DDD0] rounded-[24px] shadow-2xs overflow-x-clip">
      {/* Unified Sticky Top Action Bar */}
      <div className="sticky top-11 z-20 bg-white/95 backdrop-blur-sm border-b border-[#E5DDD0] px-4 sm:px-6 py-4 rounded-t-[24px] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleBackClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-bold text-[#1E1B18] cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Retour au catalogue</span>
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#C83E4D] uppercase tracking-wider">
                {isNewCreation ? 'Nouvelle fiche produit' : 'Modification fiche produit'}
                {isDirty && ' · Modifications non enregistrées'}
              </p>
              <h2 className="font-editorial text-lg font-bold text-[#1E1B18] truncate">
                {draft.name || 'Produit sans titre'}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onPreview && (
              <button
                type="button"
                disabled={saving}
                onClick={handlePreviewClick}
                className="px-4 py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] disabled:opacity-50 border border-[#D6CEC2] text-[#1E1B18] text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-2 shadow-2xs transition-colors"
                title={
                  isDirty || isNewCreation
                    ? 'Enregistre automatiquement ton brouillon puis ouvre la prévisualisation boutique'
                    : 'Ouvrir l’aperçu de cette fiche telle que la verront tes visiteurs'
                }
              >
                <Eye className="w-4 h-4 text-[#21463A]" />
                <span>Prévisualiser</span>
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveSubmit}
              className="px-6 py-2.5 bg-[#21463A] hover:bg-[#19372D] disabled:bg-stone-300 text-white text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-2 shadow-sm"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Enregistrement…' : 'Enregistrer la fiche produit'}</span>
            </button>
          </div>
        </div>

        {/* Unsaved Changes Inline Confirmation Modal */}
        {confirmLeaveOpen && (
          <div className="p-3.5 rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-950 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs space-y-0.5">
              <p className="font-bold text-sm">Tu as des modifications non enregistrées !</p>
              <p>Souhaites-tu quitter sans enregistrer ou rester sur cette fiche ?</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmLeaveOpen(false)}
                className="px-4 py-2 rounded-xl bg-white border border-amber-300 text-xs font-bold cursor-pointer"
              >
                Rester et enregistrer
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmLeaveOpen(false);
                  onBack();
                }}
                className="px-4 py-2 rounded-xl bg-[#C83E4D] text-white text-xs font-bold cursor-pointer"
              >
                Quitter sans enregistrer
              </button>
            </div>
          </div>
        )}

        {/* Prominent Save Confirmation / Error Banners right inside the sticky bar */}
        {saveSuccess && (
          <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-400 text-emerald-950 flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <div className="text-xs sm:text-sm font-bold">{saveSuccess}</div>
          </div>
        )}
        {saveError && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-[#C83E4D] shrink-0" />
            <div className="text-xs sm:text-sm font-bold">{saveError}</div>
          </div>
        )}
      </div>

      <form onSubmit={handleSaveSubmit} className="p-4 sm:p-6 space-y-6">
        {/* ROW 1: 1. IMAGES & 2. INFORMATIONS PRINCIPALES SIDE-BY-SIDE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* SECTION 1: IMAGES & GALERIE */}
          <section className="lg:col-span-6 space-y-4">
            <h3 className="font-editorial text-lg font-bold text-[#6E3B63] border-b border-[#E5DDD0] pb-2 flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-[#C83E4D]" />
              <span>1. Images &amp; textes alternatifs SEO</span>
            </h3>

            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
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
                    seo: { ...(p.seo || {}), needsNewPhoto: e.target.checked },
                  }))
                }
                className="mt-0.5 w-4 h-4 accent-amber-600 shrink-0"
              />
              <div className="min-w-0 space-y-0.5">
                <span className="text-xs font-bold inline-flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>En attente d&apos;une nouvelle photographie</span>
                </span>
                <p className="text-[11px] text-[#5C534A]">
                  Signale ce produit dans le raccourci « Photos en attente » du BV pour planifier et retrouver tes séances photo.
                </p>
              </div>
            </label>

            {/* Primary Image */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start p-4 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0]">
              <div className="sm:col-span-3 aspect-square rounded-xl overflow-hidden bg-white border border-[#E5DDD0] flex items-center justify-center">
                {draft.imageUrl ? (
                  <img
                    src={draft.imageUrl}
                    alt={draft.imageAlt || draft.name}
                    style={getThumbnailCropStyle(draft.seo?.thumbnailCrop)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageIcon className="w-8 h-8 text-[#8E8478]" />
                )}
              </div>
              <div className="sm:col-span-9 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E1B18] text-white text-xs font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingImage ? 'Importation…' : 'Importer image principale'}</span>
                    <input type="file" accept="image/*" onChange={handleUploadPrimaryImage} className="hidden" />
                  </label>
                  {draft.imageUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() => setCropModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-xs font-bold text-[#21463A] cursor-pointer"
                      >
                        <Crop className="w-3.5 h-3.5" />
                        <span>Recadrer miniature</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateDraft((p) => ({ ...p, imageUrl: '' }))}
                        className="px-3 py-2 rounded-xl bg-white border border-rose-200 text-xs font-bold text-[#C83E4D] cursor-pointer"
                      >
                        Retirer
                      </button>
                    </>
                  )}
                </div>
                <input
                  type="text"
                  value={draft.imageUrl || ''}
                  onChange={(e) => updateDraft((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="Ou colle une URL d’image (https://...)"
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs"
                />
                <input
                  type="text"
                  value={draft.imageAlt || ''}
                  onChange={(e) => updateDraft((p) => ({ ...p, imageAlt: e.target.value }))}
                  placeholder="Texte alternatif SEO de l’image principale (ex : Planche de stickers chats kawaii)"
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs"
                />
              </div>
            </div>

            {/* Additional Gallery */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1E1B18]">
                  Galerie complémentaire ({draft.galleryItems?.length || 0})
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D6CEC2] text-xs font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Ajouter une photo</span>
                    <input type="file" accept="image/*" onChange={handleUploadGalleryImage} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="url"
                  value={newGalleryUrl}
                  onChange={(e) => setNewGalleryUrl(e.target.value)}
                  placeholder="Ajouter une photo par URL (https://...)"
                  className="flex-1 px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newGalleryUrl.trim()) return;
                    updateDraft((p) => {
                      const next = [
                        ...(p.galleryItems || []),
                        { url: newGalleryUrl.trim(), alt: `${p.name || 'Produit'} vue` },
                      ];
                      return { ...p, galleryItems: next, galleryUrls: next.map((g) => g.url) };
                    });
                    setNewGalleryUrl('');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#1E1B18] text-white text-xs font-bold cursor-pointer"
                >
                  Ajouter
                </button>
              </div>

              {(draft.galleryItems || []).map((gi, idx) => (
                <div
                  key={gi.url + idx}
                  className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0]"
                >
                  <img src={gi.url} alt={gi.alt} className="w-14 h-14 rounded-lg object-cover border border-[#E5DDD0] shrink-0" />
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
                    className="flex-1 px-3 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs"
                  />
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveGalleryImage(idx, -1)}
                      className="p-1.5 rounded-lg bg-white border border-[#D6CEC2] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === (draft.galleryItems?.length || 0) - 1}
                      onClick={() => moveGalleryImage(idx, 1)}
                      className="p-1.5 rounded-lg bg-white border border-[#D6CEC2] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft((p) => {
                          const next = (p.galleryItems || []).filter((_, i) => i !== idx);
                          return { ...p, galleryItems: next, galleryUrls: next.map((g) => g.url) };
                        })
                      }
                      className="p-1.5 rounded-lg bg-white border border-rose-200 text-[#C83E4D] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* SECTION 2: INFORMATIONS PRINCIPALES (SUR LA MÊME LIGNE QUE 1. IMAGES) */}
          <section className="lg:col-span-6 space-y-4">
            <h3 className="font-editorial text-lg font-bold text-[#6E3B63] border-b border-[#E5DDD0] pb-2">
              2. Informations générales
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  placeholder="Ex : Planche de stickers Automne Cosy"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm font-semibold"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold">Catégorie *</span>
                <select
                  value={draft.category}
                  onChange={(e) =>
                    updateDraft((p) => ({ ...p, category: e.target.value as ShopCollectionCategory }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm cursor-pointer"
                >
                  {(Object.keys(SHOP_CATEGORY_LABELS) as ShopCollectionCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {SHOP_CATEGORY_LABELS[cat].label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold">
                  Collection (boutique, promos, fil d’Ariane &amp; SEO)
                </span>
                <select
                  value={draft.collectionName || ''}
                  onChange={(e) => updateDraft((p) => ({ ...p, collectionName: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm cursor-pointer"
                >
                  <option value="">(Aucune collection)</option>
                  {availableCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold">Référence produit (SKU)</span>
                <input
                  type="text"
                  value={draft.sku || ''}
                  onChange={(e) => updateDraft((p) => ({ ...p, sku: e.target.value }))}
                  placeholder="EX : STK-AUT-01"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm font-postal-mono"
                />
              </label>
            </div>
          </section>
        </div>

        {/* ROW 2: 3. RÉSUMÉ, DESCRIPTION & TARIFICATION + 4. STOCK (GAUCHE) & 5-6 VISIBILITÉ / SEO (DROITE) */}
        <div className="pt-6 border-t border-[#E5DDD0] grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 space-y-6">
            {/* SECTION 3: RÉSUMÉ, DESCRIPTION COMPLÈTE & TARIFICATION ENSEMBLE */}
            <section className="space-y-4">
              <h3 className="font-editorial text-lg font-bold text-[#6E3B63] border-b border-[#E5DDD0] pb-2">
                3. Descriptions &amp; tarification
              </h3>

              <label className="block space-y-1">
                <span className="text-xs font-bold">Résumé court (affiché sur la fiche produit)</span>
                <textarea
                  rows={2}
                  maxLength={220}
                  value={draft.shortDescription || ''}
                  onChange={(e) => updateDraft((p) => ({ ...p, shortDescription: e.target.value }))}
                  placeholder="Une phrase accrocheuse qui présente rapidement ta création…"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
                />
              </label>

              <RichTextEditor
                label="Description complète enrichie"
                value={draft.description || ''}
                onChange={(html) => updateDraft((p) => ({ ...p, description: html }))}
                placeholder="Décris les formats, le papier utilisé, les finitions, conseils d'utilisation…"
              />

              <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-bold">Prix de vente normal TTC (€) *</span>
                  <input
                    type="text"
                    required
                    value={priceEuroStr}
                    onChange={(e) => {
                      setPriceEuroStr(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="4,50"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm font-bold"
                  />
                </label>

                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] text-xs space-y-1">
                  <p className="font-bold text-[#1E1B18]">Prix de référence 30 jours (Loi Omnibus)</p>
                  <p className="text-[#5C534A]">
                    Plus bas prix constaté sur 30j :{' '}
                    <strong className="text-[#1E1B18]">{formatPriceCents(lowest30d, currency)}</strong>
                  </p>
                </div>
              </div>

              {newStatusActive && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                  <strong>Règle Nouveauté active :</strong> ce produit possède actuellement le statut <strong>NOUVEAUTÉ</strong>. Tant qu’il est actif, aucune promotion individuelle ni vente flash ne sera appliquée sur la boutique.
                </div>
              )}

            <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-3">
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-bold">Type de remise</span>
                    <select
                      value={draft.promotion.type}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          promotion: { ...p.promotion!, type: e.target.value as 'percent' | 'fixed_price' },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs"
                    >
                      <option value="percent">Pourcentage (%)</option>
                      <option value="fixed_price">Prix promo fixe (€)</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-bold">
                      Valeur ({draft.promotion.type === 'percent' ? '%' : 'prix promo €'})
                    </span>
                    <input
                      type="text"
                      value={promoValueStr}
                      onChange={(e) => {
                        setPromoValueStr(e.target.value);
                        setIsDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-bold"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-bold">Début (optionnel)</span>
                    <input
                      type="datetime-local"
                      value={toDatetimeLocalValue(draft.promotion.startAt)}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          promotion: { ...p.promotion!, startAt: fromDatetimeLocalValue(e.target.value) },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-bold">Fin (optionnel)</span>
                    <input
                      type="datetime-local"
                      value={toDatetimeLocalValue(draft.promotion.endAt)}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          promotion: { ...p.promotion!, endAt: fromDatetimeLocalValue(e.target.value) },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs"
                    />
                  </label>
                </div>
              )}
            </div>
          </section>

          {/* SECTION 4: STOCK, POIDS & DÉCLINAISONS AVANCÉES (COLLAPSIBLE) */}
          <section className="pt-6 border-t border-[#E5DDD0] space-y-4">
            <button
              type="button"
              onClick={() => setSection4Open((o) => !o)}
              className="w-full flex items-center justify-between gap-3 text-left font-editorial text-lg font-bold text-[#6E3B63] border-b border-[#E5DDD0] pb-2 cursor-pointer"
            >
              <span>4. Stock, livraison &amp; déclinaisons avancées</span>
              <span className="text-xs font-sans font-bold text-[#7D746A] inline-flex items-center gap-1">
                {section4Open ? '▲ Replier' : '▼ Déplier'}
              </span>
            </button>

            {section4Open && (
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-bold">Stock disponible</span>
                    <input
                      type="number"
                      min={0}
                      disabled={(draft.variants?.length || 0) > 0}
                      value={
                        (draft.variants?.length || 0) > 0
                          ? (draft.variants || []).reduce((s, v) => s + Number(v.stock || 0), 0)
                          : draft.stock
                      }
                      onChange={(e) => updateDraft((p) => ({ ...p, stock: Math.max(0, Number(e.target.value || 0)) }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm disabled:opacity-60"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-bold">Seuil d’alerte stock faible</span>
                    <input
                      type="number"
                      min={0}
                      value={draft.lowStockThreshold ?? 3}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, lowStockThreshold: Math.max(0, Number(e.target.value || 0)) }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-bold">Poids par défaut (grammes)</span>
                    <input
                      type="number"
                      min={1}
                      value={draft.weightGrams || 35}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, weightGrams: Math.max(1, Number(e.target.value || 35)) }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
                    />
                  </label>
                </div>

                <div className="pt-2 border-t border-[#E5DDD0]">
                  <IllustrationVariantsManager
                    productId={draft.id}
                    currentProduct={draft}
                    variantMode={getEffectiveVariantMode(draft)}
                    variants={draft.variants || []}
                    allProducts={allProducts}
                    registeredFormats={settings?.productFormats}
                    defaultPriceCents={parsedPriceCents || 450}
                    defaultWeightGrams={draft.weightGrams || 35}
                    currency={currency}
                    formatSingular={draft.formatSingular || ''}
                    formatPlural={draft.formatPlural || ''}
                    formatSkuPrefix={draft.formatSkuPrefix || ''}
                    onChangeVariantMode={(nextMode) =>
                      updateDraft((p) => ({ ...p, variantMode: nextMode }))
                    }
                    onChangeVariants={(nextVariants) =>
                      updateDraft((p) => ({ ...p, variants: nextVariants }))
                    }
                    onChangeFormatMeta={(meta) =>
                      updateDraft((p) => ({
                        ...p,
                        formatSingular: meta.formatSingular,
                        formatPlural: meta.formatPlural,
                        formatSkuPrefix: meta.formatSkuPrefix,
                      }))
                    }
                    onOpenLinkedProduct={onOpenLinkedProduct}
                  />
                </div>
              </div>
            )}
          </section>

          <CustomBoxAdminConfigPanel
            draft={draft}
            allProducts={allProducts}
            customCategoryNames={customCategoryNames}
            settings={settings}
            currency={currency}
            minContentValueEurStr={minContentValueEurStr}
            maxContentValueEurStr={maxContentValueEurStr}
            loadingPrivateBounds={loadingPrivateBounds}
            onChangeMinContentValueEurStr={(val) => {
              setMinContentValueEurStr(val);
              setIsDirty(true);
            }}
            onChangeMaxContentValueEurStr={(val) => {
              setMaxContentValueEurStr(val);
              setIsDirty(true);
            }}
            onToggleCustomizableBox={(enabled) =>
              updateDraft((p) => ({
                ...p,
                isCustomizableBox: enabled,
                boxConfig: enabled
                  ? p.boxConfig || {
                      requiredCount: 5,
                      minDistinctFormats: 2,
                      allowDuplicateDesigns: false,
                      allowedFormats: [],
                      allowedCollections: [],
                      excludedProductIds: [],
                      excludedVariantKeys: [],
                      packagingWeightGrams: 40,
                      allowSurpriseMode: true,
                      allowCustomMode: true,
                    }
                  : p.boxConfig,
              }))
            }
            onChangeBoxConfig={(updater) =>
              updateDraft((p) => ({
                ...p,
                boxConfig: updater(
                  p.boxConfig || {
                    requiredCount: 5,
                    minDistinctFormats: 2,
                    allowDuplicateDesigns: false,
                    allowedFormats: [],
                    allowedCollections: [],
                    packagingWeightGrams: 40,
                    allowSurpriseMode: true,
                    allowCustomMode: true,
                  }
                ),
              }))
            }
          />
        </div>

        {/* RIGHT SIDEBAR (4 cols): VISIBILITY + RETRACTION + LOCAL SEO ASSISTANT */}
        <div className="xl:col-span-4 space-y-5">
          {/* SECTION 5: VISIBILITÉ & RÉTRACTATION */}
          <section className="bg-[#FAF7F2]/60 border border-[#E5DDD0] rounded-2xl p-5 space-y-4">
            <h3 className="font-editorial text-base font-bold text-[#6E3B63] border-b border-[#E5DDD0] pb-2">
              5. Visibilité &amp; Statut
            </h3>

            <label className="block space-y-1">
              <span className="text-xs font-bold">Publication</span>
              <select
                value={draft.status}
                onChange={(e) => updateDraft((p) => ({ ...p, status: e.target.value as any }))}
                className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs font-bold"
              >
                <option value="active">Publié (visible sur la boutique)</option>
                <option value="scheduled">Programmé (publication future)</option>
                <option value="draft">Brouillon (masqué)</option>
                <option value="archived">Archivé</option>
              </select>
            </label>

            {draft.status === 'scheduled' && (
              <label className="block space-y-1">
                <span className="text-xs font-bold">Date et heure de publication programmée</span>
                <input
                  type="datetime-local"
                  value={timestampToParisDatetimeLocal(draft.scheduledPublishAt)}
                  onChange={(e) => {
                    const ts = parisDatetimeLocalToTimestamp(e.target.value);
                    updateDraft((p) => ({ ...p, scheduledPublishAt: ts || undefined }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs font-postal-mono"
                />
              </label>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-bold">Date de publication (Chronologie BV)</span>
              <input
                type="datetime-local"
                value={timestampToParisDatetimeLocal(draft.createdAt || Date.now())}
                onChange={(e) => {
                  const ts = parisDatetimeLocalToTimestamp(e.target.value);
                  if (ts) {
                    updateDraft((p) => ({ ...p, createdAt: ts }));
                  }
                }}
                className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs font-postal-mono"
              />
            </label>

            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(draft.featured)}
                onChange={(e) => updateDraft((p) => ({ ...p, featured: e.target.checked }))}
                className="w-4 h-4 accent-[#C83E4D]"
              />
              <span>Produit mis en avant</span>
            </label>

            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2">
              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(draft.isNew)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    updateDraft((p) => {
                      if (!checked) {
                        return { ...p, isNew: false };
                      }
                      const currentUntil = getProductNewUntilMs(p);
                      const nextUntil =
                        currentUntil > Date.now()
                          ? currentUntil
                          : addWorkingDaysMs(Date.now(), PRODUCT_NEW_WORKING_DAYS);
                      return {
                        ...p,
                        isNew: true,
                        newUntil: nextUntil,
                      };
                    });
                  }}
                  className="w-4 h-4 accent-[#21463A]"
                />
                <span>Statut NOUVEAUTÉ (programmé 7 jours ouvrés)</span>
              </label>

              {draft.isNew && (
                <div className="text-[11px] text-[#37322D] bg-white border border-[#D4E0DC] rounded-lg px-2.5 py-2 space-y-1 leading-snug">
                  <p className="font-semibold text-[#21463A]">
                    {isProductNewActive(draft)
                      ? `✓ Actif pendant 7 jours ouvrés — fin automatique le ${new Date(
                          getProductNewUntilMs(draft)
                        ).toLocaleDateString('fr-FR', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}`
                      : `Délai de 7 jours ouvrés terminé le ${new Date(
                          getProductNewUntilMs(draft)
                        ).toLocaleDateString('fr-FR')}`}
                  </p>
                  <p className="text-[#5C534A]">
                    Pendant ces 7 jours ouvrés (hors week-end), le produit porte le badge Nouveauté et est automatiquement protégé des promos/ventes flash.
                  </p>
                </div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
              <label className="flex items-center gap-2 text-xs font-bold text-amber-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={
                    typeof draft.retractionException === 'object'
                      ? Boolean(draft.retractionException?.isExcluded)
                      : Boolean(draft.retractionException)
                  }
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
                <span>Exception légale au droit de rétractation (personnalisé / numérique)</span>
              </label>
              {(typeof draft.retractionException === 'object'
                ? Boolean(draft.retractionException?.isExcluded)
                : Boolean(draft.retractionException)) && (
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
          </section>

          {/* SECTION 6: ASSISTANT SEO LOCAL (YOAST / RANK MATH STYLE, 0 COÛT) */}
          <section className="bg-[#FAF7F2]/60 border border-[#E5DDD0] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-2">
              <h3 className="font-editorial text-base font-bold text-[#6E3B63] flex items-center gap-1.5">
                <Search className="w-4 h-4 text-[#C83E4D]" />
                <span>6. Assistant SEO</span>
              </h3>
              <span
                className={`px-2.5 py-1 rounded-lg text-xs font-black tabular-nums ${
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

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-bold">Mot-clé principal ciblé</span>
                <input
                  type="text"
                  value={draft.seo?.primaryKeyword || ''}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      seo: { ...(p.seo || {}), primaryKeyword: e.target.value },
                    }))
                  }
                  placeholder="Ex : stickers kawaii automne"
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-bold">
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
                  placeholder={draft.name || 'Titre affiché dans Google'}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span>Méta-description</span>
                  <span className="text-[#7D746A] tabular-nums">
                    {(seoReport.resolvedMetaDescription || '').length}/160
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={draft.seo?.metaDescription || ''}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      seo: { ...(p.seo || {}), metaDescription: e.target.value },
                    }))
                  }
                  placeholder="Résumé attractif incitant au clic dans Google…"
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold">Slug URL</span>
                <input
                  type="text"
                  value={draft.slug || ''}
                  onChange={(e) => updateDraft((p) => ({ ...p, slug: slugifyProductName(e.target.value) }))}
                  placeholder="mon-produit-kawaii"
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs font-postal-mono"
                />
              </label>
            </div>

            {/* Live Google Snippet Preview */}
            <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#7D746A] flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#C83E4D]" /> Aperçu Google &amp; Fil d’Ariane SEO
              </p>
              <p className="text-[11px] text-[#532989] font-medium truncate">
                {[
                  'Boutique',
                  SHOP_CATEGORY_LABELS[draft.category]?.shortLabel || draft.category,
                  (draft.collectionName || '').trim(),
                  (draft.name || '').trim() || 'Produit',
                ]
                  .filter(Boolean)
                  .join(' › ')}
              </p>
              <p className="text-[11px] text-[#21463A] truncate">{seoReport.canonicalUrl}</p>
              <p className="text-sm font-bold text-[#1a0dab] leading-snug line-clamp-1">
                {seoReport.resolvedTitle || 'Titre du produit · Sticky & Kawaii'}
              </p>
              <p className="text-xs text-[#4d5156] line-clamp-2 leading-relaxed">
                {seoReport.resolvedMetaDescription || 'Renseigne une méta-description pour un extrait optimal.'}
              </p>
            </div>

            {/* Real-time Checklist */}
            <ul className="space-y-1.5 text-[11px]">
              {(seoReport.checks || []).map((chk) => (
                <li key={chk.id} className="flex items-start gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${
                      chk.status === 'good'
                        ? 'bg-emerald-500'
                        : chk.status === 'ok' || chk.status === 'warning'
                        ? 'bg-amber-400'
                        : 'bg-rose-500'
                    }`}
                  />
                  <div>
                    <span className="font-bold text-[#1E1B18]">{chk.label} : </span>
                    <span className="text-[#5C534A]">{chk.message || chk.detail}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          </div>
        </div>
      </form>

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
    </div>
  );
};
