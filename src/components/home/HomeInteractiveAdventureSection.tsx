import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  FlaskConical,
  ImagePlus,
  Loader2,
  Lock,
  Package,
  RefreshCw,
  Settings,
  ShoppingBag,
  Sparkles,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  HomeInteractiveAdventureConfig,
  HomeInteractiveAdventureTexts,
  ShopBoxPublicConfig,
  ShopCartItem,
  ShopProduct,
  ShopStoreSettings,
} from '../../types';
import { formatPriceCents } from '../../data/defaultShopSettings';
import {
  getOptimizedProductImageUrl,
  handleOptimizedImageError,
} from '../../utils/fastBootstrapAndPreload';
import { resolveProductPricing } from '../../utils/shopPricingEngine';
import { buildCentralizedFormatCatalog } from '../../utils/illustrationVariants';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import {
  AdminBoxTestResult,
  loadAdminBoxPrivateConfig,
  saveAdminBoxPrivateConfig,
  testAdminBoxConfig,
} from '../../utils/adminBoxService';
import { useSiteTheme } from '../../utils/siteTheme';
import { CustomBoxGameModal } from '../shop/CustomBoxGameModal';
import { useCustomBoxSession } from '../../hooks/useCustomBoxSession';
import { DirectText } from '../common/DirectEditPrimitives';
import {
  buildInteractiveAdventureExportPayload,
  parseInteractiveAdventureJson,
  slugifyAdventureFilename,
} from '../../utils/interactiveAdventureJson';
import {
  ADVENTURE_ANIMATION_OPTIONS,
  ADVENTURE_BACKDROP_THEMES,
  ADVENTURE_CARD_BACK_OPTIONS,
  ADVENTURE_COMPLETED_STEP_OPTIONS,
  ADVENTURE_DECOR_OPTIONS,
  ADVENTURE_GIFT_PALETTES,
  ADVENTURE_OCCASION_PRESETS,
  ADVENTURE_STEP_TOKEN_OPTIONS,
  AdventureAmbientDecor,
  AdventureBackdropPresetKey,
  AdventureCardBackStyleKey,
  AdventureCompletedStepStyleKey,
  AdventureDecorStyleKey,
  AdventureGiftPaletteKey,
  AdventureStepAnimationStyleKey,
  AdventureStepTokenStyleKey,
  AdventureStepVisual,
  DEFAULT_ADVENTURE_TEXTS,
  ModeComposeIllustration,
  ModeSurpriseIllustration,
  ResolvedAdventureTexts,
  getStepAnimationClassName,
  interpolateAdventureText,
  resolveAdventureStageTheme,
  resolveAdventureTexts,
} from './AdventureStageVisuals';

export function resolveAdventureId(
  secId: string,
  config?: HomeInteractiveAdventureConfig
): string {
  const existing = (config?.adventureId || '').trim();
  if (existing) return existing;
  const cleanSec = String(secId || 'interactive_adventure')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 60);
  return `home_adv_${cleanSec || 'main'}`;
}

export function normalizeAdventureConfig(
  secId: string,
  raw?: HomeInteractiveAdventureConfig
): Required<
  Pick<
    HomeInteractiveAdventureConfig,
    | 'adventureId'
    | 'title'
    | 'shortDescription'
    | 'priceCents'
    | 'requiredCount'
    | 'minDistinctFormats'
    | 'allowDuplicateDesigns'
    | 'allowedFormats'
    | 'allowedCollections'
    | 'maxRerolls'
    | 'allowSurpriseMode'
    | 'allowCustomMode'
    | 'packagingWeightGrams'
    | 'imagePosition'
    | 'backdropPreset'
    | 'decorStyle'
    | 'giftPalette'
    | 'backdropOverlay'
    | 'stepTokenStyle'
    | 'completedStepStyle'
    | 'cardBackStyle'
    | 'stepAnimationStyle'
  >
> &
  HomeInteractiveAdventureConfig & {
    texts: ResolvedAdventureTexts;
  } {
  const adventureId = resolveAdventureId(secId, raw);
  const requiredCount = Math.max(1, Math.min(50, Math.round(Number(raw?.requiredCount ?? 5))));
  const minDistinctFormats = Math.max(
    1,
    Math.min(requiredCount, Math.round(Number(raw?.minDistinctFormats ?? 2)))
  );
  const allowCustomMode = raw?.allowCustomMode !== false;
  const allowSurpriseMode = raw?.allowSurpriseMode !== false || !allowCustomMode;

  const validBackdrops: AdventureBackdropPresetKey[] = [
    'auto',
    'atelier_cream',
    'sakura_blush',
    'polar_frost',
    'spring_meadow',
    'autumn_amber',
    'starry_night',
    'winter_forest',
    'crimson_gala',
  ];
  const validDecors: AdventureDecorStyleKey[] = [
    'stars',
    'hearts',
    'petals',
    'autumn',
    'ribbons',
    'botanical',
    'snowflakes',
    'none',
  ];
  const validPalettes: AdventureGiftPaletteKey[] = [
    'frost',
    'pastel',
    'blossom',
    'atelier',
    'festive',
  ];
  const validOverlays = ['soft', 'balanced', 'deep'] as const;
  const validStepTokens: AdventureStepTokenStyleKey[] = [
    'star_medallion',
    'gift',
    'heart_envelope',
    'flower',
    'pumpkin',
    'custom_image',
  ];
  const validCompletedStyles: AdventureCompletedStepStyleKey[] = [
    'check_badge',
    'glow_star',
    'chosen_preview',
    'custom_image',
  ];
  const validCardBacks: AdventureCardBackStyleKey[] = [
    'stars',
    'hearts',
    'floral',
    'autumn_magic',
    'gift_ribbon',
    'custom_image',
  ];
  const validAnimations: AdventureStepAnimationStyleKey[] = [
    'float',
    'sway',
    'pulse',
    'gift_peek',
    'none',
  ];

  const backdropPreset: AdventureBackdropPresetKey =
    raw?.backdropPreset && validBackdrops.includes(raw.backdropPreset)
      ? raw.backdropPreset
      : 'auto';
  const decorStyle: AdventureDecorStyleKey =
    raw?.decorStyle && validDecors.includes(raw.decorStyle) ? raw.decorStyle : 'stars';
  const giftPalette: AdventureGiftPaletteKey =
    raw?.giftPalette && validPalettes.includes(raw.giftPalette) ? raw.giftPalette : 'frost';
  const backdropOverlay: 'soft' | 'balanced' | 'deep' =
    raw?.backdropOverlay && validOverlays.includes(raw.backdropOverlay)
      ? raw.backdropOverlay
      : 'balanced';
  const stepTokenStyle: AdventureStepTokenStyleKey =
    raw?.stepTokenStyle && validStepTokens.includes(raw.stepTokenStyle)
      ? raw.stepTokenStyle
      : 'star_medallion';
  const completedStepStyle: AdventureCompletedStepStyleKey =
    raw?.completedStepStyle && validCompletedStyles.includes(raw.completedStepStyle)
      ? raw.completedStepStyle
      : 'check_badge';
  const cardBackStyle: AdventureCardBackStyleKey =
    raw?.cardBackStyle && validCardBacks.includes(raw.cardBackStyle)
      ? raw.cardBackStyle
      : 'stars';
  const stepAnimationStyle: AdventureStepAnimationStyleKey =
    raw?.stepAnimationStyle && validAnimations.includes(raw.stepAnimationStyle)
      ? raw.stepAnimationStyle
      : 'float';

  return {
    ...raw,
    adventureId,
    eyebrow: raw?.eyebrow ?? 'Événement de l’atelier',
    title: raw?.title ?? 'Compose ton assortiment illustré',
    shortDescription:
      raw?.shortDescription ??
      'Découvre et choisis tes {nombre} créations illustrées préférées, étape par étape ou en version surprise.',
    ctaLabel: raw?.ctaLabel ?? 'Je commence l’aventure',
    surpriseCtaLabel: raw?.surpriseCtaLabel ?? 'Surprise intégrale',
    imageUrl: raw?.imageUrl || '',
    imagePosition: raw?.imagePosition === 'right' ? 'right' : 'left',
    backdropPreset,
    decorStyle,
    giftPalette,
    backdropOverlay,
    stepTokenStyle,
    stepTokenImageUrl: raw?.stepTokenImageUrl || '',
    completedStepStyle,
    completedStepImageUrl: raw?.completedStepImageUrl || '',
    cardBackStyle,
    cardBackImageUrl: raw?.cardBackImageUrl || '',
    stepAnimationStyle,
    texts: resolveAdventureTexts(raw?.texts),
    priceCents: Math.max(0, Math.round(Number(raw?.priceCents ?? 1990))),
    requiredCount,
    minDistinctFormats,
    maxPerFormat:
      typeof raw?.maxPerFormat === 'number' && raw.maxPerFormat > 0
        ? Math.round(raw.maxPerFormat)
        : undefined,
    allowDuplicateDesigns: Boolean(raw?.allowDuplicateDesigns),
    allowedFormats: Array.isArray(raw?.allowedFormats) ? raw.allowedFormats : [],
    allowedCollections: Array.isArray(raw?.allowedCollections) ? raw.allowedCollections : [],
    maxRerolls: Math.max(0, Math.min(20, Math.round(Number(raw?.maxRerolls ?? 3)))),
    allowSurpriseMode,
    allowCustomMode,
    startsAt: typeof raw?.startsAt === 'number' && raw.startsAt > 0 ? raw.startsAt : undefined,
    endsAt: typeof raw?.endsAt === 'number' && raw.endsAt > 0 ? raw.endsAt : undefined,
    packagingWeightGrams: Math.max(0, Math.round(Number(raw?.packagingWeightGrams ?? 40))),
  };
}

export function buildEphemeralProductFromAdventure(
  secId: string,
  raw?: HomeInteractiveAdventureConfig
): ShopProduct {
  const cfg = normalizeAdventureConfig(secId, raw);
  const boxConfig: ShopBoxPublicConfig = {
    requiredCount: cfg.requiredCount,
    minDistinctFormats: cfg.minDistinctFormats,
    ...(cfg.maxPerFormat ? { maxPerFormat: cfg.maxPerFormat } : {}),
    allowDuplicateDesigns: cfg.allowDuplicateDesigns,
    allowedFormats: cfg.allowedFormats,
    allowedCollections: cfg.allowedCollections,
    excludedProductIds: [],
    excludedVariantKeys: [],
    ...(cfg.startsAt ? { saleStartsAt: cfg.startsAt } : {}),
    ...(cfg.endsAt ? { saleEndsAt: cfg.endsAt } : {}),
    packagingWeightGrams: cfg.packagingWeightGrams,
    allowSurpriseMode: cfg.allowSurpriseMode,
    allowCustomMode: cfg.allowCustomMode,
  };

  return {
    id: cfg.adventureId,
    slug: cfg.adventureId,
    name: cfg.title || 'Aventure interactive',
    shortDescription: cfg.shortDescription || '',
    description: cfg.shortDescription || '',
    category: 'hors_collections',
    status: 'active',
    priceCents: cfg.priceCents,
    imageUrl: cfg.imageUrl || '',
    weightGrams: cfg.packagingWeightGrams,
    stock: 999,
    isCustomizableBox: true,
    boxConfig,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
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

function formatCentsInput(cents: number): string {
  return (Math.max(0, Math.round(cents)) / 100).toFixed(2).replace('.', ',');
}

function parseEurInputToCents(raw: string): number {
  const clean = String(raw || '')
    .replace(/[^\d.,]/g, '')
    .replace(',', '.');
  const num = parseFloat(clean);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) : 0;
}

function formatShortFrDateTime(ms: number): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString('fr-FR');
  }
}

export function getAdventureScheduleStatus(
  config: HomeInteractiveAdventureConfig | undefined,
  nowMs: number
): 'active' | 'upcoming' | 'ended' {
  if (!config) return 'active';
  if (typeof config.startsAt === 'number' && config.startsAt > 0 && nowMs < config.startsAt) {
    return 'upcoming';
  }
  if (typeof config.endsAt === 'number' && config.endsAt > 0 && nowMs > config.endsAt) {
    return 'ended';
  }
  return 'active';
}

export interface HomeInteractiveAdventureEditorProps {
  secId: string;
  config: HomeInteractiveAdventureConfig;
  allProducts: ShopProduct[];
  storeSettings?: ShopStoreSettings;
  currency: string;
  onChange: (
    updater: (prev: HomeInteractiveAdventureConfig) => HomeInteractiveAdventureConfig
  ) => void;
  /** Optional external binding for confidential bounds (used by modal save or inline save button) */
  minContentEurStr?: string;
  maxContentEurStr?: string;
  onChangeMinContentEurStr?: (val: string) => void;
  onChangeMaxContentEurStr?: (val: string) => void;
  /** When true (direct-edit settings panel), shows a dedicated Save button for confidential min/max bounds */
  standalonePrivateSave?: boolean;
}

export const HomeInteractiveAdventureEditor: React.FC<
  HomeInteractiveAdventureEditorProps
> = ({
  secId,
  config,
  allProducts,
  storeSettings,
  currency,
  onChange,
  minContentEurStr: externalMinStr,
  maxContentEurStr: externalMaxStr,
  onChangeMinContentEurStr: externalSetMinStr,
  onChangeMaxContentEurStr: externalSetMaxStr,
  standalonePrivateSave = false,
}) => {
  const norm = useMemo(() => normalizeAdventureConfig(secId, config), [secId, config]);
  const adventureId = norm.adventureId;

  const [priceStr, setPriceStr] = useState<string>(() => formatCentsInput(norm.priceCents));
  const [internalMinStr, setInternalMinStr] = useState<string>('18,00');
  const [internalMaxStr, setInternalMaxStr] = useState<string>('25,00');
  const [loadingPrivate, setLoadingPrivate] = useState<boolean>(false);
  const [privateLoadedId, setPrivateLoadedId] = useState<string>('');
  const [savingPrivate, setSavingPrivate] = useState<boolean>(false);
  const [privateSavedMsg, setPrivateSavedMsg] = useState<string | null>(null);
  const [privateSaveError, setPrivateSaveError] = useState<string | null>(null);

  const [uploadingImg, setUploadingImg] = useState(false);
  const [uploadingVisualSlot, setUploadingVisualSlot] = useState<string | null>(null);
  const [imgError, setImgError] = useState<string | null>(null);
  const [textsEditorOpen, setTextsEditorOpen] = useState(false);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<AdminBoxTestResult | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const [jsonPanelOpen, setJsonPanelOpen] = useState(false);
  const [jsonInputText, setJsonInputText] = useState('');
  const [jsonCopied, setJsonCopied] = useState(false);
  const [jsonImportError, setJsonImportError] = useState<string | null>(null);
  const [jsonImportSuccess, setJsonImportSuccess] = useState<string | null>(null);
  const [jsonImportWarnings, setJsonImportWarnings] = useState<string[]>([]);

  const minStr = externalMinStr !== undefined ? externalMinStr : internalMinStr;
  const maxStr = externalMaxStr !== undefined ? externalMaxStr : internalMaxStr;
  const setMinStr = externalSetMinStr || setInternalMinStr;
  const setMaxStr = externalSetMaxStr || setInternalMaxStr;

  // Keep price input synced when switching blocks externally
  useEffect(() => {
    setPriceStr(formatCentsInput(norm.priceCents));
  }, [adventureId]);

  // Load confidential min/max values for this autonomous adventure
  useEffect(() => {
    if (!adventureId || privateLoadedId === adventureId) return;
    let active = true;
    setLoadingPrivate(true);
    loadAdminBoxPrivateConfig(adventureId)
      .then((rec) => {
        if (!active) return;
        if (rec) {
          setMinStr(formatCentsInput(rec.minContentValueCents));
          setMaxStr(formatCentsInput(rec.maxContentValueCents));
        } else {
          // Helpful starting defaults proportional to selling price
          const defaultMin = Math.max(0, Math.round(norm.priceCents * 0.9));
          const defaultMax = Math.max(defaultMin + 300, Math.round(norm.priceCents * 1.25));
          setMinStr(formatCentsInput(defaultMin));
          setMaxStr(formatCentsInput(defaultMax));
        }
        setPrivateLoadedId(adventureId);
      })
      .finally(() => {
        if (active) setLoadingPrivate(false);
      });
    return () => {
      active = false;
    };
  }, [adventureId, privateLoadedId]);

  const centralizedFormats = useMemo(
    () =>
      buildCentralizedFormatCatalog(allProducts || [], storeSettings, {
        includeEmptyRegistered: true,
      }),
    [allProducts, storeSettings]
  );

  const collectionChoices = useMemo(() => {
    const set = new Set<string>();
    (storeSettings?.customCategories || []).forEach((c) => {
      if (c && c.trim()) set.add(c.trim());
    });
    (allProducts || []).forEach((p) => {
      if (p.collectionName && p.collectionName.trim()) set.add(p.collectionName.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [allProducts, storeSettings]);

  const handleToggleFormat = (key: string) => {
    onChange((prev) => {
      const cur = new Set(prev.allowedFormats || []);
      if (cur.has(key)) cur.delete(key);
      else cur.add(key);
      return { ...prev, adventureId, allowedFormats: Array.from(cur) };
    });
  };

  const handleToggleCollection = (col: string) => {
    onChange((prev) => {
      const cur = new Set(prev.allowedCollections || []);
      if (cur.has(col)) cur.delete(col);
      else cur.add(col);
      return { ...prev, adventureId, allowedCollections: Array.from(cur) };
    });
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setImgError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1200, 0.85);
      onChange((prev) => ({ ...prev, adventureId, imageUrl: dataUrl }));
    } catch {
      setImgError('Impossible d’importer cette image.');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleUploadCustomAsset = async (
    target: 'stepTokenImageUrl' | 'completedStepImageUrl' | 'cardBackImageUrl',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVisualSlot(target);
    setImgError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 640, 0.88);
      onChange((prev) => ({
        ...prev,
        adventureId,
        [target]: dataUrl,
        ...(target === 'stepTokenImageUrl' ? { stepTokenStyle: 'custom_image' } : {}),
        ...(target === 'completedStepImageUrl' ? { completedStepStyle: 'custom_image' } : {}),
        ...(target === 'cardBackImageUrl' ? { cardBackStyle: 'custom_image' } : {}),
      }));
    } catch {
      setImgError('Impossible d’importer cette illustration.');
    } finally {
      setUploadingVisualSlot(null);
      e.target.value = '';
    }
  };

  const updateTextField = (key: keyof HomeInteractiveAdventureTexts, value: string) => {
    onChange((prev) => ({
      ...prev,
      adventureId,
      texts: {
        ...(prev.texts || {}),
        [key]: value,
      },
    }));
  };

  const minCentsPreview = parseEurInputToCents(minStr);
  const maxCentsPreview = parseEurInputToCents(maxStr);
  const boundsInvalid = minCentsPreview > maxCentsPreview;
  const datesInvalid =
    typeof norm.startsAt === 'number' &&
    typeof norm.endsAt === 'number' &&
    norm.startsAt > 0 &&
    norm.endsAt > 0 &&
    norm.startsAt > norm.endsAt;

  const handleSavePrivateBoundsOnly = async () => {
    if (boundsInvalid) {
      setPrivateSaveError('La valeur minimale ne peut pas dépasser la valeur maximale.');
      return;
    }
    setSavingPrivate(true);
    setPrivateSaveError(null);
    setPrivateSavedMsg(null);
    try {
      await saveAdminBoxPrivateConfig(adventureId, minCentsPreview, maxCentsPreview);
      setPrivateSavedMsg('Bornes confidentielles enregistrées.');
      setTimeout(() => setPrivateSavedMsg(null), 3000);
    } catch (err: any) {
      setPrivateSaveError(err?.message || 'Erreur lors de l’enregistrement des bornes.');
    } finally {
      setSavingPrivate(false);
    }
  };

  const handleRunTest = async () => {
    setTesting(true);
    setTestError(null);
    setTestResult(null);
    try {
      if (boundsInvalid) {
        setTestError('La valeur minimale ne peut pas dépasser la valeur maximale.');
        return;
      }
      const virtualProd = buildEphemeralProductFromAdventure(secId, norm);
      const res = await testAdminBoxConfig(virtualProd, {
        productId: adventureId,
        minContentValueCents: minCentsPreview,
        maxContentValueCents: maxCentsPreview,
        updatedAt: Date.now(),
      });
      setTestResult(res);
    } catch (err: any) {
      setTestError(err?.message || 'Impossible de tester les combinaisons pour le moment.');
    } finally {
      setTesting(false);
    }
  };

  const getFormattedExportJson = () =>
    JSON.stringify(
      buildInteractiveAdventureExportPayload(norm, minCentsPreview, maxCentsPreview),
      null,
      2
    );

  const handleExportJsonFile = () => {
    setJsonImportError(null);
    const jsonStr = getFormattedExportJson();
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = slugifyAdventureFilename(norm.title);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyJson = async () => {
    const jsonStr = getFormattedExportJson();
    try {
      await navigator.clipboard.writeText(jsonStr);
      setJsonCopied(true);
      setTimeout(() => setJsonCopied(false), 2200);
    } catch {
      // Fallback: open textarea pre-filled so the user can copy manually
      setJsonInputText(jsonStr);
      setJsonPanelOpen(true);
    }
  };

  const applyImportedJsonText = async (rawText: string) => {
    setJsonImportError(null);
    setJsonImportSuccess(null);
    setJsonImportWarnings([]);

    const result = parseInteractiveAdventureJson(rawText, norm);
    if (result.ok === false) {
      setJsonImportError(result.error);
      return;
    }

    onChange((prev) => ({
      ...prev,
      ...result.configPatch,
      adventureId,
    }));

    if (typeof result.configPatch.priceCents === 'number') {
      setPriceStr(formatCentsInput(result.configPatch.priceCents));
    }

    let privateSyncedNote = '';
    if (result.confidentialBounds) {
      const { minContentValueCents, maxContentValueCents } = result.confidentialBounds;
      setMinStr(formatCentsInput(minContentValueCents));
      setMaxStr(formatCentsInput(maxContentValueCents));
      if (standalonePrivateSave) {
        try {
          await saveAdminBoxPrivateConfig(
            adventureId,
            minContentValueCents,
            maxContentValueCents
          );
          privateSyncedNote = ' Bornes confidentielles synchronisées.';
        } catch {
          result.warnings.push(
            'Les bornes confidentielles ont été remplies : clique sur « Enregistrer les bornes » pour les valider côté serveur.'
          );
        }
      }
    }

    setTestResult(null);
    setTestError(null);
    setJsonImportWarnings(result.warnings);
    setJsonImportSuccess(
      `Configuration JSON appliquée avec succès !${privateSyncedNote}`
    );
    setTimeout(() => setJsonImportSuccess(null), 5000);
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setJsonInputText(content);
      void applyImportedJsonText(content);
    };
    reader.onerror = () => {
      setJsonImportError('Impossible de lire ce fichier JSON.');
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* 0. JSON Export / Import Bar */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#E5DDD0] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-start gap-2 min-w-0">
            <FileJson className="w-4 h-4 text-[#21463A] mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#1E1B18]">
                Configuration rapide par JSON (Import / Export)
              </p>
              <p className="text-[11px] text-[#5C534A]">
                Exporte cette aventure en fichier JSON, ou importe un JSON pour remplir tous les paramètres en un clic.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportJsonFile}
              className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE8DC] border border-[#D6CEC2] text-[11px] font-semibold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#21463A]" />
              <span>Exporter JSON</span>
            </button>

            <button
              type="button"
              onClick={handleCopyJson}
              className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE8DC] border border-[#D6CEC2] text-[11px] font-semibold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {jsonCopied ? (
                <Check className="w-3.5 h-3.5 text-[#1E5643]" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#5C534A]" />
              )}
              <span>{jsonCopied ? 'Copié' : 'Copier'}</span>
            </button>

            <label className="px-2.5 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#17332A] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              <span>Importer .json</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportJsonFile}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                setJsonPanelOpen((open) => {
                  const next = !open;
                  if (next && !jsonInputText.trim()) {
                    setJsonInputText(getFormattedExportJson());
                  }
                  return next;
                });
              }}
              className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[11px] font-semibold text-[#37322D] cursor-pointer whitespace-nowrap"
            >
              {jsonPanelOpen ? 'Masquer l’éditeur JSON' : 'Coller / éditer JSON'}
            </button>
          </div>
        </div>

        {jsonPanelOpen && (
          <div className="space-y-2.5 pt-2 border-t border-[#EFE7DC]">
            <textarea
              rows={9}
              spellCheck={false}
              value={jsonInputText}
              onChange={(e) => setJsonInputText(e.target.value)}
              placeholder='Colle ici ton JSON d’aventure (format exporté ou champs à plat)…'
              className="w-full px-3 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] font-postal-mono text-[11px] leading-relaxed text-[#1E1B18] focus:bg-white focus:outline-none focus:border-[#21463A]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setJsonInputText(getFormattedExportJson());
                  setJsonImportError(null);
                }}
                className="text-[11px] font-semibold text-[#5C534A] hover:text-[#1E1B18] underline underline-offset-2 cursor-pointer"
              >
                Charger la configuration actuelle
              </button>
              <button
                type="button"
                onClick={() => void applyImportedJsonText(jsonInputText)}
                className="px-3.5 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#17332A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Appliquer ce JSON</span>
              </button>
            </div>
          </div>
        )}

        {jsonImportError && (
          <p className="text-xs font-semibold text-[#C83E4D] flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{jsonImportError}</span>
          </p>
        )}

        {jsonImportSuccess && (
          <p className="text-xs font-semibold text-[#1E5643] flex items-start gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{jsonImportSuccess}</span>
          </p>
        )}

        {jsonImportWarnings.length > 0 && (
          <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[#7A4409]">
            {jsonImportWarnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        )}
      </div>

      {/* 1. Presentation & Immersive Stage Decor */}
      <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#1E1B18]">
              Thème, visuels & textes de cette aventure
            </p>
            <p className="text-[11px] text-[#5C534A]">
              Chaque aventure est 100 % indépendante : choisis un thème prêt à l’emploi ou personnalise librement chaque visuel, animation et texte.
            </p>
          </div>
        </div>

        {/* 1-Click Occasion Templates */}
        <div className="p-3 rounded-xl bg-white border border-[#E5DDD0] space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1E1B18]">
            <Sparkles className="w-3.5 h-3.5 text-[#C89238]" />
            <span>Modèles par occasion (optionnel, modifiables librement ensuite)</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ADVENTURE_OCCASION_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    ...preset.patch,
                    texts: {
                      ...(prev.texts || {}),
                      ...(preset.patch.texts || {}),
                    },
                    adventureId,
                  }))
                }
                className="px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-[#21463A] hover:text-white hover:border-[#21463A] text-[11px] font-semibold text-[#1E1B18] transition-colors cursor-pointer whitespace-nowrap"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-bold text-[#1E1B18]">Sur-titre (facultatif)</span>
            <input
              type="text"
              value={config.eyebrow ?? norm.eyebrow ?? ''}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, adventureId, eyebrow: e.target.value }))
              }
              placeholder="Événement de l’atelier"
              className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-bold text-[#1E1B18]">Titre central *</span>
            <input
              type="text"
              value={config.title ?? norm.title}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, adventureId, title: e.target.value }))
              }
              placeholder="Ex. L’Aventure des Petits Trésors"
              className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold text-[#1E1B18]"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#1E1B18]">Courte introduction</span>
          <textarea
            rows={2}
            value={config.shortDescription ?? norm.shortDescription}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                adventureId,
                shortDescription: e.target.value,
              }))
            }
            placeholder="Une phrase chaleureuse qui donne envie de lancer le jeu…"
            className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] leading-relaxed"
          />
        </label>

        {/* Backdrop Ambiance Preset */}
        <div className="space-y-1.5">
          <span className="text-xs font-bold text-[#1E1B18] block">
            Ambiance de fond de la scène
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() =>
                onChange((prev) => ({ ...prev, adventureId, backdropPreset: 'auto' }))
              }
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                norm.backdropPreset === 'auto'
                  ? 'bg-[#21463A] text-white border-[#21463A]'
                  : 'bg-white text-[#37322D] border-[#D6CEC2] hover:border-[#21463A]'
              }`}
            >
              Auto (thème du site)
            </button>
            {Object.values(ADVENTURE_BACKDROP_THEMES).map((preset) => {
              const active = norm.backdropPreset === preset.key;
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      adventureId,
                      backdropPreset: preset.key,
                    }))
                  }
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#21463A] text-white border-[#21463A]'
                      : 'bg-white text-[#37322D] border-[#D6CEC2] hover:border-[#21463A]'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${preset.swatchHex[0]} 50%, ${preset.swatchHex[1]} 50%)`,
                    }}
                  />
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Decorative Motifs + Gift Box Palette */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-[#1E1B18] block">
              Éléments décoratifs animés
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ADVENTURE_DECOR_OPTIONS.map((opt) => {
                const active = norm.decorStyle === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        adventureId,
                        decorStyle: opt.key,
                      }))
                    }
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#21463A] text-white border-[#21463A]'
                        : 'bg-white text-[#37322D] border-[#D6CEC2] hover:border-[#21463A]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-bold text-[#1E1B18] block">
              Palette des visuels illustrés
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(ADVENTURE_GIFT_PALETTES) as AdventureGiftPaletteKey[]).map(
                (palKey) => {
                  const pal = ADVENTURE_GIFT_PALETTES[palKey];
                  const active = norm.giftPalette === palKey;
                  return (
                    <button
                      key={palKey}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          adventureId,
                          giftPalette: palKey,
                        }))
                      }
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#21463A] text-white border-[#21463A]'
                          : 'bg-white text-[#37322D] border-[#D6CEC2] hover:border-[#21463A]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${pal.sets[0].boxFill} 45%, ${pal.sets[0].ribbon} 55%)`,
                        }}
                      />
                      <span>{pal.label}</span>
                    </button>
                  );
                }
              )}
            </div>
          </div>
        </div>

        {/* Step Illustration + Completed Step Visual + Card Back + Step Animation */}
        <div className="pt-3 border-t border-[#EAE2D6] space-y-4">
          {/* A. Illustration de chaque étape */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-[#1E1B18] block">
              Illustration représentant chaque étape
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ADVENTURE_STEP_TOKEN_OPTIONS.map((opt) => {
                const active = norm.stepTokenStyle === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        adventureId,
                        stepTokenStyle: opt.key,
                      }))
                    }
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#21463A] text-white border-[#21463A]'
                        : 'bg-white text-[#37322D] border-[#D6CEC2] hover:border-[#21463A]'
                    }`}
                  >
                    {opt.label}
                    <span className="opacity-70 ml-1 font-normal">({opt.hint})</span>
                  </button>
                );
              })}
            </div>
            {(norm.stepTokenStyle === 'custom_image' || Boolean(norm.stepTokenImageUrl)) && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-3 rounded-xl bg-white border border-[#E5DDD0]">
                <div className="w-14 h-14 rounded-xl bg-[#FAF7F2] border border-[#D6CEC2] flex items-center justify-center overflow-hidden shrink-0">
                  {norm.stepTokenImageUrl ? (
                    <img
                      src={getOptimizedProductImageUrl(norm.stepTokenImageUrl)}
                      alt=""
                      className="w-12 h-12 object-contain"
                    />
                  ) : (
                    <ImagePlus className="w-5 h-5 text-[#8E8478]" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5 w-full">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-2.5 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#19372D] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>
                        {uploadingVisualSlot === 'stepTokenImageUrl'
                          ? 'Import…'
                          : 'Importer mon image d’étape'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={Boolean(uploadingVisualSlot)}
                        onChange={(e) => void handleUploadCustomAsset('stepTokenImageUrl', e)}
                        className="hidden"
                      />
                    </label>
                    {norm.stepTokenImageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            adventureId,
                            stepTokenImageUrl: '',
                            stepTokenStyle: 'star_medallion',
                          }))
                        }
                        className="px-2 py-1 rounded-lg bg-[#FAF7F2] border border-[#D6CEC2] text-[11px] font-semibold text-[#5C534A] hover:text-[#C83E4D] cursor-pointer"
                      >
                        Retirer
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    value={
                      norm.stepTokenImageUrl && !norm.stepTokenImageUrl.startsWith('data:')
                        ? norm.stepTokenImageUrl
                        : ''
                    }
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        adventureId,
                        stepTokenImageUrl: e.target.value.trim(),
                        stepTokenStyle: e.target.value.trim()
                          ? 'custom_image'
                          : prev.stepTokenStyle,
                      }))
                    }
                    placeholder="Ou coller l’URL d’une illustration PNG / SVG…"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] text-[11px] text-[#1E1B18]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* B. Visuel des étapes terminées + Animation */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-[#1E1B18] block">
                Visuel des étapes terminées
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ADVENTURE_COMPLETED_STEP_OPTIONS.map((opt) => {
                  const active = norm.completedStepStyle === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          adventureId,
                          completedStepStyle: opt.key,
                        }))
                      }
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#21463A] text-white border-[#21463A]'
                          : 'bg-white text-[#37322D] border-[#D6CEC2] hover:border-[#21463A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {norm.completedStepStyle === 'custom_image' && (
                <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-[#E5DDD0] mt-2">
                  <div className="w-11 h-11 rounded-lg bg-[#FAF7F2] border border-[#D6CEC2] flex items-center justify-center overflow-hidden shrink-0">
                    {norm.completedStepImageUrl ? (
                      <img
                        src={getOptimizedProductImageUrl(norm.completedStepImageUrl)}
                        alt=""
                        className="w-9 h-9 object-contain"
                      />
                    ) : (
                      <ImagePlus className="w-4 h-4 text-[#8E8478]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <label className="px-2.5 py-1 rounded-lg bg-[#21463A] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                      <UploadCloud className="w-3 h-3" />
                      <span>
                        {uploadingVisualSlot === 'completedStepImageUrl'
                          ? 'Import…'
                          : 'Importer image terminée'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={Boolean(uploadingVisualSlot)}
                        onChange={(e) =>
                          void handleUploadCustomAsset('completedStepImageUrl', e)
                        }
                        className="hidden"
                      />
                    </label>
                    <input
                      type="url"
                      value={
                        norm.completedStepImageUrl &&
                        !norm.completedStepImageUrl.startsWith('data:')
                          ? norm.completedStepImageUrl
                          : ''
                      }
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          adventureId,
                          completedStepImageUrl: e.target.value.trim(),
                        }))
                      }
                      placeholder="Ou URL image étape terminée…"
                      className="w-full px-2 py-1 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] text-[11px]"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-bold text-[#1E1B18] block">
                Animation des visuels d’étape
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ADVENTURE_ANIMATION_OPTIONS.map((opt) => {
                  const active = norm.stepAnimationStyle === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          adventureId,
                          stepAnimationStyle: opt.key,
                        }))
                      }
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#21463A] text-white border-[#21463A]'
                          : 'bg-white text-[#37322D] border-[#D6CEC2] hover:border-[#21463A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* C. Dos des cartes à révéler */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-[#1E1B18] block">
              Dos des cartes à révéler
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ADVENTURE_CARD_BACK_OPTIONS.map((opt) => {
                const active = norm.cardBackStyle === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        adventureId,
                        cardBackStyle: opt.key,
                      }))
                    }
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#21463A] text-white border-[#21463A]'
                        : 'bg-white text-[#37322D] border-[#D6CEC2] hover:border-[#21463A]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {(norm.cardBackStyle === 'custom_image' || Boolean(norm.cardBackImageUrl)) && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-3 rounded-xl bg-white border border-[#E5DDD0]">
                <div className="w-12 h-16 rounded-lg bg-[#FAF7F2] border border-[#D6CEC2] flex items-center justify-center overflow-hidden shrink-0">
                  {norm.cardBackImageUrl ? (
                    <img
                      src={getOptimizedProductImageUrl(norm.cardBackImageUrl)}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImagePlus className="w-4 h-4 text-[#8E8478]" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5 w-full">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-2.5 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#19372D] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>
                        {uploadingVisualSlot === 'cardBackImageUrl'
                          ? 'Import…'
                          : 'Importer mon dos de carte'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={Boolean(uploadingVisualSlot)}
                        onChange={(e) => void handleUploadCustomAsset('cardBackImageUrl', e)}
                        className="hidden"
                      />
                    </label>
                    {norm.cardBackImageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            adventureId,
                            cardBackImageUrl: '',
                            cardBackStyle: 'stars',
                          }))
                        }
                        className="px-2 py-1 rounded-lg bg-[#FAF7F2] border border-[#D6CEC2] text-[11px] font-semibold text-[#5C534A] hover:text-[#C83E4D] cursor-pointer"
                      >
                        Retirer
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    value={
                      norm.cardBackImageUrl && !norm.cardBackImageUrl.startsWith('data:')
                        ? norm.cardBackImageUrl
                        : ''
                    }
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        adventureId,
                        cardBackImageUrl: e.target.value.trim(),
                        cardBackStyle: e.target.value.trim()
                          ? 'custom_image'
                          : prev.cardBackStyle,
                      }))
                    }
                    placeholder="Ou coller l’URL d’un visuel de dos de carte…"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] text-[11px] text-[#1E1B18]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Custom Background Image upload + URL */}
        <div className="pt-1 border-t border-[#EAE2D6] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#1E1B18]">
              Image de décor de fond personnalisée (facultative)
            </span>
            {norm.imageUrl && (
              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-white border border-[#D6CEC2]">
                {(['soft', 'balanced', 'deep'] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        adventureId,
                        backdropOverlay: level,
                      }))
                    }
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors cursor-pointer ${
                      norm.backdropOverlay === level
                        ? 'bg-[#21463A] text-white'
                        : 'text-[#5C534A] hover:text-[#1E1B18]'
                    }`}
                  >
                    {level === 'soft' ? 'Voile doux' : level === 'balanced' ? 'Voile équilibré' : 'Voile intense'}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-3.5 items-start">
            <div className="w-full sm:w-36 aspect-[16/9] rounded-xl bg-white border border-[#D6CEC2] overflow-hidden shrink-0 flex items-center justify-center">
              {norm.imageUrl ? (
                <img
                  src={getOptimizedProductImageUrl(norm.imageUrl)}
                  alt={norm.title}
                  referrerPolicy="no-referrer"
                  onError={(e) => handleOptimizedImageError(e, norm.imageUrl)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center p-2 text-[#8E8478]">
                  <ImagePlus className="w-5 h-5 mx-auto mb-0.5" />
                  <span className="text-[10px] block">Décor 16:9</span>
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-2 w-full">
              <div className="flex flex-wrap items-center gap-2">
                <label className="px-3 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#19372D] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>{uploadingImg ? 'Import…' : 'Importer un décor de fond'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingImg}
                    onChange={handleUploadImage}
                    className="hidden"
                  />
                </label>
                {norm.imageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({ ...prev, adventureId, imageUrl: '' }))
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[11px] font-semibold text-[#5C534A] hover:text-[#C83E4D] cursor-pointer whitespace-nowrap"
                  >
                    Retirer l’image
                  </button>
                )}
              </div>
              <input
                type="url"
                value={norm.imageUrl && !norm.imageUrl.startsWith('data:') ? norm.imageUrl : ''}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    adventureId,
                    imageUrl: e.target.value.trim(),
                  }))
                }
                placeholder={
                  norm.imageUrl?.startsWith('data:')
                    ? 'Image de décor importée (ou colle une URL ici)'
                    : 'Ou coller l’URL d’un décor illustré…'
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18]"
              />
              {imgError && <p className="text-[11px] font-semibold text-[#C83E4D]">{imgError}</p>}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-bold text-[#1E1B18]">Texte du bouton de lancement</span>
            <input
              type="text"
              value={config.ctaLabel ?? norm.ctaLabel ?? ''}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, adventureId, ctaLabel: e.target.value }))
              }
              placeholder="Je commence l’aventure"
              className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold text-[#1E1B18]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-bold text-[#1E1B18]">
              Mention sous le bouton (ex. {'{nombre}'} créations à découvrir)
            </span>
            <input
              type="text"
              value={config.texts?.subCtaCaption ?? norm.texts.subCtaCaption}
              onChange={(e) => updateTextField('subCtaCaption', e.target.value)}
              placeholder={DEFAULT_ADVENTURE_TEXTS.subCtaCaption}
              className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18]"
            />
          </label>
        </div>

        {/* Full Texts & Dynamic Variables Editor */}
        <div className="pt-2 border-t border-[#EAE2D6]">
          <button
            type="button"
            onClick={() => setTextsEditorOpen((o) => !o)}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#F5EFE6] border border-[#D6CEC2] text-xs font-bold text-[#1E1B18] cursor-pointer transition-colors"
          >
            <span>
              Personnaliser tous les textes du jeu, consignes, boutons et écran final
            </span>
            <span className="text-[11px] font-semibold text-[#21463A] whitespace-nowrap">
              {textsEditorOpen ? 'Masquer' : 'Ouvrir'}
            </span>
          </button>

          {textsEditorOpen && (
            <div className="mt-3 p-3.5 rounded-xl bg-white border border-[#E5DDD0] space-y-4">
              <p className="text-[11px] text-[#5C534A] leading-relaxed">
                Variables dynamiques disponibles dans tous les champs :{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#FAF7F2] border border-[#E5DDD0] font-postal-mono text-[#21463A]">
                  {'{nombre}'}
                </code>{' '}
                (total),{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#FAF7F2] border border-[#E5DDD0] font-postal-mono text-[#21463A]">
                  {'{etape}'}
                </code>{' '}
                (étape en cours),{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#FAF7F2] border border-[#E5DDD0] font-postal-mono text-[#21463A]">
                  {'{restant}'}
                </code>{' '}
                (étapes restantes).
              </p>

              {/* Step headings & instructions */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#21463A]">
                  Consignes & progression dans le jeu
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Indicateur d’étape
                    </span>
                    <input
                      type="text"
                      value={config.texts?.stepProgressTemplate ?? norm.texts.stepProgressTemplate}
                      onChange={(e) => updateTextField('stepProgressTemplate', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.stepProgressTemplate}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Message de progression (facultatif)
                    </span>
                    <input
                      type="text"
                      value={config.texts?.stepProgressMessage ?? norm.texts.stepProgressMessage}
                      onChange={(e) => updateTextField('stepProgressMessage', e.target.value)}
                      placeholder="Ex. Encore {restant} à sélectionner"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Titre de la 1re étape
                    </span>
                    <input
                      type="text"
                      value={config.texts?.firstStepHeading ?? norm.texts.firstStepHeading}
                      onChange={(e) => updateTextField('firstStepHeading', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.firstStepHeading}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Titre des étapes suivantes
                    </span>
                    <input
                      type="text"
                      value={config.texts?.stepHeadingTemplate ?? norm.texts.stepHeadingTemplate}
                      onChange={(e) => updateTextField('stepHeadingTemplate', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.stepHeadingTemplate}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Titre de la dernière étape
                    </span>
                    <input
                      type="text"
                      value={config.texts?.lastStepHeading ?? norm.texts.lastStepHeading}
                      onChange={(e) => updateTextField('lastStepHeading', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.lastStepHeading}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Consigne sous le titre
                    </span>
                    <input
                      type="text"
                      value={config.texts?.stepInstruction ?? norm.texts.stepInstruction}
                      onChange={(e) => updateTextField('stepInstruction', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.stepInstruction}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                </div>
              </div>

              {/* Buttons: reroll, search, navigation */}
              <div className="space-y-2.5 pt-2 border-t border-[#EFE7DC]">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#21463A]">
                  Boutons de relance, sélection & recherche
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">Bouton de relance</span>
                    <input
                      type="text"
                      value={config.texts?.rerollButtonLabel ?? norm.texts.rerollButtonLabel}
                      onChange={(e) => updateTextField('rerollButtonLabel', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.rerollButtonLabel}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">Relances épuisées</span>
                    <input
                      type="text"
                      value={config.texts?.rerollExhaustedLabel ?? norm.texts.rerollExhaustedLabel}
                      onChange={(e) => updateTextField('rerollExhaustedLabel', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.rerollExhaustedLabel}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">Champ recherche</span>
                    <input
                      type="text"
                      value={config.texts?.searchPlaceholder ?? norm.texts.searchPlaceholder}
                      onChange={(e) => updateTextField('searchPlaceholder', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.searchPlaceholder}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">Étape précédente</span>
                    <input
                      type="text"
                      value={config.texts?.previousStepLabel ?? norm.texts.previousStepLabel}
                      onChange={(e) => updateTextField('previousStepLabel', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.previousStepLabel}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Bouton modifier un choix
                    </span>
                    <input
                      type="text"
                      value={config.texts?.changeSelectionLabel ?? norm.texts.changeSelectionLabel}
                      onChange={(e) => updateTextField('changeSelectionLabel', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.changeSelectionLabel}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Bouton tout recommencer
                    </span>
                    <input
                      type="text"
                      value={config.texts?.restartButtonLabel ?? norm.texts.restartButtonLabel}
                      onChange={(e) => updateTextField('restartButtonLabel', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.restartButtonLabel}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                </div>
              </div>

              {/* Mode chooser */}
              <div className="space-y-2.5 pt-2 border-t border-[#EFE7DC]">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#21463A]">
                  Fenêtre de choix du mode
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Surtitre choix du mode
                    </span>
                    <input
                      type="text"
                      value={config.texts?.modeChooserEyebrow ?? norm.texts.modeChooserEyebrow}
                      onChange={(e) => updateTextField('modeChooserEyebrow', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.modeChooserEyebrow}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Titre mode personnalisé
                    </span>
                    <input
                      type="text"
                      value={config.texts?.customModeTitle ?? norm.texts.customModeTitle}
                      onChange={(e) => updateTextField('customModeTitle', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.customModeTitle}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Bouton mode personnalisé
                    </span>
                    <input
                      type="text"
                      value={config.texts?.customModeButtonLabel ?? norm.texts.customModeButtonLabel}
                      onChange={(e) => updateTextField('customModeButtonLabel', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.customModeButtonLabel}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Description mode personnalisé
                    </span>
                    <input
                      type="text"
                      value={config.texts?.customModeDescription ?? norm.texts.customModeDescription}
                      onChange={(e) => updateTextField('customModeDescription', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.customModeDescription}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Intitulé mode surprise
                    </span>
                    <input
                      type="text"
                      value={config.surpriseCtaLabel ?? norm.surpriseCtaLabel ?? ''}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          adventureId,
                          surpriseCtaLabel: e.target.value,
                        }))
                      }
                      placeholder="Surprise intégrale"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Bouton mode surprise
                    </span>
                    <input
                      type="text"
                      value={
                        config.texts?.surpriseModeButtonLabel ?? norm.texts.surpriseModeButtonLabel
                      }
                      onChange={(e) => updateTextField('surpriseModeButtonLabel', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.surpriseModeButtonLabel}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Description mode surprise
                    </span>
                    <input
                      type="text"
                      value={config.texts?.surpriseModeDescription ?? norm.texts.surpriseModeDescription}
                      onChange={(e) => updateTextField('surpriseModeDescription', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.surpriseModeDescription}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                </div>
              </div>

              {/* Final celebration screen */}
              <div className="space-y-2.5 pt-2 border-t border-[#EFE7DC]">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#21463A]">
                  Écran final & félicitations
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Titre de félicitations
                    </span>
                    <input
                      type="text"
                      value={config.texts?.finalCongratsTitle ?? norm.texts.finalCongratsTitle}
                      onChange={(e) => updateTextField('finalCongratsTitle', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.finalCongratsTitle}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Bouton final d’ajout au panier
                    </span>
                    <input
                      type="text"
                      value={config.texts?.finalAddToCartLabel ?? norm.texts.finalAddToCartLabel}
                      onChange={(e) => updateTextField('finalAddToCartLabel', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.finalAddToCartLabel}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Message de l’écran final
                    </span>
                    <input
                      type="text"
                      value={
                        config.texts?.finalCongratsSubtitle ?? norm.texts.finalCongratsSubtitle
                      }
                      onChange={(e) => updateTextField('finalCongratsSubtitle', e.target.value)}
                      placeholder={DEFAULT_ADVENTURE_TEXTS.finalCongratsSubtitle}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Pricing, Creation Count, Diversity, Rerolls, Packaging Weight */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#1E1B18]">Prix de vente (€) *</span>
          <input
            type="text"
            inputMode="decimal"
            value={priceStr}
            onChange={(e) => {
              const v = e.target.value;
              setPriceStr(v);
              onChange((prev) => ({
                ...prev,
                adventureId,
                priceCents: parseEurInputToCents(v),
              }));
            }}
            placeholder="19,90"
            className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-sm font-bold text-[#1E1B18] tabular-nums"
          />
          <span className="text-[11px] text-[#6E655B]">
            Affiché au client : {formatPriceCents(norm.priceCents, currency)}
          </span>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#1E1B18]">Nombre de créations *</span>
          <input
            type="number"
            min={1}
            max={50}
            value={norm.requiredCount}
            onChange={(e) => {
              const nextCount = Math.max(
                1,
                Math.min(50, Math.round(Number(e.target.value || 1)))
              );
              onChange((prev) => ({
                ...prev,
                adventureId,
                requiredCount: nextCount,
                minDistinctFormats: Math.min(nextCount, prev.minDistinctFormats ?? 2),
              }));
            }}
            className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-sm font-bold text-[#1E1B18] tabular-nums"
          />
          <span className="text-[11px] text-[#6E655B]">1 étape par création à choisir</span>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#1E1B18]">
            Formats différents minimum *
          </span>
          <input
            type="number"
            min={1}
            max={norm.requiredCount}
            value={norm.minDistinctFormats}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                adventureId,
                minDistinctFormats: Math.max(
                  1,
                  Math.min(norm.requiredCount, Math.round(Number(e.target.value || 1)))
                ),
              }))
            }
            className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-sm font-bold text-[#1E1B18] tabular-nums"
          />
          <span className="text-[11px] text-[#6E655B]">Garantit la variété des formats</span>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#1E1B18]">Nombre de relances</span>
          <input
            type="number"
            min={0}
            max={20}
            value={norm.maxRerolls}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                adventureId,
                maxRerolls: Math.max(0, Math.min(20, Math.round(Number(e.target.value || 0)))),
              }))
            }
            className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-sm font-bold text-[#1E1B18] tabular-nums"
          />
          <span className="text-[11px] text-[#6E655B]">
            0 = désactivé · 3 par défaut
          </span>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#1E1B18]">
            Poids de l’emballage (g)
          </span>
          <input
            type="number"
            min={0}
            max={5000}
            value={norm.packagingWeightGrams}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                adventureId,
                packagingWeightGrams: Math.max(0, Math.round(Number(e.target.value || 0))),
              }))
            }
            className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-sm font-bold text-[#1E1B18] tabular-nums"
          />
          <span className="text-[11px] text-[#6E655B]">
            Ajouté au poids des créations choisies
          </span>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#1E1B18]">
            Max par format (facultatif)
          </span>
          <input
            type="number"
            min={1}
            max={50}
            placeholder="Illimité"
            value={norm.maxPerFormat ?? ''}
            onChange={(e) => {
              const rawVal = e.target.value.trim();
              onChange((prev) => ({
                ...prev,
                adventureId,
                maxPerFormat: rawVal
                  ? Math.max(1, Math.min(50, Math.round(Number(rawVal))))
                  : undefined,
              }));
            }}
            className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-sm font-bold text-[#1E1B18] tabular-nums"
          />
          <span className="text-[11px] text-[#6E655B]">Laisse vide pour illimité</span>
        </label>
      </div>

      {/* 3. Confidential Internal Content Value Bounds (Admin-only, never exposed to visitors) */}
      <div className="p-4 rounded-2xl bg-[#FFF6F2] border border-[#EBCAC0] space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <Lock className="w-4 h-4 text-[#992230] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-bold text-[#992230]">
                Valeur minimale et maximale du contenu (100 % confidentiel — côté serveur uniquement)
              </p>
              <p className="text-[11px] text-[#5C534A]">
                Jamais visible ni accessible aux clients. L’algorithme filtre les combinaisons compatibles selon cette fourchette.
              </p>
            </div>
          </div>
          {standalonePrivateSave && (
            <button
              type="button"
              disabled={savingPrivate || boundsInvalid}
              onClick={handleSavePrivateBoundsOnly}
              className="px-3 py-1.5 rounded-lg bg-[#992230] hover:bg-[#7D1A26] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {savingPrivate ? 'Enregistrement…' : 'Enregistrer les bornes'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-bold text-[#1E1B18]">
              Valeur minimale du contenu (€) *
            </span>
            <input
              type="text"
              inputMode="decimal"
              disabled={loadingPrivate}
              value={minStr}
              onChange={(e) => setMinStr(e.target.value)}
              placeholder="18,00"
              className="w-full px-3 py-2 rounded-xl border border-[#E2C2B8] bg-white text-sm font-bold text-[#1E1B18] tabular-nums"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-bold text-[#1E1B18]">
              Valeur maximale du contenu (€) *
            </span>
            <input
              type="text"
              inputMode="decimal"
              disabled={loadingPrivate}
              value={maxStr}
              onChange={(e) => setMaxStr(e.target.value)}
              placeholder="25,00"
              className="w-full px-3 py-2 rounded-xl border border-[#E2C2B8] bg-white text-sm font-bold text-[#1E1B18] tabular-nums"
            />
          </label>
        </div>

        {boundsInvalid && (
          <p className="text-xs font-bold text-[#C83E4D] flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>La valeur minimale ne peut pas dépasser la valeur maximale.</span>
          </p>
        )}
        {privateSaveError && (
          <p className="text-xs font-semibold text-[#C83E4D]">{privateSaveError}</p>
        )}
        {privateSavedMsg && (
          <p className="text-xs font-semibold text-[#1E5643]">{privateSavedMsg}</p>
        )}
      </div>

      {/* 4. Modes & Duplicate Design Rule */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] cursor-pointer">
          <input
            type="checkbox"
            checked={norm.allowCustomMode}
            onChange={(e) => {
              const checked = e.target.checked;
              onChange((prev) => ({
                ...prev,
                adventureId,
                allowCustomMode: checked,
                allowSurpriseMode: checked ? prev.allowSurpriseMode !== false : true,
              }));
            }}
            className="mt-0.5 w-4 h-4 accent-[#21463A] shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1E1B18]">Mode personnalisé</p>
            <p className="text-[11px] text-[#5C534A]">
              Jeu interactif étape par étape
            </p>
          </div>
        </label>

        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] cursor-pointer">
          <input
            type="checkbox"
            checked={norm.allowSurpriseMode}
            onChange={(e) => {
              const checked = e.target.checked;
              onChange((prev) => ({
                ...prev,
                adventureId,
                allowSurpriseMode: checked,
                allowCustomMode: checked ? prev.allowCustomMode !== false : true,
              }));
            }}
            className="mt-0.5 w-4 h-4 accent-[#C83E4D] shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1E1B18]">Mode surprise</p>
            <p className="text-[11px] text-[#5C534A]">
              Tirage secret aléatoire
            </p>
          </div>
        </label>

        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] cursor-pointer">
          <input
            type="checkbox"
            checked={norm.allowDuplicateDesigns}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                adventureId,
                allowDuplicateDesigns: e.target.checked,
              }))
            }
            className="mt-0.5 w-4 h-4 accent-[#21463A] shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1E1B18]">Autoriser les doublons</p>
            <p className="text-[11px] text-[#5C534A]">
              Même dessin possible à plusieurs étapes
            </p>
          </div>
        </label>
      </div>

      {/* 5. Allowed Formats */}
      <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#1E1B18]">Formats autorisés</p>
            <p className="text-[11px] text-[#5C534A]">
              Laisse tout décoché pour autoriser tous les formats du catalogue.
            </p>
          </div>
          {norm.allowedFormats.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onChange((prev) => ({ ...prev, adventureId, allowedFormats: [] }))
              }
              className="text-[11px] font-semibold text-[#5C534A] hover:text-[#1E1B18] underline cursor-pointer"
            >
              Tout autoriser
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {centralizedFormats.map((fmt) => {
            const selected = norm.allowedFormats.includes(fmt.plural);
            return (
              <button
                key={fmt.key}
                type="button"
                onClick={() => handleToggleFormat(fmt.plural)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#21463A] text-white border-[#21463A]'
                    : 'bg-white text-[#37322D] border-[#D6CEC2] hover:border-[#21463A]'
                }`}
              >
                {fmt.plural}
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. Allowed Collections */}
      {collectionChoices.length > 0 && (
        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#1E1B18]">Collections autorisées</p>
              <p className="text-[11px] text-[#5C534A]">
                Laisse tout décoché pour inclure toutes les collections du catalogue.
              </p>
            </div>
            {norm.allowedCollections.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({ ...prev, adventureId, allowedCollections: [] }))
                }
                className="text-[11px] font-semibold text-[#5C534A] hover:text-[#1E1B18] underline cursor-pointer"
              >
                Toutes les collections
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {collectionChoices.map((col) => {
              const selected = norm.allowedCollections.includes(col);
              return (
                <button
                  key={col}
                  type="button"
                  onClick={() => handleToggleCollection(col)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#21463A] text-white border-[#21463A]'
                      : 'bg-white text-[#37322D] border-[#D6CEC2] hover:border-[#21463A]'
                  }`}
                >
                  {col}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 7. Optional Visibility Dates */}
      <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#1E1B18]">
              Dates de visibilité (facultatif)
            </p>
            <p className="text-[11px] text-[#5C534A]">
              En dehors de cette période, l’aventure se masque automatiquement aux visiteurs.
            </p>
          </div>
          {(norm.startsAt || norm.endsAt) && (
            <button
              type="button"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  adventureId,
                  startsAt: undefined,
                  endsAt: undefined,
                }))
              }
              className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[11px] font-semibold text-[#5C534A] cursor-pointer whitespace-nowrap"
            >
              Effacer les dates
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#37322D]">Début d’affichage</span>
            <input
              type="datetime-local"
              value={toDatetimeLocalValue(norm.startsAt)}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  adventureId,
                  startsAt: fromDatetimeLocalValue(e.target.value),
                }))
              }
              className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-postal-mono text-[#1E1B18]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#37322D]">Fin d’affichage</span>
            <input
              type="datetime-local"
              value={toDatetimeLocalValue(norm.endsAt)}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  adventureId,
                  endsAt: fromDatetimeLocalValue(e.target.value),
                }))
              }
              className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-postal-mono text-[#1E1B18]"
            />
          </label>
        </div>

        {datesInvalid && (
          <p className="text-xs font-semibold text-[#C83E4D] flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>La date de début ne peut pas être postérieure à la date de fin.</span>
          </p>
        )}
      </div>

      {/* 8. Live Engine Diagnostic Test */}
      <div className="p-4 rounded-2xl bg-white border border-[#E5DDD0] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#1E1B18]">
              Vérification des combinaisons avec les stocks réels
            </p>
            <p className="text-[11px] text-[#5C534A]">
              Teste immédiatement que les stocks, formats et bornes de valeur permettent de composer l’aventure.
            </p>
          </div>
          <button
            type="button"
            disabled={testing || boundsInvalid}
            onClick={handleRunTest}
            className="px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {testing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FlaskConical className="w-3.5 h-3.5" />
            )}
            <span>{testing ? 'Analyse…' : 'Tester les combinaisons'}</span>
          </button>
        </div>

        {testError && (
          <p className="text-xs font-semibold text-[#C83E4D]">{testError}</p>
        )}

        {testResult && (
          <div
            className={`p-3.5 rounded-xl border text-xs space-y-2 ${
              testResult.diagnostic.available
                ? 'bg-[#EEF6F3] border-[#C5DFD4] text-[#1D3E33]'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <p className="font-bold flex items-center gap-1.5">
              {testResult.diagnostic.available ? (
                <CheckCircle2 className="w-4 h-4 text-[#21463A] shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#C83E4D] shrink-0" />
              )}
              <span>
                {testResult.diagnostic.available
                  ? 'Aventure prête ! Des combinaisons valides existent avec tes stocks actuels.'
                  : 'Aucune combinaison valide avec ces paramètres.'}
              </span>
            </p>

            <p className="text-[11px] tabular-nums">
              Créations éligibles : <strong>{testResult.diagnostic.eligibleCandidateCount}</strong> ·
              Dessins distincts : <strong>{testResult.diagnostic.distinctArtworksCount}</strong> ·
              Formats : <strong>{testResult.diagnostic.distinctFormatsCount}</strong> · Fourchette
              possible :{' '}
              <strong>
                {formatPriceCents(testResult.diagnostic.minPossibleSumCents, currency)}
              </strong>{' '}
              à{' '}
              <strong>
                {formatPriceCents(testResult.diagnostic.maxPossibleSumCents, currency)}
              </strong>
            </p>

            {testResult.diagnostic.reasons.length > 0 && (
              <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                {testResult.diagnostic.reasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            )}

            {testResult.sampleCompositions.length > 0 && (
              <div className="pt-1 border-t border-black/10 space-y-1 text-[11px]">
                <p className="font-semibold">Exemples de compositions générées :</p>
                {testResult.sampleCompositions.slice(0, 2).map((s, idx) => (
                  <p key={idx} className="leading-snug">
                    • {s.items.join(', ')} (
                    <span className="tabular-nums font-semibold">
                      {formatPriceCents(s.internalValueCents, currency)}
                    </span>
                    , {s.totalWeightGrams} g)
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export interface HomeInteractiveAdventureSectionProps {
  secId: string;
  config?: HomeInteractiveAdventureConfig;
  shopProducts: ShopProduct[];
  storeSettings?: ShopStoreSettings;
  currency?: string;
  nowMs?: number;
  isAdmin?: boolean;
  isDraftWorkspace?: boolean;
  editMode?: boolean;
  onUpdateConfigDirect?: (
    updater: (prev: HomeInteractiveAdventureConfig) => HomeInteractiveAdventureConfig
  ) => void;
  onQuickSaveConfig?: (
    nextConfig: HomeInteractiveAdventureConfig
  ) => Promise<void> | void;
  onAddBoxToCart?: (item: ShopCartItem, replaceCartLineId?: string) => void;
  onOpenCart?: () => void;
}

export const HomeInteractiveAdventureSection: React.FC<
  HomeInteractiveAdventureSectionProps
> = ({
  secId,
  config,
  shopProducts,
  storeSettings,
  currency = 'EUR',
  nowMs = Date.now(),
  isAdmin = false,
  isDraftWorkspace = false,
  editMode = false,
  onUpdateConfigDirect,
  onQuickSaveConfig,
  onAddBoxToCart,
  onOpenCart,
}) => {
  const theme = useSiteTheme();
  const isNoelTheme = theme === 'noel';
  const isWinterTheme = theme === 'hiver';

  const norm = useMemo(() => normalizeAdventureConfig(secId, config), [secId, config]);
  const virtualProduct = useMemo(
    () => buildEphemeralProductFromAdventure(secId, norm),
    [secId, norm]
  );
  const pricing = useMemo(
    () => resolveProductPricing(virtualProduct, undefined, [], nowMs),
    [virtualProduct, nowMs]
  );

  const scheduleStatus = getAdventureScheduleStatus(norm, nowMs);

  const [isModeChooserOpen, setIsModeChooserOpen] = useState(false);
  const [isGameModalOpen, setIsGameModalOpen] = useState(false);
  const [isSurpriseModalOpen, setIsSurpriseModalOpen] = useState(false);
  const [imageBroken, setImageBroken] = useState(false);

  // Close mode chooser cleanly on Escape
  useEffect(() => {
    if (!isModeChooserOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsModeChooserOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModeChooserOpen]);

  // Quick config modal state (allows full standalone adventure editing right from the homepage)
  const [quickConfigOpen, setQuickConfigOpen] = useState(false);
  const [quickDraft, setQuickDraft] = useState<HomeInteractiveAdventureConfig>(norm);
  const [quickMinStr, setQuickMinStr] = useState<string>('18,00');
  const [quickMaxStr, setQuickMaxStr] = useState<string>('25,00');
  const [savingQuick, setSavingQuick] = useState(false);
  const [quickSaveError, setQuickSaveError] = useState<string | null>(null);

  const effectiveRawImageUrl = (norm.imageUrl || '').trim();
  useEffect(() => {
    setImageBroken(false);
  }, [effectiveRawImageUrl]);

  const standaloneAdventureSnapshot = useMemo(
    () => ({
      adventureId: norm.adventureId,
      title: norm.title,
      priceCents: norm.priceCents,
      ...(norm.imageUrl ? { imageUrl: norm.imageUrl } : {}),
      packagingWeightGrams: norm.packagingWeightGrams,
    }),
    [norm.adventureId, norm.title, norm.priceCents, norm.imageUrl, norm.packagingWeightGrams]
  );

  const session = useCustomBoxSession({
    product: virtualProduct,
    enabled: Boolean(isModeChooserOpen || isGameModalOpen || isSurpriseModalOpen),
    maxRerolls: norm.maxRerolls,
    standaloneAdventure: standaloneAdventureSnapshot,
    adventureConfig: norm,
    isDraftWorkspace,
    onAddBoxToCart: (item, replaceId) => {
      onAddBoxToCart?.(item, replaceId);
      onOpenCart?.();
    },
  });

  // Automatically hide for public visitors outside visibility window
  if (!isAdmin && !isDraftWorkspace && scheduleStatus !== 'active') {
    return null;
  }

  const openQuickConfig = () => {
    setQuickDraft(norm);
    setQuickSaveError(null);
    setQuickConfigOpen(true);
  };

  const handleSaveQuickModal = async () => {
    const minCents = parseEurInputToCents(quickMinStr);
    const maxCents = parseEurInputToCents(quickMaxStr);
    if (minCents > maxCents) {
      setQuickSaveError('La valeur minimale ne peut pas dépasser la valeur maximale.');
      return;
    }
    const cleanNext = normalizeAdventureConfig(secId, quickDraft);
    if (
      cleanNext.startsAt &&
      cleanNext.endsAt &&
      cleanNext.startsAt > cleanNext.endsAt
    ) {
      setQuickSaveError('La date de début ne peut pas être postérieure à la date de fin.');
      return;
    }
    setSavingQuick(true);
    setQuickSaveError(null);
    try {
      await saveAdminBoxPrivateConfig(cleanNext.adventureId, minCents, maxCents);
      if (onQuickSaveConfig) {
        await onQuickSaveConfig(cleanNext);
      } else {
        onUpdateConfigDirect?.(() => cleanNext);
      }
      setQuickConfigOpen(false);
    } catch (err: any) {
      setQuickSaveError(
        err?.message || 'Impossible d’enregistrer les paramètres de cette aventure.'
      );
    } finally {
      setSavingQuick(false);
    }
  };

  const stageTheme = resolveAdventureStageTheme(norm.backdropPreset, theme);
  const displayImageUrl = effectiveRawImageUrl
    ? getOptimizedProductImageUrl(effectiveRawImageUrl)
    : '';
  const hasCustomBackdropImage = Boolean(displayImageUrl && !imageBroken);

  // Guaranteed WCAG AA contrast over custom background images vs curated stage themes
  const useLightTextOnStage = hasCustomBackdropImage || stageTheme.isDark;
  const effectiveEyebrowClass = hasCustomBackdropImage
    ? 'text-[#F7D996]'
    : stageTheme.eyebrowClass;
  const effectiveTitleClass = hasCustomBackdropImage
    ? 'text-[#FFFDF8] drop-shadow-[0_2px_10px_rgba(18,14,12,0.45)]'
    : stageTheme.titleClass;
  const effectiveDescClass = hasCustomBackdropImage
    ? 'text-[#F5EFE6]'
    : stageTheme.descClass;
  const effectivePriceClass = hasCustomBackdropImage
    ? 'text-[#FFFDF8]'
    : stageTheme.priceClass;
  const effectivePriceMutedClass = hasCustomBackdropImage
    ? 'text-[#E7DDD0]'
    : stageTheme.priceMutedClass;
  const effectiveCtaClass = hasCustomBackdropImage
    ? 'bg-[#FFFDF8] hover:bg-[#F7EFE2] text-[#1E1B18] shadow-[0_14px_32px_-10px_rgba(0,0,0,0.5)]'
    : stageTheme.ctaClass;

  const imageScrimClass =
    norm.backdropOverlay === 'soft'
      ? 'bg-gradient-to-b from-[#171310]/45 via-[#171310]/52 to-[#171310]/62'
      : norm.backdropOverlay === 'deep'
      ? 'bg-gradient-to-b from-[#171310]/72 via-[#171310]/78 to-[#171310]/85'
      : 'bg-gradient-to-b from-[#171310]/58 via-[#171310]/65 to-[#171310]/74';

  const accentText = isWinterTheme
    ? 'text-[#2B6E9E]'
    : isNoelTheme
    ? 'text-[#992230]'
    : 'text-[#21463A]';
  const primaryBtnClass = isWinterTheme
    ? 'bg-[#2B6E9E] hover:bg-[#1E547C] text-white'
    : isNoelTheme
    ? 'bg-[#C83E4D] hover:bg-[#A82D3B] text-white'
    : 'bg-[#21463A] hover:bg-[#17332A] text-white';

  const handleOpenAdventurePortal = () => {
    setIsModeChooserOpen(true);
  };

  const handleChooseCustomMode = () => {
    setIsModeChooserOpen(false);
    setIsGameModalOpen(true);
  };

  const handleChooseSurpriseMode = () => {
    setIsModeChooserOpen(false);
    setIsSurpriseModalOpen(true);
    if (!session.surpriseData && !session.surpriseLoading) {
      void session.handleRollSurprise(session.quantity);
    }
  };

  const adminNoticeText = (() => {
    if (!isAdmin && !isDraftWorkspace) return null;
    if (scheduleStatus === 'upcoming' && norm.startsAt) {
      return `Aventure programmée dès le ${formatShortFrDateTime(norm.startsAt)}`;
    }
    if (scheduleStatus === 'ended' && norm.endsAt) {
      return `Aventure terminée le ${formatShortFrDateTime(norm.endsAt)} · masquée aux visiteurs`;
    }
    if (norm.startsAt || norm.endsAt) {
      const startPart = norm.startsAt ? `du ${formatShortFrDateTime(norm.startsAt)}` : '';
      const endPart = norm.endsAt ? `au ${formatShortFrDateTime(norm.endsAt)}` : '';
      return `Aventure autonome · Visible ${[startPart, endPart].filter(Boolean).join(' ')}`;
    }
    return `Aventure interactive autonome · ${norm.requiredCount} ${
      norm.requiredCount > 1 ? 'créations' : 'création'
    }`;
  })();

  const formattedStagePrice = formatPriceCents(norm.priceCents, currency);
  const stageVars = {
    nombre: norm.requiredCount,
    etape: 1,
    restant: norm.requiredCount,
    prix: formattedStagePrice,
  };
  const resolvedEyebrow = interpolateAdventureText(norm.eyebrow, stageVars);
  const resolvedTitle = interpolateAdventureText(norm.title, stageVars);
  const resolvedDescription = interpolateAdventureText(norm.shortDescription, stageVars);
  const resolvedCtaLabel = interpolateAdventureText(
    norm.ctaLabel || 'Je commence l’aventure',
    stageVars
  );
  const resolvedSubCtaCaption = interpolateAdventureText(
    norm.texts.subCtaCaption,
    stageVars
  );
  const stepAnimClass = getStepAnimationClassName(norm.stepAnimationStyle);

  // Responsive step illustration scale based on configured creation count
  const giftCount = norm.requiredCount;
  const giftSizeClass =
    giftCount <= 5
      ? 'w-11 h-11 sm:w-[5.75rem] sm:h-[5.75rem]'
      : giftCount <= 8
      ? 'w-8 h-8 sm:w-[4.75rem] sm:h-[4.75rem]'
      : giftCount <= 12
      ? 'w-7 h-7 sm:w-16 sm:h-16'
      : 'w-6 h-6 sm:w-14 sm:h-14';

  const giftGapClass =
    giftCount <= 6
      ? 'gap-2 sm:gap-5'
      : giftCount <= 10
      ? 'gap-1 sm:gap-4'
      : 'gap-1 sm:gap-3';

  return (
    <section className="scroll-mt-8 py-1">
      <div
        className={`relative rounded-3xl border ${
          hasCustomBackdropImage ? 'border-[#3A322B]/30 bg-[#1B1714]' : `${stageTheme.bgClass} ${stageTheme.borderClass}`
        } shadow-sm overflow-hidden transition-shadow duration-300 hover:shadow-md`}
      >
        {/* Optional Full-Bleed Custom Background Decor Image */}
        {hasCustomBackdropImage && (
          <>
            <img
              src={displayImageUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={(e) => {
                handleOptimizedImageError(e, effectiveRawImageUrl);
                if (e.currentTarget.src === effectiveRawImageUrl) {
                  setImageBroken(true);
                }
              }}
              className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-[1.01]"
            />
            <div className={`pointer-events-none absolute inset-0 ${imageScrimClass}`} />
          </>
        )}

        {/* Atmospheric Soft Glow Behind Stage */}
        {!hasCustomBackdropImage && (
          <div
            className="pointer-events-none absolute inset-0"
            style={stageTheme.haloStyle}
            aria-hidden="true"
          />
        )}

        {/* Subtle Inner Event Frame Hairline */}
        <div
          className={`pointer-events-none absolute inset-2.5 sm:inset-4 rounded-2xl border ${
            useLightTextOnStage ? 'border-white/14' : 'border-[#3A2E26]/10'
          }`}
          aria-hidden="true"
        />

        {/* Customizable Animated Decorative Elements */}
        <AdventureAmbientDecor
          decorStyle={norm.decorStyle}
          color={hasCustomBackdropImage ? '#F7D996' : stageTheme.motifColor}
          secondaryColor={
            hasCustomBackdropImage ? '#F2B4C2' : stageTheme.motifSecondaryColor
          }
        />

        {/* Discreet Admin Toolbar Bar (outside direct-edit mode) */}
        {(isAdmin || isDraftWorkspace) && !editMode && (
          <div
            className={`relative z-20 px-4 sm:px-8 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${
              useLightTextOnStage
                ? 'bg-black/25 border-white/12 text-white/90 backdrop-blur-[2px]'
                : 'bg-white/65 border-[#3A2E26]/10 text-[#5C534A] backdrop-blur-[2px]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <CalendarClock className="w-3.5 h-3.5 shrink-0 opacity-85" />
              <span className="truncate">{adminNoticeText}</span>
            </div>
            <button
              type="button"
              onClick={openQuickConfig}
              className="px-3 py-1 rounded-lg bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[11px] font-semibold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
            >
              <Settings className="w-3 h-3 text-[#21463A]" />
              <span>Configurer l’aventure</span>
            </button>
          </div>
        )}

        {/* Centered Full-Width Event Stage */}
        <div className="relative z-10 px-4 sm:px-10 lg:px-16 py-6 sm:py-14 lg:py-16 flex flex-col items-center text-center">
          {/* Quiet Optional Kicker (unboxed, no pill) */}
          {editMode && onUpdateConfigDirect ? (
            <DirectText
              value={norm.eyebrow || ''}
              editing
              onChange={(val) =>
                onUpdateConfigDirect((prev) => ({
                  ...prev,
                  adventureId: norm.adventureId,
                  eyebrow: val,
                }))
              }
              placeholder="Sur-titre d’événement"
              className={`text-xs sm:text-[13px] font-semibold tracking-wide mb-2 sm:mb-2.5 ${effectiveEyebrowClass}`}
            />
          ) : (
            resolvedEyebrow && (
              <p
                className={`text-xs sm:text-[13px] font-semibold tracking-wide mb-2 sm:mb-2.5 ${effectiveEyebrowClass}`}
              >
                {resolvedEyebrow}
              </p>
            )
          )}

          {/* Central Customizable Headline */}
          {editMode && onUpdateConfigDirect ? (
            <DirectText
              value={norm.title}
              editing
              as="h2"
              onChange={(val) =>
                onUpdateConfigDirect((prev) => ({
                  ...prev,
                  adventureId: norm.adventureId,
                  title: val,
                }))
              }
              placeholder="Titre de l’aventure interactive"
              className={`font-editorial text-[clamp(1.5rem,3.6vw,2.85rem)] font-bold leading-[1.14] max-w-3xl [text-wrap:balance] ${effectiveTitleClass}`}
            />
          ) : (
            <h2
              className={`font-editorial text-[clamp(1.5rem,3.6vw,2.85rem)] font-bold leading-[1.14] max-w-3xl [text-wrap:balance] ${effectiveTitleClass}`}
            >
              {resolvedTitle}
            </h2>
          )}

          {/* Short Warm Introduction */}
          {editMode && onUpdateConfigDirect ? (
            <DirectText
              value={norm.shortDescription}
              editing
              multiline
              as="p"
              onChange={(val) =>
                onUpdateConfigDirect((prev) => ({
                  ...prev,
                  adventureId: norm.adventureId,
                  shortDescription: val,
                }))
              }
              placeholder="Courte introduction invitant à jouer…"
              className={`mt-2.5 sm:mt-3.5 text-[13px] sm:text-base leading-relaxed max-w-xl ${effectiveDescClass}`}
            />
          ) : (
            resolvedDescription && (
              <p
                className={`mt-2.5 sm:mt-3.5 text-[13px] sm:text-base leading-relaxed max-w-xl ${effectiveDescClass}`}
              >
                {resolvedDescription}
              </p>
            )
          )}

          {/* Theme-Adaptable Step Visuals — Single compact horizontal row on mobile */}
          <div
            className="mt-5 sm:mt-10 mb-5 sm:mb-10 w-full overflow-x-auto sm:overflow-visible py-1"
            aria-label={resolvedSubCtaCaption || `${giftCount} créations à découvrir`}
          >
            <div
              className={`flex items-end justify-center sm:flex-wrap mx-auto w-max sm:w-auto max-w-none sm:max-w-4xl px-1 ${giftGapClass}`}
            >
              {Array.from({ length: giftCount }).map((_, idx) => {
                const tiltDeg = (idx % 2 === 0 ? -1 : 1) * (1.2 + (idx % 3) * 0.7);
                const durSec = 4.0 + (idx % 4) * 0.45;
                const delaySec = (idx % 5) * 0.32;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={handleOpenAdventurePortal}
                    aria-label={`Lancer l’aventure — étape ${idx + 1} sur ${giftCount}`}
                    style={{
                      ['--gift-tilt' as string]: `${tiltDeg}deg`,
                      ['--gift-dur' as string]: `${durSec}s`,
                      ['--gift-delay' as string]: `${delaySec}s`,
                    }}
                    className={`${stepAnimClass} group relative p-0.5 sm:p-1 rounded-xl sm:rounded-2xl cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E5B45C] transition-transform duration-200 hover:scale-[1.08] active:scale-[0.97]`}
                  >
                    <AdventureStepVisual
                      index={idx}
                      tokenStyle={norm.stepTokenStyle}
                      paletteKey={norm.giftPalette}
                      customImageUrl={norm.stepTokenImageUrl}
                      sizeClass={giftSizeClass}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Central Focal CTA Button + Customizable Mention & Discreet Price Underneath */}
          <div className="flex flex-col items-center space-y-2.5 sm:space-y-3">
            <button
              type="button"
              onClick={handleOpenAdventurePortal}
              className={`px-6 sm:px-9 py-3 sm:py-4 rounded-2xl text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2.5 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#E5B45C] ${effectiveCtaClass}`}
            >
              <span>{resolvedCtaLabel}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <p
              className={`text-xs sm:text-[13px] flex items-center gap-2 ${effectivePriceMutedClass}`}
            >
              {resolvedSubCtaCaption && (
                <>
                  <span className="tabular-nums">{resolvedSubCtaCaption}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className={`font-semibold tabular-nums ${effectivePriceClass}`}>
                {formattedStagePrice}
              </span>
            </p>

            {session.addedSuccess && (
              <p
                className={`text-xs font-semibold inline-flex items-center gap-1.5 pt-1 ${
                  useLightTextOnStage ? 'text-[#B9F2D4]' : 'text-[#1E5643]'
                }`}
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  Ta composition a bien été ajoutée à {isNoelTheme ? 'ta hotte' : 'ton panier'} !
                </span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Immersive Mode Selection Modal (Opens before entering the interactive game or surprise mode) */}
      {isModeChooserOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Choisis ton mode de jeu — ${norm.title}`}
            className="fixed inset-0 z-50 bg-[#191512]/72 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setIsModeChooserOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="sk-box-modal-enter relative w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden bg-[#FFFDF8] border border-[#E6DAC8] rounded-t-3xl sm:rounded-3xl shadow-2xl"
            >
              {/* Theatrical Modal Header */}
              <div
                className={`relative shrink-0 px-4 sm:px-8 pt-3.5 sm:pt-7 pb-3 sm:pb-6 pr-12 sm:pr-8 text-left sm:text-center border-b overflow-hidden ${
                  stageTheme.isDark
                    ? `${stageTheme.bgClass} border-white/10`
                    : `${stageTheme.bgClass} border-[#E8DEC9]`
                }`}
              >
                <button
                  type="button"
                  onClick={() => setIsModeChooserOpen(false)}
                  className={`absolute top-2.5 right-2.5 sm:top-4 sm:right-4 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                    stageTheme.isDark
                      ? 'text-white/80 hover:text-white hover:bg-white/12'
                      : 'text-[#6E6256] hover:text-[#1E1B18] hover:bg-black/5'
                  }`}
                  aria-label="Fermer"
                >
                  <X className="w-5 h-5" />
                </button>

                <p
                  className={`text-[11px] sm:text-xs font-semibold tracking-wide mb-0.5 sm:mb-1.5 ${stageTheme.eyebrowClass}`}
                >
                  {interpolateAdventureText(norm.texts.modeChooserEyebrow, stageVars)}
                </p>
                <h3
                  className={`font-editorial text-lg sm:text-[1.75rem] font-bold leading-tight [text-wrap:balance] sm:max-w-lg sm:mx-auto ${stageTheme.titleClass}`}
                >
                  {resolvedTitle}
                </h3>
                <p
                  className={`mt-1 sm:mt-2 text-[11px] sm:text-[13px] flex items-center sm:justify-center gap-1.5 sm:gap-2 ${stageTheme.priceMutedClass}`}
                >
                  {resolvedSubCtaCaption && (
                    <>
                      <span className="tabular-nums">{resolvedSubCtaCaption}</span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span className={`font-semibold tabular-nums ${stageTheme.priceClass}`}>
                    {formattedStagePrice}
                  </span>
                </p>
              </div>

              {/* Two Interactive Game Mode Cards */}
              <div className="p-3.5 sm:p-8 overflow-y-auto">
                <div
                  className={`grid gap-3 sm:gap-5 ${
                    norm.allowCustomMode && norm.allowSurpriseMode
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : 'grid-cols-1 max-w-md mx-auto'
                  }`}
                >
                  {norm.allowCustomMode && (
                    <button
                      type="button"
                      onClick={handleChooseCustomMode}
                      className="group text-left p-3.5 sm:p-6 rounded-2xl bg-white border border-[#E5DDD0] hover:border-[#21463A] shadow-2xs hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 flex flex-col justify-between gap-3 sm:gap-5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#21463A]"
                    >
                      <div className="flex flex-row sm:flex-col items-center sm:items-stretch gap-3 sm:gap-3.5">
                        <div className="shrink-0 flex justify-center">
                          <ModeComposeIllustration className="w-12 h-12 sm:w-20 sm:h-20 transition-transform duration-200 group-hover:scale-105" />
                        </div>
                        <div className="text-left sm:text-center space-y-0.5 sm:space-y-1.5 min-w-0">
                          <h4 className="font-editorial text-base sm:text-lg font-bold text-[#1E1B18] leading-snug">
                            {interpolateAdventureText(norm.texts.customModeTitle, stageVars)}
                          </h4>
                          <p className="text-[11.5px] sm:text-[13px] text-[#5C534A] leading-snug sm:leading-relaxed">
                            {interpolateAdventureText(norm.texts.customModeDescription, stageVars)}
                          </p>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#F0E9DE] flex items-center justify-center">
                        <span className="w-full sm:w-auto justify-center px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-[#21463A] group-hover:bg-[#17332A] text-white text-xs sm:text-[13px] font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap">
                          <span>
                            {interpolateAdventureText(norm.texts.customModeButtonLabel, stageVars)}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </button>
                  )}

                  {norm.allowSurpriseMode && (
                    <button
                      type="button"
                      onClick={handleChooseSurpriseMode}
                      className="group text-left p-3.5 sm:p-6 rounded-2xl bg-white border border-[#E5DDD0] hover:border-[#C83E4D] shadow-2xs hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 flex flex-col justify-between gap-3 sm:gap-5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83E4D]"
                    >
                      <div className="flex flex-row sm:flex-col items-center sm:items-stretch gap-3 sm:gap-3.5">
                        <div className="shrink-0 flex justify-center">
                          <ModeSurpriseIllustration className="w-12 h-12 sm:w-20 sm:h-20 transition-transform duration-200 group-hover:scale-105" />
                        </div>
                        <div className="text-left sm:text-center space-y-0.5 sm:space-y-1.5 min-w-0">
                          <h4 className="font-editorial text-base sm:text-lg font-bold text-[#1E1B18] leading-snug">
                            {interpolateAdventureText(
                              norm.surpriseCtaLabel || 'Surprise intégrale',
                              stageVars
                            )}
                          </h4>
                          <p className="text-[11.5px] sm:text-[13px] text-[#5C534A] leading-snug sm:leading-relaxed">
                            {interpolateAdventureText(
                              norm.texts.surpriseModeDescription,
                              stageVars
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#F0E9DE] flex items-center justify-center">
                        <span className="w-full sm:w-auto justify-center px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-[#C83E4D] group-hover:bg-[#A82D3B] text-white text-xs sm:text-[13px] font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap">
                          <span>
                            {interpolateAdventureText(
                              norm.texts.surpriseModeButtonLabel,
                              stageVars
                            )}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Shared Interactive Game Modal (zero product fiche required!) */}
      {isGameModalOpen && (
        <CustomBoxGameModal
          isOpen={isGameModalOpen}
          product={virtualProduct}
          currency={currency}
          isNoelTheme={isNoelTheme}
          pricing={pricing}
          stageBackdropPreset={norm.backdropPreset}
          stageDecorStyle={norm.decorStyle}
          stageGiftPalette={norm.giftPalette}
          stageStepTokenStyle={norm.stepTokenStyle}
          stageStepTokenImageUrl={norm.stepTokenImageUrl}
          stageCompletedStepStyle={norm.completedStepStyle}
          stageCompletedStepImageUrl={norm.completedStepImageUrl}
          stageCardBackStyle={norm.cardBackStyle}
          stageCardBackImageUrl={norm.cardBackImageUrl}
          stageStepAnimationStyle={norm.stepAnimationStyle}
          adventureTexts={norm.texts}
          stateData={session.stateData}
          loadingState={session.loadingState}
          stateError={session.stateError}
          requiredCount={session.requiredCount}
          minDistinctFormats={session.minDistinctFormats}
          quantity={session.quantity}
          maxOrderableQty={session.maxOrderableQty}
          submitting={session.submitting}
          submitError={session.submitError}
          rerollsLeft={session.rerollsLeft}
          maxRerolls={session.maxRerolls}
          seenArtworkKeysRef={session.seenArtworkKeysRef}
          prevVariantByArtworkRef={session.prevVariantByArtworkRef}
          onConsumeReroll={session.handleConsumeReroll}
          onSelectCandidate={session.handleAddCandidate}
          onStepBack={session.handleStepBack}
          onRemoveSelectedAt={session.handleRemoveSelectedAt}
          onResetAll={session.handleResetAll}
          onChangeQuantity={session.setQuantity}
          onValidateAndAddToCart={async () => {
            const ok = await session.handleValidateCustomAndAddToCart();
            if (ok) {
              setIsGameModalOpen(false);
            }
            return ok;
          }}
          onClose={() => setIsGameModalOpen(false)}
        />
      )}

      {/* Shared Surprise Mode Modal */}
      {isSurpriseModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Mode surprise — ${norm.title}`}
            className="fixed inset-0 z-50 bg-[#1E1B18]/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setIsSurpriseModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[92dvh] flex flex-col bg-[#FFFDF8] border border-[#E5DDD0] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="shrink-0 flex items-start justify-between gap-3 px-4 sm:px-6 py-4 sm:py-5 border-b border-[#EFE7DC]">
                <div className="space-y-0.5 sm:space-y-1 min-w-0">
                  <p className={`text-xs font-semibold ${accentText}`}>
                    {interpolateAdventureText(
                      norm.surpriseCtaLabel || 'Surprise intégrale',
                      stageVars
                    )}
                  </p>
                  <h3 className="font-editorial text-lg sm:text-xl font-bold text-[#1E1B18] leading-snug">
                    {norm.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSurpriseModalOpen(false)}
                  className="shrink-0 -mr-1 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-[#6E655B] hover:text-[#1E1B18] hover:bg-[#F4EFE6] cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto">
                <p className="text-[13px] sm:text-sm text-[#5C534A] leading-relaxed">
                  {interpolateAdventureText(norm.texts.surpriseModeDescription, stageVars)}
                </p>

                {session.surpriseLoading ? (
                  <div className="p-5 sm:p-6 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] flex items-center justify-center gap-2.5 text-sm text-[#5C534A]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#C83E4D]" />
                    <span>Préparation de ton assortiment surprise…</span>
                  </div>
                ) : session.surpriseError ? (
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-2.5">
                    <p className="font-semibold">{session.surpriseError}</p>
                    <button
                      type="button"
                      onClick={() => void session.handleRollSurprise(session.quantity)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-900 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Réessayer</span>
                    </button>
                  </div>
                ) : session.surpriseData ? (
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Package className="w-5 h-5 text-[#21463A] shrink-0" />
                      <div className="text-xs text-[#5C534A] min-w-0">
                        <p className="font-bold text-[#1E1B18]">
                          Assortiment secret prêt ({session.surpriseData.itemCount} créations)
                        </p>
                        <p>Formats variés et stocks réservés pour ton aventure.</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void session.handleRollSurprise(session.quantity)}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-semibold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Nouveau tirage</span>
                    </button>
                  </div>
                ) : null}

                {/* Quantity + Price row */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#EFE7DC]">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-semibold text-[#5C534A]">Quantité</span>
                    <div className="inline-flex items-center border border-[#D6CEC2] rounded-xl bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => session.setQuantity((q) => Math.max(1, q - 1))}
                        disabled={session.quantity <= 1}
                        className="px-3 py-1.5 text-sm font-bold text-[#1E1B18] hover:bg-[#FAF7F2] disabled:opacity-40 cursor-pointer"
                        aria-label="Diminuer la quantité"
                      >
                        −
                      </button>
                      <span className="px-3 py-1.5 text-sm font-bold text-[#1E1B18] tabular-nums min-w-[2.25rem] text-center">
                        {session.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          session.setQuantity((q) => Math.min(session.maxOrderableQty, q + 1))
                        }
                        disabled={session.quantity >= session.maxOrderableQty}
                        className="px-3 py-1.5 text-sm font-bold text-[#1E1B18] hover:bg-[#FAF7F2] disabled:opacity-40 cursor-pointer"
                        aria-label="Augmenter la quantité"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] text-[#6E655B]">Total</p>
                    <p className="text-lg font-bold text-[#1E1B18] tabular-nums">
                      {formatPriceCents(norm.priceCents * session.quantity, currency)}
                    </p>
                  </div>
                </div>

                {session.submitError && (
                  <p className="text-xs font-semibold text-[#C83E4D]">{session.submitError}</p>
                )}

                <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 pt-1">
                  {norm.allowCustomMode ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsSurpriseModalOpen(false);
                        setIsGameModalOpen(true);
                      }}
                      className="text-xs font-semibold text-[#5C534A] hover:text-[#1E1B18] underline underline-offset-4 cursor-pointer py-1.5 text-center sm:text-left"
                    >
                      Je préfère choisir mes créations
                    </button>
                  ) : (
                    <span className="hidden sm:inline" />
                  )}

                  <button
                    type="button"
                    disabled={session.submitting || session.surpriseLoading}
                    onClick={async () => {
                      const ok = await session.handleValidateSurpriseAndAddToCart();
                      if (ok) {
                        setIsSurpriseModalOpen(false);
                      }
                    }}
                    className={`w-full sm:w-auto justify-center px-5 py-3 rounded-xl text-sm font-bold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${primaryBtnClass}`}
                  >
                    {session.submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShoppingBag className="w-4 h-4" />
                    )}
                    <span>{isNoelTheme ? 'Ajouter à ma hotte' : 'Ajouter au panier'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Quick Admin Configuration Modal directly from the homepage */}
      {quickConfigOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Configurer l’aventure interactive"
            className="fixed inset-0 z-50 bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => {
              if (!savingQuick) setQuickConfigOpen(false);
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl max-h-[90dvh] bg-white border border-[#E5DDD0] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-[#EFE7DC]">
                <div className="space-y-0.5">
                  <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                    Configurer l’Aventure interactive
                  </h3>
                  <p className="text-xs text-[#5C534A]">
                    Crée et règle ton aventure autonome directement ici, sans fiche produit.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingQuick}
                  onClick={() => setQuickConfigOpen(false)}
                  className="p-1 text-[#8E8478] hover:text-[#1E1B18] cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 sm:p-6 overflow-y-auto">
                <HomeInteractiveAdventureEditor
                  secId={secId}
                  config={quickDraft}
                  allProducts={shopProducts}
                  storeSettings={storeSettings}
                  currency={currency}
                  onChange={(updater) => setQuickDraft((prev) => updater(prev))}
                  minContentEurStr={quickMinStr}
                  maxContentEurStr={quickMaxStr}
                  onChangeMinContentEurStr={setQuickMinStr}
                  onChangeMaxContentEurStr={setQuickMaxStr}
                />
                {quickSaveError && (
                  <p className="mt-3 text-xs font-bold text-[#C83E4D]">{quickSaveError}</p>
                )}
              </div>

              <div className="px-6 py-4 border-t border-[#EFE7DC] bg-[#FAF7F2] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={savingQuick}
                  onClick={() => setQuickConfigOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-semibold text-[#37322D] cursor-pointer disabled:opacity-50"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={savingQuick}
                  onClick={handleSaveQuickModal}
                  className="px-5 py-2 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingQuick ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Enregistrement…</span>
                    </>
                  ) : (
                    <span>Enregistrer l’aventure</span>
                  )}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
};
