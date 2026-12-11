import React, { useEffect, useState } from 'react';
import { Cookie, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { ShopAnalyticsConsent } from '../../types';
import {
  readStoredConsent,
  saveStoredConsent,
} from '../../utils/shopAnalytics';

interface ShopConsentBannerProps {
  externalOpenSettingsToken?: number;
  onConsentChanged?: (consent: ShopAnalyticsConsent) => void;
}

export const ShopConsentBanner: React.FC<ShopConsentBannerProps> = ({
  externalOpenSettingsToken = 0,
  onConsentChanged,
}) => {
  const [consent, setConsent] = useState<ShopAnalyticsConsent>(() => readStoredConsent());
  const [showModal, setShowModal] = useState(false);
  const [draftAnalytics, setDraftAnalytics] = useState<boolean>(consent.analytics);
  const [draftMarketing, setDraftMarketing] = useState<boolean>(consent.marketingCartRecovery);

  useEffect(() => {
    if (externalOpenSettingsToken > 0) {
      const current = readStoredConsent();
      setDraftAnalytics(current.analytics);
      setDraftMarketing(current.marketingCartRecovery);
      setShowModal(true);
    }
  }, [externalOpenSettingsToken]);

  const applyChoice = (analytics: boolean, marketingCartRecovery: boolean) => {
    const saved = saveStoredConsent({
      decided: true,
      necessary: true,
      analytics,
      marketingCartRecovery,
      updatedAt: Date.now(),
    });
    setConsent(saved);
    setShowModal(false);
    onConsentChanged?.(saved);
  };

  if (consent.decided && !showModal) {
    return null;
  }

  return (
    <>
      {!consent.decided && !showModal && (
        <div
          role="dialog"
          aria-label="Gestion des cookies et de la confidentialité"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-lg z-50 bg-white border-2 border-[#E5DDD0] rounded-2xl shadow-xl p-4 sm:p-5 text-[#1E1B18] animate-fade-in"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] text-[#C83E4D] flex items-center justify-center shrink-0 mt-0.5">
              <Cookie className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0 space-y-2.5">
              <div>
                <h2 className="font-editorial text-sm sm:text-base font-bold text-[#6E3B63]">
                  Cookies &amp; Confidentialité (RGPD)
                </h2>
                <p className="text-xs text-[#5C534A] leading-relaxed mt-0.5">
                  Nous utilisons des cookies techniques indispensables (panier, connexion sécurisée, paiement SumUp) et, avec votre accord, des mesures de fréquentation anonymisées ou la mémorisation pour vos relances panier.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => applyChoice(true, true)}
                  className="px-3.5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-full cursor-pointer transition-colors"
                >
                  Tout accepter
                </button>
                <button
                  type="button"
                  onClick={() => applyChoice(false, false)}
                  className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-full cursor-pointer transition-colors"
                >
                  Tout refuser
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftAnalytics(consent.analytics);
                    setDraftMarketing(consent.marketingCartRecovery);
                    setShowModal(true);
                  }}
                  className="px-3 py-2 text-xs font-semibold text-[#532989] hover:underline cursor-pointer inline-flex items-center gap-1"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Personnaliser</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Préférences cookies"
          className="fixed inset-0 z-[70] bg-black/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
        >
          <div className="bg-white border border-[#E5DDD0] rounded-[22px] max-w-lg w-full max-h-[88dvh] shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#EFE8DC] shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 text-[#21463A] shrink-0" />
                <h2 className="font-editorial text-sm sm:text-base font-bold text-[#6E3B63] truncate">
                  Préférences de confidentialité
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-[#5C534A] hover:bg-[#FAF7F2] cursor-pointer shrink-0"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y px-4 sm:px-6 py-3.5 sm:py-4 space-y-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-[#1E1B18]">Cookies strictement nécessaires</p>
                  <p className="text-[11px] sm:text-xs text-[#5C534A] mt-0.5 leading-relaxed">
                    Panier en cours, session compte client et paiement sécurisé SumUp. Toujours actifs.
                  </p>
                </div>
                <span className="text-[11px] font-bold text-[#21463A] shrink-0">Actif</span>
              </div>

              <label className="p-3 rounded-xl bg-white border border-[#D6CEC2] flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <p className="font-bold text-[#1E1B18]">Mesure d’audience &amp; statistiques boutique</p>
                  <p className="text-[11px] sm:text-xs text-[#5C534A] mt-0.5 leading-relaxed">
                    Permet de mesurer les pages visitées, les sources de visite et l’intérêt des collections sans jamais suivre votre activité hors du site.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draftAnalytics}
                  onChange={(e) => setDraftAnalytics(e.target.checked)}
                  className="mt-1 rounded border-[#D6CEC2] text-[#C83E4D] focus:ring-[#C83E4D] shrink-0"
                />
              </label>

              <label className="p-3 rounded-xl bg-white border border-[#D6CEC2] flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <p className="font-bold text-[#1E1B18]">Mémorisation &amp; relance panier abandonné</p>
                  <p className="text-[11px] sm:text-xs text-[#5C534A] mt-0.5 leading-relaxed">
                    Permet de retrouver votre panier entre vos appareils et de recevoir un éventuel e-mail de rappel uniquement si vous y consentez explicitement.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draftMarketing}
                  onChange={(e) => setDraftMarketing(e.target.checked)}
                  className="mt-1 rounded border-[#D6CEC2] text-[#C83E4D] focus:ring-[#C83E4D] shrink-0"
                />
              </label>
            </div>

            <div className="shrink-0 flex flex-wrap items-center justify-end gap-2 px-4 sm:px-6 py-3 bg-[#FAF8F5] border-t border-[#E5DDD0]">
              <button
                type="button"
                onClick={() => applyChoice(false, false)}
                className="px-3.5 py-2 bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-full cursor-pointer"
              >
                Tout refuser
              </button>
              <button
                type="button"
                onClick={() => applyChoice(draftAnalytics, draftMarketing)}
                className="px-3.5 py-2 bg-[#1E1B18] hover:bg-[#532989] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Enregistrer mes choix
              </button>
              <button
                type="button"
                onClick={() => applyChoice(true, true)}
                className="px-3.5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Tout accepter
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
