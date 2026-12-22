import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  FlaskConical,
  Gift,
  Lock,
  Package,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ShopBoxPublicConfig,
  ShopProduct,
  ShopStoreSettings,
} from '../../../types';
import { SHOP_CATEGORY_LABELS, formatPriceCents } from '../../../data/defaultShopSettings';
import {
  buildCentralizedFormatCatalog,
  getEffectiveVariantMode,
  isSpecialNonIllustrationProduct,
  normalizeLookupText,
  resolveVariantDisplayLabel,
} from '../../../utils/illustrationVariants';
import { AdminBoxTestResult, testAdminBoxConfig } from '../../../utils/adminBoxService';
import { makeBoxVariantKey } from '../../../utils/customBoxEngine';

interface CustomBoxAdminConfigPanelProps {
  draft: ShopProduct;
  allProducts: ShopProduct[];
  customCategoryNames: string[];
  settings?: ShopStoreSettings | null;
  currency: string;
  minContentValueEurStr: string;
  maxContentValueEurStr: string;
  loadingPrivateBounds?: boolean;
  onChangeMinContentValueEurStr: (val: string) => void;
  onChangeMaxContentValueEurStr: (val: string) => void;
  onToggleCustomizableBox: (enabled: boolean) => void;
  onChangeBoxConfig: (updater: (prev: ShopBoxPublicConfig) => ShopBoxPublicConfig) => void;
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

function parseEurInputToCents(raw: string): number {
  const clean = String(raw || '').replace(/[^\d.,]/g, '').replace(',', '.');
  const num = parseFloat(clean);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) : 0;
}

export const CustomBoxAdminConfigPanel: React.FC<CustomBoxAdminConfigPanelProps> = ({
  draft,
  allProducts,
  customCategoryNames,
  settings,
  currency,
  minContentValueEurStr,
  maxContentValueEurStr,
  loadingPrivateBounds = false,
  onChangeMinContentValueEurStr,
  onChangeMaxContentValueEurStr,
  onToggleCustomizableBox,
  onChangeBoxConfig,
}) => {
  const [exclSearch, setExclSearch] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<AdminBoxTestResult | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const isEnabled = Boolean(draft.isCustomizableBox);
  const boxCfg: ShopBoxPublicConfig = draft.boxConfig || {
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
  };

  const centralizedFormats = useMemo(
    () =>
      buildCentralizedFormatCatalog(allProducts, settings, {
        includeEmptyRegistered: true,
      }),
    [allProducts, settings]
  );

  const collectionChoices = useMemo(() => {
    const set = new Set<string>();
    (customCategoryNames || []).forEach((c) => {
      if (c && c.trim()) set.add(c.trim());
    });
    allProducts.forEach((p) => {
      if (p.collectionName && p.collectionName.trim()) set.add(p.collectionName.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [allProducts, customCategoryNames]);

  const exclusionCandidates = useMemo(() => {
    const q = normalizeLookupText(exclSearch);
    return (allProducts || [])
      .filter((p) => p && p.id !== draft.id && !p.isGiftCard && !p.isCustomizableBox)
      .filter((p) => {
        if (!q) return true;
        const variantHay = (p.variants || [])
          .map((v) => `${resolveVariantDisplayLabel(v, p, allProducts)} ${v.sku || ''}`)
          .join(' ');
        const hay = normalizeLookupText(
          `${p.name} ${p.collectionName || ''} ${p.sku || ''} ${variantHay}`
        );
        return hay.includes(q);
      })
      .slice(0, 40);
  }, [allProducts, draft.id, exclSearch]);

  const excludedProductSet = new Set(boxCfg.excludedProductIds || []);
  const excludedVariantSet = new Set(boxCfg.excludedVariantKeys || []);

  const handleToggleFormat = (key: string) => {
    onChangeBoxConfig((prev) => {
      const cur = new Set(prev.allowedFormats || []);
      if (cur.has(key)) cur.delete(key);
      else cur.add(key);
      return { ...prev, allowedFormats: Array.from(cur) };
    });
  };

  const handleToggleCollection = (col: string) => {
    onChangeBoxConfig((prev) => {
      const cur = new Set(prev.allowedCollections || []);
      if (cur.has(col)) cur.delete(col);
      else cur.add(col);
      return { ...prev, allowedCollections: Array.from(cur) };
    });
  };

  const handleToggleExcludeProduct = (productId: string) => {
    onChangeBoxConfig((prev) => {
      const cur = new Set(prev.excludedProductIds || []);
      if (cur.has(productId)) cur.delete(productId);
      else cur.add(productId);
      return { ...prev, excludedProductIds: Array.from(cur) };
    });
  };

  const handleToggleExcludeVariant = (productId: string, variantId: string) => {
    const key = makeBoxVariantKey(productId, variantId);
    onChangeBoxConfig((prev) => {
      const cur = new Set(prev.excludedVariantKeys || []);
      if (cur.has(key)) cur.delete(key);
      else cur.add(key);
      return { ...prev, excludedVariantKeys: Array.from(cur) };
    });
  };

  const handleRunTest = async () => {
    setTesting(true);
    setTestError(null);
    setTestResult(null);
    try {
      const minCents = parseEurInputToCents(minContentValueEurStr);
      const maxCents = parseEurInputToCents(maxContentValueEurStr);
      if (minCents > maxCents) {
        setTestError(
          'La valeur minimale interne ne peut pas dépasser la valeur maximale interne.'
        );
        return;
      }
      const res = await testAdminBoxConfig(
        {
          ...draft,
          isCustomizableBox: true,
          boxConfig: boxCfg,
        },
        {
          productId: draft.id,
          minContentValueCents: minCents,
          maxContentValueCents: maxCents,
          updatedAt: Date.now(),
        }
      );
      setTestResult(res);
    } catch (err: any) {
      setTestError(err?.message || 'Impossible d’exécuter le test du coffret.');
    } finally {
      setTesting(false);
    }
  };

  const minCentsPreview = parseEurInputToCents(minContentValueEurStr);
  const maxCentsPreview = parseEurInputToCents(maxContentValueEurStr);
  const boundsInvalid = minCentsPreview > maxCentsPreview;

  return (
    <section className="pt-6 border-t border-[#E5DDD0] space-y-4">
      <label
        className={`flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-colors ${
          isEnabled
            ? 'bg-[#FFF8F6] border-[#C83E4D] text-[#1E1B18]'
            : 'bg-[#FAF7F2] border-[#E5DDD0] text-[#1E1B18] hover:border-[#D6CEC2]'
        }`}
      >
        <input
          type="checkbox"
          checked={isEnabled}
          onChange={(e) => onToggleCustomizableBox(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-[#C83E4D] shrink-0"
        />
        <div className="min-w-0 space-y-0.5">
          <span className="text-sm font-bold inline-flex items-center gap-1.5 text-[#992230]">
            <Gift className="w-4 h-4 text-[#C83E4D] shrink-0" />
            <span>Coffret personnalisable (assortiment, calendrier, coffret cadeau)</span>
          </span>
          <p className="text-xs text-[#5C534A]">
            Transforme cette fiche en coffret configurable avec mode « 🎲 Surprends-moi ! » et/ou « 💙 Je compose mon coffret », règles de variété dynamiques et gestion secrète des bornes de valeur.
          </p>
        </div>
      </label>

      {isEnabled && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFDF9] border border-[#E5DDD0] space-y-5">
          <div className="text-xs text-[#5C534A] bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl px-3.5 py-2.5">
            Le <strong>nom</strong>, les <strong>photographies</strong>, la <strong>description</strong> et le <strong>prix de vente fixe</strong> du coffret se règlent directement dans les sections 1, 2 et 3 de cette fiche.
          </div>

          {/* Core numeric & date settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">
                Nombre de créations à sélectionner *
              </span>
              <input
                type="number"
                min={1}
                max={50}
                value={boxCfg.requiredCount}
                onChange={(e) =>
                  onChangeBoxConfig((p) => ({
                    ...p,
                    requiredCount: Math.max(1, Math.min(50, Math.round(Number(e.target.value || 1)))),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-sm font-bold tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">
                Nombre minimal de formats différents *
              </span>
              <input
                type="number"
                min={1}
                max={20}
                value={boxCfg.minDistinctFormats}
                onChange={(e) =>
                  onChangeBoxConfig((p) => ({
                    ...p,
                    minDistinctFormats: Math.max(
                      1,
                      Math.min(p.requiredCount, Math.round(Number(e.target.value || 1)))
                    ),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-sm font-bold tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">
                Max par format (facultatif)
              </span>
              <input
                type="number"
                min={1}
                placeholder="Illimité"
                value={typeof boxCfg.maxPerFormat === 'number' ? boxCfg.maxPerFormat : ''}
                onChange={(e) => {
                  const val = e.target.value.trim();
                  onChangeBoxConfig((p) => ({
                    ...p,
                    maxPerFormat: val ? Math.max(1, Math.round(Number(val))) : undefined,
                  }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-sm tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">
                Stock maximal de coffrets (facultatif)
              </span>
              <input
                type="number"
                min={0}
                placeholder="Illimité (selon créations)"
                value={typeof boxCfg.maxBoxStock === 'number' ? boxCfg.maxBoxStock : ''}
                onChange={(e) => {
                  const val = e.target.value.trim();
                  onChangeBoxConfig((p) => ({
                    ...p,
                    maxBoxStock: val !== '' ? Math.max(0, Math.round(Number(val))) : undefined,
                  }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-sm tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">
                Poids emballage coffret (g)
              </span>
              <input
                type="number"
                min={0}
                value={boxCfg.packagingWeightGrams ?? 40}
                onChange={(e) =>
                  onChangeBoxConfig((p) => ({
                    ...p,
                    packagingWeightGrams: Math.max(0, Math.round(Number(e.target.value || 0))),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-sm tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">
                Début commercialisation (facultatif)
              </span>
              <input
                type="datetime-local"
                value={toDatetimeLocalValue(boxCfg.saleStartsAt)}
                onChange={(e) =>
                  onChangeBoxConfig((p) => ({
                    ...p,
                    saleStartsAt: fromDatetimeLocalValue(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-postal-mono"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">
                Fin commercialisation (facultatif)
              </span>
              <input
                type="datetime-local"
                value={toDatetimeLocalValue(boxCfg.saleEndsAt)}
                onChange={(e) =>
                  onChangeBoxConfig((p) => ({
                    ...p,
                    saleEndsAt: fromDatetimeLocalValue(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-postal-mono"
              />
            </label>
          </div>

          {/* Strictly Confidential Internal Content Value Bounds */}
          <div className="p-4 rounded-2xl bg-[#FBF6FE] border-2 border-[#D9BFE6] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#5A2D6E] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Valeurs du contenu strictement internes (Admin uniquement)</span>
              </p>
              {loadingPrivateBounds && (
                <span className="text-[11px] font-semibold text-[#6E3B63]">
                  Chargement des bornes…
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#5C534A] leading-snug">
              Stockées uniquement dans la zone administrateur sécurisée : elles ne sont jamais envoyées dans les données publiques de la fiche produit ni affichées aux clients.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">
                  Valeur minimale du contenu (€) *
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={minContentValueEurStr}
                  onChange={(e) => onChangeMinContentValueEurStr(e.target.value)}
                  placeholder="19,00"
                  className="w-full px-3 py-2 rounded-xl border border-[#D9BFE6] bg-white text-sm font-bold tabular-nums"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">
                  Valeur maximale du contenu (€) *
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={maxContentValueEurStr}
                  onChange={(e) => onChangeMaxContentValueEurStr(e.target.value)}
                  placeholder="25,00"
                  className="w-full px-3 py-2 rounded-xl border border-[#D9BFE6] bg-white text-sm font-bold tabular-nums"
                />
              </label>
            </div>
            {boundsInvalid && (
              <p className="text-xs font-bold text-[#C83E4D] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>La valeur minimale ne peut pas dépasser la valeur maximale.</span>
              </p>
            )}
          </div>

          {/* Composition Modes & Duplicate Design Rule */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(boxCfg.allowSurpriseMode)}
                onChange={(e) =>
                  onChangeBoxConfig((p) => ({ ...p, allowSurpriseMode: e.target.checked }))
                }
                className="mt-0.5 w-4 h-4 accent-[#6E3B63] shrink-0"
              />
              <div>
                <p className="text-xs font-bold text-[#1E1B18]">🎲 Mode « Surprends-moi ! »</p>
                <p className="text-[11px] text-[#5C534A]">
                  Tirage aléatoire secret côté serveur. Contenu masqué au client jusqu’à réception.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(boxCfg.allowCustomMode)}
                onChange={(e) =>
                  onChangeBoxConfig((p) => ({ ...p, allowCustomMode: e.target.checked }))
                }
                className="mt-0.5 w-4 h-4 accent-[#21463A] shrink-0"
              />
              <div>
                <p className="text-xs font-bold text-[#1E1B18]">💙 Mode « Je compose mon coffret »</p>
                <p className="text-[11px] text-[#5C534A]">
                  Le client choisit ses créations parmi les propositions compatibles en direct.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(boxCfg.allowDuplicateDesigns)}
                onChange={(e) =>
                  onChangeBoxConfig((p) => ({ ...p, allowDuplicateDesigns: e.target.checked }))
                }
                className="mt-0.5 w-4 h-4 accent-[#C83E4D] shrink-0"
              />
              <div>
                <p className="text-xs font-bold text-[#1E1B18]">
                  Autoriser les dessins en double
                </p>
                <p className="text-[11px] text-[#5C534A]">
                  {boxCfg.allowDuplicateDesigns
                    ? 'Autorisé : le même dessin peut être choisi plusieurs fois ou sur plusieurs formats.'
                    : 'Interdit : si un dessin est choisi (ex. autocollant ou tatouage), ses autres déclinaisons sont masquées.'}
                </p>
              </div>
            </label>
          </div>

          {!boxCfg.allowSurpriseMode && !boxCfg.allowCustomMode && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900">
              Active au moins un mode de composition (« Surprends-moi ! » ou « Je compose mon coffret »).
            </div>
          )}

          {/* Eligible Formats (Dynamic Centralized Registry) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#1E1B18]">
                  Formats éligibles ({(boxCfg.allowedFormats || []).length === 0 ? 'Tous les formats actifs' : `${(boxCfg.allowedFormats || []).length} sélectionné(s)`})
                </p>
                <p className="text-[11px] text-[#5C534A]">
                  Laisse tout décoché pour autoriser automatiquement tous les formats de la boutique (y compris les nouveaux formats créés via « Par illustration »).
                </p>
              </div>
              {(boxCfg.allowedFormats || []).length > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeBoxConfig((p) => ({ ...p, allowedFormats: [] }))}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#D6CEC2] text-[11px] font-bold text-[#5C534A] cursor-pointer"
                >
                  Tous autoriser
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {centralizedFormats.map((fmt) => {
                const checked = (boxCfg.allowedFormats || []).includes(fmt.key);
                return (
                  <button
                    key={fmt.key}
                    type="button"
                    onClick={() => handleToggleFormat(fmt.key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      checked
                        ? 'bg-[#21463A] text-white border-[#21463A]'
                        : 'bg-[#FAF7F2] text-[#1E1B18] border-[#D6CEC2] hover:border-[#21463A]'
                    }`}
                  >
                    <span>{fmt.plural}</span>
                    <span className="text-[10px] opacity-80">({fmt.count})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Eligible Collections */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#1E1B18]">
                  Collections éligibles ({(boxCfg.allowedCollections || []).length === 0 ? 'Toutes les collections' : `${(boxCfg.allowedCollections || []).length} sélectionnée(s)`})
                </p>
                <p className="text-[11px] text-[#5C534A]">
                  Laisse vide pour inclure tout le catalogue éligible, ou coche des catégories/collections précises.
                </p>
              </div>
              {(boxCfg.allowedCollections || []).length > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeBoxConfig((p) => ({ ...p, allowedCollections: [] }))}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#D6CEC2] text-[11px] font-bold text-[#5C534A] cursor-pointer"
                >
                  Toutes autoriser
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['collections_actuelles', 'anciennes_collections', 'hors_collections'] as const).map(
                (baseKey) => {
                  const checked = (boxCfg.allowedCollections || []).includes(baseKey);
                  return (
                    <button
                      key={baseKey}
                      type="button"
                      onClick={() => handleToggleCollection(baseKey)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        checked
                          ? 'bg-[#6E3B63] text-white border-[#6E3B63]'
                          : 'bg-white text-[#37322D] border-[#D6CEC2]'
                      }`}
                    >
                      {SHOP_CATEGORY_LABELS[baseKey].shortLabel}
                    </button>
                  );
                }
              )}
              {collectionChoices.map((col) => {
                const checked = (boxCfg.allowedCollections || []).includes(col);
                return (
                  <button
                    key={col}
                    type="button"
                    onClick={() => handleToggleCollection(col)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      checked
                        ? 'bg-[#C83E4D] text-white border-[#C83E4D]'
                        : 'bg-[#FAF7F2] text-[#37322D] border-[#D6CEC2]'
                    }`}
                  >
                    {col}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Individual Product & Variant Exclusions */}
          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#1E1B18] flex items-center gap-1.5">
                  <Ban className="w-3.5 h-3.5 text-[#C83E4D]" />
                  <span>
                    Exclusions individuelles ({excludedProductSet.size} produit(s), {excludedVariantSet.size} variante(s))
                  </span>
                </p>
                <p className="text-[11px] text-[#5C534A]">
                  Exclus certains produits entiers ou uniquement certaines déclinaisons (les cartes cadeaux, abonnements et coffrets sont toujours exclus automatiquement).
                </p>
              </div>
              {(excludedProductSet.size > 0 || excludedVariantSet.size > 0) && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeBoxConfig((p) => ({
                      ...p,
                      excludedProductIds: [],
                      excludedVariantKeys: [],
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg bg-white border border-[#D6CEC2] text-[11px] font-bold text-[#C83E4D] cursor-pointer"
                >
                  Réinitialiser les exclusions
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7D746A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={exclSearch}
                onChange={(e) => setExclSearch(e.target.value)}
                placeholder="Rechercher un produit ou une variante à exclure…"
                className="w-full pl-8 pr-8 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs"
              />
              {exclSearch && (
                <button
                  type="button"
                  onClick={() => setExclSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D746A] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {exclusionCandidates.map((prod) => {
                const prodExcluded = excludedProductSet.has(prod.id);
                const isSpecial = isSpecialNonIllustrationProduct(prod) && getEffectiveVariantMode(prod) !== 'illustration';
                return (
                  <div
                    key={prod.id}
                    className={`p-2.5 rounded-xl border ${
                      prodExcluded
                        ? 'bg-rose-50/70 border-rose-300'
                        : 'bg-white border-[#E5DDD0]'
                    } space-y-2`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-[#FAF7F2] border border-[#E5DDD0] overflow-hidden shrink-0 flex items-center justify-center">
                          {prod.imageUrl ? (
                            <img src={prod.imageUrl} alt={prod.name} className="w-full h-full object-cover" />
                          ) : (
                            <Package className="w-3.5 h-3.5 text-[#8E8478]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1E1B18] truncate">{prod.name}</p>
                          <p className="text-[10px] text-[#5C534A] truncate">
                            {(prod.collectionName || '').trim() || SHOP_CATEGORY_LABELS[prod.category]?.shortLabel}
                            {isSpecial ? ' · Hors illustration' : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleExcludeProduct(prod.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer shrink-0 ${
                          prodExcluded
                            ? 'bg-[#C83E4D] text-white border-[#C83E4D]'
                            : 'bg-[#FAF7F2] text-[#37322D] border-[#D6CEC2] hover:border-[#C83E4D]'
                        }`}
                      >
                        {prodExcluded ? 'Produit exclu' : 'Exclure le produit'}
                      </button>
                    </div>

                    {!prodExcluded && Array.isArray(prod.variants) && prod.variants.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pl-10">
                        {prod.variants.map((v) => {
                          const vKey = makeBoxVariantKey(prod.id, v.id);
                          const vExcluded = excludedVariantSet.has(vKey);
                          const vLabel = resolveVariantDisplayLabel(v, prod, allProducts) || v.label;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => handleToggleExcludeVariant(prod.id, v.id)}
                              className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold border cursor-pointer ${
                                vExcluded
                                  ? 'bg-rose-100 text-[#B82E3D] border-rose-300 line-through'
                                  : 'bg-[#FAF7F2] text-[#37322D] border-[#D6CEC2]'
                              }`}
                            >
                              {vLabel}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Admin Configuration Feasibility Test */}
          <div className="p-4 rounded-2xl bg-[#F3F8F6] border border-[#C6DAD2] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#21463A] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Vérification de faisabilité du coffret</span>
                </p>
                <p className="text-[11px] text-[#5C534A]">
                  Simule des tirages avec ton catalogue, tes stocks actuels et tes bornes de valeur internes avant mise en ligne.
                </p>
              </div>
              <button
                type="button"
                disabled={testing || boundsInvalid}
                onClick={handleRunTest}
                className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19372D] disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FlaskConical className="w-3.5 h-3.5" />
                <span>{testing ? 'Test en cours…' : 'Tester la configuration'}</span>
              </button>
            </div>

            {testError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs font-bold text-[#C83E4D]">
                {testError}
              </div>
            )}

            {testResult && (
              <div className="space-y-2.5">
                <div
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                    testResult.diagnostic.available
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-rose-50 border-rose-300 text-rose-950'
                  }`}
                >
                  {testResult.diagnostic.available ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-[#C83E4D] shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    {testResult.diagnostic.available ? (
                      <>
                        <p className="font-bold">
                          Configuration valide ! {testResult.diagnostic.eligibleCandidateCount} variante(s) éligible(s) sur {testResult.diagnostic.distinctFormatsCount} format(s) ({testResult.diagnostic.distinctArtworksCount} dessin(s) distinct(s)).
                        </p>
                        {testResult.diagnostic.maxPossibleSumCents > 0 && (
                          <p className="text-[11px] opacity-90">
                            Amplitude de valeur du catalogue éligible :{' '}
                            {formatPriceCents(testResult.diagnostic.minPossibleSumCents, currency)} à{' '}
                            {formatPriceCents(testResult.diagnostic.maxPossibleSumCents, currency)}.
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="font-bold">
                          {testResult.diagnostic.reasons[0] ||
                            testResult.diagnostic.publicReason ||
                            'Combinaison impossible avec les paramètres actuels.'}
                        </p>
                        {testResult.diagnostic.reasons.length > 1 && (
                          <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                            {testResult.diagnostic.reasons.slice(1).map((r, i) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ul>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {(testResult.sampleCompositions || []).length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-[#21463A]">
                      Exemples de tirages générés (simulation interne) :
                    </p>
                    {(testResult.sampleCompositions || []).map((sample, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-white border border-[#D4E0DC] text-[11px] space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#1E1B18]">
                          <span>Tirage #{idx + 1}</span>
                          <span>
                            Valeur interne :{' '}
                            {formatPriceCents(sample.internalValueCents, currency)} · Poids total :{' '}
                            {sample.totalWeightGrams} g
                          </span>
                        </div>
                        <p className="text-[#5C534A]">{(sample.items || []).join(' · ')}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
