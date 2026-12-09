import React, { useEffect, useState } from 'react';
import { Mail, Gamepad2, Sparkles, ChevronRight, CheckCircle2 } from 'lucide-react';
import { MailClubPageSettings } from '../../types';
import { DEFAULT_MAIL_CLUB_SETTINGS } from '../../data/defaultMailClubSettings';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
import {
  CHRISTMAS_PAGE_BG,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';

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

  return (
    <div className={`min-h-screen ${CHRISTMAS_PAGE_BG} font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip`}>
      <OfficialShopHeader
        currentUserEmail={currentUserEmail}
        isSubscriber={isSubscriber}
        onOpenMailClub={() => {
          window.location.hash = '#mailclub';
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenGames={onSwitchToGames}
        onOpenPostOffice={onSwitchToPostOffice}
        onOpenAdvent={onSwitchToAdvent}
      />

      {/* Navigation Sub-Header */}
      <div className="bg-white/95 border-b border-[#D4E0DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <span className="font-editorial text-base sm:text-lg font-semibold text-[#21463A]">
            Le Mail Club
          </span>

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
              href="https://jeux.stickyandkawaii.eu/"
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
                {settings.heroSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#formules"
                className="px-6 py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors inline-flex items-center gap-2 shadow-xs"
              >
                <span>Découvrir les formules</span>
                <ChevronRight className="w-4 h-4" />
              </a>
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
                <span>Pourquoi rejoindre le Mail Club ?</span>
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {settings.formulas.map((formula, idx) => (
              <div
                key={formula.id || idx}
                className={`bg-white border-2 rounded-3xl p-6 sm:p-8 flex flex-col justify-between space-y-6 shadow-md transition-all relative ${
                  formula.highlighted
                    ? 'border-[#C83E4D] ring-4 ring-[#C83E4D]/10'
                    : 'border-[#E5DDD0]'
                }`}
              >
                {formula.highlighted && (
                  <span className="absolute -top-3.5 left-8 bg-[#C83E4D] text-white text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full shadow-xs">
                    Recommandé 🐌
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

                  <div className="flex items-baseline gap-2 pt-2">
                    <span className="text-3xl font-black text-[#1E1B18] font-postal-mono">
                      {formula.priceLabel}
                    </span>
                    {formula.billingNote && (
                      <span className="text-xs text-[#6E655B] font-medium">
                        {formula.billingNote}
                      </span>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                    {formula.description}
                  </p>

                  <div className="space-y-2 pt-2 border-t border-[#E5DDD0]">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#37322D]">
                      Inclus dans cette formule :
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
                  <a
                    href={formula.ctaUrl || 'https://www.patreon.com/c/Stickyandkawaii62'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3.5 px-4 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs sm:text-sm font-bold rounded-xl text-center shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{formula.ctaLabel}</span>
                    <ChevronRight className="w-4 h-4" />
                  </a>
                </div>
              </div>
            ))}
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
              href="https://jeux.stickyandkawaii.eu/"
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
    </div>
  );
};
