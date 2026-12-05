import React, { useState } from 'react';
import { Search, ShoppingCart, ChevronDown, Menu, X, ExternalLink } from 'lucide-react';

export interface OfficialShopHeaderProps {
  currentUserEmail?: string | null;
  isSubscriber?: boolean;
}

export function getMonthlyGazetteBannerText(date: Date = new Date()): string {
  const monthIndex = date.getMonth(); // 0 to 11
  const year = date.getFullYear();

  const monthPrefixes = [
    'de Janvier',
    'de Février',
    'de Mars',
    "d'Avril",
    'de Mai',
    'de Juin',
    'de Juillet',
    "d'Août",
    'de Septembre',
    "d'Octobre",
    'de Novembre',
    'de Décembre',
  ];

  const nextMonthIndex = (monthIndex + 1) % 12;
  const monthNum = String(monthIndex + 1).padStart(2, '0');
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const lastDayStr = String(lastDay).padStart(2, '0');

  return `Abonne-toi au Club ${monthPrefixes[nextMonthIndex]} jusqu'au ${lastDayStr}-${monthNum}`;
}

export const OfficialShopHeader: React.FC<OfficialShopHeaderProps> = ({ currentUserEmail, isSubscriber }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileBoutiqueOpen, setMobileBoutiqueOpen] = useState(false);
  const [mobileGazetteOpen, setMobileGazetteOpen] = useState(false);
  const isMemberConnected = Boolean(currentUserEmail) || Boolean(isSubscriber);
  const bannerText = getMonthlyGazetteBannerText();

  return (
    <header className="w-full bg-white border-b border-stone-200/80 font-sans shrink-0 z-40 select-none">
      {/* 1. TOP ANNOUNCEMENT BANNER (Non-connected visitors only) */}
      {!isMemberConnected && (
        <a
          href="https://www.patreon.com/c/Stickyandkawaii62"
          target="_blank"
          rel="noopener noreferrer"
          className="block w-full bg-[#F7ECE3] text-[#4A3B32] py-2 px-4 text-center text-xs sm:text-sm font-normal tracking-wide transition-colors cursor-pointer"
        >
          {bannerText}
        </a>
      )}

      {/* 2. MAIN HEADER BAR (CENTERED LOGO & RIGHT ACTION ICONS) */}
      <div className="max-w-7xl mx-auto px-6 sm:px-12 pt-8 pb-4 flex items-center justify-between relative">
        
        {/* MOBILE MENU TOGGLE / LEFT SPACER */}
        <div className="flex items-center w-20 sm:w-32">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-1.5 text-stone-700 hover:text-[#5B2E91] rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
            aria-label="Menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* CENTER MASCOT LOGO */}
        <a
          href="https://stickyandkawaii.eu"
          className="flex flex-col items-center group transition-transform hover:scale-105 my-1"
          title="Sticky & Kawaii"
        >
          <img
            src="/assets/logo.png"
            alt="Sticky & Kawaii Logo"
            className="h-24 sm:h-28 lg:h-32 w-auto object-contain transition-transform duration-200 group-hover:scale-105"
          />
        </a>

        {/* RIGHT ICONS (SEARCH & SHOPPING CART) */}
        <div className="flex items-center justify-end gap-4 sm:gap-6 w-20 sm:w-32 text-stone-800">
          <a
            href="https://stickyandkawaii.eu/produits"
            className="p-1 hover:text-[#5B2E91] transition-colors"
            title="Rechercher"
          >
            <Search className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.5} />
          </a>
          <a
            href="https://stickyandkawaii.eu/panier"
            className="p-1 hover:text-[#5B2E91] transition-colors relative"
            title="Mon Panier"
          >
            <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.5} />
          </a>
        </div>
      </div>

      <nav className="hidden md:flex items-center justify-center gap-5 lg:gap-9 pb-6 pt-3 text-xs lg:text-sm font-bold tracking-wider text-[#3D2E39]">
        <a
          href="https://stickyandkawaii.eu"
          className="hover:text-[#4C2882] transition-colors py-1 whitespace-nowrap"
        >
          ACCUEIL
        </a>

        <a
          href="https://jeux.stickyandkawaii.eu/#avent"
          className="hover:text-[#BE185D] text-[#BE185D] transition-colors py-1 whitespace-nowrap"
        >
          CALENDRIER DE L'AVENT
        </a>

        {/* BOUTIQUE WITH SUBMENU */}
        <div className="relative group">
          <a
            href="https://stickyandkawaii.eu/produits"
            className="flex items-center gap-1 hover:text-[#4C2882] transition-colors py-1"
          >
            <span>BOUTIQUE</span>
            <ChevronDown className="w-3.5 h-3.5 text-stone-600 group-hover:text-[#4C2882] transition-transform duration-200 group-hover:rotate-180" />
          </a>
          {/* BOUTIQUE DROPDOWN */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 hidden group-hover:block bg-white border border-stone-200 rounded-xl shadow-xl py-2 px-2 w-56 z-50 animate-fade-in">
            <a
              href="https://stickyandkawaii.eu/produits"
              className="block py-2 px-3 hover:bg-purple-50 hover:text-[#4C2882] rounded-lg text-xs font-bold text-stone-700 transition-colors"
            >
              Tous les produits
            </a>
            <a
              href="https://stickyandkawaii.eu/cat%C3%A9gorie/hors-collections"
              className="block py-2 px-3 hover:bg-purple-50 hover:text-[#4C2882] rounded-lg text-xs font-bold text-stone-700 transition-colors"
            >
              Hors collections
            </a>
            <a
              href="https://stickyandkawaii.eu/cat%C3%A9gorie/ancienne-collection"
              className="block py-2 px-3 hover:bg-purple-50 hover:text-[#4C2882] rounded-lg text-xs font-bold text-stone-700 transition-colors"
            >
              Anciennes collections
            </a>
          </div>
        </div>

        {/* LE MAIL CLUB WITH SUBMENU */}
        <div className="relative group">
          <button
            type="button"
            onClick={() => {
              if ((window as any).__onOpenMailClub) {
                (window as any).__onOpenMailClub();
              } else {
                window.location.hash = '#mailclub';
              }
            }}
            className="flex items-center gap-1 text-[#4C2882] border-b-2 border-[#4C2882] pb-1 hover:text-[#6E3BB5] transition-colors font-bold whitespace-nowrap cursor-pointer bg-transparent"
          >
            <span>LE MAIL CLUB</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#4C2882] transition-transform duration-200 group-hover:rotate-180" />
          </button>
          {/* LE MAIL CLUB DROPDOWN */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 hidden group-hover:block bg-white border border-stone-200 rounded-xl shadow-xl py-2 px-2 w-64 z-50 animate-fade-in text-left">
            <button
              type="button"
              onClick={() => {
                if ((window as any).__onOpenMailClub) {
                  (window as any).__onOpenMailClub();
                } else {
                  window.location.hash = '#mailclub';
                }
              }}
              className="w-full text-left block py-2 px-3 hover:bg-purple-50 hover:text-[#4C2882] rounded-lg text-xs font-bold text-stone-800 transition-colors cursor-pointer"
            >
              💌 Présentation & Formules Mail Club
            </button>
            <button
              type="button"
              onClick={() => {
                if ((window as any).__onOpenGames) {
                  (window as any).__onOpenGames();
                } else {
                  window.location.hash = '';
                }
              }}
              className="w-full text-left block py-2 px-3 hover:bg-rose-50 text-rose-600 rounded-lg text-xs font-bold transition-colors cursor-pointer"
            >
              🎮 Salon des Jeux en ligne
            </button>
            <button
              type="button"
              onClick={() => {
                if ((window as any).__onOpenPostOffice) {
                  (window as any).__onOpenPostOffice();
                } else {
                  window.location.hash = '#poste';
                }
              }}
              className="w-full text-left block py-2 px-3 hover:bg-amber-50 text-[#9B2335] rounded-lg text-xs font-bold transition-colors cursor-pointer"
            >
              📬 Bureau de Poste Virtuel
            </button>
          </div>
        </div>

        <a
          href="https://blog.stickyandkawaii.eu"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-[#4C2882] transition-colors py-1 whitespace-nowrap"
        >
          BLOG
        </a>

        <a
          href="https://stickyandkawaii.eu/contact"
          className="hover:text-[#4C2882] transition-colors py-1 whitespace-nowrap"
        >
          ME CONTACTER
        </a>
      </nav>

      {/* 4. MOBILE DROPDOWN MENU */}
      {mobileMenuOpen && (
        <nav className="md:hidden bg-[#FAF6F0] border-t border-stone-200 p-4 space-y-2 animate-fade-in text-sm font-bold text-stone-800">
          <a
            href="https://stickyandkawaii.eu"
            className="block py-2 px-3 rounded-lg hover:bg-white text-[#4C2882]"
          >
            ACCUEIL
          </a>
          <a
            href="https://stickyandkawaii.eu/cat%C3%A9gorie/nouveautes"
            className="block py-2 px-3 rounded-lg hover:bg-white text-stone-800"
          >
            NOUVEAUTES
          </a>
          
          {/* MOBILE BOUTIQUE ACCORDION / LINKS */}
          <div className="rounded-lg bg-stone-100/70 p-2 space-y-1">
            <div className="flex items-center justify-between px-2 py-1">
              <a
                href="https://stickyandkawaii.eu/produits"
                className="text-stone-900 font-extrabold"
              >
                BOUTIQUE
              </a>
              <button
                type="button"
                onClick={() => setMobileBoutiqueOpen(!mobileBoutiqueOpen)}
                className="p-1 text-stone-500 hover:text-stone-900"
              >
                <ChevronDown className={`w-4 h-4 transition-transform ${mobileBoutiqueOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>
            {mobileBoutiqueOpen && (
              <div className="pl-3 pt-1 space-y-1 border-l-2 border-stone-300 ml-2">
                <a
                  href="https://stickyandkawaii.eu/produits"
                  className="block py-1.5 px-2 text-xs font-semibold text-stone-700 hover:text-[#4C2882]"
                >
                  • Tous les produits
                </a>
                <a
                  href="https://stickyandkawaii.eu/cat%C3%A9gorie/hors-collections"
                  className="block py-1.5 px-2 text-xs font-semibold text-stone-700 hover:text-[#4C2882]"
                >
                  • Hors collections
                </a>
                <a
                  href="https://stickyandkawaii.eu/cat%C3%A9gorie/ancienne-collection"
                  className="block py-1.5 px-2 text-xs font-semibold text-stone-700 hover:text-[#4C2882]"
                >
                  • Anciennes collections
                </a>
              </div>
            )}
          </div>

          {/* MOBILE MAIL CLUB ACCORDION / LINKS */}
          <div className="rounded-lg bg-stone-100/70 p-2 space-y-1">
            <div className="flex items-center justify-between px-2 py-1">
              <a
                href="https://www.patreon.com/c/Stickyandkawaii62"
                target="_blank"
                rel="noopener noreferrer"
                className="text-rose-600 font-extrabold flex items-center gap-1.5"
              >
                <span>MAIL CLUB</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setMobileGazetteOpen(!mobileGazetteOpen)}
                className="p-1 text-stone-500 hover:text-stone-900"
              >
                <ChevronDown className={`w-4 h-4 transition-transform ${mobileGazetteOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>
            {mobileGazetteOpen && (
              <div className="pl-3 pt-1 space-y-1 border-l-2 border-rose-300 ml-2">
                <a
                  href="https://www.patreon.com/c/Stickyandkawaii62"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block py-1.5 px-2 text-xs font-semibold text-stone-700 hover:text-rose-600"
                >
                  • S'abonner sur Patreon 🐌
                </a>
                <a
                  href="https://jeux.stickyandkawaii.eu/"
                  className="block py-1.5 px-2 text-xs font-semibold text-rose-600 font-bold"
                >
                  • Salon des Jeux en ligne 🎮
                </a>
                <a
                  href="https://jeux.stickyandkawaii.eu/#poste"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-1.5 px-2 text-xs font-semibold text-[#9B2335] font-bold"
                >
                  • Bureau de Poste Virtuel 📬
                </a>
              </div>
            )}
          </div>

          <a
            href="https://jeux.stickyandkawaii.eu/#avent"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2.5 px-3 rounded-xl bg-[#FFF0F6] hover:bg-[#FFE4EF] text-[#BE185D] border border-[#F9A8D4] font-bold"
          >
            CALENDRIER DE L’AVENT 🎄
          </a>

          <a
            href="https://blog.stickyandkawaii.eu"
            target="_blank"
            rel="noopener noreferrer"
            className="block py-2 px-3 rounded-lg hover:bg-white text-stone-800"
          >
            BLOG
          </a>
          <a
            href="https://stickyandkawaii.eu/contact"
            className="block py-2 px-3 rounded-lg hover:bg-white text-stone-800"
          >
            ME CONTACTER
          </a>
        </nav>
      )}
    </header>
  );
};
