import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  LogOut,
  Mail,
  Package,
  ShieldCheck,
  ShoppingCart,
  User,
  Zap,
} from 'lucide-react';
import {
  ShopAnalyticsDailyDoc,
  ShopCartItem,
  ShopCartRecord,
  ShopCartStage,
  ShopCollectionCategory,
  ShopCustomerAddress,
  ShopCustomerProfile,
  ShopFlashSale,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopProduct,
  ShopReminderLog,
  ShopStoreSettings,
} from '../../types';
import { auth, firebaseSignOut } from '../../firebase';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { ShopTabRoute } from '../../utils/appRouter';
import { shopAnalytics } from '../../utils/shopAnalytics';
import { getApplicableFlashSalesForProduct } from '../../utils/shopPricing';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
import { ShopCatalogFilter, ShopCatalogView } from './ShopCatalogView';
import { ShopCartAndCheckout } from './ShopCartAndCheckout';
import { ShopAdminBV, ShopBVTab } from './ShopAdminBV';
import { ShopCustomerAccount, ShopNewsletterPublicBox } from './ShopCustomerAccount';
import { ShopConsentBanner } from './ShopConsentBanner';

export interface ShopPortalProps {
  products: ShopProduct[];
  settings: ShopStoreSettings;
  orders: ShopOrder[];
  cart: ShopCartItem[];
  flashSales?: ShopFlashSale[];
  customers?: ShopCustomerProfile[];
  currentCustomerProfile?: ShopCustomerProfile | null;
  carts?: ShopCartRecord[];
  newsletterSubs?: ShopNewsletterSubscriber[];
  reminderLogs?: ShopReminderLog[];
  analyticsDaily?: ShopAnalyticsDailyDoc[];
  activeTab: ShopTabRoute;
  selectedProductSlug: string | null;
  recoveredFromReminderId?: string;
  recoveredPromoCode?: string;
  recoveryBannerMsg?: string | null;
  currentUserEmail: string;
  currentUserUid?: string;
  isSubscriber: boolean;
  isFirebaseAuthed: boolean;
  isWinterTheme?: boolean;
  onChangeTab: (tab: ShopTabRoute, productSlug?: string | null) => void;
  onAddToCart: (productId: string, variantId?: string, quantity?: number) => void;
  onUpdateCartQty: (productId: string, variantId: string | undefined, quantity: number) => void;
  onRemoveFromCart: (productId: string, variantId: string | undefined) => void;
  onOrderConfirmed: (order: ShopOrder) => Promise<void> | void;
  onSaveProduct: (product: ShopProduct) => Promise<void> | void;
  onBulkImportProducts: (items: ShopProduct[]) => Promise<void> | void;
  onDeleteProduct: (productId: string) => Promise<void> | void;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  onUpdateOrder: (orderId: string, updates: Partial<ShopOrder>) => Promise<void> | void;
  onDeleteOrder?: (orderId: string) => Promise<void> | void;
  onSaveFlashSale?: (sale: ShopFlashSale) => Promise<void> | void;
  onDeleteFlashSale?: (saleId: string) => Promise<void> | void;
  onSaveCustomerProfile?: (profile: ShopCustomerProfile) => Promise<void> | void;
  onSaveCustomerNotes?: (email: string, notes: string) => Promise<void> | void;
  onUpdateNewsletter?: (params: {
    email: string;
    firstName?: string;
    lastName?: string;
    subscribed: boolean;
    source: ShopNewsletterSubscriber['source'];
    unsubReason?: string;
  }) => Promise<void> | void;
  onToggleSubscriberStatus?: (
    sub: ShopNewsletterSubscriber,
    subscribed: boolean
  ) => Promise<void> | void;
  onCartStageChange?: (
    stage: ShopCartStage,
    meta?: {
      customer?: Partial<ShopCustomerAddress>;
      promoCode?: string;
      reminderConsent?: boolean;
      errorReason?: string;
    }
  ) => void;
  onSendManualReminder?: (params: {
    cart: ShopCartRecord;
    subject: string;
    bodyHtml: string;
    attachedPromoCode?: string;
    testOnlyToEmail?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onRunAutoRemindersNow?: () => Promise<{
    sent: number;
    skipped: number;
    failed: number;
    note?: string;
  }>;
  onSwitchToHome: () => void;
  onSwitchToMailClub: () => void;
  onSwitchToPostOffice: () => void;
  onSwitchToGames: () => void;
  onSwitchToAdvent?: () => void;
  onSwitchToContact: () => void;
  onAdminAccess?: () => void;
}

export const ShopPortal: React.FC<ShopPortalProps> = ({
  products,
  settings,
  orders,
  cart,
  flashSales = [],
  customers = [],
  currentCustomerProfile = null,
  carts = [],
  newsletterSubs = [],
  reminderLogs = [],
  analyticsDaily = [],
  activeTab,
  selectedProductSlug,
  recoveredFromReminderId,
  recoveredPromoCode,
  recoveryBannerMsg,
  currentUserEmail,
  currentUserUid,
  isSubscriber,
  isFirebaseAuthed,
  isWinterTheme = false,
  onChangeTab,
  onAddToCart,
  onUpdateCartQty,
  onRemoveFromCart,
  onOrderConfirmed,
  onSaveProduct,
  onBulkImportProducts,
  onDeleteProduct,
  onSaveSettings,
  onUpdateOrder,
  onDeleteOrder,
  onSaveFlashSale,
  onDeleteFlashSale,
  onSaveCustomerProfile,
  onSaveCustomerNotes,
  onUpdateNewsletter,
  onToggleSubscriberStatus,
  onCartStageChange,
  onSendManualReminder,
  onRunAutoRemindersNow,
  onSwitchToHome,
  onSwitchToMailClub,
  onSwitchToPostOffice,
  onSwitchToGames,
  onSwitchToAdvent,
  onSwitchToContact,
  onAdminAccess,
}) => {
  const isAdmin = isAdminEmail(currentUserEmail);
  const [bvInitialTab, setBvInitialTab] = useState<ShopBVTab>('stats');
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [cookieModalTick, setCookieModalTick] = useState(0);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Newsletter unsubscribe view state
  const [unsubEmailInput, setUnsubEmailInput] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      const sp = new URLSearchParams(window.location.search);
      return sp.get('email') || '';
    } catch {
      return '';
    }
  });
  const [unsubReason, setUnsubReason] = useState('');
  const [unsubDone, setUnsubDone] = useState(false);

  // Close account dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Register Footer cookie preferences hook
  useEffect(() => {
    if (typeof window === 'undefined') return;
    (window as any).__onOpenCookiePreferences = () => {
      setCookieModalTick((n) => n + 1);
    };
    return () => {
      delete (window as any).__onOpenCookiePreferences;
    };
  }, []);

  // Sync admin status & analytics page tracking
  useEffect(() => {
    shopAnalytics.setCurrentUserEmail(currentUserEmail);
  }, [currentUserEmail]);

  useEffect(() => {
    const pageKey =
      activeTab === 'product' && selectedProductSlug
        ? `produit_${selectedProductSlug}`
        : `boutique_${activeTab}`;
    shopAnalytics.trackPageView(pageKey, activeTab);
  }, [activeTab, selectedProductSlug]);

  useEffect(() => {
    const handleUnload = () => {
      shopAnalytics.trackSessionExit();
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, []);

  const cartItemsCount = useMemo(
    () => cart.reduce((sum, item) => sum + Math.max(0, item.quantity || 0), 0),
    [cart]
  );

  // Match product by slug, ID, OR previousSlugs (canonical redirect support)
  const { selectedProduct, redirectedFromSlug } = useMemo(() => {
    if (activeTab !== 'product' || !selectedProductSlug) {
      return { selectedProduct: null, redirectedFromSlug: null };
    }
    const direct =
      products.find(
        (p) => p.slug === selectedProductSlug || p.id === selectedProductSlug
      ) || null;
    if (direct) {
      return { selectedProduct: direct, redirectedFromSlug: null };
    }
    const byOldSlug =
      products.find(
        (p) =>
          Array.isArray(p.previousSlugs) &&
          p.previousSlugs.includes(selectedProductSlug)
      ) || null;
    if (byOldSlug) {
      return { selectedProduct: byOldSlug, redirectedFromSlug: selectedProductSlug };
    }
    return { selectedProduct: null, redirectedFromSlug: null };
  }, [activeTab, selectedProductSlug, products]);

  const hiddenCategories = useMemo<ShopCollectionCategory[]>(
    () => (Array.isArray(settings.hiddenCategories) ? settings.hiddenCategories : []),
    [settings.hiddenCategories]
  );

  const handleToggleCategoryVisibility = (cat: ShopCollectionCategory) => {
    if (!isAdmin) return;
    const isCurrentlyHidden = hiddenCategories.includes(cat);
    const nextHidden = isCurrentlyHidden
      ? hiddenCategories.filter((c) => c !== cat)
      : [...hiddenCategories, cat];
    onSaveSettings({
      ...settings,
      hiddenCategories: nextHidden,
    });
  };

  // If a non-admin navigates to #bv or a hidden category, redirect cleanly to catalog
  useEffect(() => {
    if (activeTab === 'bv' && !isAdmin) {
      onChangeTab('all', null);
      return;
    }
    if (
      !isAdmin &&
      (activeTab === 'collections_actuelles' ||
        activeTab === 'anciennes_collections' ||
        activeTab === 'hors_collections') &&
      hiddenCategories.includes(activeTab)
    ) {
      onChangeTab('all', null);
    }
  }, [activeTab, isAdmin, hiddenCategories, onChangeTab]);

  // Count active flash sales on visible categories
  const activeFlashSaleProductsCount = useMemo(() => {
    const now = Date.now();
    let count = 0;
    products.forEach((p) => {
      if (p.status !== 'active') return;
      if (hiddenCategories.includes(p.category)) return;
      if (getApplicableFlashSalesForProduct(p, flashSales, now).length > 0) {
        count += 1;
      }
    });
    return count;
  }, [flashSales, products, hiddenCategories]);

  const openBVTab = (subTab: ShopBVTab = 'stats') => {
    setBvInitialTab(subTab);
    setAccountMenuOpen(false);
    onChangeTab('bv', null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const catalogFilter: ShopCatalogFilter =
    activeTab === 'flash' ||
    activeTab === 'collections_actuelles' ||
    activeTab === 'anciennes_collections' ||
    activeTab === 'hors_collections'
      ? activeTab
      : 'all';

  const currentNewsletterSub = useMemo(() => {
    const clean = currentUserEmail.trim().toLowerCase();
    if (!clean) return null;
    return (
      newsletterSubs.find((s) => s.email.trim().toLowerCase() === clean) || null
    );
  }, [newsletterSubs, currentUserEmail]);

  const handleLogoutShop = async () => {
    setAccountMenuOpen(false);
    try {
      await firebaseSignOut(auth);
    } catch (e) {}
  };

  const handleAddToCartWithTrack = (
    productId: string,
    variantId?: string,
    quantity: number = 1
  ) => {
    shopAnalytics.trackAddToCart(productId);
    onAddToCart(productId, variantId, quantity);
  };

  return (
    <div
      className={`min-h-screen font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip ${
        isWinterTheme
          ? 'bg-gradient-to-b from-[#EDF4F8] via-[#FAF6F4] to-[#F6EFE9]'
          : 'bg-[#F5EEFE]'
      }`}
    >
      <OfficialShopHeader
        currentUserEmail={currentUserEmail}
        isSubscriber={isSubscriber}
        onOpenHome={onSwitchToHome}
        onOpenMailClub={onSwitchToMailClub}
        onOpenGames={onSwitchToGames}
        onOpenPostOffice={onSwitchToPostOffice}
        onOpenAdvent={onSwitchToAdvent}
        onOpenContact={onSwitchToContact}
      />

      {/* BOUTIQUE & ADMIN SUB-MENU BAR */}
      <div className="bg-[#FAF7F2] border-b border-[#E5DDD0] sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <nav
            className="flex flex-wrap items-center gap-1.5 sm:gap-2"
            aria-label="Navigation boutique"
          >
            {(
              [
                { id: 'all', label: 'Tous les produits' },
                ...(activeFlashSaleProductsCount > 0 || activeTab === 'flash'
                  ? [{ id: 'flash' as ShopTabRoute, label: 'Ventes Flash' }]
                  : []),
                ...(!hiddenCategories.includes('collections_actuelles')
                  ? [{ id: 'collections_actuelles' as ShopTabRoute, label: 'Collections actuelles' }]
                  : []),
                ...(!hiddenCategories.includes('anciennes_collections')
                  ? [{ id: 'anciennes_collections' as ShopTabRoute, label: 'Anciennes collections' }]
                  : []),
                ...(!hiddenCategories.includes('hors_collections')
                  ? [{ id: 'hors_collections' as ShopTabRoute, label: 'Hors collections' }]
                  : []),
              ] as { id: ShopTabRoute; label: string }[]
            ).map((navItem) => {
              const isCurrent =
                activeTab === navItem.id ||
                (activeTab === 'product' && selectedProduct?.category === navItem.id);
              return (
                <button
                  key={navItem.id}
                  type="button"
                  onClick={() => onChangeTab(navItem.id, null)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1 ${
                    isCurrent
                      ? 'bg-[#C83E4D] text-white'
                      : 'text-[#5C534A] hover:text-[#1E1B18] hover:bg-white'
                  }`}
                >
                  {navItem.id === 'flash' && <Zap className="w-3 h-3" />}
                  <span>{navItem.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onSwitchToContact}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#5C534A] hover:text-[#1E1B18] hover:bg-white transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5 text-[#C83E4D]" />
              <span>Contact</span>
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onChangeTab('cart', null)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums ${
                activeTab === 'cart' || activeTab === 'checkout'
                  ? 'bg-[#C83E4D] text-white border-[#C83E4D]'
                  : 'bg-white text-[#1E1B18] border-[#D6CEC2] hover:border-[#C83E4D]'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Panier ({cartItemsCount})</span>
            </button>

            {/* MON COMPTE BUTTON / DROPDOWN WITH ADMIN-ONLY BV ACCESS */}
            <div className="relative" ref={menuRef}>
              {currentUserEmail ? (
                <>
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((o) => !o)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                      activeTab === 'account' || activeTab === 'bv'
                        ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                        : 'bg-white text-[#1E1B18] border-[#D6CEC2] hover:border-[#1E1B18]'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Mon Compte</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        accountMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {accountMenuOpen && (
                    <div className="absolute right-0 mt-2 w-60 bg-white border border-[#E5DDD0] rounded-2xl shadow-xl py-2 px-1.5 z-50 space-y-1 text-left">
                      <div className="px-3 py-1.5 border-b border-[#E5DDD0] mb-1">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#8E8478]">
                          Connecté(e)
                        </span>
                        <span className="block text-xs font-semibold text-[#1E1B18] truncate">
                          {currentUserEmail}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onChangeTab('account', null);
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-semibold text-[#1E1B18] hover:bg-[#FAF7F2] rounded-xl cursor-pointer flex items-center gap-2"
                      >
                        <Package className="w-3.5 h-3.5 text-[#C83E4D]" />
                        <span>Mon compte &amp; Mes commandes</span>
                      </button>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => openBVTab('stats')}
                          className="w-full text-left px-3 py-2 text-xs font-bold text-[#532989] bg-purple-50 hover:bg-purple-100 rounded-xl cursor-pointer flex items-center gap-2"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-[#532989]" />
                          <span>Bureau de Vente (BV)</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleLogoutShop}
                        className="w-full text-left px-3 py-2 text-xs font-bold text-[#C83E4D] hover:bg-rose-50 rounded-xl cursor-pointer flex items-center gap-2"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Se déconnecter</span>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onChangeTab('account', null)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                    activeTab === 'account'
                      ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                      : 'bg-white text-[#1E1B18] border-[#D6CEC2] hover:border-[#1E1B18]'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Mon Compte</span>
                </button>
              )}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => openBVTab('stats')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'bv'
                    ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                    : 'bg-white text-[#532989] border-[#D6CEC2] hover:border-[#532989]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Bureau Admin (BV)</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* CART RECOVERY NOTICE BANNER */}
      {recoveryBannerMsg && (activeTab === 'cart' || activeTab === 'checkout') && (
        <div className="max-w-5xl mx-auto w-full px-4 sm:px-8 pt-5">
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-[#21463A] font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{recoveryBannerMsg}</span>
          </div>
        </div>
      )}

      {/* MAIN SHOP CONTENT */}
      <main className="flex-1 w-full">
        {activeTab === 'bv' && isAdmin ? (
          <ShopAdminBV
            products={products}
            orders={orders}
            settings={settings}
            flashSales={flashSales}
            customers={customers}
            carts={carts}
            newsletterSubs={newsletterSubs}
            reminderLogs={reminderLogs}
            analyticsDaily={analyticsDaily}
            adminEmail={currentUserEmail}
            isFirebaseAuthed={isFirebaseAuthed}
            initialTab={bvInitialTab}
            onSaveProduct={onSaveProduct}
            onBulkImportProducts={onBulkImportProducts}
            onDeleteProduct={onDeleteProduct}
            onSaveSettings={onSaveSettings}
            onUpdateOrder={onUpdateOrder}
            onDeleteOrder={onDeleteOrder}
            onSaveFlashSale={onSaveFlashSale}
            onDeleteFlashSale={onDeleteFlashSale}
            onSaveCustomerNotes={onSaveCustomerNotes}
            onToggleSubscriberStatus={onToggleSubscriberStatus}
            onSendManualReminder={onSendManualReminder}
            onRunAutoRemindersNow={onRunAutoRemindersNow}
            onBackToShop={() => onChangeTab('all', null)}
          />
        ) : activeTab === 'account' ? (
          <ShopCustomerAccount
            currentUserEmail={currentUserEmail}
            currentUserUid={currentUserUid}
            customerProfile={currentCustomerProfile}
            newsletterSub={currentNewsletterSub}
            orders={orders}
            cartCount={cartItemsCount}
            currency={settings.currency || 'EUR'}
            onSaveCustomerProfile={onSaveCustomerProfile || (async () => {})}
            onUpdateNewsletter={onUpdateNewsletter || (async () => {})}
            onOpenBV={isAdmin ? () => openBVTab('stats') : undefined}
            onOpenCart={() => onChangeTab('cart', null)}
            onBackToShop={() => onChangeTab('all', null)}
          />
        ) : activeTab === 'newsletter_unsub' ? (
          <div className="max-w-lg mx-auto px-4 py-14">
            <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-6 sm:p-8 shadow-2xs space-y-5 text-center">
              <Mail className="w-10 h-10 text-[#C83E4D] mx-auto" />
              <h1 className="font-editorial text-2xl font-bold text-[#6E3B63]">
                Désinscription de la newsletter &amp; des relances
              </h1>
              {unsubDone ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-[#21463A] font-semibold space-y-2">
                  <p>
                    Votre demande de désinscription a bien été enregistrée pour{' '}
                    <strong>{unsubEmailInput}</strong>.
                  </p>
                  <p>Vous ne recevrez plus nos lettres créatives ni nos e-mails de rappel.</p>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!unsubEmailInput.trim() || !onUpdateNewsletter) return;
                    await onUpdateNewsletter({
                      email: unsubEmailInput.trim().toLowerCase(),
                      subscribed: false,
                      source: 'unsubscribe_link',
                      unsubReason: unsubReason.trim() || undefined,
                    });
                    setUnsubDone(true);
                  }}
                  className="space-y-3 text-left"
                >
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">
                      Adresse e-mail à désinscrire *
                    </span>
                    <input
                      type="email"
                      required
                      value={unsubEmailInput}
                      onChange={(e) => setUnsubEmailInput(e.target.value)}
                      placeholder="votre@email.fr"
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">
                      Raison (optionnel)
                    </span>
                    <input
                      type="text"
                      value={unsubReason}
                      onChange={(e) => setUnsubReason(e.target.value)}
                      placeholder="Trop d'e-mails, changement d'adresse..."
                      className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                    />
                  </label>
                  <button
                    type="submit"
                    className="w-full py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-full cursor-pointer"
                  >
                    Confirmer la désinscription
                  </button>
                </form>
              )}
              <button
                type="button"
                onClick={() => onChangeTab('all', null)}
                className="text-xs font-semibold text-[#5C534A] hover:text-[#1E1B18] underline cursor-pointer"
              >
                Retourner à la boutique
              </button>
            </div>
          </div>
        ) : activeTab === 'cart' || activeTab === 'checkout' ? (
          <ShopCartAndCheckout
            mode={activeTab}
            cart={cart}
            products={products}
            flashSales={flashSales}
            settings={settings}
            prefillEmail={currentUserEmail}
            customerProfile={currentCustomerProfile}
            customerUid={currentUserUid}
            recoveredFromReminderId={recoveredFromReminderId}
            recoveredPromoCode={recoveredPromoCode}
            isAdmin={isAdmin}
            onUpdateQty={onUpdateCartQty}
            onRemoveItem={onRemoveFromCart}
            onProceedToCheckout={() => onChangeTab('checkout', null)}
            onBackToCart={() => onChangeTab('cart', null)}
            onContinueShopping={() => onChangeTab('all', null)}
            onOrderConfirmed={onOrderConfirmed}
            onStageChange={onCartStageChange}
            onSelectProduct={(prod) => onChangeTab('product', prod.slug || prod.id)}
            onOpenBV={(t) => openBVTab(t || 'orders')}
          />
        ) : (
          <div className="space-y-8 pb-8">
            <ShopCatalogView
              products={products}
              flashSales={flashSales}
              activeFilter={catalogFilter}
              selectedProduct={selectedProduct}
              redirectedFromSlug={redirectedFromSlug}
              currency={settings.currency || 'EUR'}
              isAdmin={isAdmin}
              isWinterTheme={isWinterTheme}
              hiddenCategories={hiddenCategories}
              onToggleCategoryVisibility={handleToggleCategoryVisibility}
              onChangeFilter={(filter) => onChangeTab(filter, null)}
              onSelectProduct={(prod) =>
                onChangeTab(prod ? 'product' : catalogFilter, prod ? prod.slug || prod.id : null)
              }
              onAddToCart={handleAddToCartWithTrack}
              onOpenBV={(t) => openBVTab(t || 'products')}
              onOpenCart={() => onChangeTab('cart', null)}
              onTrackProductView={(pid, cat) => shopAnalytics.trackProductView(pid, cat)}
              onTrackProductClick={(pid) => shopAnalytics.trackProductClick(pid)}
              onTrackSearch={(q, count) => shopAnalytics.trackSearch(q, count)}
            />

            {onUpdateNewsletter && (
              <div className="max-w-4xl mx-auto px-4 sm:px-8 lg:px-10">
                <ShopNewsletterPublicBox onSubscribe={onUpdateNewsletter} />
              </div>
            )}
          </div>
        )}
      </main>

      <Footer onAdminClick={onAdminAccess} />
      <ScrollToTopButton />

      <ShopConsentBanner
        externalOpenSettingsToken={cookieModalTick}
        onConsentChanged={() => {
          const pageKey =
            activeTab === 'product' && selectedProductSlug
              ? `produit_${selectedProductSlug}`
              : `boutique_${activeTab}`;
          shopAnalytics.trackPageView(pageKey, activeTab);
        }}
      />
    </div>
  );
};
