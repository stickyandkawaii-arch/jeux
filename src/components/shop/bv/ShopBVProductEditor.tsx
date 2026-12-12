import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Package,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  HomeTagColor,
  ShopCollectionCategory,
  ShopPriceHistoryEntry,
  ShopProduct,
  ShopProductSeo,
  ShopProductVariant,
} from '../../../types';
import {
  SHOP_CATEGORY_LABELS,
  formatPriceCents,
  slugifyProductName,
} from '../../../data/defaultShopSettings';
import {
  parisDatetimeLocalToTimestamp,
  resolveEffectiveProductPricing,
  timestampToParisDatetimeLocal,
} from '../../../utils/shopPricing';
import { sanitizeRichHtml } from '../../../utils/htmlSanitizer';
import { compressImageFileToDataUrl } from '../../../utils/imageUpload';
import { ShopRichTextEditor } from '../ShopRichTextEditor';
import { ShopBVSeoPanel } from './ShopBVSeoPanel';

interface ShopBVProductEditorProps {
  initialProduct: ShopProduct | null; // null = creating new product
  currency?: string;
  onSave: (product: ShopProduct) => Promise<void> | void;
  onCancel: () => void;
}

function centsToInput(cents?: number): string {
  if (typeof cents !== 'number' || !Number.isFinite(cents) || cents <= 0) return '';
  return (cents / 100).toFixed(2).replace('.', ',');
}

function inputToCents(raw: string): number {
  const clean = String(raw || '').replace(/[^\d.,]/g, '').replace(',', '.');
  const val = parseFloat(clean);
  return Number.isFinite(val) && val >= 0 ? Math.round(val * 100) : 0;
}

export const ShopBVProductEditor: React.FC<ShopBVProductEditorProps> = ({
  initialProduct,
  currency = 'EUR',
  onSave,
  onCancel,
}) => {
  const isEditing = Boolean(initialProduct);

  const [name, setName] = useState(initialProduct?.name || '');
  const [slug, setSlug] = useState(initialProduct?.slug || '');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(Boolean(initialProduct?.slug));
  const [sku, setSku] = useState(initialProduct?.sku || '');
  const [category, setCategory] = useState<ShopCollectionCategory>(
    initialProduct?.category || 'collections_actuelles'
  );
  const [collectionName, setCollectionName] = useState(
    (initialProduct?.collectionName || initialProduct?.subCategory || '').trim()
  );
  const [badgeLabel, setBadgeLabel] = useState(initialProduct?.badgeLabel || '');
  const [shortDescription, setShortDescription] = useState(initialProduct?.shortDescription || '');
  const [descriptionHtml, setDescriptionHtml] = useState(initialProduct?.description || '');

  // Images + Alt SEO
  const [imageUrl, setImageUrl] = useState(initialProduct?.imageUrl || '');
  const [mainImageAlt, setMainImageAlt] = useState(initialProduct?.mainImageAlt || '');
  const [galleryUrls, setGalleryUrls] = useState<string[]>(
    Array.isArray(initialProduct?.galleryUrls) ? initialProduct!.galleryUrls : []
  );
  const [galleryAlts, setGalleryAlts] = useState<string[]>(
    Array.isArray(initialProduct?.galleryAlts) ? initialProduct!.galleryAlts : []
  );

  // Pricing & Scheduled Promos
  const [priceEur, setPriceEur] = useState(centsToInput(initialProduct?.priceCents));
  const [promoActive, setPromoActive] = useState(Boolean(initialProduct?.promoActive));
  const [promoMode, setPromoMode] = useState<'fixed_price' | 'percent'>(
    initialProduct?.promoMode || 'percent'
  );
  const [promoPriceEur, setPromoPriceEur] = useState(centsToInput(initialProduct?.promoPriceCents));
  const [promoPercent, setPromoPercent] = useState(
    String(initialProduct?.promoPercent ?? (initialProduct?.compareAtPriceCents ? '' : '15'))
  );
  const [promoStartsLocal, setPromoStartsLocal] = useState(
    timestampToParisDatetimeLocal(initialProduct?.promoStartsAt)
  );
  const [promoEndsLocal, setPromoEndsLocal] = useState(
    timestampToParisDatetimeLocal(initialProduct?.promoEndsAt)
  );

  // Stock & Shipping & Status & Nouveauté
  const [stock, setStock] = useState(String(initialProduct?.stock ?? 10));
  const [lowStockThreshold, setLowStockThreshold] = useState(
    String(initialProduct?.lowStockThreshold ?? 3)
  );
  const [weightGrams, setWeightGrams] = useState(String(initialProduct?.weightGrams ?? 40));
  const [status, setStatus] = useState<'active' | 'draft' | 'archived'>(
    initialProduct?.status || 'active'
  );
  const [featured, setFeatured] = useState(Boolean(initialProduct?.featured));
  const [isNew, setIsNew] = useState(Boolean(initialProduct?.isNew));
  const [newUntilLocal, setNewUntilLocal] = useState(
    timestampToParisDatetimeLocal(initialProduct?.newUntilAt)
  );
  const [tagColor, setTagColor] = useState<HomeTagColor>(initialProduct?.tagColor || 'rose');

  // Variants
  const [variants, setVariants] = useState<ShopProductVariant[]>(
    Array.isArray(initialProduct?.variants) ? initialProduct!.variants : []
  );

  // SEO
  const [seo, setSeo] = useState<ShopProductSeo>(initialProduct?.seo || {});

  // UI feedback & dirty tracking
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);

  useEffect(() => {
    if (!slugManuallyEdited && name.trim()) {
      setSlug(slugifyProductName(name));
    }
  }, [name, slugManuallyEdited]);

  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
    if (saveFeedback) setSaveFeedback(null);
  };

  const basePriceCents = inputToCents(priceEur);
  const newUntilTs = parisDatetimeLocalToTimestamp(newUntilLocal);
  const isCurrentlyNew = isNew && (!newUntilTs || newUntilTs > Date.now());

  const handleToggleNouveaute = (checked: boolean) => {
    markDirty();
    setIsNew(checked);
    if (checked && promoActive && !newUntilTs) {
      // Mutual exclusivity only when Nouveauté has no end date
      setPromoActive(false);
    }
  };

  const handleTogglePromo = (checked: boolean) => {
    markDirty();
    if (checked && isCurrentlyNew && !newUntilTs) {
      setSaveFeedback({
        type: 'error',
        text: 'Règle boutique : un produit en Nouveauté ne peut pas être simultanément en promotion. Désactivez d’abord « Nouveauté » ou programmez une date de fin de nouveauté.',
      });
      return;
    }
    setPromoActive(checked);
  };

  const handleUploadMainImage = async (file?: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, { maxDimension: 1200, quality: 0.86 });
      markDirty();
      setImageUrl(dataUrl);
    } catch (e) {
      setSaveFeedback({ type: 'error', text: 'Impossible de charger cette image.' });
    }
  };

  const handleAddGalleryFile = async (file?: File | null) => {
    if (!file) return;
    if (galleryUrls.length >= 10) {
      setSaveFeedback({ type: 'error', text: 'Maximum 10 photos complémentaires par produit.' });
      return;
    }
    try {
      const dataUrl = await compressImageFileToDataUrl(file, { maxDimension: 1100, quality: 0.85 });
      markDirty();
      setGalleryUrls((prev) => [...prev, dataUrl]);
      setGalleryAlts((prev) => [...prev, `${name || 'Création'} vue ${prev.length + 2}`]);
    } catch (e) {
      setSaveFeedback({ type: 'error', text: 'Impossible de charger la photo galerie.' });
    }
  };

  const handleMoveGallery = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= galleryUrls.length) return;
    markDirty();
    const nextUrls = [...galleryUrls];
    const nextAlts = [...galleryAlts];
    while (nextAlts.length < nextUrls.length) nextAlts.push('');
    [nextUrls[index], nextUrls[target]] = [nextUrls[target], nextUrls[index]];
    [nextAlts[index], nextAlts[target]] = [nextAlts[target], nextAlts[index]];
    setGalleryUrls(nextUrls);
    setGalleryAlts(nextAlts);
  };

  const handleRemoveGallery = (index: number) => {
    markDirty();
    setGalleryUrls((prev) => prev.filter((_, i) => i !== index));
    setGalleryAlts((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaveFeedback(null);

    if (!name.trim()) {
      setSaveFeedback({ type: 'error', text: 'Le nom du produit est obligatoire.' });
      return;
    }
    if (basePriceCents <= 0 && variants.length === 0) {
      setSaveFeedback({ type: 'error', text: 'Indiquez un prix normal strictement positif (en €).' });
      return;
    }

    const promoStartsAt = parisDatetimeLocalToTimestamp(promoStartsLocal);
    const promoEndsAt = parisDatetimeLocalToTimestamp(promoEndsLocal);
    if (promoActive && promoStartsAt && promoEndsAt && promoEndsAt <= promoStartsAt) {
      setSaveFeedback({
        type: 'error',
        text: 'La date de fin de promotion doit être postérieure à la date de début.',
      });
      return;
    }
    if (promoActive && isNew) {
      if (!newUntilTs) {
        setSaveFeedback({
          type: 'error',
          text: 'Règle boutique : programmez une date de fin de « Nouveauté » ou désactivez « Nouveauté » pour activer cette promotion.',
        });
        return;
      }
      if (!promoStartsAt || promoStartsAt < newUntilTs) {
        setSaveFeedback({
          type: 'error',
          text: 'La date de début de promotion doit être postérieure ou égale à la date de fin de « Nouveauté ».',
        });
        return;
      }
    }

    const now = Date.now();
    const finalSlug = slugifyProductName(slug || name);
    const prevSlugs = Array.isArray(initialProduct?.previousSlugs)
      ? [...initialProduct!.previousSlugs]
      : [];
    if (initialProduct?.slug && initialProduct.slug !== finalSlug && !prevSlugs.includes(initialProduct.slug)) {
      prevSlugs.push(initialProduct.slug);
    }

    const computedStock =
      variants.length > 0
        ? variants.reduce((sum, v) => sum + Math.max(0, Number(v.stock || 0)), 0)
        : Math.max(0, parseInt(stock, 10) || 0);

    // 30-day price history recording (directive européenne L.112-1-1)
    const oldHistory: ShopPriceHistoryEntry[] = Array.isArray(initialProduct?.priceHistory)
      ? [...initialProduct!.priceHistory]
      : [];
    const previewTemp: ShopProduct = {
      id: initialProduct?.id || `prod_${now}`,
      slug: finalSlug,
      ...(sku.trim() ? { sku: sku.trim() } : {}),
      name: name.trim(),
      ...(shortDescription.trim() ? { shortDescription: shortDescription.trim() } : {}),
      description: sanitizeRichHtml(descriptionHtml),
      category,
      ...(collectionName.trim() ? { collectionName: collectionName.trim() } : {}),
      subCategory: undefined,
      isNew: isCurrentlyNew && !promoActive,
      ...(isNew && newUntilTs ? { newUntilAt: newUntilTs } : {}),
      featured,
      status,
      priceCents: basePriceCents > 0 ? basePriceCents : (variants[0]?.priceCents || 0),
      promoActive: promoActive && !isCurrentlyNew,
      promoMode,
      ...(promoMode === 'fixed_price' && inputToCents(promoPriceEur) > 0
        ? { promoPriceCents: inputToCents(promoPriceEur) }
        : {}),
      ...(promoMode === 'percent' && Number(promoPercent) > 0
        ? { promoPercent: Math.min(90, Math.max(1, Number(promoPercent))) }
        : {}),
      ...(promoStartsAt ? { promoStartsAt } : {}),
      ...(promoEndsAt ? { promoEndsAt } : {}),
      tagColor,
      ...(badgeLabel.trim() ? { badgeLabel: badgeLabel.trim() } : {}),
      imageUrl: imageUrl.trim(),
      ...(mainImageAlt.trim() ? { mainImageAlt: mainImageAlt.trim() } : {}),
      galleryUrls: galleryUrls.map((u) => u.trim()).filter(Boolean),
      galleryAlts: galleryUrls.map((_, idx) => (galleryAlts[idx] || '').trim()),
      weightGrams: Math.max(0, parseInt(weightGrams, 10) || 0),
      stock: computedStock,
      lowStockThreshold: Math.max(0, parseInt(lowStockThreshold, 10) || 3),
      variants: variants.map((v) => ({
        ...v,
        label: v.label.trim() || 'Standard',
        stock: Math.max(0, Number(v.stock || 0)),
      })),
      seo,
      ...(prevSlugs.length > 0 ? { previousSlugs: prevSlugs } : {}),
      ...(initialProduct?.sumupSourceUrl ? { sumupSourceUrl: initialProduct.sumupSourceUrl } : {}),
      createdAt: initialProduct?.createdAt || now,
      updatedAt: now,
    };

    const resolvedNow = resolveEffectiveProductPricing(previewTemp, undefined, [], now);
    const trimmedHistory = oldHistory.filter((h) => now - (h.changedAt || h.recordedAt || 0) <= 35 * 86400000);
    const lastEntry = trimmedHistory[trimmedHistory.length - 1];
    if (!lastEntry || lastEntry.priceCents !== resolvedNow.effectivePriceCents) {
      trimmedHistory.push({
        id: `ph_${now}`,
        priceCents: resolvedNow.effectivePriceCents,
        source: 'manual',
        changedAt: now,
        recordedAt: now,
      });
    }
    previewTemp.priceHistory = trimmedHistory.slice(-30);

    setSaving(true);
    try {
      await onSave(previewTemp);
      setIsDirty(false);
      setSaveFeedback({
        type: 'success',
        text: isEditing
          ? `Modifications enregistrées pour « ${previewTemp.name} ».`
          : `Produit « ${previewTemp.name} » créé et publié !`,
      });
    } catch (err: any) {
      setSaveFeedback({
        type: 'error',
        text: err?.message || 'Erreur lors de la sauvegarde du produit.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Sticky Action Bar — Full Width Sub-page Header */}
      <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 sticky top-14 z-30 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (isDirty) setShowUnsavedModal(true);
              else onCancel();
            }}
            className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Retour au catalogue</span>
          </button>
          <div className="min-w-0">
            <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#6E3B63] truncate">
              {isEditing ? `Modifier : ${name || initialProduct?.name}` : 'Nouveau produit boutique'}
            </h2>
            {isDirty && (
              <p className="text-[11px] font-semibold text-amber-700">
                Modifications non enregistrées
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit()}
            className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-2 shadow-sm"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Enregistrement…' : 'Enregistrer la fiche produit'}</span>
          </button>
        </div>
      </div>

      {/* Save Feedback Banner */}
      {saveFeedback && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center gap-2.5 ${
            saveFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-rose-50 border-rose-300 text-[#C83E4D]'
          }`}
        >
          {saveFeedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          <span>{saveFeedback.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* SECTION 1: INFORMATIONS GÉNÉRALES & ÉDITEUR RICHE */}
        <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-5 shadow-2xs">
          <h3 className="font-editorial text-lg font-bold text-[#1E1B18] border-b border-[#E5DDD0] pb-2">
            1. Informations générales &amp; Description enrichie
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="md:col-span-2 block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Nom du produit *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  markDirty();
                  setName(e.target.value);
                }}
                placeholder="Ex : Planche de stickers Automne à Valbrume"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm select-text"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Référence (SKU)</span>
              <input
                type="text"
                value={sku}
                onChange={(e) => {
                  markDirty();
                  setSku(e.target.value);
                }}
                placeholder="SK-STK-042"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm font-postal-mono select-text"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Collection / Catégorie *</span>
              <select
                value={category}
                onChange={(e) => {
                  markDirty();
                  setCategory(e.target.value as ShopCollectionCategory);
                }}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm"
              >
                {Object.entries(SHOP_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Sous-libellé / Badge</span>
              <input
                type="text"
                value={badgeLabel}
                onChange={(e) => {
                  markDirty();
                  setBadgeLabel(e.target.value);
                }}
                placeholder="Ex : Édition limitée Hiver"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Couleur d’étiquette prix</span>
              <select
                value={tagColor}
                onChange={(e) => {
                  markDirty();
                  setTagColor(e.target.value as HomeTagColor);
                }}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm"
              >
                <option value="rose">Rose Framboise (Sticky)</option>
                <option value="emerald">Vert Sapin</option>
                <option value="teal">Turquoise Doux</option>
                <option value="amber">Doré Kraft</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">
                Collection (boutique, promos, fil d’Ariane &amp; SEO)
              </span>
              <input
                type="text"
                value={collectionName}
                onChange={(e) => {
                  markDirty();
                  setCollectionName(e.target.value);
                }}
                placeholder="Ex : Automne 2026"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#1E1B18]">
              Résumé court (affiché dans la grille catalogue)
            </span>
            <input
              type="text"
              maxLength={240}
              value={shortDescription}
              onChange={(e) => {
                markDirty();
                setShortDescription(e.target.value);
              }}
              placeholder="Format A6 vinyle mat résistant à l’eau, 14 autocollants prédécoupés..."
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm select-text"
            />
          </label>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#1E1B18]">
              Description complète (éditeur enrichi sécurisé)
            </span>
            <ShopRichTextEditor
              value={descriptionHtml}
              onChange={(nextHtml) => {
                markDirty();
                setDescriptionHtml(nextHtml);
              }}
              placeholder="Présentez les dimensions, matières, usages et conseils d’entretien..."
            />
          </div>
        </section>

        {/* SECTION 2: IMAGES & TEXTES ALT SEO */}
        <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-5 shadow-2xs">
          <h3 className="font-editorial text-lg font-bold text-[#1E1B18] border-b border-[#E5DDD0] pb-2">
            2. Photos &amp; Textes alternatifs SEO
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-3">
              <div className="aspect-square rounded-2xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] flex items-center justify-center">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={mainImageAlt || name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Package className="w-10 h-10 text-[#C83E4D]/50" />
                )}
              </div>
            </div>
            <div className="md:col-span-9 space-y-3">
              <div className="flex flex-wrap gap-2 items-center">
                <label className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-[#C83E4D]" />
                  <span>Téléverser photo principale</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadMainImage(e.target.files?.[0])}
                  />
                </label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => {
                    markDirty();
                    setImageUrl(e.target.value);
                  }}
                  placeholder="Ou coller l’URL de l’image principale..."
                  className="flex-1 min-w-[220px] px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">
                  Texte alternatif SEO (attribut Alt image principale)
                </span>
                <input
                  type="text"
                  value={mainImageAlt}
                  onChange={(e) => {
                    markDirty();
                    setMainImageAlt(e.target.value);
                  }}
                  placeholder={`Ex : ${name || 'Sticker Sticky & Kawaii'} posé sur carnet`}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </label>

              {/* Multi-images Gallery */}
              <div className="pt-2 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#1E1B18]">
                    Galerie complémentaire ({galleryUrls.length}/10)
                  </span>
                  <label className="px-3 py-1.5 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5 text-[#C83E4D]" />
                    <span>Ajouter photo galerie</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleAddGalleryFile(e.target.files?.[0])}
                    />
                  </label>
                </div>

                {galleryUrls.map((gUrl, idx) => (
                  <div
                    key={`${idx}-${gUrl.slice(0, 24)}`}
                    className="p-2.5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl flex flex-wrap items-center gap-2.5"
                  >
                    <img
                      src={gUrl}
                      alt={galleryAlts[idx] || `Vue ${idx + 2}`}
                      className="w-12 h-12 rounded-lg object-cover border border-[#D6CEC2] shrink-0"
                    />
                    <div className="flex-1 min-w-[200px] space-y-1">
                      <input
                        type="url"
                        value={gUrl}
                        onChange={(e) => {
                          markDirty();
                          const next = [...galleryUrls];
                          next[idx] = e.target.value;
                          setGalleryUrls(next);
                        }}
                        placeholder="URL image"
                        className="w-full px-2.5 py-1 bg-white border border-[#D6CEC2] rounded-lg text-[11px]"
                      />
                      <input
                        type="text"
                        value={galleryAlts[idx] || ''}
                        onChange={(e) => {
                          markDirty();
                          const next = [...galleryAlts];
                          next[idx] = e.target.value;
                          setGalleryAlts(next);
                        }}
                        placeholder="Alt SEO de cette photo"
                        className="w-full px-2.5 py-1 bg-white border border-[#D6CEC2] rounded-lg text-[11px]"
                      />
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveGallery(idx, -1)}
                        className="p-1.5 bg-white border border-[#D6CEC2] rounded-lg disabled:opacity-40 cursor-pointer"
                        title="Monter"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === galleryUrls.length - 1}
                        onClick={() => handleMoveGallery(idx, 1)}
                        className="p-1.5 bg-white border border-[#D6CEC2] rounded-lg disabled:opacity-40 cursor-pointer"
                        title="Descendre"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveGallery(idx)}
                        className="p-1.5 bg-white border border-rose-200 text-[#C83E4D] rounded-lg cursor-pointer"
                        title="Retirer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: TARIFICATION & PROMOTIONS PROGRAMMÉES */}
        <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-5 shadow-2xs">
          <h3 className="font-editorial text-lg font-bold text-[#1E1B18] border-b border-[#E5DDD0] pb-2 inline-flex items-center gap-2 w-full">
            <Tag className="w-4 h-4 text-[#C83E4D]" />
            <span>3. Tarification, Promotions programmées &amp; Historique 30 jours</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Prix normal TTC (€) *</span>
              <input
                type="text"
                value={priceEur}
                onChange={(e) => {
                  markDirty();
                  setPriceEur(e.target.value);
                }}
                placeholder="4,50"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm font-bold tabular-nums select-text"
              />
            </label>

            <label className="flex items-center gap-2.5 p-3 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={promoActive}
                onChange={(e) => handleTogglePromo(e.target.checked)}
                className="rounded border-[#D6CEC2] text-[#C83E4D]"
              />
              <div>
                <span className="block text-xs font-bold text-[#1E1B18]">Activer une promotion produit</span>
                <span className="block text-[11px] text-[#5C534A]">
                  {isCurrentlyNew && !newUntilTs
                    ? 'Désactivée car « Nouveauté » est actif'
                    : isCurrentlyNew
                    ? 'Programmable après la fin de « Nouveauté »'
                    : 'Immédiate ou programmée'}
                </span>
              </div>
            </label>

            {promoActive && (
              <button
                type="button"
                onClick={() => {
                  markDirty();
                  setPromoActive(false);
                }}
                className="px-4 py-2.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[#C83E4D] text-xs font-bold rounded-xl cursor-pointer"
              >
                Annuler la promo maintenant
              </button>
            )}
          </div>

          {promoActive && (
            <div className="p-4 bg-[#FFF9F6] border border-[#EBDAD3] rounded-2xl grid grid-cols-1 md:grid-cols-4 gap-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Mode de remise</span>
                <select
                  value={promoMode}
                  onChange={(e) => {
                    markDirty();
                    setPromoMode(e.target.value as 'fixed_price' | 'percent');
                  }}
                  className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs"
                >
                  <option value="percent">Pourcentage (−%)</option>
                  <option value="fixed_price">Prix promo direct (€)</option>
                </select>
              </label>

              {promoMode === 'percent' ? (
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1B18]">Réduction (%)</span>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={promoPercent}
                    onChange={(e) => {
                      markDirty();
                      setPromoPercent(e.target.value);
                    }}
                    className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs tabular-nums"
                  />
                </label>
              ) : (
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1B18]">Prix promo (€)</span>
                  <input
                    type="text"
                    value={promoPriceEur}
                    onChange={(e) => {
                      markDirty();
                      setPromoPriceEur(e.target.value);
                    }}
                    placeholder="3,50"
                    className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs tabular-nums"
                  />
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Début promo (Paris, optionnel)</span>
                <input
                  type="datetime-local"
                  value={promoStartsLocal}
                  onChange={(e) => {
                    markDirty();
                    setPromoStartsLocal(e.target.value);
                  }}
                  className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Fin promo (Paris, optionnel)</span>
                <input
                  type="datetime-local"
                  value={promoEndsLocal}
                  onChange={(e) => {
                    markDirty();
                    setPromoEndsLocal(e.target.value);
                  }}
                  className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs"
                />
              </label>
            </div>
          )}

          {Array.isArray(initialProduct?.priceHistory) && initialProduct!.priceHistory!.length > 0 && (
            <div className="p-3 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl text-[11px] text-[#5C534A] space-y-1">
              <p className="font-bold text-[#1E1B18]">Historique des prix (référence légale 30 jours) :</p>
              <div className="flex flex-wrap gap-2">
                {initialProduct!.priceHistory!.slice(-6).map((h, i) => (
                  <span key={i} className="px-2 py-0.5 bg-white border border-[#E5DDD0] rounded-md tabular-nums">
                    {new Date(h.recordedAt).toLocaleDateString('fr-FR')} : {formatPriceCents(h.priceCents, currency)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* SECTION 4: DÉCLINAISONS AVANCÉES */}
        <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DDD0] pb-2">
            <div>
              <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                4. Déclinaisons / Variantes ({variants.length})
              </h3>
              <p className="text-xs text-[#5C534A]">
                Chaque déclinaison peut avoir son propre prix, prix promo, stock, poids (g), SKU et image.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                markDirty();
                setVariants((prev) => [
                  ...prev,
                  {
                    id: `var_${Date.now()}_${prev.length}`,
                    label: '',
                    priceCents: basePriceCents || undefined,
                    stock: 5,
                    weightGrams: parseInt(weightGrams, 10) || 40,
                  },
                ]);
              }}
              className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 text-[#C83E4D]" />
              <span>Ajouter une déclinaison</span>
            </button>
          </div>

          {variants.length > 0 && (
            <div className="space-y-3">
              {variants.map((v, vIdx) => (
                <div
                  key={v.id}
                  className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 items-end text-xs"
                >
                  <label className="col-span-2 block space-y-1">
                    <span className="font-semibold">Libellé option *</span>
                    <input
                      type="text"
                      value={v.label}
                      onChange={(e) => {
                        markDirty();
                        setVariants((prev) =>
                          prev.map((x, i) => (i === vIdx ? { ...x, label: e.target.value } : x))
                        );
                      }}
                      placeholder="Holographique / A5"
                      className="w-full px-2.5 py-1.5 bg-white border border-[#D6CEC2] rounded-lg"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold">Prix (€)</span>
                    <input
                      type="text"
                      value={centsToInput(v.priceCents)}
                      onChange={(e) => {
                        markDirty();
                        const c = inputToCents(e.target.value);
                        setVariants((prev) =>
                          prev.map((x, i) => (i === vIdx ? { ...x, priceCents: c || undefined } : x))
                        );
                      }}
                      placeholder={priceEur || 'Base'}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#D6CEC2] rounded-lg tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold">Promo (€)</span>
                    <input
                      type="text"
                      value={centsToInput(v.promoPriceCents)}
                      onChange={(e) => {
                        markDirty();
                        const c = inputToCents(e.target.value);
                        setVariants((prev) =>
                          prev.map((x, i) =>
                            i === vIdx
                              ? { ...x, promoPriceCents: c || undefined, promoActive: c > 0 }
                              : x
                          )
                        );
                      }}
                      placeholder="Optionnel"
                      className="w-full px-2.5 py-1.5 bg-white border border-[#D6CEC2] rounded-lg tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold">Stock *</span>
                    <input
                      type="number"
                      min={0}
                      value={v.stock}
                      onChange={(e) => {
                        markDirty();
                        setVariants((prev) =>
                          prev.map((x, i) =>
                            i === vIdx ? { ...x, stock: Math.max(0, parseInt(e.target.value, 10) || 0) } : x
                          )
                        );
                      }}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#D6CEC2] rounded-lg tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold">Poids (g)</span>
                    <input
                      type="number"
                      min={0}
                      value={v.weightGrams ?? ''}
                      onChange={(e) => {
                        markDirty();
                        const w = parseInt(e.target.value, 10);
                        setVariants((prev) =>
                          prev.map((x, i) => (i === vIdx ? { ...x, weightGrams: Number.isFinite(w) ? w : undefined } : x))
                        );
                      }}
                      placeholder={weightGrams || '40'}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#D6CEC2] rounded-lg tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold">SKU</span>
                    <input
                      type="text"
                      value={v.sku || ''}
                      onChange={(e) => {
                        markDirty();
                        setVariants((prev) =>
                          prev.map((x, i) => (i === vIdx ? { ...x, sku: e.target.value } : x))
                        );
                      }}
                      placeholder="SKU-V"
                      className="w-full px-2.5 py-1.5 bg-white border border-[#D6CEC2] rounded-lg font-postal-mono"
                    />
                  </label>
                  <div className="flex items-center justify-end gap-1.5">
                    <label
                      className="p-2 bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-lg cursor-pointer"
                      title="Image variante"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#532989]" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const url = await compressImageFileToDataUrl(f, { maxDimension: 900, quality: 0.85 });
                          markDirty();
                          setVariants((prev) =>
                            prev.map((x, i) => (i === vIdx ? { ...x, imageUrl: url } : x))
                          );
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        markDirty();
                        setVariants((prev) => prev.filter((_, i) => i !== vIdx));
                      }}
                      className="p-2 bg-white border border-rose-200 text-[#C83E4D] rounded-lg cursor-pointer"
                      title="Supprimer déclinaison"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 5: STOCK, LIVRAISON, VISIBILITÉ & NOUVEAUTÉ */}
        <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
          <h3 className="font-editorial text-lg font-bold text-[#1E1B18] border-b border-[#E5DDD0] pb-2">
            5. Stock, Expédition, Visibilité &amp; Statut Nouveauté
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">
                {variants.length > 0 ? 'Stock total (calculé)' : 'Stock disponible *'}
              </span>
              <input
                type="number"
                min={0}
                disabled={variants.length > 0}
                value={
                  variants.length > 0
                    ? variants.reduce((s, v) => s + Math.max(0, Number(v.stock || 0)), 0)
                    : stock
                }
                onChange={(e) => {
                  markDirty();
                  setStock(e.target.value);
                }}
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums disabled:opacity-60"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Seuil alerte stock bas</span>
              <input
                type="number"
                min={0}
                value={lowStockThreshold}
                onChange={(e) => {
                  markDirty();
                  setLowStockThreshold(e.target.value);
                }}
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Poids unitaire de base (g)</span>
              <input
                type="number"
                min={0}
                value={weightGrams}
                onChange={(e) => {
                  markDirty();
                  setWeightGrams(e.target.value);
                }}
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Statut de publication</span>
              <select
                value={status}
                onChange={(e) => {
                  markDirty();
                  setStatus(e.target.value as 'active' | 'draft' | 'archived');
                }}
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm"
              >
                <option value="active">Publié en boutique</option>
                <option value="draft">Brouillon (caché)</option>
                <option value="archived">Archivé</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 items-center">
            <label className="flex items-center gap-2.5 p-3 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => {
                  markDirty();
                  setFeatured(e.target.checked);
                }}
                className="rounded border-[#D6CEC2] text-[#C83E4D]"
              />
              <span>Mettre en avant en haut du catalogue</span>
            </label>

            <label className="flex items-center gap-2.5 p-3 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={isNew}
                onChange={(e) => handleToggleNouveaute(e.target.checked)}
                className="rounded border-[#D6CEC2] text-[#21463A]"
              />
              <span className="inline-flex items-center gap-1 text-[#21463A]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Afficher le bandeau « Nouveauté »</span>
              </span>
            </label>

            {isNew && (
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-[#5C534A]">
                  Fin automatique de Nouveauté (Paris, optionnel)
                </span>
                <input
                  type="datetime-local"
                  value={newUntilLocal}
                  onChange={(e) => {
                    markDirty();
                    setNewUntilLocal(e.target.value);
                  }}
                  className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
                />
              </label>
            )}
          </div>
        </section>

        {/* SECTION 6: ASSISTANT SEO INTÉGRÉ */}
        <ShopBVSeoPanel
          productName={name}
          slug={slug}
          category={category}
          collectionName={collectionName}
          previousSlugs={initialProduct?.previousSlugs}
          shortDescription={shortDescription}
          descriptionHtml={descriptionHtml}
          mainImageAlt={mainImageAlt}
          galleryUrlsCount={galleryUrls.length}
          galleryAlts={galleryAlts}
          seo={seo}
          priceCents={basePriceCents}
          inStock={
            (variants.length > 0
              ? variants.reduce((s, v) => s + Math.max(0, Number(v.stock || 0)), 0)
              : parseInt(stock, 10) || 0) > 0
          }
          onChangeSeo={(next) => {
            markDirty();
            setSeo(next);
          }}
          onChangeSlug={(nextSlug) => {
            markDirty();
            setSlugManuallyEdited(true);
            setSlug(slugifyProductName(nextSlug));
          }}
        />
      </form>

      {/* Unsaved Changes Modal */}
      {showUnsavedModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E5DDD0] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
              Modifications non enregistrées
            </h3>
            <p className="text-xs text-[#5C534A] leading-relaxed">
              Vous avez modifié cette fiche produit sans l’enregistrer. Voulez-vous enregistrer avant de quitter ou annuler vos changements ?
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowUnsavedModal(false);
                  onCancel();
                }}
                className="px-4 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[#C83E4D] text-xs font-bold rounded-full cursor-pointer"
              >
                Quitter sans sauvegarder
              </button>
              <button
                type="button"
                onClick={() => setShowUnsavedModal(false)}
                className="px-4 py-2 bg-[#FAF7F2] border border-[#D6CEC2] text-xs font-semibold rounded-full cursor-pointer"
              >
                Continuer l’édition
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowUnsavedModal(false);
                  await handleSubmit();
                  onCancel();
                }}
                className="px-4 py-2 bg-[#21463A] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Enregistrer &amp; Quitter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
