import React from 'react';
import {
  HomeInteractiveAdventureConfig,
  HomeInteractiveAdventureTexts,
  SiteThemeMode,
} from '../../types';
import {
  getOptimizedProductImageUrl,
  handleOptimizedImageError,
} from '../../utils/fastBootstrapAndPreload';

export type AdventureBackdropPresetKey = NonNullable<
  HomeInteractiveAdventureConfig['backdropPreset']
>;
export type AdventureDecorStyleKey = NonNullable<
  HomeInteractiveAdventureConfig['decorStyle']
>;
export type AdventureGiftPaletteKey = NonNullable<
  HomeInteractiveAdventureConfig['giftPalette']
>;
export type AdventureStepTokenStyleKey = NonNullable<
  HomeInteractiveAdventureConfig['stepTokenStyle']
>;
export type AdventureCompletedStepStyleKey = NonNullable<
  HomeInteractiveAdventureConfig['completedStepStyle']
>;
export type AdventureCardBackStyleKey = NonNullable<
  HomeInteractiveAdventureConfig['cardBackStyle']
>;
export type AdventureStepAnimationStyleKey = NonNullable<
  HomeInteractiveAdventureConfig['stepAnimationStyle']
>;

export type ResolvedAdventureTexts = Required<HomeInteractiveAdventureTexts>;

export const DEFAULT_ADVENTURE_TEXTS: ResolvedAdventureTexts = {
  subCtaCaption: '{nombre} créations à découvrir',
  modeChooserEyebrow: 'Choisis ta façon de jouer',
  customModeTitle: 'Je compose ma sélection',
  customModeDescription:
    'Avance étape par étape, pioche tes illustrations coup de cœur parmi nos propositions et crée un assortiment qui te ressemble.',
  customModeButtonLabel: 'Composer étape par étape',
  surpriseModeDescription:
    'Garde le mystère entier jusqu’à la réception : l’atelier réunit secrètement pour toi {nombre} créations illustrées.',
  surpriseModeButtonLabel: 'Tenter la surprise',
  stepProgressTemplate: 'Création {etape} sur {nombre}',
  firstStepHeading: 'Quelle sera ta première création ?',
  stepHeadingTemplate: 'Choisis ta création n°{etape}',
  lastStepHeading: 'Plus qu’une dernière création à choisir !',
  stepInstruction: 'Choisis la création qui te fait craquer !',
  stepProgressMessage: '',
  rerollButtonLabel: 'Tente une nouvelle pioche',
  rerollExhaustedLabel: 'Pioches épuisées',
  searchPlaceholder: 'Chercher une illustration',
  previousStepLabel: 'Étape précédente',
  changeSelectionLabel: 'Changer',
  finalCongratsTitle: 'Ta sélection est prête !',
  finalCongratsSubtitle:
    'Tes {nombre} créations sont réunies et prêtes à être préparées avec soin.',
  restartButtonLabel: 'Tout recommencer',
  finalAddToCartLabel: 'Ajouter au panier',
};

export function resolveAdventureTexts(
  raw?: HomeInteractiveAdventureTexts
): ResolvedAdventureTexts {
  const src = raw && typeof raw === 'object' ? raw : {};
  const pick = (val: string | undefined, fallback: string, allowEmpty = false): string => {
    if (typeof val !== 'string') return fallback;
    if (allowEmpty) return val.trim();
    return val.trim() ? val.trim() : fallback;
  };
  return {
    subCtaCaption: pick(src.subCtaCaption, DEFAULT_ADVENTURE_TEXTS.subCtaCaption, true),
    modeChooserEyebrow: pick(src.modeChooserEyebrow, DEFAULT_ADVENTURE_TEXTS.modeChooserEyebrow),
    customModeTitle: pick(src.customModeTitle, DEFAULT_ADVENTURE_TEXTS.customModeTitle),
    customModeDescription: pick(
      src.customModeDescription,
      DEFAULT_ADVENTURE_TEXTS.customModeDescription
    ),
    customModeButtonLabel: pick(
      src.customModeButtonLabel,
      DEFAULT_ADVENTURE_TEXTS.customModeButtonLabel
    ),
    surpriseModeDescription: pick(
      src.surpriseModeDescription,
      DEFAULT_ADVENTURE_TEXTS.surpriseModeDescription
    ),
    surpriseModeButtonLabel: pick(
      src.surpriseModeButtonLabel,
      DEFAULT_ADVENTURE_TEXTS.surpriseModeButtonLabel
    ),
    stepProgressTemplate: pick(
      src.stepProgressTemplate,
      DEFAULT_ADVENTURE_TEXTS.stepProgressTemplate
    ),
    firstStepHeading: pick(src.firstStepHeading, DEFAULT_ADVENTURE_TEXTS.firstStepHeading),
    stepHeadingTemplate: pick(src.stepHeadingTemplate, DEFAULT_ADVENTURE_TEXTS.stepHeadingTemplate),
    lastStepHeading: pick(src.lastStepHeading, DEFAULT_ADVENTURE_TEXTS.lastStepHeading),
    stepInstruction: pick(src.stepInstruction, DEFAULT_ADVENTURE_TEXTS.stepInstruction, true),
    stepProgressMessage: pick(
      src.stepProgressMessage,
      DEFAULT_ADVENTURE_TEXTS.stepProgressMessage,
      true
    ),
    rerollButtonLabel: pick(src.rerollButtonLabel, DEFAULT_ADVENTURE_TEXTS.rerollButtonLabel),
    rerollExhaustedLabel: pick(
      src.rerollExhaustedLabel,
      DEFAULT_ADVENTURE_TEXTS.rerollExhaustedLabel
    ),
    searchPlaceholder: pick(src.searchPlaceholder, DEFAULT_ADVENTURE_TEXTS.searchPlaceholder),
    previousStepLabel: pick(src.previousStepLabel, DEFAULT_ADVENTURE_TEXTS.previousStepLabel),
    changeSelectionLabel: pick(
      src.changeSelectionLabel,
      DEFAULT_ADVENTURE_TEXTS.changeSelectionLabel
    ),
    finalCongratsTitle: pick(src.finalCongratsTitle, DEFAULT_ADVENTURE_TEXTS.finalCongratsTitle),
    finalCongratsSubtitle: pick(
      src.finalCongratsSubtitle,
      DEFAULT_ADVENTURE_TEXTS.finalCongratsSubtitle,
      true
    ),
    restartButtonLabel: pick(src.restartButtonLabel, DEFAULT_ADVENTURE_TEXTS.restartButtonLabel),
    finalAddToCartLabel: pick(
      src.finalAddToCartLabel,
      DEFAULT_ADVENTURE_TEXTS.finalAddToCartLabel
    ),
  };
}

export interface AdventureTextVars {
  nombre: number;
  etape?: number;
  restant?: number;
  prix?: string;
}

/**
 * Replaces dynamic template tokens {nombre}, {etape}, {restant}, and {prix} in any adventure copy.
 */
export function interpolateAdventureText(
  template: string | undefined,
  vars: AdventureTextVars
): string {
  if (!template) return '';
  const nombreStr = String(Math.max(0, Math.round(vars.nombre)));
  const etapeStr = String(Math.max(1, Math.round(vars.etape ?? 1)));
  const restantStr = String(Math.max(0, Math.round(vars.restant ?? vars.nombre)));
  const prixStr = vars.prix ?? '';
  return template
    .replace(/\{nombre\}/gi, nombreStr)
    .replace(/\{etape\}/gi, etapeStr)
    .replace(/\{restant\}/gi, restantStr)
    .replace(/\{prix\}/gi, prixStr);
}

export interface ResolvedStageTheme {
  key: Exclude<AdventureBackdropPresetKey, 'auto'>;
  label: string;
  isDark: boolean;
  bgClass: string;
  borderClass: string;
  eyebrowClass: string;
  titleClass: string;
  descClass: string;
  priceClass: string;
  priceMutedClass: string;
  ctaClass: string;
  motifColor: string;
  motifSecondaryColor: string;
  haloStyle: React.CSSProperties;
  swatchHex: [string, string];
}

export const ADVENTURE_BACKDROP_THEMES: Record<
  Exclude<AdventureBackdropPresetKey, 'auto'>,
  ResolvedStageTheme
> = {
  polar_frost: {
    key: 'polar_frost',
    label: 'Bleu Pastel Étoilé',
    isDark: false,
    bgClass: 'bg-gradient-to-b from-[#F5FAFE] via-[#E8F3FB] to-[#DAEBF7]',
    borderClass: 'border-[#C6DFEE]',
    eyebrowClass: 'text-[#28638E]',
    titleClass: 'text-[#152B3D]',
    descClass: 'text-[#3F5C73]',
    priceClass: 'text-[#152B3D]',
    priceMutedClass: 'text-[#527088]',
    ctaClass:
      'bg-[#225C86] hover:bg-[#184667] text-white shadow-[0_10px_28px_-10px_rgba(34,92,134,0.48)]',
    motifColor: '#69A3CC',
    motifSecondaryColor: '#D9AE68',
    haloStyle: {
      background:
        'radial-gradient(ellipse 68% 55% at 50% 52%, rgba(255,255,255,0.86) 0%, rgba(196,225,245,0.3) 60%, transparent 100%)',
    },
    swatchHex: ['#E8F3FB', '#225C86'],
  },
  atelier_cream: {
    key: 'atelier_cream',
    label: 'Atelier Crème & Or',
    isDark: false,
    bgClass: 'bg-gradient-to-b from-[#FDF8F0] via-[#FAF1E4] to-[#F4E6D4]',
    borderClass: 'border-[#E6D6BE]',
    eyebrowClass: 'text-[#8C5B32]',
    titleClass: 'text-[#1E1B18]',
    descClass: 'text-[#554B41]',
    priceClass: 'text-[#1E1B18]',
    priceMutedClass: 'text-[#6E6256]',
    ctaClass:
      'bg-[#21463A] hover:bg-[#17332A] text-[#FFFDF8] shadow-[0_10px_28px_-10px_rgba(33,70,58,0.55)]',
    motifColor: '#C99A5B',
    motifSecondaryColor: '#D67C86',
    haloStyle: {
      background:
        'radial-gradient(ellipse 68% 54% at 50% 52%, rgba(255,252,245,0.85) 0%, rgba(244,226,200,0.22) 58%, transparent 100%)',
    },
    swatchHex: ['#FAF1E4', '#21463A'],
  },
  sakura_blush: {
    key: 'sakura_blush',
    label: 'Rose Tendre',
    isDark: false,
    bgClass: 'bg-gradient-to-b from-[#FFF7F9] via-[#FCECF0] to-[#F7DFE6]',
    borderClass: 'border-[#EBCAD3]',
    eyebrowClass: 'text-[#9F3D55]',
    titleClass: 'text-[#26181D]',
    descClass: 'text-[#624850]',
    priceClass: 'text-[#26181D]',
    priceMutedClass: 'text-[#7A5D66]',
    ctaClass:
      'bg-[#B53D58] hover:bg-[#962E46] text-white shadow-[0_10px_28px_-10px_rgba(181,61,88,0.5)]',
    motifColor: '#D97B93',
    motifSecondaryColor: '#E5B26B',
    haloStyle: {
      background:
        'radial-gradient(ellipse 68% 55% at 50% 52%, rgba(255,255,255,0.82) 0%, rgba(246,204,218,0.26) 60%, transparent 100%)',
    },
    swatchHex: ['#FCECF0', '#B53D58'],
  },
  spring_meadow: {
    key: 'spring_meadow',
    label: 'Printemps Fleuri',
    isDark: false,
    bgClass: 'bg-gradient-to-b from-[#F5FBF6] via-[#E8F6EC] to-[#DCF0E2]',
    borderClass: 'border-[#C1E0CA]',
    eyebrowClass: 'text-[#2D6E4E]',
    titleClass: 'text-[#183326]',
    descClass: 'text-[#426353]',
    priceClass: 'text-[#183326]',
    priceMutedClass: 'text-[#557766]',
    ctaClass:
      'bg-[#2D6E4E] hover:bg-[#21543B] text-white shadow-[0_10px_28px_-10px_rgba(45,110,78,0.48)]',
    motifColor: '#E58CA4',
    motifSecondaryColor: '#67AD84',
    haloStyle: {
      background:
        'radial-gradient(ellipse 68% 55% at 50% 52%, rgba(255,255,255,0.84) 0%, rgba(196,232,208,0.28) 60%, transparent 100%)',
    },
    swatchHex: ['#E8F6EC', '#2D6E4E'],
  },
  autumn_amber: {
    key: 'autumn_amber',
    label: 'Automne & Citrouille',
    isDark: false,
    bgClass: 'bg-gradient-to-b from-[#FFF8F0] via-[#FDECD8] to-[#F7DEC2]',
    borderClass: 'border-[#E9C7A3]',
    eyebrowClass: 'text-[#A84D1D]',
    titleClass: 'text-[#2E1B11]',
    descClass: 'text-[#664636]',
    priceClass: 'text-[#2E1B11]',
    priceMutedClass: 'text-[#7C5A47]',
    ctaClass:
      'bg-[#B84D1A] hover:bg-[#943B11] text-white shadow-[0_10px_28px_-10px_rgba(184,77,26,0.48)]',
    motifColor: '#D97236',
    motifSecondaryColor: '#8B5A96',
    haloStyle: {
      background:
        'radial-gradient(ellipse 68% 55% at 50% 52%, rgba(255,252,245,0.8) 0%, rgba(247,204,162,0.28) 60%, transparent 100%)',
    },
    swatchHex: ['#FDECD8', '#B84D1A'],
  },
  starry_night: {
    key: 'starry_night',
    label: 'Nuit Étoilée',
    isDark: true,
    bgClass: 'bg-gradient-to-b from-[#172038] via-[#1E2A4A] to-[#282B54]',
    borderClass: 'border-[#394570]',
    eyebrowClass: 'text-[#F3D28A]',
    titleClass: 'text-[#FFFDF8]',
    descClass: 'text-[#DCE3F5]',
    priceClass: 'text-[#FFFDF8]',
    priceMutedClass: 'text-[#BAC6E4]',
    ctaClass:
      'bg-[#F3D28A] hover:bg-[#E7C06D] text-[#1A1F33] shadow-[0_12px_30px_-8px_rgba(243,210,138,0.45)]',
    motifColor: '#F3D28A',
    motifSecondaryColor: '#E9A7B8',
    haloStyle: {
      background:
        'radial-gradient(ellipse 62% 52% at 50% 52%, rgba(243,210,138,0.16) 0%, rgba(129,147,212,0.12) 52%, transparent 100%)',
    },
    swatchHex: ['#1E2A4A', '#F3D28A'],
  },
  winter_forest: {
    key: 'winter_forest',
    label: 'Forêt d’Hiver',
    isDark: true,
    bgClass: 'bg-gradient-to-b from-[#153129] via-[#1C4035] to-[#132C24]',
    borderClass: 'border-[#2E5B4C]',
    eyebrowClass: 'text-[#F2D392]',
    titleClass: 'text-[#FFFDF8]',
    descClass: 'text-[#D6E7DF]',
    priceClass: 'text-[#FFFDF8]',
    priceMutedClass: 'text-[#B2CEC2]',
    ctaClass:
      'bg-[#F4DFB0] hover:bg-[#EBD094] text-[#153129] shadow-[0_12px_30px_-8px_rgba(244,223,176,0.4)]',
    motifColor: '#F2D392',
    motifSecondaryColor: '#E699A3',
    haloStyle: {
      background:
        'radial-gradient(ellipse 62% 52% at 50% 52%, rgba(242,211,146,0.16) 0%, rgba(92,163,136,0.12) 55%, transparent 100%)',
    },
    swatchHex: ['#1C4035', '#F2D392'],
  },
  crimson_gala: {
    key: 'crimson_gala',
    label: 'Velours Carmin',
    isDark: true,
    bgClass: 'bg-gradient-to-b from-[#6B1D29] via-[#832332] to-[#591620]',
    borderClass: 'border-[#A23B4B]',
    eyebrowClass: 'text-[#F8DC9F]',
    titleClass: 'text-[#FFFDF8]',
    descClass: 'text-[#F7E3E6]',
    priceClass: 'text-[#FFFDF8]',
    priceMutedClass: 'text-[#E7C2C8]',
    ctaClass:
      'bg-[#FFF8EC] hover:bg-[#F7EBD5] text-[#6B1D29] shadow-[0_12px_30px_-8px_rgba(255,248,236,0.35)]',
    motifColor: '#F8DC9F',
    motifSecondaryColor: '#F5BFC7',
    haloStyle: {
      background:
        'radial-gradient(ellipse 62% 52% at 50% 52%, rgba(248,220,159,0.2) 0%, rgba(212,92,110,0.14) 55%, transparent 100%)',
    },
    swatchHex: ['#832332', '#F8DC9F'],
  },
};

export function resolveAdventureStageTheme(
  preset: AdventureBackdropPresetKey | undefined,
  siteTheme: SiteThemeMode
): ResolvedStageTheme {
  if (preset && preset !== 'auto' && ADVENTURE_BACKDROP_THEMES[preset]) {
    return ADVENTURE_BACKDROP_THEMES[preset];
  }
  if (siteTheme === 'hiver') return ADVENTURE_BACKDROP_THEMES.polar_frost;
  if (siteTheme === 'noel') return ADVENTURE_BACKDROP_THEMES.crimson_gala;
  return ADVENTURE_BACKDROP_THEMES.polar_frost;
}

export interface GiftBoxColorSet {
  boxFill: string;
  lidFill: string;
  ribbon: string;
  stroke: string;
  accent: string;
}

export const ADVENTURE_GIFT_PALETTES: Record<
  AdventureGiftPaletteKey,
  { label: string; sets: GiftBoxColorSet[] }
> = {
  frost: {
    label: 'Bleu Pastel',
    sets: [
      { boxFill: '#FFFFFF', lidFill: '#EDF6FC', ribbon: '#3474A4', stroke: '#1C3B54', accent: '#E0B462' },
      { boxFill: '#E4F1FA', lidFill: '#F7FBFE', ribbon: '#5F8BB5', stroke: '#203C56', accent: '#DF8CA3' },
      { boxFill: '#F6F3FB', lidFill: '#FCFBFE', ribbon: '#7A6DA8', stroke: '#322B4A', accent: '#E2BA6F' },
      { boxFill: '#ECF7F6', lidFill: '#F8FCFC', ribbon: '#2B6E9E', stroke: '#1D3E52', accent: '#E0B462' },
    ],
  },
  pastel: {
    label: 'Pastel Kawaii',
    sets: [
      { boxFill: '#FFEBF0', lidFill: '#FFF8FA', ribbon: '#DF6E8A', stroke: '#4A313B', accent: '#F2C572' },
      { boxFill: '#EBF5FF', lidFill: '#F7FBFF', ribbon: '#6A9FD1', stroke: '#2E4359', accent: '#F2A3B6' },
      { boxFill: '#FFF5E2', lidFill: '#FFFDF6', ribbon: '#E29A52', stroke: '#4E3A25', accent: '#DF6E8A' },
      { boxFill: '#EFF7F1', lidFill: '#F9FDFB', ribbon: '#5CA082', stroke: '#2A4338', accent: '#F2C572' },
    ],
  },
  blossom: {
    label: 'Rose & Cœur',
    sets: [
      { boxFill: '#FFF5F7', lidFill: '#FFE4EB', ribbon: '#BF4464', stroke: '#47212D', accent: '#E8B866' },
      { boxFill: '#FFF9F0', lidFill: '#FFFDF8', ribbon: '#D77A92', stroke: '#4B2F37', accent: '#C98A42' },
      { boxFill: '#F8E9EE', lidFill: '#FFF6F9', ribbon: '#963854', stroke: '#3D1E28', accent: '#ECC478' },
      { boxFill: '#FDF0E9', lidFill: '#FFF9F5', ribbon: '#CC5E78', stroke: '#47292C', accent: '#E5B45C' },
    ],
  },
  atelier: {
    label: 'Atelier Papier',
    sets: [
      { boxFill: '#FFFDF8', lidFill: '#F9F0E2', ribbon: '#C84B59', stroke: '#3A2E28', accent: '#E5B45C' },
      { boxFill: '#F4EAE0', lidFill: '#FFFDF8', ribbon: '#21463A', stroke: '#2F3631', accent: '#D89E54' },
      { boxFill: '#FCECEF', lidFill: '#FFF9FA', ribbon: '#B4455E', stroke: '#3F2830', accent: '#E8BC6A' },
      { boxFill: '#EAF2EE', lidFill: '#F7FBF9', ribbon: '#C98A42', stroke: '#2A3A33', accent: '#C84B59' },
    ],
  },
  festive: {
    label: 'Automne & Fêtes',
    sets: [
      { boxFill: '#FFF4E6', lidFill: '#FCE4C8', ribbon: '#D96B27', stroke: '#4A2512', accent: '#E6B24C' },
      { boxFill: '#F9E7EA', lidFill: '#FFF7F8', ribbon: '#C53545', stroke: '#4A1D24', accent: '#E4B457' },
      { boxFill: '#FDF4DC', lidFill: '#FFFDF5', ribbon: '#214E3D', stroke: '#1D362C', accent: '#DF9B42' },
      { boxFill: '#F5ECF9', lidFill: '#FCF7FE', ribbon: '#7A4E94', stroke: '#342042', accent: '#E69F45' },
    ],
  },
};

export const ADVENTURE_DECOR_OPTIONS: Array<{
  key: AdventureDecorStyleKey;
  label: string;
}> = [
  { key: 'stars', label: 'Étoiles' },
  { key: 'hearts', label: 'Cœurs' },
  { key: 'petals', label: 'Pétales' },
  { key: 'autumn', label: 'Feuilles & lunes' },
  { key: 'snowflakes', label: 'Flocons' },
  { key: 'ribbons', label: 'Rubans' },
  { key: 'botanical', label: 'Brindilles' },
  { key: 'none', label: 'Épuré' },
];

export const ADVENTURE_STEP_TOKEN_OPTIONS: Array<{
  key: AdventureStepTokenStyleKey;
  label: string;
  hint: string;
}> = [
  { key: 'star_medallion', label: 'Médaillon étoilé', hint: 'Universel' },
  { key: 'gift', label: 'Cadeaux', hint: 'Après-Noël / Fêtes' },
  { key: 'heart_envelope', label: 'Enveloppes cœur', hint: 'Saint-Valentin' },
  { key: 'flower', label: 'Fleurs', hint: 'Printemps' },
  { key: 'pumpkin', label: 'Citrouilles', hint: 'Halloween' },
  { key: 'custom_image', label: 'Mon image', hint: 'Import perso' },
];

export const ADVENTURE_COMPLETED_STEP_OPTIONS: Array<{
  key: AdventureCompletedStepStyleKey;
  label: string;
}> = [
  { key: 'check_badge', label: 'Visuel + coche' },
  { key: 'glow_star', label: 'Visuel + étoile dorée' },
  { key: 'chosen_preview', label: 'Aperçu de la création' },
  { key: 'custom_image', label: 'Image personnalisée' },
];

export const ADVENTURE_CARD_BACK_OPTIONS: Array<{
  key: AdventureCardBackStyleKey;
  label: string;
}> = [
  { key: 'stars', label: 'Étoiles pastel' },
  { key: 'hearts', label: 'Cœurs & lettres' },
  { key: 'floral', label: 'Floral printemps' },
  { key: 'autumn_magic', label: 'Lune & automne' },
  { key: 'gift_ribbon', label: 'Rubans festifs' },
  { key: 'custom_image', label: 'Mon image' },
];

export const ADVENTURE_ANIMATION_OPTIONS: Array<{
  key: AdventureStepAnimationStyleKey;
  label: string;
}> = [
  { key: 'float', label: 'Flottement doux' },
  { key: 'sway', label: 'Balancement léger' },
  { key: 'pulse', label: 'Pulsation douce' },
  { key: 'gift_peek', label: 'Couvercle qui s’entrouvre' },
  { key: 'none', label: 'Calme (fixe)' },
];

export interface AdventureOccasionPreset {
  id: string;
  label: string;
  patch: Partial<HomeInteractiveAdventureConfig>;
}

export const ADVENTURE_OCCASION_PRESETS: AdventureOccasionPreset[] = [
  {
    id: 'universal',
    label: 'Universel',
    patch: {
      eyebrow: 'Événement de l’atelier',
      title: 'Compose ton assortiment illustré',
      shortDescription:
        'Découvre et choisis tes {nombre} créations illustrées préférées, étape par étape ou en version surprise.',
      ctaLabel: 'Je commence l’aventure',
      backdropPreset: 'polar_frost',
      decorStyle: 'stars',
      giftPalette: 'frost',
      stepTokenStyle: 'star_medallion',
      completedStepStyle: 'check_badge',
      cardBackStyle: 'stars',
      stepAnimationStyle: 'float',
      texts: { ...DEFAULT_ADVENTURE_TEXTS },
    },
  },
  {
    id: 'after_christmas',
    label: 'Après-Noël (Cadeaux)',
    patch: {
      eyebrow: 'Événement d’hiver',
      title: 'L’Aventure des Petits Cadeaux',
      shortDescription:
        'Pioche tes {nombre} créations illustrées préférées et compose un assortiment hivernal sur mesure.',
      ctaLabel: 'Je commence l’aventure',
      backdropPreset: 'polar_frost',
      decorStyle: 'snowflakes',
      giftPalette: 'frost',
      stepTokenStyle: 'gift',
      completedStepStyle: 'check_badge',
      cardBackStyle: 'gift_ribbon',
      stepAnimationStyle: 'gift_peek',
      texts: {
        ...DEFAULT_ADVENTURE_TEXTS,
        subCtaCaption: '{nombre} cadeaux à découvrir',
        stepProgressTemplate: 'Cadeau {etape} sur {nombre}',
        firstStepHeading: 'Quel sera ton premier trésor ?',
        stepHeadingTemplate: 'Quel sera ton trésor n°{etape} ?',
        lastStepHeading: 'Quel sera ton dernier trésor ?',
        stepInstruction: 'Choisis la création qui te fait craquer !',
        finalCongratsTitle: 'Ton coffret est prêt !',
        finalCongratsSubtitle: 'Tous tes cadeaux sont réunis avec soin.',
      },
    },
  },
  {
    id: 'valentine',
    label: 'Saint-Valentin (Enveloppes)',
    patch: {
      eyebrow: 'Édition Saint-Valentin',
      title: 'Mes Enveloppes Coup de Cœur',
      shortDescription:
        'Glisse {nombre} créations tendres dans tes enveloppes illustrées, à ton rythme ou en version surprise.',
      ctaLabel: 'Composer mes enveloppes',
      backdropPreset: 'sakura_blush',
      decorStyle: 'hearts',
      giftPalette: 'blossom',
      stepTokenStyle: 'heart_envelope',
      completedStepStyle: 'check_badge',
      cardBackStyle: 'hearts',
      stepAnimationStyle: 'float',
      texts: {
        ...DEFAULT_ADVENTURE_TEXTS,
        subCtaCaption: '{nombre} enveloppes à remplir',
        stepProgressTemplate: 'Enveloppe {etape} sur {nombre}',
        firstStepHeading: 'Quelle création glisses-tu en premier ?',
        stepHeadingTemplate: 'Remplis l’enveloppe n°{etape}',
        lastStepHeading: 'Ta dernière enveloppe t’attend !',
        stepInstruction: 'Choisis l’illustration qui fait battre ton cœur !',
        finalCongratsTitle: 'Tes enveloppes sont cachetées !',
        finalCongratsSubtitle:
          'Tes {nombre} créations coup de cœur sont réunies avec tendresse.',
      },
    },
  },
  {
    id: 'spring',
    label: 'Printemps (Fleurs)',
    patch: {
      eyebrow: 'Rendez-vous de printemps',
      title: 'Mon Bouquet de Créations',
      shortDescription:
        'Cueille {nombre} créations illustrées de saison et compose un assortiment lumineux à ton image.',
      ctaLabel: 'Cueillir ma sélection',
      backdropPreset: 'spring_meadow',
      decorStyle: 'petals',
      giftPalette: 'pastel',
      stepTokenStyle: 'flower',
      completedStepStyle: 'glow_star',
      cardBackStyle: 'floral',
      stepAnimationStyle: 'sway',
      texts: {
        ...DEFAULT_ADVENTURE_TEXTS,
        subCtaCaption: '{nombre} fleurs à composer',
        stepProgressTemplate: 'Fleur {etape} sur {nombre}',
        firstStepHeading: 'Quelle sera ta première création ?',
        stepHeadingTemplate: 'Choisis ta création n°{etape}',
        lastStepHeading: 'Plus qu’une dernière création pour finir ton bouquet !',
        stepInstruction: 'Laisse-toi charmer par la création qui te fait sourire !',
        finalCongratsTitle: 'Ton bouquet de créations est prêt !',
        finalCongratsSubtitle:
          'Tes {nombre} créations printanières sont réunies avec soin.',
      },
    },
  },
  {
    id: 'halloween',
    label: 'Halloween (Citrouilles)',
    patch: {
      eyebrow: 'Spécial Automne & Halloween',
      title: 'La Récolte Enchantée',
      shortDescription:
        'Choisis {nombre} créations mystérieuses et compose ton assortiment d’automne illustré.',
      ctaLabel: 'Lancer la récolte',
      backdropPreset: 'autumn_amber',
      decorStyle: 'autumn',
      giftPalette: 'festive',
      stepTokenStyle: 'pumpkin',
      completedStepStyle: 'glow_star',
      cardBackStyle: 'autumn_magic',
      stepAnimationStyle: 'sway',
      texts: {
        ...DEFAULT_ADVENTURE_TEXTS,
        subCtaCaption: '{nombre} créations enchantées',
        stepProgressTemplate: 'Étape {etape} sur {nombre}',
        firstStepHeading: 'Quelle création rejoindra ta récolte ?',
        stepHeadingTemplate: 'Choisis ta création n°{etape}',
        lastStepHeading: 'Dernière création pour compléter ta récolte !',
        stepInstruction: 'Choisis l’illustration qui t’ensorcelle !',
        finalCongratsTitle: 'Ta récolte est complète !',
        finalCongratsSubtitle:
          'Tes {nombre} créations d’automne sont prêtes à rejoindre ton panier.',
      },
    },
  },
];

export function getStepAnimationClassName(style?: AdventureStepAnimationStyleKey): string {
  if (style === 'none') return '';
  if (style === 'sway') return 'sk-adv-step-sway';
  if (style === 'pulse') return 'sk-adv-step-pulse';
  if (style === 'gift_peek') return 'sk-adv-gift-card sk-adv-gift-float';
  return 'sk-adv-gift-float';
}

interface IllustratedClosedGiftSvgProps {
  index: number;
  paletteKey: AdventureGiftPaletteKey;
  sizeClass?: string;
}

/**
 * Handcrafted stationery-kawaii closed gift illustration.
 */
export const IllustratedClosedGiftSvg: React.FC<IllustratedClosedGiftSvgProps> = ({
  index,
  paletteKey,
  sizeClass = 'w-16 h-16 sm:w-20 sm:h-20',
}) => {
  const palette = ADVENTURE_GIFT_PALETTES[paletteKey] || ADVENTURE_GIFT_PALETTES.frost;
  const c = palette.sets[index % palette.sets.length];
  const variant = index % 4;

  const dims =
    variant === 0
      ? { bx: 20, by: 45, bw: 60, bh: 44, lx: 15, ly: 34, lw: 70, lh: 14, rx: 9 }
      : variant === 1
      ? { bx: 24, by: 40, bw: 52, bh: 49, lx: 19, ly: 29, lw: 62, lh: 14, rx: 8 }
      : variant === 2
      ? { bx: 16, by: 48, bw: 68, bh: 41, lx: 12, ly: 37, lw: 76, lh: 14, rx: 10 }
      : { bx: 21, by: 46, bw: 58, bh: 43, lx: 16, ly: 35, lw: 68, lh: 14, rx: 14 };

  const cx = 50;
  const ribbonW = 10;

  return (
    <svg
      viewBox="0 0 100 100"
      className={`${sizeClass} drop-shadow-[0_8px_14px_rgba(30,27,24,0.14)] overflow-visible`}
      aria-hidden="true"
    >
      <ellipse cx="50" cy="92" rx="28" ry="4.5" fill="rgba(20,16,14,0.14)" />
      <rect
        x={dims.bx}
        y={dims.by}
        width={dims.bw}
        height={dims.bh}
        rx={dims.rx}
        fill={c.boxFill}
        stroke={c.stroke}
        strokeWidth="2.1"
      />
      <rect
        x={dims.bx + 4.5}
        y={dims.by + 4.5}
        width={dims.bw - 9}
        height={dims.bh - 9}
        rx={Math.max(4, dims.rx - 3)}
        fill="none"
        stroke={c.ribbon}
        strokeOpacity="0.18"
        strokeWidth="1.2"
        strokeDasharray="3 3"
      />
      {(variant === 1 || variant === 3) && (
        <rect
          x={dims.bx + 1}
          y={dims.by + dims.bh * 0.48}
          width={dims.bw - 2}
          height="7"
          fill={c.ribbon}
          fillOpacity="0.18"
        />
      )}
      <rect
        x={cx - ribbonW / 2}
        y={dims.by + 1}
        width={ribbonW}
        height={dims.bh - 2}
        fill={c.ribbon}
      />
      <circle
        cx={cx}
        cy={dims.by + dims.bh * 0.52}
        r="5.2"
        fill={c.accent}
        stroke={c.stroke}
        strokeWidth="1.4"
      />
      <path
        d={`M${cx} ${dims.by + dims.bh * 0.52 - 2.6} L${cx + 0.8} ${dims.by + dims.bh * 0.52 - 0.8} L${cx + 2.6} ${dims.by + dims.bh * 0.52} L${cx + 0.8} ${dims.by + dims.bh * 0.52 + 0.8} L${cx} ${dims.by + dims.bh * 0.52 + 2.6} L${cx - 0.8} ${dims.by + dims.bh * 0.52 + 0.8} L${cx - 2.6} ${dims.by + dims.bh * 0.52} L${cx - 0.8} ${dims.by + dims.bh * 0.52 - 0.8} Z`}
        fill="#FFFDF8"
      />
      <g className="sk-adv-gift-lid">
        <rect
          x={dims.lx + 2}
          y={dims.ly + dims.lh - 1}
          width={dims.lw - 4}
          height="3.2"
          rx="1.6"
          fill="rgba(30,27,24,0.12)"
        />
        <rect
          x={dims.lx}
          y={dims.ly}
          width={dims.lw}
          height={dims.lh}
          rx={Math.min(7, dims.rx)}
          fill={c.lidFill}
          stroke={c.stroke}
          strokeWidth="2.1"
        />
        <rect
          x={cx - ribbonW / 2}
          y={dims.ly + 1}
          width={ribbonW}
          height={dims.lh - 2}
          fill={c.ribbon}
        />
        <path
          d={`M${cx} ${dims.ly + 1} C${cx - 6} ${dims.ly - 15}, ${cx - 23} ${dims.ly - 13}, ${cx - 19} ${dims.ly - 2} C${cx - 16} ${dims.ly + 3}, ${cx - 5} ${dims.ly + 2}, ${cx} ${dims.ly + 1} Z`}
          fill={c.ribbon}
          stroke={c.stroke}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d={`M${cx} ${dims.ly + 1} C${cx + 6} ${dims.ly - 15}, ${cx + 23} ${dims.ly - 13}, ${cx + 19} ${dims.ly - 2} C${cx + 16} ${dims.ly + 3}, ${cx + 5} ${dims.ly + 2}, ${cx} ${dims.ly + 1} Z`}
          fill={c.ribbon}
          stroke={c.stroke}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <circle
          cx={cx}
          cy={dims.ly}
          r="4.2"
          fill={c.ribbon}
          stroke={c.stroke}
          strokeWidth="1.9"
        />
      </g>
    </svg>
  );
};

/**
 * Universal default: charming scalloped starry charm / studio medallion.
 */
const IllustratedStarMedallionSvg: React.FC<{
  index: number;
  paletteKey: AdventureGiftPaletteKey;
  sizeClass: string;
}> = ({ index, paletteKey, sizeClass }) => {
  const palette = ADVENTURE_GIFT_PALETTES[paletteKey] || ADVENTURE_GIFT_PALETTES.frost;
  const c = palette.sets[index % palette.sets.length];

  return (
    <svg
      viewBox="0 0 100 100"
      className={`${sizeClass} drop-shadow-[0_8px_14px_rgba(24,52,78,0.14)] overflow-visible`}
      aria-hidden="true"
    >
      <ellipse cx="50" cy="91" rx="24" ry="4" fill="rgba(20,30,45,0.12)" />
      {/* Scalloped charm silhouette */}
      <circle cx="50" cy="49" r="34" fill={c.boxFill} stroke={c.stroke} strokeWidth="2.1" />
      <circle
        cx="50"
        cy="49"
        r="27"
        fill={c.lidFill}
        stroke={c.ribbon}
        strokeOpacity="0.4"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
      {/* Top tiny ribbon loop */}
      <path
        d="M44 16 C44 9, 56 9, 56 16"
        fill="none"
        stroke={c.ribbon}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Central 4-point star emblem */}
      <path
        d="M50 28 L55.5 43.5 L71 49 L55.5 54.5 L50 70 L44.5 54.5 L29 49 L44.5 43.5 Z"
        fill={c.accent}
        stroke={c.stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="50" cy="49" r="4.2" fill="#FFFDF8" />
      {/* Tiny corner dots */}
      <circle cx="33" cy="33" r="2.2" fill={c.ribbon} fillOpacity="0.65" />
      <circle cx="67" cy="65" r="2.2" fill={c.ribbon} fillOpacity="0.65" />
    </svg>
  );
};

/**
 * Valentine's Day: pastel sealed stationery envelope with a sculpted heart wax seal.
 */
const IllustratedHeartEnvelopeSvg: React.FC<{
  index: number;
  paletteKey: AdventureGiftPaletteKey;
  sizeClass: string;
}> = ({ index, paletteKey, sizeClass }) => {
  const palette = ADVENTURE_GIFT_PALETTES[paletteKey] || ADVENTURE_GIFT_PALETTES.blossom;
  const c = palette.sets[index % palette.sets.length];

  return (
    <svg
      viewBox="0 0 100 100"
      className={`${sizeClass} drop-shadow-[0_8px_14px_rgba(71,33,45,0.15)] overflow-visible`}
      aria-hidden="true"
    >
      <ellipse cx="50" cy="88" rx="30" ry="4.5" fill="rgba(55,25,35,0.12)" />
      {/* Envelope body */}
      <rect
        x="14"
        y="28"
        width="72"
        height="50"
        rx="9"
        fill={c.boxFill}
        stroke={c.stroke}
        strokeWidth="2.1"
      />
      {/* Inner stitched detail */}
      <rect
        x="19"
        y="33"
        width="62"
        height="40"
        rx="6"
        fill="none"
        stroke={c.ribbon}
        strokeOpacity="0.24"
        strokeWidth="1.2"
        strokeDasharray="3 3"
      />
      {/* Bottom envelope fold lines */}
      <path
        d="M17 75 L42 54 M83 75 L58 54"
        stroke={c.stroke}
        strokeOpacity="0.28"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      {/* Top flap */}
      <path
        d="M16 31 L50 57 L84 31"
        fill={c.lidFill}
        stroke={c.stroke}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Sculpted kawaii heart seal */}
      <path
        d="M50 64 C50 64, 37 56, 37 48.5 C37 44.3, 40.5 41.5, 44.2 41.5 C47 41.5, 48.9 43.2, 50 45.2 C51.1 43.2, 53 41.5, 55.8 41.5 C59.5 41.5, 63 44.3, 63 48.5 C63 56, 50 64, 50 64 Z"
        fill={c.ribbon}
        stroke={c.stroke}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M42.5 46.5 Q43.8 44.5 46 45"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.7"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
};

/**
 * Spring: charming layered kawaii blossom with soft petals and sunny center.
 */
const IllustratedFlowerSvg: React.FC<{
  index: number;
  paletteKey: AdventureGiftPaletteKey;
  sizeClass: string;
}> = ({ index, paletteKey, sizeClass }) => {
  const palette = ADVENTURE_GIFT_PALETTES[paletteKey] || ADVENTURE_GIFT_PALETTES.pastel;
  const c = palette.sets[index % palette.sets.length];

  return (
    <svg
      viewBox="0 0 100 100"
      className={`${sizeClass} drop-shadow-[0_8px_14px_rgba(35,68,50,0.14)] overflow-visible`}
      aria-hidden="true"
    >
      <ellipse cx="50" cy="91" rx="22" ry="4" fill="rgba(35,68,50,0.12)" />
      {/* Gentle leaves peeking behind */}
      <path
        d="M34 74 Q20 72 22 60 Q35 60 39 71 Z"
        fill="#7CC096"
        stroke={c.stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M66 74 Q80 72 78 60 Q65 60 61 71 Z"
        fill="#7CC096"
        stroke={c.stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* 5 rounded kawaii petals */}
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse
          key={deg}
          cx="50"
          cy="28"
          rx="14"
          ry="18"
          fill={c.boxFill}
          stroke={c.stroke}
          strokeWidth="2"
          transform={`rotate(${deg} 50 50)`}
        />
      ))}
      {/* Inner petal blush */}
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse
          key={`in-${deg}`}
          cx="50"
          cy="34"
          rx="6.5"
          ry="9"
          fill={c.ribbon}
          fillOpacity="0.22"
          transform={`rotate(${deg} 50 50)`}
        />
      ))}
      {/* Sunny center */}
      <circle cx="50" cy="50" r="13.5" fill={c.accent} stroke={c.stroke} strokeWidth="2" />
      <circle cx="46" cy="46.5" r="2.2" fill="#FFFDF8" fillOpacity="0.85" />
    </svg>
  );
};

/**
 * Halloween / Autumn: cozy illustrated pumpkin with curly stem and warm highlights.
 */
const IllustratedPumpkinSvg: React.FC<{
  index: number;
  paletteKey: AdventureGiftPaletteKey;
  sizeClass: string;
}> = ({ index, paletteKey, sizeClass }) => {
  const palette = ADVENTURE_GIFT_PALETTES[paletteKey] || ADVENTURE_GIFT_PALETTES.festive;
  const c = palette.sets[index % palette.sets.length];
  const pumpkinMain = index % 2 === 0 ? '#F28B44' : '#EA7A38';
  const pumpkinSide = index % 2 === 0 ? '#DE6D29' : '#D46020';

  return (
    <svg
      viewBox="0 0 100 100"
      className={`${sizeClass} drop-shadow-[0_8px_14px_rgba(74,37,18,0.18)] overflow-visible`}
      aria-hidden="true"
    >
      <ellipse cx="50" cy="89" rx="30" ry="4.5" fill="rgba(55,26,12,0.15)" />
      {/* Cute curly vine & leaf */}
      <path
        d="M52 29 C54 16, 63 14, 62 21"
        fill="none"
        stroke="#4E7346"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path
        d="M49 28 Q37 22 39 14 Q49 16 51 26 Z"
        fill="#699A5D"
        stroke="#3A2214"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Left & right lobes */}
      <ellipse cx="32" cy="57" rx="18" ry="25" fill={pumpkinSide} stroke="#3A2214" strokeWidth="2.1" />
      <ellipse cx="68" cy="57" rx="18" ry="25" fill={pumpkinSide} stroke="#3A2214" strokeWidth="2.1" />
      {/* Center lobe */}
      <ellipse cx="50" cy="57" rx="20" ry="27" fill={pumpkinMain} stroke="#3A2214" strokeWidth="2.1" />
      {/* Cozy highlight & subtle star charm */}
      <path
        d="M39 42 Q37 52 40 62"
        fill="none"
        stroke="#FFE8CC"
        strokeOpacity="0.65"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M50 49 L51.8 54.2 L57 56 L51.8 57.8 L50 63 L48.2 57.8 L43 56 L48.2 54.2 Z"
        fill={c.accent}
        stroke="#3A2214"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export interface AdventureStepVisualProps {
  index: number;
  tokenStyle: AdventureStepTokenStyleKey;
  paletteKey: AdventureGiftPaletteKey;
  customImageUrl?: string;
  sizeClass?: string;
  altLabel?: string;
}

/**
 * Unified step token renderer: renders the chosen seasonal/universal SVG OR the merchant's uploaded image.
 */
export const AdventureStepVisual: React.FC<AdventureStepVisualProps> = ({
  index,
  tokenStyle,
  paletteKey,
  customImageUrl,
  sizeClass = 'w-16 h-16 sm:w-20 sm:h-20',
  altLabel = '',
}) => {
  const cleanCustomUrl = (customImageUrl || '').trim();
  if (tokenStyle === 'custom_image' && cleanCustomUrl) {
    return (
      <img
        src={getOptimizedProductImageUrl(cleanCustomUrl)}
        onError={(e) => handleOptimizedImageError(e, cleanCustomUrl)}
        alt={altLabel}
        referrerPolicy="no-referrer"
        className={`${sizeClass} object-contain drop-shadow-[0_8px_14px_rgba(24,42,60,0.18)] select-none`}
      />
    );
  }
  if (tokenStyle === 'gift') {
    return (
      <IllustratedClosedGiftSvg index={index} paletteKey={paletteKey} sizeClass={sizeClass} />
    );
  }
  if (tokenStyle === 'heart_envelope') {
    return (
      <IllustratedHeartEnvelopeSvg index={index} paletteKey={paletteKey} sizeClass={sizeClass} />
    );
  }
  if (tokenStyle === 'flower') {
    return <IllustratedFlowerSvg index={index} paletteKey={paletteKey} sizeClass={sizeClass} />;
  }
  if (tokenStyle === 'pumpkin') {
    return <IllustratedPumpkinSvg index={index} paletteKey={paletteKey} sizeClass={sizeClass} />;
  }
  return (
    <IllustratedStarMedallionSvg index={index} paletteKey={paletteKey} sizeClass={sizeClass} />
  );
};

interface AdventureCardBackVisualProps {
  stageTheme: ResolvedStageTheme;
  cardBackStyle: AdventureCardBackStyleKey;
  customImageUrl?: string;
  subtlePulse?: boolean;
}

/**
 * Collectible card back revealed face-down before flipping — supports built-in themes or uploaded custom artwork.
 */
export const AdventureCardBackVisual: React.FC<AdventureCardBackVisualProps> = ({
  stageTheme,
  cardBackStyle,
  customImageUrl,
  subtlePulse = false,
}) => {
  const cleanCustomUrl = (customImageUrl || '').trim();
  if (cardBackStyle === 'custom_image' && cleanCustomUrl) {
    return (
      <div
        className={`w-full h-full rounded-2xl border overflow-hidden shadow-sm relative select-none ${
          stageTheme.isDark ? 'border-white/25 bg-[#1B2542]' : 'border-[#B6D5EA] bg-white'
        } ${subtlePulse ? 'animate-pulse' : ''}`}
      >
        <img
          src={getOptimizedProductImageUrl(cleanCustomUrl)}
          onError={(e) => handleOptimizedImageError(e, cleanCustomUrl)}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const isDark = stageTheme.isDark;
  const isHearts = cardBackStyle === 'hearts' || (!isDark && stageTheme.key === 'sakura_blush' && cardBackStyle === 'stars');
  const isFloral = cardBackStyle === 'floral';
  const isAutumn = cardBackStyle === 'autumn_magic';
  const isGift = cardBackStyle === 'gift_ribbon';

  const bgGradient = isDark
    ? 'bg-gradient-to-br from-[#233259] via-[#1C2847] to-[#2B3361] border-[#4A5C8F]'
    : isHearts
    ? 'bg-gradient-to-br from-[#FFF1F5] via-[#FADCE5] to-[#F3C8D6] border-[#E7B6C5]'
    : isFloral
    ? 'bg-gradient-to-br from-[#F3FBF5] via-[#DEF3E4] to-[#CBE9D5] border-[#A9D6B8]'
    : isAutumn
    ? 'bg-gradient-to-br from-[#FFF5E8] via-[#FCE1C2] to-[#F5CBA1] border-[#E2AF7E]'
    : stageTheme.key === 'atelier_cream'
    ? 'bg-gradient-to-br from-[#FFF9F0] via-[#F5E8D5] to-[#ECD9BE] border-[#DFC7A4]'
    : 'bg-gradient-to-br from-[#EDF7FD] via-[#D7ECFA] to-[#C2E1F6] border-[#9EC8E5]';

  const frameStroke = isDark
    ? '#F3D28A'
    : isHearts
    ? '#C95474'
    : isFloral
    ? '#3E8260'
    : isAutumn
    ? '#B85A24'
    : '#4F8BB7';

  const primaryAccent = isDark
    ? '#F6D993'
    : isHearts
    ? '#D45779'
    : isFloral
    ? '#E2829D'
    : isAutumn
    ? '#D96C2B'
    : '#E2AF4C';

  const secondaryAccent = isDark
    ? '#9BB8EC'
    : isHearts
    ? '#E5B26B'
    : isFloral
    ? '#5AA37C'
    : isAutumn
    ? '#7F5296'
    : '#6AA6D1';

  return (
    <div
      className={`w-full h-full rounded-2xl border shadow-sm overflow-hidden flex items-center justify-center relative select-none ${bgGradient} ${
        subtlePulse ? 'animate-pulse' : ''
      }`}
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: isDark
            ? 'radial-gradient(circle at 50% 42%, rgba(246,217,147,0.18) 0%, transparent 68%)'
            : 'radial-gradient(circle at 50% 42%, rgba(255,255,255,0.72) 0%, transparent 70%)',
        }}
      />
      <svg
        viewBox="0 0 160 216"
        className="w-full h-full p-2.5 relative z-10"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <rect
          x="6"
          y="6"
          width="148"
          height="204"
          rx="14"
          fill="none"
          stroke={frameStroke}
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <rect
          x="12"
          y="12"
          width="136"
          height="192"
          rx="10"
          fill="none"
          stroke={frameStroke}
          strokeOpacity="0.28"
          strokeWidth="1"
          strokeDasharray="3 3.5"
        />

        {/* Corner mini sparkles */}
        <path d="M26 24 L27.6 28.4 L32 30 L27.6 31.6 L26 36 L24.4 31.6 L20 30 L24.4 28.4 Z" fill={primaryAccent} fillOpacity="0.82" />
        <path d="M134 24 L135.6 28.4 L140 30 L135.6 31.6 L134 36 L132.4 31.6 L128 30 L132.4 28.4 Z" fill={secondaryAccent} fillOpacity="0.74" />
        <path d="M26 180 L27.6 184.4 L32 186 L27.6 187.6 L26 192 L24.4 187.6 L20 186 L24.4 184.4 Z" fill={secondaryAccent} fillOpacity="0.74" />
        <path d="M134 180 L135.6 184.4 L140 186 L135.6 187.6 L134 192 L132.4 187.6 L128 186 L132.4 184.4 Z" fill={primaryAccent} fillOpacity="0.82" />

        {/* Central medallion */}
        <circle
          cx="80"
          cy="108"
          r="34"
          fill={isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.72)'}
          stroke={frameStroke}
          strokeOpacity="0.35"
          strokeWidth="1.4"
        />

        {/* Theme-specific center emblem */}
        {isHearts ? (
          <path
            d="M80 124 C80 124, 62 113, 62 102 C62 96.5, 66.8 92.5, 72 92.5 C75.8 92.5, 78.4 94.8, 80 97.6 C81.6 94.8, 84.2 92.5, 88 92.5 C93.2 92.5, 98 96.5, 98 102 C98 113, 80 124, 80 124 Z"
            fill={primaryAccent}
            stroke={frameStroke}
            strokeOpacity="0.55"
            strokeWidth="1.4"
          />
        ) : isFloral ? (
          <g>
            {[0, 72, 144, 216, 288].map((deg) => (
              <ellipse
                key={deg}
                cx="80"
                cy="94"
                rx="7.5"
                ry="10.5"
                fill={primaryAccent}
                fillOpacity="0.85"
                transform={`rotate(${deg} 80 108)`}
              />
            ))}
            <circle cx="80" cy="108" r="7.5" fill="#F2C864" />
          </g>
        ) : isAutumn ? (
          <g>
            {/* Crescent moon + tiny star */}
            <path
              d="M87 91 A17 17 0 1 0 94 119 A13 13 0 1 1 87 91 Z"
              fill={primaryAccent}
            />
            <path
              d="M93 96 L95 101 L100 103 L95 105 L93 110 L91 105 L86 103 L91 101 Z"
              fill={secondaryAccent}
            />
          </g>
        ) : isGift ? (
          <g fill="none" stroke={frameStroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="64" y="102" width="32" height="22" rx="4" fill={primaryAccent} fillOpacity="0.22" />
            <path d="M80 102 V124 M64 111 H96" />
            <path d="M80 102 C74 92, 63 94, 67 100 C70 103, 77 102, 80 102 Z" fill={primaryAccent} fillOpacity="0.45" />
            <path d="M80 102 C86 92, 97 94, 93 100 C90 103, 83 102, 80 102 Z" fill={primaryAccent} fillOpacity="0.45" />
          </g>
        ) : (
          <g>
            <path
              d="M80 86 L84.8 101.5 L100 108 L84.8 114.5 L80 130 L75.2 114.5 L60 108 L75.2 101.5 Z"
              fill={primaryAccent}
              stroke={isDark ? '#FFF4D4' : '#B98426'}
              strokeOpacity="0.65"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <circle cx="80" cy="108" r="3.4" fill="#FFFDF8" />
          </g>
        )}

        <circle cx="80" cy="56" r="2.2" fill={secondaryAccent} fillOpacity="0.6" />
        <circle cx="80" cy="160" r="2.2" fill={secondaryAccent} fillOpacity="0.6" />
      </svg>
    </div>
  );
};

interface AdventureAmbientDecorProps {
  decorStyle: AdventureDecorStyleKey;
  color: string;
  secondaryColor: string;
}

/**
 * Tasteful edge-framed animated decorative accents adaptable to any occasion.
 */
export const AdventureAmbientDecor: React.FC<AdventureAmbientDecorProps> = ({
  decorStyle,
  color,
  secondaryColor,
}) => {
  if (decorStyle === 'none') return null;

  if (decorStyle === 'stars') {
    const stars = [
      { top: '12%', left: '7%', size: 22, delay: '0s', dur: '3.6s', c: color },
      { top: '26%', left: '15%', size: 12, delay: '1.1s', dur: '4.2s', c: secondaryColor },
      { top: '72%', left: '9%', size: 16, delay: '0.6s', dur: '3.9s', c: color },
      { top: '16%', right: '8%', size: 24, delay: '0.4s', dur: '4.1s', c: color },
      { top: '36%', right: '14%', size: 13, delay: '1.4s', dur: '3.5s', c: secondaryColor },
      { top: '76%', right: '10%', size: 18, delay: '0.9s', dur: '4.4s', c: color },
    ];
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {stars.map((st, idx) => (
          <svg
            key={idx}
            viewBox="0 0 24 24"
            width={st.size}
            height={st.size}
            style={{
              position: 'absolute',
              top: st.top,
              left: st.left,
              right: st.right,
              ['--motif-delay' as string]: st.delay,
              ['--motif-dur' as string]: st.dur,
            }}
            className="sk-adv-star-twinkle hidden sm:block"
          >
            <path
              d="M12 1.5 L14.1 9.4 L22 12 L14.1 14.6 L12 22.5 L9.9 14.6 L2 12 L9.9 9.4 Z"
              fill={st.c}
              fillOpacity="0.72"
            />
          </svg>
        ))}
      </div>
    );
  }

  if (decorStyle === 'hearts') {
    const hearts = [
      { top: '12%', left: '7%', size: 22, delay: '0s', dur: '5.4s', c: color },
      { top: '30%', left: '14%', size: 13, delay: '1.2s', dur: '4.6s', c: secondaryColor },
      { top: '72%', left: '8%', size: 18, delay: '0.7s', dur: '5.1s', c: color },
      { top: '15%', right: '8%', size: 24, delay: '0.4s', dur: '5.5s', c: color },
      { top: '74%', right: '9%', size: 17, delay: '1.4s', dur: '4.9s', c: secondaryColor },
    ];
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {hearts.map((ht, idx) => (
          <svg
            key={idx}
            viewBox="0 0 24 24"
            width={ht.size}
            height={ht.size}
            style={{
              position: 'absolute',
              top: ht.top,
              left: ht.left,
              right: ht.right,
              ['--motif-delay' as string]: ht.delay,
              ['--motif-dur' as string]: ht.dur,
            }}
            className="sk-adv-motif-drift hidden sm:block"
          >
            <path
              d="M12 20.5 C12 20.5, 3.5 14.8, 3.5 9.2 C3.5 6.3, 5.9 4.2, 8.6 4.2 C10.3 4.2, 11.4 5.2, 12 6.5 C12.6 5.2, 13.7 4.2, 15.4 4.2 C18.1 4.2, 20.5 6.3, 20.5 9.2 C20.5 14.8, 12 20.5, 12 20.5 Z"
              fill={ht.c}
              fillOpacity="0.62"
            />
          </svg>
        ))}
      </div>
    );
  }

  if (decorStyle === 'petals') {
    const petals = [
      { top: '12%', left: '7%', size: 22, delay: '0s', dur: '5.8s', c: color },
      { top: '68%', left: '10%', size: 18, delay: '1.1s', dur: '5.2s', c: secondaryColor },
      { top: '16%', right: '8%', size: 24, delay: '0.6s', dur: '6.1s', c: color },
      { top: '74%', right: '9%', size: 19, delay: '1.6s', dur: '5.4s', c: secondaryColor },
    ];
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {petals.map((pt, idx) => (
          <svg
            key={idx}
            viewBox="0 0 28 28"
            width={pt.size}
            height={pt.size}
            style={{
              position: 'absolute',
              top: pt.top,
              left: pt.left,
              right: pt.right,
              ['--motif-delay' as string]: pt.delay,
              ['--motif-dur' as string]: pt.dur,
            }}
            className="sk-adv-motif-drift hidden sm:block"
          >
            <path
              d="M14 3 C20 7, 22 16, 14 25 C6 16, 8 7, 14 3 Z"
              fill={pt.c}
              fillOpacity="0.58"
            />
          </svg>
        ))}
      </div>
    );
  }

  if (decorStyle === 'autumn') {
    const items = [
      { top: '12%', left: '7%', size: 24, delay: '0s', dur: '6s', c: color, moon: true },
      { top: '70%', left: '9%', size: 20, delay: '1.2s', dur: '5.6s', c: secondaryColor, moon: false },
      { top: '15%', right: '8%', size: 22, delay: '0.6s', dur: '6.2s', c: secondaryColor, moon: true },
      { top: '74%', right: '9%', size: 20, delay: '1.8s', dur: '5.4s', c: color, moon: false },
    ];
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {items.map((it, idx) => (
          <svg
            key={idx}
            viewBox="0 0 28 28"
            width={it.size}
            height={it.size}
            style={{
              position: 'absolute',
              top: it.top,
              left: it.left,
              right: it.right,
              ['--motif-delay' as string]: it.delay,
              ['--motif-dur' as string]: it.dur,
            }}
            className="sk-adv-motif-drift hidden sm:block"
          >
            {it.moon ? (
              <path
                d="M17 5 A10 10 0 1 0 21 21 A7.5 7.5 0 1 1 17 5 Z"
                fill={it.c}
                fillOpacity="0.65"
              />
            ) : (
              <path
                d="M14 3 C19 8, 22 14, 14 24 C6 14, 9 8, 14 3 Z"
                fill={it.c}
                fillOpacity="0.58"
              />
            )}
          </svg>
        ))}
      </div>
    );
  }

  if (decorStyle === 'snowflakes') {
    const flakes = [
      { top: '11%', left: '7%', size: 26, delay: '0s', dur: '6.2s', c: color },
      { top: '68%', left: '10%', size: 20, delay: '1.5s', dur: '5.6s', c: secondaryColor },
      { top: '15%', right: '8%', size: 24, delay: '0.8s', dur: '6.5s', c: color },
      { top: '74%', right: '9%', size: 18, delay: '2.1s', dur: '5.8s', c: color },
    ];
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {flakes.map((fl, idx) => (
          <svg
            key={idx}
            viewBox="0 0 32 32"
            width={fl.size}
            height={fl.size}
            style={{
              position: 'absolute',
              top: fl.top,
              left: fl.left,
              right: fl.right,
              ['--motif-delay' as string]: fl.delay,
              ['--motif-dur' as string]: fl.dur,
            }}
            className="sk-adv-motif-drift hidden sm:block"
          >
            <g stroke={fl.c} strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.65" fill="none">
              <path d="M16 4 V28 M4 16 H28 M7.5 7.5 L24.5 24.5 M24.5 7.5 L7.5 24.5" />
              <path d="M13.5 7.5 L16 10 L18.5 7.5 M13.5 24.5 L16 22 L18.5 24.5" />
              <path d="M7.5 13.5 L10 16 L7.5 18.5 M24.5 13.5 L22 16 L24.5 18.5" />
            </g>
          </svg>
        ))}
      </div>
    );
  }

  if (decorStyle === 'ribbons') {
    const bows = [
      { top: '14%', left: '6%', size: 34, delay: '0s', dur: '6.4s', c: secondaryColor },
      { top: '72%', left: '9%', size: 28, delay: '1.3s', dur: '5.8s', c: color },
      { top: '16%', right: '7%', size: 32, delay: '0.7s', dur: '6.1s', c: color },
      { top: '74%', right: '8%', size: 28, delay: '1.9s', dur: '5.9s', c: secondaryColor },
    ];
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {bows.map((bw, idx) => (
          <svg
            key={idx}
            viewBox="0 0 40 32"
            width={bw.size}
            height={Math.round(bw.size * 0.8)}
            style={{
              position: 'absolute',
              top: bw.top,
              left: bw.left,
              right: bw.right,
              ['--motif-delay' as string]: bw.delay,
              ['--motif-dur' as string]: bw.dur,
            }}
            className="sk-adv-motif-drift hidden sm:block"
          >
            <g fill="none" stroke={bw.c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.62">
              <path d="M20 14 C14 5, 4 7, 6 14 C8 19, 15 17, 20 14 Z" />
              <path d="M20 14 C26 5, 36 7, 34 14 C32 19, 25 17, 20 14 Z" />
              <path d="M18 16 L12 27 M22 16 L28 27" />
              <circle cx="20" cy="14" r="2.2" fill={bw.c} fillOpacity="0.55" />
            </g>
          </svg>
        ))}
      </div>
    );
  }

  // 'botanical'
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg
        viewBox="0 0 120 120"
        className="sk-adv-motif-drift hidden sm:block absolute top-4 left-4 w-20 h-20 opacity-55"
        style={{ ['--motif-dur' as string]: '7s' }}
      >
        <g fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round">
          <path d="M18 96 Q42 56 84 22" />
          <path d="M36 70 Q24 54 36 44 Q46 56 36 70 Z" fill={color} fillOpacity="0.2" />
          <path d="M54 50 Q70 46 72 60 Q58 64 54 50 Z" fill={secondaryColor} fillOpacity="0.25" />
          <path d="M68 34 Q58 20 70 14 Q78 24 68 34 Z" fill={color} fillOpacity="0.2" />
        </g>
      </svg>
      <svg
        viewBox="0 0 120 120"
        className="sk-adv-motif-drift hidden sm:block absolute bottom-4 right-4 w-20 h-20 opacity-55 rotate-180"
        style={{ ['--motif-dur' as string]: '7.4s', ['--motif-delay' as string]: '1.2s' }}
      >
        <g fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round">
          <path d="M18 96 Q42 56 84 22" />
          <path d="M36 70 Q24 54 36 44 Q46 56 36 70 Z" fill={color} fillOpacity="0.2" />
          <path d="M54 50 Q70 46 72 60 Q58 64 54 50 Z" fill={secondaryColor} fillOpacity="0.25" />
          <path d="M68 34 Q58 20 70 14 Q78 24 68 34 Z" fill={color} fillOpacity="0.2" />
        </g>
      </svg>
    </div>
  );
};

/**
 * Universal illustrated emblem for "Je compose ma sélection" in the Mode Chooser modal.
 */
export const ModeComposeIllustration: React.FC<{ className?: string }> = ({
  className = 'w-20 h-20',
}) => (
  <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
    <circle cx="48" cy="48" r="40" fill="#EDF5FB" />
    <g transform="rotate(-14 34 52)">
      <rect x="20" y="24" width="28" height="36" rx="5" fill="#FFFDF8" stroke="#243B4E" strokeWidth="2" />
      <circle cx="34" cy="39" r="6" fill="#F2BCC8" />
      <path d="M27 51 H41" stroke="#C5D5E2" strokeWidth="2" strokeLinecap="round" />
    </g>
    <g transform="rotate(14 62 52)">
      <rect x="48" y="24" width="28" height="36" rx="5" fill="#FFFDF8" stroke="#243B4E" strokeWidth="2" />
      <path d="M62 33 L64 38 L69 39.5 L64 41 L62 46 L60 41 L55 39.5 L60 38 Z" fill="#E3B155" />
      <path d="M55 51 H69" stroke="#C5D5E2" strokeWidth="2" strokeLinecap="round" />
    </g>
    <rect x="33" y="18" width="30" height="40" rx="6" fill="#FFFFFF" stroke="#225C86" strokeWidth="2.2" />
    <circle cx="48" cy="34" r="7.5" fill="#EAF4FC" stroke="#225C86" strokeWidth="1.6" />
    <path d="M44.5 34.2 L47.2 36.8 L52 31.5" fill="none" stroke="#225C86" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M40 48 H56" stroke="#B7CFE0" strokeWidth="2.2" strokeLinecap="round" />
    <rect x="22" y="54" width="52" height="22" rx="7" fill="#225C86" stroke="#184363" strokeWidth="2" />
    <rect x="44" y="54" width="8" height="22" fill="#E6BC6A" />
  </svg>
);

/**
 * Universal illustrated emblem for "Surprise intégrale" in the Mode Chooser modal.
 */
export const ModeSurpriseIllustration: React.FC<{ className?: string }> = ({
  className = 'w-20 h-20',
}) => (
  <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
    <circle cx="48" cy="48" r="40" fill="#FCEEF3" />
    <path d="M24 26 L25.5 30 L29.5 31.5 L25.5 33 L24 37 L22.5 33 L18.5 31.5 L22.5 30 Z" fill="#E4B051" />
    <path d="M73 22 L74.2 25.2 L77.4 26.4 L74.2 27.6 L73 30.8 L71.8 27.6 L68.6 26.4 L71.8 25.2 Z" fill="#D56C82" />
    <rect x="26" y="26" width="44" height="50" rx="10" fill="#FFFDF8" stroke="#42222A" strokeWidth="2.1" />
    <rect x="31" y="31" width="34" height="40" rx="6" fill="none" stroke="#DF8EA2" strokeWidth="1.4" strokeDasharray="3 3" />
    <circle cx="48" cy="51" r="12" fill="#F2C86F" stroke="#42222A" strokeWidth="1.9" />
    <text
      x="48"
      y="56"
      textAnchor="middle"
      fontSize="14"
      fontWeight="800"
      fill="#42222A"
      fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
    >
      ?
    </text>
  </svg>
);
