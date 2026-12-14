import React from 'react';
import christmasLogoUrl from '../assets/images/logo_noel_fast.webp?inline';
import winterLogoUrl from '../assets/images/logo_hiver_fast.webp?inline';
import violetLogoUrl from '../assets/images/logo_violet_fast.webp?inline';
import { useSiteTheme } from '../utils/siteTheme';
import { SiteThemeMode } from '../types';

export interface ThemeBrandLogoProps {
  className?: string;
  explicitTheme?: SiteThemeMode;
}

/**
 * Renders the Sticky & Kawaii brand logo according to the active site theme:
 * - 'noel': The original Christmas logo image.
 * - 'hiver': Cohesive watercolor winter glacier logo.
 * - 'classique' (Violet): Cohesive watercolor violet/parme logo.
 *
 * Uses retina-optimized WebP assets inlined directly into the bundle so the
 * logo paints instantaneously (0 ms extra network wait) on first render.
 */
export const ThemeBrandLogo: React.FC<ThemeBrandLogoProps> = ({
  className = 'h-28 sm:h-36 lg:h-40 w-auto object-contain',
  explicitTheme,
}) => {
  const liveTheme = useSiteTheme();
  const theme = explicitTheme || liveTheme;

  const src =
    theme === 'noel'
      ? christmasLogoUrl
      : theme === 'hiver'
        ? winterLogoUrl
        : violetLogoUrl;

  return (
    <img
      src={src}
      alt="Sticky & Kawaii Logo"
      width={520}
      height={349}
      loading="eager"
      decoding="sync"
      fetchPriority="high"
      className={className}
    />
  );
};
