import React from 'react';
import { ShopLegalPageSlug } from '../types';
import { FestivePineGarland } from './common/ChristmasThemeDecor';
import { MAIN_HOME_URL, isGamesSubdomainHost } from '../utils/appRouter';

interface FooterProps {
  // Kept optional for backward-compatible callers; intentionally never rendered in footer.
  onAdminClick?: () => void;
}

const footerHref = (hash: string) => `${MAIN_HOME_URL}${hash}`;

export const Footer: React.FC<FooterProps> = () => {
  const shouldNavigateToMainDomain = () => {
    if (typeof window === 'undefined') return false;
    return isGamesSubdomainHost(window.location.hostname);
  };

  const openLegal = (e: React.MouseEvent, slug: ShopLegalPageSlug) => {
    if (shouldNavigateToMainDomain()) {
      return;
    }
    e.preventDefault();
    if ((window as any).__onOpenLegalPage) {
      (window as any).__onOpenLegalPage(slug);
    } else {
      window.location.hash = `#${slug}`;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openRoute = (e: React.MouseEvent, fnName: string, hash: string) => {
    if (shouldNavigateToMainDomain()) {
      return;
    }
    e.preventDefault();
    if (typeof (window as any)[fnName] === 'function') {
      (window as any)[fnName]();
    } else {
      window.location.hash = hash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCookies = (e: React.MouseEvent) => {
    e.preventDefault();
    if (typeof (window as any).__openCookiePreferences === 'function') {
      (window as any).__openCookiePreferences();
    } else {
      window.dispatchEvent(new Event('sk-open-cookie-preferences'));
    }
  };

  const linkCls =
    'text-xs sm:text-sm text-[#E9F1ED] hover:text-[#FBE192] hover:underline transition-colors leading-snug cursor-pointer';

  return (
    <footer className="w-full bg-[#1D3B31] text-[#F5EFE6] border-t-2 border-[#C99A3B]/45 mt-auto select-none relative overflow-hidden">
      <div className="w-full opacity-90 -mt-1">
        <FestivePineGarland className="h-6 sm:h-8" />
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-4 pb-9 space-y-7">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-7 text-center sm:text-left">
          {/* Colonne 1 : Informations */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold tracking-wider uppercase text-[#F3D27A]">
              Informations
            </h3>
            <ul className="space-y-1.5">
              <li>
                <a href={footerHref('#mentions-legales')} onClick={(e) => openLegal(e, 'mentions-legales')} className={linkCls}>
                  Mentions légales
                </a>
              </li>
              <li>
                <a href={footerHref('#cgv')} onClick={(e) => openLegal(e, 'cgv')} className={linkCls}>
                  Conditions Générales de Vente (CGV)
                </a>
              </li>
              <li>
                <a
                  href={footerHref('#politique-confidentialite')}
                  onClick={(e) => openLegal(e, 'politique-confidentialite')}
                  className={linkCls}
                >
                  Politique de confidentialité
                </a>
              </li>
              <li>
                <a href={footerHref('#politique-cookies')} onClick={(e) => openLegal(e, 'politique-cookies')} className={linkCls}>
                  Politique de cookies
                </a>
              </li>
            </ul>
          </div>

          {/* Colonne 2 : Service client */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold tracking-wider uppercase text-[#F3D27A]">
              Service client
            </h3>
            <ul className="space-y-1.5">
              <li>
                <a href={footerHref('#contact')} onClick={(e) => openRoute(e, '__onOpenContact', '#contact')} className={linkCls}>
                  Me contacter
                </a>
              </li>
              <li>
                <a href={footerHref('#livraison-retours')} onClick={(e) => openLegal(e, 'livraison-retours')} className={linkCls}>
                  Livraison et retours
                </a>
              </li>
              <li>
                <a
                  href={footerHref('#suivi-commande')}
                  onClick={(e) => openRoute(e, '__onOpenTracking', '#suivi-commande')}
                  className={linkCls}
                >
                  Suivre ma commande
                </a>
              </li>
              <li>
                <a
                  href={footerHref('#retractation')}
                  onClick={(e) => openRoute(e, '__onOpenRetraction', '#retractation')}
                  className={`${linkCls} font-semibold`}
                >
                  Exercer mon droit de rétractation
                </a>
              </li>
            </ul>
          </div>

          {/* Colonne 3 : Mon espace et confidentialité (Newsletter link removed per user request) */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold tracking-wider uppercase text-[#F3D27A]">
              Mon espace &amp; confidentialité
            </h3>
            <ul className="space-y-1.5">
              <li>
                <a
                  href={footerHref('#mon-compte')}
                  onClick={(e) => openRoute(e, '__onOpenAccount', '#mon-compte')}
                  className={linkCls}
                >
                  Mon espace client
                </a>
              </li>
              <li>
                <button type="button" onClick={openCookies} className={linkCls}>
                  Gérer mes préférences de cookies
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-5 border-t border-[#2E5547] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#C7D7CF]">
          <span>© Sticky &amp; Kawaii 2023-2026 — Tous droits réservés</span>
          <span>Paiement sécurisé SumUp · Atelier artisanal en France</span>
        </div>
      </div>
    </footer>
  );
};
