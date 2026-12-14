import React, { useEffect, useState } from 'react';
import { Cookie, Settings2, ShieldCheck, X } from 'lucide-react';
import { navigateToPath } from '../utils/appRouter';

export interface CookiePreferences {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  updatedAt: number;
  version: string;
}

const STORAGE_KEY = 'sk_cookie_consent_v1';
const CONSENT_VERSION = '2026-06';

export function readCookiePreferences(): CookiePreferences | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      necessary: true,
      analytics: Boolean(parsed.analytics),
      marketing: Boolean(parsed.marketing),
      updatedAt: Number(parsed.updatedAt || Date.now()),
      version: String(parsed.version || CONSENT_VERSION),
    };
  } catch {
    return null;
  }
}

export function saveCookiePreferences(prefs: Omit<CookiePreferences, 'necessary' | 'updatedAt' | 'version'>): CookiePreferences {
  const full: CookiePreferences = {
    necessary: true,
    analytics: Boolean(prefs.analytics),
    marketing: Boolean(prefs.marketing),
    updatedAt: Date.now(),
    version: CONSENT_VERSION,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(full));
    window.dispatchEvent(new CustomEvent('sk-cookie-consent-updated', { detail: full }));
  } catch {
    // ignore storage errors
  }
  return full;
}

export const CookieConsentBanner: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    const existing = readCookiePreferences();
    if (!existing) {
      setVisible(true);
    } else {
      setAnalytics(existing.analytics);
      setMarketing(existing.marketing);
    }

    const openHandler = () => {
      const current = readCookiePreferences();
      setAnalytics(Boolean(current?.analytics));
      setMarketing(Boolean(current?.marketing));
      setCustomizeOpen(true);
      setVisible(true);
    };

    (window as any).__openCookiePreferences = openHandler;
    window.addEventListener('sk-open-cookie-preferences', openHandler);
    return () => {
      window.removeEventListener('sk-open-cookie-preferences', openHandler);
    };
  }, []);

  if (!visible) return null;

  const handleAcceptAll = () => {
    saveCookiePreferences({ analytics: true, marketing: true });
    setAnalytics(true);
    setMarketing(true);
    setCustomizeOpen(false);
    setVisible(false);
  };

  const handleRefuseAll = () => {
    saveCookiePreferences({ analytics: false, marketing: false });
    setAnalytics(false);
    setMarketing(false);
    setCustomizeOpen(false);
    setVisible(false);
  };

  const handleSaveCustom = () => {
    saveCookiePreferences({ analytics, marketing });
    setCustomizeOpen(false);
    setVisible(false);
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-[90] p-2.5 sm:p-5 pointer-events-none flex justify-center">
      <div className="w-full max-w-3xl max-h-[calc(100dvh-1.25rem)] sm:max-h-[calc(100dvh-2.5rem)] pointer-events-auto rounded-2xl bg-white border border-[#E5DDD0] shadow-2xl text-[#1E1B18] flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-3.5 sm:p-5">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#FAF2F4] text-[#C83E4D] flex items-center justify-center shrink-0 mt-0.5">
                <Cookie className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-black text-[#1E1B18]">Tes préférences de cookies</h3>
                <p className="text-[11px] sm:text-xs text-[#5C534A] leading-relaxed mt-0.5">
                  On utilise des cookies strictement nécessaires au panier, à ton compte et au paiement sécurisé.
                  Les autres traceurs ne sont activés qu’avec ton accord libre et modifiable à tout moment.{' '}
                  <a
                    href="/politique-cookies"
                    onClick={(e) => {
                      e.preventDefault();
                      if ((window as any).__onOpenLegalPage) (window as any).__onOpenLegalPage('politique-cookies');
                      else navigateToPath('/politique-cookies');
                    }}
                    className="underline font-bold text-[#C83E4D]"
                  >
                    Politique de cookies
                  </a>
                </p>
              </div>
            </div>
            {readCookiePreferences() && (
              <button
                type="button"
                onClick={() => {
                  setCustomizeOpen(false);
                  setVisible(false);
                }}
                className="p-1.5 rounded-lg text-[#7D746A] hover:bg-[#FAF7F2] cursor-pointer shrink-0"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {customizeOpen && (
            <div className="mt-3 pt-3 border-t border-[#E5DDD0] space-y-2">
              <div className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#FAF7F2]">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1E1B18] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#3B8C52] shrink-0" />
                    <span>Cookies strictement nécessaires</span>
                  </p>
                  <p className="text-[11px] text-[#5C534A] leading-snug mt-0.5">
                    Panier, session de connexion, sécurité anti-fraude et paiement SumUp. Toujours actifs.
                  </p>
                </div>
                <span className="text-[11px] font-bold text-[#3B8C52] shrink-0">Toujours actifs</span>
              </div>

              <label className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl border border-[#E5DDD0] cursor-pointer">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1E1B18]">Mesure d’audience facultative</p>
                  <p className="text-[11px] text-[#5C534A] leading-snug mt-0.5">
                    Aide à comprendre quelles collections te plaisent le plus, sans partage publicitaire.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="w-4 h-4 accent-[#C83E4D] shrink-0"
                />
              </label>

              <label className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl border border-[#E5DDD0] cursor-pointer">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1E1B18]">Contenus & préférences marketing</p>
                  <p className="text-[11px] text-[#5C534A] leading-snug mt-0.5">
                    Mémorisation de préférences facultatives liées aux actualités de la boutique.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={marketing}
                  onChange={(e) => setMarketing(e.target.checked)}
                  className="w-4 h-4 accent-[#C83E4D] shrink-0"
                />
              </label>
            </div>
          )}
        </div>

        <div className="shrink-0 px-3.5 py-2.5 sm:px-5 sm:py-3.5 bg-[#FAF8F5] border-t border-[#EFE8DC] grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleRefuseAll}
            className="w-full py-2 sm:py-2.5 px-3 rounded-xl border border-[#1E1B18] bg-white text-[#1E1B18] text-xs font-bold hover:bg-[#FAF7F2] transition-colors cursor-pointer"
          >
            Tout refuser
          </button>
          <button
            type="button"
            onClick={customizeOpen ? handleSaveCustom : () => setCustomizeOpen(true)}
            className="w-full py-2 sm:py-2.5 px-3 rounded-xl border border-[#E5DDD0] bg-white text-[#1E1B18] text-xs font-bold hover:bg-[#F2ECE2] transition-colors cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Settings2 className="w-3.5 h-3.5" />
            {customizeOpen ? 'Enregistrer mes choix' : 'Personnaliser'}
          </button>
          <button
            type="button"
            onClick={handleAcceptAll}
            className="w-full py-2 sm:py-2.5 px-3 rounded-xl border border-[#1E1B18] bg-[#1E1B18] text-white text-xs font-bold hover:bg-[#352F2A] transition-colors cursor-pointer"
          >
            Tout accepter
          </button>
        </div>
      </div>
    </div>
  );
};
