import React, { useEffect, useMemo, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { ShopLegalPageSlug, ShopStoreSettings } from '../types';
import { FestivePineGarland } from './common/ChristmasThemeDecor';
import { MAIN_HOME_URL, isGamesSubdomainHost, navigateToPath } from '../utils/appRouter';
import { DEFAULT_LEGAL_PAGES, renderLegalPlaceholders } from '../data/defaultLegalContent';
import { getEffectiveCompanySettings } from '../utils/shopDataService';
import { sanitizeRichHtml } from '../utils/htmlSanitizer';
import { useSiteTheme } from '../utils/siteTheme';

interface FooterProps {
  // Kept optional for backward-compatible callers; intentionally never rendered in footer.
  onAdminClick?: () => void;
}

const footerHref = (path: string) => `${MAIN_HOME_URL}${path.replace(/^[#/]+/, '')}`;

export const Footer: React.FC<FooterProps> = () => {
  const siteTheme = useSiteTheme();
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  useEffect(() => {
    if (!showPaymentModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPaymentModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPaymentModal]);

  const paymentDoc = useMemo(() => {
    let cachedSettings: ShopStoreSettings | undefined;
    try {
      const raw = localStorage.getItem('sk_shop_settings_v1');
      if (raw) cachedSettings = JSON.parse(raw);
    } catch {}
    const customPage = cachedSettings?.legalPages?.['paiement-securite'];
    const fallbackPage = DEFAULT_LEGAL_PAGES['paiement-securite'];
    const company = getEffectiveCompanySettings(cachedSettings);
    const title = customPage?.title || fallbackPage.title || 'Paiement et sécurité';
    const rawHtml =
      customPage?.publishedHtml ||
      customPage?.draftHtml ||
      fallbackPage.publishedHtml ||
      fallbackPage.draftHtml ||
      '';
    const html = sanitizeRichHtml(renderLegalPlaceholders(rawHtml, company));
    return { title, html };
  }, [showPaymentModal]);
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
      navigateToPath(`/${slug}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openRoute = (e: React.MouseEvent, fnName: string, path: string) => {
    if (shouldNavigateToMainDomain()) {
      return;
    }
    e.preventDefault();
    if (typeof (window as any)[fnName] === 'function') {
      (window as any)[fnName]();
    } else {
      navigateToPath(path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const prefetchRoute = (route: string) => {
    try {
      (window as any).__skPrefetchRoute?.(route);
    } catch {}
  };

  const openCookies = (e: React.MouseEvent) => {
    e.preventDefault();
    if (typeof (window as any).__openCookiePreferences === 'function') {
      (window as any).__openCookiePreferences();
    } else {
      window.dispatchEvent(new Event('sk-open-cookie-preferences'));
    }
  };

  const isHiver = siteTheme === 'hiver';
  const isClassique = siteTheme === 'classique';

  const linkCls = isHiver
    ? 'text-xs sm:text-sm text-[#1F4A66] hover:text-[#3D7195] hover:underline transition-colors leading-snug cursor-pointer'
    : isClassique
    ? 'text-xs sm:text-sm text-[#4E2F72] hover:text-[#734998] hover:underline transition-colors leading-snug cursor-pointer'
    : 'text-xs sm:text-sm text-white hover:text-[#FBE192] hover:underline transition-colors leading-snug cursor-pointer';
  const headingCls = `text-[11px] sm:text-xs font-bold tracking-wider uppercase leading-snug ${
    isHiver ? 'text-[#2B5B7A]' : isClassique ? 'text-[#5D3B82]' : 'text-[#F3D27A]'
  }`;
  const mobileDividerCls = `space-y-2 pt-4 md:pt-0 border-t md:border-t-0 ${
    isHiver ? 'border-[#BDD5E6]' : isClassique ? 'border-[#D8C8EC]' : 'border-[#2E5547]/70'
  }`;
  const paymentChipBorderCls = isHiver
    ? 'border-[#BDD5E6]'
    : isClassique
    ? 'border-[#D8C8EC]'
    : 'border-white/80';

  return (
    <footer
      className={`w-full mt-auto select-none relative overflow-hidden ${
        isHiver
          ? 'bg-gradient-to-b from-white via-[#EFF6FB] to-[#DFEEF8] text-[#1F4A66] border-t border-[#B9D4E6]'
          : isClassique
          ? 'bg-gradient-to-b from-white via-[#FAF7FE] to-[#EFE7FA] text-[#4E2F72] border-t border-[#D8C8EC]'
          : 'bg-[#1D3B31] text-[#F5EFE6] border-t-2 border-[#C99A3B]/45'
      }`}
    >
      {isHiver || isClassique ? (
        <div className="w-full -mt-0.5">
          <FestivePineGarland />
        </div>
      ) : (
        <div className="w-full opacity-95 -mt-1">
          <FestivePineGarland className="h-9 sm:h-11" />
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-4 pb-9 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-5 gap-y-6 md:gap-7 text-left items-start">
          {/* Colonne 1 : Informations */}
          <div className="space-y-2">
            <h3 className={headingCls}>
              Informations
            </h3>
            <ul className="space-y-1.5">
              <li>
                <a href={footerHref('/mentions-legales')} onClick={(e) => openLegal(e, 'mentions-legales')} className={linkCls}>
                  Mentions légales
                </a>
              </li>
              <li>
                <a href={footerHref('/cgv')} onClick={(e) => openLegal(e, 'cgv')} className={linkCls}>
                  CGV
                </a>
              </li>
              <li>
                <a
                  href={footerHref('/politique-confidentialite')}
                  onClick={(e) => openLegal(e, 'politique-confidentialite')}
                  className={linkCls}
                >
                  Politique de confidentialité
                </a>
              </li>
              <li>
                <a href={footerHref('/politique-cookies')} onClick={(e) => openLegal(e, 'politique-cookies')} className={linkCls}>
                  Politique de cookies
                </a>
              </li>
            </ul>
          </div>

          {/* Colonne 2 : Service client */}
          <div className="space-y-2">
            <h3 className={headingCls}>
              Service client
            </h3>
            <ul className="space-y-1.5">
              <li>
                <a
                  href={footerHref('/boutique')}
                  onClick={(e) => openRoute(e, '__onOpenGiftCard', '/boutique')}
                  className={linkCls}
                >
                  Commander une carte cadeau
                </a>
              </li>
              <li>
                <a href={footerHref('/livraison-retours')} onClick={(e) => openLegal(e, 'livraison-retours')} className={linkCls}>
                  Livraison et retours
                </a>
              </li>
              <li>
                <a
                  href={footerHref('/suivi-commande')}
                  onClick={(e) => openRoute(e, '__onOpenTracking', '/suivi-commande')}
                  className={linkCls}
                >
                  Suivre ma commande
                </a>
              </li>
              <li>
                <a
                  href={footerHref('/retractation')}
                  onClick={(e) => openRoute(e, '__onOpenRetraction', '/retractation')}
                  className={linkCls}
                >
                  Droit de rétractation
                </a>
              </li>
            </ul>
          </div>

          {/* Colonne 3 : Mon espace et confidentialité */}
          <div className={mobileDividerCls}>
            <h3 className={headingCls}>
              Mon espace &amp; confidentialité
            </h3>
            <ul className="space-y-1.5">
              <li>
                <a
                  href={footerHref('/contact')}
                  onPointerEnter={() => prefetchRoute('contact')}
                  onFocus={() => prefetchRoute('contact')}
                  onTouchStart={() => prefetchRoute('contact')}
                  onClick={(e) => openRoute(e, '__onOpenContact', '/contact')}
                  className={linkCls}
                >
                  Me contacter
                </a>
              </li>
              <li>
                <a
                  href={footerHref('/mon-compte')}
                  onPointerEnter={() => prefetchRoute('account')}
                  onFocus={() => prefetchRoute('account')}
                  onTouchStart={() => prefetchRoute('account')}
                  onClick={(e) => openRoute(e, '__onOpenAccount', '/mon-compte')}
                  className={linkCls}
                >
                  Mon espace client
                </a>
              </li>
              <li>
                <a
                  href={footerHref('/paiement-securite')}
                  onClick={(e) => openLegal(e, 'paiement-securite')}
                  className={linkCls}
                >
                  Paiement et sécurité
                </a>
              </li>
              <li>
                <button type="button" onClick={openCookies} className={linkCls}>
                  Préférences cookies
                </button>
              </li>
            </ul>
          </div>

          {/* Colonne 4 : Modes de paiement acceptés (sur la même ligne que Mon espace) */}
          <div className={mobileDividerCls}>
            <h3 className={headingCls}>
              Modes de paiement acceptés
            </h3>
            <button
              type="button"
              onClick={() => setShowPaymentModal(true)}
              title="Voir les informations sur le paiement 100 % sécurisé"
              className="grid grid-cols-3 gap-1.5 max-w-[186px] sm:max-w-[210px] cursor-pointer pt-0.5 text-left"
            >
              {/* CB */}
              <span className={`inline-flex items-center justify-center h-6 px-1.5 rounded-md bg-white text-[#003B7E] font-black text-[10px] sm:text-[11px] tracking-tight shadow-2xs border ${paymentChipBorderCls}`}>
                CB
              </span>
              {/* VISA */}
              <span className={`inline-flex items-center justify-center h-6 px-1.5 rounded-md bg-white text-[#1A1F71] font-black italic text-[10px] sm:text-[11px] tracking-tight shadow-2xs border ${paymentChipBorderCls}`}>
                VISA
              </span>
              {/* Mastercard */}
              <span
                className={`inline-flex items-center justify-center h-6 px-1.5 rounded-md bg-white shadow-2xs border ${paymentChipBorderCls}`}
                aria-label="Mastercard"
              >
                <svg className="w-5 h-3.5" viewBox="0 0 24 16" fill="none" aria-hidden="true">
                  <circle cx="9" cy="8" r="6" fill="#EB001B" />
                  <circle cx="15" cy="8" r="6" fill="#F79E1B" fillOpacity="0.9" />
                </svg>
              </span>
              {/* PayPal */}
              <span className={`inline-flex items-center justify-center h-6 px-1.5 rounded-md bg-white font-black italic text-[10px] sm:text-[11px] tracking-tight shadow-2xs border ${paymentChipBorderCls}`}>
                <span className="text-[#003087]">Pay</span>
                <span className="text-[#0079C1]">Pal</span>
              </span>
              {/* Google Pay */}
              <span className={`inline-flex items-center justify-center h-6 px-1.5 rounded-md bg-white font-bold text-[10px] sm:text-[11px] tracking-tight shadow-2xs border ${paymentChipBorderCls} text-[#1A73E8]`}>
                GPay
              </span>
              {/* Apple Pay */}
              <span
                className={`inline-flex items-center justify-center gap-0.5 h-6 px-1.5 rounded-md bg-white font-bold text-[10px] sm:text-[11px] tracking-tight shadow-2xs border ${paymentChipBorderCls} text-black`}
                aria-label="Apple Pay"
              >
                <svg className="w-2.5 h-2.5 shrink-0" viewBox="0 0 14 17" fill="currentColor" aria-hidden="true">
                  <path d="M11.6 9.03c-.02-1.88 1.54-2.79 1.61-2.83-.88-1.29-2.25-1.46-2.73-1.48-1.15-.12-2.27.69-2.86.69-.59 0-1.49-.67-2.46-.65-1.26.02-2.43.74-3.08 1.87-1.32 2.29-.34 5.68.94 7.53.63.91 1.37 1.93 2.35 1.89.95-.04 1.31-.61 2.45-.61 1.14 0 1.47.61 2.46.59 1.02-.02 1.66-.92 2.28-1.84.72-1.05 1.02-2.08 1.03-2.13-.02-.01-1.97-.76-1.99-3.03ZM9.74 3.49c.52-.63.87-1.5.77-2.38-.75.03-1.67.5-2.21 1.13-.48.55-.9 1.44-.79 2.3.84.06 1.7-.42 2.23-1.05Z" />
                </svg>
                <span>Pay</span>
              </span>
            </button>
          </div>
        </div>

        <div
          className={`pt-5 border-t flex flex-col sm:flex-row items-center justify-between gap-2 text-xs ${
            isHiver
              ? 'border-[#BDD5E6] text-[#3D6580]'
              : isClassique
              ? 'border-[#D8C8EC] text-[#68478E]'
              : 'border-[#2E5547] text-[#C7D7CF]'
          }`}
        >
          <span>© Sticky &amp; Kawaii 2023-2026 — Tous droits réservés</span>
        </div>
      </div>

      {/* Popup Paiement et sécurité */}
      {showPaymentModal && (
        <div
          className="fixed inset-0 z-[120] bg-[#1E1B18]/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 select-text"
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-payment-modal-title"
          onClick={() => setShowPaymentModal(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[86dvh] bg-white rounded-[22px] border border-[#E5DDD0] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-3 text-white shrink-0 ${
                siteTheme === 'noel'
                  ? 'bg-[#B82E3D]'
                  : siteTheme === 'hiver'
                  ? 'bg-[#2B5B7A]'
                  : 'bg-gradient-to-r from-[#6B3FA0] via-[#7E52B5] to-[#573184]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck
                  className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 ${
                    isHiver ? 'text-[#CFE6F5]' : isClassique ? 'text-[#E7D4FA]' : 'text-[#FBE4A4]'
                  }`}
                />
                <h3
                  id="footer-payment-modal-title"
                  className="font-editorial text-sm sm:text-base font-bold leading-snug truncate"
                >
                  {paymentDoc.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                aria-label="Fermer les informations de paiement"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-3.5 sm:py-5 bg-white">
              <div
                className={`max-w-none text-xs sm:text-[13px] text-[#3D3630] leading-relaxed [&_h2]:font-editorial [&_h2]:text-[13px] sm:[&_h2]:text-sm [&_h2]:font-bold ${
                  isHiver
                    ? '[&_h2]:text-[#1F4A66] [&_a]:text-[#2B5B7A]'
                    : isClassique
                    ? '[&_h2]:text-[#5D3B82] [&_a]:text-[#734998]'
                    : '[&_h2]:text-[#1D3B31] [&_a]:text-[#B82E3D]'
                } [&_h2]:mt-3.5 [&_h2]:mb-1.5 [&_h2:first-child]:mt-0 [&_h3]:font-editorial [&_h3]:text-xs sm:[&_h3]:text-[13px] [&_h3]:font-bold [&_h3]:text-[#1E1B18] [&_h3]:mt-3 [&_h3]:mb-1 [&_p]:text-xs sm:[&_p]:text-[13px] [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-4 [&_ul]:mb-2.5 [&_ol]:list-decimal [&_ol]:pl-4 [&_ol]:mb-2.5 [&_li]:text-xs sm:[&_li]:text-[13px] [&_li]:mb-1 [&_a]:underline`}
                onClick={(e) => {
                  const anchor = (e.target as HTMLElement | null)?.closest('a');
                  if (!anchor) return;
                  const href = anchor.getAttribute('href') || '';
                  if (href.startsWith('/') || href.startsWith('#')) {
                    e.preventDefault();
                    setShowPaymentModal(false);
                    const targetPath = href.startsWith('#') ? `/${href.slice(1)}` : href;
                    if (isGamesSubdomainHost()) {
                      window.location.href = footerHref(targetPath);
                    } else {
                      navigateToPath(targetPath);
                    }
                  }
                }}
                dangerouslySetInnerHTML={{ __html: paymentDoc.html }}
              />
            </div>

            <div
              className={`px-4 sm:px-6 py-3 border-t flex flex-wrap items-center justify-between gap-2 shrink-0 ${
                isHiver
                  ? 'bg-[#F2F8FC] border-[#BDD5E6]'
                  : isClassique
                  ? 'bg-[#FAF7FE] border-[#D8C5ED]'
                  : 'bg-[#FAF8F5] border-[#EFE8DC]'
              }`}
            >
              <button
                type="button"
                onClick={(e) => {
                  setShowPaymentModal(false);
                  openLegal(e, 'paiement-securite');
                }}
                className={`text-[11px] sm:text-xs font-semibold text-[#5C534A] underline underline-offset-2 cursor-pointer ${
                  isHiver ? 'hover:text-[#2B5B7A]' : isClassique ? 'hover:text-[#5D3B82]' : 'hover:text-[#B82E3D]'
                }`}
              >
                Ouvrir en page complète
              </button>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className={`px-4 py-1.5 sm:py-2 rounded-xl text-white text-xs font-semibold cursor-pointer transition-colors ${
                  isHiver
                    ? 'bg-[#2B5B7A] hover:bg-[#1F4A66]'
                    : isClassique
                    ? 'bg-[#5D3B82] hover:bg-[#492C68]'
                    : 'bg-[#21463A] hover:bg-[#18352C]'
                }`}
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};
