import React, { useState } from 'react';
import { Search, ShoppingCart, ChevronDown, Menu, X, ExternalLink } from 'lucide-react';

export const OfficialShopHeader: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="w-full bg-white border-b border-stone-200/80 font-sans shrink-0 z-40 select-none shadow-2xs">
      {/* 1. TOP ANNOUNCEMENT BANNER */}
      <a
        href="https://www.patreon.com/c/Stickyandkawaii62"
        target="_blank"
        rel="noopener noreferrer"
        className="block w-full bg-[#F6ECE4] hover:bg-[#F0E2D6] text-[#4A3B32] py-2 px-4 text-center text-xs sm:text-sm font-normal tracking-wide transition-colors cursor-pointer border-b border-[#EBDCD0]"
      >
        Abonnez-vous pour la gazette de Septembre jusqu'au 30-09
      </a>

      {/* 2. MAIN HEADER (MASCOT & ACTIONS) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-4 pb-2 flex items-center justify-between relative">
        
        {/* MOBILE MENU TOGGLE */}
        <div className="flex md:hidden items-center">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-stone-700 hover:text-[#5B2E91] rounded-lg hover:bg-stone-100 transition-colors"
            aria-label="Menu"
          >
            {mobileMenuOpen ? <X className="w-7 h-7" /> : <Menu className="w-7 h-7" />}
          </button>
        </div>

        {/* DESKTOP LEFT BALANCER */}
        <div className="hidden md:flex items-center w-28"></div>

        {/* CENTER MASCOT LOGO (LARGER SCALE) */}
        <a
          href="https://stickyandkawaii.eu"
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center group transition-transform hover:scale-105"
          title="Sticky & Kawaii - Boutique Officielle"
        >
          <div className="relative flex items-center justify-center">
            <img
              src="/assets/logo.png"
              alt="Sticky & Kawaii Logo"
              className="h-24 sm:h-28 lg:h-32 w-auto object-contain drop-shadow-xs transition-transform duration-200 group-hover:scale-105"
              onError={(e) => {
                (e.target as HTMLImageElement).src = 'https://cdn.sumup.store/shops/69969730/settings/th640/cc69a316-d1e5-49d5-b951-f9b6dca6f52c.png';
              }}
            />
          </div>
        </a>

        {/* RIGHT ICONS (SEARCH & CART) */}
        <div className="flex items-center gap-5 text-stone-800">
          <a
            href="https://stickyandkawaii.eu/produits"
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 hover:text-[#5B2E91] transition-colors"
            title="Rechercher sur la boutique"
          >
            <Search className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={1.5} />
          </a>
          <a
            href="https://stickyandkawaii.eu/panier"
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 hover:text-[#5B2E91] transition-colors relative"
            title="Mon Panier"
          >
            <ShoppingCart className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={1.5} />
          </a>
        </div>
      </div>

      {/* 3. DESKTOP NAVIGATION BAR (LARGER TYPOGRAPHY & GENEROUS GAPS) */}
      <nav className="hidden md:flex items-center justify-center gap-8 lg:gap-12 py-3 sm:py-4 text-sm sm:text-[15px] lg:text-base font-semibold tracking-wider text-[#4A3B32]">
        <a
          href="https://stickyandkawaii.eu"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#4C2882] border-b-2 border-[#4C2882] pb-1 hover:text-[#6E3BB5] transition-colors"
        >
          ACCUEIL
        </a>

        <a
          href="https://stickyandkawaii.eu/produits?sortField=createdAt&sortDirection=desc&category=&page=1"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-[#4C2882] transition-colors"
        >
          NOUVEAUTES
        </a>

        <div className="relative group">
          <a
            href="https://stickyandkawaii.eu/produits"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 hover:text-[#4C2882] transition-colors py-1"
          >
            <span>BOUTIQUE</span>
            <ChevronDown className="w-4 h-4 text-stone-600 group-hover:text-[#4C2882] transition-transform duration-200 group-hover:rotate-180" />
          </a>
          {/* DROPDOWN MENU */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 hidden group-hover:block bg-white border border-stone-200 rounded-xl shadow-xl py-2 px-3 w-48 z-50 animate-fade-in">
            <a
              href="https://stickyandkawaii.eu/produits"
              target="_blank"
              rel="noopener noreferrer"
              className="block py-2 px-3 hover:bg-stone-50 rounded-lg text-sm text-stone-700 font-semibold"
            >
              Tous les produits
            </a>
            <a
              href="https://stickyandkawaii.eu/produits?sortField=createdAt&sortDirection=desc&category=&page=1"
              target="_blank"
              rel="noopener noreferrer"
              className="block py-2 px-3 hover:bg-stone-50 rounded-lg text-sm text-stone-700 font-semibold"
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
            className="flex items-center gap-1.5 hover:text-[#4C2882] transition-colors py-1"
          >
            <span>THE SNAIL'S GAZETTE</span>
            <ChevronDown className="w-4 h-4 text-stone-600 group-hover:text-[#4C2882] transition-transform duration-200 group-hover:rotate-180" />
          </a>
          {/* DROPDOWN MENU */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 hidden group-hover:block bg-white border border-stone-200 rounded-xl shadow-xl py-2 px-3 w-56 z-50 animate-fade-in">
            <a
              href="https://www.patreon.com/c/Stickyandkawaii62"
              target="_blank"
              rel="noopener noreferrer"
              className="block py-2 px-3 hover:bg-stone-50 rounded-lg text-sm text-stone-700 font-semibold"
            >
              S'abonner sur Patreon 🐌
            </a>
            <a
              href="https://jeux.stickyandkawaii.eu"
              className="block py-2 px-3 hover:bg-rose-50 text-rose-600 rounded-lg text-sm font-bold"
            >
              Salon des Jeux en ligne 🎮
            </a>
          </div>
        </div>

        <a
          href="https://stickyandkawaii.eu/contact"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-[#4C2882] transition-colors"
        >
          ME CONTACTER
        </a>
      </nav>

      {/* 4. MOBILE DROPDOWN MENU */}
      {mobileMenuOpen && (
        <nav className="md:hidden bg-[#FFFBFB] border-t border-stone-200 p-5 space-y-3.5 animate-fade-in text-base font-bold text-stone-800">
          <a
            href="https://stickyandkawaii.eu"
            target="_blank"
            rel="noopener noreferrer"
            className="block py-2.5 px-3 rounded-lg hover:bg-stone-100 text-[#4C2882]"
          >
            ACCUEIL
          </a>
          <a
            href="https://stickyandkawaii.eu/produits?sortField=createdAt&sortDirection=desc&category=&page=1"
            target="_blank"
            rel="noopener noreferrer"
            className="block py-2.5 px-3 rounded-lg hover:bg-stone-100"
          >
            NOUVEAUTES
          </a>
          <a
            href="https://stickyandkawaii.eu/produits"
            target="_blank"
            rel="noopener noreferrer"
            className="block py-2.5 px-3 rounded-lg hover:bg-stone-100"
          >
            PRODUITS / BOUTIQUE
          </a>
          <a
            href="https://www.patreon.com/c/Stickyandkawaii62"
            target="_blank"
            rel="noopener noreferrer"
            className="block py-2.5 px-3 rounded-lg hover:bg-stone-100 text-rose-600 flex items-center justify-between"
          >
            <span>THE SNAIL'S GAZETTE</span>
            <ExternalLink className="w-5 h-5" />
          </a>
          <a
            href="https://stickyandkawaii.eu/contact"
            target="_blank"
            rel="noopener noreferrer"
            className="block py-2.5 px-3 rounded-lg hover:bg-stone-100"
          >
            ME CONTACTER
          </a>
          <div className="pt-3 border-t border-stone-200 flex gap-2">
            <a
              href="https://stickyandkawaii.eu/panier"
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-3 px-4 bg-stone-100 rounded-xl text-center text-sm font-bold text-stone-700 flex items-center justify-center gap-2"
            >
              <ShoppingCart className="w-5 h-5" />
              <span>Voir mon panier</span>
            </a>
          </div>
        </nav>
      )}
    </header>
  );
};
