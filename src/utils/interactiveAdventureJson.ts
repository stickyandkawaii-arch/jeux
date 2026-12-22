import {
  HomeInteractiveAdventureConfig,
  HomeInteractiveAdventureTexts,
} from '../types';
import {
  AdventureBackdropPresetKey,
  AdventureCardBackStyleKey,
  AdventureCompletedStepStyleKey,
  AdventureDecorStyleKey,
  AdventureGiftPaletteKey,
  AdventureStepAnimationStyleKey,
  AdventureStepTokenStyleKey,
  resolveAdventureTexts,
} from '../components/home/AdventureStageVisuals';

export const INTERACTIVE_ADVENTURE_JSON_SCHEMA = 'sticky_kawaii_interactive_adventure';
export const INTERACTIVE_ADVENTURE_JSON_VERSION = 2;

const VALID_BACKDROPS: AdventureBackdropPresetKey[] = [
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

const VALID_DECORS: AdventureDecorStyleKey[] = [
  'stars',
  'hearts',
  'petals',
  'autumn',
  'ribbons',
  'botanical',
  'snowflakes',
  'none',
];

const VALID_PALETTES: AdventureGiftPaletteKey[] = [
  'frost',
  'pastel',
  'blossom',
  'atelier',
  'festive',
];

const VALID_OVERLAYS: Array<'soft' | 'balanced' | 'deep'> = ['soft', 'balanced', 'deep'];

const VALID_STEP_TOKENS: AdventureStepTokenStyleKey[] = [
  'star_medallion',
  'gift',
  'heart_envelope',
  'flower',
  'pumpkin',
  'custom_image',
];

const VALID_COMPLETED_STYLES: AdventureCompletedStepStyleKey[] = [
  'check_badge',
  'glow_star',
  'chosen_preview',
  'custom_image',
];

const VALID_CARD_BACKS: AdventureCardBackStyleKey[] = [
  'stars',
  'hearts',
  'floral',
  'autumn_magic',
  'gift_ribbon',
  'custom_image',
];

const VALID_ANIMATIONS: AdventureStepAnimationStyleKey[] = [
  'float',
  'sway',
  'pulse',
  'gift_peek',
  'none',
];

const TEXT_FIELD_KEYS: Array<keyof HomeInteractiveAdventureTexts> = [
  'subCtaCaption',
  'modeChooserEyebrow',
  'customModeTitle',
  'customModeDescription',
  'customModeButtonLabel',
  'surpriseModeDescription',
  'surpriseModeButtonLabel',
  'stepProgressTemplate',
  'firstStepHeading',
  'stepHeadingTemplate',
  'lastStepHeading',
  'stepInstruction',
  'stepProgressMessage',
  'rerollButtonLabel',
  'rerollExhaustedLabel',
  'searchPlaceholder',
  'previousStepLabel',
  'changeSelectionLabel',
  'finalCongratsTitle',
  'finalCongratsSubtitle',
  'restartButtonLabel',
  'finalAddToCartLabel',
];

export interface ExportedInteractiveAdventureJson {
  schemaVersion: number;
  type: string;
  exportedAt: string;
  presentation: {
    eyebrow: string;
    title: string;
    shortDescription: string;
    ctaLabel: string;
    surpriseCtaLabel: string;
    backdropPreset: AdventureBackdropPresetKey;
    decorStyle: AdventureDecorStyleKey;
    giftPalette: AdventureGiftPaletteKey;
    backdropOverlay: 'soft' | 'balanced' | 'deep';
    imageUrl: string;
  };
  visuals: {
    stepTokenStyle: AdventureStepTokenStyleKey;
    stepTokenImageUrl: string;
    completedStepStyle: AdventureCompletedStepStyleKey;
    completedStepImageUrl: string;
    cardBackStyle: AdventureCardBackStyleKey;
    cardBackImageUrl: string;
    stepAnimationStyle: AdventureStepAnimationStyleKey;
  };
  texts: Required<HomeInteractiveAdventureTexts>;
  rules: {
    priceEur: number;
    requiredCount: number;
    minDistinctFormats: number;
    maxPerFormat: number | null;
    allowDuplicateDesigns: boolean;
    allowedFormats: string[];
    allowedCollections: string[];
    maxRerolls: number;
    allowCustomMode: boolean;
    allowSurpriseMode: boolean;
    packagingWeightGrams: number;
  };
  confidential: {
    minContentValueEur: number;
    maxContentValueEur: number;
  };
  schedule: {
    startsAt: string | null;
    endsAt: string | null;
  };
}

export function buildInteractiveAdventureExportPayload(
  config: HomeInteractiveAdventureConfig,
  minContentValueCents: number,
  maxContentValueCents: number
): ExportedInteractiveAdventureJson {
  const toEur = (cents: number) => Number((Math.max(0, Math.round(cents)) / 100).toFixed(2));
  const toIsoOrNull = (ms?: number) =>
    typeof ms === 'number' && Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString() : null;

  return {
    schemaVersion: INTERACTIVE_ADVENTURE_JSON_VERSION,
    type: INTERACTIVE_ADVENTURE_JSON_SCHEMA,
    exportedAt: new Date().toISOString(),
    presentation: {
      eyebrow: config.eyebrow ?? '',
      title: config.title ?? '',
      shortDescription: config.shortDescription ?? '',
      ctaLabel: config.ctaLabel ?? 'Je commence l’aventure',
      surpriseCtaLabel: config.surpriseCtaLabel ?? 'Surprise intégrale',
      backdropPreset: config.backdropPreset ?? 'auto',
      decorStyle: config.decorStyle ?? 'stars',
      giftPalette: config.giftPalette ?? 'frost',
      backdropOverlay: config.backdropOverlay ?? 'balanced',
      imageUrl: config.imageUrl ?? '',
    },
    visuals: {
      stepTokenStyle: config.stepTokenStyle ?? 'star_medallion',
      stepTokenImageUrl: config.stepTokenImageUrl ?? '',
      completedStepStyle: config.completedStepStyle ?? 'check_badge',
      completedStepImageUrl: config.completedStepImageUrl ?? '',
      cardBackStyle: config.cardBackStyle ?? 'stars',
      cardBackImageUrl: config.cardBackImageUrl ?? '',
      stepAnimationStyle: config.stepAnimationStyle ?? 'float',
    },
    texts: resolveAdventureTexts(config.texts),
    rules: {
      priceEur: toEur(config.priceCents ?? 1990),
      requiredCount: config.requiredCount ?? 5,
      minDistinctFormats: config.minDistinctFormats ?? 2,
      maxPerFormat:
        typeof config.maxPerFormat === 'number' && config.maxPerFormat > 0
          ? config.maxPerFormat
          : null,
      allowDuplicateDesigns: Boolean(config.allowDuplicateDesigns),
      allowedFormats: Array.isArray(config.allowedFormats) ? config.allowedFormats : [],
      allowedCollections: Array.isArray(config.allowedCollections)
        ? config.allowedCollections
        : [],
      maxRerolls: config.maxRerolls ?? 3,
      allowCustomMode: config.allowCustomMode !== false,
      allowSurpriseMode: config.allowSurpriseMode !== false,
      packagingWeightGrams: config.packagingWeightGrams ?? 40,
    },
    confidential: {
      minContentValueEur: toEur(minContentValueCents),
      maxContentValueEur: toEur(maxContentValueCents),
    },
    schedule: {
      startsAt: toIsoOrNull(config.startsAt),
      endsAt: toIsoOrNull(config.endsAt),
    },
  };
}

export function slugifyAdventureFilename(title?: string): string {
  const base = String(title || 'aventure-interactive')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `aventure-${base || 'interactive'}.json`;
}

export interface ParsedAdventureImportResult {
  ok: true;
  configPatch: Partial<HomeInteractiveAdventureConfig>;
  confidentialBounds?: {
    minContentValueCents: number;
    maxContentValueCents: number;
  };
  warnings: string[];
}

export interface ParsedAdventureImportError {
  ok: false;
  error: string;
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

function parseMoneyFieldToCents(eurVal: unknown, centsVal: unknown): number | undefined {
  if (typeof centsVal === 'number' && Number.isFinite(centsVal) && centsVal >= 0) {
    return Math.round(centsVal);
  }
  if (typeof eurVal === 'number' && Number.isFinite(eurVal) && eurVal >= 0) {
    return Math.round(eurVal * 100);
  }
  if (typeof eurVal === 'string' && eurVal.trim()) {
    const cleaned = eurVal.replace(/[^\d.,]/g, '').replace(',', '.');
    const parsed = parseFloat(cleaned);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Math.round(parsed * 100);
    }
  }
  return undefined;
}

function parseOptionalInt(val: unknown, min: number, max: number): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return Math.max(min, Math.min(max, Math.round(val)));
  }
  if (typeof val === 'string' && val.trim()) {
    const parsed = Number(val.trim());
    if (Number.isFinite(parsed)) {
      return Math.max(min, Math.min(max, Math.round(parsed)));
    }
  }
  return undefined;
}

function parseOptionalDateMs(val: unknown): { defined: boolean; ms?: number; invalid?: boolean } {
  if (val === undefined) return { defined: false };
  if (val === null || val === '') return { defined: true, ms: undefined };
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
    return { defined: true, ms: Math.round(val) };
  }
  if (typeof val === 'string' && val.trim()) {
    const parsed = Date.parse(val.trim());
    if (Number.isFinite(parsed) && parsed > 0) {
      return { defined: true, ms: parsed };
    }
    return { defined: true, invalid: true };
  }
  return { defined: true, invalid: true };
}

function parseStringArray(val: unknown): string[] | undefined {
  if (!Array.isArray(val)) return undefined;
  return Array.from(
    new Set(
      val
        .filter((item): item is string => typeof item === 'string')
        .map((s) => s.trim())
        .filter(Boolean)
    )
  ).slice(0, 60);
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) {
    return true;
  }
  if (trimmed.startsWith('data:image/')) {
    return true;
  }
  return false;
}

export function parseInteractiveAdventureJson(
  rawText: string,
  currentBase: HomeInteractiveAdventureConfig
): ParsedAdventureImportResult | ParsedAdventureImportError {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Le contenu JSON est vide.' };
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      error: 'JSON invalide : vérifie la syntaxe (guillemets, virgules ou accolades).',
    };
  }

  const root = asRecord(parsedRaw);
  if (!root) {
    return { ok: false, error: 'Le fichier JSON doit contenir un objet { ... }.' };
  }

  const pres = asRecord(root.presentation) || root;
  const vis = asRecord(root.visuals) || pres;
  const txtSrc = asRecord(root.texts) || root;
  const rules = asRecord(root.rules) || root;
  const conf = asRecord(root.confidential) || root;
  const sched = asRecord(root.schedule) || root;

  const warnings: string[] = [];
  const patch: Partial<HomeInteractiveAdventureConfig> = {};

  // Presentation strings
  if (typeof pres.eyebrow === 'string') {
    patch.eyebrow = pres.eyebrow.trim().slice(0, 140);
  }
  if (typeof pres.title === 'string') {
    const t = pres.title.trim().slice(0, 180);
    if (t) patch.title = t;
  }
  if (typeof pres.shortDescription === 'string') {
    patch.shortDescription = pres.shortDescription.trim().slice(0, 600);
  }
  if (typeof pres.ctaLabel === 'string') {
    const c = pres.ctaLabel.trim().slice(0, 80);
    if (c) patch.ctaLabel = c;
  }
  if (typeof pres.surpriseCtaLabel === 'string') {
    const sc = pres.surpriseCtaLabel.trim().slice(0, 80);
    if (sc) patch.surpriseCtaLabel = sc;
  }
  if (typeof pres.imageUrl === 'string') {
    if (isSafeImageUrl(pres.imageUrl)) {
      patch.imageUrl = pres.imageUrl.trim();
    } else {
      warnings.push('L’URL d’image de fond a été ignorée (format non autorisé).');
    }
  }

  // Visual decor & backdrop enums
  if (pres.backdropPreset !== undefined) {
    if (
      typeof pres.backdropPreset === 'string' &&
      (VALID_BACKDROPS as string[]).includes(pres.backdropPreset)
    ) {
      patch.backdropPreset = pres.backdropPreset as AdventureBackdropPresetKey;
    } else {
      warnings.push(`Ambiance « ${String(pres.backdropPreset)} » inconnue : ignorée.`);
    }
  }
  if (pres.decorStyle !== undefined) {
    if (
      typeof pres.decorStyle === 'string' &&
      (VALID_DECORS as string[]).includes(pres.decorStyle)
    ) {
      patch.decorStyle = pres.decorStyle as AdventureDecorStyleKey;
    } else {
      warnings.push(`Décor « ${String(pres.decorStyle)} » inconnu : ignoré.`);
    }
  }
  if (pres.giftPalette !== undefined) {
    if (
      typeof pres.giftPalette === 'string' &&
      (VALID_PALETTES as string[]).includes(pres.giftPalette)
    ) {
      patch.giftPalette = pres.giftPalette as AdventureGiftPaletteKey;
    } else {
      warnings.push(`Palette « ${String(pres.giftPalette)} » inconnue : ignorée.`);
    }
  }
  if (pres.backdropOverlay !== undefined) {
    if (
      typeof pres.backdropOverlay === 'string' &&
      (VALID_OVERLAYS as string[]).includes(pres.backdropOverlay)
    ) {
      patch.backdropOverlay = pres.backdropOverlay as 'soft' | 'balanced' | 'deep';
    }
  }

  // Theme-adaptable step visuals, completed visuals, card backs, animations & custom images
  if (vis.stepTokenStyle !== undefined) {
    if (
      typeof vis.stepTokenStyle === 'string' &&
      (VALID_STEP_TOKENS as string[]).includes(vis.stepTokenStyle)
    ) {
      patch.stepTokenStyle = vis.stepTokenStyle as AdventureStepTokenStyleKey;
    } else {
      warnings.push(`Visuel d’étape « ${String(vis.stepTokenStyle)} » inconnu : ignoré.`);
    }
  }
  if (typeof vis.stepTokenImageUrl === 'string') {
    if (isSafeImageUrl(vis.stepTokenImageUrl)) {
      patch.stepTokenImageUrl = vis.stepTokenImageUrl.trim();
    } else {
      warnings.push('L’image personnalisée d’étape a été ignorée (format non autorisé).');
    }
  }
  if (vis.completedStepStyle !== undefined) {
    if (
      typeof vis.completedStepStyle === 'string' &&
      (VALID_COMPLETED_STYLES as string[]).includes(vis.completedStepStyle)
    ) {
      patch.completedStepStyle = vis.completedStepStyle as AdventureCompletedStepStyleKey;
    }
  }
  if (typeof vis.completedStepImageUrl === 'string') {
    if (isSafeImageUrl(vis.completedStepImageUrl)) {
      patch.completedStepImageUrl = vis.completedStepImageUrl.trim();
    } else {
      warnings.push('L’image personnalisée d’étape terminée a été ignorée.');
    }
  }
  if (vis.cardBackStyle !== undefined) {
    if (
      typeof vis.cardBackStyle === 'string' &&
      (VALID_CARD_BACKS as string[]).includes(vis.cardBackStyle)
    ) {
      patch.cardBackStyle = vis.cardBackStyle as AdventureCardBackStyleKey;
    }
  }
  if (typeof vis.cardBackImageUrl === 'string') {
    if (isSafeImageUrl(vis.cardBackImageUrl)) {
      patch.cardBackImageUrl = vis.cardBackImageUrl.trim();
    } else {
      warnings.push('L’image personnalisée du dos de carte a été ignorée.');
    }
  }
  if (vis.stepAnimationStyle !== undefined) {
    if (
      typeof vis.stepAnimationStyle === 'string' &&
      (VALID_ANIMATIONS as string[]).includes(vis.stepAnimationStyle)
    ) {
      patch.stepAnimationStyle = vis.stepAnimationStyle as AdventureStepAnimationStyleKey;
    }
  }

  // Customizable texts (all support {nombre}, {etape}, {restant})
  const parsedTexts: HomeInteractiveAdventureTexts = {};
  let hasAnyText = false;
  for (const key of TEXT_FIELD_KEYS) {
    const rawVal = txtSrc[key];
    if (typeof rawVal === 'string') {
      parsedTexts[key] = rawVal.trim().slice(0, 320);
      hasAnyText = true;
    }
  }
  if (hasAnyText) {
    patch.texts = {
      ...(currentBase.texts || {}),
      ...parsedTexts,
    };
  }

  // Rules & pricing
  const priceCents = parseMoneyFieldToCents(rules.priceEur, rules.priceCents);
  if (priceCents !== undefined) {
    patch.priceCents = Math.min(1000000, priceCents);
  }

  const requiredCount = parseOptionalInt(rules.requiredCount, 1, 50);
  if (requiredCount !== undefined) {
    patch.requiredCount = requiredCount;
  }
  const effectiveReqCount = patch.requiredCount ?? currentBase.requiredCount ?? 5;

  const minDistinctFormats = parseOptionalInt(rules.minDistinctFormats, 1, effectiveReqCount);
  if (minDistinctFormats !== undefined) {
    patch.minDistinctFormats = minDistinctFormats;
  } else if (
    currentBase.minDistinctFormats &&
    currentBase.minDistinctFormats > effectiveReqCount
  ) {
    patch.minDistinctFormats = effectiveReqCount;
  }

  if (rules.maxPerFormat === null || rules.maxPerFormat === '') {
    patch.maxPerFormat = undefined;
  } else {
    const maxPer = parseOptionalInt(rules.maxPerFormat, 1, 50);
    if (maxPer !== undefined) {
      patch.maxPerFormat = maxPer;
    }
  }

  if (typeof rules.allowDuplicateDesigns === 'boolean') {
    patch.allowDuplicateDesigns = rules.allowDuplicateDesigns;
  }

  const formats = parseStringArray(rules.allowedFormats);
  if (formats !== undefined) {
    patch.allowedFormats = formats;
  }

  const collections = parseStringArray(rules.allowedCollections);
  if (collections !== undefined) {
    patch.allowedCollections = collections;
  }

  const maxRerolls = parseOptionalInt(rules.maxRerolls, 0, 20);
  if (maxRerolls !== undefined) {
    patch.maxRerolls = maxRerolls;
  }

  const packagingWeightGrams = parseOptionalInt(rules.packagingWeightGrams, 0, 5000);
  if (packagingWeightGrams !== undefined) {
    patch.packagingWeightGrams = packagingWeightGrams;
  }

  if (typeof rules.allowCustomMode === 'boolean') {
    patch.allowCustomMode = rules.allowCustomMode;
  }
  if (typeof rules.allowSurpriseMode === 'boolean') {
    patch.allowSurpriseMode = rules.allowSurpriseMode;
  }
  const effCustom = patch.allowCustomMode ?? currentBase.allowCustomMode !== false;
  const effSurprise = patch.allowSurpriseMode ?? currentBase.allowSurpriseMode !== false;
  if (!effCustom && !effSurprise) {
    patch.allowCustomMode = true;
    warnings.push('Au moins un mode de jeu doit être actif : le mode personnalisé a été réactivé.');
  }

  // Schedule
  const startsParsed = parseOptionalDateMs(sched.startsAt);
  if (startsParsed.invalid) {
    return {
      ok: false,
      error: 'Format de date invalide pour « startsAt » (utilise ISO ex. 2026-12-24T09:00:00 ou null).',
    };
  }
  if (startsParsed.defined) {
    patch.startsAt = startsParsed.ms;
  }

  const endsParsed = parseOptionalDateMs(sched.endsAt);
  if (endsParsed.invalid) {
    return {
      ok: false,
      error: 'Format de date invalide pour « endsAt » (utilise ISO ex. 2026-12-31T23:59:00 ou null).',
    };
  }
  if (endsParsed.defined) {
    patch.endsAt = endsParsed.ms;
  }

  const effStart = startsParsed.defined ? patch.startsAt : currentBase.startsAt;
  const effEnd = endsParsed.defined ? patch.endsAt : currentBase.endsAt;
  if (effStart && effEnd && effStart > effEnd) {
    return {
      ok: false,
      error: 'La date de début (startsAt) ne peut pas être postérieure à la date de fin (endsAt).',
    };
  }

  // Confidential internal content value bounds
  const minValCents = parseMoneyFieldToCents(conf.minContentValueEur, conf.minContentValueCents);
  const maxValCents = parseMoneyFieldToCents(conf.maxContentValueEur, conf.maxContentValueCents);

  let confidentialBounds:
    | { minContentValueCents: number; maxContentValueCents: number }
    | undefined;

  if (minValCents !== undefined || maxValCents !== undefined) {
    if (minValCents === undefined || maxValCents === undefined) {
      return {
        ok: false,
        error:
          'Les deux bornes confidentielles (minContentValueEur et maxContentValueEur) doivent être renseignées ensemble.',
      };
    }
    if (minValCents > maxValCents) {
      return {
        ok: false,
        error: 'Dans le JSON, la valeur minimale du contenu dépasse la valeur maximale.',
      };
    }
    confidentialBounds = {
      minContentValueCents: Math.min(1000000, minValCents),
      maxContentValueCents: Math.min(1000000, maxValCents),
    };
  }

  if (Object.keys(patch).length === 0 && !confidentialBounds) {
    return {
      ok: false,
      error:
        'Aucun paramètre d’aventure reconnu dans ce JSON. Exporte d’abord un modèle JSON pour voir la structure attendue.',
    };
  }

  return {
    ok: true,
    configPatch: patch,
    confidentialBounds,
    warnings,
  };
}
