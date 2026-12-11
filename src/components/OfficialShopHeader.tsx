import React, { useState } from 'react';
import { Search, ShoppingCart, ChevronDown, Menu, X } from 'lucide-react';
import { MAIN_HOME_URL, GAMES_SUBDOMAIN_HOSTS, ShopTabRoute } from '../utils/appRouter';
import { ThemeBrandLogo } from './ThemeBrandLogo';

export interface OfficialShopHeaderProps {
  currentUserEmail?: string | null;
  isSubscriber?: boolean;
  onOpenMailClub?: () => void;
  onOpenGames?: () => void;
  onOpenPostOffice?: () => void;
  onOpenAdvent?: () => void;
  onOpenHome?: () => void;
  onOpenContact?: () => void;
  onOpenShop?: (tab?: ShopTabRoute) => void;
  onOpenBlog?: () => void;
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

const SHOP_TAB_HASH: Record<ShopTabRoute, string> = {
  all: '#boutique',
  flash: '#ventes-flash',
  collections_actuelles: '#boutique/collections-actuelles',
  anciennes_collections: '#boutique/anciennes-collections',
  hors_collections: '#boutique/hors-collections',
  cart: '#panier',
  checkout: '#commande',
  account: '#mon-compte',
  newsletter_unsub: '#newsletter-unsub',
  bv: '#bv',
  product: '#boutique',
};

export const OfficialShopHeader: React.FC<OfficialShopHeaderProps> = ({
  currentUserEmail,
  isSubscriber,
  onOpenMailClub,
  onOpenHome,
  onOpenContact,
  onOpenShop,
  onOpenBlog,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileBoutiqueOpen, setMobileBoutiqueOpen] = useState(false);
  const isMemberConnected = Boolean(currentUserEmail) || Boolean(isSubscriber);
  const bannerText = getMonthlyGazetteBannerText();

  const handleGoShop = (
    e: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>,
    tab: ShopTabRoute = 'all'
  ) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    setMobileBoutiqueOpen(false);
    if (onOpenShop) {
      onOpenShop(tab);
    } else if (typeof (window as any).__onOpenShop === 'function') {
      (window as any).__onOpenShop(tab);
    } else {
      window.location.hash = SHOP_TAB_HASH[tab] || '#boutique';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoMailClub = () => {
    setMobileMenuOpen(false);
    if (onOpenMailClub) {
      onOpenMailClub();
    } else if ((window as any).__onOpenMailClub) {
      (window as any).__onOpenMailClub();
    } else {
      window.location.hash = '#mailclub';
    }
  };

  const handleGoContact = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    if (onOpenContact) {
      onOpenContact();
    } else if ((window as any).__onOpenContact) {
      (window as any).__onOpenContact();
    } else {
      window.location.hash = '#contact';
    }
  };

  const handleGoBlog = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    if (onOpenBlog) {
      onOpenBlog();
    } else if (typeof (window as any).__onOpenBlog === 'function') {
      (window as any).__onOpenBlog();
    } else {
      window.location.hash = '#blog';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoHome = (e: React.MouseEvent<HTMLAnchorElement>) => {
    setMobileMenuOpen(false);
    const host =
      typeof window !== 'undefined'
        ? (window.location.hostname || '').toLowerCase().trim()
        : '';

    if (host === 'stickyandkawaii.eu') {
      e.preventDefault();
      if (
        window.location.pathname !== '/' ||
        window.location.hash ||
        window.location.search
      ) {
        window.history.pushState(null, '', '/');
      }
      if (onOpenHome) {
        onOpenHome();
      } else if ((window as any).__onOpenHome) {
        (window as any).__onOpenHome();
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (GAMES_SUBDOMAIN_HOSTS.has(host) || host === 'www.stickyandkawaii.eu') {
      // Navigate directly to https://stickyandkawaii.eu/
      return;
    }

    // Local dev / preview hosts: keep navigation inside preview SPA
    e.preventDefault();
    if (window.location.pathname !== '/accueil' || window.location.hash) {
      window.history.pushState(null, '', '/accueil');
    }
    if (onOpenHome) {
      onOpenHome();
    } else if ((window as any).__onOpenHome) {
      (window as any).__onOpenHome();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="w-full bg-white border-b border-[#D4E0DC] font-sans shrink-0 z-40 select-none">
      {/* 1. TOP ANNOUNCEMENT BANNER (Non-connected visitors only) */}
      {!isMemberConnected && (
        <a
          href="https://www.patreon.com/c/Stickyandkawaii62"
          target="_blank"
          rel="noopener noreferrer"
          className="block w-full bg-[#21463A] hover:bg-[#1A382E] text-[#FAF6EE] py-2 px-4 text-center text-xs sm:text-sm font-medium tracking-wide transition-colors cursor-pointer border-b border-[#C99A3B]/35"
        >
          {bannerText}
        </a>
      )}

      {/* 2. MAIN HEADER BAR (CENTERED LOGO & RIGHT ACTION ICONS) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-12 pt-3 pb-2 sm:pt-7 sm:pb-3 flex items-center justify-between relative">
        
        {/* MOBILE MENU TOGGLE / LEFT SPACER */}
        <div className="flex items-center w-20 sm:w-32">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-1.5 text-[#21463A] hover:text-[#B82E3D] rounded-lg hover:bg-[#EEF6F3] transition-colors cursor-pointer"
            aria-label="Menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* CENTER MASCOT LOGO */}
        <a
          href={MAIN_HOME_URL}
          onClick={handleGoHome}
          className="flex flex-col items-center group transition-transform hover:scale-105 my-0.5 sm:my-1 relative"
          title="Sticky & Kawaii"
        >
          <ThemeBrandLogo className="h-20 sm:h-36 lg:h-40 w-auto object-contain transition-transform duration-200 group-hover:scale-105" />
        </a>

        {/* RIGHT ICONS (SEARCH & SHOPPING CART) */}
        <div className="flex items-center justify-end gap-4 sm:gap-6 w-20 sm:w-32 text-[#21463A]">
          <a
            href="#boutique"
            onClick={(e) => handleGoShop(e, 'all')}
            className="p-1 hover:text-[#B82E3D] transition-colors cursor-pointer"
            title="Rechercher dans la boutique"
          >
            <Search className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.5} />
          </a>
          <a
            href="#panier"
            onClick={(e) => handleGoShop(e, 'cart')}
            className="p-1 hover:text-[#B82E3D] transition-colors relative cursor-pointer"
            title="Mon Panier"
          >
            <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.5} />
          </a>
        </div>
      </div>

      <nav className="hidden md:flex items-center justify-center gap-4 lg:gap-8 px-4 pb-5 pt-2 font-menu-jost text-[12px] lg:text-[14px] font-bold tracking-wider text-[#21463A]">
        <a
          href={MAIN_HOME_URL}
          onClick={handleGoHome}
          className="hover:text-[#B82E3D] transition-colors py-1 whitespace-nowrap"
        >
          ACCUEIL
        </a>

        {/* BOUTIQUE WITH SUBMENU */}
        <div className="relative group">
          <a
            href="#boutique"
            onClick={(e) => handleGoShop(e, 'all')}
            className="flex items-center gap-1 hover:text-[#B82E3D] transition-colors py-1 cursor-pointer"
          >
            <span>BOUTIQUE</span>
            <ChevronDown className="w-4 h-4 text-[#3A6B5C] group-hover:text-[#B82E3D] transition-transform duration-200 group-hover:rotate-180" />
          </a>
          {/* BOUTIQUE DROPDOWN */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 hidden group-hover:block bg-white border border-[#D4E0DC] rounded-xl shadow-xl py-2 px-2 w-64 z-50 animate-fade-in font-menu-jost">
            <a
              href="#boutique"
              onClick={(e) => handleGoShop(e, 'all')}
              className="block py-2 px-3 hover:bg-[#EEF6F3] hover:text-[#21463A] rounded-lg text-[14px] font-bold text-[#37433E] transition-colors cursor-pointer"
            >
              Tous les produits
            </a>
            <a
              href="#boutique/collections-actuelles"
              onClick={(e) => handleGoShop(e, 'collections_actuelles')}
              className="block py-2 px-3 hover:bg-[#EEF6F3] hover:text-[#21463A] rounded-lg text-[14px] font-bold text-[#37433E] transition-colors cursor-pointer"
            >
              Collections actuelles
            </a>
            <a
              href="#boutique/anciennes-collections"
              onClick={(e) => handleGoShop(e, 'anciennes_collections')}
              className="block py-2 px-3 hover:bg-[#EEF6F3] hover:text-[#21463A] rounded-lg text-[14px] font-bold text-[#37433E] transition-colors cursor-pointer"
            >
              Anciennes collections
            </a>
            <a
              href="#boutique/hors-collections"
              onClick={(e) => handleGoShop(e, 'hors_collections')}
              className="block py-2 px-3 hover:bg-[#EEF6F3] hover:text-[#21463A] rounded-lg text-[14px] font-bold text-[#37433E] transition-colors cursor-pointer"
            >
              Hors collections
            </a>
          </div>
        </div>

        {/* LE MAIL CLUB DIRECT LINK */}
        <button
          type="button"
          onClick={handleGoMailClub}
          className="hover:text-[#B82E3D] transition-colors font-bold whitespace-nowrap cursor-pointer bg-transparent py-1"
        >
          LE MAIL CLUB
        </button>

        <a
          href="#blog"
          onClick={handleGoBlog}
          className="hover:text-[#B82E3D] transition-colors py-1 whitespace-nowrap cursor-pointer"
        >
          BLOG
        </a>

        <a
          href="#contact"
          onClick={handleGoContact}
          className="hover:text-[#B82E3D] transition-colors py-1 whitespace-nowrap"
        >
          ME CONTACTER
        </a>
      </nav>

      {/* 4. MOBILE DROPDOWN MENU */}
      {mobileMenuOpen && (
        <nav className="md:hidden bg-[#F3F8F6] border-t border-[#D4E0DC] p-4 space-y-2 animate-fade-in font-menu-jost text-[15px] font-bold text-[#1E3A30]">
          <a
            href={MAIN_HOME_URL}
            onClick={handleGoHome}
            className="block py-2 px-3 rounded-lg hover:bg-white text-[#21463A]"
          >
            ACCUEIL
          </a>
          <a
            href="#boutique/collections-actuelles"
            onClick={(e) => handleGoShop(e, 'collections_actuelles')}
            className="block py-2 px-3 rounded-lg hover:bg-white text-[#B82E3D]"
          >
            NOUVEAUTÉS
          </a>
          
          {/* MOBILE BOUTIQUE ACCORDION / LINKS */}
          <div className="rounded-lg bg-white/80 border border-[#D4E0DC] p-2 space-y-1">
            <div className="flex items-center justify-between px-2 py-1">
              <a
                href="#boutique"
                onClick={(e) => handleGoShop(e, 'all')}
                className="text-[#1E3A30] font-extrabold"
              >
                BOUTIQUE
              </a>
              <button
                type="button"
                onClick={() => setMobileBoutiqueOpen(!mobileBoutiqueOpen)}
                className="p-1 text-[#3A6B5C] hover:text-[#B82E3D] cursor-pointer"
                aria-label="Afficher les collections"
              >
                <ChevronDown className={`w-4 h-4 transition-transform ${mobileBoutiqueOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>
            {mobileBoutiqueOpen && (
              <div className="pl-3 pt-1 space-y-1 border-l border-[#CBE0D8] ml-2">
                <a
                  href="#boutique"
                  onClick={(e) => handleGoShop(e, 'all')}
                  className="block py-1.5 px-2 text-[14px] font-semibold text-[#37433E] hover:text-[#B82E3D]"
                >
                  • Tous les produits
                </a>
                <a
                  href="#boutique/collections-actuelles"
                  onClick={(e) => handleGoShop(e, 'collections_actuelles')}
                  className="block py-1.5 px-2 text-[14px] font-semibold text-[#37433E] hover:text-[#B82E3D]"
                >
                  • Collections actuelles
                </a>
                <a
                  href="#boutique/anciennes-collections"
                  onClick={(e) => handleGoShop(e, 'anciennes_collections')}
                  className="block py-1.5 px-2 text-[14px] font-semibold text-[#37433E] hover:text-[#B82E3D]"
                >
                  • Anciennes collections
                </a>
                <a
                  href="#boutique/hors-collections"
                  onClick={(e) => handleGoShop(e, 'hors_collections')}
                  className="block py-1.5 px-2 text-[14px] font-semibold text-[#37433E] hover:text-[#B82E3D]"
                >
                  • Hors collections
                </a>
              </div>
            )}
          </div>

          {/* MOBILE LE MAIL CLUB DIRECT LINK */}
          <button
            type="button"
            onClick={handleGoMailClub}
            className="w-full text-left block py-2 px-3 rounded-lg hover:bg-white text-[#21463A] font-extrabold cursor-pointer"
          >
            LE MAIL CLUB
          </button>

          <a
            href="#blog"
            onClick={handleGoBlog}
            className="block py-2 px-3 rounded-lg hover:bg-white text-[#1E3A30]"
          >
            BLOG
          </a>
          <a
            href="#contact"
            onClick={handleGoContact}
            className="block py-2 px-3 rounded-lg hover:bg-white text-[#1E3A30]"
          >
            ME CONTACTER
          </a>
        </nav>
      )}
    </header>
  );
};
