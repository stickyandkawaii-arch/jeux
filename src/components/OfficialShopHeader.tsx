import React, { useState } from 'react';
import { Search, ShoppingCart, ChevronDown, Menu, X, ExternalLink } from 'lucide-react';

export interface OfficialShopHeaderProps {
  currentUserEmail?: string | null;
  isSubscriber?: boolean;
}

export const OfficialShopHeader: React.FC<OfficialShopHeaderProps> = ({ currentUserEmail, isSubscriber }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isMemberConnected = Boolean(currentUserEmail) || Boolean(isSubscriber);

  return (
    <header className="w-full bg-white border-b border-stone-200/80 font-sans shrink-0 z-40 select-none">
      {/* 1. TOP ANNOUNCEMENT BANNER */}
      {isMemberConnected ? (
        <div className="block w-full bg-[#F7ECE3] text-[#4A3B32] py-2 px-4 text-center text-sm sm:text-base font-semibold tracking-wide">
          ✨ Bienvenue dans ton espace Club des Mousquetaires 🐌
        </div>
      ) : (
        <a
          href="https://www.patreon.com/c/Stickyandkawaii62"
          target="_blank"
          rel="noopener noreferrer"
          className="block w-full bg-[#F7ECE3] text-[#4A3B32] py-2 px-4 text-center text-xs sm:text-sm font-normal tracking-wide transition-colors cursor-pointer"
        >
          Abonne-toi pour la gazette de Septembre jusqu'au 30-09
        </a>
      )}

      {/* 2. MAIN HEADER BAR (CENTERED LOGO & RIGHT ACTION ICONS) */}
      <div className="max-w-7xl mx-auto px-6 sm:px-12 pt-8 pb-4 flex items-center justify-between relative">
        
        {/* MOBILE MENU TOGGLE / LEFT SPACER */}
        <div className="flex items-center w-20 sm:w-32">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-1.5 text-stone-700 hover:text-[#5B2E91] rounded-lg hover:bg-stone-100 transition-colors"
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

      {/* DESKTOP NAVIGATION BAR */}
      <nav className="hidden md:flex items-center justify-center gap-8 lg:gap-12 pb-6 pt-3 text-sm sm:text-base font-bold tracking-wider text-[#3D2E39]">
        <a
          href="https://stickyandkawaii.eu"
          className="text-[#4C2882] border-b-2 border-[#4C2882] pb-1 hover:text-[#6E3BB5] transition-colors font-bold"
        >
          ACCUEIL
        </a>

        <a
          href="https://stickyandkawaii.eu/produits?sortField=createdAt&sortDirection=desc&category=&page=1"
          className="hover:text-[#4C2882] transition-colors py-1"
        >
          NOUVEAUTES
        </a>

        <div className="relative group">
          <a
            href="https://stickyandkawaii.eu/produits"
            className="flex items-center gap-1 hover:text-[#4C2882] transition-colors py-1"
          >
            <span>BOUTIQUE</span>
            <ChevronDown className="w-3.5 h-3.5 text-stone-600 group-hover:text-[#4C2882] transition-transform duration-200 group-hover:rotate-180" />
          </a>
          {/* DROPDOWN MENU */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 hidden group-hover:block bg-white border border-stone-200 rounded-xl shadow-xl py-2 px-3 w-48 z-50 animate-fade-in">
            <a
              href="https://stickyandkawaii.eu/produits"
              className="block py-2 px-3 hover:bg-stone-50 rounded-lg text-xs text-stone-700 font-semibold"
            >
              Tous les produits
            </a>
            <a
              href="https://stickyandkawaii.eu/produits?sortField=createdAt&sortDirection=desc&category=&page=1"
              className="block py-2 px-3 hover:bg-stone-50 rounded-lg text-xs text-stone-700 font-semibold"
            >
              Nouveautés
            </a>
          </div>
        </div>

        <div className="relative group">
          <a
            href="https://www.patreon.com/c/Stickyandkawaii62"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 hover:text-[#4C2882] transition-colors py-1"
          >
            <span>THE SNAIL'S GAZETTE</span>
            <ChevronDown className="w-3.5 h-3.5 text-stone-600 group-hover:text-[#4C2882] transition-transform duration-200 group-hover:rotate-180" />
          </a>
          {/* DROPDOWN MENU */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 hidden group-hover:block bg-white border border-stone-200 rounded-xl shadow-xl py-2 px-3 w-56 z-50 animate-fade-in">
            <a
              href="https://www.patreon.com/c/Stickyandkawaii62"
              target="_blank"
              rel="noopener noreferrer"
              className="block py-2 px-3 hover:bg-stone-50 rounded-lg text-xs text-stone-700 font-semibold"
            >
              S'abonner sur Patreon 🐌
            </a>
            <a
              href="https://jeux.stickyandkawaii.eu"
              className="block py-2 px-3 hover:bg-rose-50 text-rose-600 rounded-lg text-xs font-bold"
            >
              Salon des Jeux en ligne 🎮
            </a>
          </div>
        </div>

        <a
          href="https://blog.stickyandkawaii.eu"
          className="hover:text-[#4C2882] transition-colors py-1"
        >
          BLOG
        </a>

        <a
          href="https://stickyandkawaii.eu/contact"
          className="hover:text-[#4C2882] transition-colors py-1"
        >
          ME CONTACTER
        </a>
      </nav>

      {/* 4. MOBILE DROPDOWN MENU */}
      {mobileMenuOpen && (
        <nav className="md:hidden bg-[#FAF6F0] border-t border-stone-200 p-4 space-y-3 animate-fade-in text-sm font-bold text-stone-800">
          <a
            href="https://stickyandkawaii.eu"
            className="block py-2 px-3 rounded-lg hover:bg-white text-[#4C2882]"
          >
            ACCUEIL
          </a>
          <a
            href="https://stickyandkawaii.eu/produits?sortField=createdAt&sortDirection=desc&category=&page=1"
            className="block py-2 px-3 rounded-lg hover:bg-white"
          >
            NOUVEAUTES
          </a>
          <a
            href="https://stickyandkawaii.eu/produits"
            className="block py-2 px-3 rounded-lg hover:bg-white"
          >
            BOUTIQUE
          </a>
          <a
            href="https://www.patreon.com/c/Stickyandkawaii62"
            target="_blank"
            rel="noopener noreferrer"
            className="block py-2 px-3 rounded-lg hover:bg-white text-rose-600 flex items-center justify-between"
          >
            <span>THE SNAIL'S GAZETTE</span>
            <ExternalLink className="w-4 h-4" />
          </a>
          <a
            href="https://blog.stickyandkawaii.eu"
            className="block py-2 px-3 rounded-lg hover:bg-white"
          >
            BLOG
          </a>
          <a
            href="https://stickyandkawaii.eu/contact"
            className="block py-2 px-3 rounded-lg hover:bg-white"
          >
            ME CONTACTER
          </a>
        </nav>
      )}
    </header>
  );
};
