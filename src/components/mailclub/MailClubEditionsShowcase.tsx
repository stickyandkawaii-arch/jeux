import React, { useState } from 'react';
import {
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Image as ImageIcon,
  Mail,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  MailClubEditionPublicView,
  MailClubFormula,
  MailClubPageSettings,
  ShopStoreSettings,
  ShopSubscriptionPlanType,
} from '../../types';
import { formatPriceCents } from '../../data/defaultShopSettings';
import {
  getDefaultFranceShippingCents,
  getMailClubPlanAmountCents,
  normalizeFormulaVoyageurWording,
  resolveMailClubShipmentWeightGrams,
} from '../../utils/mailClubEdition';
import {
  formatEditionMonthLabel,
  formatFrenchIsoDate,
  getDefaultEnrollmentDeadlineIso,
} from '../../utils/mailClubEditionRules';
import type { PublicMailClubEditionsResponse } from '../../utils/mailClubEditionsClient';
import { useSiteTheme } from '../../utils/siteTheme';
import {
  CandyCaneRibbonTrim,
  FestiveFormulaTopDecor,
} from '../common/ChristmasThemeDecor';

interface MailClubEditionsShowcaseProps {
  editionsData: PublicMailClubEditionsResponse;
  mailClubSettings: MailClubPageSettings;
  storeSettings?: ShopStoreSettings;
  onSubscribeFormula?: (
    formula: MailClubFormula,
    initialPlan?: ShopSubscriptionPlanType,
    editionContext?: { editionId?: string; editionMonthKey?: string }
  ) => void;
}

export const MailClubEditionsShowcase: React.FC<MailClubEditionsShowcaseProps> = ({
  editionsData,
  mailClubSettings,
  storeSettings,
  onSubscribeFormula,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const [lightbox, setLightbox] = useState<{ title: string; urls: string[]; index: number } | null>(null);
  const [expandedPastId, setExpandedPastId] = useState<string | null>(null);

  const rawFormulas = (mailClubSettings.formulas || []).filter((f) => !f.hidden);
  const voyageurFormula: MailClubFormula = normalizeFormulaVoyageurWording(
    rawFormulas[0] || {
      id: 'formule-voyageur',
      name: 'Voyageur',
      priceLabel: '12 € / mois',
      priceCents: 1200,
      oneMonthPriceCents: 1200,
      threeMonthsPriceCents: 3600,
      description: 'Découvre chaque mois les nouvelles créations papier de Valbrume.',
      contents: [
        '3 autocollants illustrés',
        '1 petite planche d’autocollants',
        '1 planche d’autocollants alphabet',
        '1 carte postale illustrée',
      ],
      ctaLabel: 'Devenir Voyageur',
      ctaUrl: '/mailclub',
    }
  );
  const residentFormula: MailClubFormula = normalizeFormulaVoyageurWording(
    rawFormulas[1] || {
      id: 'formule-resident',
      name: 'Résident',
      priceLabel: '16 € / mois',
      priceCents: 1600,
      oneMonthPriceCents: 1600,
      threeMonthsPriceCents: 4800,
      description: 'L’expérience complète avec exclusivités et mission mensuelle.',
      contents: [
        'Tout le contenu de la formule Voyageur',
        '1 carte à colorier exclusive',
        '2 papiers de motifs',
        'Le journal le Valbrume Post',
        '1 carte de membre le 1er mois + son autocollant mensuel',
        'Des bonus numériques : fonds d’écran, jeux en ligne...',
      ],
      ctaLabel: 'Devenir Résident',
      ctaUrl: '/mailclub',
      highlighted: true,
    }
  );

  const vMonthly = getMailClubPlanAmountCents(voyageurFormula, 'recurring_monthly') || 1200;
  const rMonthly = getMailClubPlanAmountCents(residentFormula, 'recurring_monthly') || 1600;
  const vSingle = getMailClubPlanAmountCents(voyageurFormula, 'fixed_1_month') || 1200;
  const rSingle = getMailClubPlanAmountCents(residentFormula, 'fixed_1_month') || 1600;

  const vWeight = resolveMailClubShipmentWeightGrams({
    formula: voyageurFormula,
    formulaIndex: 0,
    startMonthYearKey: editionsData.nextMonthKey,
    storeSettings,
  });
  const rWeight = resolveMailClubShipmentWeightGrams({
    formula: residentFormula,
    formulaIndex: 1,
    startMonthYearKey: editionsData.nextMonthKey,
    storeSettings,
  });
  const vUnitShip = getDefaultFranceShippingCents(storeSettings?.shippingRules, vWeight);
  const rUnitShip = getDefaultFranceShippingCents(storeSettings?.shippingRules, rWeight);
  const minUnitShip = Math.min(vUnitShip, rUnitShip);

  const nextEd = editionsData.nextEdition;
  const currentEd = editionsData.currentEdition;
  const nextMonthLabel = formatEditionMonthLabel(editionsData.nextMonthKey, true);
  const currentMonthLabel = formatEditionMonthLabel(editionsData.currentMonthKey, true);
  const deadlineLabel = formatFrenchIsoDate(
    nextEd?.enrollmentDeadlineDate || getDefaultEnrollmentDeadlineIso(editionsData.currentMonthKey)
  );

  const getEditionPhotos = (ed?: MailClubEditionPublicView | null): string[] => {
    if (!ed) return [];
    const urls = [ed.coverImageUrl, ...(ed.galleryUrls || [])]
      .map((u) => String(u || '').trim())
      .filter(Boolean);
    return Array.from(new Set(urls));
  };

  const nextPhotos = getEditionPhotos(nextEd);
  const currentPhotos = getEditionPhotos(currentEd);

  const nextVoyageurList =
    nextEd?.voyageurContents && nextEd.voyageurContents.length > 0
      ? nextEd.voyageurContents
      : voyageurFormula.contents;
  const nextResidentList =
    nextEd?.residentExtraContents && nextEd.residentExtraContents.length > 0
      ? [`Tout le contenu de la formule ${voyageurFormula.name}`, ...nextEd.residentExtraContents]
      : residentFormula.contents;

  const curVoyageurList =
    currentEd?.voyageurContents && currentEd.voyageurContents.length > 0
      ? currentEd.voyageurContents
      : voyageurFormula.contents;
  const curResidentList =
    currentEd?.residentExtraContents && currentEd.residentExtraContents.length > 0
      ? [`Tout le contenu de la formule ${voyageurFormula.name}`, ...currentEd.residentExtraContents]
      : residentFormula.contents;

  const openGallery = (title: string, urls: string[], index = 0) => {
    if (urls.length === 0) return;
    setLightbox({ title, urls, index });
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* ================================================================= */}
      {/* A. LA PROCHAINE ÉDITION — ABONNEMENTS OUVERTS (PRIORITÉ #1)       */}
      {/* ================================================================= */}
      <section
        id="prochaine-edition"
        className="relative bg-white border-2 border-[#C99A3B]/65 rounded-3xl sm:rounded-[28px] p-4 sm:p-6 lg:p-8 shadow-[0_14px_34px_rgba(33,70,58,0.08)] space-y-5 sm:space-y-6 scroll-mt-6 overflow-hidden"
      >
        {isNoel && <CandyCaneRibbonTrim className="-mx-4 -mt-4 sm:-mx-6 sm:-mt-6 lg:-mx-8 lg:-mt-8 mb-4" />}

        <div className="space-y-3 border-b border-[#EFE8DC] pb-4 w-full">
          <div className="space-y-1.5 w-full">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B82E3D]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>La prochaine édition · Abonnements ouverts</span>
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#21463A] leading-tight w-full">
              {nextEd?.themeTitle || `Édition de ${nextMonthLabel}`}
            </h2>
            <p className="text-xs sm:text-sm text-[#5C534A] w-full leading-relaxed">
              {nextEd?.description ||
                `Abonne-toi avant la clôture du mois pour recevoir le courrier papier de ${nextMonthLabel.toLowerCase()} directement chez toi.`}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-[11px] sm:text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EEF6F3] border border-[#CBE0D8] text-[#21463A] font-semibold">
              <Calendar className="w-3.5 h-3.5 text-[#B82E3D]" />
              <span>Inscription jusqu’au {deadlineLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF6EE] border border-[#E5DDD0] text-[#5C534A] font-semibold">
              <Clock className="w-3.5 h-3.5 text-[#21463A]" />
              <span>
                {nextEd?.shippingPeriodLabel ||
                  `Expédition : début ${nextMonthLabel.toLowerCase()}`}
              </span>
            </span>
          </div>
        </div>

        {/* Next Edition Photos */}
        {nextPhotos.length > 0 && (
          <div className={`grid gap-3 ${nextPhotos.length === 1 ? 'grid-cols-1 max-w-xl' : 'grid-cols-2 sm:grid-cols-3'}`}>
            {nextPhotos.slice(0, 6).map((url, idx) => (
              <button
                key={url + idx}
                type="button"
                onClick={() => openGallery(nextEd?.themeTitle || nextMonthLabel, nextPhotos, idx)}
                className="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-[#E5DDD0] bg-[#FAF7F2] cursor-pointer"
              >
                <img
                  src={url}
                  alt={`${nextEd?.themeTitle || nextMonthLabel} (${idx + 1})`}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                  referrerPolicy="no-referrer"
                />
                <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-white/90 text-[10px] font-bold text-[#21463A] inline-flex items-center gap-1 shadow-xs opacity-90">
                  <ImageIcon className="w-3 h-3" />
                  <span>Voir</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Shipping Advantage Clarity Banner (uses live France shipping rate) */}
        <div className="bg-[#FFF8EB] border border-[#E5C98B] rounded-xl px-3.5 py-2.5 text-[11px] sm:text-xs text-[#5C534A]">
          <strong className="text-[#7D4B08]">Avantage abonnement :</strong>{' '}
          frais d’envoi postaux <strong>inclus</strong> dans le prix mensuel (tu économises dès{' '}
          <strong>{formatPriceCents(minUnitShip, 'EUR')}</strong> par envoi par rapport à un achat ponctuel).
        </div>

        {/* Two Subscription Formula Cards — NO single-unit purchase button here! */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 items-stretch">
          {[
            {
              key: 'voyageur' as const,
              formula: voyageurFormula,
              monthlyCents: vMonthly,
              unitShipCents: vUnitShip,
              contents: nextVoyageurList,
              theme: 'pine' as const,
              ctaLabel: `S’abonner · ${voyageurFormula.name}`,
              highlighted: false,
            },
            {
              key: 'resident' as const,
              formula: residentFormula,
              monthlyCents: rMonthly,
              unitShipCents: rUnitShip,
              contents: nextResidentList,
              theme: 'crimson' as const,
              ctaLabel: `S’abonner · ${residentFormula.name}`,
              highlighted: true,
            },
          ].map((card) => (
            <article
              key={card.key}
              className={`relative bg-[#FFFDF9] rounded-3xl flex flex-col justify-between p-5 sm:p-6 shadow-[0_10px_28px_rgba(33,70,58,0.07)] ${
                card.highlighted
                  ? 'border-2 border-[#B82E3D]'
                  : 'border border-[#D8CFC0]'
              }`}
            >
              <FestiveFormulaTopDecor theme={card.theme} />
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#21463A]">
                      {card.formula.badge || (card.key === 'resident' ? '02 · Complète' : '01 · Essentielle')}
                    </p>
                    <h3 className="font-editorial text-2xl font-semibold text-[#1E1B18]">
                      {card.formula.name}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A] tabular-nums">
                      {formatPriceCents(card.monthlyCents, 'EUR')}
                    </span>
                    <span className="block text-[11px] font-semibold text-[#5C534A]">
                      / mois · port inclus
                    </span>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                  {card.formula.description}
                </p>

                <div className="rounded-2xl bg-[#EEF6F3] border border-[#C5DDD4] p-3.5 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#21463A]">
                    Contenu de l’édition de {nextMonthLabel}
                  </p>
                  <ul className="space-y-1.5 text-xs text-[#2E3734]">
                    {card.contents.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-[#21463A] shrink-0 mt-0.5" />
                        <span className="leading-snug">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-5 space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    onSubscribeFormula?.(card.formula, 'recurring_monthly', {
                      editionId: nextEd?.id,
                      editionMonthKey: editionsData.nextMonthKey,
                    })
                  }
                  className={`w-full py-3 px-4 rounded-xl text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 shadow-xs ${
                    card.highlighted
                      ? 'bg-[#B82E3D] hover:bg-[#9C2331]'
                      : 'bg-[#21463A] hover:bg-[#19362C]'
                  }`}
                >
                  <span>{card.ctaLabel}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
                <p className="text-[11px] text-center text-[#5C534A]">
                  1er courrier : <strong>{nextMonthLabel}</strong> · Sans engagement · Port offert
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ================================================================= */}
      {/* B. L'ÉDITION DU MOIS EN COURS (SECONDAIRE)                        */}
      {/* ================================================================= */}
      <section
        id="edition-du-mois"
        className="bg-[#FFFDF9] border border-[#D4E0DC] rounded-3xl p-4 sm:p-6 space-y-4 scroll-mt-6"
      >
        <div className="space-y-2 border-b border-[#EFE8DC] pb-3 w-full">
          <div className="space-y-1 w-full">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5C534A]">
              <Mail className="w-3.5 h-3.5 text-[#21463A]" />
              <span>Édition du mois en cours · Achat ponctuel</span>
            </span>
            <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#21463A] w-full">
              {currentEd?.themeTitle || `Édition de ${currentMonthLabel}`}
            </h2>
            {currentEd?.description && (
              <p className="text-xs sm:text-sm text-[#5C534A] w-full">
                {currentEd.description}
              </p>
            )}
          </div>
          <span className="inline-block text-[11px] font-semibold text-[#5C534A]">
            {currentEd?.shippingPeriodLabel || `Expédition en ${currentMonthLabel.toLowerCase()}`}
          </span>
        </div>

        {currentPhotos.length > 0 && (
          <div className={`grid gap-3 ${currentPhotos.length === 1 ? 'grid-cols-1 max-w-sm' : 'grid-cols-2 sm:grid-cols-4'}`}>
            {currentPhotos.slice(0, 4).map((url, idx) => (
              <button
                key={url + idx}
                type="button"
                onClick={() => openGallery(currentEd?.themeTitle || currentMonthLabel, currentPhotos, idx)}
                className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#FAF7F2] cursor-pointer"
              >
                <img
                  src={url}
                  alt={`${currentEd?.themeTitle || currentMonthLabel} (${idx + 1})`}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            {
              key: 'voyageur' as const,
              formula: voyageurFormula,
              priceCents: vSingle,
              shipCents: vUnitShip,
              contents: curVoyageurList,
              availability: currentEd?.availabilityVoyageur || {
                canPurchase: false,
                reason: 'unavailable' as const,
                remainingStock: 0,
              },
            },
            {
              key: 'resident' as const,
              formula: residentFormula,
              priceCents: rSingle,
              shipCents: rUnitShip,
              contents: curResidentList,
              availability: currentEd?.availabilityResident || {
                canPurchase: false,
                reason: 'unavailable' as const,
                remainingStock: 0,
              },
            },
          ].map((item) => {
            const badgeText = item.availability.canPurchase
              ? `${item.availability.remainingStock} exemplaire(s) disponible(s)`
              : item.availability.reason === 'sold_out'
              ? 'Épuisé'
              : 'Indisponible';

            const cardFormulaImg =
              currentPhotos.length === 0 &&
              !item.formula.hideImage &&
              !item.formula.noPopupImage &&
              (item.formula.imageUrl || '').trim()
                ? (item.formula.imageUrl || '').trim()
                : '';

            return (
              <div
                key={item.key}
                className="rounded-2xl bg-white border border-[#E5DDD0] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  {cardFormulaImg && (
                    <button
                      type="button"
                      onClick={() =>
                        openGallery(
                          `${item.formula.name} · ${currentMonthLabel}`,
                          [cardFormulaImg],
                          0
                        )
                      }
                      className="group relative block w-full aspect-[4/3] rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#FAF7F2] cursor-pointer"
                    >
                      <img
                        src={cardFormulaImg}
                        alt={`${item.formula.name} · ${currentMonthLabel}`}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                        referrerPolicy="no-referrer"
                      />
                      <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-white/90 text-[10px] font-bold text-[#21463A] inline-flex items-center gap-1 shadow-xs opacity-90">
                        <ImageIcon className="w-3 h-3" />
                        <span>Voir</span>
                      </span>
                    </button>
                  )}

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                        {item.formula.name} · {currentMonthLabel}
                      </h3>
                      <span
                        className={`inline-block mt-0.5 text-[11px] font-bold ${
                          item.availability.canPurchase
                            ? 'text-[#21463A]'
                            : item.availability.reason === 'sold_out'
                            ? 'text-[#B82E3D]'
                            : 'text-[#7D746A]'
                        }`}
                      >
                        {badgeText}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-editorial text-xl font-bold text-[#1E1B18] tabular-nums">
                        {formatPriceCents(item.priceCents, 'EUR')}
                      </span>
                      <span className="block text-[10.5px] text-[#5C534A]">
                        + dès {formatPriceCents(item.shipCents, 'EUR')} de port
                      </span>
                    </div>
                  </div>

                  <ul className="space-y-1 text-[11.5px] text-[#4A433C]">
                    {item.contents.map((line, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <Check className="w-3 h-3 text-[#21463A] shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {item.availability.canPurchase ? (
                  <button
                    type="button"
                    onClick={() =>
                      onSubscribeFormula?.(item.formula, 'fixed_1_month', {
                        editionId: currentEd?.id,
                        editionMonthKey: editionsData.currentMonthKey,
                      })
                    }
                    className="w-full py-2.5 px-4 rounded-xl border border-[#21463A] text-[#21463A] hover:bg-[#EEF6F3] text-xs font-bold transition-colors cursor-pointer"
                  >
                    Commander cette édition
                  </button>
                ) : (
                  <div className="w-full py-2 px-4 rounded-xl bg-[#F5F1EA] border border-[#E5DDD0] text-center text-xs font-bold text-[#7D746A]">
                    {item.availability.reason === 'sold_out' ? 'Épuisé' : 'Indisponible'}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-[#6E655B]">
          L’achat ponctuel est possible uniquement pendant le mois calendaire en cours, dans la limite du stock dédié (distinct des exemplaires réservés aux abonnés).
        </p>
      </section>

      {/* ================================================================= */}
      {/* C. LES PRÉCÉDENTES ÉDITIONS (VITRINE UNIQUEMENT — ZÉRO ACHAT)     */}
      {/* ================================================================= */}
      {(editionsData.pastValbrumeEditions.length > 0 ||
        editionsData.pastGazetteEditions.length > 0) && (
        <section id="precedentes-editions" className="space-y-6 scroll-mt-6">
          {editionsData.pastValbrumeEditions.length > 0 && (
            <div className="bg-white border border-[#E5DDD0] rounded-3xl p-4 sm:p-6 space-y-4">
              <div className="border-b border-[#EFE8DC] pb-3">
                <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#21463A]">
                  Les précédentes éditions de Valbrume
                </h2>
                <p className="text-xs text-[#5C534A] mt-0.5">
                  Découvre les courriers déjà envoyés aux membres. Ces éditions passées ne sont plus disponibles à la commande.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {editionsData.pastValbrumeEditions.map((ed) => {
                  const photos = getEditionPhotos(ed);
                  const isOpen = expandedPastId === ed.id;
                  return (
                    <article
                      key={ed.id}
                      className="rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2]/60 overflow-hidden flex flex-col justify-between"
                    >
                      {photos[0] && (
                        <button
                          type="button"
                          onClick={() => openGallery(ed.themeTitle, photos, 0)}
                          className="aspect-[4/3] w-full overflow-hidden bg-[#EFEAE1] cursor-pointer"
                        >
                          <img
                            src={photos[0]}
                            alt={ed.themeTitle}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </button>
                      )}
                      <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                        <div className="space-y-1">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6E655B]">
                            {formatEditionMonthLabel(ed.monthKey, true)}
                          </p>
                          <h3 className="font-editorial text-lg font-semibold text-[#1E1B18] leading-snug">
                            {ed.themeTitle}
                          </h3>
                          {ed.description && (
                            <p className="text-xs text-[#5C534A] line-clamp-2">{ed.description}</p>
                          )}
                        </div>

                        <div className="space-y-2 pt-2 border-t border-[#E5DDD0]">
                          <button
                            type="button"
                            onClick={() => setExpandedPastId(isOpen ? null : ed.id)}
                            className="text-xs font-semibold text-[#21463A] hover:underline cursor-pointer"
                          >
                            {isOpen ? 'Masquer le contenu' : 'Voir le contenu des deux formules'}
                          </button>
                          {isOpen && (
                            <div className="text-[11px] text-[#4A433C] space-y-2 pt-1">
                              {ed.voyageurContents.length > 0 && (
                                <div>
                                  <p className="font-bold text-[#21463A]">Voyageur :</p>
                                  <ul className="list-disc pl-4 space-y-0.5">
                                    {ed.voyageurContents.map((c, i) => (
                                      <li key={i}>{c}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              {ed.residentExtraContents.length > 0 && (
                                <div>
                                  <p className="font-bold text-[#B82E3D]">+ Résident :</p>
                                  <ul className="list-disc pl-4 space-y-0.5">
                                    {ed.residentExtraContents.map((c, i) => (
                                      <li key={i}>{c}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}
                          <p className="text-[10.5px] font-medium text-[#7D746A] italic">
                            Édition passée — Plus disponible à la commande
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {editionsData.pastGazetteEditions.length > 0 && (
            <div className="bg-[#FAF7F2] border border-[#D8CFC0] rounded-3xl p-4 sm:p-6 space-y-4">
              <div className="border-b border-[#E5DDD0] pb-3">
                <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#5C4A38]">
                  Archives de The Snail’s Gazette
                </h2>
                <p className="text-xs text-[#6E655B] mt-0.5">
                  Les éditions historiques antérieures à Valbrume, conservées ici à titre de vitrine.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {editionsData.pastGazetteEditions.map((ed) => {
                  const photos = getEditionPhotos(ed);
                  return (
                    <article
                      key={ed.id}
                      className="rounded-2xl border border-[#DFD5C5] bg-white overflow-hidden"
                    >
                      {photos[0] && (
                        <button
                          type="button"
                          onClick={() => openGallery(ed.themeTitle, photos, 0)}
                          className="aspect-[4/3] w-full overflow-hidden bg-[#EFEAE1] cursor-pointer"
                        >
                          <img
                            src={photos[0]}
                            alt={ed.themeTitle}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </button>
                      )}
                      <div className="p-4 space-y-1.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#7D746A]">
                          {formatEditionMonthLabel(ed.monthKey, true)}
                        </p>
                        <h3 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                          {ed.themeTitle}
                        </h3>
                        {ed.description && (
                          <p className="text-xs text-[#5C534A]">{ed.description}</p>
                        )}
                        <p className="text-[10.5px] font-medium text-[#7D746A] italic pt-1">
                          Édition passée — Plus disponible à la commande
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* SIMPLE PHOTO LIGHTBOX */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#EFE8DC]">
              <p className="font-editorial text-base font-semibold text-[#1E1B18] truncate">
                {lightbox.title} ({lightbox.index + 1}/{lightbox.urls.length})
              </p>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="p-1.5 rounded-lg hover:bg-[#FAF6EE] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#FAF7F2] flex items-center justify-center max-h-[75vh] overflow-hidden">
              <img
                src={lightbox.urls[lightbox.index]}
                alt={lightbox.title}
                className="max-h-[75vh] w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            {lightbox.urls.length > 1 && (
              <div className="flex items-center justify-between px-4 py-2.5 border-t border-[#EFE8DC]">
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? { ...prev, index: (prev.index - 1 + prev.urls.length) % prev.urls.length }
                        : null
                    )
                  }
                  className="text-xs font-bold text-[#21463A] cursor-pointer"
                >
                  ← Photo précédente
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev ? { ...prev, index: (prev.index + 1) % prev.urls.length } : null
                    )
                  }
                  className="text-xs font-bold text-[#21463A] cursor-pointer"
                >
                  Photo suivante →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
