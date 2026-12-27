import React, { useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Crop,
  ExternalLink,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import { DirectText } from '../common/DirectEditPrimitives';
import {
  MailClubFormula,
  MailClubPageSettings,
  ShopStoreSettings,
  ShopSubscriptionPlanType,
  ThumbnailCropSettings,
} from '../../types';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { getThumbnailCropStyle } from '../../utils/thumbnailCrop';
import { ThumbnailCropModal } from '../common/ThumbnailCropModal';
import { formatPriceCents } from '../../data/defaultShopSettings';
import {
  buildFormulaPriceDifferenceText,
  computeMailClubDeliverySchedule,
  getDefaultFranceShippingCents,
  getEnabledMailClubPlans,
  getMailClubPlanAmountCents,
  normalizeFormulaVoyageurWording,
  resolveMailClubShipmentWeightGrams,
} from '../../utils/mailClubEdition';
import { useSiteTheme } from '../../utils/siteTheme';
import {
  CandyCaneRibbonTrim,
  FestiveFormulaTopDecor,
} from '../common/ChristmasThemeDecor';

export function resolveFormulaPopupImageUrl(
  formula: MailClubFormula,
  _idx?: number
): string {
  if (formula.noPopupImage || formula.hideImage) return '';
  const raw = (formula.imageUrl || '').trim();
  if (!raw) return '';
  // Ignore old generic mascot placeholder paths so only real uploaded/linked visuals activate the button
  if (
    raw.includes('musketeer_snail') ||
    raw.includes('gazette_three_musketeers_badge')
  ) {
    return '';
  }
  return raw;
}

interface MailClubFormulasGridProps {
  mailClubSettings: MailClubPageSettings;
  storeSettings?: ShopStoreSettings;
  isAdmin?: boolean;
  editMode?: boolean;
  onPatchFormula?: (
    formulaId: string,
    formulaIndex: number,
    patch: Partial<MailClubFormula>
  ) => void;
  onUpdateFormulaImage?: (
    formulaId: string,
    formulaIndex: number,
    nextImageUrl: string
  ) => Promise<void> | void;
  onUpdateFormulaCrop?: (
    formulaId: string,
    formulaIndex: number,
    nextCrop: ThumbnailCropSettings
  ) => Promise<void> | void;
  onSubscribeFormula?: (
    formula: MailClubFormula,
    initialPlan?: ShopSubscriptionPlanType
  ) => void;
}

export const MailClubFormulasGrid: React.FC<MailClubFormulasGridProps> = ({
  mailClubSettings,
  storeSettings,
  isAdmin = false,
  editMode = false,
  onPatchFormula,
  onUpdateFormulaImage,
  onUpdateFormulaCrop,
  onSubscribeFormula,
}) => {
  const isDirectEditing = Boolean(editMode && onPatchFormula);
  const [selectedOneTimePlans, setSelectedOneTimePlans] = useState<
    Record<string, ShopSubscriptionPlanType>
  >({});
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [expandedContents, setExpandedContents] = useState<Record<string, boolean>>({});
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [popupFormulaImage, setPopupFormulaImage] = useState<{
    name: string;
    badge?: string;
    imageUrl: string;
  } | null>(null);
  const [cropTarget, setCropTarget] = useState<{
    formulaId: string;
    formulaIndex: number;
    name: string;
    imageUrl: string;
    initialCrop?: ThumbnailCropSettings;
  } | null>(null);

  const handleQuickImageUpload = async (
    fKey: string,
    formulaId: string,
    formulaIndex: number,
    imgKey: string,
    file?: File | null
  ) => {
    if (!file || !onUpdateFormulaImage) return;
    setUploadError(null);
    setUploadingKey(fKey);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1200, 0.86);
      setBrokenImages((prev) => ({ ...prev, [imgKey]: false }));
      await onUpdateFormulaImage(formulaId, formulaIndex, dataUrl);
    } catch (err: any) {
      setUploadError(err?.message || 'Impossible de charger ce visuel.');
    } finally {
      setUploadingKey(null);
    }
  };

  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const visibleFormulas = (mailClubSettings.formulas || []).filter((f) => !f.hidden);

  if (visibleFormulas.length === 0) {
    return (
      <div className="bg-white border border-amber-200 rounded-2xl p-6 text-center text-xs text-[#5C534A]">
        Toutes les formules sont actuellement masquées.
      </div>
    );
  }

  return (
    <>
      <div
        className={`grid grid-cols-1 ${
          visibleFormulas.length >= 2 ? 'md:grid-cols-2' : 'max-w-xl mx-auto'
        } gap-7 md:gap-6 pt-5 sm:pt-6 items-stretch`}
      >
        {(mailClubSettings.formulas || []).map((rawFormula, idx) => {
          if (rawFormula.hidden) return null;
          const formula = normalizeFormulaVoyageurWording(rawFormula);
          const fKey = formula.id || `formula-${idx}`;
          const imgKey = `formula-${idx}`;
          const trimmedUrl = resolveFormulaPopupImageUrl(formula, idx);
          const hasValidImage = Boolean(trimmedUrl) && !brokenImages[imgKey];

          const cardTheme: 'crimson' | 'pine' =
            formula.highlighted || idx % 2 === 1 ? 'crimson' : 'pine';
          const isCrimsonCard = cardTheme === 'crimson';

          const enabledPlans = getEnabledMailClubPlans(formula);
          const hasRecurring = enabledPlans.includes('recurring_monthly');
          const oneTimePlans = enabledPlans.filter(
            (p) => p === 'fixed_1_month' || p === 'fixed_3_months'
          );
          const hasOneTime = oneTimePlans.length > 0;
          const rawChosenOneTime = selectedOneTimePlans[fKey] || oneTimePlans[0] || 'fixed_1_month';
          const chosenOneTimePlan: ShopSubscriptionPlanType = oneTimePlans.includes(rawChosenOneTime)
            ? rawChosenOneTime
            : oneTimePlans[0] || 'fixed_1_month';

          const price1mCents = getMailClubPlanAmountCents(formula, 'fixed_1_month');
          const price3mCents = getMailClubPlanAmountCents(formula, 'fixed_3_months');
          const baseMonthlyCents = getMailClubPlanAmountCents(
            formula,
            'recurring_monthly'
          );
          const planSchedule = computeMailClubDeliverySchedule(
            Date.now(),
            1,
            mailClubSettings
          );
          const formulaWeightGrams = resolveMailClubShipmentWeightGrams({
            formula,
            formulaIndex: idx,
            startMonthYearKey: planSchedule.startMonthYearKey,
            storeSettings,
          });
          const unitFrShippingCents = getDefaultFranceShippingCents(
            storeSettings?.shippingRules,
            formulaWeightGrams
          );
          const effectiveOneTimeShippingCents =
            chosenOneTimePlan === 'fixed_3_months' &&
            storeSettings?.mailClubThreeMonthsShippingMultiplier === 3
              ? unitFrShippingCents * 3
              : unitFrShippingCents;
          const recurringDiffInfo = buildFormulaPriceDifferenceText({
            formula,
            planType: 'recurring_monthly',
            shippingCents: unitFrShippingCents,
          });
          const oneTimeDiffInfo = buildFormulaPriceDifferenceText({
            formula,
            planType: chosenOneTimePlan,
            shippingCents: effectiveOneTimeShippingCents,
          });

          const accentTextClass = isCrimsonCard ? 'text-[#B82E3D]' : 'text-[#21463A]';
          const accentBgClass = isCrimsonCard ? 'bg-[#B82E3D]' : 'bg-[#21463A]';
          const accentHoverBgClass = isCrimsonCard ? 'hover:bg-[#9C2331]' : 'hover:bg-[#19362C]';
          const softPanelBgClass = isCrimsonCard
            ? 'bg-[#FDF2F4] border-[#F0CCD3]'
            : 'bg-[#EEF6F3] border-[#C5DDD4]';
          const outlineBtnClass = isCrimsonCard
            ? 'border-[#B82E3D]/60 text-[#B82E3D] hover:bg-[#FDF2F4]'
            : 'border-[#21463A]/60 text-[#21463A] hover:bg-[#EEF6F3]';
          const cleanedBadge = (formula.badge || '').replace(/^\s*formule\s+/i, '').trim();

          return (
            <article
              key={fKey}
              className={`relative bg-[#FFFDF9] rounded-3xl flex flex-col justify-between transition-colors shadow-[0_12px_32px_rgba(33,70,58,0.08)] ${
                formula.highlighted
                  ? 'border-2 border-[#B82E3D]'
                  : isNoel
                  ? 'border-2 border-[#C99A3B]/75'
                  : 'border border-[#D8CFC0]'
              }`}
            >
              <FestiveFormulaTopDecor theme={cardTheme} />

              <div className="relative overflow-hidden rounded-[22px] flex flex-col justify-between flex-1">
                {isNoel ? (
                  <CandyCaneRibbonTrim className="shrink-0" />
                ) : (
                  <div
                    className={`h-1.5 w-full ${accentBgClass}`}
                    aria-hidden="true"
                  />
                )}

                <div className="p-4 sm:p-5 lg:p-6 pt-5 sm:pt-6 flex-1 flex flex-col relative z-10 gap-4">
                  {/* 1. HERO VISUAL ON TOP */}
                  <div className="space-y-1.5">
                    {hasValidImage ? (
                      <div
                        className={`rounded-2xl border overflow-hidden transition-colors ${
                          isCrimsonCard
                            ? 'bg-[#FDF7F7] border-[#EED2D7]'
                            : 'bg-[#F5F9F7] border-[#D3E2DC]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setPopupFormulaImage({
                              name: formula.name,
                              badge: cleanedBadge,
                              imageUrl: trimmedUrl,
                            })
                          }
                          className="group relative block w-full aspect-[16/10] overflow-hidden bg-white cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B82E3D]"
                          title="Cliquer pour agrandir le visuel du mois"
                        >
                          <div className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]">
                            <img
                              src={trimmedUrl}
                              alt={`Aperçu du contenu du mois · ${formula.name}`}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                              }
                              style={getThumbnailCropStyle(formula.thumbnailCrop, {
                                x: 50,
                                y: 22,
                              })}
                              className="w-full h-full object-cover block"
                            />
                          </div>
                          <span
                            className={`absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/95 border text-[11px] font-bold inline-flex items-center gap-1 shadow-xs ${
                              isCrimsonCard
                                ? 'border-[#EED2D7] text-[#B82E3D]'
                                : 'border-[#C5DDD4] text-[#21463A]'
                            }`}
                          >
                            <ZoomIn className="w-3 h-3 shrink-0" />
                            <span>Agrandir</span>
                          </span>
                        </button>

                        {isAdmin && onUpdateFormulaImage && (
                          <div className="px-3 py-2 bg-white border-t border-[#EFEAE1] flex flex-wrap items-center justify-end gap-1.5">
                            {onUpdateFormulaCrop && (
                              <button
                                type="button"
                                onClick={() =>
                                  setCropTarget({
                                    formulaId: formula.id,
                                    formulaIndex: idx,
                                    name: formula.name,
                                    imageUrl: trimmedUrl,
                                    initialCrop: formula.thumbnailCrop,
                                  })
                                }
                                className="px-2 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                title="Recadrer l’aperçu de la carte"
                              >
                                <Crop className="w-3 h-3 text-[#21463A]" />
                                <span>Recadrer</span>
                              </button>
                            )}
                            <label className="px-2 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                              {uploadingKey === fKey ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <ImagePlus className="w-3 h-3 text-[#21463A]" />
                              )}
                              <span>Changer</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="sr-only"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  void handleQuickImageUpload(fKey, formula.id, idx, imgKey, file);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => void onUpdateFormulaImage(formula.id, idx, '')}
                              className="w-7 h-7 rounded-lg bg-[#FAF7F2] hover:bg-rose-50 border border-[#D6CEC2] text-[#B82E3D] flex items-center justify-center cursor-pointer"
                              title="Retirer le visuel du mois"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    ) : isAdmin && onUpdateFormulaImage ? (
                      <label className="w-full py-6 px-3 rounded-2xl border border-dashed border-[#B82E3D]/55 bg-[#FFFDF9] hover:bg-[#FDF2F4]/60 text-[#37322D] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors">
                        {uploadingKey === fKey ? (
                          <Loader2 className="w-4 h-4 animate-spin text-[#B82E3D] shrink-0" />
                        ) : (
                          <ImagePlus className="w-4 h-4 text-[#B82E3D] shrink-0" />
                        )}
                        <span>
                          {uploadingKey === fKey
                            ? 'Enregistrement du visuel…'
                            : 'Cliquer pour ajouter le visuel du mois'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            void handleQuickImageUpload(fKey, formula.id, idx, imgKey, file);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    ) : (
                      <div
                        aria-disabled="true"
                        className="w-full py-5 px-3 rounded-2xl border border-dashed border-[#D6CEC2] bg-[#FAF6EE]/80 text-[#7D746A] text-xs font-semibold inline-flex items-center justify-center gap-1.5 select-none cursor-not-allowed text-center"
                      >
                        <Clock className="w-4 h-4 shrink-0 text-[#9A8F82]" />
                        <span>Visuel du contenu du mois en attente</span>
                      </div>
                    )}

                    {uploadError && uploadingKey === null && (
                      <p className="text-[11px] text-[#B82E3D] text-center">{uploadError}</p>
                    )}
                  </div>

                  {/* 2. FORMULA HEADER & DESCRIPTION */}
                  <div className="space-y-1.5">
                    {(cleanedBadge || isDirectEditing) && (
                      <DirectText
                        value={isDirectEditing ? formula.badge || '' : cleanedBadge}
                        editing={isDirectEditing}
                        onChange={(val) => onPatchFormula?.(formula.id, idx, { badge: val })}
                        as="p"
                        placeholder="Badge (ex: Formule Mensuelle)"
                        className={`text-[11px] font-extrabold uppercase tracking-[0.12em] leading-snug ${accentTextClass}`}
                      />
                    )}
                    <DirectText
                      value={formula.name || ''}
                      editing={isDirectEditing}
                      onChange={(val) => onPatchFormula?.(formula.id, idx, { name: val })}
                      as="h3"
                      placeholder="Nom de la formule"
                      className="font-editorial text-2xl sm:text-[26px] font-bold text-[#1E1B18] leading-tight"
                    />
                    <DirectText
                      value={formula.description || ''}
                      editing={isDirectEditing}
                      onChange={(val) => onPatchFormula?.(formula.id, idx, { description: val })}
                      as="p"
                      multiline
                      placeholder="Courte description de la formule…"
                      className="text-xs sm:text-sm text-[#5C534A] leading-relaxed"
                    />
                  </div>

                  {/* 3. CLEAR 2-PANEL PRICING SPLIT: ABONNEMENT vs SANS ABONNEMENT */}
                  {formula.billingMode !== 'external' &&
                  onSubscribeFormula &&
                  enabledPlans.length > 0 ? (
                    <div className="space-y-2.5 mt-auto">
                      <div
                        className={`grid grid-cols-1 ${
                          hasRecurring && hasOneTime ? 'sm:grid-cols-2' : ''
                        } gap-3 items-stretch`}
                      >
                        {/* LEFT PANEL: ABONNEMENT */}
                        {hasRecurring && (
                          <div
                            className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${softPanelBgClass}`}
                          >
                            <div className="space-y-2.5">
                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-full bg-white text-[10px] font-extrabold uppercase tracking-[0.1em] shadow-2xs ${accentTextClass}`}
                              >
                                Abonnement
                              </span>

                              <div>
                                {isDirectEditing ? (
                                  <DirectText
                                    value={formula.priceLabel || ''}
                                    editing
                                    onChange={(val) =>
                                      onPatchFormula?.(formula.id, idx, { priceLabel: val })
                                    }
                                    as="span"
                                    placeholder="15,00 € / mois"
                                    className={`font-postal-mono text-2xl font-extrabold tabular-nums leading-none ${accentTextClass}`}
                                  />
                                ) : (
                                  <div className="flex items-baseline flex-wrap gap-x-1">
                                    <span
                                      className={`font-postal-mono text-2xl sm:text-[26px] font-extrabold tabular-nums leading-none ${accentTextClass}`}
                                    >
                                      {formatPriceCents(baseMonthlyCents, 'EUR')}
                                    </span>
                                    <span className="text-xs font-semibold text-[#5C534A]">
                                      / mois
                                    </span>
                                  </div>
                                )}
                              </div>

                              {isDirectEditing ? (
                                <DirectText
                                  value={formula.billingNote || ''}
                                  editing
                                  onChange={(val) =>
                                    onPatchFormula?.(formula.id, idx, { billingNote: val })
                                  }
                                  as="p"
                                  placeholder="Frais d’envoi inclus · Sans engagement"
                                  className="text-[11px] font-semibold text-[#37322D] leading-snug"
                                />
                              ) : (
                                <p className="text-[11.5px] font-semibold text-[#37322D] leading-snug">
                                  {formula.billingNote || 'Frais d’envoi inclus · Sans engagement'}
                                </p>
                              )}
                            </div>

                            {isDirectEditing ? (
                              <div
                                className={`w-full py-2.5 px-3 rounded-full text-xs font-bold inline-flex items-center justify-center text-white shadow-xs ${accentBgClass}`}
                              >
                                <DirectText
                                  value={formula.ctaLabel || ''}
                                  editing
                                  onChange={(val) =>
                                    onPatchFormula?.(formula.id, idx, { ctaLabel: val })
                                  }
                                  as="span"
                                  placeholder="Je m’abonne"
                                  inputClassName="!text-white !bg-white/15 !border-white/50 text-center"
                                  className="text-xs font-bold text-white"
                                />
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onSubscribeFormula(formula, 'recurring_monthly')}
                                className={`w-full py-2.5 px-4 rounded-full text-xs sm:text-[13px] font-bold text-white shadow-sm transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${accentBgClass} ${accentHoverBgClass}`}
                              >
                                <span>{formula.ctaLabel || 'Je m’abonne'}</span>
                              </button>
                            )}
                          </div>
                        )}

                        {/* RIGHT PANEL: SANS ABONNEMENT */}
                        {hasOneTime && (
                          <div className="rounded-2xl border-2 border-dashed border-[#C99A3B]/80 bg-white p-4 flex flex-col justify-between gap-3">
                            <div className="space-y-2.5">
                              <span className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#5C534A]">
                                Sans abonnement
                              </span>

                              <div className="space-y-1.5">
                                {oneTimePlans.map((planId) => {
                                  const isSelected = chosenOneTimePlan === planId;
                                  const rowLabel =
                                    planId === 'fixed_3_months' ? 'Pack 3 mois' : 'À l’unité';
                                  const rowPrice =
                                    planId === 'fixed_3_months' ? price3mCents : price1mCents;
                                  return oneTimePlans.length > 1 ? (
                                    <button
                                      key={planId}
                                      type="button"
                                      onClick={() =>
                                        setSelectedOneTimePlans((prev) => ({
                                          ...prev,
                                          [fKey]: planId,
                                        }))
                                      }
                                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-left transition-colors cursor-pointer ${
                                        isSelected
                                          ? isCrimsonCard
                                            ? 'bg-[#FDF2F4] border-[#E8BDC6] text-[#1E1B18]'
                                            : 'bg-[#EEF6F3] border-[#BDD7CC] text-[#1E1B18]'
                                          : 'bg-white border-transparent hover:bg-[#FAF7F2] text-[#5C534A]'
                                      }`}
                                    >
                                      <span className="text-xs font-bold leading-tight">
                                        {rowLabel}
                                      </span>
                                      <span className="font-postal-mono text-sm sm:text-[15px] font-extrabold tabular-nums text-[#1E1B18] whitespace-nowrap">
                                        {formatPriceCents(rowPrice, 'EUR')}
                                      </span>
                                    </button>
                                  ) : (
                                    <div
                                      key={planId}
                                      className="flex items-baseline justify-between gap-2"
                                    >
                                      <span className="text-xs sm:text-[13px] font-bold text-[#37322D]">
                                        {rowLabel}
                                      </span>
                                      <span className="font-postal-mono text-lg sm:text-xl font-extrabold tabular-nums text-[#1E1B18] whitespace-nowrap">
                                        {formatPriceCents(rowPrice, 'EUR')}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>

                              <p className="text-[11px] font-semibold text-[#9A5B13] leading-snug">
                                Hors frais d’envoi (+ dès{' '}
                                {formatPriceCents(effectiveOneTimeShippingCents, 'EUR')})
                              </p>
                            </div>

                            {!isDirectEditing && (
                              <button
                                type="button"
                                onClick={() => onSubscribeFormula(formula, chosenOneTimePlan)}
                                className={`w-full py-2.5 px-4 rounded-full border-2 bg-white text-xs sm:text-[13px] font-bold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${outlineBtnClass}`}
                              >
                                <span>
                                  {oneTimePlans.length > 1
                                    ? `Choisir · ${
                                        chosenOneTimePlan === 'fixed_3_months'
                                          ? '3 mois'
                                          : '1 mois'
                                      }`
                                    : 'Je l’achète'}
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* M+1 Delivery Schedule Strip */}
                      <div className="px-3 py-2 rounded-xl bg-[#FAF4EC] border border-[#E5DDD0] text-[11px] text-[#37322D] flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <Calendar className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                          <span>Prochain envoi (M+1) :</span>
                        </span>
                        <strong className="text-[#21463A] text-right">
                          {planSchedule.summaryText}
                        </strong>
                      </div>

                      {!mailClubSettings.hideShippingComparison &&
                        enabledPlans.length > 1 && (
                          <p className="text-[11px] text-[#5C534A] bg-amber-50/70 border border-amber-200/80 rounded-xl px-3 py-2 leading-snug">
                            <strong className="text-[#21463A]">✓ Avantage abonnement : </strong>
                            {hasRecurring ? recurringDiffInfo.detail : oneTimeDiffInfo.detail}
                          </p>
                        )}
                    </div>
                  ) : (
                    <div className="pt-1 flex items-baseline justify-between gap-2">
                      <DirectText
                        value={formula.priceLabel || ''}
                        editing={isDirectEditing}
                        onChange={(val) => onPatchFormula?.(formula.id, idx, { priceLabel: val })}
                        as="span"
                        placeholder="15,00 € / mois"
                        className={`font-postal-mono text-2xl font-extrabold tabular-nums ${accentTextClass}`}
                      />
                    </div>
                  )}

                {((formula.contents || []).length > 0 || isDirectEditing) && (() => {
                  const isContentOpen = isDirectEditing || Boolean(expandedContents[fKey]);
                  const rawContents = rawFormula.contents || [];
                  const validItemCount = (isDirectEditing ? rawContents : formula.contents || []).filter(
                    (c) => Boolean(c && c.trim().length > 0)
                  ).length;
                  const defaultContentsLabel =
                    validItemCount > 0
                      ? `Découvrir les ${validItemCount} produit${validItemCount > 1 ? 's' : ''} inclus`
                      : 'Découvrir le contenu';
                  const displayedContentsLabel =
                    (formula.contentsLabel || '').trim() || defaultContentsLabel;

                  return (
                    <div className="pt-2.5 sm:pt-3">
                      {isDirectEditing ? (
                        <div
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${
                            isCrimsonCard
                              ? 'bg-[#FDF2F4] border-[#F3C6CE] text-[#B82E3D]'
                              : 'bg-[#EEF6F3] border-[#C5DDD4] text-[#21463A]'
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <DirectText
                              value={rawFormula.contentsLabel || ''}
                              editing
                              onChange={(val) =>
                                onPatchFormula?.(formula.id, idx, { contentsLabel: val })
                              }
                              as="span"
                              placeholder={defaultContentsLabel}
                              inputClassName="text-xs font-bold w-full"
                              className="text-xs font-bold leading-snug block w-full"
                            />
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 shrink-0 rotate-180 ${
                              isCrimsonCard ? 'text-[#B82E3D]' : 'text-[#21463A]'
                            }`}
                          />
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-expanded={isContentOpen}
                          onClick={() =>
                            setExpandedContents((prev) => ({
                              ...prev,
                              [fKey]: !prev[fKey],
                            }))
                          }
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                            isContentOpen
                              ? isCrimsonCard
                                ? 'bg-[#FDF2F4] border-[#F3C6CE] text-[#B82E3D]'
                                : 'bg-[#EEF6F3] border-[#C5DDD4] text-[#21463A]'
                              : 'bg-[#FAF7F2] hover:bg-[#F3ECE2] border-[#E5DDD0] text-[#37322D]'
                          }`}
                        >
                          <span className="text-xs font-bold leading-snug">
                            {displayedContentsLabel}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                              isContentOpen ? 'rotate-180' : ''
                            } ${isCrimsonCard ? 'text-[#B82E3D]' : 'text-[#21463A]'}`}
                          />
                        </button>
                      )}

                      {isContentOpen && (
                        <div className="space-y-2 pt-2.5 px-1">
                          {isDirectEditing && (
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#5C534A]">
                              Contenu de la formule :
                            </p>
                          )}
                          <ul className="space-y-1.5">
                            {(isDirectEditing ? rawContents : formula.contents || []).map((item, cIdx) => (
                              <li
                                key={cIdx}
                                className="flex items-start gap-2 text-xs sm:text-sm text-[#37322D]"
                              >
                                <Check
                                  className={`w-4 h-4 shrink-0 mt-1 ${
                                    isCrimsonCard ? 'text-[#B82E3D]' : 'text-[#21463A]'
                                  }`}
                                />
                                {isDirectEditing ? (
                                  <div className="flex-1 flex items-center gap-1.5 min-w-0">
                                    <DirectText
                                      value={item}
                                      editing
                                      onChange={(val) => {
                                        const next = [...rawContents];
                                        next[cIdx] = val;
                                        onPatchFormula?.(formula.id, idx, { contents: next });
                                      }}
                                      as="span"
                                      placeholder="Élément inclus…"
                                      className="flex-1 leading-snug text-xs sm:text-sm text-[#37322D]"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onPatchFormula?.(formula.id, idx, {
                                          contents: rawContents.filter((_, i) => i !== cIdx),
                                        })
                                      }
                                      className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer shrink-0"
                                      title="Supprimer cette ligne"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <span className="leading-snug">{item}</span>
                                )}
                              </li>
                            ))}
                          </ul>
                          {isDirectEditing && (
                            <button
                              type="button"
                              onClick={() =>
                                onPatchFormula?.(formula.id, idx, {
                                  contents: [...rawContents, 'Nouvel élément inclus'],
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-dashed border-[#D6CEC2] text-[11px] font-semibold text-[#21463A] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Ajouter un élément</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {(formula.billingMode === 'external' || !onSubscribeFormula) && (
                <div className="px-4 sm:px-5 lg:px-6 pb-4 sm:pb-6 pt-1 sm:pt-2 relative z-10">
                  {isDirectEditing ? (
                    <div
                      className={`w-full py-2.5 sm:py-3 px-4 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 ${
                        isCrimsonCard
                          ? 'bg-[#B82E3D] text-white shadow-2xs'
                          : 'bg-[#21463A] text-white shadow-2xs'
                      }`}
                    >
                      <DirectText
                        value={formula.ctaLabel || ''}
                        editing
                        onChange={(val) => onPatchFormula?.(formula.id, idx, { ctaLabel: val })}
                        as="span"
                        placeholder="Je m’abonne"
                        inputClassName="!text-white !bg-white/15 !border-white/50 text-center"
                        className="text-xs sm:text-sm font-semibold text-white"
                      />
                    </div>
                  ) : (
                    <a
                      href={formula.ctaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`w-full py-2.5 sm:py-3 px-4 rounded-full text-xs sm:text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 ${
                        isCrimsonCard
                          ? 'bg-[#B82E3D] hover:bg-[#9C2331] text-white shadow-2xs'
                          : 'bg-[#21463A] hover:bg-[#19362C] text-white shadow-2xs'
                      }`}
                    >
                      <span>{formula.ctaLabel || 'Découvrir'}</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              )}
              </div>
            </article>
          );
        })}
      </div>

      {/* POPUP MODAL FOR MONTHLY CONTENT IMAGE */}
      {popupFormulaImage && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1B18]/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in cursor-pointer"
          onClick={() => setPopupFormulaImage(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative w-full max-w-2xl bg-[#FFFDF9] border-2 border-[#DFB34C] rounded-3xl shadow-2xl overflow-hidden cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#FAF4EC] border-b border-[#E5DDD0] flex items-center justify-between gap-3">
              <div className="min-w-0">
                {popupFormulaImage.badge && (
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#B82E3D]">
                    {popupFormulaImage.badge}
                  </p>
                )}
                <h3 className="font-editorial text-base sm:text-lg md:text-xl font-bold text-[#21463A] leading-snug flex items-center gap-2 mt-0.5">
                  <Sparkles className="w-4 h-4 text-[#B82E3D] shrink-0" />
                  <span className="break-words">Contenu du mois · {popupFormulaImage.name}</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPopupFormulaImage(null)}
                className="w-9 h-9 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#21463A] hover:text-[#B82E3D] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label="Fermer l'aperçu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 bg-white flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={popupFormulaImage.imageUrl}
                alt={`Contenu du mois - ${popupFormulaImage.name}`}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[68vh] w-auto h-auto object-contain rounded-2xl shadow-sm"
              />
            </div>
          </div>
        </div>
      )}

      <ThumbnailCropModal
        isOpen={Boolean(cropTarget)}
        imageUrl={cropTarget?.imageUrl || ''}
        title={cropTarget ? `Formule · ${cropTarget.name}` : 'Recadrer'}
        aspectClassName="aspect-[16/10]"
        aspectLabel="Cadre 16:10 de la formule Mail Club"
        initialCrop={cropTarget?.initialCrop}
        defaultFallbackPosition={{ x: 50, y: 22 }}
        onClose={() => setCropTarget(null)}
        onSave={async (nextCrop) => {
          if (!cropTarget || !onUpdateFormulaCrop) return;
          await onUpdateFormulaCrop(
            cropTarget.formulaId,
            cropTarget.formulaIndex,
            nextCrop
          );
        }}
      />
    </>
  );
};
