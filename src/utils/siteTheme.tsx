import React, { createContext, useContext, useEffect, useState } from 'react';
import { SiteThemeMode } from '../types';

export const SITE_THEME_STORAGE_KEY = 'sk_site_theme';

export interface SiteThemeMeta {
  id: SiteThemeMode;
  label: string;
  shortLabel: string;
  description: string;
  previewSwatches: [string, string, string];
  iconEmoji: string;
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

export function normalizeSiteThemeMode(value?: unknown): SiteThemeMode {
  if (value === 'hiver' || value === 'classique' || value === 'noel') {
    return value;
  }
  return 'noel';
}

export function getActiveSiteTheme(explicitTheme?: SiteThemeMode): SiteThemeMode {
  if (explicitTheme) return normalizeSiteThemeMode(explicitTheme);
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
    } catch {
      // ignore storage errors
    }
  }
  return 'noel';
}

const themeListeners = new Set<(theme: SiteThemeMode) => void>();

export function subscribeSiteTheme(listener: (theme: SiteThemeMode) => void): () => void {
  themeListeners.add(listener);
  return () => {
    themeListeners.delete(listener);
  };
}

export function applySiteThemeToDom(theme: SiteThemeMode) {
  const normalized = normalizeSiteThemeMode(theme);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.skTheme = normalized;
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SITE_THEME_STORAGE_KEY, normalized);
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

export function getEmailThemeTokens(theme?: SiteThemeMode): EmailThemeTokens {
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

const SiteThemeContext = createContext<SiteThemeMode>('noel');

export const SiteThemeProvider: React.FC<{
  theme?: SiteThemeMode;
  children: React.ReactNode;
}> = ({ theme, children }) => {
  const active = normalizeSiteThemeMode(theme);

  useEffect(() => {
    applySiteThemeToDom(active);
  }, [active]);

  return <SiteThemeContext.Provider value={active}>{children}</SiteThemeContext.Provider>;
};

export function useSiteTheme(): SiteThemeMode {
  const ctxTheme = useContext(SiteThemeContext);
  const [liveTheme, setLiveTheme] = useState<SiteThemeMode>(() =>
    getActiveSiteTheme(ctxTheme)
  );

  useEffect(() => {
    setLiveTheme(getActiveSiteTheme());
    return subscribeSiteTheme((next) => setLiveTheme(next));
  }, [ctxTheme]);

  return liveTheme;
}
