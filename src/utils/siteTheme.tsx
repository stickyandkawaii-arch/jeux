import React, { createContext, useContext, useEffect, useState } from 'react';
import { CustomSiteAmbiance, ShopStoreSettings, SiteThemeMode } from '../types';

export const SITE_THEME_STORAGE_KEY = 'sk_site_theme';
export const CUSTOM_AMBIANCE_STORAGE_KEY = 'sk_site_custom_ambiance';

export interface SiteThemeMeta {
  id: SiteThemeMode;
  label: string;
  shortLabel: string;
  description: string;
  previewSwatches: [string, string, string];
  iconEmoji: string;
}

export interface ResolvedSiteAmbiance {
  id: string;
  isCustom: boolean;
  label: string;
  shortLabel: string;
  description: string;
  iconEmoji: string;
  baseTheme: SiteThemeMode;
  previewSwatches: [string, string, string];
  custom?: CustomSiteAmbiance;
}

export const SITE_THEMES_META: Record<SiteThemeMode, SiteThemeMeta> = {
  noel: {
    id: 'noel',
    label: 'Noël festif (Chalet & Sapin)',
    shortLabel: 'Noël',
    description:
      'Guirlandes de sapin illuminées, houx, rubans rouge rubis & vert sapin sur toute la boutique et les e-mails.',
    previewSwatches: ['#21463A', '#B82E3D', '#C99A3B'],
    iconEmoji: '🎄',
  },
  hiver: {
    id: 'hiver',
    label: 'Hiver doux (Sans Noël)',
    shortLabel: 'Hiver',
    description:
      'Ambiance givrée bleu glacier & ardoise avec flocons délicats, sans décorations de Noël, dans la boutique et les e-mails.',
    previewSwatches: ['#2B5B7A', '#4E82A6', '#EBF4FA'],
    iconEmoji: '❄️',
  },
  classique: {
    id: 'classique',
    label: 'Classique · Violet Parme',
    shortLabel: 'Violet Parme',
    description:
      'Charte graphique permanente toute l’année dans des tons violet parme & lilas doux, site et e-mails inclus.',
    previewSwatches: ['#5D3B82', '#8A5EB0', '#F6F2FB'],
    iconEmoji: '🌸',
  },
};

export interface AmbiancePalettePreset {
  id: string;
  name: string;
  iconEmoji: string;
  baseTheme: SiteThemeMode;
  description: string;
  primaryColor: string;
  accentColor: string;
  pageBgColor: string;
  softSurfaceColor: string;
  borderColor: string;
  highlightColor: string;
}

export const AMBIANCE_PALETTE_PRESETS: AmbiancePalettePreset[] = [
  {
    id: 'printemps_sauge',
    name: 'Printemps Sauge & Pivoine',
    iconEmoji: '🌷',
    baseTheme: 'classique',
    description: 'Vert sauge apaisant, rose pivoine et fond crème printanier.',
    primaryColor: '#3B6B59',
    accentColor: '#C75D7A',
    pageBgColor: '#FBF7F4',
    softSurfaceColor: '#EFF6F2',
    borderColor: '#CFE1D7',
    highlightColor: '#F5D59B',
  },
  {
    id: 'automne_terracotta',
    name: 'Automne Terracotta & Miel',
    iconEmoji: '🍂',
    baseTheme: 'classique',
    description: 'Brun châtaigne chaleureux, terracotta doux et papier lin.',
    primaryColor: '#6C3D28',
    accentColor: '#C4643E',
    pageBgColor: '#FBF5EE',
    softSurfaceColor: '#F6ECE2',
    borderColor: '#E3CEBC',
    highlightColor: '#F2C97D',
  },
  {
    id: 'ete_corail',
    name: 'Été Corail & Lagune',
    iconEmoji: '☀️',
    baseTheme: 'classique',
    description: 'Bleu lagune lumineux, corail vitaminé et sable clair.',
    primaryColor: '#256372',
    accentColor: '#D9604B',
    pageBgColor: '#FCF8F2',
    softSurfaceColor: '#EEF7F8',
    borderColor: '#C8E1E5',
    highlightColor: '#F9D976',
  },
  {
    id: 'valentin_framboise',
    name: 'Douceur Framboise & Rose',
    iconEmoji: '💌',
    baseTheme: 'classique',
    description: 'Bordeaux framboise, rose tendre et papier poudré.',
    primaryColor: '#7A2E4B',
    accentColor: '#C94B72',
    pageBgColor: '#FDF6F8',
    softSurfaceColor: '#F9EAF0',
    borderColor: '#E8CAD6',
    highlightColor: '#F6D39C',
  },
  {
    id: 'lavande_atelier',
    name: 'Lavande & Lin Doux',
    iconEmoji: '🪻',
    baseTheme: 'classique',
    description: 'Prune lavande veloutée, parme clair et toile de lin.',
    primaryColor: '#4E4376',
    accentColor: '#8B74B8',
    pageBgColor: '#F7F5FC',
    softSurfaceColor: '#EFEBF8',
    borderColor: '#D5CCE8',
    highlightColor: '#E8D6FA',
  },
  {
    id: 'givre_sapin',
    name: 'Forêt Givrée',
    iconEmoji: '🌲',
    baseTheme: 'hiver',
    description: 'Vert pin profond et bleu glacier pour un hiver féerique sans Noël.',
    primaryColor: '#234C4A',
    accentColor: '#4B8296',
    pageBgColor: '#EFF6F8',
    softSurfaceColor: '#E6F2F4',
    borderColor: '#C2D9DF',
    highlightColor: '#CBE7ED',
  },
];

export interface EmailThemeTokens {
  theme: SiteThemeMode;
  pageBg: string;
  cardBg: string;
  borderColor: string;
  accentColor: string;
  accentBorderColor: string;
  primaryTextColor: string;
  bodyTextColor: string;
  mutedTextColor: string;
  trimGoldColor: string;
  awningColors: [string, string, string, string];
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  bulletsBg: string;
  bulletsBorder: string;
  kvBg: string;
  kvBorder: string;
  dividerDashed: string;
  signatureBg: string;
  signatureBorder: string;
  signatureLine: string;
  footerBg: string;
  footerAccentText: string;
  footerMutedText: string;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (HEX_COLOR_RE.test(trimmed)) return trimmed.toUpperCase();
  }
  return fallback;
}

export function normalizeSiteThemeMode(value?: unknown): SiteThemeMode {
  if (value === 'hiver' || value === 'classique' || value === 'noel') {
    return value;
  }
  return 'noel';
}

export function isBuiltInThemeId(id?: string | null): id is SiteThemeMode {
  return id === 'noel' || id === 'hiver' || id === 'classique';
}

export function sanitizeCustomAmbiance(raw: unknown): CustomSiteAmbiance | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!id || !name || isBuiltInThemeId(id)) return null;
  return {
    id,
    name: name.slice(0, 60),
    shortLabel:
      typeof obj.shortLabel === 'string' && obj.shortLabel.trim()
        ? obj.shortLabel.trim().slice(0, 32)
        : name.slice(0, 28),
    description:
      typeof obj.description === 'string' ? obj.description.trim().slice(0, 180) : '',
    iconEmoji:
      typeof obj.iconEmoji === 'string' && obj.iconEmoji.trim()
        ? obj.iconEmoji.trim().slice(0, 8)
        : '✨',
    baseTheme: normalizeSiteThemeMode(obj.baseTheme || 'classique'),
    primaryColor: sanitizeHexColor(obj.primaryColor, '#5D3B82'),
    accentColor: sanitizeHexColor(obj.accentColor, '#8A5EB0'),
    pageBgColor: sanitizeHexColor(obj.pageBgColor, '#F6F2FB'),
    softSurfaceColor: sanitizeHexColor(obj.softSurfaceColor, '#EFE7F8'),
    borderColor: sanitizeHexColor(obj.borderColor, '#D8C8EC'),
    highlightColor: sanitizeHexColor(obj.highlightColor, '#E7D4FA'),
    createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : undefined,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : undefined,
  };
}

export function getCustomAmbiancesFromSettings(
  storeSettings?: ShopStoreSettings | null
): CustomSiteAmbiance[] {
  const rawList = storeSettings?.companySettings?.customAmbiances;
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<string>();
  const result: CustomSiteAmbiance[] = [];
  rawList.forEach((item) => {
    const clean = sanitizeCustomAmbiance(item);
    if (clean && !seen.has(clean.id)) {
      seen.add(clean.id);
      result.push(clean);
    }
  });
  return result;
}

export function getActiveCustomAmbianceFromSettings(
  storeSettings?: ShopStoreSettings | null
): CustomSiteAmbiance | null {
  const activeId = storeSettings?.companySettings?.activeCustomAmbianceId?.trim();
  if (!activeId) return null;
  const list = getCustomAmbiancesFromSettings(storeSettings);
  return list.find((a) => a.id === activeId) || null;
}

export function toResolvedAmbiance(custom: CustomSiteAmbiance): ResolvedSiteAmbiance {
  return {
    id: custom.id,
    isCustom: true,
    label: custom.name,
    shortLabel: custom.shortLabel || custom.name,
    description:
      custom.description ||
      `Ambiance personnalisée (décor ${SITE_THEMES_META[custom.baseTheme].shortLabel}).`,
    iconEmoji: custom.iconEmoji || '✨',
    baseTheme: custom.baseTheme,
    previewSwatches: [custom.primaryColor, custom.accentColor, custom.pageBgColor],
    custom,
  };
}

export function getAllSiteAmbiances(
  customAmbiances?: CustomSiteAmbiance[]
): ResolvedSiteAmbiance[] {
  const builtIns: ResolvedSiteAmbiance[] = (['noel', 'hiver', 'classique'] as SiteThemeMode[]).map(
    (mode) => {
      const meta = SITE_THEMES_META[mode];
      return {
        id: mode,
        isCustom: false,
        label: meta.label,
        shortLabel: meta.shortLabel,
        description: meta.description,
        iconEmoji: meta.iconEmoji,
        baseTheme: mode,
        previewSwatches: meta.previewSwatches,
      };
    }
  );
  const customs = (customAmbiances || [])
    .map((c) => sanitizeCustomAmbiance(c))
    .filter((c): c is CustomSiteAmbiance => Boolean(c))
    .map(toResolvedAmbiance);
  return [...builtIns, ...customs];
}

export function resolveAmbianceById(
  ambianceId: string | null | undefined,
  customAmbiances: CustomSiteAmbiance[],
  fallbackGlobalTheme: SiteThemeMode = 'noel',
  fallbackGlobalCustom?: CustomSiteAmbiance | null
): ResolvedSiteAmbiance {
  const all = getAllSiteAmbiances(customAmbiances);
  const trimmed = typeof ambianceId === 'string' ? ambianceId.trim() : '';
  if (trimmed) {
    const found = all.find((a) => a.id === trimmed);
    if (found) return found;
  }
  if (fallbackGlobalCustom) {
    return toResolvedAmbiance(fallbackGlobalCustom);
  }
  const normalizedFallback = normalizeSiteThemeMode(fallbackGlobalTheme);
  return all.find((a) => a.id === normalizedFallback) || all[0];
}

export function getAmbianceCssVars(custom: CustomSiteAmbiance): Record<string, string> {
  return {
    '--sk-primary': custom.primaryColor,
    '--sk-accent': custom.accentColor,
    '--sk-bg': custom.pageBgColor,
    '--sk-soft': custom.softSurfaceColor,
    '--sk-border': custom.borderColor,
    '--sk-highlight': custom.highlightColor,
  };
}

const CUSTOM_CSS_VAR_KEYS = [
  '--sk-primary',
  '--sk-accent',
  '--sk-bg',
  '--sk-soft',
  '--sk-border',
  '--sk-highlight',
] as const;

export function getActiveSiteTheme(explicitTheme?: SiteThemeMode | null): SiteThemeMode {
  if (explicitTheme === 'hiver' || explicitTheme === 'classique' || explicitTheme === 'noel') {
    return explicitTheme;
  }
  if (typeof document !== 'undefined') {
    const domAttr = document.documentElement.dataset.skTheme;
    if (domAttr === 'hiver' || domAttr === 'classique' || domAttr === 'noel') {
      return domAttr;
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(SITE_THEME_STORAGE_KEY);
      if (saved === 'hiver' || saved === 'classique' || saved === 'noel') {
        return saved;
      }
      const rawShop = window.localStorage.getItem('sticky_shop_settings');
      if (rawShop) {
        const parsed = JSON.parse(rawShop);
        if (
          parsed &&
          (parsed.siteTheme === 'hiver' || parsed.siteTheme === 'classique' || parsed.siteTheme === 'noel')
        ) {
          return parsed.siteTheme;
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return 'noel';
}

export function getStoredCustomAmbiance(): CustomSiteAmbiance | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CUSTOM_AMBIANCE_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeCustomAmbiance(JSON.parse(raw));
  } catch {
    return null;
  }
}

const themeListeners = new Set<(theme: SiteThemeMode) => void>();

export function subscribeSiteTheme(listener: (theme: SiteThemeMode) => void): () => void {
  themeListeners.add(listener);
  return () => {
    themeListeners.delete(listener);
  };
}

export function applySiteAmbianceToDom(
  theme: SiteThemeMode,
  customAmbiance?: CustomSiteAmbiance | null
) {
  const cleanCustom = customAmbiance ? sanitizeCustomAmbiance(customAmbiance) : null;
  const normalized = cleanCustom
    ? normalizeSiteThemeMode(cleanCustom.baseTheme)
    : normalizeSiteThemeMode(theme);

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.skTheme = normalized;
    if (cleanCustom) {
      root.dataset.skCustomAmbiance = 'true';
      const vars = getAmbianceCssVars(cleanCustom);
      Object.entries(vars).forEach(([key, val]) => {
        root.style.setProperty(key, val);
      });
    } else {
      delete root.dataset.skCustomAmbiance;
      CUSTOM_CSS_VAR_KEYS.forEach((key) => {
        root.style.removeProperty(key);
      });
    }
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SITE_THEME_STORAGE_KEY, normalized);
      if (cleanCustom) {
        window.localStorage.setItem(CUSTOM_AMBIANCE_STORAGE_KEY, JSON.stringify(cleanCustom));
      } else {
        window.localStorage.removeItem(CUSTOM_AMBIANCE_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }

  const notify = () => {
    themeListeners.forEach((fn) => {
      try {
        fn(normalized);
      } catch {
        // ignore subscriber errors
      }
    });
  };
  if (typeof queueMicrotask === 'function') {
    queueMicrotask(notify);
  } else {
    setTimeout(notify, 0);
  }
}

export function applySiteThemeToDom(theme: SiteThemeMode) {
  applySiteAmbianceToDom(theme, null);
}

export function getEmailThemeTokens(
  theme?: SiteThemeMode,
  customAmbiance?: CustomSiteAmbiance | null
): EmailThemeTokens {
  const autoCustom =
    customAmbiance === undefined && (!theme || normalizeSiteThemeMode(theme) === getActiveSiteTheme())
      ? getStoredCustomAmbiance()
      : customAmbiance;
  const cleanCustom = autoCustom ? sanitizeCustomAmbiance(autoCustom) : null;
  if (cleanCustom) {
    const emoji = cleanCustom.iconEmoji || '✨';
    return {
      theme: cleanCustom.baseTheme,
      pageBg: cleanCustom.pageBgColor,
      cardBg: '#FFFDF9',
      borderColor: cleanCustom.primaryColor,
      accentColor: cleanCustom.accentColor,
      accentBorderColor: cleanCustom.primaryColor,
      primaryTextColor: cleanCustom.primaryColor,
      bodyTextColor: '#2B2420',
      mutedTextColor: '#665E58',
      trimGoldColor: cleanCustom.highlightColor,
      awningColors: [
        cleanCustom.accentColor,
        '#FFFDF9',
        cleanCustom.primaryColor,
        cleanCustom.softSurfaceColor,
      ],
      badgeBg: cleanCustom.softSurfaceColor,
      badgeBorder: cleanCustom.borderColor,
      badgeText: cleanCustom.accentColor,
      bulletsBg: cleanCustom.pageBgColor,
      bulletsBorder: cleanCustom.borderColor,
      kvBg: cleanCustom.softSurfaceColor,
      kvBorder: cleanCustom.borderColor,
      dividerDashed: cleanCustom.borderColor,
      signatureBg: cleanCustom.softSurfaceColor,
      signatureBorder: cleanCustom.borderColor,
      signatureLine: `${emoji} Préparé à la main avec amour dans mon atelier ${emoji}`,
      footerBg: cleanCustom.primaryColor,
      footerAccentText: cleanCustom.highlightColor,
      footerMutedText: cleanCustom.softSurfaceColor,
    };
  }

  const active = normalizeSiteThemeMode(theme);
  if (active === 'classique') {
    return {
      theme: 'classique',
      pageBg: '#F6F2FB',
      cardBg: '#FFFDF9',
      borderColor: '#5D3B82',
      accentColor: '#8A5EB0',
      accentBorderColor: '#694191',
      primaryTextColor: '#5D3B82',
      bodyTextColor: '#2E233A',
      mutedTextColor: '#6C5E7E',
      trimGoldColor: '#B896D8',
      awningColors: ['#8A5EB0', '#FFFDF9', '#5D3B82', '#F4EDFA'],
      badgeBg: '#F4EDFA',
      badgeBorder: '#D8C5ED',
      badgeText: '#734998',
      bulletsBg: '#F8F4FC',
      bulletsBorder: '#E0D2F0',
      kvBg: '#F4EFFA',
      kvBorder: '#D4C2EA',
      dividerDashed: '#DFD1EF',
      signatureBg: '#F8F4FC',
      signatureBorder: '#D5C2EA',
      signatureLine: '🌸 Préparé à la main avec amour dans mon atelier 🌸',
      footerBg: '#5D3B82',
      footerAccentText: '#EFE3FA',
      footerMutedText: '#DECFF0',
    };
  }
  if (active === 'hiver') {
    return {
      theme: 'hiver',
      pageBg: '#EDF5FA',
      cardBg: '#FFFFFF',
      borderColor: '#2B5B7A',
      accentColor: '#4E82A6',
      accentBorderColor: '#366586',
      primaryTextColor: '#2B5B7A',
      bodyTextColor: '#1E2C36',
      mutedTextColor: '#5B6F7E',
      trimGoldColor: '#8BB8D4',
      awningColors: ['#4E82A6', '#FFFFFF', '#2B5B7A', '#EBF4FA'],
      badgeBg: '#EBF4FA',
      badgeBorder: '#BDD7E8',
      badgeText: '#2B5B7A',
      bulletsBg: '#F2F8FC',
      bulletsBorder: '#CBDCE8',
      kvBg: '#ECF4FA',
      kvBorder: '#C1D8E8',
      dividerDashed: '#CBDCE8',
      signatureBg: '#F2F8FC',
      signatureBorder: '#BFD5E5',
      signatureLine: '❄️ Préparé à la main avec soin dans mon atelier ❄️',
      footerBg: '#2B5B7A',
      footerAccentText: '#DFF0FA',
      footerMutedText: '#C6DFEE',
    };
  }
  return {
    theme: 'noel',
    pageBg: '#FAF4EC',
    cardBg: '#FFFDF9',
    borderColor: '#1D3B31',
    accentColor: '#B82E3D',
    accentBorderColor: '#8E1F2C',
    primaryTextColor: '#1D3B31',
    bodyTextColor: '#2C221E',
    mutedTextColor: '#6E6258',
    trimGoldColor: '#D4AF37',
    awningColors: ['#B82E3D', '#FFFDF9', '#1D3B31', '#FFFDF9'],
    badgeBg: '#FDF2F3',
    badgeBorder: '#F3C6CB',
    badgeText: '#B82E3D',
    bulletsBg: '#FAF4EC',
    bulletsBorder: '#E6D7C3',
    kvBg: '#F4F8F6',
    kvBorder: '#C8DDD4',
    dividerDashed: '#E6D7C3',
    signatureBg: '#FAF4EC',
    signatureBorder: '#D8C7B2',
    signatureLine: '🎄 Préparé à la main avec amour dans mon atelier 🎄',
    footerBg: '#1D3B31',
    footerAccentText: '#F8E7B9',
    footerMutedText: '#C8DDD4',
  };
}

const SiteThemeContext = createContext<SiteThemeMode | null>(null);
const ScopedSiteThemeContext = createContext<SiteThemeMode | null>(null);

export const SiteThemeProvider: React.FC<{
  theme?: SiteThemeMode;
  customAmbiance?: CustomSiteAmbiance | null;
  children: React.ReactNode;
}> = ({ theme, customAmbiance, children }) => {
  const active = customAmbiance
    ? normalizeSiteThemeMode(customAmbiance.baseTheme)
    : normalizeSiteThemeMode(theme);

  useEffect(() => {
    applySiteAmbianceToDom(active, customAmbiance);
  }, [active, customAmbiance]);

  return <SiteThemeContext.Provider value={active}>{children}</SiteThemeContext.Provider>;
};

export const ScopedSiteThemeProvider: React.FC<{
  theme: SiteThemeMode | null;
  children: React.ReactNode;
}> = ({ theme, children }) => {
  return (
    <ScopedSiteThemeContext.Provider value={theme}>
      {children}
    </ScopedSiteThemeContext.Provider>
  );
};

export function useSiteTheme(): SiteThemeMode {
  const scopedTheme = useContext(ScopedSiteThemeContext);
  const ctxTheme = useContext(SiteThemeContext);
  const [liveTheme, setLiveTheme] = useState<SiteThemeMode>(() =>
    getActiveSiteTheme(ctxTheme)
  );

  useEffect(() => {
    if (scopedTheme) return;
    setLiveTheme(getActiveSiteTheme(ctxTheme));
    return subscribeSiteTheme((next) => setLiveTheme(next));
  }, [ctxTheme, scopedTheme]);

  return scopedTheme || ctxTheme || liveTheme;
}

export interface ThemeUiTokens {
  theme: SiteThemeMode;
  ribbonGradientClass: string;
  ribbonGradientStyle: string;
  cardCreamBgClass: string;
  cardBorderClass: string;
  softBadgeBgClass: string;
  primaryBgClass: string;
  primaryTextClass: string;
  accentBgClass: string;
  accentTextClass: string;
  goldOrAccentTextClass: string;
  dividerBorderClass: string;
  primaryHex: string;
  accentHex: string;
  softHex: string;
  creamHex: string;
  borderHex: string;
  highlightHex: string;
  themeEmoji: string;
  giftEmoji: string;
  salonShortLabel: string;
  salonDefaultBadge: string;
  chaletLabel: string;
}

export function getThemeUiTokens(theme?: SiteThemeMode): ThemeUiTokens {
  const active = normalizeSiteThemeMode(theme ?? getActiveSiteTheme());
  if (active === 'hiver') {
    return {
      theme: 'hiver',
      ribbonGradientClass: 'bg-gradient-to-r from-[#1F4A66] via-[#5B95BC] to-[#98CBE8]',
      ribbonGradientStyle: 'linear-gradient(90deg, #1F4A66 0%, #5B95BC 52%, #98CBE8 100%)',
      cardCreamBgClass: 'bg-[#F0F7FC]',
      cardBorderClass: 'border-[#BDD5E6]',
      softBadgeBgClass: 'bg-[#E6F1F9]',
      primaryBgClass: 'bg-[#2B5B7A]',
      primaryTextClass: 'text-[#2B5B7A]',
      accentBgClass: 'bg-[#4E82A6]',
      accentTextClass: 'text-[#3D7195]',
      goldOrAccentTextClass: 'text-[#2B5B7A]',
      dividerBorderClass: 'border-[#C4D9E8]',
      primaryHex: '#2B5B7A',
      accentHex: '#4E82A6',
      softHex: '#EBF4FA',
      creamHex: '#F0F7FC',
      borderHex: '#BDD5E6',
      highlightHex: '#CFE6F5',
      themeEmoji: '❄️',
      giftEmoji: '🎁',
      salonShortLabel: 'Salon d’Hiver',
      salonDefaultBadge: 'Salon des Jeux d’Hiver · Sticky & Kawaii',
      chaletLabel: 'Espace Hiver',
    };
  }
  if (active === 'classique') {
    return {
      theme: 'classique',
      ribbonGradientClass: 'bg-gradient-to-r from-[#5D3B82] via-[#8A5EB0] to-[#C2A3E3]',
      ribbonGradientStyle: 'linear-gradient(90deg, #5D3B82 0%, #8A5EB0 52%, #C2A3E3 100%)',
      cardCreamBgClass: 'bg-[#F7F2FC]',
      cardBorderClass: 'border-[#D8C5ED]',
      softBadgeBgClass: 'bg-[#EFE7F8]',
      primaryBgClass: 'bg-[#5D3B82]',
      primaryTextClass: 'text-[#5D3B82]',
      accentBgClass: 'bg-[#8A5EB0]',
      accentTextClass: 'text-[#734998]',
      goldOrAccentTextClass: 'text-[#694191]',
      dividerBorderClass: 'border-[#DFD1EF]',
      primaryHex: '#5D3B82',
      accentHex: '#8A5EB0',
      softHex: '#EFE7F8',
      creamHex: '#F7F2FC',
      borderHex: '#D8C5ED',
      highlightHex: '#E7D4FA',
      themeEmoji: '🌸',
      giftEmoji: '✨',
      salonShortLabel: 'Salon des Jeux',
      salonDefaultBadge: 'Salon des Jeux · Sticky & Kawaii',
      chaletLabel: 'Espace Jeux',
    };
  }
  return {
    theme: 'noel',
    ribbonGradientClass: 'bg-gradient-to-r from-[#21463A] via-[#C99A3B] to-[#B82E3D]',
    ribbonGradientStyle: 'linear-gradient(90deg, #21463A 0%, #C99A3B 50%, #B82E3D 100%)',
    cardCreamBgClass: 'bg-[#FAF6EE]',
    cardBorderClass: 'border-[#C99A3B]/45',
    softBadgeBgClass: 'bg-[#EEF6F3]',
    primaryBgClass: 'bg-[#21463A]',
    primaryTextClass: 'text-[#21463A]',
    accentBgClass: 'bg-[#B82E3D]',
    accentTextClass: 'text-[#B82E3D]',
    goldOrAccentTextClass: 'text-[#8C641D]',
    dividerBorderClass: 'border-[#E5DDD0]',
    primaryHex: '#21463A',
    accentHex: '#B82E3D',
    softHex: '#EEF6F3',
    creamHex: '#FAF6EE',
    borderHex: '#DFC799',
    highlightHex: '#F3D27A',
    themeEmoji: '🎄',
    giftEmoji: '🎁',
    salonShortLabel: 'Salon de Noël',
    salonDefaultBadge: 'Salon des Jeux de Noël · Sticky & Kawaii',
    chaletLabel: 'Chalet de Noël',
  };
}
