import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Gift,
  Heart,
  Package,
  ShieldCheck,
  ShoppingCart,
  User,
} from 'lucide-react';
import {
  MailClubPageSettings,
  ShopCartItem,
  ShopCustomerProfile,
  ShopLegalPageSlug,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopProduct,
  ShopReturnCase,
  ShopStoreSettings,
  ShopSubscription,
  ShopSupportTicket,
  ShopWishlistItem,
} from '../../types';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { ShopTabRoute } from '../../utils/appRouter';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
import { CHRISTMAS_PAGE_BG, FestivePineGarland } from '../common/ChristmasThemeDecor';
import { ShopCatalogFilter, ShopCatalogView } from './ShopCatalogView';
import { ShopCartAndCheckout } from './ShopCartAndCheckout';
import { ShopAdminBV, ShopBVTab } from './ShopAdminBV';
import { ShopNewsletterBlock } from './ShopNewsletterBlock';
import { ShopSlideCartDrawer } from './ShopSlideCartDrawer';
import { SantaWishlistModal } from './SantaWishlistModal';
import { WishlistAddedPopup, WishlistAddedPromptData } from './WishlistAddedPopup';
import { GiftCardModal } from './GiftCardModal';
import { GIFT_CARD_PRODUCT_ID, withGiftCardProduct } from '../../data/giftCardProduct';
import { ShopPromoCode } from '../../types';

export interface ShopPortalProps {
  products: ShopProduct[];
  settings: ShopStoreSettings;
  mailClubSettings?: MailClubPageSettings;
  orders: ShopOrder[];
  subscriptions?: ShopSubscription[];
  customers?: ShopCustomerProfile[];
  newsletterSubscribers?: ShopNewsletterSubscriber[];
  supportTickets?: ShopSupportTicket[];
  returnCases?: ShopReturnCase[];
  cart: ShopCartItem[];
  wishlist?: ShopWishlistItem[];
  activeTab: ShopTabRoute;
  selectedProductSlug: string | null;
  currentUserEmail: string;
  isSubscriber: boolean;
  isFirebaseAuthed: boolean;
  isWinterTheme?: boolean;
  bvOpenRequest?: { tab?: ShopBVTab; productId?: string | null; nonce: number } | null;
  onChangeTab: (tab: ShopTabRoute, productSlug?: string | null) => void;
  onAddToCart: (productId: string, variantId?: string, quantity?: number) => void;
  onUpdateCartQty: (productId: string, variantId: string | undefined, quantity: number) => void;
  onRemoveFromCart: (productId: string, variantId: string | undefined) => void;
  onToggleWishlist?: (productId: string, variantId?: string) => void;
  onAddCartToWishlist?: () => void;
  onRemoveFromWishlist?: (productId: string, variantId?: string) => void;
  onOrderConfirmed: (order: ShopOrder) => Promise<void> | void;
  onSaveProduct: (product: ShopProduct) => Promise<void> | void;
  onBulkImportProducts: (items: ShopProduct[]) => Promise<void> | void;
  onDeleteProduct: (productId: string) => Promise<void> | void;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  onUpdateOrder: (orderId: string, updates: Partial<ShopOrder>) => Promise<void> | void;
  onDeleteOrder?: (orderId: string) => Promise<void> | void;
  onSaveSubscription?: (sub: ShopSubscription) => Promise<void> | void;
  onDeleteSubscription?: (subId: string) => Promise<void> | void;
  onReloadSubscriptions?: () => Promise<void> | void;
  onSaveCustomer?: (customer: ShopCustomerProfile) => Promise<void> | void;
  onDeleteCustomerData?: (
    email: string,
    profile?: ShopCustomerProfile
  ) => Promise<{ emailSent: boolean; error?: string }>;
  onGiftCardCodesIssued?: (promoCodes: ShopPromoCode[]) => void;
  onSaveNewsletterSubscriber?: (sub: ShopNewsletterSubscriber) => Promise<void> | void;
  onSaveSupportTicket?: (ticket: ShopSupportTicket) => Promise<void> | void;
  onDeleteSupportTicket?: (ticketId: string) => Promise<void> | void;
  onSaveReturnCase?: (rc: ShopReturnCase) => Promise<void> | void;
  onOpenAccount?: () => void;
  onOpenTracking?: () => void;
  onOpenRetraction?: () => void;
  onOpenLegalPage?: (slug: ShopLegalPageSlug) => void;
  onSwitchToHome: () => void;
  onSwitchToMailClub: () => void;
  onSwitchToPostOffice: () => void;
  onSwitchToGames: () => void;
  onSwitchToAdvent?: () => void;
  onSwitchToContact: () => void;
}

export const ShopPortal: React.FC<ShopPortalProps> = ({
  products,
  settings,
  mailClubSettings,
  orders,
  subscriptions = [],
  customers = [],
  newsletterSubscribers = [],
  supportTickets = [],
  returnCases = [],
  cart,
  wishlist = [],
  activeTab,
  selectedProductSlug,
  currentUserEmail,
  isSubscriber,
  isFirebaseAuthed,
  isWinterTheme = true,
  bvOpenRequest = null,
  onChangeTab,
  onAddToCart,
  onUpdateCartQty,
  onRemoveFromCart,
  onToggleWishlist,
  onAddCartToWishlist,
  onRemoveFromWishlist,
  onOrderConfirmed,
  onSaveProduct,
  onBulkImportProducts,
  onDeleteProduct,
  onSaveSettings,
  onUpdateOrder,
  onDeleteOrder,
  onSaveSubscription,
  onDeleteSubscription,
  onReloadSubscriptions,
  onSaveCustomer,
  onDeleteCustomerData,
  onGiftCardCodesIssued,
  onSaveNewsletterSubscriber,
  onSaveSupportTicket,
  onDeleteSupportTicket,
  onSaveReturnCase,
  onOpenAccount,
  onOpenTracking,
  onOpenRetraction,
  onOpenLegalPage,
  onSwitchToHome,
  onSwitchToMailClub,
  onSwitchToPostOffice,
  onSwitchToGames,
  onSwitchToAdvent,
  onSwitchToContact,
}) => {
  const isAdmin = isAdminEmail(currentUserEmail);
  const [bvInitialTab, setBvInitialTab] = useState<ShopBVTab>(bvOpenRequest?.tab || 'orders');
  const [bvInitialProductId, setBvInitialProductId] = useState<string | null>(bvOpenRequest?.productId || null);
  const [bvNavigationKey, setBvNavigationKey] = useState<number>(bvOpenRequest?.nonce || 0);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState<boolean>(false);
  const [isSantaWishlistOpen, setIsSantaWishlistOpen] = useState<boolean>(false);
  const [isGiftCardModalOpen, setIsGiftCardModalOpen] = useState<boolean>(false);
  const [santaInitialRecipientType, setSantaInitialRecipientType] = useState<'other' | 'self'>('other');
  const [wishlistAddedPrompt, setWishlistAddedPrompt] = useState<WishlistAddedPromptData | null>(null);
  const [lastAddedProductId, setLastAddedProductId] = useState<string | null>(null);

  const productsWithGiftCard = useMemo(() => withGiftCardProduct(products), [products]);

  const openSantaMailbox = (mode: 'other' | 'self' = 'other') => {
    setWishlistAddedPrompt(null);
    setIsCartDrawerOpen(false);
    setSantaInitialRecipientType(mode);
    setIsSantaWishlistOpen(true);
  };

  const handleToggleWishlistWithPopup = (productId: string, variantId?: string) => {
    const alreadyWished = wishlist.some(
      (w) => w.productId === productId && (w.variantId || '') === (variantId || '')
    );
    onToggleWishlist?.(productId, variantId);
    if (!alreadyWished) {
      const prod = products.find((p) => p.id === productId);
      const variant =
        variantId && Array.isArray(prod?.variants)
          ? prod?.variants.find((v) => v.id === variantId)
          : undefined;
      setWishlistAddedPrompt({
        product: prod,
        variantLabel: variant?.label,
        imageUrl: variant?.imageUrl || prod?.imageUrl,
        addedCount: 1,
      });
    }
  };

  const handleAddCartToWishlistWithPopup = () => {
    const newItems = cart.filter(
      (c) =>
        !wishlist.some(
          (w) => w.productId === c.productId && (w.variantId || '') === (c.variantId || '')
        )
    );
    onAddCartToWishlist?.();
    const targetItem = newItems[0] || cart[0];
    if (targetItem) {
      const prod = products.find((p) => p.id === targetItem.productId);
      const variant =
        targetItem.variantId && Array.isArray(prod?.variants)
          ? prod?.variants.find((v) => v.id === targetItem.variantId)
          : undefined;
      setWishlistAddedPrompt({
        product: prod,
        variantLabel: variant?.label,
        imageUrl: variant?.imageUrl || prod?.imageUrl,
        addedCount: Math.max(1, newItems.length || cart.length),
      });
    }
  };

  const currentCustomerFirstName = useMemo(() => {
    const match = customers.find(
      (c) => c.email.toLowerCase() === (currentUserEmail || '').toLowerCase()
    );
    if (match?.firstName?.trim()) return match.firstName.trim();
    if (match?.fullName?.trim()) return match.fullName.trim().split(/\s+/)[0];
    return '';
  }, [customers, currentUserEmail]);

  const handleAddToCartWithDrawer = (productId: string, variantId?: string, quantity?: number) => {
    onAddToCart(productId, variantId, quantity);
    setLastAddedProductId(productId);
    setIsCartDrawerOpen(true);
  };

  const cartItemsCount = useMemo(
    () => cart.reduce((sum, item) => sum + Math.max(0, item.quantity || 0), 0),
    [cart]
  );

  const selectedProduct = useMemo(() => {
    if (activeTab !== 'product' || !selectedProductSlug) return null;
    return (
      products.find(
        (p) =>
          p.slug === selectedProductSlug ||
          p.id === selectedProductSlug ||
          (Array.isArray(p.seo?.previousSlugs) && p.seo.previousSlugs.includes(selectedProductSlug))
      ) || null
    );
  }, [activeTab, selectedProductSlug, products]);

  // If a non-admin navigates to #bv, redirect cleanly to catalog
  useEffect(() => {
    if (activeTab === 'bv' && !isAdmin) {
      onChangeTab('all', null);
    }
  }, [activeTab, isAdmin, onChangeTab]);

  useEffect(() => {
    if (!bvOpenRequest) return;
    setBvInitialTab(bvOpenRequest.tab || (bvOpenRequest.productId ? 'products' : 'orders'));
    setBvInitialProductId(bvOpenRequest.productId || null);
    setBvNavigationKey(bvOpenRequest.nonce);
  }, [bvOpenRequest?.nonce]);

  const openBVTab = (subTab: ShopBVTab = 'orders', productId: string | null = null) => {
    setBvInitialTab(productId ? 'products' : subTab);
    setBvInitialProductId(productId);
    setBvNavigationKey((k) => k + 1);
    onChangeTab('bv', null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const catalogFilter: ShopCatalogFilter =
    activeTab === 'collections_actuelles' ||
    activeTab === 'anciennes_collections' ||
    activeTab === 'hors_collections'
      ? activeTab
      : 'all';

  const isCatalogGrid =
    activeTab === 'all' ||
    activeTab === 'collections_actuelles' ||
    activeTab === 'anciennes_collections' ||
    activeTab === 'hors_collections';

  return (
    <div
      className={`min-h-screen font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip ${CHRISTMAS_PAGE_BG}`}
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
        onOpenShop={(tab) => onChangeTab(tab || 'all', null)}
      />

      {/* SLIM SINGLE-ROW UTILITY BAR */}
      <div className="bg-white/95 backdrop-blur-sm border-b border-[#E5DDD0] sticky top-0 z-30 w-full">
        <div className="max-w-[1440px] mx-auto px-2 sm:px-8 lg:px-10 h-11 flex items-center justify-between gap-1.5 sm:gap-3 w-full">
          {/* Left quiet utility links */}
          <div className="flex items-center gap-2 sm:gap-5 overflow-x-auto no-scrollbar min-w-0 py-1">
            {!isCatalogGrid && (
              <button
                type="button"
                onClick={() => onChangeTab('all', null)}
                className="inline-flex items-center gap-1 text-[11px] sm:text-[13px] font-semibold text-[#21463A] hover:text-[#B82E3D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span>Boutique</span>
              </button>
            )}

            {onOpenTracking && (
              <button
                type="button"
                onClick={onOpenTracking}
                className="inline-flex items-center gap-1 text-[11px] sm:text-[13px] font-medium text-[#5C534A] hover:text-[#1E1B18] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Suivre ma commande"
              >
                <Package className="w-3.5 h-3.5 text-[#C83E4D] shrink-0" />
                <span>Suivi</span>
              </button>
            )}

            {onOpenAccount && (
              <button
                type="button"
                onClick={onOpenAccount}
                className="inline-flex items-center gap-1 text-[11px] sm:text-[13px] font-medium text-[#5C534A] hover:text-[#1E1B18] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <User className="w-3.5 h-3.5 text-[#21463A] shrink-0" />
                <span>{currentUserEmail ? 'Compte' : 'Connexion'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsGiftCardModalOpen(true)}
              className="inline-flex items-center gap-1 text-[11px] sm:text-[13px] font-semibold text-[#B82E3D] hover:text-[#8F202C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Offrir une carte cadeau (10 €, 15 €, 20 €, 30 € ou 50 €)"
            >
              <Gift className="w-3.5 h-3.5 shrink-0" />
              <span>Carte cadeau</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => openBVTab('orders')}
                className={`inline-flex items-center gap-1 text-[11px] sm:text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'bv'
                    ? 'text-[#B82E3D] underline underline-offset-4'
                    : 'text-[#21463A] hover:text-[#B82E3D]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">BV</span>
                <span className="hidden sm:inline">Bureau Admin (BV)</span>
              </button>
            )}
          </div>

          {/* Right pinned Panier + Heart (to the right of Panier) */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0 pl-1.5 sm:pl-2.5 border-l border-[#EFE8DC]">
            <button
              type="button"
              onClick={() => {
                if (activeTab === 'cart' || activeTab === 'checkout') {
                  onChangeTab('cart', null);
                } else {
                  setIsCartDrawerOpen(true);
                }
              }}
              className={`inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                activeTab === 'cart' || activeTab === 'checkout' || isCartDrawerOpen
                  ? 'bg-[#B82E3D] text-white'
                  : 'text-[#21463A] hover:bg-[#FAF6EE]'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden sm:inline">Panier</span>
              <span>({cartItemsCount})</span>
            </button>

            <button
              type="button"
              onClick={() => openSantaMailbox('other')}
              aria-label={`Ma liste de souhaits (${wishlist.length})`}
              title="Ma liste de souhaits · Boîte au Père Noël"
              className="relative w-7 h-7 sm:w-8 sm:h-8 rounded-lg hover:bg-[#FFF5F5] text-[#C83E4D] transition-colors cursor-pointer inline-flex items-center justify-center shrink-0"
            >
              <Heart
                className={`w-4 h-4 ${
                  wishlist.length > 0 ? 'fill-[#C83E4D] text-[#C83E4D]' : 'text-[#C83E4D]'
                }`}
              />
              {wishlist.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#B82E3D] text-white text-[9px] font-extrabold leading-none flex items-center justify-center tabular-nums">
                  {wishlist.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Show garland only on pages without their own chalet header card */}
      {!isCatalogGrid && <FestivePineGarland />}

      {/* MAIN SHOP CONTENT */}
      <main className="flex-1 w-full">
        {activeTab === 'bv' && isAdmin ? (
          <ShopAdminBV
            products={products}
            orders={orders}
            subscriptions={subscriptions}
            customers={customers}
            newsletterSubscribers={newsletterSubscribers}
            supportTickets={supportTickets}
            returnCases={returnCases}
            settings={settings}
            mailClubSettings={mailClubSettings}
            isFirebaseAuthed={isFirebaseAuthed}
            initialTab={bvInitialTab}
            initialProductId={bvInitialProductId}
            initialNavigationKey={bvNavigationKey}
            currentUserEmail={currentUserEmail || undefined}
            onSaveProduct={onSaveProduct}
            onBulkImportProducts={onBulkImportProducts}
            onDeleteProduct={onDeleteProduct}
            onSaveSettings={onSaveSettings}
            onUpdateOrder={onUpdateOrder}
            onDeleteOrder={onDeleteOrder}
            onSaveSubscription={onSaveSubscription}
            onDeleteSubscription={onDeleteSubscription}
            onReloadSubscriptions={onReloadSubscriptions}
            onSaveCustomer={onSaveCustomer}
            onDeleteCustomerData={onDeleteCustomerData}
            onSaveNewsletterSubscriber={onSaveNewsletterSubscriber}
            onSaveSupportTicket={onSaveSupportTicket}
            onDeleteSupportTicket={onDeleteSupportTicket}
            onSaveReturnCase={onSaveReturnCase}
            onBackToShop={() => onChangeTab('all', null)}
          />
        ) : activeTab === 'cart' || activeTab === 'checkout' ? (
          <ShopCartAndCheckout
            mode={activeTab}
            cart={cart}
            wishlist={wishlist}
            products={productsWithGiftCard}
            settings={settings}
            orders={orders}
            prefillEmail={currentUserEmail}
            isAdmin={isAdmin}
            onUpdateQty={onUpdateCartQty}
            onRemoveItem={onRemoveFromCart}
            onAddToCart={onAddToCart}
            onToggleWishlist={handleToggleWishlistWithPopup}
            onAddCartToWishlist={handleAddCartToWishlistWithPopup}
            onRemoveFromWishlist={onRemoveFromWishlist}
            onOpenSantaWishlist={() => {
              if (wishlist.length === 0 && cart.length > 0) {
                onAddCartToWishlist?.();
              }
              openSantaMailbox('other');
            }}
            onProceedToCheckout={() => onChangeTab('checkout', null)}
            onBackToCart={() => onChangeTab('cart', null)}
            onContinueShopping={() => onChangeTab('all', null)}
            onOrderConfirmed={onOrderConfirmed}
            onGiftCardCodesIssued={onGiftCardCodesIssued}
            onSaveCustomerProfile={onSaveCustomer}
            onOpenAccount={onOpenAccount}
            onOpenBV={(t) => openBVTab(t || 'orders')}
            onOpenLegalPage={onOpenLegalPage}
            onOpenTracking={onOpenTracking}
            onOpenRetraction={onOpenRetraction}
          />
        ) : (
          <ShopCatalogView
            products={products}
            flashSales={settings.flashSales || []}
            orders={orders}
            wishlist={wishlist}
            currentUserEmail={currentUserEmail}
            currentUserName={
              customers.find((c) => c.email.toLowerCase() === (currentUserEmail || '').toLowerCase())?.fullName || ''
            }
            activeFilter={catalogFilter}
            selectedProduct={selectedProduct}
            currency={settings.currency || 'EUR'}
            isAdmin={isAdmin}
            isWinterTheme={isWinterTheme}
            onChangeFilter={(filter) => onChangeTab(filter, null)}
            onSelectProduct={(prod) =>
              onChangeTab(prod ? 'product' : catalogFilter, prod ? prod.slug || prod.id : null)
            }
            onAddToCart={handleAddToCartWithDrawer}
            onToggleWishlist={handleToggleWishlistWithPopup}
            onOpenGiftCard={() => setIsGiftCardModalOpen(true)}
            onOpenBV={(t, prodId) => openBVTab(t || 'products', prodId || null)}
            onOpenCart={() => setIsCartDrawerOpen(true)}
            onSaveProduct={onSaveProduct}
          />
        )}
      </main>

      {activeTab !== 'bv' && (
        <ShopNewsletterBlock
          subscribers={newsletterSubscribers}
          currentUserEmail={currentUserEmail}
          settings={settings}
          isAdmin={isAdmin}
          onSaveSubscriber={onSaveNewsletterSubscriber}
          onSaveSettings={onSaveSettings}
          onOpenLegalPage={onOpenLegalPage}
        />
      )}

      <ShopSlideCartDrawer
        isOpen={isCartDrawerOpen}
        cart={cart}
        wishlist={wishlist}
        products={productsWithGiftCard}
        settings={settings}
        lastAddedProductId={lastAddedProductId}
        hideFloatingHandle={
          activeTab === 'bv' || activeTab === 'cart' || activeTab === 'checkout'
        }
        onOpen={() => setIsCartDrawerOpen(true)}
        onClose={() => setIsCartDrawerOpen(false)}
        onAddToCart={handleAddToCartWithDrawer}
        onUpdateQty={onUpdateCartQty}
        onRemoveItem={onRemoveFromCart}
        onToggleWishlist={handleToggleWishlistWithPopup}
        onAddCartToWishlist={handleAddCartToWishlistWithPopup}
        onRemoveFromWishlist={onRemoveFromWishlist}
        onOpenSantaWishlist={() => {
          if (wishlist.length === 0 && cart.length > 0) {
            onAddCartToWishlist?.();
          }
          openSantaMailbox('other');
        }}
        onSelectProduct={(prod) => {
          if (prod.isGiftCard || prod.id === GIFT_CARD_PRODUCT_ID) {
            setIsCartDrawerOpen(false);
            setIsGiftCardModalOpen(true);
            return;
          }
          onChangeTab('product', prod.slug || prod.id);
        }}
        onOpenFullCart={() => onChangeTab('cart', null)}
        onProceedToCheckout={() => onChangeTab('checkout', null)}
      />

      <WishlistAddedPopup
        promptData={wishlistAddedPrompt}
        totalWishlistCount={wishlist.length}
        onClose={() => setWishlistAddedPrompt(null)}
        onSendToSanta={() => openSantaMailbox('other')}
        onSendToSelf={() => openSantaMailbox('self')}
      />

      <SantaWishlistModal
        isOpen={isSantaWishlistOpen}
        wishlist={wishlist}
        cart={cart}
        products={productsWithGiftCard}
        settings={settings}
        defaultFirstName={currentCustomerFirstName}
        defaultEmail={currentUserEmail}
        initialRecipientType={santaInitialRecipientType}
        onClose={() => setIsSantaWishlistOpen(false)}
        onRemoveWishlistItem={(productId, variantId) =>
          onRemoveFromWishlist?.(productId, variantId)
        }
        onAddCartToWishlist={() => onAddCartToWishlist?.()}
        onMoveWishlistToCart={(productId, variantId) => {
          onAddToCart(productId, variantId, 1);
        }}
      />

      <GiftCardModal
        isOpen={isGiftCardModalOpen}
        currency={settings.currency || 'EUR'}
        onClose={() => setIsGiftCardModalOpen(false)}
        onAddGiftCardToCart={(variantId, qty, goToCheckout) => {
          onAddToCart(GIFT_CARD_PRODUCT_ID, variantId, qty);
          setLastAddedProductId(GIFT_CARD_PRODUCT_ID);
          if (goToCheckout) {
            onChangeTab('checkout', null);
          } else {
            setIsCartDrawerOpen(true);
          }
        }}
      />

      <Footer />
      <ScrollToTopButton />
    </div>
  );
};
