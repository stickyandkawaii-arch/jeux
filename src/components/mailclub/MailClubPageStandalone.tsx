import React, { useEffect, useState } from 'react';
import { Mail, Gamepad2, Sparkles, ChevronRight, CheckCircle2, Calendar } from 'lucide-react';
import {
  MailClubFormula,
  MailClubPageSettings,
  ShopSubscriptionPlanType,
} from '../../types';
import { DEFAULT_MAIL_CLUB_SETTINGS } from '../../data/defaultMailClubSettings';
import { DEFAULT_SHOP_SETTINGS, formatPriceCents } from '../../data/defaultShopSettings';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
import { MailClubSubscribeModal } from '../shop/MailClubSubscribeModal';
import { saveShopSubscription } from '../../utils/shopDataService';
import {
  buildFormulaPriceDifferenceText,
  computeMailClubDeliverySchedule,
  getDefaultFranceShippingCents,
  getEnabledMailClubPlans,
  getMailClubPlanAmountCents,
  normalizeFormulaVoyageurWording,
  resolveMailClubShipmentWeightGrams,
} from '../../utils/mailClubEdition';
import {
  CHRISTMAS_PAGE_BG,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { navigateToPath } from '../../utils/appRouter';
import { AdminBvButton } from '../common/DirectEditPrimitives';
import { refreshDynamicMailClubHeroSubtitle } from '../../utils/seasonalNotices';

interface MailClubPageStandaloneProps {
  currentUserEmail: string;
  isSubscriber: boolean;
  onSwitchToGames: () => void;
  onSwitchToPostOffice: () => void;
  onSwitchToAdvent?: () => void;
  onOpenLoginModal: () => void;
}

export const MailClubPageStandalone: React.FC<MailClubPageStandaloneProps> = ({
  currentUserEmail,
  isSubscriber,
  onSwitchToGames,
  onSwitchToPostOffice,
  onSwitchToAdvent,
  onOpenLoginModal,
}) => {
  const [settings, setSettings] = useState<MailClubPageSettings>(() => {
    try {
      const saved = localStorage.getItem('mailclub_page_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_MAIL_CLUB_SETTINGS, ...parsed };
        }
      }
    } catch (e) {}
    return DEFAULT_MAIL_CLUB_SETTINGS;
  });
  const [modalSelection, setModalSelection] = useState<{
    formula: MailClubFormula;
    planType: ShopSubscriptionPlanType;
  } | null>(null);
  const [selectedPlans, setSelectedPlans] = useState<Record<string, ShopSubscriptionPlanType>>({});

  const baseSchedule1m = computeMailClubDeliverySchedule(Date.now(), 1, settings);
  const visibleFormulas = settings.formulas.filter((f) => !f.hidden);
  const minOneTimeFrShippingCents =
    visibleFormulas.length > 0
      ? Math.min(
          ...visibleFormulas.map((formula, idx) => {
            const weightGrams = resolveMailClubShipmentWeightGrams({
              formula,
              formulaIndex: idx,
              startMonthYearKey: baseSchedule1m.startMonthYearKey,
              storeSettings: DEFAULT_SHOP_SETTINGS,
            });
            return getDefaultFranceShippingCents(DEFAULT_SHOP_SETTINGS.shippingRules, weightGrams);
          })
        )
      : getDefaultFranceShippingCents(DEFAULT_SHOP_SETTINGS.shippingRules, 0);

  return (
    <div className={`min-h-screen ${CHRISTMAS_PAGE_BG} font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip`}>
      <OfficialShopHeader
        currentUserEmail={currentUserEmail}
        isSubscriber={isSubscriber}
        onOpenMailClub={() => {
          navigateToPath('/mailclub');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenGames={onSwitchToGames}
        onOpenPostOffice={onSwitchToPostOffice}
        onOpenAdvent={onSwitchToAdvent}
      />

      {/* Navigation Sub-Header */}
      <div className="bg-white/95 border-b border-[#D4E0DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <span className="font-editorial text-base sm:text-lg font-semibold text-[#21463A]">
            Le Mail Club
          </span>

          <div className="flex items-center gap-3">
            {isAdminEmail(currentUserEmail) && <AdminBvButton />}

            <nav className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-medium text-[#5C534A]">
              <span className="text-[#B82E3D] font-semibold border-b-2 border-[#B82E3D] pb-0.5">
                Présentation & Formules
              </span>
              <button
                type="button"
                onClick={onSwitchToPostOffice}
                className="hover:text-[#1E1B18] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5 text-[#B82E3D]" />
                <span>Bureau de Poste</span>
              </button>
              <a
                href="/jeux"
                onClick={(e) => {
                  e.preventDefault();
                  onSwitchToGames();
                }}
                className="hover:text-[#1E1B18] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Gamepad2 className="w-3.5 h-3.5 text-[#21463A]" />
                <span>Salon des Jeux</span>
              </a>
            </nav>
          </div>
        </div>
      </div>

      <FestivePineGarland />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 space-y-12">
        {/* HERO SECTION */}
        <section className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-white border border-[#D4E0DC] rounded-3xl p-6 sm:p-10 shadow-sm overflow-hidden">
          <HollySprigCorner className="top-3 right-3 opacity-80" />
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              {settings.heroEyebrow && (
                <span className="text-xs font-bold uppercase tracking-wider bg-rose-50 text-[#C83E4D] px-3 py-1 rounded-full border border-rose-200">
                  {settings.heroEyebrow}
                </span>
              )}
              <h1 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#1E1B18] leading-tight">
                {settings.heroTitle}
              </h1>
              <p className="text-sm sm:text-base text-[#5C534A] leading-relaxed">
                {refreshDynamicMailClubHeroSubtitle(settings.heroSubtitle || '')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  document.getElementById('formules')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="px-6 py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors inline-flex items-center gap-2 shadow-xs cursor-pointer"
              >
                <span>Découvrir les formules</span>
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onSwitchToPostOffice}
                className="px-5 py-3 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center gap-2"
              >
                <Mail className="w-4 h-4 text-[#C83E4D]" />
                <span>Accéder au Bureau de Poste</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border-2 border-[#E5DDD0] bg-[#FAF7F2] shadow-inner aspect-[4/3]">
              <img
                src={settings.heroImageUrl || "/assets/images/hero_mail_club_1796465111020.jpg"}
                alt="Le Mail Club"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </section>

        {/* WHAT IS MAIL CLUB */}
        <section className="bg-white border border-[#E5DDD0] rounded-3xl p-6 sm:p-10 space-y-6">
          <h2 className="font-editorial text-2xl font-semibold text-[#1E1B18]">
            {settings.whatIsTitle}
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 text-sm sm:text-base text-[#5C534A] leading-relaxed space-y-4">
              <p>{settings.whatIsText}</p>
            </div>
            <div className="lg:col-span-5 bg-[#FAF7F2] rounded-2xl p-6 border border-[#E5DDD0] space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#C83E4D] flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                <span>
                  {settings.whatIsHighlightsTitle ||
                    DEFAULT_MAIL_CLUB_SETTINGS.whatIsHighlightsTitle ||
                    'Ce que tu aimes dans le courrier du mois'}
                </span>
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-sm font-medium text-[#37322D]">
                {settings.whatIsHighlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* TWO FORMULAS */}
        <section id="formules" className="space-y-8 scroll-mt-12">
          <div className="text-center space-y-2 max-w-2xl mx-auto">
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E1B18]">
              {settings.formulasTitle}
            </h2>
            {settings.formulasSubtitle && (
              <p className="text-xs sm:text-sm text-[#5C534A]">
                {settings.formulasSubtitle}
              </p>
            )}
          </div>

          <div className="bg-[#FFF8EB] border border-[#E5C98B] rounded-2xl px-4 py-3 text-xs">
            <p className="font-bold text-[#7D4B08]">
              💡 Pourquoi le tarif diffère entre Abonnement et Achat sans abonnement ?
            </p>
            <p className="text-[#5C534A] leading-snug mt-0.5">
              <strong>Avec abonnement :</strong> frais d’envoi postaux <strong>inclus</strong> dans le prix mensuel.{' '}
              <strong>Sans abonnement (1 mois) :</strong> frais d’envoi <strong>non inclus</strong> (ajoutés au paiement selon le pays, dès {formatPriceCents(minOneTimeFrShippingCents, 'EUR')} en France).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-8">
            {settings.formulas
              .filter((f) => !f.hidden)
              .map((rawFormula, idx) => {
              const formula = normalizeFormulaVoyageurWording(rawFormula);
              const fKey = formula.id || String(idx);
              const enabledPlans = getEnabledMailClubPlans(formula);
              const rawChosen = selectedPlans[fKey] || 'recurring_monthly';
              const chosenPlan: ShopSubscriptionPlanType = enabledPlans.includes(rawChosen)
                ? rawChosen
                : enabledPlans[0] || 'recurring_monthly';
              const planCents = getMailClubPlanAmountCents(formula, chosenPlan);
              const schedule = computeMailClubDeliverySchedule(
                Date.now(),
                1,
                settings
              );
              const pRec = getMailClubPlanAmountCents(formula, 'recurring_monthly');
              const p1 = getMailClubPlanAmountCents(formula, 'fixed_1_month');
              const formulaWeightGrams = resolveMailClubShipmentWeightGrams({
                formula,
                formulaIndex: idx,
                startMonthYearKey: schedule.startMonthYearKey,
                storeSettings: DEFAULT_SHOP_SETTINGS,
              });
              const unitFrShippingCents = getDefaultFranceShippingCents(
                DEFAULT_SHOP_SETTINGS.shippingRules,
                formulaWeightGrams
              );
              const diffInfo = buildFormulaPriceDifferenceText({
                formula,
                planType: chosenPlan,
                shippingCents: unitFrShippingCents,
              });

              return (
              <div
                key={fKey}
                className={`bg-white border-2 rounded-3xl p-5 sm:p-6 lg:p-8 flex flex-col justify-between space-y-6 shadow-md transition-all relative ${
                  formula.highlighted
                    ? 'border-[#C83E4D] ring-4 ring-[#C83E4D]/10'
                    : 'border-[#E5DDD0]'
                }`}
              >
                {formula.highlighted && (
                  <span className="absolute -top-3.5 left-8 bg-[#C83E4D] text-white text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full shadow-xs">
                    Recommandé 🎄
                  </span>
                )}

                <div className="space-y-4">
                  {formula.badge && (
                    <span className="inline-block text-xs font-bold uppercase tracking-wider bg-[#EEF6F3] text-[#21463A] px-3 py-1 rounded-full border border-[#CBE0D8]">
                      {formula.badge}
                    </span>
                  )}
                  <h3 className="font-editorial text-2xl font-semibold text-[#1E1B18]">
                    {formula.name}
                  </h3>

                  <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden border border-[#E5DDD0] bg-[#FAF7F2]">
                    <img
                      src={formula.imageUrl || (idx === 0 ? "/assets/images/hero_mail_club_1796465111020.jpg" : "/assets/logo.png")}
                      alt={formula.name}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  <div className="space-y-1 pt-2">
                    <span className="block text-3xl font-black text-[#1E1B18] font-postal-mono">
                      {chosenPlan === 'recurring_monthly' ? formula.priceLabel : formatPriceCents(planCents, 'EUR')}
                    </span>
                    <span
                      className={`block w-full text-xs font-bold sm:whitespace-nowrap ${
                        chosenPlan === 'recurring_monthly' ? 'text-[#21463A]' : 'text-[#9A5B13]'
                      }`}
                    >
                      {chosenPlan === 'recurring_monthly'
                        ? formula.billingNote || 'Frais d’envoi inclus · Sans engagement'
                        : `1 mois sans abo · Hors frais d’envoi (+ dès ${formatPriceCents(unitFrShippingCents, 'EUR')})`}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                    {formula.description}
                  </p>

                  {formula.billingMode !== 'external' && enabledPlans.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div
                        className={`grid ${
                          enabledPlans.length === 1
                            ? 'grid-cols-1'
                            : enabledPlans.length === 2
                            ? 'grid-cols-2'
                            : enabledPlans.includes('recurring_monthly')
                            ? 'grid-cols-[minmax(0,1.26fr)_minmax(0,0.87fr)_minmax(0,0.87fr)] sm:grid-cols-3'
                            : 'grid-cols-3'
                        } gap-1.5`}
                      >
                        {(
                          [
                            { id: 'recurring_monthly' as ShopSubscriptionPlanType, label: 'Abonnement', sub: `${formatPriceCents(pRec, 'EUR')}/mois` },
                            { id: 'fixed_1_month' as ShopSubscriptionPlanType, label: '1 mois', sub: formatPriceCents(p1, 'EUR') },
                          ]
                        )
                          .filter((opt) => enabledPlans.includes(opt.id))
                          .map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setSelectedPlans((p) => ({ ...p, [fKey]: opt.id }))}
                              className={`min-w-0 overflow-hidden px-1.5 sm:px-2 py-1.5 sm:py-2 rounded-xl border text-center cursor-pointer ${
                                chosenPlan === opt.id
                                  ? 'bg-[#B82E3D] border-[#B82E3D] text-white'
                                  : 'bg-[#FAF7F2] border-[#D6CEC2] text-[#1E1B18]'
                              }`}
                            >
                              <span className="block text-[11px] sm:text-xs font-bold whitespace-nowrap truncate">{opt.label}</span>
                              <span className={`block text-[10px] whitespace-nowrap ${chosenPlan === opt.id ? 'text-white/90' : 'text-[#5C534A]'}`}>{opt.sub}</span>
                            </button>
                          ))}
                      </div>
                      <p className="text-[11px] font-semibold text-[#21463A] inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#B82E3D]" />
                        <span>Prochain courrier (M+1) : {schedule.summaryText}</span>
                      </p>
                      {enabledPlans.length > 1 && (
                        <p className="text-[11px] text-[#5C534A] bg-amber-50/70 border border-amber-200/80 rounded-xl px-3 py-2 leading-snug">
                          <strong className="text-[#8A4F09]">
                            {chosenPlan === 'recurring_monthly' ? '✓ Port inclus : ' : '+ Frais d’envoi : '}
                          </strong>
                          {diffInfo.detail}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="space-y-2 pt-2 border-t border-[#E5DDD0]">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#37322D]">
                      {(formula.contentsLabel || '').trim() ||
                        `Inclus dans cette formule (${formula.contents.filter((c) => c.trim()).length} produit${formula.contents.filter((c) => c.trim()).length > 1 ? 's' : ''}) :`}
                    </h4>
                    <ul className="space-y-2 text-xs sm:text-sm font-medium text-[#37322D]">
                      {formula.contents.map((item, cIdx) => (
                        <li key={cIdx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#C83E4D] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4">
                  {formula.billingMode === 'external' ? (
                    <a
                      href={formula.ctaUrl || 'https://www.patreon.com/c/Stickyandkawaii62'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3.5 px-4 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs sm:text-sm font-bold rounded-xl text-center shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>{formula.ctaLabel}</span>
                      <ChevronRight className="w-4 h-4" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setModalSelection({ formula, planType: chosenPlan })}
                      className="w-full py-3.5 px-4 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs sm:text-sm font-bold rounded-xl text-center shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>
                        {chosenPlan === 'fixed_1_month'
                          ? `Commander 1 mois · ${formatPriceCents(planCents, 'EUR')}`
                          : formula.ctaLabel}
                      </span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        </section>

        {/* ACCESS SPACES */}
        <section className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-3xl p-6 sm:p-10 text-center space-y-6">
          <h2 className="font-editorial text-2xl font-semibold text-[#1E1B18]">
            {settings.spacesTitle}
          </h2>
          <p className="text-xs sm:text-sm text-[#5C534A] max-w-xl mx-auto leading-relaxed">
            {settings.spacesSubtitle}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <button
              type="button"
              onClick={onSwitchToPostOffice}
              className="px-6 py-3.5 bg-white hover:bg-stone-50 border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-semibold rounded-xl shadow-2xs transition-all cursor-pointer inline-flex items-center gap-2"
            >
              <Mail className="w-4 h-4 text-[#C83E4D]" />
              <span>Entrer au Bureau de Poste</span>
            </button>
            <a
              href="/jeux"
              onClick={(e) => {
                e.preventDefault();
                onSwitchToGames();
              }}
              className="px-6 py-3.5 bg-white hover:bg-stone-50 border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-semibold rounded-xl shadow-2xs transition-all cursor-pointer inline-flex items-center gap-2"
            >
              <Gamepad2 className="w-4 h-4 text-[#21463A]" />
              <span>Ouvrir le Salon des Jeux</span>
            </a>
          </div>
        </section>
      </main>

      <Footer />
      <ScrollToTopButton />

      {modalSelection && (
        <MailClubSubscribeModal
          formula={modalSelection.formula}
          initialPlanType={modalSelection.planType}
          mailClubSettings={settings}
          settings={DEFAULT_SHOP_SETTINGS}
          prefillEmail={currentUserEmail}
          onClose={() => setModalSelection(null)}
          onSubscriptionCreated={async (sub) => {
            await saveShopSubscription(sub);
          }}
          onNavigateToPostOffice={onSwitchToPostOffice}
          onNavigateToGames={onSwitchToGames}
        />
      )}
    </div>
  );
};
