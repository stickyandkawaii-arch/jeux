import React, { useEffect, useState } from 'react';
import {
  Search,
  ShoppingCart,
  User,
  ChevronDown,
  Menu,
  X,
  Mail,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { MAIN_HOME_URL, GAMES_SUBDOMAIN_HOSTS, ShopTabRoute, navigateToPath } from '../utils/appRouter';
import { ThemeBrandLogo } from './ThemeBrandLogo';
import { useSiteTheme } from '../utils/siteTheme';
import { resolveFaqSettings } from '../data/defaultFaqContent';
import { isAdminEmail } from '../utils/categoriesAndUrls';
import { auth } from '../firebase';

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
  onOpenShopBV?: () => void;
  onOpenBlog?: () => void;
  onOpenFaq?: () => void;
  onOpenAccount?: () => void;
  cartCount?: number;
  onOpenSlideCart?: () => void;
}

function readStoredCartCount(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = localStorage.getItem('sticky_shop_cart');
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return 0;
    return parsed.reduce((sum, item) => sum + Math.max(0, Number(item?.quantity) || 0), 0);
  } catch {
    return 0;
  }
}

export function getMonthlyGazetteBannerText(date: Date = new Date()): string {
  let monthIndex = date.getMonth(); // 0 to 11
  let year = date.getFullYear();

  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Paris',
      year: 'numeric',
      month: '2-digit',
    }).formatToParts(date);
    const yPart = parts.find((p) => p.type === 'year')?.value;
    const mPart = parts.find((p) => p.type === 'month')?.value;
    if (yPart && mPart) {
      year = Number(yPart);
      monthIndex = Number(mPart) - 1;
    }
  } catch {
    // Fallback to local browser date
  }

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

const SHOP_TAB_PATH: Record<ShopTabRoute, string> = {
  all: '/boutique',
  flash: '/boutique/ventes-flash',
  collections_actuelles: '/boutique/collections-actuelles',
  anciennes_collections: '/boutique/anciennes-collections',
  hors_collections: '/boutique/hors-collections',
  cart: '/panier',
  checkout: '/commande',
  account: '/mon-compte',
  newsletter_unsub: '/newsletter-unsub',
  bv: '/bv',
  product: '/boutique',
};

export const OfficialShopHeader: React.FC<OfficialShopHeaderProps> = ({
  currentUserEmail,
  isSubscriber,
  onOpenMailClub,
  onOpenHome,
  onOpenContact,
  onOpenShop,
  onOpenShopBV,
  onOpenBlog,
  onOpenFaq,
  onOpenAccount,
  cartCount,
  onOpenSlideCart,
}) => {
  const siteTheme = useSiteTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileBoutiqueOpen, setMobileBoutiqueOpen] = useState(false);
  const [bannerText, setBannerText] = useState(() => getMonthlyGazetteBannerText());
  const [storedCartCount, setStoredCartCount] = useState<number>(() => readStoredCartCount());
  const [faqMenuState, setFaqMenuState] = useState<{ visible: boolean; label: string }>(() => {
    const f = resolveFaqSettings();
    return { visible: Boolean(f.enabled && f.showInMenu), label: f.menuLabel || 'FAQ' };
  });

  const prefetchRoute = (route: string) => {
    try {
      (window as any).__skPrefetchRoute?.(route);
    } catch {}
  };

  const [isAdminState, setIsAdminState] = useState<boolean>(() => isAdminEmail(currentUserEmail));

  useEffect(() => {
    setIsAdminState(isAdminEmail(currentUserEmail));
  }, [currentUserEmail]);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((user) => {
      setIsAdminState(isAdminEmail(user?.email || currentUserEmail));
    });
    return () => unsub();
  }, [currentUserEmail]);

  useEffect(() => {
    const refreshBanner = () => {
      const next = getMonthlyGazetteBannerText(new Date());
      setBannerText((prev) => (prev === next ? prev : next));
    };
    const timer = window.setInterval(refreshBanner, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const syncFaqMenu = (ev?: Event) => {
      const detail = (ev as CustomEvent<{ enabled?: boolean; showInMenu?: boolean; menuLabel?: string }> | undefined)
        ?.detail;
      if (detail && typeof detail === 'object') {
        setFaqMenuState({
          visible: Boolean(detail.enabled && detail.showInMenu),
          label: (detail.menuLabel || 'FAQ').trim() || 'FAQ',
        });
      } else {
        const f = resolveFaqSettings();
        setFaqMenuState({
          visible: Boolean(f.enabled && f.showInMenu),
          label: (f.menuLabel || 'FAQ').trim() || 'FAQ',
        });
      }
    };
    syncFaqMenu();
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === 'sk_shop_faq_settings_v1') {
        syncFaqMenu();
      }
    };
    window.addEventListener('sk-faq-settings-updated', syncFaqMenu);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('sk-faq-settings-updated', syncFaqMenu);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    const syncCartCount = (ev?: Event) => {
      const detailCount = (ev as CustomEvent<{ count?: number }> | undefined)?.detail?.count;
      if (typeof detailCount === 'number' && Number.isFinite(detailCount)) {
        setStoredCartCount(Math.max(0, detailCount));
      } else {
        setStoredCartCount(readStoredCartCount());
      }
    };
    syncCartCount();
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === 'sticky_shop_cart') {
        syncCartCount();
      }
    };
    window.addEventListener('sk-cart-updated', syncCartCount);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('sk-cart-updated', syncCartCount);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const displayCartCount = typeof cartCount === 'number' ? Math.max(0, cartCount) : storedCartCount;

  const handleGoBV = (
    e?: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>
  ) => {
    if (e) e.preventDefault();
    setMobileMenuOpen(false);
    setMobileBoutiqueOpen(false);
    if (onOpenShopBV) {
      onOpenShopBV();
      return;
    }
    if (onOpenShop) {
      onOpenShop('bv');
      return;
    }
    if (typeof (window as any).__onOpenShopBV === 'function') {
      (window as any).__onOpenShopBV();
      return;
    }
    if (typeof (window as any).__onOpenShop === 'function') {
      (window as any).__onOpenShop('bv');
      return;
    }

    const host =
      typeof window !== 'undefined'
        ? (window.location.hostname || '').toLowerCase().trim()
        : '';
    if (host.startsWith('blog.') || GAMES_SUBDOMAIN_HOSTS.has(host)) {
      window.location.href = `${MAIN_HOME_URL}bv`;
      return;
    }

    navigateToPath('/bv');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoShop = (
    e: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>,
    tab: ShopTabRoute = 'all'
  ) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    setMobileBoutiqueOpen(false);
    if (tab === 'bv') {
      handleGoBV(e);
      return;
    }
    if (onOpenShop) {
      onOpenShop(tab);
    } else if (typeof (window as any).__onOpenShop === 'function') {
      (window as any).__onOpenShop(tab);
    } else {
      navigateToPath(SHOP_TAB_PATH[tab] || '/boutique');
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
      navigateToPath('/mailclub');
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
      navigateToPath('/contact');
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
      navigateToPath('/blog');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoFaq = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    if (onOpenFaq) {
      onOpenFaq();
    } else if (typeof (window as any).__onOpenFaq === 'function') {
      (window as any).__onOpenFaq();
    } else {
      navigateToPath('/faq');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoAccount = (e: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    if (onOpenAccount) {
      onOpenAccount();
    } else if (typeof (window as any).__onOpenAccount === 'function') {
      (window as any).__onOpenAccount();
    } else if (onOpenShop) {
      onOpenShop('account');
    } else {
      navigateToPath('/mon-compte');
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
      {/* 1. TOP ANNOUNCEMENT BANNER — Refined festive bar, auto-updates on the 1st of every month & opens Mail Club */}
      <a
        href="/mailclub"
        onPointerEnter={() => prefetchRoute('mailclub')}
        onFocus={() => prefetchRoute('mailclub')}
        onTouchStart={() => prefetchRoute('mailclub')}
        onClick={(e) => {
          e.preventDefault();
          handleGoMailClub();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        className={`group relative block w-full overflow-hidden py-3 sm:py-3.5 px-4 text-white transition-all cursor-pointer border-b ${
          siteTheme === 'noel'
            ? 'bg-gradient-to-r from-[#142D24] via-[#1F4A3C] to-[#142D24] hover:via-[#255747] border-[#D8B25D]/60'
            : siteTheme === 'hiver'
              ? 'bg-gradient-to-r from-[#153956] via-[#215982] to-[#153956] hover:via-[#276796] border-[#9EC8E6]/50'
              : 'bg-gradient-to-r from-[#4B2675] via-[#6B3FA0] to-[#4B2675] hover:via-[#7A4BB3] border-[#D5BFF0]/50'
        }`}
      >
        {/* Subtle festive gold shimmer hairline + decorative twinkling stars */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#F6D782]/60 to-transparent"
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 40"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-55"
        >
          <path d="M90,11 L92,17 L98,19 L92,21 L90,27 L88,21 L82,19 L88,17 Z" fill="#FBE192" opacity="0.65" />
          <path d="M220,16 L221.4,19.8 L225.2,21.2 L221.4,22.6 L220,26.4 L218.6,22.6 L214.8,21.2 L218.6,19.8 Z" fill="#FBE192" opacity="0.45" />
          <circle cx="155" cy="28" r="1.4" fill="#FFF4CF" opacity="0.55" />
          <circle cx="290" cy="11" r="1.2" fill="#FFF4CF" opacity="0.45" />
          <path d="M1110,12 L1112,18 L1118,20 L1112,22 L1110,28 L1108,22 L1102,20 L1108,18 Z" fill="#FBE192" opacity="0.65" />
          <path d="M980,15 L981.4,18.8 L985.2,20.2 L981.4,21.6 L980,25.4 L978.6,21.6 L974.8,20.2 L978.6,18.8 Z" fill="#FBE192" opacity="0.45" />
          <circle cx="1045" cy="27" r="1.4" fill="#FFF4CF" opacity="0.55" />
          <circle cx="910" cy="12" r="1.2" fill="#FFF4CF" opacity="0.45" />
        </svg>

        <div className="relative z-10 max-w-7xl mx-auto flex items-center justify-center gap-2.5 sm:gap-3 text-center text-sm sm:text-base font-semibold tracking-wide">
          <Mail className="w-4 h-4 sm:w-5 sm:h-5 text-[#FBE192] shrink-0" />
          <span className="leading-snug text-[#FFFDF8]">{bannerText}</span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-[#FBE192] pl-2.5 sm:pl-3 border-l border-white/25 shrink-0">
            <span>Découvrir</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>
        </div>
      </a>

      {/* 2. MAIN HEADER BAR (CENTERED LOGO & RIGHT ACTION ICONS) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-3 pb-2 sm:pt-7 sm:pb-3 flex items-center justify-between gap-2 relative">
        
        {/* MOBILE MENU TOGGLE / LEFT SPACER */}
        <div className="flex-1 flex items-center justify-start min-w-0">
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
          onPointerEnter={() => prefetchRoute('home')}
          onFocus={() => prefetchRoute('home')}
          onTouchStart={() => prefetchRoute('home')}
          onClick={handleGoHome}
          className="shrink-0 flex flex-col items-center group transition-transform hover:scale-105 my-0.5 sm:my-1 relative"
          title="Sticky & Kawaii"
        >
          <ThemeBrandLogo className="h-20 sm:h-36 lg:h-40 w-auto object-contain transition-transform duration-200 group-hover:scale-105" />
        </a>

        {/* RIGHT ICONS (SEARCH, ACCOUNT & SHOPPING CART) */}
        <div className="flex-1 flex items-center justify-end gap-0.5 sm:gap-5 min-w-0 text-[#21463A]">
          <a
            href="/boutique"
            onPointerEnter={() => prefetchRoute('shop')}
            onFocus={() => prefetchRoute('shop')}
            onTouchStart={() => prefetchRoute('shop')}
            onClick={(e) => handleGoShop(e, 'all')}
            className="p-1 sm:p-1.5 hover:text-[#B82E3D] transition-colors cursor-pointer"
            title="Rechercher dans la boutique"
            aria-label="Rechercher dans la boutique"
          >
            <Search className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.5} />
          </a>
          <a
            href="/mon-compte"
            onPointerEnter={() => prefetchRoute('account')}
            onFocus={() => prefetchRoute('account')}
            onTouchStart={() => prefetchRoute('account')}
            onClick={handleGoAccount}
            className="p-1 sm:p-1.5 hover:text-[#B82E3D] transition-colors cursor-pointer"
            title={currentUserEmail ? 'Mon espace client' : 'Connexion / Mon espace client'}
            aria-label="Mon espace client"
          >
            <User className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.5} />
          </a>
          <a
            href="/panier"
            onClick={(e) => {
              e.preventDefault();
              if (onOpenSlideCart) {
                onOpenSlideCart();
              } else if (typeof (window as any).__onOpenSlideCart === 'function') {
                (window as any).__onOpenSlideCart();
              } else {
                window.dispatchEvent(new CustomEvent('sk-open-slide-cart'));
              }
            }}
            className="p-1 sm:p-1.5 hover:text-[#B82E3D] transition-colors relative cursor-pointer"
            title={
              displayCartCount > 0
                ? `Mon Panier (${displayCartCount} ${displayCartCount > 1 ? 'articles' : 'article'})`
                : 'Mon Panier (vide)'
            }
            aria-label={
              displayCartCount > 0
                ? `Mon Panier, ${displayCartCount} ${displayCartCount > 1 ? 'articles' : 'article'}`
                : 'Mon Panier'
            }
          >
            <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.5} />
            {displayCartCount > 0 && (
              <span
                className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] sm:min-w-[20px] sm:h-[20px] px-1 rounded-full bg-[#B82E3D] text-white ring-2 ring-white text-[10px] sm:text-[11px] font-extrabold leading-none flex items-center justify-center tabular-nums shadow-xs pointer-events-none"
                aria-hidden="true"
              >
                {displayCartCount > 99 ? '99+' : displayCartCount}
              </span>
            )}
          </a>
        </div>
      </div>

      <nav className="hidden md:flex items-center justify-center gap-4 lg:gap-8 px-4 pb-5 pt-2 font-menu-jost text-[12px] lg:text-[14px] font-bold tracking-wider text-[#21463A]">
        <a
          href={MAIN_HOME_URL}
          onPointerEnter={() => prefetchRoute('home')}
          onFocus={() => prefetchRoute('home')}
          onTouchStart={() => prefetchRoute('home')}
          onClick={handleGoHome}
          className="hover:text-[#B82E3D] transition-colors py-1 whitespace-nowrap"
        >
          ACCUEIL
        </a>

        {/* BOUTIQUE WITH SUBMENU */}
        <div className="relative group" onPointerEnter={() => prefetchRoute('shop')}>
          <a
            href="/boutique"
            onFocus={() => prefetchRoute('shop')}
            onTouchStart={() => prefetchRoute('shop')}
            onClick={(e) => handleGoShop(e, 'all')}
            className="flex items-center gap-1 hover:text-[#B82E3D] transition-colors py-1 cursor-pointer"
          >
            <span>BOUTIQUE</span>
            <ChevronDown className="w-4 h-4 text-[#3A6B5C] group-hover:text-[#B82E3D] transition-transform duration-200 group-hover:rotate-180" />
          </a>
          {/* BOUTIQUE DROPDOWN */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 hidden group-hover:block bg-white border border-[#D4E0DC] rounded-xl shadow-xl py-2 px-2 w-64 z-50 animate-fade-in font-menu-jost">
            <a
              href="/boutique"
              onClick={(e) => handleGoShop(e, 'all')}
              className="block py-2 px-3 hover:bg-[#EEF6F3] hover:text-[#21463A] rounded-lg text-[14px] font-bold text-[#37433E] transition-colors cursor-pointer"
            >
              Tous les produits
            </a>
            <a
              href="/boutique/collections-actuelles"
              onClick={(e) => handleGoShop(e, 'collections_actuelles')}
              className="block py-2 px-3 hover:bg-[#EEF6F3] hover:text-[#21463A] rounded-lg text-[14px] font-bold text-[#37433E] transition-colors cursor-pointer"
            >
              Collections actuelles
            </a>
            <a
              href="/boutique/anciennes-collections"
              onClick={(e) => handleGoShop(e, 'anciennes_collections')}
              className="block py-2 px-3 hover:bg-[#EEF6F3] hover:text-[#21463A] rounded-lg text-[14px] font-bold text-[#37433E] transition-colors cursor-pointer"
            >
              Anciennes collections
            </a>
            <a
              href="/boutique/hors-collections"
              onClick={(e) => handleGoShop(e, 'hors_collections')}
              className="block py-2 px-3 hover:bg-[#EEF6F3] hover:text-[#21463A] rounded-lg text-[14px] font-bold text-[#37433E] transition-colors cursor-pointer"
            >
              Hors collections
            </a>
          </div>
        </div>

        {/* LE MAIL CLUB WITH VALBRUME MAP SUBMENU */}
        <div
          className="relative group"
          onPointerEnter={() => {
            prefetchRoute('mailclub');
            prefetchRoute('valbrume');
          }}
        >
          <a
            href="/mailclub"
            onFocus={() => prefetchRoute('mailclub')}
            onTouchStart={() => prefetchRoute('mailclub')}
            onClick={(e) => {
              e.preventDefault();
              handleGoMailClub();
            }}
            className="flex items-center gap-1 hover:text-[#B82E3D] transition-colors font-bold whitespace-nowrap cursor-pointer bg-transparent py-1"
          >
            <span>LE MAIL CLUB</span>
            <ChevronDown className="w-4 h-4 text-[#3A6B5C] group-hover:text-[#B82E3D] transition-transform duration-200 group-hover:rotate-180" />
          </a>
          <div className="absolute top-full left-1/2 -translate-x-1/2 hidden group-hover:block bg-white border border-[#D4E0DC] rounded-xl shadow-xl py-2 px-2 w-60 z-50 animate-fade-in font-menu-jost">
            <a
              href="/mailclub"
              onFocus={() => prefetchRoute('mailclub')}
              onClick={(e) => {
                e.preventDefault();
                handleGoMailClub();
              }}
              className="block py-2 px-3 hover:bg-[#EEF6F3] hover:text-[#21463A] rounded-lg text-[14px] font-bold text-[#37433E] transition-colors cursor-pointer"
            >
              Découvrir le Mail Club
            </a>
            <a
              href="/valbrume"
              onPointerEnter={() => prefetchRoute('valbrume')}
              onFocus={() => prefetchRoute('valbrume')}
              onTouchStart={() => prefetchRoute('valbrume')}
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                navigateToPath('/valbrume');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="block py-2 px-3 hover:bg-[#EEF6F3] hover:text-[#21463A] rounded-lg text-[14px] font-bold text-[#37433E] transition-colors cursor-pointer"
            >
              Plan de Valbrume
            </a>
          </div>
        </div>

        <a
          href="/blog"
          onPointerEnter={() => prefetchRoute('blog')}
          onFocus={() => prefetchRoute('blog')}
          onTouchStart={() => prefetchRoute('blog')}
          onClick={handleGoBlog}
          className="hover:text-[#B82E3D] transition-colors py-1 whitespace-nowrap cursor-pointer"
        >
          BLOG
        </a>

        {faqMenuState.visible && (
          <a
            href="/faq"
            onPointerEnter={() => prefetchRoute('faq')}
            onFocus={() => prefetchRoute('faq')}
            onTouchStart={() => prefetchRoute('faq')}
            onClick={handleGoFaq}
            className="hover:text-[#B82E3D] transition-colors py-1 whitespace-nowrap cursor-pointer uppercase"
          >
            {faqMenuState.label}
          </a>
        )}

        <a
          href="/contact"
          onPointerEnter={() => prefetchRoute('contact')}
          onFocus={() => prefetchRoute('contact')}
          onTouchStart={() => prefetchRoute('contact')}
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
            onTouchStart={() => prefetchRoute('home')}
            onClick={handleGoHome}
            className="block py-2 px-3 rounded-lg hover:bg-white text-[#21463A]"
          >
            ACCUEIL
          </a>
          <div className="rounded-lg bg-white/80 border border-[#D4E0DC] p-2 space-y-1">
            <div className="flex items-center justify-between px-2 py-1">
              <a
                href="/boutique"
                onTouchStart={() => prefetchRoute('shop')}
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
                  href="/boutique"
                  onClick={(e) => handleGoShop(e, 'all')}
                  className="block py-1.5 px-2 text-[14px] font-semibold text-[#37433E] hover:text-[#B82E3D]"
                >
                  • Tous les produits
                </a>
                <a
                  href="/boutique/collections-actuelles"
                  onClick={(e) => handleGoShop(e, 'collections_actuelles')}
                  className="block py-1.5 px-2 text-[14px] font-semibold text-[#37433E] hover:text-[#B82E3D]"
                >
                  • Collections actuelles
                </a>
                <a
                  href="/boutique/anciennes-collections"
                  onClick={(e) => handleGoShop(e, 'anciennes_collections')}
                  className="block py-1.5 px-2 text-[14px] font-semibold text-[#37433E] hover:text-[#B82E3D]"
                >
                  • Anciennes collections
                </a>
                <a
                  href="/boutique/hors-collections"
                  onClick={(e) => handleGoShop(e, 'hors_collections')}
                  className="block py-1.5 px-2 text-[14px] font-semibold text-[#37433E] hover:text-[#B82E3D]"
                >
                  • Hors collections
                </a>
              </div>
            )}
          </div>

          {/* MOBILE LE MAIL CLUB & PLAN DE VALBRUME LINKS */}
          <a
            href="/mailclub"
            onTouchStart={() => prefetchRoute('mailclub')}
            onClick={(e) => {
              e.preventDefault();
              handleGoMailClub();
            }}
            className="block py-2 px-3 rounded-lg hover:bg-white text-[#21463A] cursor-pointer"
          >
            LE MAIL CLUB
          </a>
          <a
            href="/valbrume"
            onTouchStart={() => prefetchRoute('valbrume')}
            onClick={(e) => {
              e.preventDefault();
              setMobileMenuOpen(false);
              navigateToPath('/valbrume');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="block py-2 px-3 rounded-lg hover:bg-white text-[#1E3A30] cursor-pointer"
          >
            PLAN DE VALBRUME
          </a>

          <a
            href="/blog"
            onTouchStart={() => prefetchRoute('blog')}
            onClick={handleGoBlog}
            className="block py-2 px-3 rounded-lg hover:bg-white text-[#1E3A30]"
          >
            BLOG
          </a>
          {faqMenuState.visible && (
            <a
              href="/faq"
              onTouchStart={() => prefetchRoute('faq')}
              onClick={handleGoFaq}
              className="block py-2 px-3 rounded-lg hover:bg-white text-[#1E3A30] uppercase"
            >
              {faqMenuState.label}
            </a>
          )}
          <a
            href="/contact"
            onTouchStart={() => prefetchRoute('contact')}
            onClick={handleGoContact}
            className="block py-2 px-3 rounded-lg hover:bg-white text-[#1E3A30]"
          >
            ME CONTACTER
          </a>

          {isAdminState && (
            <a
              href="/bv"
              onClick={handleGoBV}
              className="block py-2 px-3 rounded-lg hover:bg-white text-[#532989] font-bold flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#532989]" />
                <span>BUREAU ADMIN (BV)</span>
              </div>
              <span className="text-[10px] font-bold text-[#532989] bg-[#532989]/10 px-2 py-0.5 rounded-full">
                Admin
              </span>
            </a>
          )}

          <a
            href="/mon-compte"
            onTouchStart={() => prefetchRoute('account')}
            onClick={handleGoAccount}
            className="block py-2 px-3 rounded-lg hover:bg-white text-[#1E3A30] flex items-center justify-between border-t border-[#D4E0DC]/70 pt-3"
          >
            <span>MON ESPACE CLIENT</span>
            <User className="w-4 h-4 text-[#3A6B5C]" />
          </a>
        </nav>
      )}
    </header>
  );
};
