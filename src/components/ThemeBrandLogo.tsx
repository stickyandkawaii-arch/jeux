import React from 'react';
import christmasLogoUrl from '../assets/images/sticky_kawaii_original_chibi_logo_1796849917734.jpg';
import winterLogoUrl from '../assets/images/sticky_kawaii_winter_logo_1796897240927.jpg';
import violetLogoUrl from '../assets/images/sticky_kawaii_violet_logo_1796897242096.jpg';
import { useSiteTheme } from '../utils/siteTheme';
import { SiteThemeMode } from '../types';

export interface ThemeBrandLogoProps {
  className?: string;
  explicitTheme?: SiteThemeMode;
}

/**
 * Renders the Sticky & Kawaii brand logo according to the active site theme:
 * - 'noel': The original Christmas logo image (100% untouched).
 * - 'hiver': Cohesive watercolor winter glacier logo with the exact chibi drawing, snow-capped blue lettering,
 *   frosted pine sprigs, icy berries, and snowflakes.
 * - 'classique' (Violet): Cohesive watercolor violet/parme logo with the exact chibi drawing, lilac lettering,
 *   and cute kawaii stars, sparkles, and hearts.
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
      referrerPolicy="no-referrer"
      className={className}
    />
  );
};
