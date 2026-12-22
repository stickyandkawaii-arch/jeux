import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Link2,
  Package,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  ShopProduct,
  ShopProductFormatDef,
  ShopProductPromotion,
  ShopProductVariant,
} from '../../../types';
import {
  SHOP_CATEGORY_LABELS,
  formatPriceCents,
  isShopProductVisible,
} from '../../../data/defaultShopSettings';
import { compressImageFileToDataUrl } from '../../../utils/imageUpload';
import {
  ShopProductVariantMode,
  buildCatalogProductMap,
  defaultPluralForFormat,
  generateAutoVariantSku,
  getBidirectionalFormatOptionsForProduct,
  getSelectableCatalogIllustrations,
  resolveVariantDisplayLabel,
  resolveVariantImageUrl,
  resolveVariantOriginImageUrl,
} from '../../../utils/illustrationVariants';

interface IllustrationVariantsManagerProps {
  productId?: string;
  currentProduct?: ShopProduct | null;
  variantMode: ShopProductVariantMode;
  variants: ShopProductVariant[];
  allProducts: ShopProduct[];
  registeredFormats?: ShopProductFormatDef[];
  defaultPriceCents: number;
  defaultWeightGrams: number;
  currency?: string;
  formatSingular?: string;
  formatPlural?: string;
  formatSkuPrefix?: string;
  onChangeVariantMode: (mode: ShopProductVariantMode) => void;
  onChangeVariants: (nextVariants: ShopProductVariant[]) => void;
  onChangeFormatMeta?: (meta: {
    formatSingular?: string;
    formatPlural?: string;
    formatSkuPrefix?: string;
  }) => void;
  onOpenLinkedProduct?: (productId: string) => void;
  compact?: boolean;
}

function normalizeSearchText(val?: string | null): string {
  return String(val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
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

const EuroPriceInput: React.FC<{
  cents: number;
  onChangeCents: (nextCents: number) => void;
  className?: string;
}> = ({ cents, onChangeCents, className }) => {
  const [text, setText] = useState(() => (cents / 100).toFixed(2).replace('.', ','));

  useEffect(() => {
    const currentParsed = parseFloat(text.replace(',', '.').replace(/[^\d.]/g, ''));
    const currentCents = Number.isFinite(currentParsed) ? Math.round(currentParsed * 100) : 0;
    if (currentCents !== cents) {
      setText((cents / 100).toFixed(2).replace('.', ','));
    }
  }, [cents]);

  return (
    <input
      type="text"
      inputMode="decimal"
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        const parsed = parseFloat(raw.replace(',', '.').replace(/[^\d.]/g, ''));
        if (Number.isFinite(parsed) && parsed >= 0) {
          onChangeCents(Math.round(parsed * 100));
        }
      }}
      className={className}
    />
  );
};

const VariantPromoEditor: React.FC<{
  promotion?: ShopProductPromotion;
  basePriceCents: number;
  onChange: (next?: ShopProductPromotion) => void;
}> = ({ promotion, basePriceCents, onChange }) => {
  const isActive = Boolean(promotion?.active);
  const promoType = promotion?.type || 'percent';
  const [valStr, setValStr] = useState<string>(() => {
    if (!promotion) return '10';
    return promotion.type === 'percent'
      ? String(promotion.value || 10)
      : ((promotion.value || basePriceCents) / 100).toFixed(2).replace('.', ',');
  });

  useEffect(() => {
    if (!promotion) {
      setValStr('10');
      return;
    }
    const nextExpected =
      promotion.type === 'percent'
        ? String(promotion.value || 0)
        : ((promotion.value || 0) / 100).toFixed(2).replace('.', ',');
    const parsed = parseFloat(valStr.replace(',', '.').replace(/[^\d.]/g, '')) || 0;
    const currentNumeric = promotion.type === 'percent' ? Math.round(parsed) : Math.round(parsed * 100);
    if (currentNumeric !== promotion.value) {
      setValStr(nextExpected);
    }
  }, [promotion?.type, promotion?.value]);

  const handleToggle = (checked: boolean) => {
    if (!checked) {
      onChange(undefined);
      return;
    }
    onChange({
      active: true,
      type: promoType,
      value:
        promoType === 'percent'
          ? promotion?.value || 10
          : promotion?.value || Math.max(50, Math.round(basePriceCents * 0.85)),
      startAt: promotion?.startAt,
      endAt: promotion?.endAt,
    });
  };

  return (
    <div className="p-2.5 rounded-xl bg-white border border-[#E5DDD0] space-y-2">
      <label className="inline-flex items-center gap-2 text-[11px] font-bold text-[#1E1B18] cursor-pointer">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => handleToggle(e.target.checked)}
          className="w-3.5 h-3.5 accent-[#C83E4D]"
        />
        <Tag className="w-3 h-3 text-[#C83E4D]" />
        <span>Promotion individuelle sur cette variante</span>
      </label>

      {isActive && promotion && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
          <label className="block space-y-0.5">
            <span className="text-[10px] font-bold text-[#5C534A]">Type de remise</span>
            <select
              value={promotion.type}
              onChange={(e) => {
                const nextType = e.target.value as 'percent' | 'fixed_price';
                const nextVal =
                  nextType === 'percent'
                    ? 10
                    : Math.max(50, Math.round(basePriceCents * 0.85));
                setValStr(
                  nextType === 'percent'
                    ? '10'
                    : (nextVal / 100).toFixed(2).replace('.', ',')
                );
                onChange({ ...promotion, type: nextType, value: nextVal });
              }}
              className="w-full px-2 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
            >
              <option value="percent">Pourcentage (%)</option>
              <option value="fixed_price">Prix promo (€)</option>
            </select>
          </label>

          <label className="block space-y-0.5">
            <span className="text-[10px] font-bold text-[#5C534A]">
              {promotion.type === 'percent' ? 'Remise (%)' : 'Prix promo (€)'}
            </span>
            <input
              type="text"
              inputMode="decimal"
              value={valStr}
              onChange={(e) => {
                const raw = e.target.value;
                setValStr(raw);
                const parsed = parseFloat(raw.replace(',', '.').replace(/[^\d.]/g, '')) || 0;
                onChange({
                  ...promotion,
                  value:
                    promotion.type === 'percent'
                      ? Math.min(90, Math.max(1, Math.round(parsed)))
                      : Math.max(1, Math.round(parsed * 100)),
                });
              }}
              className="w-full px-2 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] text-xs font-bold"
            />
          </label>

          <label className="block space-y-0.5">
            <span className="text-[10px] font-bold text-[#5C534A]">Début (optionnel)</span>
            <input
              type="datetime-local"
              value={toDatetimeLocalValue(promotion.startAt)}
              onChange={(e) =>
                onChange({ ...promotion, startAt: fromDatetimeLocalValue(e.target.value) })
              }
              className="w-full px-2 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] text-[11px]"
            />
          </label>

          <label className="block space-y-0.5">
            <span className="text-[10px] font-bold text-[#5C534A]">Fin (optionnel)</span>
            <input
              type="datetime-local"
              value={toDatetimeLocalValue(promotion.endAt)}
              onChange={(e) =>
                onChange({ ...promotion, endAt: fromDatetimeLocalValue(e.target.value) })
              }
              className="w-full px-2 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] text-[11px]"
            />
          </label>
        </div>
      )}
    </div>
  );
};

export const IllustrationVariantsManager: React.FC<IllustrationVariantsManagerProps> = ({
  productId,
  currentProduct,
  variantMode,
  variants,
  allProducts,
  registeredFormats = [],
  defaultPriceCents,
  defaultWeightGrams,
  currency = 'EUR',
  formatSingular = '',
  formatPlural = '',
  formatSkuPrefix = '',
  onChangeVariantMode,
  onChangeVariants,
  onChangeFormatMeta,
  onOpenLinkedProduct,
  compact = false,
}) => {
  const [pickerOpen, setPickerOpen] = useState<boolean>(() => variants.length === 0);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerCategoryFilter, setPickerCategoryFilter] = useState<string>('all');
  const [pendingSelectIds, setPendingSelectIds] = useState<Set<string>>(new Set());

  const [associatingVariantId, setAssociatingVariantId] = useState<string | null>(null);
  const [assocSearch, setAssocSearch] = useState('');
  const [expandedVariantIds, setExpandedVariantIds] = useState<Set<string>>(new Set());
  const [uploadingVariantId, setUploadingVariantId] = useState<string | null>(null);
  const [pluralManuallyEdited, setPluralManuallyEdited] = useState<boolean>(() =>
    Boolean((formatPlural || '').trim())
  );

  const catalogMap = useMemo(() => buildCatalogProductMap(allProducts), [allProducts]);

  const bidirectionalLinks = useMemo(() => {
    if (variantMode !== 'format' || !currentProduct) return [];
    return getBidirectionalFormatOptionsForProduct(
      currentProduct,
      allProducts,
      { productFormats: registeredFormats },
      { includeUnpublished: true }
    ).filter((opt) => opt.isBidirectionalLink);
  }, [variantMode, currentProduct, allProducts, registeredFormats]);

  const selectableIllustrations = useMemo(
    () => getSelectableCatalogIllustrations(allProducts, productId),
    [allProducts, productId]
  );

  const linkedIllustrationIds = useMemo(() => {
    const set = new Set<string>();
    variants.forEach((v) => {
      if (v.linkedProductId) set.add(v.linkedProductId);
    });
    return set;
  }, [variants]);

  const filteredPickerIllustrations = useMemo(() => {
    const q = normalizeSearchText(pickerSearch);
    return selectableIllustrations.filter((ill) => {
      if (pickerCategoryFilter !== 'all' && ill.category !== pickerCategoryFilter) {
        return false;
      }
      if (!q) return true;
      const hay = normalizeSearchText(
        `${ill.name || ''} ${ill.collectionName || ''} ${ill.subCategory || ''} ${ill.sku || ''}`
      );
      return hay.includes(q);
    });
  }, [selectableIllustrations, pickerSearch, pickerCategoryFilter]);

  const unlinkedVariantsCount = useMemo(
    () => (variantMode === 'illustration' ? variants.filter((v) => !v.linkedProductId).length : 0),
    [variantMode, variants]
  );

  const totalVariantsStock = useMemo(
    () => variants.reduce((sum, v) => sum + Math.max(0, Number(v.stock || 0)), 0),
    [variants]
  );

  const toggleExpanded = (id: string) => {
    setExpandedVariantIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const togglePendingSelect = (illId: string) => {
    if (linkedIllustrationIds.has(illId)) return;
    setPendingSelectIds((prev) => {
      const next = new Set(prev);
      if (next.has(illId)) next.delete(illId);
      else next.add(illId);
      return next;
    });
  };

  const handleAddSelectedIllustrations = () => {
    if (pendingSelectIds.size === 0) return;
    const now = Date.now();
    const toAdd: ShopProductVariant[] = [];
    let offset = 0;

    for (const ill of selectableIllustrations) {
      if (!pendingSelectIds.has(ill.id)) continue;
      if (linkedIllustrationIds.has(ill.id)) continue;
      offset += 1;
      const autoSku = formatSkuPrefix.trim()
        ? generateAutoVariantSku(formatSkuPrefix, ill, allProducts, [...variants, ...toAdd])
        : '';
      toAdd.push({
        id: `var_${now}_${offset}_${Math.random().toString(36).slice(2, 6)}`,
        linkedProductId: ill.id,
        label: (ill.name || '').trim() || `Illustration ${offset}`,
        priceCents: defaultPriceCents > 0 ? defaultPriceCents : 450,
        stock: 10,
        sku: autoSku,
        weightGrams: defaultWeightGrams > 0 ? defaultWeightGrams : 35,
      });
    }

    if (toAdd.length > 0) {
      onChangeVariants([...variants, ...toAdd]);
      setPendingSelectIds(new Set());
    }
  };

  const handleAssociateVariantToIllustration = (variantIndex: number, ill: ShopProduct) => {
    const targetVar = variants[variantIndex];
    if (!targetVar) return;
    // Duplicate guard: prevent associating to an illustration already used by another variant
    const alreadyUsedByOther = variants.some(
      (v, i) => i !== variantIndex && v.linkedProductId === ill.id
    );
    if (alreadyUsedByOther) return;

    const existingSku = (targetVar.sku || '').trim();
    const autoSku =
      !existingSku && formatSkuPrefix.trim()
        ? generateAutoVariantSku(formatSkuPrefix, ill, allProducts, variants, targetVar.id)
        : existingSku;

    const next = variants.map((item, i) =>
      i === variantIndex
        ? {
            ...item,
            linkedProductId: ill.id,
            label: (ill.name || '').trim() || item.label,
            sku: autoSku,
          }
        : item
    );
    onChangeVariants(next);
    setAssociatingVariantId(null);
    setAssocSearch('');
  };

  const missingSkuCount = useMemo(() => {
    if (variantMode !== 'illustration' || !formatSkuPrefix.trim()) return 0;
    return variants.filter((v) => v.linkedProductId && !(v.sku || '').trim()).length;
  }, [variantMode, formatSkuPrefix, variants]);

  const handleFillMissingSkus = () => {
    if (!formatSkuPrefix.trim()) return;
    const updated: ShopProductVariant[] = [];
    for (const v of variants) {
      if ((v.sku || '').trim() || !v.linkedProductId) {
        updated.push(v);
        continue;
      }
      const ill = catalogMap.get(v.linkedProductId);
      const generated = ill
        ? generateAutoVariantSku(formatSkuPrefix, ill, allProducts, [...variants, ...updated], v.id)
        : '';
      updated.push(generated ? { ...v, sku: generated } : v);
    }
    onChangeVariants(updated);
  };

  const handleAddFormatVariant = () => {
    const newVar: ShopProductVariant = {
      id: `var_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      label: `Format ${variants.length + 1}`,
      stock: 5,
      priceCents: defaultPriceCents > 0 ? defaultPriceCents : 450,
      weightGrams: defaultWeightGrams > 0 ? defaultWeightGrams : 35,
      sku: '',
    };
    onChangeVariants([...variants, newVar]);
  };

  const handleUploadVariantPhoto = async (
    variantIndex: number,
    variantId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVariantId(variantId);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 950, 0.84);
      const v = variants[variantIndex];
      const displayName = v
        ? resolveVariantDisplayLabel(v, null, catalogMap) || v.label
        : 'Variante';
      onChangeVariants(
        variants.map((item, i) =>
          i === variantIndex
            ? {
                ...item,
                imageUrl: dataUrl,
                imageAlt: item.imageAlt || displayName,
              }
            : item
        )
      );
    } finally {
      setUploadingVariantId(null);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. TYPE DE VARIANTES */}
      <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#1E1B18] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#6E3B63]" />
              <span>Type de variantes</span>
            </p>
            <p className="text-[11px] text-[#5C534A]">
              Choisis comment les déclinaisons de cette fiche sont gérées.
            </p>
          </div>
          {variants.length > 0 && (
            <span className="text-[11px] font-bold text-[#21463A] bg-white border border-[#D4E0DC] px-2.5 py-1 rounded-lg tabular-nums">
              {variants.length} variante{variants.length > 1 ? 's' : ''} · {totalVariantsStock} en stock
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onChangeVariantMode('format')}
            className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
              variantMode === 'format'
                ? 'bg-white border-[#21463A] shadow-2xs'
                : 'bg-white/60 border-[#E5DDD0] hover:border-[#D6CEC2]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1E1B18]">Par format (par défaut)</span>
              {variantMode === 'format' && (
                <span className="w-4 h-4 rounded-full bg-[#21463A] text-white inline-flex items-center justify-center">
                  <Check className="w-2.5 h-2.5" />
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#5C534A] mt-0.5 leading-snug">
              Une illustration déclinée en formats (autocollant, porte-clé, pin’s, marque-page…).
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              onChangeVariantMode('illustration');
              if (variants.length === 0) setPickerOpen(true);
            }}
            className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
              variantMode === 'illustration'
                ? 'bg-white border-[#6E3B63] shadow-2xs'
                : 'bg-white/60 border-[#E5DDD0] hover:border-[#D6CEC2]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1E1B18] inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#6E3B63]" />
                <span>Par illustration</span>
              </span>
              {variantMode === 'illustration' && (
                <span className="w-4 h-4 rounded-full bg-[#6E3B63] text-white inline-flex items-center justify-center">
                  <Check className="w-2.5 h-2.5" />
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#5C534A] mt-0.5 leading-snug">
              Un support (ex : tatouage temporaire) décliné parmi les illustrations de ton catalogue.
            </p>
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* MODE 1 : PAR FORMAT (CLASSIQUE)                                      */}
      {/* ==================================================================== */}
      {variantMode === 'format' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#1E1B18]">
                Déclinaisons (format, finition, couleur…)
              </p>
              <p className="text-[11px] text-[#7D746A]">
                Chaque déclinaison a son propre prix, stock, poids (g), SKU, photo et promotion optionnels.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddFormatVariant}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1E1B18] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ajouter une déclinaison</span>
            </button>
          </div>

          {variants.length === 0 ? (
            <div className="p-5 rounded-2xl bg-[#FAF7F2] border border-dashed border-[#D6CEC2] text-center text-xs text-[#5C534A]">
              Aucune déclinaison pour ce produit. Le stock et le prix principaux sont utilisés.
            </div>
          ) : (
            <div className="space-y-2.5">
              {variants.map((v, idx) => {
                const isExpanded = expandedVariantIds.has(v.id);
                return (
                  <div
                    key={v.id}
                    className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2.5"
                  >
                    <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end">
                      <label className="col-span-2 sm:col-span-4 block space-y-1">
                        <span className="text-[11px] font-bold">Nom déclinaison *</span>
                        <input
                          type="text"
                          value={v.label}
                          onChange={(e) =>
                            onChangeVariants(
                              variants.map((item, i) =>
                                i === idx ? { ...item, label: e.target.value } : item
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs"
                        />
                      </label>
                      <label className="sm:col-span-2 block space-y-1">
                        <span className="text-[11px] font-bold">Prix (€)</span>
                        <EuroPriceInput
                          cents={v.priceCents ?? defaultPriceCents}
                          onChangeCents={(nextCents) =>
                            onChangeVariants(
                              variants.map((item, i) =>
                                i === idx ? { ...item, priceCents: nextCents } : item
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs"
                        />
                      </label>
                      <label className="sm:col-span-2 block space-y-1">
                        <span className="text-[11px] font-bold">Stock</span>
                        <input
                          type="number"
                          min={0}
                          value={v.stock}
                          onChange={(e) =>
                            onChangeVariants(
                              variants.map((item, i) =>
                                i === idx
                                  ? { ...item, stock: Math.max(0, Number(e.target.value || 0)) }
                                  : item
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs font-bold"
                        />
                      </label>
                      <label className="sm:col-span-1 block space-y-1">
                        <span className="text-[11px] font-bold">Poids (g)</span>
                        <input
                          type="number"
                          min={1}
                          value={v.weightGrams ?? defaultWeightGrams ?? 35}
                          onChange={(e) =>
                            onChangeVariants(
                              variants.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      weightGrams: Math.max(1, Number(e.target.value || 35)),
                                    }
                                  : item
                              )
                            )
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs"
                        />
                      </label>
                      <label className="sm:col-span-2 block space-y-1">
                        <span className="text-[11px] font-bold">SKU</span>
                        <input
                          type="text"
                          value={v.sku || ''}
                          onChange={(e) =>
                            onChangeVariants(
                              variants.map((item, i) =>
                                i === idx ? { ...item, sku: e.target.value } : item
                              )
                            )
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs font-postal-mono"
                        />
                      </label>
                      <div className="col-span-2 sm:col-span-1 flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => toggleExpanded(v.id)}
                          title="Photo & promotion"
                          className="p-1.5 rounded-lg bg-white border border-[#D6CEC2] text-[#37322D] cursor-pointer"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onChangeVariants(variants.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 rounded-lg bg-white border border-rose-200 text-[#C83E4D] cursor-pointer"
                          title="Supprimer cette déclinaison"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pt-2 border-t border-[#E5DDD0] space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <div className="w-11 h-11 rounded-lg bg-white border border-[#E5DDD0] overflow-hidden shrink-0 flex items-center justify-center">
                            {v.imageUrl ? (
                              <img
                                src={v.imageUrl}
                                alt={v.label}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="w-4 h-4 text-[#8E8478]" />
                            )}
                          </div>
                          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[#D6CEC2] text-[11px] font-bold cursor-pointer">
                            <Upload className="w-3 h-3" />
                            <span>
                              {uploadingVariantId === v.id ? 'Import…' : 'Photo dédiée'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleUploadVariantPhoto(idx, v.id, e)}
                              className="hidden"
                            />
                          </label>
                          <input
                            type="text"
                            value={v.imageUrl || ''}
                            onChange={(e) =>
                              onChangeVariants(
                                variants.map((item, i) =>
                                  i === idx
                                    ? { ...item, imageUrl: e.target.value || undefined }
                                    : item
                                )
                              )
                            }
                            placeholder="Ou URL photo de la déclinaison"
                            className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs"
                          />
                          {v.imageUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                onChangeVariants(
                                  variants.map((item, i) =>
                                    i === idx ? { ...item, imageUrl: undefined } : item
                                  )
                                )
                              }
                              className="px-2 py-1 rounded-lg bg-white border border-rose-200 text-[11px] font-bold text-[#C83E4D] cursor-pointer"
                            >
                              Retirer
                            </button>
                          )}
                        </div>
                        <VariantPromoEditor
                          promotion={v.promotion}
                          basePriceCents={v.priceCents ?? defaultPriceCents}
                          onChange={(nextPromo) =>
                            onChangeVariants(
                              variants.map((item, i) =>
                                i === idx ? { ...item, promotion: nextPromo } : item
                              )
                            )
                          }
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Read-only Bidirectional Linked Formats (Single Source of Truth) */}
          {bidirectionalLinks.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-[#F4F9F6] border border-[#CFE2D9] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#21463A] flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Formats liés automatiquement (source unique)</span>
                  </p>
                  <p className="text-[11px] text-[#5C534A]">
                    Ces formats sont gérés depuis leur fiche « Par illustration ». Stock, prix, SKU et photos restent synchronisés sans doublon.
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                {bidirectionalLinks.map((opt) => {
                  const isVisible = isShopProductVisible(opt.sourceProduct);
                  const img = resolveVariantImageUrl(opt.variant, opt.sourceProduct, catalogMap);
                  const realStock = Math.max(0, Number(opt.variant.stock ?? 0));
                  const realPrice = opt.variant.priceCents ?? opt.sourceProduct.priceCents;
                  return (
                    <div
                      key={opt.optionId}
                      className="p-2.5 rounded-xl bg-white border border-[#D8E5DF] flex flex-wrap items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-[#FAF7F2] border border-[#E5DDD0] overflow-hidden shrink-0 flex items-center justify-center">
                          {img ? (
                            <img src={img} alt={opt.label} className="w-full h-full object-cover" />
                          ) : (
                            <Package className="w-4 h-4 text-[#8E8478]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-[#1E1B18]">{opt.label}</span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                isVisible
                                  ? 'bg-emerald-50 text-[#21463A] border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {isVisible ? 'Publié' : 'Masqué / Brouillon'}
                            </span>
                            {opt.variant.sku && (
                              <span className="text-[10px] font-postal-mono text-[#5C534A] bg-[#FAF7F2] px-1.5 py-0.5 rounded">
                                Réf. {opt.variant.sku}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#5C534A] truncate">
                            Source : {opt.sourceProduct.name} ·{' '}
                            <strong>{formatPriceCents(realPrice, currency)}</strong> · Stock :{' '}
                            <strong>{realStock}</strong>
                          </p>
                        </div>
                      </div>
                      {onOpenLinkedProduct && (
                        <button
                          type="button"
                          onClick={() => onOpenLinkedProduct(opt.sourceProductId)}
                          className="px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[11px] font-bold text-[#21463A] inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Ouvrir la fiche</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODE 2 : PAR ILLUSTRATION (FORMAT AUTO + SÉLECTEUR + LIEN PERMANENT) */}
      {/* ==================================================================== */}
      {variantMode === 'illustration' && (
        <div className="space-y-4">
          {/* Automatic Format Registration Fields */}
          {onChangeFormatMeta && (
            <div className="p-3.5 rounded-2xl bg-[#F4F9F6] border border-[#CFE2D9] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#21463A] flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 shrink-0" />
                    <span>Création automatique du format dans la boutique</span>
                  </p>
                  <p className="text-[11px] text-[#5C534A]">
                    Ce format s’enregistre automatiquement dans les filtres du site et s’affiche sur chaque fiche illustration liée.
                  </p>
                </div>
                {missingSkuCount > 0 && (
                  <button
                    type="button"
                    onClick={handleFillMissingSkus}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#21463A]/35 text-[#21463A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Générer SKU manquants ({missingSkuCount})</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#1E1B18]">
                    Nom du format au singulier *
                  </span>
                  <input
                    type="text"
                    value={formatSingular}
                    onChange={(e) => {
                      const nextSingular = e.target.value;
                      onChangeFormatMeta({
                        formatSingular: nextSingular,
                        formatPlural: pluralManuallyEdited
                          ? formatPlural
                          : nextSingular.trim()
                          ? defaultPluralForFormat(nextSingular)
                          : '',
                        formatSkuPrefix,
                      });
                    }}
                    placeholder="Ex : Tatouage temporaire"
                    className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#1E1B18]">
                    Nom du format au pluriel *
                  </span>
                  <input
                    type="text"
                    value={formatPlural}
                    onChange={(e) => {
                      setPluralManuallyEdited(true);
                      onChangeFormatMeta({
                        formatSingular,
                        formatPlural: e.target.value,
                        formatSkuPrefix,
                      });
                    }}
                    placeholder="Ex : Tatouages temporaires"
                    className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#1E1B18]">
                    Préfixe de référence SKU
                  </span>
                  <input
                    type="text"
                    value={formatSkuPrefix}
                    onChange={(e) =>
                      onChangeFormatMeta({
                        formatSingular,
                        formatPlural,
                        formatSkuPrefix: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                      })
                    }
                    placeholder="Ex : TAT"
                    className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-postal-mono uppercase"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Migration banner for existing unlinked variants */}
          {unlinkedVariantsCount > 0 && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 flex items-start gap-2.5 text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-0.5 leading-snug">
                <p className="font-bold">
                  {unlinkedVariantsCount} variante{unlinkedVariantsCount > 1 ? 's' : ''} existante
                  {unlinkedVariantsCount > 1 ? 's' : ''} à associer manuellement
                </p>
                <p className="text-[11px] text-amber-900">
                  Leurs identifiants, stocks, prix, SKU et photos sont intégralement conservés. Clique sur « Associer à une illustration » sur chaque variante ci-dessous sans la supprimer.
                </p>
              </div>
            </div>
          )}

          {/* Searchable Multi-Select Catalog Illustration Picker */}
          <div className="rounded-2xl border border-[#D8C9DC] bg-[#FBF8FC] overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#F4ECF6] border-b border-[#E4D8E8] flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#6E3B63] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Sélectionner des illustrations du catalogue</span>
                </p>
                <p className="text-[11px] text-[#5C534A]">
                  Inclut les collections actuelles et anciennes. Aucune synchronisation de stock.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen((o) => !o)}
                className="px-3 py-1.5 rounded-xl bg-white border border-[#D6CEC2] text-xs font-bold text-[#6E3B63] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{pickerOpen ? 'Masquer le sélecteur' : 'Ajouter des illustrations'}</span>
                {pickerOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {pickerOpen && (
              <div className="p-3.5 space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[#7D746A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={pickerSearch}
                      onChange={(e) => setPickerSearch(e.target.value)}
                      placeholder="Rechercher une illustration par nom, collection ou SKU…"
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs"
                    />
                  </div>
                  <select
                    value={pickerCategoryFilter}
                    onChange={(e) => setPickerCategoryFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold cursor-pointer"
                  >
                    <option value="all">Toutes les collections</option>
                    <option value="collections_actuelles">Collections actuelles</option>
                    <option value="anciennes_collections">Anciennes collections</option>
                    <option value="hors_collections">Hors collections</option>
                  </select>
                </div>

                {filteredPickerIllustrations.length === 0 ? (
                  <div className="p-5 rounded-xl bg-white border border-dashed border-[#D6CEC2] text-center text-xs text-[#5C534A]">
                    Aucune illustration trouvée pour cette recherche.
                  </div>
                ) : (
                  <div
                    className={`grid grid-cols-1 ${
                      compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'
                    } gap-2 max-h-68 overflow-y-auto pr-1`}
                  >
                    {filteredPickerIllustrations.map((ill) => {
                      const alreadyLinked = linkedIllustrationIds.has(ill.id);
                      const isChecked = pendingSelectIds.has(ill.id);
                      const isPastCol = ill.category === 'anciennes_collections';
                      return (
                        <button
                          key={ill.id}
                          type="button"
                          disabled={alreadyLinked}
                          onClick={() => togglePendingSelect(ill.id)}
                          className={`p-2 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                            alreadyLinked
                              ? 'bg-stone-100 border-stone-200 opacity-65 cursor-not-allowed'
                              : isChecked
                              ? 'bg-white border-[#6E3B63] ring-2 ring-[#6E3B63]/20 cursor-pointer'
                              : 'bg-white border-[#E5DDD0] hover:border-[#6E3B63]/60 cursor-pointer'
                          }`}
                        >
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#FAF7F2] border border-[#E5DDD0] shrink-0 flex items-center justify-center">
                            {ill.imageUrl ? (
                              <img
                                src={ill.imageUrl}
                                alt={ill.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package className="w-4 h-4 text-[#8E8478]" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-[#1E1B18] truncate">{ill.name}</p>
                            <p className="text-[10.5px] text-[#5C534A] truncate">
                              {(ill.collectionName || ill.subCategory || '').trim() ||
                                SHOP_CATEGORY_LABELS[ill.category]?.shortLabel}
                              {isPastCol ? ' · Ancienne' : ''}
                              {ill.status !== 'active' ? ` · ${ill.status}` : ''}
                            </p>
                          </div>
                          <div className="shrink-0">
                            {alreadyLinked ? (
                              <span className="text-[10px] font-bold text-[#21463A] bg-[#E1F3EB] px-2 py-0.5 rounded-md">
                                Déjà ajoutée
                              </span>
                            ) : (
                              <span
                                className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                                  isChecked
                                    ? 'bg-[#6E3B63] border-[#6E3B63] text-white'
                                    : 'bg-[#FAF7F2] border-[#D6CEC2]'
                                }`}
                              >
                                {isChecked && <Check className="w-3 h-3" />}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E4D8E8]">
                  <span className="text-[11px] text-[#5C534A]">
                    {pendingSelectIds.size > 0
                      ? `${pendingSelectIds.size} illustration${
                          pendingSelectIds.size > 1 ? 's' : ''
                        } sélectionnée${pendingSelectIds.size > 1 ? 's' : ''}`
                      : 'Coche une ou plusieurs illustrations ci-dessus.'}
                  </span>
                  <div className="flex items-center gap-2">
                    {pendingSelectIds.size > 0 && (
                      <button
                        type="button"
                        onClick={() => setPendingSelectIds(new Set())}
                        className="px-2.5 py-1.5 rounded-xl bg-white border border-[#D6CEC2] text-xs font-semibold text-[#5C534A] cursor-pointer"
                      >
                        Tout décocher
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={pendingSelectIds.size === 0}
                      onClick={handleAddSelectedIllustrations}
                      className="px-3.5 py-1.5 rounded-xl bg-[#6E3B63] hover:bg-[#572B4E] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        Ajouter{' '}
                        {pendingSelectIds.size > 0 ? `(${pendingSelectIds.size})` : 'la sélection'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Configured Variants List */}
          {variants.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#FAF7F2] border border-dashed border-[#D6CEC2] text-center text-xs text-[#5C534A]">
              Aucune illustration ajoutée pour le moment. Sélectionne des dessins ci-dessus pour créer automatiquement tes variantes.
            </div>
          ) : (
            <div className="space-y-3">
              {variants.map((v, idx) => {
                const linkedIll = v.linkedProductId
                  ? catalogMap.get(v.linkedProductId)
                  : undefined;
                const originImgUrl = resolveVariantOriginImageUrl(v, catalogMap);
                const effectiveImgUrl = resolveVariantImageUrl(v, null, catalogMap);
                const resolvedName = resolveVariantDisplayLabel(v, null, catalogMap) || v.label;
                const isAssociatingThis = associatingVariantId === v.id;
                const otherLinkedIds = new Set(
                  variants
                    .filter((item, i) => i !== idx && item.linkedProductId)
                    .map((item) => item.linkedProductId!)
                );
                const assocCandidates = selectableIllustrations.filter((ill) => {
                  if (otherLinkedIds.has(ill.id)) return false;
                  const q = normalizeSearchText(assocSearch);
                  if (!q) return true;
                  const hay = normalizeSearchText(
                    `${ill.name || ''} ${ill.collectionName || ''} ${ill.subCategory || ''}`
                  );
                  return hay.includes(q);
                });
                const hasCustomPhoto = Boolean((v.imageUrl || '').trim());

                return (
                  <div
                    key={v.id}
                    className={`p-3.5 rounded-2xl border space-y-3 ${
                      v.linkedProductId
                        ? 'bg-[#FAF7F2] border-[#E5DDD0]'
                        : 'bg-amber-50/40 border-amber-300'
                    }`}
                  >
                    {/* Header: thumbnail + resolved illustration name + link status + delete */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-14 h-14 rounded-xl overflow-hidden bg-white border border-[#E5DDD0] shrink-0 flex items-center justify-center relative">
                          {effectiveImgUrl ? (
                            <img
                              src={effectiveImgUrl}
                              alt={resolvedName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="w-5 h-5 text-[#8E8478]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {v.linkedProductId ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E1F3EB] text-[#1E5643] text-[10.5px] font-bold">
                                <Link2 className="w-3 h-3" />
                                <span>
                                  {linkedIll
                                    ? `Liée · ${
                                        (linkedIll.collectionName || linkedIll.subCategory || '').trim() ||
                                        SHOP_CATEGORY_LABELS[linkedIll.category]?.shortLabel
                                      }`
                                    : 'Liée (fiche introuvable)'}
                                </span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10.5px] font-bold">
                                <AlertTriangle className="w-3 h-3" />
                                <span>Non associée</span>
                              </span>
                            )}
                            {v.promotion?.active && (
                              <span className="px-2 py-0.5 rounded-md bg-[#FFF0F2] border border-[#F5C2C7] text-[#C83E4D] text-[10.5px] font-bold">
                                Promo{' '}
                                {v.promotion.type === 'percent'
                                  ? `−${v.promotion.value}%`
                                  : formatPriceCents(v.promotion.value, currency)}
                              </span>
                            )}
                          </div>

                          {v.linkedProductId ? (
                            <div>
                              <p className="text-sm font-bold text-[#1E1B18] truncate">
                                {resolvedName}
                              </p>
                              <p className="text-[10.5px] text-[#7D746A]">
                                Nom récupéré automatiquement depuis la fiche d’origine
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <input
                                type="text"
                                value={v.label}
                                onChange={(e) =>
                                  onChangeVariants(
                                    variants.map((item, i) =>
                                      i === idx ? { ...item, label: e.target.value } : item
                                    )
                                  )
                                }
                                placeholder="Nom actuel de la variante"
                                className="w-full max-w-xs px-2.5 py-1 rounded-lg border border-amber-300 bg-white text-xs font-bold"
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setAssociatingVariantId(isAssociatingThis ? null : v.id);
                            setAssocSearch('');
                          }}
                          className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                            v.linkedProductId
                              ? 'bg-white hover:bg-[#FAF7F2] border-[#D6CEC2] text-[#37322D]'
                              : 'bg-[#6E3B63] hover:bg-[#572B4E] border-[#6E3B63] text-white'
                          }`}
                        >
                          <Link2 className="w-3 h-3" />
                          <span>
                            {isAssociatingThis
                              ? 'Fermer'
                              : v.linkedProductId
                              ? 'Changer l’illustration'
                              : 'Associer à une illustration'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onChangeVariants(variants.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 rounded-xl bg-white border border-rose-200 text-[#C83E4D] cursor-pointer"
                          title="Retirer cette variante"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Manual Association Picker (preserves id, price, stock, sku, photo, promo) */}
                    {isAssociatingThis && (
                      <div className="p-3 rounded-xl bg-white border-2 border-[#6E3B63]/40 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#6E3B63]">
                            Choisis l’illustration correspondante dans ton catalogue :
                          </span>
                          <button
                            type="button"
                            onClick={() => setAssociatingVariantId(null)}
                            className="p-1 text-[#7D746A] hover:text-[#1E1B18] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-[#7D746A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={assocSearch}
                            onChange={(e) => setAssocSearch(e.target.value)}
                            placeholder="Rechercher par nom ou collection…"
                            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
                          {assocCandidates.map((ill) => (
                            <button
                              key={ill.id}
                              type="button"
                              onClick={() => handleAssociateVariantToIllustration(idx, ill)}
                              className="p-2 rounded-lg border border-[#E5DDD0] hover:border-[#6E3B63] hover:bg-[#FBF8FC] text-left flex items-center gap-2 cursor-pointer"
                            >
                              <div className="w-8 h-8 rounded-md overflow-hidden bg-[#FAF7F2] border border-[#E5DDD0] shrink-0">
                                {ill.imageUrl ? (
                                  <img
                                    src={ill.imageUrl}
                                    alt={ill.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <Package className="w-4 h-4 m-2 text-[#8E8478]" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#1E1B18] truncate">
                                  {ill.name}
                                </p>
                                <p className="text-[10px] text-[#5C534A] truncate">
                                  {(ill.collectionName || ill.subCategory || '').trim() ||
                                    SHOP_CATEGORY_LABELS[ill.category]?.shortLabel}
                                  {ill.category === 'anciennes_collections' ? ' · Ancienne' : ''}
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Independent Price / Stock / SKU / Weight fields */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <label className="block space-y-0.5">
                        <span className="text-[10.5px] font-bold text-[#37322D]">Prix (€)</span>
                        <EuroPriceInput
                          cents={v.priceCents ?? defaultPriceCents}
                          onChangeCents={(nextCents) =>
                            onChangeVariants(
                              variants.map((item, i) =>
                                i === idx ? { ...item, priceCents: nextCents } : item
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs font-bold"
                        />
                      </label>

                      <label className="block space-y-0.5">
                        <span className="text-[10.5px] font-bold text-[#37322D]">Stock indépendant</span>
                        <input
                          type="number"
                          min={0}
                          value={v.stock}
                          onChange={(e) =>
                            onChangeVariants(
                              variants.map((item, i) =>
                                i === idx
                                  ? { ...item, stock: Math.max(0, Number(e.target.value || 0)) }
                                  : item
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs font-bold tabular-nums"
                        />
                      </label>

                      <label className="block space-y-0.5">
                        <span className="text-[10.5px] font-bold text-[#37322D]">Référence SKU</span>
                        <input
                          type="text"
                          value={v.sku || ''}
                          placeholder="Ex : TAT-01"
                          onChange={(e) =>
                            onChangeVariants(
                              variants.map((item, i) =>
                                i === idx ? { ...item, sku: e.target.value } : item
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs font-postal-mono"
                        />
                      </label>

                      <label className="block space-y-0.5">
                        <span className="text-[10.5px] font-bold text-[#37322D]">Poids (g)</span>
                        <input
                          type="number"
                          min={1}
                          value={v.weightGrams ?? defaultWeightGrams ?? 35}
                          onChange={(e) =>
                            onChangeVariants(
                              variants.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      weightGrams: Math.max(1, Number(e.target.value || 35)),
                                    }
                                  : item
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs tabular-nums"
                        />
                      </label>
                    </div>

                    {/* Variant Photo Override (uses origin illustration photo by default) */}
                    <div className="p-2.5 rounded-xl bg-white border border-[#E5DDD0] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#1E1B18]">
                          {hasCustomPhoto
                            ? 'Photographie personnalisée du produit (remplace la photo d’origine)'
                            : originImgUrl
                            ? 'Photographie d’origine utilisée par défaut'
                            : 'Photographie de cette variante'}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1E1B18] text-white text-[11px] font-bold cursor-pointer">
                            <Upload className="w-3 h-3" />
                            <span>
                              {uploadingVariantId === v.id
                                ? 'Import…'
                                : hasCustomPhoto
                                ? 'Remplacer la photo'
                                : 'Importer une photo spécifique'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleUploadVariantPhoto(idx, v.id, e)}
                              className="hidden"
                            />
                          </label>
                          {hasCustomPhoto && originImgUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                onChangeVariants(
                                  variants.map((item, i) =>
                                    i === idx ? { ...item, imageUrl: undefined } : item
                                  )
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[11px] font-bold text-[#21463A] cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Utiliser la photo d’origine</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <input
                        type="text"
                        value={v.imageUrl || ''}
                        onChange={(e) =>
                          onChangeVariants(
                            variants.map((item, i) =>
                              i === idx
                                ? { ...item, imageUrl: e.target.value || undefined }
                                : item
                            )
                          )
                        }
                        placeholder={
                          originImgUrl
                            ? 'Laisse vide pour utiliser la photo de la fiche d’origine, ou colle une URL spécifique…'
                            : 'URL de photo spécifique (https://…)'
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                      />
                    </div>

                    {/* Per-variant Promotion */}
                    <VariantPromoEditor
                      promotion={v.promotion}
                      basePriceCents={v.priceCents ?? defaultPriceCents}
                      onChange={(nextPromo) =>
                        onChangeVariants(
                          variants.map((item, i) =>
                            i === idx ? { ...item, promotion: nextPromo } : item
                          )
                        )
                      }
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
